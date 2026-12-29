import type {Card} from './lore'
import {TYPE_COLOR} from './lore'

export type CardPanel={
  show(card:Card,actions:{roar():void;change?:()=>void;/** Whether it lives here for good, and the switch for it. */stays?:{on:boolean;set(on:boolean):void};step(way:number):void;close():void}):void
  hide():void
  remove():void
  /** The part of the picture it covers, from below and from the left. */
  readonly cover:{low:number;side:number}
  readonly open:boolean
}

/** What is known about the pet in the close-up. It lies over the lower edge, or beside the pet in a wide panel. */
export function cardPanel(canvas:HTMLElement):CardPanel{
  const root=document.createElement('section')
  root.id='spark-card';root.hidden=true
  let shown='',size:{low:number;side:number}|undefined
  const make=<K extends keyof HTMLElementTagNameMap>(tag:K,text='',name='')=>{const e=document.createElement(tag);e.textContent=text;if(name)e.className=name;return e}
  const button=(text:string,label:string,run:()=>void)=>{const b=make('button',text);b.title=label;b.setAttribute('aria-label',label);b.onclick=()=>{run();canvas.focus()};return b}
  let watcher:ResizeObserver|undefined
  return {
    show(card,actions){
      const key=JSON.stringify([card,!!actions.change,actions.stays?.on])
      if(!root.hidden&&key===shown)return
      const kept=root.hidden||!root.contains(document.activeElement)?undefined:(document.activeElement as HTMLElement).getAttribute('aria-label')
      shown=key;root.setAttribute('aria-label','About '+card.name)
      const head=make('header'),title=make('div'),tools=make('div','','tools')
      title.append(make('strong',card.name),make('span',['Gen '+card.gen,card.form].filter(Boolean).join(' · '),'gen'))
      tools.append(button('‹','Previous pet',()=>actions.step(-1)),button('›','Next pet',()=>actions.step(1)),button('×','Close (Escape)',actions.close))
      head.append(title,tools)
      const types=make('div','','types')
      for(const type of card.types){const t=make('span',type[0].toUpperCase()+type.slice(1));t.style.background=TYPE_COLOR[type];types.append(t)}
      const facts=make('dl'),fact=(name:string,value?:string)=>{if(value)facts.append(make('dt',name),make('dd',value))}
      fact('Size',card.size);fact('Lives',card.home);fact('Weather',card.sky);fact('Power',card.power)
      fact('Moves',card.moves.join(', '));fact(card.others.length>1?'Other forms':'Other form',card.others.join(', '))
      fact('Stands by',card.near);fact('Against',card.against);fact('Will not forget',card.avenge)
      const row=make('div','','acts')
      row.append(button('Roar','Let it roar (Enter)',actions.roar))
      if(actions.change)row.append(button('Transform','Transform it now (G)',actions.change))
      if(actions.stays){
        const {on,set}=actions.stays,b=button(on?'Lives here':'Keep here',on?'It never leaves. Click to let it come and go':'Keep it on the island for good',()=>set(!on))
        b.setAttribute('aria-pressed',String(on));row.append(b)
      }
      root.replaceChildren(head,types,make('p',card.story),row,facts)
      if(kept)root.querySelector<HTMLElement>('[aria-label="'+kept+'"]')?.focus()
      root.hidden=false;root.scrollTop=0;size=undefined
      if(!root.isConnected)canvas.parentElement!.append(root)
      if(!watcher){watcher=new ResizeObserver(()=>{size=undefined});watcher.observe(root);watcher.observe(canvas)}
    },
    hide(){root.hidden=true;shown='';size=undefined},
    remove(){watcher?.disconnect();root.remove()},
    get cover(){
      if(root.hidden)return {low:0,side:0}
      if(!size){
        const a=canvas.getBoundingClientRect(),b=root.getBoundingClientRect(),beside=b.width<a.width*.55
        size=a.height&&a.width?{low:beside?0:Math.min(.6,Math.max(0,(a.bottom-b.top)/a.height)),side:beside?Math.min(.55,Math.max(0,(b.right-a.left)/a.width)):0}:{low:0,side:0}
      }
      return size
    },
    get open(){return !root.hidden},
  }
}
