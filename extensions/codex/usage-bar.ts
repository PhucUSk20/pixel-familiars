/** The usage bar below the island. Its upper edge can be pulled up like a drawer: the higher it is, the more it tells. */
const KEY='spark-bar-size',STEP=40,SHUT=30,LARGEST=1.6
/** The island keeps at least this much: a share of the panel, and pixels. */
const ISLAND=[.36,120] as const
/** How high the drawer may be in a panel of this height, above a bar that is `natural` high. */
export const room=(panel:number,natural:number)=>natural>0?Math.max(0,panel-Math.max(panel*ISLAND[0],ISLAND[1])-natural):0
/** Less than a line is not worth showing, so the drawer shuts. */
export const settle=(wish:number)=>wish<SHUT?0:wish

export function usageBar(meter:HTMLElement,hud:HTMLElement,drawer?:HTMLElement,opened?:()=>void){
  const grip=document.createElement('div'),{body}=document
  grip.id='spark-grip';grip.tabIndex=0
  grip.title='Pull up for more about the usage \u00b7 Double-click to open or shut'
  for(const [k,v] of Object.entries({role:'separator','aria-orientation':'horizontal','aria-label':'Details of the usage: pull up to see more','aria-valuemin':'0'}))grip.setAttribute(k,v)
  meter.before(grip);if(drawer)meter.before(drawer)
  // What the viewer asked for, in pixels. A low panel may show less of it for a while.
  let wish=0,natural=0,shown=0,size=1
  try{wish=Math.max(0,Number(localStorage.getItem(KEY+'-px'))||0)}catch{/* Storage may be disabled. */}
  const save=()=>{wish=settle(wish);fit();try{localStorage.setItem(KEY+'-px',String(Math.round(wish)))}catch{/* Storage may be disabled. */}}
  const most=()=>room(innerHeight,natural)
  /** Where everything fits, the letters use the space that is left. */
  const type=()=>{
    if(!drawer||drawer.hidden||body.dataset.dock==='right')return
    for(let t=LARGEST;;t-=.05){
      drawer.style.setProperty('--type',(Math.max(1,t)*size).toFixed(2))
      if(t<=1||drawer.scrollHeight<=drawer.clientHeight+1&&drawer.scrollWidth<=drawer.clientWidth+1)break
    }
  }
  const fit=()=>{
    // Beside the island it has another edge, see usage-dock.ts.
    if(body.dataset.dock==='right'){delete body.dataset.grown;return}
    natural=Math.round(meter.getBoundingClientRect().height+hud.getBoundingClientRect().height);grip.hidden=!natural||!drawer
    shown=Math.min(wish,most())
    grip.setAttribute('aria-valuemax',String(Math.round(most())));grip.setAttribute('aria-valuenow',String(Math.round(shown)))
    if(!drawer)return
    const open=shown>=1,was=!drawer.hidden
    drawer.hidden=!open;body.dataset.grown=String(open);drawer.style.height=open?shown+'px':''
    if(open&&!was)opened?.()
    type()
  }
  const set=(value:number)=>{wish=Math.max(0,Math.min(most(),value));fit()}
  let from:{y:number;size:number}|undefined
  grip.onpointerdown=e=>{if(e.button)return;from={y:e.clientY,size:shown};grip.setPointerCapture(e.pointerId);grip.dataset.held='true';e.preventDefault();grip.focus({preventScroll:true})}
  grip.onpointermove=e=>{if(from&&natural)set(from.size+from.y-e.clientY)}
  const drop=()=>{if(!from)return;from=undefined;delete grip.dataset.held;save()}
  grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=drop
  /** Open far enough to see all of it, where the panel has the room. */
  grip.ondblclick=()=>{
    if(shown){set(0);save();return}
    set(most());drawer?.style.setProperty('--type',String(size))
    const inner=drawer?.firstElementChild as HTMLElement|null|undefined;if(drawer&&inner)set(Math.min(most(),inner.offsetHeight+drawer.offsetHeight-drawer.clientHeight+2))
    save()
  }
  grip.onkeydown=e=>{
    const next=({ArrowUp:shown+STEP,ArrowDown:shown-STEP,Home:0,End:1e4} as Record<string,number>)[e.key]
    if(next===undefined)return
    e.preventDefault();e.stopPropagation();set(next);save()
  }
  addEventListener('resize',fit);fit()
  return {fit,type,/** The letters of the drawer never get smaller than this, 1 is the usual size. */size(to:number){size=to;fit()}}
}
