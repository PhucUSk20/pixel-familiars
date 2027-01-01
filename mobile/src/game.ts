import {start, curtain, type World3D} from '../../extensions/codex/world3d'
import {readJournal, cacheJournal} from '../../extensions/codex/spark-journal'
import {slots,type Slot} from '../../extensions/codex/spark-glb'
import * as loader from '../../extensions/codex/world3d/imported'
import {VALLEY} from '../../extensions/codex/world3d/regions'
import {RELICS} from '../../extensions/codex/world3d/relics'
import {modes as qualities} from '../../extensions/codex/world3d/graphics'
import {noBonds} from '../../extensions/codex/world3d/bond-book'
import type {Disaster,RuinKind,SignKind} from '../../extensions/codex/world3d/choices'
import {onlyBell,quietMood,type WorkMood} from '../../extensions/codex/work-mood'
import {backgroundWatch,connectPhone,unfreeze} from './phone'
import {Preferences,levels} from './settings'
import {everybody,petBook} from './pets'
import {library} from './library'
import {closeUp} from './card'
import type {Notice} from './news'
import {DISASTER,GRAPHICS,MAP,RUIN,SIGN,translate} from './viet'
import {button as make,el} from './dom'

declare const SPARK_MODELS:Slot[]

function element<T extends HTMLElement = HTMLElement>(selector:string):T {
  return document.querySelector<T>(selector)!
}
const canvas = element<HTMLCanvasElement>('canvas')
const hud = element('#hud')
const message = element('output')
const cover = curtain(element('main'))
const book = readJournal()
const sound = element('#sound')
const quality = element('#quality')
const walk = element('#walk')
const skills = element('#skills')
const events = element('#events')
const stick = element('#stick')
const knob = element('#stick i')
const button = (code:string) => element<HTMLButtonElement>('[data-key='+code+']')
let world:World3D
const prefs=new Preferences()
const tools=element('#tools')
const maps=element<HTMLSelectElement>('#map')
const group=element('#group')
const notices=element('#notices')
let frameCount=0
let lastSample=0
let measured=0
async function loadModel(slot:Slot){
  let data:ArrayBuffer|null=null
  try{
    const response=await fetch('models/'+slots.indexOf(slot)+'.glb')
    if(response.ok)data=await response.arrayBuffer()
  }catch(error){
    console.warn('Spark GLB:',slot,error)
  }
  await world.model(slot,data)
}
let notice = ''
let until = 0
let moves = ''
let direction = new Set<string>()
let pointer:number | undefined
const held = new Set<string>()

