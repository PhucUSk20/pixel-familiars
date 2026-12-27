import { createHash } from 'node:crypto'
import { SessionEvidence } from './session-lights'
import type { SessionLight } from './session-state'
import { open, stat } from 'node:fs/promises'
import { TURN_END } from './claude'
import { object } from './protocol'
import type { Session } from './sessions'

/** An end that lies further back is not news any more. */
export const NEWS_MS = 90_000
const MOST = 12, STEP = 256 * 1024, BACKLOG = 4 * 1024 * 1024
type Cursor = { position:number; modified:number }
type Place = { key:string; log:Cursor; hooks:Cursor; last:string; asked:string; evidence:SessionEvidence }
/** What has happened since the last look. */
export type News = { finished: number; asked: number }

/** Whether a record of a session log ends a turn that was finished rather than stopped. Returns a name for this end. */
export function finishedTurn(kind: Session['kind'], record: unknown): { id: string; at: number } | undefined {
  const row = object(record), at = Date.parse(String(row.timestamp))
  if (!Number.isFinite(at)) return
  if (kind === 'claude') {
    // The turn of a subagent is a part of its parent's.
    if (row.type !== 'assistant' || row.isSidechain === true || row.isApiErrorMessage === true) return
    const message = object(row.message), blocks = Array.isArray(message.content) ? message.content.map(object) : []
    if (!TURN_END.has(String(message.stop_reason)) || blocks.some(block => block.type === 'tool_use')) return
    return { id: String(message.id ?? row.timestamp), at }
  }
  const payload = object(row.payload)
  if (row.type !== 'event_msg' || !['task_complete', 'task_completed', 'turn_complete'].includes(String(payload.type))) return
  return { id: String(payload.turn_id ?? row.timestamp), at }
}

