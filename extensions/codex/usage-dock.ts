import type {usageDetail} from './usage-detail'
/** The usage bar can stand on the right of the island instead of below it. Its inner edge is pulled to the left and right: the wider it is, the more it tells. */
export const DOCKS=['bottom','right','auto'] as const
export type Dock=typeof DOCKS[number]
export const DOCK_NAMES:Record<Dock,string>={bottom:'Below the island',right:'Right of the island',auto:'Automatic'}
export const readDock=(value:unknown):Dock=>DOCKS.find(d=>d===value)??'bottom'
/** The narrowest column that can still be read, the wide one of a double-click, and what the island and its buttons keep. */
export const LEAST=148,WIDE=300,ISLAND=300
const STEP=24
export const widest=(panel:number)=>Math.min(Math.floor(panel*.62),panel-ISLAND)
/** A narrow panel has no room beside the island. `auto` takes the side where the panel is wide and low. */
export const beside=(dock:Dock,width:number,height:number)=>widest(width)>=LEAST&&(dock==='right'||dock==='auto'&&width>=height*1.7)
/** The sizes of the figures and of the context below them, in percent. */
export const SIZES=[80,160] as const
export const readSize=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)?Math.round(Math.max(SIZES[0],Math.min(SIZES[1],value))):100
/** Large letters need a wider column. */
export const narrowest=(panel:number,usage:number,context:number)=>Math.min(widest(panel),LEAST*Math.max(1,usage,context))
/** Below the island the rows are laid out for the width of the window: they grow until the next smaller layout would be needed. */
const LAYOUTS=[491,461,421,346,311,301,285,220,189,150]
export const below=(size:number,width:number,height:number,natural:number)=>size<=1?size:Math.max(1,Math.min(size,width/(LAYOUTS.find(w=>w<=width)??width),height*.5/Math.max(1,natural)))
export const usual=(panel:number)=>Math.max(LEAST,Math.min(widest(panel),216,Math.max(180,Math.round(panel*.24))))

/** Where the context stands while the usage is on the right: under it, or to the right of it with a panel for Claude and one for Codex. */
export const PLACES=['under','beside'] as const
export type Place=typeof PLACES[number]
export const PLACE_NAMES:Record<Place,string>={under:'Under the usage',beside:'Claude & Codex panels'}
export const readPlace=(value:unknown):Place=>PLACES.find(p=>p===value)??'under'
/** With two panels the island may get this narrow. */
export const SMALLER=240
const between=(least:number,value:number,most:number)=>Math.max(least,Math.min(most,value))
/** The widths of the usage and of the column with the context, from the wishes (0: none yet) and the sizes of the letters. Nothing where there is no room for two. `flat`: too low for one context above the other, so there is room for both side by side. */
export function twoPanels(panel:number,wish:{usage:number;context:number},usage:number,context:number,flat=false){
  const room=Math.min(Math.floor(panel*.74),panel-SMALLER);if(room<2*LEAST)return
  const least={usage:Math.min(LEAST*Math.max(1,usage),room-LEAST),context:LEAST};least.context=Math.min(LEAST*Math.max(1,context),room-least.usage)
  const u=between(least.usage,wish.usage||Math.min(usual(panel)*Math.max(1,usage),room/2),room-least.context)
  const c=between(least.context,wish.context||(flat?2*LEAST+4:between(180,panel*.26,260))*Math.max(1,context),room-u)
  return {room,least,usage:u,context:c,zoom:Math.min(usage,least.usage/LEAST),type:Math.min(context,least.context/LEAST)}
}

const picture=(inner:string)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/>'+inner+'</svg>'
const ICON=picture('<path class="low" d="M3 14.5h18"/><path class="side" d="M14.5 4v16"/>')
const SPLIT=picture('<path class="under" d="M12 4v16M15 10l2 2-2 2"/><path class="beside" d="M3 12h18M10 15l2 2 2-2"/>')
const ASSISTANTS=['claude','codex'] as const
/** The share of the first of two contexts, so that each keeps `least` pixels. */
export const shareOf=(wish:number,total:number,least:number)=>total<=2*least?.5:between(least/total,wish,1-least/total)
const KEYS={usage:'spark-dock-px',context:'spark-context-px'}

