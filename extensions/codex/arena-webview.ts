import {showSkills} from './skill-picker'
import {LanternValley} from './lantern-valley'
import {WorldTouch} from './world-touch'
import {RandomWorld} from './random-world'
import {PORTAL_FORMS} from './portal-paradox-life'
import {RIDER_FORMS} from './rider-life'
import {AVIAN_FORMS} from './avian-life'
import {GALAR_FORMS} from './galar-life'
import {KALOS_FORMS} from './kalos-life'
import {UNOVA_FORMS} from './unova-life'
import {ORIGIN_PETS, loadOriginAtlases} from './origin-trio'
import {arenaHudState, arenaUsageRows, arenaReset} from './arena-hud'
import {DEOXYS_FORMS} from './deoxys-rig'
import {catalogByGeneration, hiddenForms, PET_CATALOG, readHiddenPets} from './hidden-pets'
declare function acquireVsCodeApi():{postMessage(message:unknown):void}
type WebViewBridge={postMessage:(text:string)=>void;addEventListener:(name:'message',receive:(e:MessageEvent)=>void)=>void}
const bridge=document.body.dataset.native==='true'?(window as Window&{chrome?:{webview?:WebViewBridge}}).chrome?.webview:undefined
const api=typeof acquireVsCodeApi==='function'?acquireVsCodeApi():bridge?{postMessage:(message:unknown)=>bridge.postMessage(JSON.stringify(message))}:undefined
bridge?.addEventListener('message',({data})=>window.dispatchEvent(new MessageEvent('message',{data})))
let hydrogen:{count?:number,reset?:number,context?:number,partial?:boolean}={}
const limitsButton=document.querySelector<HTMLButtonElement>('#hydrogen-link')!
limitsButton.onclick=()=>api?.postMessage({type:'hydrogen-limits'})
window.addEventListener('message',event=>{
  if(event.data?.type!=='hydrogen'||!event.data.stats)return
  hydrogen=event.data.stats
  renderUsage()
})
let usage = arenaHudState(undefined), lastUsageKey = ''
function renderUsage(now = Date.now()): void {
  const key = JSON.stringify([usage, hydrogen, Math.floor(now / 60_000)])
  if (key === lastUsageKey) return
  lastUsageKey = key
  const details:string[]=[]
  const fresh=typeof hydrogen.reset==='number' && hydrogen.reset*1000>now
  const limit=20
  const used=fresh && Number.isSafeInteger(hydrogen.count) && typeof hydrogen.count==='number' && hydrogen.count>=0 ? hydrogen.count : undefined
  const left=Math.max(0,limit-(used??0))
  const estimate=used===undefined?'Default until chat data is available':hydrogen.partial?'Partial workspace estimate':'Workspace estimate'
  limitsButton.querySelector('strong')!.textContent=left+'/'+limit
  limitsButton.title=estimate+'. Open AI Studio for actual project limits.'
  limitsButton.setAttribute('aria-label',left+' of '+limit+' chats remaining. '+limitsButton.title)
  const day={provider:'google',key:'day',label:'Day',value:Math.round(left*100/limit),reset:fresh?arenaReset(hydrogen.reset,now):''} as const
  const ctx=document.querySelector<HTMLElement>('[data-provider=google] [data-key=hp]')!
  const pct=fresh && typeof hydrogen.context==='number' && hydrogen.context>=0 && hydrogen.context<=100?hydrogen.context:undefined
  ctx.querySelector('output')!.textContent=pct===undefined?'\u2014':Math.round(pct)+'%'
  ctx.querySelector('i')!.style.width=(pct??0)+'%'
  for (const row of [...arenaUsageRows(usage, now),day]) {
    const selector = `.quota-provider[data-provider=${row.provider}] .quota[data-key=${row.key}]`
    const element = document.querySelector<HTMLElement>(selector)!, meter = element.querySelector<HTMLElement>('.meter')!
    const provider = row.provider === 'codex' ? 'Codex ' : row.provider === 'claude' ? 'Claude Code ' : 'Gemini 4 Hydrogen ('+estimate+') '
    const remaining = row.value === undefined ? 'unavailable' : `${Math.round(row.value)}%`
    element.querySelector('output')!.textContent = row.value === undefined ? '\u2014' : remaining
    if(provider&&row.reset&&row.value!==undefined)details.push(provider+row.label+'   '+row.reset)
    const reset = element.querySelector('.reset')
    if (reset) reset.textContent = row.reset && row.reset !== 'reset \u2014' ? row.reset.replace(/^reset /, '') : ''
    element.dataset.low = String(row.value !== undefined && row.value <= 20)
    meter.querySelector<HTMLElement>('i')!.style.width = `${row.value ?? 0}%`
    meter.setAttribute('aria-label', `${provider}${row.label} remaining: ${remaining}`)
    meter.setAttribute('aria-valuemin', '0'); meter.setAttribute('aria-valuemax', '100')
    if (row.value === undefined) meter.removeAttribute('aria-valuenow'); else meter.setAttribute('aria-valuenow', String(row.value))
    element.title = row.provider === 'claude' && row.key!=='hp' && !usage.claudeEnabled
      ? 'Enable Pixel Pet: Claude Rate Limits in Settings.'
      : `${provider}${row.label} remaining: ${remaining}${row.reset ? ' \u00b7 ' + row.reset : ''}`
  }
  details.push('Gemini: '+left+'/'+limit+' chats remaining. One chat can use multiple API requests. Click the count for project limits.')
  document.querySelector<HTMLElement>('#arena-details')!.textContent=details.join('\n')
}