/** Rows that the program writes in the name of the user. */
const MACHINE = /^\s*(<(task-notification|local-command|command-name|bash-|system-reminder)|\[Request interrupted)/

/** Whether a record is a prompt that a person has just sent. Only its kind is looked at, and no text is kept. */
export function sentPrompt(kind: Session['kind'], record: unknown): { id: string; at: number } | undefined {
  const row = object(record), at = Date.parse(String(row.timestamp))
  if (!Number.isFinite(at)) return
  if (kind === 'claude') {
    const human = (origin: unknown) => origin === undefined || origin === null || object(origin).kind === 'human'
    if (row.isSidechain === true || row.isMeta === true || row.isCompactSummary === true) return
    // A prompt that is sent while Claude still works is handed over as an attachment.
    if (row.type === 'attachment') {
      const note = object(row.attachment)
      return note.type === 'queued_command' && note.commandMode === 'prompt' && human(note.origin) ? { id: String(row.uuid ?? row.timestamp), at } : undefined
    }
    if (row.type !== 'user' || !human(row.origin)) return
    const { content } = object(row.message)
    if (typeof content === 'string') return content.trim() && !MACHINE.test(content) ? { id: String(row.uuid ?? row.timestamp), at } : undefined
    const blocks = Array.isArray(content) ? content.map(object) : []
    if (blocks.some(block => block.type === 'tool_result') || !blocks.some(block => block.type === 'image' || block.type === 'text' && !MACHINE.test(String(block.text)))) return
    return { id: String(row.uuid ?? row.timestamp), at }
  }
  const payload = object(row.payload)
  if (row.type !== 'event_msg' || !['task_started', 'turn_started'].includes(String(payload.type))) return
  // The turn of a subagent belongs to its parent's.
  if (payload.root_turn_id !== undefined && payload.root_turn_id !== null && payload.root_turn_id !== payload.turn_id) return
  return { id: String(payload.turn_id ?? row.timestamp), at }
}

/** Counts finished turns and new prompts of every session it is given, not only of the one the pet follows.
    A bounded suffix establishes current states silently. Only new turns can ring the bell. */
export class TurnWatch {
  private places = new Map<string, Place>()
  private started = false
  lights: SessionLight[] = []
  constructor(private hookPath?:(id:string)=>string) {}
  async poll(sessions: readonly Session[], now = Date.now()): Promise<News> {
    const news: News = { finished: 0, asked: 0 }, lights:SessionLight[]=[]
    const unique = new Set<string>()
    const watched = [...sessions].sort((a,b)=>b.modified-a.modified).filter(s=>{
      const key=(s.kind??'codex')+':'+(s.id||s.path)
      if (unique.has(key)) return false
      unique.add(key); return true
    }).slice(0,MOST)
    const kept=new Set(watched.map(s=>s.path))
    for (const path of this.places.keys()) if (!kept.has(path)) this.places.delete(path)
    for (const {path,kind='codex',id,modified} of watched) {
      let place=this.places.get(path)
      if (!place) {
        let n=1
        const taken=[...this.places.values()].map(p=>p.evidence).filter(e=>e.kind===kind)
        while (taken.some(e=>e.number===n)) n++
        const key=createHash('sha256').update(JSON.stringify([kind,id||path])).digest('hex').slice(0,24)
        place={key,log:{position:-1,modified:0},hooks:{position:-1,modified:0},last:'',asked:'',evidence:new SessionEvidence(kind,n)}
        this.places.set(path,place)
      }
      const entry=place
      try {
        await this.read(path,entry.log,()=>{ entry.evidence=new SessionEvidence(kind,entry.evidence.number); entry.hooks.position=-1 },(row,replay)=>{
          const prompt=sentPrompt(kind,row), turn=finishedTurn(kind,row)
          const fresh=this.started && !replay
          const done=!!turn && turn.id!==entry.last && fresh && now-turn.at<NEWS_MS && turn.at<=now+5000
          const completed=entry.evidence.apply(row,!!prompt,!!turn,done,now)
          if (prompt && prompt.id!==entry.asked) {
            entry.asked=prompt.id
            if (fresh && now-prompt.at<NEWS_MS && prompt.at<=now+5000) news.asked++
          }
          if (turn) entry.last=turn.id
          if (completed) news.finished++
        },now-modified<300000?BACKLOG:STEP)
      } catch { continue }
      if (kind==='codex' && id && this.hookPath) {
        try {
          await this.read(this.hookPath(id),entry.hooks,()=>entry.evidence.clearHook(),row=>{
            const at=Date.parse(String(row.timestamp))
            if (row.type==='pixel_pet_hook' && Number.isFinite(at) && at<=now+5000) entry.evidence.hook(object(row.payload),at)
          })
        } catch { entry.evidence.clearHook(); entry.hooks.position=-1 }
      }
      const light=entry.evidence.light(now)
      if (light) lights.push({...light,key:entry.key})
    }
    this.lights=lights.sort((a,b)=>a.kind.localeCompare(b.kind)||a.number-b.number)
    this.started=true
    return news
  }
  /** Read a bounded suffix once, then only complete new lines. Rewriting a file never replays a celebration. */
  private async read(path:string,cursor:Cursor,reset:()=>void,consume:(row:Record<string,unknown>,replay:boolean)=>void,initial=STEP) {
    const {size,mtimeMs}=await stat(path)
    const replay=cursor.position>=0 && (size<cursor.position || size===cursor.position && mtimeMs!==cursor.modified || size-cursor.position>BACKLOG)
    if (replay) reset()
    if (cursor.position<0 || replay) cursor.position=Math.max(0,size-initial)
    cursor.modified=mtimeMs
    if (size===cursor.position) return
    const handle=await open(path,'r')
    try {
      const buffer=Buffer.alloc(size-cursor.position), {bytesRead}=await handle.read(buffer,0,buffer.length,cursor.position)
      const end=buffer.subarray(0,bytesRead).lastIndexOf(10)+1
      if (!end) return
      cursor.position+=end
      for (const line of buffer.toString('utf8',0,end).split('\n')) {
        if (!line) continue
        try { consume(object(JSON.parse(line)),replay) } catch { /* incomplete prefix or malformed record */ }
      }
    } finally { await handle.close() }
  }
}
