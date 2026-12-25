/** The usage bar below the island. Its upper edge can be dragged to make it taller, and everything in it larger. */
const KEY='spark-bar-size',MOST=3.2,STEP=.15
/** The island keeps at least this much: a share of the panel, and pixels. */
const ISLAND=[.4,120] as const
/** How often the bar may grow in a panel of this height, when it is `natural` high by itself. */
export const limit=(panel:number,natural:number)=>natural>0?Math.max(1,Math.min(MOST,(panel-Math.max(panel*ISLAND[0],ISLAND[1]))/natural)):1
/** Letters grow more slowly than the bar, so the numbers keep some air. */
export const letters=(grow:number)=>Math.min(1.9,1+(grow-1)*.6)

export function usageBar(meter:HTMLElement,hud:HTMLElement){
  const grip=document.createElement('div'),{body}=document
  grip.id='spark-grip';grip.tabIndex=0
  grip.title='Drag to resize the usage bar \u00b7 Double-click for its usual size'
  for(const [k,v] of Object.entries({role:'separator','aria-orientation':'horizontal','aria-label':'Size of the usage bar','aria-valuemin':'100'}))grip.setAttribute(k,v)
  meter.before(grip)
  // What the viewer asked for. A low panel may show less of it for a while.
  let wish=1,natural=0,shown=1
  try{wish=Math.max(1,Math.min(MOST,Number(localStorage.getItem(KEY))||1))}catch{/* Storage may be disabled. */}
  const save=()=>{try{localStorage.setItem(KEY,wish.toFixed(3))}catch{/* Storage may be disabled. */}}
  const tight=()=>[...Array.from(hud.querySelectorAll<HTMLElement>('.quota,.quota-provider-name,#hydrogen-link')),...Array.from(meter.querySelectorAll<HTMLElement>('span'))]
    .some(e=>e.offsetParent&&(e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+2))
  const fit=()=>{
    // Measure the usual size first: it depends on the panel and on the rows that are shown.
    delete body.dataset.grown;hud.style.height=meter.style.height=''
    const high=[meter.offsetHeight,hud.offsetHeight];natural=high[0]+high[1]
    grip.hidden=!natural
    const most=limit(innerHeight,natural);shown=Math.min(wish,most)
    grip.setAttribute('aria-valuemax',String(Math.round(most*100)));grip.setAttribute('aria-valuenow',String(Math.round(shown*100)))
    if(shown<1.02||!natural)return
    const cramped=tight()
    body.dataset.grown='true'
    if(high[0])meter.style.height=high[0]*shown+'px'
    if(high[1])hud.style.height=high[1]*shown+'px'
    body.style.setProperty('--bar-grow',shown.toFixed(3))
    // In a narrow panel the letters stop where the numbers would be cut.
    for(let type=letters(shown);;type=Math.max(1,type-.06)){
      body.style.setProperty('--bar-type',type.toFixed(3))
      if(type<=1||cramped||!tight()){if(cramped)body.style.setProperty('--bar-type','1');break}
    }
  }
  const set=(value:number)=>{wish=Math.max(1,Math.min(limit(innerHeight,natural),value));fit()}
  let from:{y:number;size:number}|undefined
  grip.onpointerdown=e=>{if(e.button)return;from={y:e.clientY,size:shown};grip.setPointerCapture(e.pointerId);grip.dataset.held='true';e.preventDefault();grip.focus({preventScroll:true})}
  grip.onpointermove=e=>{if(from&&natural)set(from.size+(from.y-e.clientY)/natural)}
  const drop=()=>{if(!from)return;from=undefined;delete grip.dataset.held;save()}
  grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=drop
  grip.ondblclick=()=>{set(1);save()}
  grip.onkeydown=e=>{
    const next=({ArrowUp:shown+STEP,ArrowDown:shown-STEP,Home:1,End:MOST} as Record<string,number>)[e.key]
    if(next===undefined)return
    e.preventDefault();e.stopPropagation();set(next);save()
  }
  addEventListener('resize',fit);fit()
  return {fit}
}
