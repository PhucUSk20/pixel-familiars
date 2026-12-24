export type Curtain={
  /** Cover the island. `done` of `all` models are ready. */
  show(title:string,line:string,done?:number,all?:number):void
  /** Say something that stays, because nothing can be shown behind it. */
  stop(title:string,line:string):void
  hide():void
  remove():void
  readonly open:boolean
}

/** The loading screen. It covers the island whenever the pets that belong there are not ready. */
export function curtain(host:HTMLElement):Curtain{
  const root=document.createElement('div'),make=(tag:string,name:string,to:HTMLElement=root)=>{const e=document.createElement(tag);e.className=name;to.append(e);return e}
  root.id='spark-loading'
  root.setAttribute('role','status')
  // A gate over still water, drawn with a few boxes.
  const scene=make('div','gate');scene.setAttribute('aria-hidden','true')
  for(const part of ['halo','moon','roof','beam','left','right','water'])make('i',part,scene)
  const title=make('strong','title'),line=make('span','line'),bar=make('div','bar'),fill=make('i','fill',bar)
  bar.setAttribute('aria-hidden','true')
  host.append(root)
  let open=true
  const cover=(state:string,a:string,b:string)=>{
    open=true;root.dataset.state=state
    if(title.textContent!==a)title.textContent=a
    if(line.textContent!==b)line.textContent=b
  }
  return {
    show(a,b,done=0,all=0){cover('busy',a,b);fill.style.width=(all?6+94*done/all:6).toFixed(1)+'%'},
    stop(a,b){cover('stopped',a,b)},
    hide(){open=false;root.dataset.state='done'},
    remove(){root.remove()},
    get open(){return open},
  }
}