function key(code:string, down:boolean, shiftKey=false) {
  canvas.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,shiftKey,bubbles:true,cancelable:true}))
}
function press(code:string,shift=false) {
  canvas.focus({preventScroll:true})
  key(code,true,shift)
  key(code,false,shift)
}
function hold(code:string,down:boolean) {
  if(held.has(code)===down) return
  if(down) held.add(code)
  else held.delete(code)
  key(code,down)
}
function release() {
  for(const code of held) hold(code,false)
  pointer=undefined
  direction.clear()
  knob.style.transform=''
}
function move(event:PointerEvent) {
  if(pointer!==event.pointerId) return
  const area=stick.getBoundingClientRect()
  const x=event.clientX-area.x-area.width/2
  const y=event.clientY-area.y-area.height/2
  const radius=Math.hypot(x,y)
  const scale=Math.min(1,area.width*.29/Math.max(1,radius))
  knob.style.transform='translate('+x*scale+'px,'+y*scale+'px)'
  const next=new Set<string>()
  if(Math.abs(x)>10) next.add(x>0?'KeyD':'KeyA')
  if(Math.abs(y)>10) next.add(y>0?'KeyS':'KeyW')
  if(radius>area.width*.49) next.add('ShiftLeft')
  for(const code of direction) if(!next.has(code)) hold(code,false)
  for(const code of next) hold(code,true)
  direction=next
}
stick.onpointerdown=event=>{
  if(pointer!==undefined) return
  pointer=event.pointerId
  stick.setPointerCapture(pointer)
  move(event)
}
stick.onpointermove=move
stick.onlostpointercapture=event=>{
  if(pointer!==event.pointerId) return
  for(const code of direction) hold(code,false)
  direction.clear()
  pointer=undefined
  knob.style.transform=''
}
for(const control of document.querySelectorAll<HTMLButtonElement>('[data-hold]')){
  const code=control.dataset.hold!
  control.onpointerdown=event=>{
    control.setPointerCapture(event.pointerId)
    hold(code,true)
  }
  control.onlostpointercapture=()=>hold(code,false)
}
for(const control of document.querySelectorAll<HTMLButtonElement>('[data-key]')){
  control.onclick=()=>{
    if(control.dataset.key==='KeyP') release()
    press(control.dataset.key!,control.hasAttribute('data-shift'))
  }
}
window.addEventListener('blur',release)
document.addEventListener('visibilitychange',release)
function inform(text:string){
  const translated=translate(text)
  if(!translated && !moves.split(' · ').some(move=>move && text.startsWith(move.slice(2)))) return
  notice=translated??text
  until=performance.now()+2400
}
function label(control:HTMLElement,text:string){
  if(control.textContent!==text) control.textContent=text
}
function render(){
  const state=canvas.dataset
  const now=performance.now()
  if(!lastSample)lastSample=now
  if(now-lastSample>=1000){
    measured=Math.round(frameCount*1000/(now-lastSample))
    label(quality,measured+'/'+state.targetFps+' FPS')
    lastSample=now
    frameCount=0
  }
  frameCount++
  const walking=state.walk!=='off'
  hud.hidden=cover.open
  walk.hidden=!walking
  renderTools(walking)
  renderEvents()
  label(button('KeyP'),walking?'Toàn cảnh':'Khám phá')
  if(!walking){
    label(message,performance.now()<until?notice:'')
    return
  }
  const compass=element('#spark-walking')
  const hint=element('#spark-walking span')
  const riding=!!state.ride
  const ancient=!!state.ancient && state.ancient!=='sink'
  const heart=hint.textContent?.startsWith('G · ')
  const nearby=compass.querySelectorAll<HTMLButtonElement>('.wide')
  button('KeyR').hidden=nearby[0].hidden
  label(button('KeyR'),riding?'Xuống':'Cưỡi')
  button('KeyG').hidden=!heart && nearby[1].hidden && nearby[2].hidden
  label(button('KeyG'),heart?(ancient?'Trấn an':'Đánh thức'):nearby[1].hidden?'Cầu nguyện':'Đánh thức')
  button('KeyB').disabled=state.mountain!=='true'
  label(button('KeyB'),state.guided==='true'?'Dừng bay':state.aboard?'Nhìn tim':'Đến tim')
  events.hidden=!ancient || !!state.sign || !!state.ruin
  skills.hidden=!riding
  if(moves!==hint.title){
    moves=hint.title
    skills.replaceChildren()
    for(const [index,name] of moves.split(' · ').entries()){
      if(!name) continue
      const skill=document.createElement('button')
      skill.textContent=name
      skill.onclick=()=>press('Digit'+(index+1))
      skills.append(skill)
    }
  }
  const help=state.guided==='true'?'Đang bay đến khoang tim':heart?'Chạm để tương tác với Cổ Thần':
    riding?'Vuốt để ngắm · Chạm tên chiêu để dùng':
    state.aboard?'Đi theo lối vàng đến tinh thể':state.mountain==='true'?'Vuốt để nhìn quanh · Nhấn Đến tim để bay':'Đang dựng núi…'
  label(message,performance.now()<until?notice:help)
}

