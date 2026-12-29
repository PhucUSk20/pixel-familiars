import {SealTower,marks,relic} from './seal-tower'
import type {World} from './world'

const key='spark-seal-marks-v1',book='spark-constellations-v1',autoKey='spark-seal-auto'
export function restoreMarks(w:World){
  try{
    const entries:unknown=JSON.parse(localStorage.getItem(key)??'[]')
    if(Array.isArray(entries))for(const pair of entries){
      if(Array.isArray(pair)&&typeof pair[0]==='string'&&Number.isInteger(pair[1])&&marks[pair[1]])w.sealMarks.set(pair[0],pair[1])
    }
  }catch{/* Storage may be disabled. */}
}
export function towerPanel(toggle:HTMLButtonElement,current:()=>World){
  const panel=document.createElement('section'),title=document.createElement('strong'),hint=document.createElement('p')
  const auto=document.createElement('button'),leave=document.createElement('button'),archive=document.createElement('button')
  const list=document.createElement('div')
  const records=new Map<string,string[]>()
  let enabled=true,next=180,owner=current(),site:SealTower|undefined,stamp='',open=false,closed=false
  try{
    enabled=localStorage.getItem(autoKey)!=='off'
    const entries:unknown=JSON.parse(localStorage.getItem(book)??'[]')
    if(Array.isArray(entries))for(const item of entries){
      if(!Array.isArray(item)||typeof item[0]!=='string'||!Array.isArray(item[1])||!item[1].every((x:unknown)=>typeof x==='string'))continue
      const ids=JSON.parse(item[0])
      if(Array.isArray(ids)&&ids.length&&ids.every(id=>typeof id==='string'))records.set(item[0],item[1])
    }
  }catch{/* An empty journal also works offline. */}
  panel.id='spark-seals';panel.hidden=true
  panel.setAttribute('aria-label','Seal Tower')
  hint.setAttribute('aria-live','polite')
  function refresh(){
    auto.textContent=enabled?'Auto on':'Auto off'
    auto.setAttribute('aria-pressed',String(enabled))
    archive.textContent='Stars · '+records.size
    archive.setAttribute('aria-expanded',String(open))
    list.replaceChildren()
    if(!open)return
    for(const [id,names] of [...records].reverse()){
      const {stars,name}=relic(JSON.parse(id))
      const row=document.createElement('article'),chart=document.createElement('canvas'),text=document.createElement('span')
      chart.width=chart.height=92
      const ctx=chart.getContext('2d')!
      ctx.strokeStyle='#7aafae';ctx.fillStyle='#ffde92'
      stars.forEach(([x,y],i)=>{
        const [u,v]=stars[(i+2)%stars.length]
        ctx.beginPath();ctx.moveTo(46+7*x,46-7*y);ctx.lineTo(46+7*u,46-7*v);ctx.stroke()
      })
      for(const [x,y] of stars){ctx.beginPath();ctx.arc(46+7*x,46-7*y,3,0,Math.PI*2);ctx.fill()}
      text.textContent=name+'\n'+names.join(' · ')
      row.append(chart,text);list.append(row)
    }
  }
  auto.onclick=()=>{
    enabled=!enabled
    try{localStorage.setItem(autoKey,enabled?'on':'off')}catch{/* session only */}
    refresh()
  }
  archive.onclick=()=>{open=!open;refresh()}
  leave.onclick=()=>{
    const w=current()
    if(w.tower&&!w.tower.end)w.tower.finish(w,'released')
    closed=true;open=false;refresh()
  }
  panel.append(title,hint,auto,archive,leave,list)
  refresh()
  toggle.oncontextmenu=e=>{
    e.preventDefault();open=!open;closed=false;refresh()
  }
  toggle.onclick=()=>{
    closed=false
    const w=current()
    // Two wonders at once would be too much.
    if((w.colossus||w.cataclysm||w.ruin||w.sign)&&!w.tower)return
    if(!w.tower&&!open)w.tower=new SealTower(w.time)
    else {open=!open;refresh()}
  }
  function update(w:World,hidden:boolean){
    if(owner!==w){owner=w;next=180;open=false;refresh()}
    if(!hidden&&enabled&&!open&&!w.tower&&!w.sanctuary&&!w.colossus&&!w.cataclysm&&!w.ruin&&!w.sign&&w.creatures.length&&w.time>=next)w.tower=new SealTower(w.time)
    const t=w.tower
    if(site!==t){
      site=t;stamp='';closed=false
      if(t)next=w.time+720
      toggle.setAttribute('aria-pressed',String(!!t))
    }
    if(toggle.hidden!==hidden)toggle.hidden=hidden
    const hide=hidden||closed||!t&&!open
    if(panel.hidden!==hide)panel.hidden=hide
    const age=t?w.time-t.start:0
    const phase=!t?'journal':t.end??(!t.result?'gathering':age<4.2?'binding':age<10?'bound':age<15?'reveal':'return')
    if(phase===stamp)return
    stamp=panel.dataset.phase=phase
    const count=t?.cells.length??0
    panel.dataset.count=String(count)
    leave.textContent=t&&!t.end?'Release':'Close'
    title.textContent='Seal Tower'
    if(!t){title.textContent='Constellations';hint.textContent='One star chart per group.';return}
    if(t.end==='released'){hint.textContent='The altar sinks. All pets are free.';return}
    if(!t.result){hint.textContent='The altar rises from the water…';return}
    const {name,key:id}=t.result
    title.textContent=age<4.2?'Seal Tower · Gathering':age<10?'Seal Tower · '+count+' bound':name
    hint.textContent=phase==='return'?'Returning the pets…':phase==='reveal'?'A constellation forms':phase==='bound'?'Each legend answers in its own way':count+' pets · One constellation'
    if(t.end==='won'){
      const known=records.has(id)
      records.set(id,t.cells.map(c=>c.pet.name))
      hint.textContent=(known?'Rediscovered':'New chart')+' · '+count+' pets released'
      try{
        localStorage.setItem(key,JSON.stringify([...w.sealMarks]))
        localStorage.setItem(book,JSON.stringify([...records]))
      }catch{hint.textContent+=' · Session only'}
      refresh()
    }
  }
  return {panel,update}
}
