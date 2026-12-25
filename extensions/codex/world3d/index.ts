import {DOING} from './haunts'
import {Scene,lighting} from './scene'
import {builtIn} from './creatures'
import {AWAKENINGS,LINEUPS,type Member,formsOf} from './evolution'
import {slots,type Slot} from '../spark-glb'
import type {Curtain} from './curtain'
type Loader=typeof import('./imported')
import {World} from './world'
import type {Spirit} from './wilds'
import {RESTING,type Work} from './skies'
import {VALLEY,regionOf} from './regions'
export {curtain} from './curtain'
import {ARENA,shuffled} from './gathering'
import {cardOf,catalogId} from './lore'
import {cardPanel} from './card'
import {Director} from './director'
import {Watch} from './watch'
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
  /** Pets that never leave. `write` answers no when there are too many. */
  residents?:{read():readonly string[];write(ids:readonly string[]):boolean}
  /** Sound is off until the viewer turns it on. */
  sound?:{on:boolean;volume:number;/** The temple bell may be heard even while other sound is off. */bell?:boolean;write(on:boolean):void}
  /** Whether the buttons and the map picker are unfolded. */
  tools?:{read():boolean;write(on:boolean):void}
  /** Whether the camera buttons are unfolded. They have a fold of their own. */
  lens?:{read():boolean;write(on:boolean):void}
  /** Whether a close-up shows the card of the pet. */
  card?:{read():boolean;write(on:boolean):void}
  /** The GPU went away. The canvas can no longer be used. */
  lost?:()=>void
}
export type World3D={roster(names:Slot[]):void;model(slot:Slot,data:string|ArrayBuffer|null):Promise<void>;
  /** The cries that the viewer has imported, by form. */
  cries(files:Record<string,string|ArrayBuffer>):void;
  /** What the project is doing now. */
  work(work:Work):void;setSize(percent:number):void;seeThrough(on:boolean):void;
  /** How many spirits live on the map, and how large they are, both in parts of the ordinary. */
  spirits(crowd:number,scale:number):void;
  /** The season of the island, and how the spirits look. Unknown words change nothing. */
  look(season:string,style:string):void;
  /** Festivals and rare nights on or off. */
  festivals(on:boolean):void;
  /** Show one of them now, for a while. */
  celebrate(what:string):void;
  /** Whether the temple bell also rings when the viewer sends a prompt. */
  answerPrompts(on:boolean):void;
  /** How strong the light around the pets is, in parts of the ordinary; 0 is none. */
  aura(power:number):void;
  /** Pets that stay away, by their id in the pet picker. */
  hide(ids:readonly string[]):void
  /** Pets that never leave, by their id in the pet picker. */
  settle(ids:readonly string[]):void
  /** Sound on or off, and how loud, 0..1. */
  sound(on:boolean,volume:number,bell?:boolean):void;dispose():void}
