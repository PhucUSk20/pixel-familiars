import type {Vec3} from './gl'
import {restoreMarks,towerPanel} from './tower-panel'
import {ancients} from './ancient'
import {disasters} from './disasters'
import {ruins} from './ruins'
import {DISASTERS,DISASTER_NAMES,RUINS,RUIN_NAMES,SIGNS,SIGN_NAMES,type Disaster,type RuinKind,type SignKind} from './choices'
import {Memory,relations,type BondBook} from './bond-book'
import {nameOf} from './bonds'
import {signs} from './signs'
import {ACT} from './colossus'
import {OPENING} from './place'
import {keystone} from './seal-stone'
import {DOING} from './haunts'
import {Activity,FrameBudget,graphics} from './graphics'
import {Scene,lighting,type WorldModel} from './scene'
import {builtIn} from './creatures'
import {AWAKENINGS,LINEUPS,type Member,formsOf} from './evolution'
import {slots,type Slot} from '../spark-glb'
import type {Curtain} from './curtain'
type Loader=typeof import('./imported')
import {World,type Creature} from './world'
import type {Spirit} from './wilds'
import {sessionPanel,sessionRows} from './session-panel'
import {RESTING,type Work} from './skies'
import {trioPicker} from './trio'
import {DAWN,MOON,passage,Sanctuary,crown,altar as lake,type Aspect} from './mystery'
import {VALLEY,regionOf} from './regions'
export {curtain} from './curtain'
import {ARENA,shuffled} from './gathering'
import {cardOf,catalogId} from './lore'
import {cardPanel,type CardPanel} from './card'
import {Director} from './director'
import {Watch} from './watch'
import {Stroll} from './stroll'
import {refusal} from './ride'
import {Listener} from './listener'
import {Speaker,type Levels} from './sound'

export type World3DOptions={
  /** Use the full display resolution for the cinematic profile on a phone. */
  nativePixels?:boolean
  activity?:Activity
  graphics?:string
  focused?:boolean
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
  /** The relics that the viewer has found. */
  relics?:{read():readonly string[];write(ids:readonly string[],map:string):void}
  /** Pets that never leave. `write` answers no when there are too many. */
  residents?:{read():readonly string[];write(ids:readonly string[]):boolean}
  /** Whether the pets go where they like, and not only where the viewer looks. */
  roam?:{read():boolean;write(on:boolean):void}
  /** Sound is off until the viewer turns it on. */
  sound?:{on:boolean;levels?:Partial<Levels>;write(on:boolean):void}
  /** Whether the buttons and the map picker are unfolded. */
  tools?:{read():boolean;write(on:boolean):void}
  /** What the legends remember about each other. */
  bonds?:{read():BondBook;write(book:BondBook):void}
  /** A sign in the sky has been seen to its end. */
  seen?:(sign:SignKind)=>void
  /** Whether the camera buttons are unfolded. They have a fold of their own. */
  lens?:{read():boolean;write(on:boolean):void}
  /** Another card for the close-up, for a screen that needs its own. */
  cardPanel?:(canvas:HTMLElement)=>CardPanel
  /** Whether a close-up shows the card of the pet. */
  card?:{read():boolean;write(on:boolean):void}
  /** The GPU went away. The canvas can no longer be used. */
  lost?:()=>void
}
export type World3D={focus(on:boolean):void;
  /** Shows a pet from close up, on the map of its generation when it is not here. Says no when it cannot come. */
  visit(id:string):boolean;
  /** Who is on the island now, by the id of the map, in the form they have. */
  present():{id:string;form:Slot}[];
  graphics(value:string):void;roster(names:Slot[]):void;model(slot:Slot,data:string|ArrayBuffer|null):Promise<void>;
  /** The cries that the viewer has imported, by form. */
  cries(files:Record<string,string|ArrayBuffer>):void;
  /** What the project is doing now. */
  work(work:Work):void;setSize(percent:number):void;seeThrough(on:boolean):void;
  /** Let the pets roam over the whole map, or keep them in the picture. */
  roam(on:boolean):void;
  /** How many spirits live on the map, and how large they are, both in parts of the ordinary. */
  spirits(crowd:number,scale:number):void;
  /** The season of the island, and how the spirits look. Unknown words change nothing. */
  look(season:string,style:string):void;
  /** Festivals and rare nights on or off. */
  festivals(on:boolean):void;
  /** Whether an Ancient may wake by itself, and a call to wake it now. */
  ancients(on:boolean):void;
  wakeAncient():void;
  /** Whether a legend may change the whole Valley by itself, and a call to do it now, by the name of the disaster. */
  disasters(on:boolean):void;
  callDisaster(kind:string):void;
  /** Whether ruins of a lost age may appear by themselves, and a call to raise one now, by its name. */
  ruins(on:boolean):void;
  raiseRuin(kind:string):void;
  /** Whether rare signs may come over the sky by themselves, and a call to see one now, by its name. */
  signs(on:boolean):void;
  callSign(kind:string):void;
  /** Whether the legends have a will of their own, and a call to forget all that they remember. */
  wills(on:boolean):void;
  forgetBonds():void;
  glitter(on:boolean):void;
  previewTemple(gen:number):void;
  /** Show one of them now, for a while. */
  celebrate(what:string):void;
  /** Whether the temple bell also rings when the viewer sends a prompt. */
  /** How strong the light around the pets is, in parts of the ordinary; 0 is none. */
  aura(power:number):void;
  /** Pets that stay away, by their id in the pet picker. */
  hide(ids:readonly string[]):void
  /** Pets that never leave, by their id in the pet picker. */
  settle(ids:readonly string[]):void
  /** Sound on or off, and how loud, 0..1. */
  /** Updates the mix without playing a preview. */
  sound(on:boolean,levels:Partial<Levels>):void;dispose():void}
export type View={zoom:number;yaw:number;pitch:number;spot:[number,number];/** How far past the rim it looks. */beyond?:[number,number]}

