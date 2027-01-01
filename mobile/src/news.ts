import type {WorkMood} from '../../extensions/codex/work-mood'
import type {SessionLight} from '../../extensions/codex/session-state'
import {sessionName} from './viet'

/** `phone` is about the phone itself, and always shown. */
export type Notice={kind:'done'|'approval'|'failed'|'phone';text:string}
const id=(row:SessionLight)=>row.key??row.kind+row.number
const named=(rows:SessionLight[])=>rows.map(sessionName).join(', ')

/** Tells what has happened between two looks at the Mac. The first look is never news. */
export class News{
  private finished?:number
  private rows=new Map<string,SessionLight>()
  hear(work:WorkMood):Notice[]{
    const rows=work.sessions??[],first=this.finished===undefined,out:Notice[]=[]
    const before=(row:SessionLight)=>this.rows.get(id(row))
    if(!first){
      // The counter covers every session, also one that left the list, and what was done while the phone slept.
      if(work.finished>this.finished!){
        const who=rows.filter(row=>row.pulse>(before(row)?.pulse??0)&&row.state==='completed')
        out.push({kind:'done',text:who.length?named(who)+' đã xong task':'AI đã xong task'})
      }
      for(const [state,text] of [['approval',' đang chờ bạn duyệt'],['failed',' gặp lỗi']] as const){
        const who=rows.filter(row=>row.state===state&&before(row)?.state!==state)
        if(who.length)out.push({kind:state,text:named(who)+text})
      }
    }
    this.finished=work.finished
    this.rows=new Map(rows.map(row=>[id(row),row]))
    return out
  }
  forget(){this.finished=undefined;this.rows.clear()}
}
