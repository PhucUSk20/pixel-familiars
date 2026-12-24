import {Scene,lighting} from './scene'
import {builtIn} from './creatures'
import {AWAKENINGS,LINEUPS,type Member} from './evolution'
import {slots,type Slot} from '../spark-glb'
import type {Curtain} from './curtain'
type Loader=typeof import('./imported')
import {World} from './world'
import {RESTING,type Work} from './skies'
import {VALLEY,regionOf} from './regions'
export {curtain} from './curtain'
import {ARENA,shuffled} from './gathering'
import {cardOf,catalogId} from './lore'
import {cardPanel} from './card'
import {Director} from './director'
import {Listener} from './listener'
import {Speaker} from './sound'

export type World3DOptions={
  requestModel?:(slot:Slot)=>void
  loader?:()=>Promise<Loader>
  /** The loading screen that lies over the canvas. */
  curtain?:Curtain
  /** Called after each painted frame. */
  painted?:(headline:string)=>void
  say?:(text:string)=>void
  /** Where the viewer left the camera, for each map. */
  views?:{read():Record<string,View>;write(views:Record<string,View>):void}
  /** Whether the camera circles slowly by itself. */
  spin?:{read():boolean;write(on:boolean):void}
  /** Sound is off until the viewer turns it on. */
  sound?:{on:boolean;volume:number;write(on:boolean):void}
  /** Whether a close-up shows the card of the pet. */
  card?:{read():boolean;write(on:boolean):void}
  /** The GPU went away. The canvas can no longer be used. */
  lost?:()=>void
}
export type World3D={roster(names:Slot[]):void;model(slot:Slot,data:string|ArrayBuffer|null):Promise<void>;
  /** What the project is doing now. */
  work(work:Work):void;setSize(percent:number):void;seeThrough(on:boolean):void;
  /** Pets that stay away, by their id in the pet picker. */
  hide(ids:readonly string[]):void
  /** Sound on or off, and how loud, 0..1. */
  sound(on:boolean,volume:number):void;dispose():void}
export type View={zoom:number;yaw:number;pitch:number;spot:[number,number]}
const FRAME_MS=1000/30
/** A full circle of the camera takes about a minute and a half. */
const SPIN=.07
/** Two pages where everybody may meet come after the maps of the generations. The valley opens first. */
const HOME=LINEUPS.length,GRAND=HOME+1
const HALL={...ARENA,gen:VALLEY,label:'Valley'}
const lineup=(page:number)=>page===HOME?HALL:page===GRAND?ARENA:LINEUPS[page]