export type DockChoice={dock?:Dock;place?:Place}
export function usageDock(meter:HTMLElement,hud:HTMLElement,detail:ReturnType<typeof usageDetail>,changed:(context:number)=>void,chosen:(choice:DockChoice)=>void){
  const {body}=document,{box:drawer,rest}=detail,grip=document.getElementById('spark-grip')!,tools=document.getElementById('spark-tools')!,main=document.querySelector('main')!
  const make=<K extends keyof HTMLElementTagNameMap>(tag:K,id:string,into?:HTMLElement)=>{const e=document.createElement(tag);e.id=id;into?.append(e);return e}
  const named=(e:HTMLElement,text:string)=>{const t=document.createElement('strong');t.textContent=text;e.className='spark-head';e.prepend(t)}
  const dash=make('aside','spark-dash'),edge=make('div','spark-edge',dash),head=make('div','spark-dash-head',dash),list=make('div','spark-dash-list',dash)
  const second=make('aside','spark-context'),split=make('div','spark-split',second),title=make('div','spark-context-head'),cut=make('div','spark-share')
  named(head,'Usage');named(title,'Context')
  const panes=ASSISTANTS.map(id=>{
    const pane=document.createElement('section'),head=document.createElement('div');pane.className='spark-pane';pane.dataset.provider=id
    named(head,(id==='claude'?'Claude':'Codex')+' context');pane.append(head,detail.panes[id]);second.append(pane)
    return {id,pane,head,body:detail.panes[id]}
  })
  for(const [e,name] of [[dash,'Usage'],[second,'Context']] as const)e.setAttribute('aria-label',name)
  const toggle=make('button','spark-dock-toggle'),part=make('button','spark-context-toggle',title);toggle.innerHTML=ICON;part.innerHTML=SPLIT
  let dock:Dock='bottom',place:Place='under',usage=1,context=1,share=.5
  const wish={usage:0,context:0},shown={usage:0,context:0}
  try{for(const k of ['usage','context'] as const)wish[k]=Math.max(0,Number(localStorage.getItem(KEYS[k]))||0);share=Number(localStorage.getItem('spark-share'))||.5}catch{/* Storage may be disabled. */}
  const right=()=>body.dataset.dock==='right',there=()=>panes.filter(p=>hud.querySelector('[data-provider='+p.id+']:not([hidden])'))
  const could=()=>{const n=there().length;return n?twoPanels(innerWidth,wish,usage,context,n>1&&innerHeight<400):undefined},pair=()=>place==='beside'?could():undefined
  const label=(e:HTMLElement,text:string)=>{e.title=text;e.setAttribute('aria-label',text)}
  const move=(side:boolean)=>{
    if(side){main.after(dash);head.append(tools);tools.prepend(toggle);list.append(meter,hud);drawer.hidden=false;drawer.style.height=''}
    else if(dash.isConnected){dash.after(grip,drawer,meter,hud);hud.append(tools);dash.remove();second.remove();title.remove();rest.remove();detail.apart=false;drawer.hidden=true}
    if(!side)meter.append(toggle)
    if(side)body.dataset.dock='right';else delete body.dataset.dock
    label(toggle,side?'Show the usage below the island':'Show the usage on the right')
  }
  /** The context goes under the usage, or into the panels of Claude and Codex. */
  const settle=(own:boolean)=>{
    const now=there();detail.apart=own
    if(own){
      if(!second.isConnected){dash.after(second);list.append(rest);title.remove();drawer.remove()}
      for(const p of panes)p.pane.hidden=!now.includes(p)
      // Only when it changes: an element that is put in again loses the pointer that pulls it, and the focus.
      if(part.parentElement!==now[0].head)now[0].head.append(part)
      if(!now[1])cut.remove();else if(cut.parentElement!==now[1].pane)now[1].pane.prepend(cut)
    }else if(drawer.parentElement!==list){list.append(title,drawer);title.append(part);second.remove();rest.remove()}
    label(part,own?'Show the context under the usage':'Show the context of Claude and Codex in their own panels')
  }
  /** Side by side where both can be read, otherwise one above the other. */
  const arrange=(width:number,type:number)=>{
    const now=there(),least=LEAST*Math.max(1,type),row=now.length>1&&width>=2*least,total=row?width:innerHeight,first=now.length>1?shareOf(share,total,row?least:72):1
    second.dataset.flow=row?'row':'stack';cut.setAttribute('aria-orientation',row?'vertical':'horizontal');limits(cut,0,first*100,100)
    for(const [i,p] of now.entries()){
      const part=i?1-first:first;p.pane.style.flex=part+' 1 0px'
      p.body.style.setProperty('--type',type.toFixed(2));p.body.dataset.context=(row?width*part:width)/type<236?'narrow':'wide'
    }
  }
  const zoom=(z:number)=>{for(const e of [meter,hud])e.style.zoom=z===1?'':String(z)}
  const limits=(e:HTMLElement,least:number,now:number,most:number)=>{for(const [k,v] of [['min',least],['now',now],['max',most]] as const)e.setAttribute('aria-value'+k,String(Math.round(v)))}
  const fit=()=>{
    // With everything hidden there is nothing to put on the side.
    const some=!meter.hidden||!!hud.querySelector('.quota-provider:not([hidden])'),side=some&&beside(dock,innerWidth,innerHeight),was=right()
    toggle.hidden=!beside('right',innerWidth,innerHeight)
    if(side!==was||!toggle.isConnected)move(side)
    if(side){
      const two=pair();let z:number,type:number
      settle(!!two);part.hidden=!two&&!could()
      if(two){
        shown.usage=two.usage;shown.context=two.context;z=two.zoom;type=two.type
        second.style.width=two.context+'px';arrange(two.context,type);limits(edge,two.least.usage,two.usage,two.room-two.least.context);limits(split,two.least.context,two.context,two.room-two.least.usage)
      }else{
        const most=widest(innerWidth),least=narrowest(innerWidth,usage,context);z=Math.min(usage,most/LEAST);type=Math.min(context,most/LEAST)
        shown.usage=between(least,wish.usage||usual(innerWidth)*Math.max(1,usage,context),most);shown.context=0;limits(edge,least,shown.usage,most)
      }
      dash.style.width=shown.usage+'px';zoom(z);drawer.style.setProperty('--type',type.toFixed(2))
      // What fits side by side depends on the size of the letters too.
      const room=shown.usage/z;dash.dataset.usage=room>=297?'row':room>=265?'pair':'list'
      const under=Math.min(type,shown.usage/LEAST);rest.style.setProperty('--type',under.toFixed(2))
      drawer.dataset.context=rest.dataset.context=shown.usage/under<236?'narrow':'wide'
    }
    if(!side){delete drawer.dataset.context;zoom(1);zoom(+below(usage,innerWidth,innerHeight,meter.offsetHeight+hud.offsetHeight).toFixed(3))}
    changed(context)
  }
  const save=()=>{try{for(const k of ['usage','context'] as const)if(wish[k])localStorage.setItem(KEYS[k],String(Math.round(wish[k])))}catch{/* Storage may be disabled. */}}
  /** An edge that is pulled, stepped with the arrow keys, and double-clicked. `set` gets the new width and the widths from which the pull began. */
  const pull=(e:HTMLElement,of:'usage'|'context',set:(value:number,from:{usage:number;context:number})=>void,twice:()=>void)=>{
    let from:{x:number;usage:number;context:number}|undefined,late=0,next=0
    e.className='spark-edge';e.tabIndex=0;label(e,'Width of the '+of+' panel');e.title='Pull left or right to change the width \u00b7 Double-click for more or less'
    e.setAttribute('role','separator');e.setAttribute('aria-orientation','vertical')
    e.onpointerdown=p=>{if(p.button)return;from={x:p.clientX,...shown};e.setPointerCapture(p.pointerId);e.dataset.held='true';p.preventDefault();e.focus({preventScroll:true})}
    // The island is drawn again for each width, so one change per picture is enough.
    e.onpointermove=p=>{if(!from)return;next=from[of]+from.x-p.clientX;late||=requestAnimationFrame(()=>{late=0;if(from)set(next,from)})}
    const drop=()=>{if(!from)return;if(late){cancelAnimationFrame(late);late=0;set(next,from)}from=undefined;delete e.dataset.held;save()}
    e.onpointerup=e.onpointercancel=e.onlostpointercapture=drop
    e.ondblclick=()=>{twice();save()}
    e.onkeydown=k=>{
      const to=({ArrowLeft:shown[of]+STEP,ArrowRight:shown[of]-STEP,Home:LEAST,End:1e4} as Record<string,number>)[k.key]
      if(to===undefined)return
      k.preventDefault();k.stopPropagation();set(to,{...shown});save()
    }
  }
  const setUsage=(value:number)=>{const two=pair();wish.usage=two?between(two.least.usage,value,two.room-two.least.context):between(LEAST,value,widest(innerWidth));fit()}
  /** The edge between both panels gives to one what it takes from the other. When the usage can spare no more, the island does. */
  const setContext=(value:number,from:{usage:number;context:number})=>{
    const two=pair();if(!two)return
    wish.context=between(two.least.context,value,two.room-two.least.usage)
    wish.usage=Math.max(two.least.usage,Math.min(two.room,from.usage+from.context)-wish.context);fit()
  }
  pull(edge,'usage',setUsage,()=>setUsage(shown.usage<Number(edge.getAttribute('aria-valuemax'))-8&&shown.usage<WIDE-8?WIDE:usual(innerWidth)))
  pull(split,'context',setContext,()=>setContext(shown.context<Number(split.getAttribute('aria-valuemax'))-8&&shown.context<WIDE-8?WIDE:LEAST,{...shown}))
  // The edge between Claude and Codex, upright or flat.
  const setShare=(value:number)=>{share=between(.02,value,.98);fit()},keepShare=()=>{try{localStorage.setItem('spark-share',share.toFixed(3))}catch{/* Storage may be disabled. */}}
  cut.className='spark-edge';cut.tabIndex=0;cut.setAttribute('role','separator');label(cut,'Edge between the contexts of Claude and Codex');cut.title='Pull to give one of them more room \u00b7 Double-click for equal parts'
  let held=false,wait=0
  cut.onpointerdown=p=>{if(p.button)return;held=true;cut.setPointerCapture(p.pointerId);cut.dataset.held='true';p.preventDefault();cut.focus({preventScroll:true})}
  cut.onpointermove=p=>{
    if(!held)return
    const r=second.getBoundingClientRect(),to=second.dataset.flow==='row'?(p.clientX-r.left)/r.width:(p.clientY-r.top)/r.height
    cancelAnimationFrame(wait);wait=requestAnimationFrame(()=>setShare(to))
  }
  cut.onpointerup=cut.onpointercancel=cut.onlostpointercapture=()=>{if(held){held=false;delete cut.dataset.held;requestAnimationFrame(keepShare)}}
  cut.ondblclick=()=>{setShare(.5);keepShare()}
  cut.onkeydown=k=>{
    const now=Number(cut.getAttribute('aria-valuenow'))/100,to=({ArrowLeft:now-.05,ArrowUp:now-.05,ArrowRight:now+.05,ArrowDown:now+.05,Home:0,End:1} as Record<string,number>)[k.key]
    if(to===undefined)return
    k.preventDefault();k.stopPropagation();setShare(to);keepShare()
  }
  toggle.onclick=()=>{const to=right()?'bottom':'right';show(to);chosen({dock:to})}
  part.onclick=()=>{const to=place==='beside'?'under':'beside';put(to);chosen({place:to})}
  const show=(to:Dock)=>{dock=to;fit()},put=(to:Place)=>{place=to;fit()}
  const size=(figures:number,details:number)=>{usage=figures/100;context=details/100;fit()}
  addEventListener('resize',fit)
  return {show,put,fit,size}
}
export const dockCSS=`
  #spark-dock-toggle{display:grid;place-items:center;flex:none;width:18px;height:16px;padding:0;border:0;border-radius:4px;background:none;color:var(--vscode-descriptionForeground,#adb5c0)}
  #spark-dock-toggle[hidden],body[data-settings=true] #spark-dock-toggle{display:none}
  #spark-dock-toggle:hover{color:inherit;background:var(--vscode-toolbar-hoverBackground,#ffffff18)}
  #spark-dock-toggle svg{width:14px;height:14px}
  #spark-dock-toggle .low,body[data-dock=right] #spark-dock-toggle .side{display:none}
  body[data-dock=right] #spark-dock-toggle .low{display:block}
  #spark-meter:has(>#spark-dock-toggle:not([hidden])){grid-template-columns:repeat(2,minmax(0,1fr)) auto auto auto}
  body[data-dock=right]{flex-direction:row}
  body[data-dock=right] main{min-width:0}
  body[data-dock=right] #spark-grip{display:none}
  :is(#spark-dash,#spark-context){position:relative;flex:none;display:flex;flex-direction:column;box-sizing:border-box;min-width:0;height:100%;
    border-left:1px solid var(--vscode-widget-border,#2d303a);color:var(--vscode-foreground,#e5eef5);
    background:linear-gradient(200deg,#8b7cf60d,#61c7be08 60%,transparent),var(--vscode-sideBar-background,#17181c);
    font:11px/1.2 var(--vscode-font-family,sans-serif);font-variant-numeric:tabular-nums}
  :is(body[data-clean=true],body[data-settings=true]) :is(#spark-dash,#spark-context){display:none}
  .spark-edge{position:absolute;z-index:4;left:-4px;top:0;bottom:0;width:8px;cursor:ew-resize;touch-action:none;outline:none}
  .spark-edge:before{content:'';position:absolute;left:3px;top:0;bottom:0;width:2px;opacity:0;background:var(--vscode-sash-hoverBorder,var(--vscode-focusBorder,#83d9c7));transition:opacity .15s}
  .spark-edge:is(:hover,:focus-visible,[data-held]):before{opacity:1}
  .spark-edge:after{content:'';position:absolute;left:2px;top:50%;width:3px;height:34px;margin-top:-17px;border-radius:3px;background:var(--vscode-descriptionForeground,#adb5c0);opacity:.55;transition:opacity .15s}
  .spark-edge:is(:hover,:focus-visible,[data-held]):after{opacity:0}
  .spark-head{flex:none;display:flex;align-items:center;justify-content:space-between;height:28px;padding:0 5px 0 11px;box-sizing:border-box;border-bottom:1px solid var(--vscode-widget-border,#2d303a)}
  .spark-head strong{font-size:10px;font-weight:650;letter-spacing:.08em;text-transform:uppercase;color:var(--vscode-descriptionForeground,#adb5c0)}
  #spark-dash-head #spark-tools{display:flex;flex-direction:row;gap:1px}
  #spark-dash-head #spark-tools button{width:22px;height:22px;border-radius:5px}
  #spark-dash-head #spark-tools button[hidden],body[data-native=true] #spark-dash-head #spark-pin{display:none}
  #spark-dash-head #spark-tools svg{width:15px;height:15px}
  :is(#spark-dash-list,.spark-pane>.spark-cards){flex:1;min-height:0;overflow:hidden auto;scrollbar-width:thin;overscroll-behavior:contain;
    /* A shade at the lower edge while there is more below it: the first layer moves with the content and covers it at the end. */
    background:linear-gradient(transparent,var(--vscode-sideBar-background,#17181c) 60%) bottom/100% 34px no-repeat local,linear-gradient(transparent,color-mix(in srgb,var(--vscode-foreground,#e5eef5) 20%,transparent)) bottom/100% 14px no-repeat scroll}
  #spark-dash #spark-meter{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px 10px;padding:8px 11px 9px;border:0;background:none;font-size:11px}
  #spark-dash #spark-meter[hidden]{display:none}
  #spark-dash #spark-meter span{display:flex;flex-wrap:wrap;gap:3px 5px}
  #spark-dash #spark-meter span:has(canvas){grid-column:1/-1}
  #spark-dash #spark-meter .own{margin-left:auto}
  #spark-dash #spark-meter canvas{flex:none;width:100%;height:clamp(12px,6vh,30px);border-radius:3px;background:color-mix(in srgb,var(--vscode-foreground,#e5eef5) 5%,transparent)}
  #spark-dash #spark-meter #ram-size{display:block;font-size:10px}
  #spark-dash #spark-meter #fps{gap:4px}
  #spark-dash #spark-meter b{margin:0}
  #spark-dash #arena-hud{display:block;height:auto;max-height:none;padding:0 11px;border:0;background:none;overflow:visible}
  #spark-dash #arena-hud .quota-provider{display:grid;grid-template-columns:minmax(0,1fr);gap:5px;padding:8px 0;border-top:1px solid var(--vscode-widget-border,#2d303a)}
  #spark-dash #arena-hud .quota-provider[hidden]{display:none}
  #spark-dash #arena-hud .quota-provider-name{font-size:11.5px}
  #spark-dash #arena-hud .quota-provider-name span{display:inline}
  #spark-dash #arena-hud .quota,#spark-dash #arena-hud .quota[data-key=hp]{display:grid;grid-template-columns:2.7em auto minmax(0,1fr);gap:3px 4px;line-height:13px}
  #spark-dash #arena-hud .quota .meter{height:3px;order:0;opacity:1}
  #spark-dash #arena-hud .quota output{font-size:12px;font-weight:600;text-align:left}
  #spark-dash #arena-hud .quota:before{font-size:10px}
  #spark-dash #arena-hud .quota .reset{display:block;grid-row:1;grid-column:3;font-size:10.5px;text-align:right;color:var(--vscode-descriptionForeground,#a5adb8)}
  #spark-dash #hydrogen-link{justify-content:flex-start;gap:8px;font-size:11px}
  /* The quotas are listed above already. */
  :is(#spark-dash,#spark-context) #spark-detail{overflow:visible;background:none;border:0}
  #spark-context{flex-direction:row}
  #spark-context[data-flow=stack]{flex-direction:column}
  .spark-pane{position:relative;display:flex;flex-direction:column;min-width:0;min-height:0;box-sizing:border-box}
  .spark-pane[hidden]{display:none}
  #spark-context[data-flow=row] .spark-pane:not([hidden])+.spark-pane{border-left:1px solid var(--vscode-widget-border,#2d303a)}
  #spark-context[data-flow=stack] .spark-pane:not([hidden])+.spark-pane{border-top:1px solid var(--vscode-widget-border,#2d303a)}
  .spark-pane .spark-head strong{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  #spark-context[data-flow=stack] #spark-share{inset:-4px 0 auto;width:auto;height:8px;cursor:ns-resize}
  #spark-context[data-flow=stack] #spark-share:before{inset:3px 0 auto;width:auto;height:2px}
  #spark-context[data-flow=stack] #spark-share:after{left:50%;top:2px;width:34px;height:3px;margin:0 0 0 -17px}
  /* In the column it is a heading, in its own panel the title. */
  #spark-dash-list>.spark-head{border-top:1px solid var(--vscode-widget-border,#2d303a);border-bottom:0;height:27px}
  #spark-context-toggle{display:grid;place-items:center;flex:none;width:22px;height:22px;padding:0;border:0;border-radius:5px;background:none;color:inherit}
  #spark-context-toggle[hidden],#spark-dash #spark-context-toggle .beside,#spark-context #spark-context-toggle .under{display:none}
  #spark-context-toggle:hover{background:var(--vscode-toolbar-hoverBackground,#ffffff18)}
  #spark-context-toggle svg{width:15px;height:15px}
  :is(#spark-dash #spark-detail,.spark-cards) .limit{display:none}
  :is(#spark-dash,#spark-context) #spark-detail .card{padding:10px 11px}
  #spark-dash #spark-detail .card:first-child{padding-top:3px}
  #spark-dash .spark-cards{border-top:1px solid var(--vscode-widget-border,#2d303a)}
  .spark-cards .card{padding:10px 11px}
  @media(max-height:330px){
    .spark-head{height:24px}
    #spark-dash #spark-meter{gap:4px 10px;padding-block:5px 6px}
    #spark-dash #arena-hud .quota-provider{gap:3px;padding-block:5px}
    #spark-dash #arena-hud .quota,#spark-dash #arena-hud .quota[data-key=hp]{row-gap:1px;line-height:12px}
    #spark-dash #arena-hud .quota .meter{height:2px}
  }
  /* A narrow column: names take two lines, the shares are left to the bar above them. */
  :is(#spark-detail,.spark-cards)[data-context=narrow] header span{margin-left:0;flex-basis:100%}
  :is(#spark-detail,.spark-cards)[data-context=narrow] li{grid-template-columns:.65em minmax(0,1fr) auto}
  :is(#spark-detail,.spark-cards)[data-context=narrow] li span{white-space:normal}
  :is(#spark-detail,.spark-cards)[data-context=narrow] li small,:is(#spark-detail,.spark-cards)[data-context=narrow] .loads>span:first-child{display:none}
  :is(#spark-detail,.spark-cards)[data-context=narrow] .loads{grid-template-columns:minmax(0,.7fr) minmax(0,1.3fr)}
  :is(#spark-detail,.spark-cards)[data-context=narrow] .loads>span{grid-column:1/-1;margin-top:.2em}
  /* As wide as this, everything of one kind stands side by side. */
  #spark-dash:not([data-usage=list]) #spark-meter{grid-template-columns:repeat(2,minmax(0,1fr));column-gap:14px}
  #spark-dash:not([data-usage=list]) #spark-meter span:has(canvas){grid-column:auto}
  #spark-dash[data-usage=row] #arena-hud .quota-provider{grid-template-columns:1.1fr 1.25fr .75fr;column-gap:12px}
  #spark-dash[data-usage=row] #arena-hud .quota-provider-name{grid-column:1/-1}
  #spark-dash[data-usage=row] #arena-hud .quota,#spark-dash[data-usage=row] #arena-hud .quota[data-key=hp]{grid-template-columns:auto auto minmax(0,1fr)}
`
