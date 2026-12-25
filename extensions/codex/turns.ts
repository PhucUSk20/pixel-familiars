import { open, stat } from 'node:fs/promises'
import { TURN_END } from './claude'
import { object } from './protocol'
import type { Session } from './sessions'

/** An end that lies further back is not news any more. */
export const NEWS_MS = 90_000
const MOST = 12, STEP = 256 * 1024, BACKLOG = 4 * 1024 * 1024
type Place = { position: number; last: string; asked: string }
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
    It reads what is added to the logs from now on, and keeps no text. */
export class TurnWatch {
  private places = new Map<string, Place>()
  private started = false
  /** Returns how many turns have finished, and how many prompts were sent, since the last call. */
  async poll(sessions: readonly Session[], now = Date.now()): Promise<News> {
    const news: News = { finished: 0, asked: 0 }
    const watched = [...sessions].sort((a, b) => b.modified - a.modified).slice(0, MOST)
    for (const { path, kind } of watched) {
      try { await this.read(path, kind, now, news) }
      catch (error) { if (object(error).code !== 'ENOENT') throw error }
    }
    this.started = true
    const kept = new Set(sessions.map(session => session.path))
    for (const path of this.places.keys()) if (!kept.has(path)) this.places.delete(path)
    return news
  }
  private async read(path: string, kind: Session['kind'], now: number, news: News): Promise<void> {
    const { size } = await stat(path), known = this.places.get(path)
    // A session that was there before is only read from its end. A new one is read from its start.
    if (!known) this.places.set(path, { position: this.started ? Math.max(0, size - STEP) : size, last: '', asked: '' })
    const place = this.places.get(path)!
    if (size < place.position) { place.position = size }
    if (size === place.position) return
    if (size - place.position > BACKLOG) { place.position = size - STEP }
    const handle = await open(path, 'r')
    try {
      const buffer = Buffer.alloc(size - place.position), { bytesRead } = await handle.read(buffer, 0, buffer.length, place.position)
      // Stop at the last whole line, so a character is never cut in half.
      const end = buffer.subarray(0, bytesRead).lastIndexOf(10) + 1
      if (!end) return
      place.position += end
      for (const line of buffer.toString('utf8', 0, end).split('\n')) {
        if (!line) continue
        let turn: ReturnType<typeof finishedTurn>, prompt: ReturnType<typeof sentPrompt>
        try { const row: unknown = JSON.parse(line); turn = finishedTurn(kind, row); prompt = sentPrompt(kind, row) } catch { continue }
        if (prompt && prompt.id !== place.asked) {
          place.asked = prompt.id
          if (now - prompt.at < NEWS_MS) news.asked++
        }
        // One answer may be written as several rows.
        if (!turn || turn.id === place.last) continue
        place.last = turn.id
        if (now - turn.at < NEWS_MS) news.finished++
      }
    } finally { await handle.close() }
  }
}