/** The island keeps its own buttons. The phone shows the useful ones in its own way, and presses the original. */
const original=(id:string)=>document.getElementById('spark-'+id) as HTMLButtonElement|null
const copies:[HTMLButtonElement,string][]=[]
for(const [id,text] of [['film','Tham quan'],['watch','Theo pet'],['spin','Tự xoay'],['home','Về giữa'],['form','Đổi dạng'],['duel','Thách đấu'],['relics','Tìm di vật']] as const){
  const copy=make(text,()=>original(id)?.click())
  copy.dataset.tool=id
  copies.push([copy,id])
  tools.append(copy)
}
function same(control:HTMLElement,name:string,value:string|null){
  if(control.getAttribute(name)===value)return
  if(value===null)control.removeAttribute(name)
  else control.setAttribute(name,value)
}
const picker=()=>document.querySelector<HTMLSelectElement>('#spark-party')
function renderTools(walking:boolean){
  const close=canvas.dataset.focus!==undefined&&canvas.dataset.focus!=='island'
  tools.hidden=walking||close||!prefs.now.tools
  hud.classList.toggle('looking',close)
  same(element('#tune'),'aria-pressed',String(prefs.now.tools))
  if(tools.hidden)return
  for(const [copy,id] of copies){
    const source=original(id)
    if(copy.hidden!==(source?.hidden??true))copy.hidden=source?.hidden??true
    for(const name of ['aria-pressed','aria-busy'])same(copy,name,source?.getAttribute(name)??null)
  }
  const list=picker(),values=Array.from(list?.options??[],option=>option.value)
  if(maps.dataset.values!==values.join()){
    maps.dataset.values=values.join()
    maps.replaceChildren(...values.map(value=>new Option(MAP(Number(value)),value)))
  }
  if(list&&document.activeElement!==maps&&maps.value!==list.value)maps.value=list.value
  const pages=original('group')
  if(group.hidden!==(pages?.hidden??true))group.hidden=pages?.hidden??true
  label(group,'Nhóm '+(pages?.textContent??'').replace('⇄','').trim())
}
function travel(gen:number){
  const list=picker()
  if(!list||list.disabled||list.value===String(gen)||!Array.from(list.options).some(option=>option.value===String(gen)))return
  list.value=String(gen)
  list.dispatchEvent(new Event('change'))
}
maps.onchange=()=>{travel(Number(maps.value));canvas.focus({preventScroll:true})}
group.onclick=()=>original('group')?.click()

/** The name of a great event, once when it begins. */
const told={disaster:'',ruin:'',sign:''}
function renderEvents(){
  for(const key of ['disaster','ruin','sign'] as const){
    const kind=(canvas.dataset[key]??'').split(' ')[0]
    if(told[key]===kind)continue
    told[key]=kind
    if(!kind)continue
    notice=key==='disaster'?DISASTER[kind as Disaster]:key==='ruin'?RUIN[kind as RuinKind]:SIGN[kind as SignKind].name
    until=performance.now()+6000
  }
}

/** News lies over everything, also over an open book. */
let fading:ReturnType<typeof setTimeout>|undefined
function announce(list:Notice[]){
  const shown=list.filter(item=>item.kind==='phone'||(item.kind==='done'?prefs.now.notices:prefs.now.asks))
  if(!shown.length)return
  notices.replaceChildren(...shown.map(item=>el('p',item.kind,item.text)))
  if(notices.showPopover){
    if(notices.matches(':popover-open'))notices.hidePopover()
    notices.showPopover()
  }
  notices.classList.add('shown')
  clearTimeout(fading)
  fading=setTimeout(hush,9000)
  if(prefs.now.vibrate)navigator.vibrate?.(shown.some(item=>item.kind!=='done')?[60,80,60,80,60]:[90])
}
function hush(){
  clearTimeout(fading)
  notices.classList.remove('shown')
  if(notices.hidePopover&&notices.matches(':popover-open'))notices.hidePopover()
}
notices.onclick=hush

let work:WorkMood=quietMood()
function hear(next:WorkMood){
  work=next
  world.work(prefs.now.reactions?work:onlyBell(work))
}