/** A full circle of the camera takes about two minutes. */
const SPIN=.05
/** Two pages where everybody may meet come after the maps of the generations. The valley opens first. */
const HOME=LINEUPS.length
const HALL={...ARENA,gen:VALLEY,label:'Valley'}
const sharedMaps=[HALL,ARENA]
const lineup=(page:number)=>page>=HOME?sharedMaps[page-HOME]:LINEUPS[page]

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
  const sessions=sessionPanel()
  let labour:Work=RESTING
  /** How many spirits the viewer wants, and how large; every new map gets the same. */
  let folk:[number,number]=[1,1],halo=1,season='calendar',style='mixed',festive=true,wild=options.roam?.read()??false
  const still=matchMedia('(prefers-reduced-motion: reduce)')
  /** One memory for all maps: they meet the same rivals wherever they go. */
  const memory=new Memory();let willing=true,kept=0
  if(options.bonds)memory.book=options.bonds.read()
  const remember=()=>{if(memory.dirty&&options.bonds){memory.dirty=false;options.bonds.write(structuredClone(memory.book))}}
  let year=0,finds:ReadonlySet<string>=new Set(options.relics?.read()),showFinds=()=>{}
  const populate=(members:Member[],size=1)=>{
    const next=new World(Math.random,false,members,lineup(page).gen,size)
    if(next.place.region.gen===VALLEY)restoreMarks(next)
    next.evolves=true;next.ready=drawable;next.residents=homely;next.bonds.memory=memory;next.bonds.on=willing
    if(labour.sessions)next.guides.tell(next,labour.sessions)
    next.skies.still=still.matches;next.vigil.tell(labour);next.bell.tell(labour);next.skies.overcast=labour.failing
    next.relics.found=finds;next.relics.onFind=ids=>{finds=new Set(ids);options.relics?.write(ids,next.place.region.id);showFinds()}
    next.wilds.populate(...folk);next.auras.power=halo;next.roam(wild)
    // The year goes on where the last map was.
    next.seasons.choose(season);next.seasons.clock=year;next.wilds.dress(style);next.feasts.on=festive
    return next
  }
  // Nobody is here until the host has told which models there are.
  let world:World=populate([])
  const cover=options.curtain
  const scene=new Scene(gl,world)
  const activity=options.activity??new Activity()
  let budget=new FrameBudget(graphics(options.graphics))
  // In VS Code the editor and Spark share focus at the window level.
  // A webview blur alone also happens when the viewer starts typing code.
  let focused=options.focused??document.hasFocus()
  const focus=(on:boolean)=>{focused=on;last=0;budget.reset()}
  const visibility=()=>focus(options.focused===undefined?document.hasFocus():focused)
  const group=document.createElement('button')
  const form=document.createElement('button')
  form.id='spark-form'
  form.textContent='Evolve'
  form.title='Transform a pet now (G). It also happens by itself.'
  group.id='spark-group'
  const trio=trioPicker()
  const duel=document.createElement('button')
  duel.id='spark-duel'
  duel.textContent='Duel'
  duel.title='Start a clash of beams now (X). It also happens by itself.'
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
  const walker=icon('<circle cx="13" cy="4.6" r="2.1"/><path d="m8.2 11 3.2-2.6 2.8 1.2 1.3 2.6 2.7 1M11.6 8.8 10.8 14l3 2.8.8 4.2M10.6 14.4 7.4 20.6"/>','Walk on the island and see it through your own eyes (P)','spark-walk',side)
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
  const seeker=icon('<path d="M12 3.2 14 10l6.8 2-6.8 2L12 20.8 10 14l-6.8-2L10 10z"/>','','spark-relics',extras)
  showFinds=()=>{seeker.title='Relics of the legends · '+world.relics.found.size+' of '+world.relics.total+' found · show the next one (L)';seeker.setAttribute('aria-label',seeker.title)}
  showFinds()
  seeker.onclick=()=>{const {hero}=world,[x,,z]=scene.shot.at;options.say?.(world.relics.hint(stroll?[hero.x,hero.z]:[x,z]));canvas.focus()}
  const seal=icon('<path d="M12 2 4 10l8 12 8-12zM4 10h16M12 2 9 10l3 12 3-12z"/>','Seal Tower · All pets · Right-click for star charts','spark-seal',extras)
  const tower=towerPanel(seal,()=>world)
  /** Asked to show an Ancient, the camera goes to the mountains by itself, until the viewer takes it. */
  let escort:{home:View;to:View}|undefined
  const giants=ancients(()=>world,()=>({yaw:scene.yaw,wide:scene.focus<0&&scene.zoom<1.3}),text=>options.say?.(text))
  const dooms=disasters(()=>world,text=>options.say?.(text))
  /** A ruin was asked for by hand. */
  let raised=false
  const lost=ruins(()=>world,text=>options.say?.(text))
  const heavens=signs(()=>world,text=>options.say?.(text),{seen:kind=>options.seen?.(kind),follow:next=>{
    // What a sign calls comes only if the viewer lets such things happen.
    if(next.kind==='ruin')return !lost.on||lost.call(next.name)!=='busy'
    if(next.kind==='disaster')return !dooms.on||dooms.call(next.name)!=='busy'
    return !giants.on||giants.call()
  }})
  const rover=icon('<path d="M12 9V3m0 0L9.6 5.4M12 3l2.4 2.4M12 15v6m0 0-2.4-2.4M12 21l2.4-2.4M9 12H3m0 0 2.4-2.4M3 12l2.4 2.4M15 12h6m0 0-2.4-2.4M21 12l-2.4 2.4"/>','','spark-roam',extras)
  const showRoam=()=>{rover.setAttribute('aria-pressed',String(wild));rover.title=wild?'The pets roam the whole map \u00b7 call them back into the picture (F)':'The pets keep to the picture \u00b7 let them roam the whole map (F)';rover.setAttribute('aria-label',rover.title)}
  const roam=(on:boolean)=>{wild=on;world.roam(on||!!stroll);showRoam()}
  showRoam()
  rover.onclick=()=>{roam(!wild);options.roam?.write(wild);options.say?.(wild?'The pets roam the whole map now \u00b7 F calls them back':'The pets come back to where you look');canvas.focus()}
  let spinning=options.spin?.read()??false
  const spin=(on:boolean)=>{spinning=on;spinner.setAttribute('aria-pressed',String(on))}
  spin(spinning)
  /** What is held down now, and the speeds that ease towards it. */
  const held=new Map<string,number>(),sides=new Map<string,number>()
  let drift=0
  let pace=0,whirl=0
  /** The buttons to turn, tilt and zoom that are held down, and the speeds that ease towards them. */
  const steered=new Map<HTMLElement,readonly [axis:'turn'|'tilt'|'near',way:number]>(),speed={turn:0,tilt:0,near:0}
  let announced:object|undefined
  let request=0,last=0,frames=0,busy=0,stopped=false

  // ---- Sound ----
  const speaker=new Speaker(options.sound?.levels),listener=new Listener()
  const showSound=()=>{speakerKnob.setAttribute('aria-pressed',String(speaker.on))}
  speaker.switch(options.sound?.on??false);showSound()
  speakerKnob.onclick=()=>{
    speaker.switch(!speaker.on,true);showSound();options.sound?.write(speaker.on)
    options.say?.(speaker.on?'Sound on · M to mute':'Silent · M to resume')
    canvas.focus()
  }
  // ---- The card of a pet ----
  const card=(options.cardPanel??cardPanel)(canvas)
  let telling=options.card?.read()??true
  const tell=()=>{
    const lit=String(telling&&scene.focus>=0)
    if(teller.getAttribute('aria-pressed')!==lit)teller.setAttribute('aria-pressed',lit)
    const pet=world.creatures[scene.focus]
    if(!pet||!telling)card.hide()
    else card.show({...cardOf(pet),...willing?relations(memory.book,pet.id,nameOf):{}},{roar:()=>greet(pet),close:()=>inspect(-1),change:pet.forms.length>1||AWAKENINGS[pet.species.name as Slot]?()=>form.click():undefined,
      stays:options.residents&&{on:world.stays(pet.id),set:on=>{
        const id=catalogId(pet.id),ids=on?[...homely,id]:[...homely].filter(h=>h!==id)
        if(options.residents!.write(ids)){settle(ids);options.say?.(on?pet.name+' lives here now':pet.name+' comes and goes again');tell()}
        else options.say?.('This pet could not be kept here')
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
  const viewNow=():View=>({zoom:scene.zoom,yaw:scene.yaw,pitch:scene.pitch,spot:[...scene.spot],beyond:[...scene.beyond]})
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
    endWalk()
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
  // ---- Walking on the island ----
  let stroll:Stroll|undefined,before:View|undefined
  const compass=document.createElement('div')
  compass.id='spark-walking';compass.hidden=true
  compass.setAttribute('role','group');compass.setAttribute('aria-label','Walking on the island')
  const near_=document.createElement('span'),sight=plateButton('◉','',()=>{stroll?.toggle();showWalk()})
  const saddle=plateButton('Ride','Ride (R)',()=>ride());saddle.className='wide';saddle.hidden=true
  const waker=plateButton('Wake','Wake the relic (G)',()=>wake());waker.className='wide';waker.hidden=true
  const altar=plateButton('Pray','Pray at the altar (G)',()=>pray());altar.className='wide';altar.hidden=true
  compass.append(plateButton('♪','Call to the closest pet (E)',()=>hello()),near_,saddle,waker,altar,sight,plateButton('×','Back to the view of the map (P)',()=>stopWalk()))
  const nearSite=()=>{
    const {hero,colossus:g}=world,r=hero.range
    if(!r||hero.guided)return
    const distance=([x,y,z]:Vec3)=>Math.hypot(hero.x-x,hero.y+1-y,hero.z-z)
    if(distance(r.core)<4)return 'heart'
    if(g?.watching&&distance(g.placed.eye)<16)return 'eye'
  }
  const sanctuary=()=>{
    const {hero,colossus:g}=world,r=hero.range
    if(!r)return
    if(hero.guided)return 'Flying to the heart vault · WASD to steer'
    const near=nearSite()
    if(near==='heart')return g?'G · Calm the heart':'G · Awaken the Stone Ancient'
    if(near==='eye')return 'G · Answer the gaze'
    if(g?.active&&!world.sign&&!world.ruin&&!hero.ride)return 'H eclipse · Shift H blood moon · J World Tree'
    if(r.inside(hero.eyes))return 'Heart vault · approach the crystal'
    if(hero.aboard!==undefined)return 'Temple of stone · B face the heart'
    return undefined
  }
  const approach=()=>{
    if(!stroll)return
    const {hero}=world,r=hero.range
    if(!r){options.say?.('The mountains are still forming');return}
    if(hero.guided){hero.cancelFlight();return}
    const at=hero.aboard!==undefined||r.inside(hero.eyes)?r.core:r.gate
    stroll.look(Math.atan2(hero.x-at[0],hero.z-at[2]),.1)
    if(!hero.ride&&hero.aboard===undefined&&!r.inside(hero.eyes)&&!world.prayer.praying){
      hero.guide()
    }else options.say?.('Follow the gold path · approach the crystal on foot')
  }
  const commune=()=>{
    if(!nearSite())return false
    const g=world.colossus
    if(g){
      const reply=g.answer(world,world.hero.eyes,true)
      options.say?.(reply)
    }else if(giants.call(true))options.say?.('The mountain stirs · H eclipse · Shift H blood moon')
    else options.say?.('Wait until the other event ends')
    return true
  }
  let nearText='',taught=0,blessed=false,beside:string|undefined
  const ARROWS='↑↗→↘↓↙←↖'
  const showWalk=()=>{
    const on=String(!!stroll)
    if(walker.getAttribute('aria-pressed')!==on)walker.setAttribute('aria-pressed',on)
    if(compass.hidden!==!stroll){compass.hidden=!stroll;document.body.dataset.sparkWalk=stroll?'on':'off'}
    if(!stroll)return
    const label=stroll.back?'See through your own eyes (F)':'See yourself from behind (F)'
    if(sight.title!==label){sight.title=label;sight.setAttribute('aria-label',label);sight.setAttribute('aria-pressed',String(!stroll.back))}
    const {hero}=world,up=hero.ride?.pet,steed=up??hero.steed(world,stroll.yaw+Math.PI),offer=up?'Get off':steed&&!refusal(steed)?'Ride '+steed.name:''
    if(saddle.hidden!==!offer)saddle.hidden=!offer
    if(offer&&saddle.title!==offer+' (R)'){saddle.title=offer+' (R)';saddle.setAttribute('aria-label',saddle.title);saddle.textContent=up?'Get off':'Ride'}
    const holy=world.prayer.near(world)&&!world.prayer.praying;if(altar.hidden!==!holy)altar.hidden=!holy
    if(holy&&!blessed)options.say?.('You stand before the altar · press G to pray, and the circles call a legend');blessed=holy
    const relic=world.relics.near(world);if(waker.hidden!==!relic)waker.hidden=!relic
    if(relic&&beside!==relic.relic.id)options.say?.('You found the '+relic.relic.name+' · press G to wake it');beside=relic?.relic.id
    const found=hero.nearest(world);let text='Nobody around'
    // The keys come first, and stay until the viewer had time to read them.
    if(up)text=(up.stature.habitat==='land'?'W A S D go · Shift run · Space leap · R get off':up.stature.habitat==='sea'?'W A S D swim · Shift fast · E roar · R get off':'W A S D go · Space up · Q down · R get off')
    else if(world.time<taught)text='W A S D walk · Space fly · F view · E call · R ride'
    else if(found){
      const [x,,z]=found.pet.center,turned=Math.atan2(x-hero.x,z-hero.z)-(stroll.yaw+Math.PI)
      text=found.pet.name+' · '+(found.far<1?'right here':Math.round(found.far)+' m '+ARROWS[((Math.round(-turned/(Math.PI/4))%8)+8)%8])
    }
    if(world.place.region.gen===VALLEY&&world.time<taught&&!up)text='Space fly · B heart vault · R ride'
    if(up){
      const wait=world.mounted.ready(world.time)
      const keys=up.species.moves.slice(0,4).map((m,i)=>i+1+' '+m).join(' · ')
      if(near_.title!==keys)near_.title=keys
      text=wait?'Recovering · '+wait.toFixed(1)+' s':world.time<taught?'1–4 cast · '+text:keys
      if(world.colossus?.risen)text='Seal '+world.colossus.seals+'/'+world.colossus.required(world)+' · '+text
    }
    else if(near_.title)near_.title=''
    text=sanctuary()??text
    if(text!==nearText)near_.textContent=nearText=text
  }
  const restWalk=()=>{pressed.clear();if(stroll)stroll.steer={ahead:0,side:0,run:false,lift:false,sink:false}}
  const walk_=(resume=false)=>{
    if(stroll||!world.creatures.length)return
    if(scene.focus>=0)inspect(-1)
    if(watch)leave(true)
    if(director){scene.takeOver();endTour()}
    before=viewNow();pressed.clear();held.clear();sides.clear();steered.clear();pace=drift=0;speed.turn=speed.tilt=speed.near=0
    world.hero.exploring=true;escort=undefined
    stroll=new Stroll(scene.shot,world.hero,still.matches);scene.film=stroll.shot;world.roam(true);if(!resume)taught=world.time+9;showWalk()
    if(!resume)options.say?.('Walk with W A S D · look with the mouse or ← → · Space to jump, hold it to fly · Shift to run · R to ride a pet that is close · F to see yourself · Esc to return')
  }
  /** The walk is over at once, and the camera stands where it stood before. */
  const endWalk=()=>{
    if(!stroll)return
    world.hero.dismount()
    world.hero.exploring=false;world.hero.cancelFlight()
    stroll=undefined;scene.film=undefined;scene.hollow=false;world.roam(wild);pressed.clear()
    if(before)Object.assign(scene,before);before=undefined;drag=undefined;showWalk()
  }
  /** Fly back to the view from before. */
  const stopWalk=()=>{
    if(!stroll||!before)return
    world.hero.dismount()
    world.hero.cancelFlight();restWalk();const home=scene.shotOf(before);world.roam(wild)
    if(home)stroll.release(home);else endWalk()
    options.say?.('Back above the island')
  }
  /** Get on the pet that is close, or on `pet`; get off when already riding. */
  const ride=(pet?:Creature)=>{
    const {hero}=world
    if(!stroll||!stroll.awake)return
    if(hero.ride){const {name}=hero.ride.pet;hero.dismount();options.say?.('You get off '+name);return}
    const to=pet??hero.steed(world,stroll.yaw+Math.PI)
    if(!to){const near=hero.nearest(world);options.say?.(near?'Walk up to a pet to ride it. '+near.pet.name+' is '+Math.round(near.far)+' m away':'Nobody is close enough to ride');return}
    const no=hero.mount(world,to)
    options.say?.(no??'You ride '+to.name);if(!no)taught=world.time+9
    showWalk()
  }
  /** Wake the relic that the traveller stands at. */
  const wake=()=>{const spot=world.relics.near(world);if(!spot)return false;options.say?.(world.relics.wake(world,spot));showWalk();return true}
  /** Kneel at the altar. The circles open, and a legend answers. */
  const pray=()=>{
    if(!stroll||!stroll.awake)return
    const no=world.prayer.begin(world)
    options.say?.(no??'You kneel before the altar');if(!no){restWalk();if(!stroll.back)stroll.toggle();showWalk()}
  }
  const hello=()=>{
    const up=world.hero.ride?.pet
    if(up){world.greet(up.id);options.say?.(up.name+' calls out');return}
    const found=world.hero.nearest(world)
    if(!found)return
    if(found.far>22){options.say?.('Nobody is close enough to hear you. '+found.pet.name+' is '+Math.round(found.far)+' m away');return}
    found.pet.notice(world.hero.eyes);greet(found.pet)
  }
  walker.onclick=()=>{if(stroll)stopWalk();else walk_();canvas.focus()}
  /** The viewer takes the camera: it stays right where the film left it. */
  const mine=()=>{
    escort=undefined
    leave(true)
    if(!director)return
    scene.takeOver();endTour()
    if(drag){drag.yaw=scene.yaw;drag.pitch=scene.pitch}
  }
  const film=()=>{
    endWalk()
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
    // Whoever was still in the air when the viewer left comes down by itself.
    if(!stroll&&(!world.hero.ground||world.hero.aboard!==undefined))world.hero.update(world,dt)
    if(stroll){
      const on=(code:string)=>Number(pressed.has(code)),{steer}=stroll;let push=0
      for(const way of held.values())push+=way
      steer.ahead=Math.sign(on('KeyW')+on('ArrowUp')-on('KeyS')-on('ArrowDown')+push);steer.side=on('KeyD')-on('KeyA')
      steer.run=!!(on('ShiftLeft')||on('ShiftRight'));steer.lift=!!on('Space');steer.sink=!!on('KeyQ')
      if(world.hero.guided&&world.hero.range){
        const [x,y,z]=world.hero.range.core,{hero}=world
        stroll.look(Math.atan2(hero.x-x,hero.z-z),Math.atan2(hero.y+1-y,Math.hypot(hero.x-x,hero.z-z)))
      }
      stroll.update(world,dt,canvas.width/canvas.height);scene.hollow=stroll.inside;showWalk()
      if(stroll.done)endWalk()
      return
    }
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
    const {pixels,shadow}=budget.profile
    const background=budget.mode==='adaptive'&&budget.profile.fps<=15
    const mobile=options.nativePixels&&budget.quality==='cinematic'
    scene.quality(mobile?1024:shadow,budget.quality==='eco',background,mobile?1/12:0)
    const density=window.devicePixelRatio||1
    let pixel=mobile?1:density>=1.5?2:1
    while(!mobile&&rect.width*rect.height*density*density/pixel**2>pixels)pixel++
    const width=Math.max(1,Math.round(rect.width*density/pixel)),height=Math.max(1,Math.round(rect.height*density/pixel))
    if(canvas.width!==width)canvas.width=width
    if(canvas.height!==height)canvas.height=height
    scene.led=!!watch
    scene.draw(world,width,height)
  }
  /** Where a pet is in the list. One that was absorbed is found in the body it joined. */
  const seat=(id:string)=>world.creatures.findIndex(c=>c.id===id||(c===world.morph?.pet&&!world.find(id)))
  /** Around the traveller, near things are loud and far ones soft, on the side where they are. */
  const ear=([x,,z]:readonly [number,number,number])=>{
    const {hero}=world,u=x-hero.x,w=z-hero.z,far=Math.hypot(u,w),turned=Math.atan2(u,w)-((stroll?.yaw??0)+Math.PI)
    return {x:.5-.5*Math.sin(turned)*Math.min(1,far/4),y:1.1+far/26}
  }
  const tick=(now:number)=>{
    if(stopped)return
    request=requestAnimationFrame(tick)
    if(document.hidden)return
    const working=labour.busy||labour.running
    const playing=!!(held.size||sides.size||steered.size)
    budget.update(focused?activity.target(now,working,playing):5,activity.building||labour.running)
    if(!budget.ready(now,focused))return
    // Nothing moves behind the loading screen.
    if(cover?.open){last=now;held.clear();sides.clear();steered.clear();pace=drift=0;return}
    const step=last?Math.min(.1,(now-last)/1000):0
    drive(step)
    const began=performance.now()
    const watched=world.creatures[scene.focus]?.id
    world.wayside.density=focused&&!still.matches?budget.density:.25
    world.advance(last?now-last:0)
    last=now
    // Pets join and part in a fusion, so their places in the list move. Keep looking at the same one.
    if(watched&&world.creatures[scene.focus]?.id!==watched&&seat(watched)<0)inspect(-1)
    else if(watched&&world.creatures[scene.focus]?.id!==watched){scene.focus=seat(watched);canvas.dataset.focus=world.creatures[scene.focus]?.id??'island'}
    shoot(step);tell();answer()
    const site=world.sanctuary
    if(site){
      site.finish(world.time)
      const h=site.progress(world.time,still.matches)
      if(site.fading&&h<=0){
        world.sanctuary=undefined
        canvas.dataset.shrine=''
        canvas.dataset.assembly='dormant'
        delete canvas.dataset.chime;delete canvas.dataset.seals;delete canvas.dataset.resonance
      }else{
        const phase=site.fading?(site.seals===3?'ascending':'fading'):h>=1?'lit':h>.45?'arch':'stones'
        if(canvas.dataset.assembly!==phase){
          canvas.dataset.assembly=phase
          if(phase==='lit')options.say?.('Three seals · Tap the bell when it glows')
        }
        const ready=String(site.ready(world.time,still.matches))
        if(canvas.dataset.chime!==ready)canvas.dataset.chime=ready
        site.shine(world.effects.vfx,world.time,still.matches)
      }
    }
    tower.update(world,!settled||idle||!!cover?.open||world.place.region.gen!==VALLEY||!!stroll||!!watch||!!director||scene.focus>=0)
    giants.update(world,!settled||idle||!!cover?.open||world.place.region.gen!==VALLEY||!!watch||!!director||scene.focus>=0||!!site||!!world.cataclysm||!!dooms.waiting||!!lost.waiting||!!heavens.waiting)
    dooms.update(world,!settled||idle||!!cover?.open||world.place.region.gen!==VALLEY||!!stroll||!!watch||!!director||scene.focus>=0||!!site||!!world.colossus||!!lost.waiting||!!heavens.waiting)
    lost.update(world,!settled||idle||!!cover?.open||world.place.region.gen!==VALLEY||!!stroll||!!watch||!!director||scene.focus>=0||!!site||!!dooms.waiting||!!heavens.waiting)
    heavens.update(world,!settled||idle||!!cover?.open||world.place.region.gen!==VALLEY||!!stroll||!!watch||!!director||scene.focus>=0||!!site||!!dooms.waiting||!!lost.waiting)
    if(now-kept>5000){kept=now;remember()}
    const sign=world.sign?world.sign.kind+' '+world.sign.act:''
    if(canvas.dataset.sign!==sign)canvas.dataset.sign=sign
    const ruin=world.ruin?world.ruin.kind+' '+world.ruin.act:''
    if(canvas.dataset.ruin!==ruin)canvas.dataset.ruin=ruin
    const doom=world.cataclysm?world.cataclysm.kind+' '+world.cataclysm.act:''
    if(canvas.dataset.disaster!==doom)canvas.dataset.disaster=doom
    const act=world.colossus?.act??''
    if(canvas.dataset.ancient!==act)canvas.dataset.ancient=act
    trio.update(world,!!world.colossus||!!world.cataclysm||!!world.ruin||!!world.sign||!tower.panel.hidden||!!stroll||!!watch||!!director||scene.focus>=0)
    paint()
    speaker.play(listener.hear(world,stroll?ear:at=>scene.locate(at),!!stroll),listener.air)
    if(world.gathering){
      world.gathering.keep=world.creatures[scene.focus]?.id
      stream()
    }
    const spent=performance.now()-began
    busy+=spent
    const fps=String(focused?budget.profile.fps:5),models=String(scene.modelCount)
    if(canvas.dataset.targetFps!==fps)canvas.dataset.targetFps=fps
    if(canvas.dataset.quality!==budget.quality)canvas.dataset.quality=budget.quality
    if(canvas.dataset.models!==models)canvas.dataset.models=models
    if(focused)budget.sample(now,spent)
    Object.assign(canvas.dataset,{mountain:!!world.hero.range,aboard:world.hero.aboard??'',vault:world.hero.range?.inside(world.hero.eyes)??false,guided:world.hero.guided,watch:watch?.id??'',walk:stroll?stroll.back?'behind':'eyes':'off',ride:world.hero.ride?.pet.id??'',hero:[world.hero.x,world.hero.y,world.hero.z].map(v=>v.toFixed(2)).join(),frames:String(++frames),milliseconds:(busy/frames).toFixed(2),triangles:String(scene.triangles),
      zoom:scene.zoom.toFixed(2),yaw:scene.yaw.toFixed(3),pitch:scene.pitch.toFixed(3),half:scene.half.toFixed(1),spot:scene.spot.map(v=>v.toFixed(1)).join(),beyond:scene.beyond.map(v=>v.toFixed(1)).join(),through:String(scene.through),map:world.place.region.id,film:touring?'on':director?'back':'off',sound:speaker.playing?'on':speaker.on?'waiting':'off',crowd:String(world.creatures.length),clash:world.clash?'yes':'no',rain:world.skies.now.rain.toFixed(2),gloom:world.skies.now.gloom.toFixed(2),bell:String(world.bell.strokes),tolled:String(speaker.tolled),lanterns:String(world.wilds.lanterns.length),season:world.seasons.season??'off',snow:world.seasons.snow.toFixed(2),spirits:world.wilds.style,work:world.vigil.celebrating?'passed':labour.running?'running':labour.busy?'busy':'rest'})
    options.painted?.(world.headline)
    if(world.skies.news){options.say?.(world.skies.news);world.skies.news=undefined}
    if(world.prayer.news){options.say?.(world.prayer.news);world.prayer.news=undefined}
    // Announce each transformation once.
    const event=world.clash?.end?.landed?world.clash.end:world.clash??world.morph??world.creatures.find(c=>c.passage)?.passage??world.creatures.find(c=>c.aura&&c.aura.t<3.4)?.aura
    if(event&&event!==announced)options.say?.(world.headline)
    announced=event??announced
  }

  /** A point of the page as a part of the picture. */
  const spot=(at:{clientX:number;clientY:number})=>{const r=canvas.getBoundingClientRect();return [(at.clientX-r.left)/r.width,(at.clientY-r.top)/r.height] as const}
  /** Come closer to the point under the pointer, or step back. */
  const zoom=(factor:number,at?:{clientX:number;clientY:number})=>{
    if(stroll){stroll.zoom(factor);showWalk();return}
    if(watch){watch.zoom=Math.max(.45,Math.min(2.6,watch.zoom*factor));return}
    if(touring){director!.half=scene.within(director!.half/factor);return}
    mine();scene.zoomBy(factor,...at?spot(at):[.5,.5]);keep()
  }
  /** Turn the camera; while it watches a pet it turns around that pet. */
  const orbit=(yaw:number,pitch:number)=>{if(stroll){stroll.look(yaw,pitch);return}const eye=watch??scene;eye.yaw=yaw;eye.pitch=Math.min(1.28,Math.max(watch?.2:.08,pitch))}
  /** Move the camera by this many pixels. */
  const pan=(x:number,y:number)=>{if(stroll){orbit(stroll.yaw+x*.006,stroll.pitch-y*.005);return}mine();const r=canvas.getBoundingClientRect();scene.panBy(x/r.width,y/r.height);keep()}
  let saving=0
  /** Remember the view of this map a moment after the last change. */
  const keep=()=>{
    clearTimeout(saving)
    if(!options.views)return
    saving=window.setTimeout(()=>{
      if(stopped||scene.focus>=0||cover?.open||director||watch||stroll)return
      const {yaw,pitch,spot,beyond}=scene
      options.views!.write({...options.views!.read(),[world.place.region.id]:{zoom:scene.zoom,yaw,pitch,spot,beyond}})
    },400)
  }
  /** Moves the camera for one frame. Both speeds rise and fall softly. */
  const drive=(dt:number)=>{
    let want=0
    for(const way of held.values())want+=way
    // On foot the same buttons walk.
    if(stroll)want=0
    pace+=(Math.sign(want)-pace)*(1-Math.exp(-dt*7))
    if(watch){if(Math.abs(pace)>.01)zoom(Math.exp(pace*dt))}
    else if(want)mine()
    if(!watch&&!stroll&&Math.abs(pace)>.01){scene.approach(pace*dt);keep()}
    const goal={turn:0,tilt:0,near:0}
    for(const [axis,way] of steered.values())goal[axis]+=way
    if(steered.size&&!watch&&!stroll&&(goal.turn||goal.tilt))mine()
    for(const axis of ['turn','tilt','near'] as const){speed[axis]+=(goal[axis]-speed[axis])*(1-Math.exp(-dt*7));if(!goal[axis]&&Math.abs(speed[axis])<.01)speed[axis]=0}
    if(speed.turn||speed.tilt){const eye=stroll??watch??scene;orbit(eye.yaw+speed.turn*dt*(stroll?1.9:.95),eye.pitch+speed.tilt*dt*.6);keep()}
    if(speed.near)zoom(Math.exp(speed.near*dt*1.1))
    // A and D carry the view to the left and to the right. Around one pet they go around it.
    const aside=stroll?0:Math.sign([...sides.values()].reduce((sum,way)=>sum+way,0))
    drift+=(aside-drift)*(1-Math.exp(-dt*7));if(!aside&&Math.abs(drift)<.01)drift=0
    if(drift&&!stroll){
      if(watch||scene.focus>=0){const eye=watch??scene;orbit(eye.yaw-drift*dt*.95,eye.pitch)}
      else{if(aside)mine();scene.panBy(drift*dt*.5,0)}
      keep()
    }
    // Whoever raised a ruin while looking at something close sees all of it, and afterwards what they looked at.
    const show=world.ruin??world.sign
    if(raised&&!lost.waiting&&!heavens.waiting){
      if(show&&!escort&&scene.zoom>=1.3&&!stroll&&!watch&&!director&&scene.focus<0){const home=viewNow();escort={home,to:{...home,zoom:1,spot:[0,0]}}}
      raised=false
    }
    // A hand on the camera has priority.
    if(escort){
      // To the mountains, and when they lie down again, back to where the viewer was.
      const back=(show?show.t>show.end-5:(world.colossus?.t??ACT.end)>ACT.sink+5),to=back?escort.home:escort.to,k=1-Math.exp(-dt*1.7),turn=Math.atan2(Math.sin(to.yaw-scene.yaw),Math.cos(to.yaw-scene.yaw))
      scene.yaw+=turn*k;scene.pitch+=(to.pitch-scene.pitch)*k;scene.zoom+=(to.zoom-scene.zoom)*k;scene.spot=[0,1].map(i=>scene.spot[i]+(to.spot[i]-scene.spot[i])*k) as [number,number]
      const past=to.beyond??[0,0];scene.beyond=[0,1].map(i=>scene.beyond[i]+(past[i]-scene.beyond[i])*k) as [number,number]
      if(back&&!world.colossus&&!show&&Math.abs(turn)+Math.abs(to.zoom-scene.zoom)+Math.hypot(to.spot[0]-scene.spot[0],to.spot[1]-scene.spot[1])*.05<.004){Object.assign(scene,{...to,spot:[...to.spot],beyond:[...past]});escort=undefined}
    }
    // While an Ancient stands there, the camera does not turn by itself.
    whirl+=((spinning&&!world.colossus?.active&&!escort&&!drag&&!pinch&&!director&&!stroll?SPIN:0)-whirl)*(1-Math.exp(-dt*2.5))
    if(whirl>1e-4&&!stroll)(watch??scene).yaw+=whirl*dt
  }
  for(const [button,way] of [[ahead,1],[back,-1]] as const){
    const id='button'+way
    button.addEventListener('pointerdown',event=>{if(event.button)return;button.setPointerCapture(event.pointerId);held.set(id,way)})
    for(const type of ['pointerup','pointercancel','lostpointercapture'] as const)button.addEventListener(type,()=>held.delete(id))
    // The keyboard and screen readers press a button without a pointer.
    button.onclick=event=>{if(!event.detail){if(stroll){world.hero.nudge(stroll.yaw,way);return}if(watch){zoom(way>0?1.25:.8);return}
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
      if(!watch&&!stroll)mine();const eye=stroll??watch??scene;orbit(eye.yaw+(axis==='turn'?way*steps.turn:0),eye.pitch+(axis==='tilt'?way*steps.tilt:0));keep()
    }
  }
  homer.onclick=()=>{if(stroll)stopWalk();else if(scene.focus>=0||!watch)inspect(-1);else look();canvas.focus()}
  spinner.onclick=()=>{
    if(stroll)return
    if(!watch)mine()
    spin(!spinning);options.spin?.write(spinning);keep()
    options.say?.(spinning?'The camera turns slowly · R to stop':'The camera stands still')
    canvas.focus()
  }
  /** By its place on the keyboard, so an input method for another language does not matter. */
  const walk=(event:KeyboardEvent)=>event.code==='KeyW'?1:event.code==='KeyS'?-1:0
  /** The keys that are down while the viewer walks. */
  const turning=new Set<HTMLElement>(),pressed=new Set<string>(),STEPS=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','Space','KeyQ','ShiftLeft','ShiftRight'])
  canvas.addEventListener('keyup',event=>{held.delete(event.code);sides.delete(event.code);pressed.delete(event.code);if(event.code==='ArrowLeft'||event.code==='ArrowRight'){const button=event.code==='ArrowLeft'?swingLeft:swingRight;if(turning.delete(button))steered.delete(button)}})
  canvas.addEventListener('blur',()=>{held.delete('KeyW');held.delete('KeyS');sides.clear();pressed.clear()
    // A press on a camera button takes the focus away as well. Only what a key holds down ends here.
    for(const button of [swingLeft,swingRight])if(turning.delete(button))steered.delete(button)})
  canvas.addEventListener('wheel',event=>{
    event.preventDefault()
    const lines=event.deltaMode===1?16:event.deltaMode===2?300:1,x=event.deltaX*lines,y=event.deltaY*lines
    // A pinch arrives as a wheel event with Ctrl. The notches of a mouse wheel zoom as well: they come in steps of 120.
    const turns=(event as WheelEvent&{wheelDeltaY?:number}).wheelDeltaY??0,notch=!x&&!!turns&&turns%120===0&&Math.abs(Math.abs(turns)-3*Math.abs(event.deltaY))>1
    if(event.ctrlKey||event.metaKey||notch){
      const amount=Math.max(-90,Math.min(90,y))
      if(amount)zoom(Math.exp(-amount*(event.ctrlKey&&!notch?.012:.0038)),event)
    }else if(event.altKey){
      if(watch||stroll){zoom(Math.exp(Math.max(-90,Math.min(90,y))*.005));return}
      mine();scene.approach(Math.max(-90,Math.min(90,y))*.005);keep()
    }else if(x||y)pan(x,y)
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
  const tapShrine=(event:MouseEvent)=>{
    if(world.place.region.gen!==VALLEY)return false
    const rect=canvas.getBoundingClientRect()
    const hit=(point:typeof lake)=>{
      const q=scene.locate(point)
      return Math.hypot(event.clientX-rect.left-q.x*rect.width,event.clientY-rect.top-q.y*rect.height)<Math.max(10,q.unit*rect.width*2.35)
    }
    if(world.tower&&hit(keystone)){seal.click();return true}
    if(world.tower&&!world.tower.end)return false
    const site=world.sanctuary
    if(site?.fading)return false
    if(site){
      if(!hit(crown))return false
      if(site.seals===3){
        options.say?.('All three seals are open')
        return true
      }
      const team=trio.team(),voice=team[site.seals]
      const pet=voice&&(world.find(voice.id)??voice)
      if(site.strike(world.time,still.matches,pet?.center)){
        if(site.seals===1){
          site.chorus.bind(team)
          trio.panel.open=false
          canvas.dataset.resonance=site.chorus.song.key
        }
        world.bell.ring()
        canvas.dataset.seals=String(site.seals)
        if(site.seals>=3){
          preview=undefined
          const now=new Date()
          if(passage(now)){
            quietUntil=now.setMinutes(50,0,0)
            try{localStorage.setItem(quietKey,String(quietUntil))}catch{/* Keep this window quiet in memory. */}
          }
          if(!still.matches)world.wilds.marvel(world,crown,true)
        }
        options.say?.(site.seals>=3?'3/3 · '+site.chorus.song.name+' · The valley awakens':site.seals+'/3 · '+(pet?.name??'A spirit')+' lights a seal')
      }else options.say?.(site.seals+'/3 · Wait for the bell to glow')
      return true
    }
    if(!hit(lake))return false
    const now=new Date()
    previewTemple(passage(now)??(now.getHours()>=6&&now.getHours()<18?DAWN:MOON))
    return true
  }
  /** A tap on a fire, a pond, a shrine: it lights up, and the closest pet that is free goes there. */
  const beckon=(event:MouseEvent)=>{
    const rect=canvas.getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top
    const far=(h:World['haunts']['list'][number])=>{const p=scene.locate([h.x,h.y+.4,h.z]);return Math.hypot(p.x*rect.width-x,p.y*rect.height-y)-Math.max(18,p.unit*rect.width*(h.r+.6))}
    const relic=world.relics.spots.map(s=>{const p=scene.locate([s.x,s.y+.6,s.z]);return {s,d:Math.hypot(p.x*rect.width-x,p.y*rect.height-y)-Math.max(9,p.unit*rect.width*.8)}}).filter(r=>r.d<0).sort((a,b)=>a.d-b.d)[0]
    if(relic){options.say?.(world.relics.wake(world,relic.s));return}
    const {temple}=world.place
    if(temple){
      const [bx,by,bz]=temple.bell,p=scene.locate([bx,by-.6*temple.size,bz])
      if(Math.hypot(p.x*rect.width-x,p.y*rect.height-y)<Math.max(16,p.unit*rect.width*1.3)){world.bell.ring();options.say?.('The temple bell rings');return}
    }
    for(const at of world.place.lanterns){
      const p=scene.locate(at)
      if(Math.hypot(p.x*rect.width-x,p.y*rect.height-y)<Math.max(7,p.unit*rect.width*.48)){
        world.wayside.water.light(at,world.time)
        options.say?.('Lantern lit')
        return
      }
    }
    // A tap on a spirit tells what it is doing.
    const small=[...world.wilds.troops.filter(t=>t.shown>.5).flatMap(t=>t.spirits),...world.haunts.boats.map(b=>({...b,y:world.place.surface(b.x,b.z)}) as unknown as Spirit)].map(s=>{const p=scene.locate([s.x,s.y+.45,s.z]);return {s,d:Math.hypot(p.x*rect.width-x,p.y*rect.height-y)}}).sort((a,b)=>a.d-b.d)[0]
    if(small&&small.d<13){options.say?.(world.wilds.say(world,small.s));return}
    const water=scene.waterAt(world,x/rect.width,y/rect.height)
    if(water){world.wayside.water.splash(water,world.time);return}
    const place=world.haunts.list.map(h=>({h,d:far(h)})).filter(e=>e.d<0).sort((a,b)=>a.d-b.d)[0]?.h
    if(!place)return
    const pet=world.haunts.call(world,place)
    options.say?.(pet?pet.name+' heads for '+DOING[place.kind][1]+'.':'Nobody is free to go to '+DOING[place.kind][1]+' now.')
  }
  const inspect=(index:number)=>{
    endWalk()
    if(watch){watch=undefined;showWatch();if(index<0){outside=undefined;scene.takeOver()}else{if(outside)Object.assign(scene,{beyond:[0,0]},outside);scene.film=outside=undefined}}
    if(director)scene.takeOver()
    endTour()
    scene.inspect(index)
    const poseYaw=world.creatures[index]?.species.inspectYaw
    if(poseYaw!==undefined){scene.pitch=.078;scene.yaw=poseYaw}
    canvas.dataset.focus=world.creatures[index]?.id??'island'
    options.say?.(index<0?'Spark 3D · '+world.place.region.name+' · Swipe to move, pinch to zoom':world.creatures[index].name+' · Drag to rotate · Esc to return')
  }
  canvas.addEventListener('dblclick',event=>{
    if(stroll)return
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
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,pitch:(stroll??watch??scene).pitch,yaw:(stroll??watch??scene).yaw,moved:false,slide:event.button===1||event.shiftKey}
  })
  canvas.addEventListener('pointermove',event=>{
    if(touches.has(event.pointerId))touches.set(event.pointerId,event)
    if(pinch&&touches.size===2){
      const now=spread(),at=between()
      pan(middle.clientX-at.clientX,at.clientY-middle.clientY);zoom(now/pinch,at)
      pinch=now;middle=at;return
    }
    if(drag?.id===event.pointerId){
      const dx=event.clientX-drag.x,dy=event.clientY-drag.y
      if(Math.hypot(dx,dy)>4)drag.moved=true
      if(drag.moved){
        if(drag.slide&&!stroll){pan(event.clientX-drag.x,event.clientY-drag.y);drag.x=event.clientX;drag.y=event.clientY;canvas.style.cursor='move';return}
        if(!watch&&!stroll)mine()
        // On foot the hand turns the head, so what it holds moves along.
        if(stroll){
          // Positive yaw turns left and positive pitch looks down.
          const direction=event.pointerType==='touch'?-1:1
          orbit(drag.yaw+direction*dx*.0062,drag.pitch-direction*dy*.005)
        }
        else orbit(drag.yaw-(event.clientX-drag.x)*.011,drag.pitch+dy*.006)
        canvas.style.cursor='grabbing';keep();return
      }
    }
    canvas.style.cursor=near(event)||atHero(event)?'pointer':'grab'
  })
  /** A click on the traveller, who waits on the map until the viewer comes. */
  const atHero=(event:MouseEvent)=>{
    if(stroll||watch||director||scene.focus>=0)return false
    const rect=canvas.getBoundingClientRect(),[x,y,z]=world.hero.eyes,p=scene.locate([x,y-.6,z])
    return Math.hypot(p.x*rect.width-event.clientX+rect.left,p.y*rect.height-event.clientY+rect.top)<Math.max(9,p.unit*rect.width*.75)
  }
  const release=(event:PointerEvent)=>{
    touches.delete(event.pointerId)
    if(touches.size<2)pinch=0
    if(drag?.id!==event.pointerId)return
    const still=!drag.moved&&event.type==='pointerup',tapped=still?near(event):undefined
    drag=undefined;canvas.style.cursor='grab'
    // While one pet is watched, a tap on another one goes over to it.
    if(still&&!watch&&!director&&scene.focus<0&&!stroll&&tapShrine(event))return
    if(still&&atHero(event))walk_()
    else if(tapped&&watch&&tapped.id!==watch.id)follow(tapped.id)
    else if(tapped&&stroll&&!world.hero.ride&&world.hero.reaches(tapped))ride(tapped)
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
    if(stroll){
      const {code}=event
      if(STEPS.has(code))pressed.add(code)
      else if(code==='ArrowLeft'||code==='ArrowRight'){const button=code==='ArrowLeft'?swingLeft:swingRight;turning.add(button);steered.set(button,['turn',code==='ArrowLeft'?1:-1])}
      else if(code==='KeyF'){if(!event.repeat){stroll.toggle();showWalk()}}
      else if(code==='KeyE'||event.key==='Enter'){if(!event.repeat)hello()}
      else if(code==='KeyR'){if(!event.repeat)ride()}
      else if(code==='KeyB'&&world.place.region.gen===VALLEY){if(!event.repeat)approach()}
      else if(code==='KeyJ'&&world.colossus){if(!event.repeat)raiseRuin('tree')}
      else if(code==='KeyH'&&world.colossus){if(!event.repeat)callSign(event.shiftKey?'bloodmoon':'totality')}
      else if(/^Digit[1-4]$/.test(code)&&world.hero.ride){
        if(!event.repeat){
          const result=world.mounted.cast(world,Number(code.slice(-1))-1,stroll.yaw,stroll.pitch)
          options.say?.(result)
        }
      }
      else if(code==='KeyG'){if(!event.repeat&&!commune()&&!wake())pray()}
      else if(code==='KeyL'){if(!event.repeat)seeker.click()}
      // Esc gets off first, and leaves the walk after that.
      else if(event.key==='Escape'&&world.hero.ride){if(!event.repeat)ride()}
      else if(code==='KeyP'||event.key==='Escape'||event.key==='0'||event.key==='Home'){if(!event.repeat)stopWalk()}
      else if(code==='KeyV'){if(!event.repeat)watcher.click()}
      else if(code==='KeyC'){if(!event.repeat)filmer.click()}
      else if(code==='KeyT'){if(!event.repeat)fold.click()}
      else if(code==='KeyK'){if(!event.repeat)lens.click()}
      else if(code==='KeyM'){if(!event.repeat)speakerKnob.click()}
      else if(event.key==='+'||event.key==='=')zoom(1.25)
      else if(event.key==='-'||event.key==='_')zoom(.8)
      else return
      event.preventDefault()
      return
    }
    if(event.code==='KeyP'){if(!event.repeat)walker.click();event.preventDefault();return}
    if(walk(event))held.set(event.code,walk(event))
    else if(event.code==='KeyA'||event.code==='KeyD')sides.set(event.code,event.code==='KeyA'?-1:1)
    else if(event.code==='KeyR'){if(!event.repeat)spinner.click()}
    else if(event.code==='KeyC'){if(!event.repeat)filmer.click()}
    else if(event.code==='KeyV'){if(!event.repeat)watcher.click()}
    else if(event.code==='KeyT'){if(!event.repeat)fold.click()}
    else if(event.code==='KeyK'){if(!event.repeat)lens.click()}
    else if(event.code==='KeyL'){if(!event.repeat)seeker.click()}
    else if(event.code==='KeyF'){if(!event.repeat)rover.click()}
    else if(watch&&(event.code==='KeyN'||event.code==='KeyB'||event.code==='BracketRight'||event.code==='BracketLeft'))turnTo(event.code==='KeyN'||event.code==='BracketRight'?1:-1)
    else if(event.code==='KeyM'){if(!event.repeat)speakerKnob.click()}
    else if(event.code==='KeyI'){if(!event.repeat)teller.click()}
    else if(event.key.toLowerCase()==='g')form.click()
    else if(event.code==='KeyX'&&!duel.hidden)duel.click()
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
  picker.setAttribute('aria-label','Island or generation')
  const generations=new Map<number,number[]>()
  picker.onchange=()=>{
    const gen=Number(picker.value)
    page=generations.get(gen)![0]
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
    const turn=++entering
    pending=undefined
    if(!opens(page))page=[HOME,...LINEUPS.keys()].find(opens)??HOME
    const shared=page>=HOME
    if(!shared)openers=[]
    else if(!openers.length)openers=shuffled(cast(),Math.random).sort((a,b)=>Number(homely.has(catalogId(b.id)))-Number(homely.has(catalogId(a.id)))).slice(0,3)
    const members=shared?openers.map(o=>cast().find(m=>m.id===o.id)).filter(m=>m!==undefined):cast(),first=members.map(m=>m.forms[0]),missing=first.find(f=>!drawable(f)),{name}=regionOf(lineup(page).gen)
    // Free the old party before allocating GPU storage for the next one.
    const kept=new Set(members.flatMap(m=>m.forms))
    for(const name of loaded)if(!kept.has(name))forget(name)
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
    const enter=()=>{
      if(stopped||turn!==entering)return
      speaker.prepare()
      year=world.seasons.clock
      if(page!==HOME)preview=undefined
      canvas.dataset.shrine=''
      canvas.dataset.assembly='dormant'
      delete canvas.dataset.chime;delete canvas.dataset.seals;delete canvas.dataset.resonance
      world.tower?.finish(world,'released')
      world=populate(members,world.size)
      if(shared)world.open(cast())
      openers=[]
      announced=undefined;last=0;budget.reset()
      duel.hidden=!shared
      // Without imported models a map may hold only pets with a single form.
      form.hidden=!world.creatures.some(c=>c.forms.length>1||AWAKENINGS[c.forms[0]])
      world.advance(0)
      refreshControls()
      const filming=touring,watching=!!watch,walking=!!stroll
      // The scene still holds the map before this one, so name the new region.
      inspect(-1);scene.inspect(-1,world.place.region)
      const view=options.views?.read()[world.place.region.id]
      if(view&&[view.zoom,view.yaw,view.pitch,...view.spot].every(Number.isFinite)){
        const {zoom,yaw,pitch,spot}=view
        Object.assign(scene,{zoom,yaw,pitch,spot:[...spot],beyond:view.beyond?.every(Number.isFinite)?[...view.beyond]:[0,0]})
      }
      settled=true
      paint()
      if(filming)roll()
      if(watching&&!visiting)follow(world.creatures[0]?.id)
      if(walking&&!visiting)walk_(true)
      if(visiting){const at=seat(visiting);visiting=undefined;if(at>=0)inspect(at)}
      cover?.hide()
      checkPassage()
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
    for(const [offset,{gen,label}] of sharedMaps.entries()){
      const index=HOME+offset
      if(!opens(index))continue
      generations.set(gen,[index])
      picker.add(new Option(label,String(gen)))
    }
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
  // Never change the map, the camera or the traveller to show an apparition.
  let preview:{aspect:Aspect;until:number;intro?:boolean}|undefined,welcomed=false
  const quietKey='spark-stone-bell-quiet'
  let quietUntil=0
  try{quietUntil=Number(localStorage.getItem(quietKey))||0}catch{/* Storage may be restricted. */}
  const raise=(aspect:Aspect)=>{
    // Its stones would rise in the middle of a fight. A visit that is due comes as soon as the Ancient sleeps.
    if(world.colossus||world.cataclysm||world.ruin||world.sign){if(preview)options.say?.(world.colossus?'The shrine waits until the Ancient sleeps':world.sign?'The shrine waits until the sky is quiet again':world.ruin?'The shrine waits until the ruin has gone':'The shrine waits until the Valley has healed');preview=undefined;return}
    world.sanctuary=new Sanctuary(aspect,world.time)
    delete canvas.dataset.resonance
    canvas.dataset.seals='0'
    canvas.dataset.shrine=world.sanctuary.name
    canvas.dataset.assembly='stones'
    options.say?.(world.sanctuary.name+' · Stones rise over the lake')
  }
  const checkPassage=()=>{
    if(!settled||idle||cover?.open||world.place.region.gen!==VALLEY)return
    if(world.sanctuary?.seals===3)return
    const now=new Date(),remaining=quietUntil-now.getTime()
    const scheduled=remaining>0&&remaining<=1200000?undefined:passage(now)
    if(!welcomed){
      welcomed=true
      try{
        const key='spark-stone-bell-revealed'
        if(!localStorage.getItem(key)&&!scheduled&&!preview){
          preview={aspect:now.getHours()>=6&&now.getHours()<18?DAWN:MOON,until:Date.now()+180000,intro:true}
        }
        localStorage.setItem(key,'1')
      }catch{/* The local clock still works in a storage-restricted webview. */}
    }
    if(preview&&(Date.now()>=preview.until||preview.intro&&scheduled))preview=undefined
    const aspect=preview?.aspect??scheduled,site=world.sanctuary
    if(!aspect){site?.dismiss(world.time);return}
    if(site?.aspect!==aspect||site.fading)raise(aspect)
  }
  const wakeAncient=()=>{
    if(page!==HOME||!settled||idle||cover?.open||world.place.region.gen!==VALLEY){options.say?.('The Ancients sleep below Lantern Valley');return}
    if(world.colossus)return
    if(stroll){
      if(giants.call())options.say?.('The mountain stirs · H eclipse · Shift H blood moon')
      else options.say?.('The Ancient waits until the Valley is quiet')
      return
    }
    // It is seen from the still camera, with the whole Valley in the picture.
    if(watch||director||scene.focus>=0){options.say?.('Return to the view of the Valley first');return}
    const home=viewNow()
    // Whoever can see the mountains already, keeps the view as it is.
    const faces=Math.cos(home.yaw-OPENING)>.9,wide=home.zoom<1.3
    if(giants.call())escort={home,to:{zoom:wide?home.zoom:1,yaw:faces?home.yaw:OPENING,pitch:Math.min(.75,Math.max(.36,home.pitch)),spot:wide?home.spot:[0,0]}}
    else options.say?.('The Ancient waits until the altar is quiet')
  }
  const callDisaster=(name:string)=>{
    if(!DISASTERS.includes(name as Disaster))return
    const kind=name as Disaster,{legend}=DISASTER_NAMES[kind]
    if(page!==HOME||!settled||idle||cover?.open||world.place.region.gen!==VALLEY){options.say?.('The disasters of the legends happen in Lantern Valley');return}
    if(stroll||watch||director||scene.focus>=0){options.say?.('Return to the view of the Valley first');return}
    const answer=dooms.call(kind)
    if(answer==='coming')options.say?.(world.find(DISASTER_NAMES[kind].id)?legend+' begins as soon as the Valley is quiet':'The altar calls '+legend+' first')
    else if(answer==='absent')options.say?.(legend+' is not in your collection, or switched off under Pets')
    else if(answer==='busy')options.say?.('Something great is going on already')
    else if(answer==='still')options.say?.('Disasters are all movement, so they rest while reduced motion is on')
  }
  const raiseRuin=(name:string)=>{
    if(!RUINS.includes(name as RuinKind))return
    const kind=name as RuinKind,{name:title}=RUIN_NAMES[kind]
    if(page!==HOME||!settled||idle||cover?.open||world.place.region.gen!==VALLEY){options.say?.('The ruins of the lost age appear over Lantern Valley');return}
    if(stroll&&!(world.colossus&&kind==='tree')||watch||director||scene.focus>=0){options.say?.('Return to the view of the Valley first');return}
    const answer=lost.call(kind)
    raised=answer==='begins'||answer==='coming'
    if(answer==='coming')options.say?.(title+' appears as soon as the Valley is quiet')
    else if(answer==='busy')options.say?.('Something great is going on already')
    else if(answer==='still')options.say?.('The ruins are all movement, so they rest while reduced motion is on')
  }
  const callSign=(name:string)=>{
    if(!SIGNS.includes(name as SignKind))return
    const kind=name as SignKind,{name:title}=SIGN_NAMES[kind]
    if(page!==HOME||!settled||idle||cover?.open||world.place.region.gen!==VALLEY){options.say?.('The signs come over Lantern Valley');return}
    if(stroll&&!world.colossus||watch||director||scene.focus>=0){options.say?.('Return to the view of the Valley first');return}
    const answer=heavens.call(kind)
    if(answer==='begins'&&world.colossus)options.say?.(title+' · '+(kind==='bloodmoon'?'Five strikes to seal':kind==='totality'?'Two strikes to seal':'The soul tide lights the halo'))
    raised=answer==='begins'||answer==='coming'
    if(answer==='coming')options.say?.(title+' comes as soon as the Valley is quiet')
    else if(answer==='busy')options.say?.('Something great is going on already')
    else if(answer==='still')options.say?.('The signs are all movement, so they rest while reduced motion is on')
  }
  const previewTemple=(gen:number)=>{
    if(gen!==DAWN&&gen!==MOON)return
    if(page!==HOME||!settled||idle||cover?.open||world.place.region.gen!==VALLEY){
      options.say?.('The stone shrine appears in Lantern Valley')
      return
    }
    preview={aspect:gen,until:Date.now()+180000}
    raise(gen)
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
  /** Who the viewer asked to see, while their map is being prepared. */
  let visiting:string|undefined
  const visit=(id:string)=>{
    if(idle||!settled||cover?.open)return false
    const here=world.creatures.findIndex(c=>c.id===id&&!c.passage?.out)
    if(here>=0){inspect(here);return true}
    const index=LINEUPS.findIndex(l=>l.members.some(m=>m.id===id))
    if(index<0||!cast(index).some(m=>m.id===id))return false
    // The loading screen hides the change, so leave the walk and the film without a flight.
    inspect(-1)
    visiting=id;page=index;openers=[];pending=undefined
    advanceParty()
    return true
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
    const ticket=pending
    const expected=()=>pending===ticket&&ticket?.name===slot
    if(!expected())return
    const spare=!!pending?.spare
    const revision=(revisions.get(slot)??0)+1
    revisions.set(slot,revision)
    const key='glb'+slots.indexOf(slot)
    const bodies:WorldModel[]=[]
    try{
      if(!data||!options.loader)throw Error('Missing model loader')
      const loader=await options.loader()
      const bytes=typeof data==='string'?await loader.bytesOf(data):new Uint8Array(data)
      // Two of a kind need a model each: one model holds one pose.
      const copies=Math.max(1,lineup(page).members.filter(m=>m.forms[0]===slot).length)
      for(let i=0;i<copies;i++)bodies.push(await loader.load(gl,slot,bytes,lighting))
      if(stopped||revisions.get(slot)!==revision||!expected()){for(const b of bodies)b.dispose();return}
      bodies.forEach((body,i)=>scene.replace(slot+(i?'#'+i:''),body))
      loaded.add(slot)
      canvas.dataset[key]=String(bodies[0].clips)
      if(!spare)options.say?.(slot+' · GLB · '+(bodies[0].clips?bodies[0].clips+' clips':'Live motion'))
    }catch(e){
      for(const body of bodies)body.dispose()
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
  const events=new AbortController()
  const passageTimer=setInterval(checkPassage,10000)
  document.addEventListener('visibilitychange',checkPassage,{signal:events.signal})
  const interact=()=>{activity.playingUntil=performance.now()+3000}
  for(const name of ['pointerdown','wheel','keydown'])canvas.closest('main')?.addEventListener(name,interact,{capture:true,passive:true,signal:events.signal})
  canvas.addEventListener('pointermove',e=>{if(e.buttons)interact()},{signal:events.signal})
  const dispose=()=>{
    remember()
    if(stopped)return
    events.abort();clearInterval(passageTimer);clearTimeout(saving)
    tower.panel.remove();trio.panel.remove();speaker.dispose();card.remove();scene.disposeModels();sessions.dispose();fold.remove();delete document.body.dataset.sparkTools;delete document.body.dataset.sparkCamera;form.remove();group.remove();duel.remove();side.remove();plate.remove();compass.remove();delete document.body.dataset.sparkWalk;picker.remove();cover?.remove();stopped=true;cancelAnimationFrame(request)
    if(!gl.isContextLost())gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
  canvas.addEventListener('webglcontextlost',()=>{if(!stopped){dispose();options.lost?.()}})
  // Draw once now: a driver that fails does so here, while the caller can still fall back.
  world.advance(0);paint()
  if(gl.isContextLost()||gl.getError())throw Error('The GPU could not draw Spark 3D')
  if(options.focused===undefined)for(const name of ['focus','blur'])window.addEventListener(name,visibility,{signal:events.signal})
  document.addEventListener('visibilitychange',visibility,{signal:events.signal})
  canvas.after(fold,picker,group,form,duel,side,plate,compass,sessions.panel,trio.panel,tower.panel)
  request=requestAnimationFrame(tick)
  const work=(next:Work)=>{
    if(!next||typeof next!=='object')return
    const was=labour
    labour={busy:next.busy===true,running:next.running===true,failing:next.failing===true,passed:Number(next.passed)||0,fresh:next.fresh===true,finished:Number(next.finished)||0,rung:next.rung===true,asked:Number(next.asked)||0,sent:next.sent===true}
    labour.sessions=sessionRows(next.sessions)
    sessions.show(labour.sessions);world.guides.tell(world,labour.sessions)
    world.skies.overcast=labour.failing
    const call=world.bell.tell(labour)
    if(call)world.magic.tell(world,call)
    if(call)options.say?.(call==='done'?'A task is done · the circles open above the altar':'Your prompt is on its way · the temple bell answers')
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
  return {focus,visit,present:()=>world.creatures.filter(c=>!c.passage?.out).map(c=>({id:c.id,form:c.species.name as Slot})),previewTemple,glitter(on){scene.glitter=on;canvas.dataset.glitter=String(on)},graphics(value){budget=new FrameBudget(graphics(value))},festivals(on){festive=on;world.feasts.on=on},ancients(on){giants.allow(on)},wakeAncient,disasters(on){dooms.allow(on)},callDisaster,ruins(on){lost.allow(on)},raiseRuin,signs(on){heavens.allow(on)},callSign,wills(on){willing=world.bonds.on=on},forgetBonds(){memory.forget();memory.dirty=false},celebrate(what){if(world.feasts.show(what)&&!world.place.region.cycle)options.say?.('Nights fall in the Valley and the Arena. Go there to see it')},model,roster,cries,work,hide,settle,sound(on,levels){speaker.loud(levels);if(on!==speaker.on){speaker.switch(on);showSound()}},seeThrough(on){scene.through=on},roam,spirits(crowd,scale){folk=[crowd,scale];world.wilds.populate(...folk)},look(when,look){season=when;style=look;world.seasons.choose(when);world.wilds.dress(look)},aura(power){if(Number.isFinite(power))world.auras.power=halo=Math.max(0,Math.min(1.5,power))},setSize(percent){world.size=Math.max(.5,Math.min(1.8,percent/100))},dispose}
}