/** Starts Spark 3D on a fresh canvas. Throws when the GPU cannot draw it, so the caller can use 2D. */
export function start(canvas:HTMLCanvasElement,options:World3DOptions={}):World3D{
  const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false,powerPreference:'low-power',failIfMajorPerformanceCaveat:true})
  if(!gl)throw Error('WebGL2 is unavailable')
  let page=HOME,available:Slot[]=[]
  const loaded=new Set<Slot>()
  /** Drawn bodies stand in only for a collection without a single model. Otherwise nobody appears before the real model is there. */
  let collection=true
  const offered=(name:Slot)=>collection?available.includes(name):builtIn(name)
  const drawable=(name:Slot)=>loaded.has(name)||!collection&&builtIn(name)
  let absent=new Set<string>()
  /** Everyone on this page, with the forms that this collection can show. */
  const cast=(index=page)=>lineup(index).members.filter(m=>!absent.has(catalogId(m.id))).map(m=>({...m,forms:m.forms.filter(offered)})).filter(m=>m.forms.length)
  /** Pets come and go in the valley and the arena, which takes at least three. */
  const opens=(index:number)=>cast(index).length>(index>=HOME?2:0)
  let labour:Work=RESTING
  const still=matchMedia('(prefers-reduced-motion: reduce)')
  const populate=(members:Member[],size=1)=>{
    const next=new World(Math.random,false,members,lineup(page).gen,size)
    next.evolves=true;next.ready=drawable
    next.skies.still=still.matches;next.vigil.tell(labour);next.skies.overcast=labour.failing
    return next
  }
  // Nobody is here until the host has told which models there are.
  let world=populate([])
  const cover=options.curtain
  const scene=new Scene(gl,world)
  const group=document.createElement('button')
  const form=document.createElement('button')
  form.id='spark-form'
  form.textContent='Evolve'
  form.title='Transform a pet now (G). It also happens by itself.'
  group.id='spark-group'
  const duel=document.createElement('button')
  duel.id='spark-duel'
  duel.textContent='Duel'
  duel.title='Start a clash of beams now (D). It also happens by itself.'
  duel.hidden=true
  // Travel and slow turning, for the mouse. The keys W, S and R do the same.
  const rig=document.createElement('div')
  rig.id='spark-camera'
  rig.setAttribute('role','group');rig.setAttribute('aria-label','Camera')
  const knob=(text:string,label:string)=>{
    const b=document.createElement('button')
    b.textContent=text;b.title=label;b.setAttribute('aria-label',label)
    rig.append(b)
    return b
  }
  const ahead=knob('▲','Move forward (hold W)'),back=knob('▼','Move back (hold S)'),spinner=knob('⟳','Turn slowly around this spot (R)')
  spinner.id='spark-spin'
  const icon=(path:string,label:string,id:string)=>{
    const b=knob('',label);b.id=id
    b.innerHTML='<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>'
    return b
  }
  const filmer=icon('<rect x="2.5" y="6" width="12.5" height="12" rx="2"/><path d="M15 10.5 21.5 7v10L15 13.5"/>','Film the island: the camera follows what happens (C)','spark-film')
  const speakerKnob=icon('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path class="on" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/><path class="off" d="m16 9.5 5 5m0-5-5 5"/>','Sound (M)','spark-sound')
  const teller=icon('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/>','About the pets (I)','spark-about')
  let spinning=options.spin?.read()??false
  const spin=(on:boolean)=>{spinning=on;spinner.setAttribute('aria-pressed',String(on))}
  spin(spinning)
  /** What is held down now, and the speeds that ease towards it. */
  const held=new Map<string,number>()
  let pace=0,whirl=0
  let announced:object|undefined
  let request=0,last=0,painted=0,frames=0,busy=0,stopped=false

  // ---- Sound ----
  const speaker=new Speaker(options.sound?.volume),listener=new Listener()
  const showSound=()=>{speakerKnob.setAttribute('aria-pressed',String(speaker.on))}
  speaker.switch(options.sound?.on??false);showSound()
  speakerKnob.onclick=()=>{
    speaker.switch(!speaker.on,true);showSound();options.sound?.write(speaker.on)
    options.say?.(speaker.on?'Sound on · M to mute':'Sound off')
    canvas.focus()
  }
  // ---- The card of a pet ----
  const card=cardPanel(canvas)
  let telling=options.card?.read()??true
  const tell=()=>{
    const lit=String(telling&&scene.focus>=0)
    if(teller.getAttribute('aria-pressed')!==lit)teller.setAttribute('aria-pressed',lit)
    const pet=world.creatures[scene.focus]
    if(!pet||!telling)card.hide()
    else card.show(cardOf(pet),{roar:()=>greet(pet),close:()=>inspect(-1),change:pet.forms.length>1||AWAKENINGS[pet.species.name as Slot]?()=>form.click():undefined,
      step:way=>inspect((scene.focus+way+world.creatures.length)%world.creatures.length)})
    Object.assign(scene.cover,card.cover)
  }
  teller.onclick=()=>{
    if(scene.focus<0){telling=true;inspect(0)}
    else telling=!telling
    options.card?.write(telling);tell();canvas.focus()
  }
  // ---- Film ----
  /** The view from before the film, and the one it glides back to after it. */
  let director:Director|undefined,before:View|undefined,homeward:View|undefined
  const showFilm=()=>{filmer.setAttribute('aria-pressed',String(!!before))}
  showFilm()
  const viewNow=():View=>({zoom:scene.zoom,yaw:scene.yaw,pitch:scene.pitch,spot:[...scene.spot]})
  const roll=()=>{before=homeward??viewNow();homeward=undefined;director=new Director(scene.shot,Math.random,still.matches);scene.film=director.shot;showFilm()}
  /** The viewer takes the camera: it stays right where the film left it. */
  const mine=()=>{
    if(!director)return
    scene.takeOver();director=before=homeward=undefined;showFilm()
    if(drag){drag.yaw=scene.yaw;drag.pitch=scene.pitch}
  }
  const film=()=>{
    if(before){
      // Glide back to the view from before the film.
      const home=scene.shotOf(before)
      if(home)director!.release(home)
      homeward=before;before=undefined;showFilm()
      options.say?.('The camera stands still')
    }else{
      if(scene.focus>=0)inspect(-1)
      scene.takeOver();roll()
      options.say?.('Filming · touch the camera or press C to stop')
    }
  }
  filmer.onclick=()=>{film();canvas.focus()}
  const shoot=(dt:number)=>{
    if(!director)return
    director.update(world,dt,canvas.width/canvas.height)
    if(director.done&&homeward){
      scene.film=undefined;Object.assign(scene,homeward)
      director=homeward=undefined
    }
  }
  const paint=()=>{
    const rect=canvas.getBoundingClientRect()
    if(rect.width<1||rect.height<1)return
    // Each art pixel covers whole device pixels, and a very large panel gets larger ones.
    const density=window.devicePixelRatio||1
    let pixel=density>=1.5?2:1
    while(rect.width*rect.height*density*density/pixel**2>900000)pixel++
    const width=Math.max(1,Math.round(rect.width*density/pixel)),height=Math.max(1,Math.round(rect.height*density/pixel))
    if(canvas.width!==width)canvas.width=width
    if(canvas.height!==height)canvas.height=height
    scene.draw(world,width,height)
  }
  /** Where a pet is in the list. One that was absorbed is found in the body it joined. */
  const seat=(id:string)=>world.creatures.findIndex(c=>c.id===id||(c===world.morph?.pet&&!world.find(id)))
  const tick=(now:number)=>{
    if(stopped)return
    request=requestAnimationFrame(tick)
    if(document.hidden||now-painted<FRAME_MS-1)return
    painted=now-Math.min(16,Math.max(0,now-painted-FRAME_MS))
    // Nothing moves behind the loading screen.
    if(cover?.open){last=now;held.clear();pace=0;return}
    const step=last?Math.min(.1,(now-last)/1000):0
    drive(step)
    const began=performance.now()
    const watched=world.creatures[scene.focus]?.id
    world.advance(last?now-last:0)
    last=now
    // Pets join and part in a fusion, so their places in the list move. Keep looking at the same one.
    if(watched&&world.creatures[scene.focus]?.id!==watched&&seat(watched)<0)inspect(-1)
    else if(watched&&world.creatures[scene.focus]?.id!==watched){scene.focus=seat(watched);canvas.dataset.focus=world.creatures[scene.focus]?.id??'island'}
    shoot(step);tell()
    paint()
    speaker.play(listener.hear(world,at=>scene.locate(at)),listener.air)
    if(world.gathering){
      world.gathering.keep=world.creatures[scene.focus]?.id
      stream()
    }
    busy+=performance.now()-began
    Object.assign(canvas.dataset,{frames:String(++frames),milliseconds:(busy/frames).toFixed(2),triangles:String(scene.triangles),
      zoom:scene.zoom.toFixed(2),yaw:scene.yaw.toFixed(3),half:scene.half.toFixed(1),spot:scene.spot.map(v=>v.toFixed(1)).join(),through:String(scene.through),map:world.place.region.id,film:before?'on':director?'back':'off',sound:speaker.playing?'on':speaker.on?'waiting':'off',crowd:String(world.creatures.length),clash:world.clash?'yes':'no',rain:world.skies.now.rain.toFixed(2),gloom:world.skies.now.gloom.toFixed(2),work:world.vigil.celebrating?'passed':labour.running?'running':labour.busy?'busy':'rest'})
    options.painted?.(world.headline)
    if(world.skies.news){options.say?.(world.skies.news);world.skies.news=undefined}
    // Announce each transformation once.
    const event=world.clash?.end?.landed?world.clash.end:world.clash??world.morph??world.creatures.find(c=>c.passage)?.passage??world.creatures.find(c=>c.aura&&c.aura.t<3.4)?.aura
    if(event&&event!==announced)options.say?.(world.headline)
    announced=event??announced
  }

  /** A point of the page as a part of the picture. */
  const spot=(at:{clientX:number;clientY:number})=>{const r=canvas.getBoundingClientRect();return [(at.clientX-r.left)/r.width,(at.clientY-r.top)/r.height] as const}
  /** Come closer to the point under the pointer, or step back. */
  const zoom=(factor:number,at?:{clientX:number;clientY:number})=>{mine();scene.zoomBy(factor,...at?spot(at):[.5,.5]);keep()}
  /** Move the camera by this many pixels. */
  const pan=(x:number,y:number)=>{mine();const r=canvas.getBoundingClientRect();scene.panBy(x/r.width,y/r.height);keep()}
  let saving=0
  /** Remember the view of this map a moment after the last change. */
  const keep=()=>{
    clearTimeout(saving)
    if(!options.views)return
    saving=window.setTimeout(()=>{
      if(stopped||scene.focus>=0||cover?.open||director)return
      const {yaw,pitch,spot}=scene
      options.views!.write({...options.views!.read(),[world.place.region.id]:{zoom:scene.zoom,yaw,pitch,spot}})
    },400)
  }
  /** Moves the camera for one frame. Both speeds rise and fall softly. */
  const drive=(dt:number)=>{
    let want=0
    for(const way of held.values())want+=way
    pace+=(Math.sign(want)-pace)*(1-Math.exp(-dt*7))
    if(want)mine()
    if(Math.abs(pace)>.01){scene.approach(pace*dt);keep()}
    // A hand on the camera has priority.
    whirl+=((spinning&&!drag&&!pinch&&!director?SPIN:0)-whirl)*(1-Math.exp(-dt*2.5))
    if(whirl>1e-4)scene.yaw+=whirl*dt
  }
  for(const [button,way] of [[ahead,1],[back,-1]] as const){
    const id='button'+way
    button.addEventListener('pointerdown',event=>{if(event.button)return;button.setPointerCapture(event.pointerId);held.set(id,way)})
    for(const type of ['pointerup','pointercancel','lostpointercapture'] as const)button.addEventListener(type,()=>held.delete(id))
    // The keyboard and screen readers press a button without a pointer.
    button.onclick=event=>{if(!event.detail){mine();scene.approach(way*.35);keep()}}
  }
  spinner.onclick=()=>{
    mine()
    spin(!spinning);options.spin?.write(spinning);keep()
    options.say?.(spinning?'The camera turns slowly · R to stop':'The camera stands still')
    canvas.focus()
  }
  /** By its place on the keyboard, so an input method for another language does not matter. */
  const walk=(event:KeyboardEvent)=>event.code==='KeyW'?1:event.code==='KeyS'?-1:0
  canvas.addEventListener('keyup',event=>held.delete(event.code))
  canvas.addEventListener('blur',()=>{held.delete('KeyW');held.delete('KeyS')})
  canvas.addEventListener('wheel',event=>{
    event.preventDefault()
    const lines=event.deltaMode===1?16:event.deltaMode===2?300:1,x=event.deltaX*lines,y=event.deltaY*lines
    // A pinch arrives as a wheel event with Ctrl. The notches of a mouse wheel zoom as well: they come in steps of 120.
    const turns=(event as WheelEvent&{wheelDeltaY?:number}).wheelDeltaY??0,notch=!x&&!!turns&&turns%120===0&&Math.abs(Math.abs(turns)-3*Math.abs(event.deltaY))>1
    if(event.ctrlKey||event.metaKey||notch){
      const amount=Math.max(-90,Math.min(90,y))
      if(amount)zoom(Math.exp(-amount*(event.ctrlKey&&!notch?.012:.0038)),event)
    }else if(event.altKey){
      mine();scene.approach(Math.max(-90,Math.min(90,y))*.005);keep()
    }else if(x||y)pan(-x,-y)
  },{passive:false})
  const touches=new Map<number,{clientX:number;clientY:number}>()
  let pinch=0,middle={clientX:0,clientY:0}
  const spread=()=>{const [a,b]=[...touches.values()];return Math.max(12,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))}
  const between=()=>{const [a,b]=[...touches.values()];return {clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2}}

  let drag:{id:number;x:number;y:number;pitch:number;yaw:number;moved:boolean;slide:boolean}|undefined
  const near=(event:MouseEvent)=>{
    const rect=canvas.getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top
    if(scene.focus>=0)return world.creatures[scene.focus]
    return world.creatures.find(c=>{
      const p=scene.locate(c.center)
      return Math.hypot(p.x*rect.width-x,p.y*rect.height-y)<Math.max(16,p.unit*rect.width*Math.max(c.width,c.height,c.length)*.45)
    })
  }
  const greet=(creature:World['creatures'][number])=>{
    world.greet(creature.id)
    options.say?.(creature.name+' answers with a roar.')
  }
  const inspect=(index:number)=>{
    if(index>=0||scene.focus>=0||director){if(director)scene.takeOver();director=before=homeward=undefined;showFilm()}
    scene.inspect(index)
    const poseYaw=world.creatures[index]?.species.inspectYaw
    if(poseYaw!==undefined){scene.pitch=.078;scene.yaw=poseYaw}
    canvas.dataset.focus=world.creatures[index]?.id??'island'
    options.say?.(index<0?'Spark 3D · '+world.place.region.name+' · Swipe to move, pinch to zoom':world.creatures[index].name+' · Drag to rotate · Esc to return')
  }
  canvas.addEventListener('dblclick',event=>{
    if(scene.focus>=0)inspect(-1)
    else{
      const pet=near(event)
      if(pet)inspect(world.creatures.indexOf(pet))
    }
  })
  canvas.addEventListener('pointerdown',event=>{
    if(event.button>1)return
    canvas.focus();canvas.setPointerCapture(event.pointerId)
    if(event.pointerType==='touch'){
      touches.set(event.pointerId,event)
      if(touches.size===2){pinch=spread();middle=between();drag=undefined;return}
    }
    if(drag||touches.size>1)return
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,pitch:scene.pitch,yaw:scene.yaw,moved:false,slide:event.button===1||event.shiftKey}
  })
  canvas.addEventListener('pointermove',event=>{
    if(touches.has(event.pointerId))touches.set(event.pointerId,event)
    if(pinch&&touches.size===2){
      const now=spread(),at=between()
      pan(at.clientX-middle.clientX,at.clientY-middle.clientY);zoom(now/pinch,at)
      pinch=now;middle=at;return
    }
    if(drag?.id===event.pointerId){
      const dx=event.clientX-drag.x,dy=event.clientY-drag.y
      if(Math.hypot(dx,dy)>4)drag.moved=true
      if(drag.moved){
        if(drag.slide){pan(event.clientX-drag.x,event.clientY-drag.y);drag.x=event.clientX;drag.y=event.clientY;canvas.style.cursor='move';return}
        mine()
        scene.yaw=drag.yaw-(event.clientX-drag.x)*.011
        scene.pitch=Math.min(1.28,Math.max(.08,drag.pitch+dy*.006))
        canvas.style.cursor='grabbing';keep();return
      }
    }
    canvas.style.cursor=near(event)?'pointer':'grab'
  })
  const release=(event:PointerEvent)=>{
    touches.delete(event.pointerId)
    if(touches.size<2)pinch=0
    if(drag?.id!==event.pointerId)return
    const tapped=!drag.moved&&event.type==='pointerup'?near(event):undefined
    drag=undefined;canvas.style.cursor='grab'
    if(tapped)greet(tapped)
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'] as const)canvas.addEventListener(type,release)
  form.onclick=()=>{
    world.evolve(world.creatures[scene.focus]?.id)
    options.say?.('Gathering power…')
    canvas.focus()
  }
  duel.onclick=()=>{
    if(world.duel())options.say?.('A challenge is called…')
    canvas.focus()
  }
  canvas.addEventListener('keydown',event=>{
    if(event.ctrlKey||event.metaKey)return
    if(walk(event))held.set(event.code,walk(event))
    else if(event.code==='KeyR'){if(!event.repeat)spinner.click()}
    else if(event.code==='KeyC'){if(!event.repeat)filmer.click()}
    else if(event.code==='KeyM'){if(!event.repeat)speakerKnob.click()}
    else if(event.code==='KeyI'){if(!event.repeat)teller.click()}
    else if(event.key.toLowerCase()==='g')form.click()
    else if(event.key.toLowerCase()==='d'&&!duel.hidden)duel.click()
    else if(event.shiftKey&&event.key.startsWith('Arrow'))pan(...({ArrowLeft:[-40,0],ArrowRight:[40,0],ArrowUp:[0,-40],ArrowDown:[0,40]} as Record<string,[number,number]>)[event.key])
    else if(event.key==='ArrowLeft'){mine();scene.yaw+=.15}
    else if(event.key==='ArrowRight'){mine();scene.yaw-=.15}
    else if(event.key==='ArrowUp'){mine();scene.pitch=Math.min(1.28,scene.pitch+.1)}
    else if(event.key==='ArrowDown'){mine();scene.pitch=Math.max(.08,scene.pitch-.1)}
    else if(event.key==='+'||event.key==='=')zoom(1.25)
    else if(event.key==='-'||event.key==='_')zoom(.8)
    else if(event.key==='0'&&scene.focus<0)inspect(-1)
    else if(/^[1-9]$/.test(event.key)&&Number(event.key)<=world.creatures.length)inspect(Number(event.key)-1)
    else if(event.key==='Escape'||event.key==='Home')inspect(-1)
    else if(event.key==='Enter'||event.key===' ')greet(world.creatures[Math.max(0,scene.focus)])
    else return
    keep()
    event.preventDefault()
  })
  const picker=document.createElement('select')
  picker.id='spark-party'
  picker.setAttribute('aria-label','Pokémon generation')
  const generations=new Map<number,number[]>()
  picker.onchange=()=>{
    page=generations.get(Number(picker.value))![0]
    advanceParty()
  }
  /** The model on its way. `spare` ones are other forms, fetched while the map is already alive. */
  let pending:{name:Slot;spare:boolean}|undefined
  const ask=(name:Slot,spare:boolean)=>{pending={name,spare};options.requestModel?.(name)}
  const fetchForms=()=>{
    if(pending)return
    // Where everybody meets only those who are there, or on their way, need their models.
    const members=world.gathering?[...world.needed]:cast().flatMap(m=>m.forms)
    const next=members.find(f=>available.includes(f)&&!loaded.has(f))
    if(next)ask(next,true)
  }
  /** Keeps the models of the arena in step with its guests: at most one arrives at a time, and those of pets that left go. */
  const stream=()=>{
    const wanted=world.gathering!.wanted?.forms[0]
    if(!pending&&wanted&&!drawable(wanted))ask(wanted,true)
    else fetchForms()
    const {needed}=world
    for(const name of loaded)if(!needed.has(name))forget(name)
  }
  const forget=(name:Slot)=>{
    drop(name);loaded.delete(name);delete canvas.dataset['glb'+slots.indexOf(name)]
  }
  /** Who opens the valley or the arena. They are drawn anew each time. */
  let openers:Member[]=[],entering=0,idle=false,settled=false
  // Load just one file at a time. The loading screen stays until everyone can enter.
  const advanceParty=()=>{
    if(!opens(page))page=[HOME,...LINEUPS.keys()].find(opens)??HOME
    const shared=page>=HOME
    if(!shared)openers=[]
    else if(!openers.length)openers=shuffled(cast(),Math.random).slice(0,3)
    const members=shared?openers.map(o=>cast().find(m=>m.id===o.id)).filter(m=>m!==undefined):cast(),first=members.map(m=>m.forms[0]),missing=first.find(f=>!drawable(f)),{name}=regionOf(lineup(page).gen)
    if(!members.length){
      // Nobody is left on any map: they are switched off, or no file could be read.
      const off=absent.size>0
      cover?.stop(off?'Every pet is resting':'No 3D model could be loaded',off?'Choose who visits the island in Spark · Pets.':'Run “Import Spark 3D Model (GLB)” from the Command Palette to add one again.')
      idle=true;card.hide()
      group.disabled=picker.disabled=true
      return
    }
    idle=false
    group.disabled=picker.disabled=form.disabled=duel.disabled=!!missing
    if(missing){
      const done=new Set(first.filter(drawable)).size,all=new Set(first).size
      cover?.show(name,'Loading '+missing+' · '+(done+1)+' of '+all,done,all)
      options.say?.('Loading '+missing+'…')
      ask(missing,false)
      return
    }
    pending=undefined
    cover?.show(name,'Raising the island…',1,1)
    // Let the last line appear before the map is built, which takes a moment.
    const turn=++entering
    const enter=()=>{
      if(stopped||turn!==entering)return
      world=populate(members,world.size)
      if(shared)world.open(cast())
      openers=[]
      const kept=new Set(members.flatMap(m=>m.forms))
      for(const name of loaded)if(!kept.has(name))forget(name)
      duel.hidden=!shared
      // Without imported models a map may hold only pets with a single form.
      form.hidden=!world.creatures.some(c=>c.forms.length>1||AWAKENINGS[c.forms[0]])
      world.advance(0)
      refreshControls()
      const filming=!!before
      // The scene still holds the map before this one, so name the new region.
      inspect(-1);scene.inspect(-1,world.place.region)
      const view=options.views?.read()[world.place.region.id]
      if(view&&[view.zoom,view.yaw,view.pitch,...view.spot].every(Number.isFinite)){
        const {zoom,yaw,pitch,spot}=view
        Object.assign(scene,{zoom,yaw,pitch,spot:[...spot]})
      }
      settled=true
      paint()
      if(filming)roll()
      cover?.hide()
      canvas.focus()
      fetchForms()
    }
    if(cover)setTimeout(enter,40)
    else enter()
  }
  const drop=(name:Slot)=>{scene.replace(name);scene.replace(name+'#1')}
  const refreshControls=()=>{
    generations.clear()
    picker.replaceChildren()
    for(const [index,label] of [[HOME,'Valley'],[GRAND,'Arena']] as const)if(opens(index)){const {gen}=lineup(index);generations.set(gen,[index]);picker.add(new Option(label,String(gen)))}
    for(let gen=1;gen<=9;gen++){
      const pages=LINEUPS.flatMap((p,i)=>p.gen===gen&&cast(i).length?[i]:[])
      if(!pages.length)continue
      generations.set(gen,pages)
      picker.add(new Option('Gen '+gen,String(gen)))
    }
    const {gen}=lineup(page),pages=generations.get(gen)!
    picker.value=String(gen)
    group.hidden=pages.length<2
    group.textContent=(pages.indexOf(page)+1)+'/'+pages.length+' ⇄'
    group.title='Next group in Gen '+gen
    group.setAttribute('aria-label',group.title)
  }
  /** Follow the pet picker. In the valley and the arena those who are switched off walk away; another map opens anew. */
  const hide=(ids:readonly string[])=>{
    const next=new Set(ids)
    if(next.size===absent.size&&[...next].every(id=>absent.has(id)))return
    const was=cast().map(m=>m.id).join()
    absent=next
    if(!available.length&&collection)return
    if(idle||!settled||cover?.open){openers=[];pending=undefined;advanceParty();return}
    const now=cast()
    if(was===now.map(m=>m.id).join()){refreshControls();return}
    if(world.gathering&&now.length>2){world.gathering.invite(now);refreshControls()}
    else{openers=[];pending=undefined;advanceParty()}
  }
  const roster=(names:Slot[])=>{
    available=slots.filter(s=>names.includes(s));collection=available.length>0
    // A model may have been replaced, so take none of the old ones along.
    pending=undefined;openers=[]
    for(const name of [...loaded])forget(name)
    advanceParty()
  }
  cover?.show(world.place.region.name,'Opening your collection…')
  group.onclick=()=>{
    const pages=generations.get(lineup(page).gen)!
    page=pages[(pages.indexOf(page)+1)%pages.length]
    advanceParty()
  }
  const revisions=new Map<Slot,number>()
  const model=async(slot:Slot,data:string|ArrayBuffer|null)=>{
    if(stopped||!slots.includes(slot))return
    const expected=()=>pending?.name===slot
    if(!expected())return
    const spare=!!pending?.spare
    const revision=(revisions.get(slot)??0)+1
    revisions.set(slot,revision)
    const key='glb'+slots.indexOf(slot)
    try{
      if(!data||!options.loader)throw Error('Missing model loader')
      const loader=await options.loader()
      const bytes=typeof data==='string'?await loader.bytesOf(data):new Uint8Array(data)
      // Two of a kind need a model each: one model holds one pose.
      const copies=Math.max(1,lineup(page).members.filter(m=>m.forms[0]===slot).length)
      const bodies=[]
      for(let i=0;i<copies;i++)bodies.push(await loader.load(gl,slot,bytes,lighting))
      if(stopped||revisions.get(slot)!==revision||!expected()){for(const b of bodies)b.dispose();return}
      bodies.forEach((body,i)=>scene.replace(slot+(i?'#'+i:''),body))
      loaded.add(slot)
      canvas.dataset[key]=String(bodies[0].clips)
      if(!spare)options.say?.(slot+' · GLB · '+(bodies[0].clips?bodies[0].clips+' clips':'Live motion'))
    }catch(e){
      if(stopped||revisions.get(slot)!==revision||!expected())return
      drop(slot)
      canvas.dataset[key]='error'
      available=available.filter(s=>s!==slot)
      options.say?.(slot+' · Could not load GLB.')
      console.warn('Spark GLB:',e)
    }
    pending=undefined
    if(spare){
      // The map is already alive. A form that failed simply is not offered.
      for(const c of world.creatures)c.forms=c.forms.filter(f=>offered(f)||f===c.species.name)
      const guest=world.gathering?.wanted
      if(guest&&!drawable(guest.forms[0])&&guest.forms[0]===slot)world.gathering!.drop(guest.id)
      fetchForms()
    }else advanceParty()
  }
  const dispose=()=>{speaker.dispose();card.remove();scene.disposeModels();form.remove();group.remove();duel.remove();rig.remove();picker.remove();cover?.remove();stopped=true;cancelAnimationFrame(request)}
  canvas.addEventListener('webglcontextlost',()=>{if(!stopped){dispose();options.lost?.()}})
  // Draw once now: a driver that fails does so here, while the caller can still fall back.
  world.advance(0);paint()
  if(gl.isContextLost()||gl.getError())throw Error('The GPU could not draw Spark 3D')
  canvas.after(picker,group,form,duel,rig)
  request=requestAnimationFrame(tick)
  const work=(next:Work)=>{
    if(!next||typeof next!=='object')return
    const was=labour
    labour={busy:next.busy===true,running:next.running===true,failing:next.failing===true,passed:Number(next.passed)||0,fresh:next.fresh===true}
    world.skies.overcast=labour.failing
    if(world.vigil.tell(labour))options.say?.('Checks passed · the legends answer')
    else if(labour.failing&&!was.failing)options.say?.('A check failed · clouds gather')
  }
  return {model,roster,work,hide,sound(on,volume){speaker.loud(volume);if(on!==speaker.on){speaker.switch(on);showSound()}},seeThrough(on){scene.through=on},setSize(percent){world.size=Math.max(.5,Math.min(1.8,percent/100))},dispose}
}