const names=new Map<string,string>(everybody(SPARK_MODELS).map(pet=>[pet.id,pet.name]))
for(const relic of RELICS)names.set('relic:'+relic.id,relic.name)
/** Waits until a condition holds, for as long as a map needs to load. */
function when(ready:()=>boolean,act:()=>void,rest=300){
  if(ready())act()
  else if(rest)setTimeout(()=>when(ready,act,rest-1),200)
}
/** Leaves the walk, the film and the close-up. */
function stepBack(act:()=>void){
  release()
  if(canvas.dataset.walk&&canvas.dataset.walk!=='off')press('KeyP')
  when(()=>canvas.dataset.walk==='off'&&!cover.open,()=>{original('home')?.click();act()})
}
const pets=petBook({
  prefs,models:SPARK_MODELS,bonds:()=>book.bonds,present:()=>world.present(),
  visit:id=>{
    shelf.dialog.close()
    stepBack(()=>{
      if(!world.visit(id)){notice='Chưa mở được pet này. Hãy thử lại sau.';until=performance.now()+3000}
      canvas.focus({preventScroll:true})
    })
  },
})
const shelf=library({
  prefs,book,pets,names,
  valley:act=>stepBack(()=>{
    travel(VALLEY)
    when(()=>canvas.dataset.map==='valley'&&!cover.open&&!picker()?.disabled,()=>{act(world);canvas.focus({preventScroll:true})})
  }),
  graphics:()=>GRAPHICS[prefs.now.graphics]+' · đang vẽ '+canvas.width+' × '+canvas.height+' ở '+measured+' FPS · '+(SPARK_MODELS.length?SPARK_MODELS.length+' mô hình 3D':'mô hình dựng sẵn'),
  forget:()=>{book.bonds=noBonds();cacheJournal(book);world.forgetBonds()},
  ring:()=>{world.work({...work,rung:false});world.work({...work,finished:work.finished+1,rung:true})},
  background:backgroundWatch,unfreeze,
  usage:{open:()=>element('#usage-settings').click(),pair:()=>element<HTMLDialogElement>('#phone').showModal()},
})
element('#book').onclick=()=>{release();shelf.open('pets')}
element('#gear').onclick=()=>{release();shelf.open('world')}
element('#tune').onclick=()=>prefs.set({tools:!prefs.now.tools})
shelf.dialog.onclose=()=>canvas.focus({preventScroll:true})
sound.onclick=()=>press('KeyM')
quality.onclick=()=>prefs.set({graphics:qualities[(qualities.indexOf(prefs.now.graphics)+1)%qualities.length]})
prefs.onChange(keys=>{if(keys.includes('graphics')){lastSample=frameCount=0;label(quality,'… FPS')}})
document.addEventListener('visibilitychange',()=>{lastSample=frameCount=0})
cover.show('Spark','Đang mở Lantern Valley…')
try {
  world=start(canvas,{
    graphics:prefs.now.graphics, nativePixels:true, focused:true, curtain:cover, painted:render, say:inform,
    loader:async()=>loader,requestModel:loadModel,
    cardPanel:closeUp(()=>shelf.open('pets',canvas.dataset.focus)),
    relics:{read:()=>book.relics,write:(ids,map)=>{
      for(const relic of ids) if(!book.relics.includes(relic)) book.memories.push({relic,map,at:Date.now()})
      book.relics=[...ids]
      cacheJournal(book)
    }},
    bonds:{read:()=>book.bonds,write:bonds=>{book.bonds=bonds;cacheJournal(book)}},
    seen:sign=>{
      const old=book.signs[sign]
      book.signs[sign]={times:(old?.times??0)+1,first:old?.first??Date.now()}
      cacheJournal(book)
    },
    views:{read:()=>book.views,write:views=>{book.views=views;cacheJournal(book)}},
    residents:{read:()=>prefs.now.residents,write:ids=>{prefs.set({residents:[...ids]});return true}},
    roam:{read:()=>prefs.now.roam,write:roam=>prefs.set({roam})},
    spin:{read:()=>prefs.now.spin,write:spin=>prefs.set({spin})},
    sound:{on:prefs.now.sound,levels:levels(prefs.now),write:on=>prefs.set({sound:on})},
    lost:()=>{hud.hidden=true;cover.stop('Spark','Đã mất kết nối đồ họa. Hãy mở lại game.')}
  })
  const showSound=()=>sound.setAttribute('aria-pressed',String(prefs.now.sound))
  prefs.onChange(showSound)
  showSound()
  prefs.attach(world)
  world.roster(SPARK_MODELS)
  connectPhone({prefs,work:hear,news:announce})
} catch(error){
  console.error(error)
  cover.stop('Spark','Thiết bị cần hỗ trợ WebGL 2 để mở Lantern Valley.')
}
