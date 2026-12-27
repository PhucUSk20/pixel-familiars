import { commandCheck } from './checks'
import { object } from './protocol'
import { executionMetadata, polledProcess } from './execution'

import { modelName,readEffort,type Effort,type LightState,type SessionLight } from './session-state'

const RECENT_MS = 5 * 60_000
const text = (x:unknown) => typeof x === 'string' ? x.slice(0,256) : ''
function testing(cmd:unknown) {
  const command = typeof cmd === 'string' ? cmd.trim().replace(/^cd\s+("[^"$`]+"|'[^']+'|[^\s;&|<>$`]+)\s*&&\s*/, '') : cmd
  return /^test(:|$)/.test(commandCheck(command) ?? '')
}
function args(value:unknown) {
  if (typeof value !== 'string') return object(value)
  try { return object(JSON.parse(value)) } catch { return {} as Record<string,unknown> }
}

/** A log cursor owns one of these. No messages, commands, file names or output in the projection. */
export class SessionEvidence {
  private state?:LightState
  private at = 0
  private began?:number
  private since?:number
  private model?:string
  private effort?:Effort
  private turn = ''
  private pulse = 0
  private tests = new Set<string>()
  private polls = new Map<string,string>()
  private permission?:{at:number;turn:string;event:string}
  constructor(readonly kind:SessionLight['kind'], readonly number:number) {}
  private reset() { this.tests.clear(); this.polls.clear() }
  private result(id:string, failed:boolean) {
    const test = this.tests.delete(id)
    this.state = test && failed ? 'failed' : 'working'
  }
  clearHook() { this.permission=undefined }
  hook(payload:Record<string,unknown>, at:number) {
    if (at < (this.permission?.at ?? 0) || payload.agentId) return
    const event = payload.event
    if (['PermissionRequest','PreToolUse','PostToolUse','Interrupt','Stop','SessionEnd','UserPromptSubmit'].includes(text(event))) {
      this.permission = { at, turn:text(payload.turnId), event:text(event) }
    }
  }
  apply(row:Record<string,unknown>, prompt:boolean, end:boolean, celebrate:boolean, now:number) {
    const at = Date.parse(String(row.timestamp))
    if (!Number.isFinite(at) || at > now+5000 || at<this.at || row.isSidechain===true) return
    const p=object(row.payload), m=object(row.message), type=p.type
    if (p.root_turn_id && p.root_turn_id!==p.turn_id) return
    if (this.kind==='codex' && row.type==='event_msg' && !prompt && this.turn && p.turn_id && p.turn_id!==this.turn) return
    // Metadata alone never starts or extends an activity.
    if (this.kind==='codex' && row.type==='turn_context') {
      this.model=modelName(p.model)
      this.effort=readEffort(p.effort??p.reasoning_effort??object(object(p.collaboration_mode).settings).reasoning_effort)
      return
    }
    const previous=this.state
    if (prompt && row.type!=='attachment') {
      this.began=at
      this.model=undefined;this.effort=undefined
      this.reset(); this.turn=text(p.turn_id); this.state='working'
    } else if (end) {
      this.reset()
      this.state=m.stop_reason==='refusal'||m.stop_reason==='max_tokens'||p.status==='failed' ? 'failed' : 'completed'
      if (celebrate && this.state==='completed') this.pulse++
    } else if (this.kind==='claude') {
      const blocks=Array.isArray(m.content)?m.content.map(object):[]
      if (row.isApiErrorMessage===true || row.type==='system' && row.subtype==='api_error' && row.level==='error') {
        this.reset(); this.state='failed'
      } else if (row.type==='assistant') {
        const model=modelName(m.model)
        if(model && this.model!==model)this.effort=undefined
        this.model=model??this.model
        this.effort=readEffort(row.effort??m.effort??row.effortLevel)??this.effort
        this.state='working'
        for (const b of blocks) {
          const input=object(b.input)
          if (b.type==='tool_use' && text(b.id) && (b.name==='Bash'||b.name==='PowerShell') && !input.run_in_background && testing(input.command)) this.tests.add(text(b.id))
        }
      } else if (row.type==='user' && blocks.some(b=>b.type==='tool_result')) {
        for (const b of blocks) if (b.type==='tool_result') this.result(text(b.tool_use_id),b.is_error===true)
      } else if (row.type==='system' && row.subtype==='turn_duration') {
        if (this.state==='failed'||this.state==='completed') return
        this.reset(); this.state='idle'
      } else if (row.type==='permission_request' || row.type==='system' && row.subtype==='permission_request') this.state='approval'
      else if (row.type==='permission_response') this.state='working'
      else if (row.type==='system' && row.subtype==='idle_notification') { this.reset(); this.state='idle' }
      else return
    } else if (row.type==='event_msg') {
      if (type==='turn_aborted') { this.reset(); this.state='idle' }
      else if (type==='turn_failed'||type==='task_failed'||type==='error') { this.reset(); this.state='failed' }
      else if (type==='exec_approval_request'||type==='apply_patch_approval_request'||type==='permission_request') this.state='approval'
      else if (type==='item_started'||type==='item_completed'||type==='exec_command_begin'||type==='exec_command_end') {
        const item=p.item?object(p.item):p, id=text(item.id??item.call_id)
        if (type==='item_started'||type==='exec_command_begin') {
          this.state='working'
          if (id && (type==='exec_command_begin'||text(item.type).replace(/_/g,'').toLowerCase()==='commandexecution') && testing(item.command)) this.tests.add(id)
        } else {
          const failed=item.status==='failed'||typeof item.exit_code==='number'&&item.exit_code!==0
          this.result(id,failed)
          if (failed && testing(item.command)) this.state='failed'
        }
      } else if (type==='agent_message'||type==='user_message') this.state='working'
      else return
    } else if (row.type==='response_item' && text(p.call_id)) {
      const id=text(p.call_id), name=text(p.name)
      if (type==='function_call'||type==='custom_tool_call') {
        const input=args(p.arguments??p.input), poll=polledProcess(name,input)
        this.state='working'
        if (/(^|__)(exec_command|shell|shell_command)$/.test(name)&&testing(input.cmd??input.command)) this.tests.add(id)
        if (poll && this.tests.has('process:'+poll)) this.polls.set(id,poll)
      } else if (type==='function_call_output'||type==='custom_tool_call_output') {
        const poll=this.polls.get(id); this.polls.delete(id)
        const key=poll?'process:'+poll:id
        if (this.tests.has(key)) {
          const meta=executionMetadata(p.output)
          this.result(key,meta.exits.some(exit=>exit!==0))
          for(const handle of meta.running) this.tests.add('process:'+handle)
        } else this.state='working'
      } else return
    } else return
    if (this.tests.size>64 || this.polls.size>64) this.reset()
    if (previous!==this.state || prompt) this.since=at
    this.at=at
    return celebrate && this.state==='completed'
  }
  light(now:number):SessionLight|undefined {
    const {kind,number,pulse,permission}=this
    const info={kind,number,pulse,model:this.model,effort:this.effort}
    if (permission && permission.at>=this.at && (!permission.turn || !this.turn || permission.turn===this.turn) && now-permission.at<RECENT_MS) {
      if (permission.event==='PermissionRequest' && (permission.at>this.at || this.state!=='completed' && this.state!=='failed')) return {...info,state:'approval',since:permission.at}
      if (permission.event==='SessionEnd') return
      if ((permission.event==='Stop'||permission.event==='Interrupt') && this.state!=='completed' && this.state!=='failed')
        return {...info,state:'idle',since:permission.at}
    }
    if (!this.state || now-this.at>=RECENT_MS) return
    const state=this.state==='working' && this.tests.size ? 'testing' : this.state
    const finished=state==='completed'||state==='failed'
    const since=state==='approval'||state==='idle'?this.since:this.began
    return {...info,state,since,ended:finished?this.at:undefined}
  }
}
