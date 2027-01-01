import type {CardPanel} from '../../extensions/codex/world3d/card'
import {typeChips} from './pets'
import {button,el,icon} from './dom'

/** The bar under a close-up: who it is, and what to do with it. The long text has a page in the book. */
export function closeUp(more:()=>void){
  return (canvas:HTMLElement):CardPanel=>{
    const root=el('section','close-up')
    root.hidden=true
    document.querySelector('#spark-screen')!.append(root)
    let shown='',low:number|undefined
    const watcher=new ResizeObserver(()=>{low=undefined})
    watcher.observe(root)
    watcher.observe(canvas)
    const arrow=(name:'back'|'next'|'close',label:string,act:()=>void)=>{
      const item=button('',act,'icon')
      item.append(icon(name))
      item.setAttribute('aria-label',label)
      return item
    }
    return {
      show(card,actions){
        const key=JSON.stringify([card.name,card.form,card.types,!!actions.change,actions.stays?.on])
        if(!root.hidden&&key===shown)return
        shown=key
        const acts=el('div','acts',button('Gầm',actions.roar))
        if(actions.change)acts.append(button('Đổi dạng',actions.change))
        if(actions.stays){
          const {on,set}=actions.stays,stay=button(on?'Ở lại đảo':'Cho ở lại',()=>set(!on))
          stay.setAttribute('aria-pressed',String(on))
          acts.append(stay)
        }
        acts.append(button('Chi tiết',more))
        root.replaceChildren(
          el('div','who',arrow('back','Pet trước',()=>actions.step(-1)),
            el('div','',el('strong','',card.name),el('small','','Gen '+card.gen+(card.form?' · '+card.form:'')),typeChips(card.types)),
            arrow('next','Pet sau',()=>actions.step(1)),arrow('close','Trở lại đảo',actions.close)),
          acts)
        root.setAttribute('aria-label','Đang xem '+card.name)
        root.hidden=false
        low=undefined
      },
      hide(){if(!root.hidden){root.hidden=true;shown='';low=undefined}},
      remove(){watcher.disconnect();root.remove()},
      get cover(){
        if(root.hidden)return {low:0,side:0}
        if(low===undefined){
          const whole=canvas.getBoundingClientRect(),own=root.getBoundingClientRect()
          low=whole.height?Math.min(.5,Math.max(0,(whole.bottom-own.top)/whole.height)):0
        }
        return {low,side:0}
      },
      get open(){return !root.hidden},
    }
  }
}