export type View={zoom:number;yaw:number;pitch:number;spot:[number,number]}
const FRAME_MS=1000/30
/** A full circle of the camera takes about two minutes. */
const SPIN=.05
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
  let absent=new Set<string>(),homely:ReadonlySet<string>=new Set(options.residents?.read())
  /** Everyone on this page, with the forms that this collection can show. */
  const cast=(index=page)=>lineup(index).members.filter(m=>!absent.has(catalogId(m.id))).map(m=>({...m,forms:formsOf(m,offered)})).filter(m=>m.forms.length)
  /** Pets come and go in the valley and the arena, which takes at least three. */
  const opens=(index:number)=>cast(index).length>(index>=HOME?2:0)
  let labour:Work=RESTING
  /** How many spirits the viewer wants, and how large; every new map gets the same. */
  let folk:[number,number]=[1,1],halo=1,season='calendar',style='mixed',prompts=true,festive=true
  const still=matchMedia('(prefers-reduced-motion: reduce)')
  let year=0
  const populate=(members:Member[],size=1)=>{
    const next=new World(Math.random,false,members,lineup(page).gen,size)
    next.evolves=true;next.ready=drawable;next.residents=homely
    next.skies.still=still.matches;next.vigil.tell(labour);next.bell.tell(labour);next.skies.overcast=labour.failing
    next.wilds.populate(...folk);next.auras.power=halo
    // The year goes on where the last map was.
    next.seasons.choose(season);next.seasons.clock=year;next.wilds.dress(style);next.bell.prompts=prompts;next.feasts.on=festive
    return next
  }
  // Nobody is here until the host has told which models there are.
  let world:World=populate([])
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
  // One small button folds all the others away, so the island has the view to itself.
  const fold=document.createElement('button')
  fold.id='spark-fold'
  fold.innerHTML='<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="more" d="M4 7h9m5 0h2M4 17h2m5 0h9"/><circle class="more" cx="15.5" cy="7" r="2.5"/><circle class="more" cx="8.5" cy="17" r="2.5"/><path class="less" d="m6 15 6-6 6 6"/></svg>'
  let unfolded=options.tools?.read()??false
  const showTools=()=>{
    document.body.dataset.sparkTools=unfolded?'open':'folded'
    fold.setAttribute('aria-expanded',String(unfolded))
    fold.title=unfolded?'Hide the tools (T)':'Show the tools (T)';fold.setAttribute('aria-label',fold.title)
  }
  showTools()
  fold.onclick=()=>{
    unfolded=!unfolded;showTools();options.tools?.write(unfolded)
    options.say?.(unfolded?'Tools shown · T hides them':'Tools hidden · T brings them back')
    canvas.focus()
  }
  // The camera has a block of its own, which folds apart from the other tools: travel, turn, tilt and zoom, for the mouse. The keys do the same.
  const side=document.createElement('div'),extras=document.createElement('div')
  side.id='spark-side';extras.id='spark-extras'
  const rig=document.createElement('div')
  rig.id='spark-camera'
  rig.setAttribute('role','group');rig.setAttribute('aria-label','Camera')
  const knob=(text:string,label:string,into:HTMLElement=rig)=>{
    const b=document.createElement('button')
    b.textContent=text;b.title=label;b.setAttribute('aria-label',label)
    into.append(b)
    return b
  }
  const icon=(path:string,label:string,id:string,into:HTMLElement=rig)=>{
    const b=knob('',label,into);b.id=id
    b.innerHTML='<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>'
    return b
  }
  const lens=icon('<g class="more"><path d="M3 8.5h3.6L8.4 6h7.2l1.8 2.5H21v10H3z"/><circle cx="12" cy="13" r="3.4"/></g><path class="less" d="m6 6 12 12M18 6 6 18"/>','','spark-lens',side)
  side.append(rig,extras)
  let opened=options.lens?.read()??false
  const showLens=()=>{
    document.body.dataset.sparkCamera=opened?'open':'folded'
    lens.setAttribute('aria-expanded',String(opened));lens.title=opened?'Hide the camera buttons (K)':'Show the camera buttons (K)';lens.setAttribute('aria-label',lens.title)
  }
  showLens()
  lens.onclick=()=>{opened=!opened;showLens();options.lens?.write(opened);options.say?.(opened?'Camera buttons shown · K hides them':'Camera buttons hidden · K brings them back');canvas.focus()}
  // Three rows to steer with, and one with what the camera does by itself.
  const swingLeft=icon('<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 3.5v5h5"/>','Turn left (←)','spark-turn-left'),ahead=knob('▲','Move forward (hold W)')
  const swingRight=icon('<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 3.5v5h-5"/>','Turn right (→)','spark-turn-right')
  const farther=icon('<path d="M5 12h14"/>','Zoom out (−)','spark-zoom-out'),back=knob('▼','Move back (hold S)'),closer=icon('<path d="M5 12h14M12 5v14"/>','Zoom in (+)','spark-zoom-in')
  const higher=icon('<path d="M4 18h16M12 13V4M8 8l4-4 4 4"/>','Look from higher up (↑)','spark-tilt-up'),spinner=knob('⟳','Turn slowly around this spot (R)'),lower=icon('<path d="M4 18h16M12 4v9M8 9l4 4 4-4"/>','Look from lower down (↓)','spark-tilt-down')
  spinner.id='spark-spin'
  const filmer=icon('<rect x="2.5" y="6" width="12.5" height="12" rx="2"/><path d="M15 10.5 21.5 7v10L15 13.5"/>','Tour the island: the camera glides over it and turns slowly (C)','spark-film')
  const watcher=icon('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>','Watch a pet: the camera stays with it (V)','spark-watch')
  const homer=icon('<path d="M4 11.5 12 4.5l8 7M6.5 10v9h11v-9"/>','Back to the first view (0)','spark-home')
  const speakerKnob=icon('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path class="on" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/><path class="off" d="m16 9.5 5 5m0-5-5 5"/>','Sound (M)','spark-sound',extras)
  const teller=icon('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/>','About the pets (I)','spark-about',extras)
  let spinning=options.spin?.read()??false
  const spin=(on:boolean)=>{spinning=on;spinner.setAttribute('aria-pressed',String(on))}
  spin(spinning)
  /** What is held down now, and the speeds that ease towards it. */
  const held=new Map<string,number>()
  let pace=0,whirl=0
  /** The buttons to turn, tilt and zoom that are held down, and the speeds that ease towards them. */
  const steered=new Map<HTMLElement,readonly [axis:'turn'|'tilt'|'near',way:number]>(),speed={turn:0,tilt:0,near:0}
  let announced:object|undefined
  let request=0,last=0,painted=0,frames=0,busy=0,stopped=false

  // ---- Sound ----
  const speaker=new Speaker(options.sound?.volume),listener=new Listener()
  const showSound=()=>{speakerKnob.setAttribute('aria-pressed',String(speaker.on))}
  speaker.bell=options.sound?.bell??true;speaker.switch(options.sound?.on??false);showSound()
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
      stays:options.residents&&{on:world.stays(pet.id),set:on=>{
        const id=catalogId(pet.id),ids=on?[...homely,id]:[...homely].filter(h=>h!==id)
        if(options.residents!.write(ids)){settle(ids);options.say?.(on?pet.name+' lives here now':pet.name+' comes and goes again');tell()}
        else options.say?.('No more than six pets can live here')
      }},
      step:way=>inspect((scene.focus+way+world.creatures.length)%world.creatures.length)})
    Object.assign(scene.cover,card.cover)
  }
  teller.onclick=()=>{
    if(scene.focus<0){telling=true;inspect(0)}
    else telling=!telling
    options.card?.write(telling);tell();canvas.focus()
  }
  // ---- Tour ----
  /** Carries the camera over the island, or home after a pet was watched. */
  let director:Director|undefined,homeward:View|undefined,touring=false
  const showFilm=()=>{filmer.setAttribute('aria-pressed',String(touring))}
  showFilm()
  const endTour=()=>{director=homeward=undefined;touring=false;showFilm()}
  const viewNow=():View=>({zoom:scene.zoom,yaw:scene.yaw,pitch:scene.pitch,spot:[...scene.spot]})
  const roll=()=>{homeward=undefined;touring=true;director=new Director(scene.shot,Math.random,still.matches);scene.film=director.shot;showFilm()}
  // ---- Watching one pet ----
  let watch:Watch|undefined
  const plate=document.createElement('div')
  plate.id='spark-watching';plate.hidden=true
  plate.setAttribute('role','group');plate.setAttribute('aria-label','Pet that the camera follows')
  const plateButton=(text:string,label:string,act:()=>void)=>{const b=document.createElement('button');b.textContent=text;b.title=label;b.setAttribute('aria-label',label);b.onclick=()=>{act();canvas.focus()};return b}
  const plateName=document.createElement('span')
  plateName.setAttribute('aria-live','polite')
  plate.append(plateButton('‹','Previous pet (B)',()=>turnTo(-1)),plateName,plateButton('›','Next pet (N)',()=>turnTo(1)),plateButton('×','Stop watching (V)',()=>look()))
  let shownName=''
  const showWatch=()=>{
    const pet=watch&&world.find(watch.id),on=String(!!watch)
    if(watcher.getAttribute('aria-pressed')!==on)watcher.setAttribute('aria-pressed',on)
    if(plate.hidden!==!watch)plate.hidden=!watch
    const text=pet?pet.name+' · '+(world.creatures.indexOf(pet)+1)+'/'+world.creatures.length:''
    if(text!==shownName)plateName.textContent=shownName=text
  }
  showWatch()
  const follow=(id:string|undefined)=>{
    if(!id||!world.find(id))return
    if(scene.focus>=0)inspect(-1)
    if(director)scene.takeOver();endTour()
    if(!watch){outside=viewNow();watch=new Watch(scene.shot,id,still.matches);scene.film=watch.shot}
    watch.follow(world,id);showWatch()
    options.say?.('Watching '+world.find(id)!.name+' · N and B change the pet')
  }
  /** The view from before, to return to. */
  let outside:View|undefined
  /** Stop watching. The camera glides home, or stays when the viewer moves it away. */
  const leave=(stay=false)=>{
    if(!watch)return
    watch=undefined;showWatch()
    const home=!stay&&outside?scene.shotOf(outside):undefined
    if(home){director=new Director(scene.shot,Math.random,still.matches);scene.film=director.shot;director.release(home);homeward=outside}
    else{scene.takeOver();if(drag){drag.yaw=scene.yaw;drag.pitch=scene.pitch}}
    outside=undefined
  }
  const turnTo=(way:number)=>{if(watch)follow(watch.step(world,way))}
  const look=()=>{
    if(watch){leave();options.say?.('The camera stands still');return}
    // Begin with whoever is closest to the middle of the picture.
    const [x,,z]=scene.shot.at,here=world.creatures.filter(c=>!c.passage?.out).sort((a,b)=>Math.hypot(a.center[0]-x,a.center[2]-z)-Math.hypot(b.center[0]-x,b.center[2]-z))
    follow(world.creatures[scene.focus]?.id??here[0]?.id)
  }
  watcher.onclick=()=>{look();canvas.focus()}
  /** The viewer takes the camera: it stays right where the film left it. */
  const mine=()=>{
    leave(true)
    if(!director)return
    scene.takeOver();endTour()
    if(drag){drag.yaw=scene.yaw;drag.pitch=scene.pitch}
  }
  const film=()=>{
    if(touring){
      // It comes to rest where it is.
      director!.rest();touring=false;showFilm()
      options.say?.('The camera stands still')
    }else{
      if(scene.focus>=0)inspect(-1)
      if(watch)leave(true)
      scene.takeOver();roll()
      options.say?.('A slow tour of the island · pinch to zoom, press C to stop')
    }
  }
  filmer.onclick=()=>{film();canvas.focus()}
  const shoot=(dt:number)=>{
    if(watch){
      const changed=watch.update(world,dt,canvas.width/canvas.height);showWatch()
      if(changed)options.say?.('Now watching '+world.find(changed)!.name)
      return
    }
    if(!director)return
    director.update(world,dt,canvas.width/canvas.height)
    if(!director.done)return
    if(homeward){scene.film=undefined;Object.assign(scene,homeward)}
    else scene.takeOver()
    endTour();keep()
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
    scene.led=!!watch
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
    if(cover?.open){last=now;held.clear();steered.clear();pace=0;return}
    const step=last?Math.min(.1,(now-last)/1000):0
    drive(step)
    const began=performance.now()
    const watched=world.creatures[scene.focus]?.id
    world.advance(last?now-last:0)
    last=now
    // Pets join and part in a fusion, so their places in the list move. Keep looking at the same one.
    if(watched&&world.creatures[scene.focus]?.id!==watched&&seat(watched)<0)inspect(-1)
    else if(watched&&world.creatures[scene.focus]?.id!==watched){scene.focus=seat(watched);canvas.dataset.focus=world.creatures[scene.focus]?.id??'island'}
    shoot(step);tell();answer()
    paint()
    speaker.play(listener.hear(world,at=>scene.locate(at)),listener.air)
    if(world.gathering){
      world.gathering.keep=world.creatures[scene.focus]?.id
      stream()
    }
    busy+=performance.now()-began
    Object.assign(canvas.dataset,{watch:watch?.id??'',frames:String(++frames),milliseconds:(busy/frames).toFixed(2),triangles:String(scene.triangles),
      zoom:scene.zoom.toFixed(2),yaw:scene.yaw.toFixed(3),pitch:scene.pitch.toFixed(3),half:scene.half.toFixed(1),spot:scene.spot.map(v=>v.toFixed(1)).join(),through:String(scene.through),map:world.place.region.id,film:touring?'on':director?'back':'off',sound:speaker.playing?'on':speaker.on?'waiting':'off',crowd:String(world.creatures.length),clash:world.clash?'yes':'no',rain:world.skies.now.rain.toFixed(2),gloom:world.skies.now.gloom.toFixed(2),bell:String(world.bell.strokes),tolled:String(speaker.tolled),lanterns:String(world.wilds.lanterns.length),season:world.seasons.season??'off',snow:world.seasons.snow.toFixed(2),spirits:world.wilds.style,work:world.vigil.celebrating?'passed':labour.running?'running':labour.busy?'busy':'rest'})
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
  const zoom=(factor:number,at?:{clientX:number;clientY:number})=>{
    if(watch){watch.zoom=Math.max(.45,Math.min(2.6,watch.zoom*factor));return}
    if(touring){director!.half=scene.within(director!.half/factor);return}
    mine();scene.zoomBy(factor,...at?spot(at):[.5,.5]);keep()
  }
  /** Turn the camera; while it watches a pet it turns around that pet. */
  const orbit=(yaw:number,pitch:number)=>{const eye=watch??scene;eye.yaw=yaw;eye.pitch=Math.min(1.28,Math.max(watch?.2:.08,pitch))}
  /** Move the camera by this many pixels. */
  const pan=(x:number,y:number)=>{mine();const r=canvas.getBoundingClientRect();scene.panBy(x/r.width,y/r.height);keep()}
  let saving=0
  /** Remember the view of this map a moment after the last change. */
  const keep=()=>{
    clearTimeout(saving)
    if(!options.views)return
    saving=window.setTimeout(()=>{
      if(stopped||scene.focus>=0||cover?.open||director||watch)return
      const {yaw,pitch,spot}=scene
      options.views!.write({...options.views!.read(),[world.place.region.id]:{zoom:scene.zoom,yaw,pitch,spot}})
    },400)
  }
  /** Moves the camera for one frame. Both speeds rise and fall softly. */
  const drive=(dt:number)=>{
    let want=0
    for(const way of held.values())want+=way
    pace+=(Math.sign(want)-pace)*(1-Math.exp(-dt*7))
    if(watch){if(Math.abs(pace)>.01)zoom(Math.exp(pace*dt))}
    else if(want)mine()
    if(!watch&&Math.abs(pace)>.01){scene.approach(pace*dt);keep()}
    const goal={turn:0,tilt:0,near:0}
    for(const [axis,way] of steered.values())goal[axis]+=way
    if(steered.size&&!watch&&(goal.turn||goal.tilt))mine()
    for(const axis of ['turn','tilt','near'] as const){speed[axis]+=(goal[axis]-speed[axis])*(1-Math.exp(-dt*7));if(!goal[axis]&&Math.abs(speed[axis])<.01)speed[axis]=0}
    if(speed.turn||speed.tilt){const eye=watch??scene;orbit(eye.yaw+speed.turn*dt*.95,eye.pitch+speed.tilt*dt*.6);keep()}
    if(speed.near)zoom(Math.exp(speed.near*dt*1.1))
    // A hand on the camera has priority.
    whirl+=((spinning&&!drag&&!pinch&&!director?SPIN:0)-whirl)*(1-Math.exp(-dt*2.5))
    if(whirl>1e-4)(watch??scene).yaw+=whirl*dt
  }
  for(const [button,way] of [[ahead,1],[back,-1]] as const){
    const id='button'+way
    button.addEventListener('pointerdown',event=>{if(event.button)return;button.setPointerCapture(event.pointerId);held.set(id,way)})
    for(const type of ['pointerup','pointercancel','lostpointercapture'] as const)button.addEventListener(type,()=>held.delete(id))
    // The keyboard and screen readers press a button without a pointer.
    button.onclick=event=>{if(!event.detail){if(watch){zoom(way>0?1.25:.8);return}
      mine();scene.approach(way*.35);keep()}}
  }
  // A press turns, tilts or zooms for as long as it lasts, and starts and ends softly. A key press makes one step.
  const steps={turn:.15,tilt:.1,near:1.25}
  for(const [button,axis,way] of [[swingLeft,'turn',1],[swingRight,'turn',-1],[higher,'tilt',1],[lower,'tilt',-1],[closer,'near',1],[farther,'near',-1]] as const){
    button.addEventListener('pointerdown',event=>{if(event.button)return;button.setPointerCapture(event.pointerId);steered.set(button,[axis,way])})
    for(const type of ['pointerup','pointercancel','lostpointercapture'] as const)button.addEventListener(type,()=>steered.delete(button))
    button.onclick=event=>{
      if(event.detail)return
      if(axis==='near'){zoom(way>0?steps.near:1/steps.near);return}
      if(!watch)mine();const eye=watch??scene;orbit(eye.yaw+(axis==='turn'?way*steps.turn:0),eye.pitch+(axis==='tilt'?way*steps.tilt:0));keep()
    }
  }
  homer.onclick=()=>{if(scene.focus>=0||!watch)inspect(-1);else look();canvas.focus()}
  spinner.onclick=()=>{
    if(!watch)mine()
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
      if(watch){zoom(Math.exp(Math.max(-90,Math.min(90,y))*.005));return}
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
  /** A tap on a fire, a pond, a shrine: it lights up, and the closest pet that is free goes there. */
  const beckon=(event:MouseEvent)=>{
    const rect=canvas.getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top
    const far=(h:World['haunts']['list'][number])=>{const p=scene.locate([h.x,h.y+.4,h.z]);return Math.hypot(p.x*rect.width-x,p.y*rect.height-y)-Math.max(18,p.unit*rect.width*(h.r+.6))}
    const {temple}=world.place
    if(temple){
      const p=scene.locate([temple.x,temple.y-.8,temple.z])
      if(Math.hypot(p.x*rect.width-x,p.y*rect.height-y)<Math.max(16,p.unit*rect.width*1.3)){world.bell.ring();options.say?.('The temple bell rings');return}
    }
    // A tap on a spirit tells what it is doing.
    const small=[...world.wilds.troops.filter(t=>t.shown>.5).flatMap(t=>t.spirits),...world.haunts.boats.map(b=>({...b,y:world.place.surface(b.x,b.z)}) as unknown as Spirit)].map(s=>{const p=scene.locate([s.x,s.y+.45,s.z]);return {s,d:Math.hypot(p.x*rect.width-x,p.y*rect.height-y)}}).sort((a,b)=>a.d-b.d)[0]
    if(small&&small.d<13){options.say?.(world.wilds.say(world,small.s));return}
    const place=world.haunts.list.map(h=>({h,d:far(h)})).filter(e=>e.d<0).sort((a,b)=>a.d-b.d)[0]?.h
    if(!place)return
    const pet=world.haunts.call(world,place)
    options.say?.(pet?pet.name+' heads for '+DOING[place.kind][1]+'.':'Nobody is free to go to '+DOING[place.kind][1]+' now.')
  }
  const inspect=(index:number)=>{
    if(watch){watch=undefined;showWatch();if(index<0){outside=undefined;scene.takeOver()}else{if(outside)Object.assign(scene,outside);scene.film=outside=undefined}}
    if(director)scene.takeOver()
    endTour()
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
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,pitch:(watch??scene).pitch,yaw:(watch??scene).yaw,moved:false,slide:event.button===1||event.shiftKey}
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
        if(!watch)mine()
        orbit(drag.yaw-(event.clientX-drag.x)*.011,drag.pitch+dy*.006)
        canvas.style.cursor='grabbing';keep();return
      }
    }
    canvas.style.cursor=near(event)?'pointer':'grab'
  })
  const release=(event:PointerEvent)=>{
    touches.delete(event.pointerId)
    if(touches.size<2)pinch=0
    if(drag?.id!==event.pointerId)return
    const still=!drag.moved&&event.type==='pointerup',tapped=still?near(event):undefined
    drag=undefined;canvas.style.cursor='grab'
    // While one pet is watched, a tap on another one goes over to it.
    if(tapped&&watch&&tapped.id!==watch.id)follow(tapped.id)
    else if(tapped)greet(tapped)
    else if(still&&!watch&&!director&&scene.focus<0)beckon(event)
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'] as const)canvas.addEventListener(type,release)
  // Both buttons ask for something that may need a while. They glow until it begins, and say so when it cannot.
  const waiting={form:false,duel:false}
  const wait=(button:HTMLElement,on:boolean)=>{if((button.getAttribute('aria-busy')==='true')!==on)button.setAttribute('aria-busy',String(on))}
  form.onclick=()=>{
    canvas.focus()
    const pet=world.creatures[scene.focus]
    if(world.morph){options.say?.(world.morph.pet.name+' is changing right now');return}
    if(world.clash){options.say?.('After this duel');return}
    world.evolve(pet?.id);waiting.form=true;options.say?.(pet?pet.name+' gathers its power…':'Somebody gathers power…')
  }
  duel.onclick=()=>{
    canvas.focus()
    if(world.clash){options.say?.('A duel is on already');return}
    if(world.creatures.length<2){options.say?.('A duel needs two pets');return}
    if(world.duel()){waiting.duel=true;options.say?.(world.morph||world.busy?'A duel is next, as soon as everybody is ready':'A challenge is called…')}
  }
  const answer=()=>{
    const {evolve,duel:fight}=world.asked
    if(waiting.form&&!evolve){waiting.form=false;if(!world.morph&&!world.creatures.some(c=>c.aura&&c.aura.t<2))options.say?.('Nobody can change just now. Try again in a moment')}
    if(waiting.duel&&!fight){waiting.duel=false;if(!world.clash)options.say?.('No two pets found room for a duel. Try again in a moment')}
    wait(form,waiting.form);wait(duel,waiting.duel)
  }
  canvas.addEventListener('keydown',event=>{
    if(event.ctrlKey||event.metaKey)return
    if(walk(event))held.set(event.code,walk(event))
    else if(event.code==='KeyR'){if(!event.repeat)spinner.click()}
    else if(event.code==='KeyC'){if(!event.repeat)filmer.click()}
    else if(event.code==='KeyV'){if(!event.repeat)watcher.click()}
    else if(event.code==='KeyT'){if(!event.repeat)fold.click()}
    else if(event.code==='KeyK'){if(!event.repeat)lens.click()}
    else if(watch&&(event.code==='KeyN'||event.code==='KeyB'||event.code==='BracketRight'||event.code==='BracketLeft'))turnTo(event.code==='KeyN'||event.code==='BracketRight'?1:-1)
    else if(event.code==='KeyM'){if(!event.repeat)speakerKnob.click()}
    else if(event.code==='KeyI'){if(!event.repeat)teller.click()}
    else if(event.key.toLowerCase()==='g')form.click()
    else if(event.key.toLowerCase()==='d'&&!duel.hidden)duel.click()
    else if(event.shiftKey&&event.key.startsWith('Arrow'))pan(...({ArrowLeft:[-40,0],ArrowRight:[40,0],ArrowUp:[0,-40],ArrowDown:[0,40]} as Record<string,[number,number]>)[event.key])
    else if(event.key==='ArrowLeft'){if(!watch)mine();orbit((watch??scene).yaw+.15,(watch??scene).pitch)}
    else if(event.key==='ArrowRight'){if(!watch)mine();orbit((watch??scene).yaw-.15,(watch??scene).pitch)}
    else if(event.key==='ArrowUp'){if(!watch)mine();orbit((watch??scene).yaw,(watch??scene).pitch+.1)}
    else if(event.key==='ArrowDown'){if(!watch)mine();orbit((watch??scene).yaw,(watch??scene).pitch-.1)}
    else if(event.key==='+'||event.key==='=')zoom(1.25)
    else if(event.key==='-'||event.key==='_')zoom(.8)
    else if(event.key==='0'&&scene.focus<0)inspect(-1)
    else if(/^[1-9]$/.test(event.key)&&Number(event.key)<=world.creatures.length)inspect(Number(event.key)-1)
    else if(watch&&event.key==='Escape')look()
    else if(event.key==='Escape'||event.key==='Home')inspect(-1)
    else if(event.key==='Enter'||event.key===' ')greet(watch&&world.find(watch.id)||world.creatures[Math.max(0,scene.focus)])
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
    else if(!openers.length)openers=shuffled(cast(),Math.random).sort((a,b)=>Number(homely.has(catalogId(b.id)))-Number(homely.has(catalogId(a.id)))).slice(0,3)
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
      speaker.prepare()
      year=world.seasons.clock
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
      const filming=touring,watching=!!watch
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
      if(watching)follow(world.creatures[0]?.id)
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
  /** Those who live here come first and never leave. */
  const settle=(ids:readonly string[])=>{homely=world.residents=new Set(ids)}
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
  const dispose=()=>{speaker.dispose();card.remove();scene.disposeModels();fold.remove();delete document.body.dataset.sparkTools;delete document.body.dataset.sparkCamera;form.remove();group.remove();duel.remove();side.remove();plate.remove();picker.remove();cover?.remove();stopped=true;cancelAnimationFrame(request)}
  canvas.addEventListener('webglcontextlost',()=>{if(!stopped){dispose();options.lost?.()}})
  // Draw once now: a driver that fails does so here, while the caller can still fall back.
  world.advance(0);paint()
  if(gl.isContextLost()||gl.getError())throw Error('The GPU could not draw Spark 3D')
  canvas.after(fold,picker,group,form,duel,side,plate)
  request=requestAnimationFrame(tick)
  const work=(next:Work)=>{
    if(!next||typeof next!=='object')return
    const was=labour
    labour={busy:next.busy===true,running:next.running===true,failing:next.failing===true,passed:Number(next.passed)||0,fresh:next.fresh===true,finished:Number(next.finished)||0,rung:next.rung===true,asked:Number(next.asked)||0,sent:next.sent===true}
    world.skies.overcast=labour.failing
    const call=world.bell.tell(labour)
    if(call)options.say?.(call==='done'?'A task is done · the temple bell rings':'Your prompt is on its way · the temple bell answers')
    if(world.vigil.tell(labour))options.say?.('Checks passed · the legends answer')
    else if(labour.failing&&!was.failing)options.say?.('A check failed · clouds gather')
  }
  const cries=(files:Record<string,string|ArrayBuffer>)=>{
    const known:[Slot,ArrayBuffer][]=[]
    for(const slot of slots){
      const file=files[slot]
      if(typeof file==='string')known.push([slot,Uint8Array.from(atob(file),c=>c.charCodeAt(0)).buffer])
      else if(file instanceof ArrayBuffer)known.push([slot,file])
    }
    if(!stopped)speaker.voices(known)
  }
  return {festivals(on){festive=on;world.feasts.on=on},celebrate(what){if(world.feasts.show(what)&&!world.place.region.cycle)options.say?.('Nights fall in the Valley and the Arena. Go there to see it')},model,roster,cries,work,hide,settle,sound(on,volume,bell=true){speaker.bell=bell;speaker.loud(volume);if(on!==speaker.on){speaker.switch(on);showSound()}},seeThrough(on){scene.through=on},spirits(crowd,scale){folk=[crowd,scale];world.wilds.populate(...folk)},look(when,look){season=when;style=look;world.seasons.choose(when);world.wilds.dress(look)},answerPrompts(on){world.bell.prompts=prompts=on},aura(power){if(Number.isFinite(power))world.auras.power=halo=Math.max(0,Math.min(1.5,power))},setSize(percent){world.size=Math.max(.5,Math.min(1.8,percent/100))},dispose}
}