window.addEventListener('message', (event: MessageEvent<unknown>) => {
  const message = event.data as { type?: unknown; usage?: unknown } | undefined
  if (message?.type !== 'arena-usage') return
  usage = arenaHudState(message.usage)
  renderUsage()
})
function resourcePlot(id:string,color:string){
  const label=document.getElementById(id+'-value')!
  const chart=(document.getElementById(id+'-plot') as HTMLCanvasElement).getContext('2d')!
  const history:number[]=[]
  return (value:number|null)=>{
    label.textContent=value===null?'\u2014':value+'%'
    if(value===null){history.length=0;chart.clearRect(0,0,240,32);return}
    history.push(value)
    if(history.length>30)history.shift()
    chart.clearRect(0,0,240,32)
    chart.beginPath()
    for(let i=0;i<history.length;i++){
      const x=history.length===1?240:i*240/(history.length-1),y=30-history[i]*.28
      if(!i)chart.moveTo(0,y)
      chart.lineTo(x,y)
    }
    chart.lineWidth=3;chart.strokeStyle=color;chart.stroke()
    chart.lineTo(240,32);chart.lineTo(0,32)
    chart.fillStyle=color+'33';chart.fill()
  }
}
const cpu=resourcePlot('cpu','#6eafff'),memory=resourcePlot('ram','#54c4a5')
const meter=document.getElementById('spark-meter')!
let sampledAt=0
window.addEventListener('message',({data})=>{
  if(data?.type!=='system'||!data.total||data.time===sampledAt)return
  sampledAt=data.time
  const ram=Math.round(100*data.used/data.total)
  const size=(data.used/2**30).toFixed(1)+' / '+(data.total/2**30).toFixed(1)+' GB'
  document.getElementById('ram-size')!.textContent=size
  meter.title=(data.remote?'Remote host ('+data.remote+')':'This computer')+' \u00b7 RAM '+size+' \u00b7 Last 60 seconds'
  if(data.remote&&!meter.querySelector('b')){
    const badge=document.createElement('b')
    badge.textContent='Remote'
    meter.prepend(badge)
  }
  cpu(data.cpu);memory(ram)
})
const mini=document.body.dataset.mini==='true'
let suspended=false
const settings=document.body.dataset.settings==='true'||(!api&&location.hash==='#pets')
document.body.dataset.settings=String(settings)
document.getElementById('arena-controls')!.hidden=!settings
if(!settings){
  renderUsage()
  api?.postMessage({type:'arena-ready',density:window.devicePixelRatio})
  if(!mini&&api){
    // A window-specific zoom change may never update the shared VS Code setting.
    const watchDensity=()=>{
      const density=window.devicePixelRatio
      window.matchMedia('(resolution: '+density+'dppx)').addEventListener('change',()=>{
        api.postMessage({type:'spark-density',density:window.devicePixelRatio})
        watchDensity()
      },{once:true})
    }
    watchDensity()
  }
}
const initial=JSON.parse(decodeURIComponent(document.body.dataset.preferences??'null'))
const skillsKey='spark-skills-v1'
function readSkills(){try{return localStorage.getItem(skillsKey)??'{}'}catch{return '{}'}}
function saveSkills(value:string){try{localStorage.setItem(skillsKey,value)}catch{/* Storage may be disabled. */}}
if(initial)saveSkills(initial.skills)
const canvas = document.querySelector<HTMLCanvasElement>('#arena')!, ctx = canvas.getContext('2d')!
const interaction=document.querySelector<HTMLElement>('#arena-interaction')!
const touch=new WorldTouch(text=>{interaction.textContent=text})
let petZoom=100,last=0,paint=0
let randomWorld:RandomWorld|undefined
/** Pets turned off with the `pixelPet.hiddenPets` setting; the host updates them when the setting changes. */
let hiddenPets=readHiddenPets((document.body.dataset.hiddenPets??'').split(',').filter(Boolean))
function applyHiddenPets(){
  randomWorld?.setHidden(hiddenForms(hiddenPets))
  if(settings&&!petsPanel.querySelector('.skills-tools'))renderPetPicker()
}
const status = document.querySelector<HTMLElement>('#arena-status')!
const world = document.createElement('canvas'); world.width = 480; world.height = 224
const pen = world.getContext('2d')!
function draw(){
  if(settings||suspended||!randomWorld||document.hidden)return
  const rect=canvas.getBoundingClientRect()
  const w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height))
  // Keep input and animation in CSS pixels. Sample small sprites at 2x
  // before resolving them to the actual display density.
  const density=Math.max(1,Math.min(window.devicePixelRatio||1,2))
  const budget=Math.max(1,Math.sqrt(2400000/(w*h)))
  const display=Math.min(density,budget)
  const ratio=w<=760&&w*h<=450000?2:display
  const cw=Math.round(w*display),ch=Math.round(h*display)
  const rw=Math.round(w*ratio),rh=Math.round(h*ratio)
  if(canvas.width!==cw)canvas.width=cw
  if(canvas.height!==ch)canvas.height=ch
  if(world.width!==rw)world.width=rw
  if(world.height!==rh)world.height=rh
  pen.setTransform(ratio,0,0,ratio,0,0)
  touch.begin(false,ratio)
  pen.clearRect(0,0,w,h)
  const headline=randomWorld.headline
  if(status.textContent!==headline)status.textContent=headline
  randomWorld.draw(pen,w,touch,petZoom/100*.975)
  touch.draw(pen,w,h)
  ctx.fillStyle='#1d2b34'
  ctx.fillRect(0,0,cw,ch)
  ctx.imageSmoothingEnabled=true
  ctx.drawImage(world,0,0,cw,ch)
  Object.assign(canvas.dataset,{ready:'true',mode:'valley',worldHeight:String(h),elapsed:String(randomWorld.social.clock),randomCount:String(randomWorld.pets.length),randomInteractions:String(randomWorld.social.interactions),teamHits:String(randomWorld.social.teamHits),randomClashes:String(randomWorld.social.clashes),petZoom:String(petZoom),worldWidth:String(w)})
}
const rowToggles=Array.from(document.querySelectorAll<HTMLInputElement>('#spark-display input'))
function hiddenRows(){return rowToggles.filter(input=>!input.checked).map(input=>input.value)}
const topTask=document.getElementById('top-task')!
const taskIcon=topTask.querySelector('img')!
const initials=topTask.querySelector('i')!
const details=document.getElementById('task-details')!
function memorySize(bytes:number){
  return bytes>=2**30?(bytes/2**30).toFixed(1)+' GB':Math.round(bytes/2**20)+' MB'
}
type MemoryTask={id:number;name:string;bytes:number}
window.addEventListener('message',({data})=>{
  if(data?.type!=='tasks'||!Array.isArray(data.top))return
  const tasks:MemoryTask[]=data.top.slice(0,3)
  const first=tasks[0]
  topTask.hidden=!first||hiddenRows().includes('tasks')
  if(topTask.hidden)return
  const hasIcon=typeof data.icon==='string'&&data.icon.startsWith('iVBOR')
  taskIcon.hidden=!hasIcon
  if(hasIcon){
    const src='data:image/png;base64,'+data.icon
    if(taskIcon.src!==src)taskIcon.src=src
  }
  initials.hidden=hasIcon
  initials.textContent=first.name.slice(0,2).toUpperCase()
  topTask.querySelector('em')!.textContent=first.name
  topTask.querySelector('output')!.textContent=memorySize(first.bytes)
  const header=document.createElement('header')
  header.textContent='Top RAM ? Process / PID ? Working set'
  details.replaceChildren(header)
  for(const task of tasks){
    const row=document.createElement('div'),name=document.createElement('label'),usage=document.createElement('output')
    name.textContent=task.name+'  #'+task.id
    usage.textContent=memorySize(task.bytes)
    row.append(name,usage)
    details.append(row)
  }
  topTask.setAttribute('aria-label',tasks.map(t=>t.name+' PID '+t.id+' '+memorySize(t.bytes)).join(', '))
})
function applyRows(hidden:unknown){
  for(const input of rowToggles)input.checked=!Array.isArray(hidden)||!hidden.includes(input.value)
  const excluded=hiddenRows()
  meter.hidden=excluded.includes('system')
  if(excluded.includes('tasks')||meter.hidden)topTask.hidden=true
  document.querySelector<HTMLInputElement>('#task-option input')!.disabled=meter.hidden
  const providers=Array.from(document.querySelectorAll<HTMLElement>('#arena-hud .quota-provider'))
  for(const row of providers)row.hidden=excluded.includes(row.dataset.provider!)
  document.getElementById('arena-hud')!.dataset.rows=String(providers.filter(row=>!row.hidden).length)
}
applyRows(initial?.hiddenRows)
for(const input of rowToggles)input.onchange=()=>{applyRows(hiddenRows());publish()}
function preferences(){return {zoom:petZoom,skills:readSkills(),hiddenRows:hiddenRows()}}
function publish(){api?.postMessage({type:'preferences',...preferences()})}
const pin=document.getElementById('spark-pin')!
const away=document.getElementById('spark-away')!
const bringBack=()=>api?.postMessage({type:'return-spark'})
document.getElementById('spark-return')!.onclick=bringBack
if(bridge){
  const clean=document.getElementById('mini-clean')!
  clean.onclick=()=>{
    const hide=document.body.dataset.clean!=='true'
    document.body.dataset.clean=String(hide)
    clean.setAttribute('aria-pressed',String(hide))
  }
  document.getElementById('mini-grip')!.onpointerdown=e=>{
    if(e.button===0){e.preventDefault();bridge.postMessage('drag')}
  }
  document.getElementById('mini-restore')!.onclick=bringBack
  document.getElementById('mini-close')!.onclick=()=>bridge.postMessage('close')
  window.addEventListener('keydown',e=>{if(e.key==='Escape')bridge.postMessage('close')})
}
if(mini){
  pin.title='Return to Spark'
  pin.setAttribute('aria-label',pin.title)
  pin.setAttribute('aria-pressed','true')
}
pin.onclick=mini?bringBack:()=>api?.postMessage({type:'pin-spark',...preferences()})
window.addEventListener('message',({data})=>{
  if(data?.type!=='mini-state'||mini||settings)return
  suspended=!!data.active
  away.hidden=!suspended
  if(suspended){touch.endDrag();stroke=undefined}
  else {last=0;draw()}
})
document.getElementById('arena-options')!.onclick=()=>{
  if(api)api.postMessage({type:'open-pets',...preferences()})
  else {location.hash='pets';location.reload()}
}
window.addEventListener('spark-skills-changed',publish)
window.addEventListener('message',({data})=>{
  if(data?.type!=='preferences'||settings)return
  applyRows(data.hiddenRows)
  if(readSkills()!==data.skills){
    saveSkills(data.skills)
    randomWorld?.skills.reload()
  }
  setPetZoom(data.zoom)
})
const zoomOut=document.querySelector<HTMLButtonElement>('#arena-zoom-out')!,zoomIn=document.querySelector<HTMLButtonElement>('#arena-zoom-in')!,zoomReset=document.querySelector<HTMLButtonElement>('#arena-zoom-reset')!
const petSlider=document.querySelector<HTMLInputElement>('#arena-pet-scale')!
function syncPetZoom(){
  petZoom=petSlider.valueAsNumber
  zoomReset.textContent=petZoom+'%'
  petSlider.setAttribute('aria-valuetext',petZoom+'%')
  zoomOut.disabled=petSlider.value===petSlider.min
  zoomIn.disabled=petSlider.value===petSlider.max
}
try{
  const saved=Number(localStorage.getItem('spark-pet-zoom'))
  if(saved>=+petSlider.min&&saved<=+petSlider.max)petSlider.valueAsNumber=saved
}catch{}
if(initial)petSlider.valueAsNumber=initial.zoom
syncPetZoom()
function setPetZoom(value:number){
  petSlider.valueAsNumber=value
  syncPetZoom()
  try{localStorage.setItem('spark-pet-zoom',petSlider.value)}catch{}
  if(settings)publish()
  draw()
}
petSlider.addEventListener('input',()=>setPetZoom(petSlider.valueAsNumber))
zoomOut.addEventListener('click',()=>setPetZoom(petZoom-Number(petSlider.step)))
zoomIn.addEventListener('click',()=>setPetZoom(petZoom+Number(petSlider.step)))
zoomReset.addEventListener('click',()=>setPetZoom(100))
window.addEventListener('message',(event:MessageEvent<unknown>)=>{
 const m=event.data as {type?:unknown;ids?:unknown;message?:unknown}|null
 if(m?.type==='hidden-pets'){hiddenPets=readHiddenPets(m.ids);applyHiddenPets();draw()}
})
function pointerAt(event:PointerEvent){const rect=canvas.getBoundingClientRect();return {x:event.clientX-rect.left,y:event.clientY-rect.top}}
function touchFloor(){return canvas.clientHeight-35}
function touchCoast(){return canvas.clientWidth*208/480}
let stroke:{id:number;at:{x:number;y:number};start:{x:number;y:number};client:{x:number;y:number};pet?:string}|undefined
canvas.addEventListener('pointerdown',event=>{
 if(event.button!==0||stroke)return
 const at=pointerAt(event);if(!at)return
 canvas.focus();canvas.setPointerCapture(event.pointerId)
 const body=touch.hit(at)
 if(body)randomWorld?.social.touch(body.id)
 stroke={id:event.pointerId,at,start:at,client:{x:event.clientX,y:event.clientY},pet:body?.id}
 touch.touch(at,touchCoast(),touchFloor())
 draw()
})
canvas.addEventListener('pointermove',event=>{
 const at=pointerAt(event)
 if(stroke?.id===event.pointerId&&stroke.pet){
  const moved=Math.hypot(event.clientX-stroke.client.x,event.clientY-stroke.client.y)
  if(moved>24&&!touch.drag)touch.startDrag(stroke.pet,stroke.start)
  if(touch.drag){
   touch.drag.at={x:stroke.start.x+(event.clientX-stroke.client.x),y:stroke.start.y+(event.clientY-stroke.client.y)}
   canvas.style.cursor='grabbing'
   draw();return
  }
 }
 if(!at)return
 canvas.style.cursor=touch.hit(at)?'grab':'crosshair'
 if(stroke?.id===event.pointerId&&Math.hypot(at.x-stroke.at.x,at.y-stroke.at.y)>5){touch.touch(at,touchCoast(),touchFloor(),true);stroke.at=at;draw()}
})
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,event=>{
 const pointerId=(event as PointerEvent).pointerId
 if(stroke?.id!==pointerId)return
 if(touch.drag){touch.endDrag();canvas.style.cursor=''}
 stroke=undefined;if(canvas.hasPointerCapture(pointerId))canvas.releasePointerCapture(pointerId);draw()
})
window.addEventListener('blur',()=>{touch.endDrag();stroke=undefined;draw()})
canvas.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();touch.selectFirst();draw()}})
const petsPanel=document.querySelector<HTMLDivElement>('#arena-pets')!
const search=document.createElement('input')
search.type='search'
search.placeholder='Find a pet'
search.setAttribute('aria-label',search.placeholder)
function filterPets(){
  const term=search.value.trim().toLowerCase()
  for(const section of Array.from(petsPanel.querySelectorAll('section'))){
    let visible=false
    for(const pet of Array.from(section.querySelectorAll<HTMLButtonElement>('[data-pet]'))){
      const match=pet.textContent!.toLowerCase().includes(term)
      pet.style.display=match?'':'none'
      visible ||= match
    }
    section.style.display=visible?'':'none'
  }
}
search.oninput=filterPets
function renderPetPicker():void{
  const hidden=new Set(hiddenPets),focused=(document.activeElement as HTMLElement|null)?.dataset?.pet
  const head=document.createElement('div');head.className='pets-head'
  const count=document.createElement('output');count.textContent=`${PET_CATALOG.length-hidden.size}/${PET_CATALOG.length} shown`
  const all=document.createElement('button');all.dataset.petsAll='';all.textContent='Show all';all.disabled=!hidden.size
  const skills=document.createElement('button')
  skills.textContent='Skills';skills.id='arena-skills';skills.disabled=!randomWorld
  skills.onclick=()=>{if(randomWorld)showSkills(petsPanel,randomWorld,()=>{
    renderPetPicker()
    document.getElementById('arena-skills')?.focus()
  })}
  head.append(search,count,skills,all)
  const sections=catalogByGeneration().map(({generation,pets})=>{
    const section=document.createElement('section'),title=document.createElement('h3');title.textContent=`Gen ${generation}`;section.append(title)
    for(const entry of pets){
      const shown=!hidden.has(entry.id),grows=entry.peak>entry.bst,button=document.createElement('button')
      button.dataset.pet=entry.id;button.setAttribute('aria-pressed',String(shown))
      button.title=`${entry.name} · base stat total ${entry.bst}${grows?` · ${entry.peakForm} ${entry.peak}${entry.estimated?' (estimated)':''}`:''}\n${shown?'Shown. Click to hide.':'Hidden. Click to show.'}`
      const name=document.createElement('span');name.className='name';name.textContent=entry.name
      const sprite=entry.forms.map(form=>document.getElementById('arena-'+form) as HTMLImageElement).find(Boolean)
      if(sprite){
        const icon=document.createElement('canvas')
        icon.width=icon.height=128
        icon.getContext('2d')!.drawImage(sprite,0,0,128,128,0,0,128,128)
        button.append(icon)
      }
      button.append(name);section.append(button)
    }
    return section
  })
  petsPanel.replaceChildren(head,...sections)
  filterPets()
  if(focused)petsPanel.querySelector<HTMLButtonElement>('button[data-pet="'+focused+'"]')?.focus({preventScroll:true})
}
petsPanel.addEventListener('click',event=>{
  const button=(event.target as HTMLElement).closest<HTMLButtonElement>('button');if(!button)return
  const id=button.dataset.pet
  if(!id&&button.dataset.petsAll===undefined)return
  const next=button.dataset.petsAll!==undefined?[]:id?hiddenPets.includes(id)?hiddenPets.filter(pet=>pet!==id):[...hiddenPets,id]:hiddenPets
  hiddenPets=readHiddenPets(next);applyHiddenPets();api?.postMessage({type:'hidden-pets-set',ids:hiddenPets});draw()
  if(!id)petsPanel.querySelector<HTMLButtonElement>('button[data-pet]')?.focus()
})
async function load(){
  const originBase = Object.fromEntries(ORIGIN_PETS.map(pet => [pet, document.querySelector<HTMLImageElement>(`#arena-${pet}`)!])) as Record<typeof ORIGIN_PETS[number], HTMLImageElement>
  const images = ['#arena-ray', '#arena-groudon', '#arena-kyogre','#arena-arceus','#arena-palkia','#arena-dialga','#arena-giratina','#arena-lunala','#arena-solgaleo',...['normal','dawn','dusk','ultra'].map(form=>`#arena-necrozma-${form}`),...UNOVA_FORMS.map(form=>`#arena-${form}`),...KALOS_FORMS.map(form=>`#arena-${form}`),...GALAR_FORMS.map(form=>`#arena-${form}`),...AVIAN_FORMS.map(form=>`#arena-${form}`),...RIDER_FORMS.map(form=>`#arena-${form}`),...PORTAL_FORMS.map(form=>`#arena-${form}`),'#arena-regigigas'].map(id => document.querySelector<HTMLImageElement>(id)!)
  images.push(...DEOXYS_FORMS.map(form=>document.querySelector<HTMLImageElement>('#arena-deoxys-'+form)!))
  await Promise.all(images.map(image=>image.decode()))
  const scene=randomWorld=new RandomWorld(images)
  void loadOriginAtlases(originBase).then(atlases=>{scene.origins=atlases;draw()}).catch(()=>console.warn('Origin sprites unavailable'))
  if(!settings){
    scene.valley=new LanternValley(document.querySelector<HTMLImageElement>('#valley-image')!)
    scene.shrine=true
    new ResizeObserver(draw).observe(canvas)
    requestAnimationFrame(tick)
  }
  applyHiddenPets()
  draw()
}
function tick(now:number){
  if(randomWorld&&!suspended&&!document.hidden){
    renderUsage()
    const delta=last?Math.min(100,now-last):0
    last=now
    touch.advance(delta)
    if(!touch.drag)randomWorld.advance(delta,id=>touch.retire(id))
    if(now-paint>=1000/30-1){
      paint=now-Math.min(16,Math.max(0,now-paint-1000/30))
      draw()
    }
  }
  requestAnimationFrame(tick)
}
void load().catch(error=>{
  console.error(error)
  const message='Unable to load pet sprites. Reinstall the extension.'
  if(settings)petsPanel.textContent=message
  else interaction.textContent=message
})
