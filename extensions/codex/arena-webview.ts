import {petPoint} from './arena-pet-size'
import {EffectRecorder,PanoramaWarp} from './panorama-warp'
import {WorldTouch,worldPointer} from './world-touch'
import {panoramaFocus,sceneMagnify,type PanoramaFocus} from './arena-panorama'
import {type FreeId} from './free-life'
import {FREE_COLORS,drawClash,drawFreeCast,drawGuard,drawSized,freePhase,ownRenderer,type FreeCastView} from './free-effects'
import {lerp as freeLerp,skillArt} from './free-skills'
import {desktopIds} from './desktop-protocol'
import {RandomWorld} from './random-world'
import {lightCastFrame} from './cast-sprites'
import {PORTAL_FORMS,encounterContact,type PortalForm} from './portal-paradox-life'
import {drawPortalParadox,type EncounterAnchor} from './portal-paradox-effects'
import {drawStellarMagma} from './stellar-magma-effects'
import {RIDER_FORMS,type RiderForm} from './rider-life'
import {riderPose} from './rider-rig'
import {drawRiderEffects} from './rider-effects'
import {AVIAN_FORMS,type AvianForm} from './avian-life'
import {AvianTexture,avianPose} from './avian-rig'
import {drawAvianEffects,hoohRainbow,type AvianAnchors} from './avian-effects'
import {GALAR_FORMS,type GalarForm} from './galar-life'
import {GalarTexture,galarPose} from './galar-rig'
import {drawGalarEffects,type GalarAnchors} from './galar-effects'
import {KALOS_FORMS,type KalosForm} from './kalos-life'
import {KalosTexture,kalosPose} from './kalos-rig'
import {drawKalosEffects,type KalosAnchors} from './kalos-effects'
import {UNOVA_FORMS,type UnovaForm} from './unova-life'
import {UnovaTexture,unovaPose} from './unova-rig'
import {drawUnovaEffects,type UnovaAnchors} from './unova-effects'
import {drawUltraBattle} from './ultra-effects'
import {NecrozmaTexture,necrozmaPose} from './necrozma-rig'
import {drawNecrozmaEffects} from './necrozma-effects'
import type {NecrozmaForm} from './necrozma-life'
import {CelestialTexture,celestialPose} from './sun-moon-rig'
import {drawCelestialEffects,celestialCollision,celestialBackdrops} from './sun-moon-effects'
import {giratinaClashes} from './giratina-clash'
import {spritePoint,RAY_SCALE,DEOXYS_SCALE,ULTRA_SCALE,ETERNATUS_SCALE} from './arena-scale'
import {frenzyContact} from './aerial-finale'
import {GiratinaTexture,giratinaPose,giratinaHeight,giratinaShieldActive,giratinaShieldCrown} from './giratina'
import {drawGiratinaEffects,drawGiratinaShield,giratinaHits} from './giratina-effects'
import { CreationTexture,creationPose } from './creation-rig'
import { drawCreationPortals,drawCreationBattle,drawCreationShields,creationCollision,type CreationAnchors } from './creation-effects'
import { roamingOrigin, ORIGIN_PETS, drawOriginChange, drawOriginHit, drawShadowPortal, loadOriginAtlases, originStatus, originVisual, paintOriginPet, type OriginAtlases } from './origin-trio'
import { ArceusTexture,arceusPose } from './arceus-rig'
import { arceusContact,drawArceusEffects,drawArceusHalo,arceusAssaultPower } from './arceus-effects'
import { contactStrength,groundFireHit } from './arena-hit'
import { arenaHudState, arenaUsageRows } from './arena-hud'
import { drawGroundDuel, drawMeteorRain } from './ground-duel-effects'
import { drawAirDuel } from './air-duel-effects'
import { DeoxysRenderer } from './deoxys-renderer'
import { DEOXYS_FORMS } from './deoxys-rig'
import { KyogreAnimator, KyogreTexture, KYOGRE_DURATION, kyogreMouth } from './primal-kyogre'
import { drawKyogreEffects,kyogreThunderActive } from './kyogre-effects'
import { ArenaLife, FREE_GROUP_IDS, type ArenaMode } from './arena-life'
import { drawArenaScene } from './arena-scene'
import { MegaAnimator, MegaTexture, megaMouth,megaPose, MEGA_DURATION, type MegaAction } from './mega-rayquaza'
import { GroudonAnimator, GroudonTexture, groudonMouth, GROUDON_DURATION, type GroudonAction } from './primal-groudon'

declare function acquireVsCodeApi():{postMessage(message:unknown):void}
const api=typeof acquireVsCodeApi==='function'?acquireVsCodeApi():undefined
let usage = arenaHudState(undefined), lastUsageKey = ''
function renderUsage(now = Date.now()): void {
  const key = JSON.stringify([usage, Math.floor(now / 60_000)])
  if (key === lastUsageKey) return
  lastUsageKey = key
  const details:string[]=[]
  for (const row of arenaUsageRows(usage, now)) {
    const selector = `.quota-provider[data-provider=${row.provider}] .quota[data-key=${row.key}]`
    const element = document.querySelector<HTMLElement>(selector)!, meter = element.querySelector<HTMLElement>('.meter')!
    const provider = row.provider === 'codex' ? 'Codex ' : row.provider === 'claude' ? 'Claude Code ' : ''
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
  document.querySelector<HTMLElement>('#arena-details')!.textContent=details.join('\n')
}

window.addEventListener('message', (event: MessageEvent<unknown>) => {
  const message = event.data as { type?: unknown; usage?: unknown } | undefined
  if (message?.type !== 'arena-usage') return
  usage = arenaHudState(message.usage)
  renderUsage()
})
renderUsage(); api?.postMessage({type:'arena-ready'})
const canvas = document.querySelector<HTMLCanvasElement>('#arena')!, ctx = canvas.getContext('2d')!
const interaction=document.querySelector<HTMLElement>('#arena-interaction')!
const touch=new WorldTouch(text=>{interaction.textContent=text})
const castIds=new WeakMap<HTMLCanvasElement,FreeId>()
const litFrames=new WeakSet<HTMLCanvasElement>()
function drawPetSprite(...args:Parameters<WorldTouch['paint']>){
  const sprite=args[1]
  if(sprite instanceof HTMLCanvasElement&&!litFrames.has(sprite)){
    const id=castIds.get(sprite)
    const cast=id&&life.mode==='play'?life.free.castOf(id):undefined
    if(cast){
      const p=life.free.progress(cast)
      const light=Math.min(p/cast.skill.launch,(1-p)/(1-cast.skill.launch))
      lightCastFrame(sprite.getContext('2d')!,cast.skill.name,light)
      litFrames.add(sprite)
    }
  }
  touch.paint(...args)
}
let desktopPending=false
/** Last drawn mouth of each free visitor, for skills aimed before its group is drawn this frame. */
const freeMouthCache=new Map<string,{x:number;y:number}>()
/** Where each free collision happened, frozen once the skills meet so the blast stays put while pets recoil. */
const freeClashSpots=new Map<number,{x:number;y:number}>()
/** The same collision points for skills drawn over the enlarged panorama pets. */
const panoramaClashSpots=new Map<number,{x:number;y:number}>()
/** The sprite each free pet was painted with this frame, so panorama skills follow the enlarged body. */
const freeSprites=new Map<FreeId,CanvasImageSource>()
function flashFree(sprite:CanvasImageSource,id:FreeId,hit:number):void{
  if(sprite instanceof HTMLCanvasElement){castIds.set(sprite,id);litFrames.delete(sprite)}
  freeSprites.set(id,sprite);touch.flash(sprite,hit)
}
type FreeAnchor={mouth:{x:number;y:number};body:{x:number;y:number}}
/** Hit flash for Deoxys, whose sprite is painted inside its own renderer. */
let deoxysFlash=0
let randomWorld:RandomWorld|undefined,randomMode=true
const portalSprites=new Map<string,HTMLCanvasElement>()
const status = document.querySelector<HTMLElement>('#arena-status')!
const ray = new MegaAnimator(), groudon = new GroudonAnimator(), kyogre = new KyogreAnimator()
const world = document.createElement('canvas'); world.width = 480; world.height = 224
const pen = world.getContext('2d')!
const raySprite = document.createElement('canvas'); raySprite.width = raySprite.height = 192
const groundSprite = document.createElement('canvas'); groundSprite.width = 256; groundSprite.height = 192
const seaSprite = document.createElement('canvas'); seaSprite.width = 256; seaSprite.height = 192
const divineSprite=document.createElement('canvas');divineSprite.width=divineSprite.height=192
const creationSprites=['palkia','dialga'].map(()=>{const c=document.createElement('canvas');c.width=c.height=192;return c})
const rayLight=document.createElement('canvas');rayLight.width=rayLight.height=192
const shadowSprite=document.createElement('canvas');shadowSprite.width=shadowSprite.height=192
let shadowTexture:GiratinaTexture
const necrozmaSprite=document.createElement('canvas');necrozmaSprite.width=necrozmaSprite.height=192
let necrozmaTextures:Record<NecrozmaForm,NecrozmaTexture>
let galarTextures:Record<GalarForm,GalarTexture>
let portalImages:Record<PortalForm,HTMLImageElement>
let riderTextures:Record<RiderForm,AvianTexture>
const riderSprites=[0,1,2,3].map(()=>{const c=document.createElement('canvas');c.width=c.height=192;return c})
let avianTextures:Record<AvianForm,AvianTexture>
const avianSprites=[0,1,2].map(()=>{const c=document.createElement('canvas');c.width=c.height=192;return c})
const galarSprites=[0,1,2].map(()=>{const c=document.createElement('canvas');c.width=c.height=192;return c})
let kalosTextures:Record<KalosForm,KalosTexture>
const kalosSprites=[0,1,2].map(()=>{const c=document.createElement('canvas');c.width=c.height=192;return c})
let unovaTextures:Record<UnovaForm,UnovaTexture>
const unovaSprites=[0,1,2].map(()=>{const c=document.createElement('canvas');c.width=c.height=192;return c})
let celestialTextures:CelestialTexture[]=[]
const celestialSprites=['lunala','solgaleo'].map(()=>{const c=document.createElement('canvas');c.width=c.height=192;return c})
let celestialFront:{x:number;y:number}|undefined
let celestialLayerY:number|undefined
let creationTextures: CreationTexture[]=[]
let originAtlases: OriginAtlases | undefined
const originButton = document.querySelector<HTMLButtonElement>('#arena-origin')!
let petZoom=100
const widePanel=window.matchMedia('(min-width:720px) and (min-aspect-ratio:5/2)')
let panorama=false
/** Authored encounter effects of this frame, replayed over the enlarged panorama pets. */
const authoredEffects=new EffectRecorder()
/** Draw an authored effect on the scene, or record it for the panorama (`under` = authored behind pets). */
function fx<T>(layer:'under'|'over',paint:(context:CanvasRenderingContext2D)=>T):T {return panorama?authoredEffects.record(layer,pen,paint):paint(pen)}
let previousScale=0,previousViewportWidth=0,previousViewportHeight=0
let extraSky=160,skySettled=false,creationRift:{x:number;y:number}[]|undefined,riftWidth=480
let divineTexture: ArceusTexture
let seaTexture: KyogreTexture
let seaRevision = -1
let rayTexture: MegaTexture, groundTexture: GroudonTexture
// Native visitor GIFs use the same 128px tiles and 50ms timing as the portal group.
function visitorLoop(sprite:HTMLCanvasElement,name:string,clock:number){
  const image=document.querySelector<HTMLImageElement>('#arena-'+name)!
  const frame=Math.floor(clock/50)%160
  const c=sprite.getContext('2d')!
  c.clearRect(0,0,192,192)
  c.drawImage(image,frame%16*128,Math.floor(frame/16)*128,128,128,32,24,128,128)
}
const life = new ArenaLife()
const deoxysLife = life.deoxys
const deoxys = new DeoxysRenderer(DEOXYS_FORMS.map(form => document.querySelector<HTMLImageElement>(`#arena-deoxys-${form}`)!))
deoxys.bodyPainter=(context,sprite)=>{touch.identify(sprite,'deoxys',`deoxys-${deoxysLife.form}`);flashFree(sprite,'deoxys',deoxysFlash);drawPetSprite(context,sprite,1,-96,-96)}
let last = 0, paint = 0, ready = false, rayRevision = -1, groundRevision = -1
const pixel = (x: number, y: number, w: number, h: number, color: string) => { pen.fillStyle = color; pen.fillRect(Math.round(x), Math.round(y), w, h) }
function ring(x: number, y: number, r: number, color: string): void {
  for (let i = 0; i < 48; i++) { const a = i * Math.PI / 24; pixel(x + Math.cos(a) * r, y + Math.sin(a) * r, 2, 2, color) }
}
/** A quick counter skips part of its charge; start the sprite animation at the same point. */
function skipCounterCharge(id:FreeId,sprite:{advance(ms:number,loop:boolean):void}):void{
  const cast=life.free.castOf(id)
  if(cast?.quick&&life.free.clock-cast.start<250)sprite.advance(life.free.skipped(cast),false)
}
function actions(): void {
  if (seaRevision !== life.kyogre.revision) { seaRevision = life.kyogre.revision; kyogre.select(life.kyogre.action); skipCounterCharge('kyogre',kyogre) }
  if (rayRevision !== life.ray.revision) { rayRevision = life.ray.revision; ray.select(life.ray.action); skipCounterCharge('ray',ray) }
  if (groundRevision !== life.groudon.revision) { groundRevision = life.groudon.revision; groudon.select(life.groudon.action); skipCounterCharge('groudon',groudon) }
}
let panoramaState:PanoramaFocus={focus:1,calmFor:0},panoramaAt=0
/** Pets leave the enlarged lineup while skills run so every effect stays attached to its caster. */
function advancePanorama(skills:boolean):number{
  const now=paint,ms=panoramaAt?Math.max(0,Math.min(100,now-panoramaAt)):0
  panoramaAt=now;panoramaState=panoramaFocus(panoramaState,skills,ms)
  canvas.dataset.panoramaFocus=panoramaState.focus.toFixed(2)
  return panoramaState.focus
}
/** The leading free phase this frame, for status text and the panorama focus. */
function freeStagePhase(view:(id:FreeId)=>FreeCastView|undefined,anchors:Record<FreeId,FreeAnchor>):string{
  for(const id of life.free.roster){if(!anchors[id])continue;const cast=view(id);if(cast)return freePhase(cast)}
  return 'idle'
}
/**
 * Draws free skills, clashes, barriers, play and sleep for every free pet; returns the leading phase.
 * `size` enlarges each pet's effects with its panorama body; `panoramaSkills` draws Psycho Boost here
 * instead of inside Deoxys' renderer, which only knows the scene scale.
 */
function drawFreeStage(target:CanvasRenderingContext2D,view:(id:FreeId)=>FreeCastView|undefined,anchors:Record<FreeId,FreeAnchor>,size:(id:FreeId)=>number=()=>1,panoramaSkills=false):string{
  let phase='idle'
  for(const id of life.free.roster){
    if(!anchors[id])continue
    const cast=view(id);if(!cast)continue
    const authored=ownRenderer(cast.cast.skill.id)&&!(panoramaSkills&&cast.cast.caster==='deoxys')
    const shown=drawFreeCast(target,cast,size(id),authored);if(phase==='idle')phase=shown
  }
  for(const clash of life.free.clashes){
    const [a,b]=clash.between
    if(!anchors[a]||!anchors[b])continue
    const at=freeClashSpots.get(clash.id)??freeLerp(anchors[a].mouth,anchors[b].mouth,.5),loser=clash.winner===a?b:clash.winner===b?a:undefined
    drawClash(target,at,life.free.clock-clash.at,skillArt(clash.skills[0]).palette,skillArt(clash.skills[1]).palette,loser?Math.sign(anchors[loser].body.x-at.x)||1:0,(size(a)+size(b))/2)
  }
  const live=new Set([...life.free.casts.map(cast=>Math.min(cast.id,cast.partner??cast.id)),...life.free.clashes.map(clash=>clash.id)])
  for(const key of freeClashSpots.keys())if(!live.has(key))freeClashSpots.delete(key)
  for(const id of life.free.roster){
    const agent=life.free.agents[id],at=anchors[id]?.body,grow=size(id)
    if(!at)continue
    if(agent.intent==='guard')drawGuard(target,at,life.clock,FREE_COLORS[id],grow)
    if(agent.intent==='rest'&&id!=='deoxys'){target.fillStyle='#b5e3df';target.font=`${Math.round(10*grow)}px monospace`;target.fillText('z Z',at.x+34*grow,at.y-46*grow)}
  }
  return phase
}
function draw(): void {
  if (!ready) return
  const wide=widePanel.matches&&!randomMode
  if(panorama!==wide){panorama=wide;stroke=undefined;canvas.style.cursor=''}
  touch.begin(panorama)
  canvas.dataset.layout=panorama?'panorama':'stage'
  document.querySelector<HTMLButtonElement>('#arena-summon-menu')!.disabled=false
  touch.identify(raySprite,'rayquaza','mega-rayquaza');touch.identify(groundSprite,'groudon','primal-groudon');touch.identify(seaSprite,'kyogre','primal-kyogre')
  touch.identify(divineSprite,'arceus');touch.identify(shadowSprite,'giratina');touch.identify(necrozmaSprite,'necrozma',`necrozma-${life.necrozma.form}`)
  creationSprites.forEach((s,i)=>touch.identify(s,['palkia','dialga'][i]));celestialSprites.forEach((s,i)=>touch.identify(s,['lunala','solgaleo'][i]))
  const rect = canvas.getBoundingClientRect()
  if (canvas.width !== Math.max(1, Math.round(rect.width))) canvas.width = Math.max(1, Math.round(rect.width))
  if (canvas.height !== Math.max(1, Math.round(rect.height))) canvas.height = Math.max(1, Math.round(rect.height))
  const height=randomMode?384:224+Math.round(extraSky)
  if(world.height!==height)world.height=height
  document.querySelector<HTMLButtonElement>('#arena-necrozma')!.disabled=life.necrozma.active||life.arceus.active
  document.querySelector<HTMLButtonElement>('#arena-ultra')!.disabled=life.necrozma.active
  const celestialButton=document.querySelector<HTMLButtonElement>('#arena-celestial')!;celestialButton.disabled=life.sunMoon.active||life.arceus.active
  const scale = Math.min(canvas.width / 480, canvas.height / height)
  // Short panorama panels draw pets larger than the scene; Auto life spaces them to match.
  const magnify=panorama&&!randomMode?sceneMagnify(canvas.height,scale):1
  life.spread=magnify
  const width = Math.min(randomMode&&randomWorld?.shrine?736:Infinity, Math.max(480, Math.ceil(canvas.width / scale)))
  const cameraOnly=previousScale>0&&previousViewportWidth===canvas.width&&previousViewportHeight===canvas.height
  if(previousScale&&cameraOnly&&previousScale!==scale){
    const ratio=previousScale/scale;life.resizeCamera(width,ratio)
    if(celestialFront)celestialFront.x*=ratio
    if(creationRift)for(const point of creationRift)point.x*=ratio
  }else if(world.width!==width){life.resize(width);if(celestialFront)celestialFront.x+=(width-riftWidth)/2;if(creationRift)for(const point of creationRift)point.x+=(width-riftWidth)/2}
  world.width=width
  previousScale=scale;previousViewportWidth=canvas.width;previousViewportHeight=canvas.height
  riftWidth=world.width
  if(!life.creation.active)creationRift=undefined
  if(!life.sunMoon.active){celestialFront=undefined;celestialLayerY=undefined}
  pen.clearRect(0, 0, world.width, world.height);authoredEffects.clear()
  if(randomMode&&randomWorld){
   summons.querySelectorAll<HTMLButtonElement>('button').forEach(button=>{button.disabled=button===originButton&&!originAtlases})
   const headline=randomWorld.headline
   if(status.textContent!==headline)status.textContent=headline
   randomWorld.origins=originAtlases
   randomWorld.draw(pen,world.width,touch,petZoom/100);if(!panorama)touch.draw(pen,world.width,world.height)
   const backdrop=ctx.createLinearGradient(0,0,0,canvas.height)
   backdrop.addColorStop(0,'#1d2b34');backdrop.addColorStop(1,'#44535a')
   ctx.fillStyle=randomWorld.shrine?backdrop:'#101b22';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.imageSmoothingEnabled=false
   const randomCamera={left:(canvas.width-world.width*scale)/2,top:(canvas.height-world.height*scale)/2,scale}
   ctx.drawImage(world,randomCamera.left,randomCamera.top,world.width*scale,world.height*scale)
   Object.assign(canvas.dataset,{ready:'true',mode:randomWorld.shrine?'shrine':'random',elapsed:String(randomWorld.social.clock),randomCount:String(randomWorld.pets.length),randomInteractions:String(randomWorld.social.interactions),teamHits:String(randomWorld.social.teamHits),randomClashes:String(randomWorld.social.clashes),petZoom:String(petZoom),worldWidth:String(world.width)});return
  }
  pen.save();pen.imageSmoothingEnabled=false;pen.translate(0,world.height-224)
  const petSize=petZoom/100
  const paired=life.residentDuel
  const t = life.clock / 1000, p = (paired?life.groundElapsed:life.duelElapsed) / 7000, beat = paired?life.groundTurn:life.turn, mode = life.mode
  drawArenaScene(pen, t, world.width)
  const divine=life.arceus.active,ultraBoss=life.ultraBoss,ultra=life.necrozma.battle,ultraFire=ultraBoss&&ultra.stage==='ultra-fire',ultraAssault=ultraBoss&&ultra.stage==='ultra-assault',bossContact=(index:number,shield=false)=>ultraBoss?ultra.contact(index,shield):0,fright=ultraBoss?Math.min(1,ultra.elapsed/1200)*ultra.opacity:divine?Math.min(1,life.arceus.elapsed/1200)*life.arceus.opacity:0
  // Unscripted Auto life: residents choose their own fights, so effects follow live positions.
  const freeMode=mode==='play'&&!paired&&!divine&&!ultraBoss&&(life.state==='roam'||life.state==='skirmish')
  const freeHit=(id:FreeId)=>freeMode?life.free.hit(id):0
  // Visitors cast in their authored attack pose from the charge until just after impact.
  const freeAssault=(id:FreeId)=>{const cast=freeMode?life.free.castOf(id):undefined;if(!cast)return false;const p=life.free.progress(cast);return p>=cast.skill.launch*.5&&p<Math.min(1,cast.skill.impact+.1)}
  // Facing is a presentation override: preserve every actor's normal direction through the visit.
  const facingPets=[life.ray,life.kyogre,life.groudon,life.creation.palkia,life.creation.dialga,life.creation.giratina,life.sunMoon.lunala,life.sunMoon.solgaleo,...life.unova.pets,...life.kalos.pets,...life.galar.pets,...life.avian.visiblePets,...life.rider.pets,...life.hoopa.pets,...life.paradox.pets,life.necrozma.actor]
  const originalFacing=facingPets.map(pet=>pet.right)
  if(divine)facingPets.forEach(pet=>{pet.right=pet.x+(pet===life.kyogre?128:pet===life.groudon?154:96)<world.width/2})
  try {
  const divineGroundHit=arceusContact(life.arceus,3)||bossContact(3)
  const rp = ray.pose(), gp = groudon.pose(), kp = kyogre.pose()
  const ap=life.airDuel.elapsed/life.airDuel.duration,airFight=paired&&life.airDuel.stage==='fight'
  const ultimate=airFight&&life.airDuel.turn===4
  const gather=ultimate?Math.min(1,Math.max(0,(life.airDuel.elapsed-4500)/700)):0
  if(ultimate&&life.airDuel.elapsed<14500)Object.assign(rp,megaPose(life.airDuel.elapsed<5000?'roar':'dash',life.airDuel.elapsed<5000?life.airDuel.elapsed:3000))
  const autoTarget=deoxys.projectile.target,baseRayMouth=megaMouth(rp)
  const autoContact=mode==='play'&&deoxysLife.state==='skill'&&autoTarget&&Math.hypot(autoTarget.x-spritePoint(life.ray,baseRayMouth,RAY_SCALE*petSize,life.ray.right).x,autoTarget.y-spritePoint(life.ray,baseRayMouth,RAY_SCALE*petSize,life.ray.right).y)<32?contactStrength(deoxysLife.elapsed/6500,.77,.95):0
  const legacyFight=mode==='play'&&life.state==='duel'&&life.opponent==='ray'
  const legacyRayHit=legacyFight?(beat===1?contactStrength(p,.7,.88):beat===3?groundFireHit(beat,p):0):0
  const dragonHit=legacyFight&&beat===0?contactStrength(p,.7,.88):0
  const rayHit=freeHit('ray')||arceusContact(life.arceus,0)||bossContact(0)||legacyRayHit||autoContact||(airFight&&life.airDuel.turn===2?frenzyContact(life.airDuel.elapsed):0)
  const deoxysHit=freeHit('deoxys')||arceusContact(life.arceus,1)||bossContact(1)||(airFight?life.airDuel.turn===0?contactStrength(ap,.7,.9):life.airDuel.turn===2?contactStrength(ap,.82,.95):life.airDuel.turn===4?contactStrength(life.airDuel.elapsed,13200,15100):0:0)
  if(fright){rp.headAngle-=fright*.13;rp.jaw+=fright*.07;gp.head-=fright*.11;gp.leftArm+=fright*.1;gp.rightArm-=fright*.08;gp.x+=Math.sin(t*29)*fright*1.3;kp.head-=fright*.12;kp.angle+=Math.sin(t*23)*fright*.018}
  if(divineGroundHit){gp.x+=Math.sin(t*42)*divineGroundHit*4;gp.head-=divineGroundHit*.1;gp.glow=1}
  if(rayHit){rp.angle+=rayHit*Math.sin(t*38)*.035;rp.headAngle-=rayHit*.1}
  const waterHit=(paired?life.groundState==='fight':life.state==='duel'&&life.opponent==='kyogre')&&beat===0&&kyogre.elapsed/KYOGRE_DURATION.pulse>=.78&&kyogre.elapsed/KYOGRE_DURATION.pulse<.94
  const groundBattle=paired?life.groundState==='fight':life.state==='duel'&&life.opponent==='kyogre'
  const vortexHit=groundBattle&&beat===2&&kyogre.elapsed/KYOGRE_DURATION.wave>=.76&&kyogre.elapsed/KYOGRE_DURATION.wave<.94
  const bladesHit=groundBattle&&beat===2&&p>.58&&p<.85
  if(vortexHit){gp.x+=Math.sin(t*43)*3+4;gp.angle+=Math.sin(t*37)*.03;gp.head-=.1;gp.glow=1}
  const fireHit=freeHit('kyogre')||arceusContact(life.arceus,2)||bossContact(2)||(groundBattle?groundFireHit(beat,p):0)
  if(fireHit){kp.x+=(life.kyogre.right?1:-1)*fireHit*8;kp.y-=Math.abs(Math.sin(t*31))*7*fireHit;kp.angle+=Math.sin(t*29)*.055*fireHit;kp.head-=.1*fireHit}
  const thunderHit=(paired?life.groundState==='fight':life.state==='duel'&&life.opponent==='kyogre')&&beat===3&&kyogreThunderActive(kyogre.elapsed)
  if(thunderHit){gp.x+=Math.sin(t*65)*3;gp.angle+=Math.sin(t*53)*.025;gp.jaw+=.1;gp.glow=1}
  const groundFreeHit=freeHit('groudon')
  flashFree(raySprite,'ray',freeHit('ray'));flashFree(groundSprite,'groudon',groundFreeHit);flashFree(seaSprite,'kyogre',freeHit('kyogre'));deoxysFlash=freeHit('deoxys')
  if(groundFreeHit){gp.x+=groundFreeHit*6+Math.sin(t*41)*2*groundFreeHit;gp.angle+=Math.sin(t*33)*.035*groundFreeHit;gp.head-=.12*groundFreeHit;gp.glow=1}
  if(dragonHit){gp.x+=dragonHit*7;gp.angle+=Math.sin(t*35)*.035*dragonHit;gp.head-=.12*dragonHit;gp.glow=1}
  if(waterHit){const force=contactStrength(kyogre.elapsed/KYOGRE_DURATION.pulse,.78,.94);gp.x+=(5+Math.sin(t*35)*3)*force;gp.angle+=Math.sin(t*24)*.035*force;gp.head-=.12*force;gp.jaw+=.1*force;gp.glow=1}

  const rx = life.ray.x+(life.ray.right?-1:1)*rayHit*8, ry = life.ray.y + (life.ray.action === 'sleep' ? 0 : Math.sin(t * 1.1) * 3)
  const gx = life.groudon.x, gy = life.groudon.y
  raySprite.getContext('2d')!.putImageData(new ImageData(rayTexture.render(rp), 192, 192), 0, 0)
  groundSprite.getContext('2d')!.putImageData(new ImageData(groundTexture.render(gp), 256, 192), 0, 0)
  // Ray's source faces left; mirror the complete articulated sprite to face Groudon.
  if(paired&&life.turn===2&&life.airDuel.stage==='fight') for(let i=3;i>0;i--){pen.save();pen.globalAlpha=.06*(4-i);pen.translate(rx+96-i*11,ry+96+i*4);pen.scale(-RAY_SCALE,RAY_SCALE);drawPetSprite(pen,raySprite,petSize,-96,-96);pen.restore()}
  const paintRay=(image:HTMLCanvasElement,x=rx,y=ry)=>{pen.save();pen.translate(x+96,y+96);pen.scale(life.ray.right?-RAY_SCALE:RAY_SCALE,RAY_SCALE);drawPetSprite(pen,image,petSize,-96,-96);pen.restore()}
  paintRay(raySprite)
  if(ultimate&&life.airDuel.elapsed<14500){const c=rayLight.getContext('2d')!;c.clearRect(0,0,192,192);c.drawImage(raySprite,0,0);c.save();c.globalCompositeOperation='source-in';c.fillStyle='#fff09a';c.fillRect(0,0,192,192);c.restore();pen.save();pen.globalCompositeOperation='screen';pen.globalAlpha=.25+Math.min(1,life.airDuel.elapsed/2800)*.45;paintRay(rayLight);pen.restore()}
  if(rayHit){pen.save();pen.globalAlpha=rayHit*.6;pen.globalCompositeOperation='screen';paintRay(raySprite);pen.restore()}
  pen.save(); pen.translate(gx + (life.groudon.right ? 330 : 0), gy); pen.scale(life.groudon.right ? -1 : 1, 1); drawPetSprite(pen,groundSprite,petSize,0,0,128); pen.restore()
  if(thunderHit||vortexHit||waterHit||dragonHit||divineGroundHit||groundFreeHit){pen.save();pen.globalAlpha=.45;pen.globalCompositeOperation='screen';pen.translate(gx+(life.groudon.right?330:0),gy);pen.scale(life.groudon.right?-1:1,1);drawPetSprite(pen,groundSprite,petSize,0,0,128);pen.restore()}
  const kx = life.kyogre.x, ky = life.kyogre.y
  seaSprite.getContext('2d')!.putImageData(new ImageData(seaTexture.render(kp),256,192),0,0)
  pen.save(); pen.globalAlpha = 1-kp.depth*.6; pen.translate(kx+(life.kyogre.right ? 256 : 0),ky); pen.scale(life.kyogre.right ? -1 : 1,1); drawPetSprite(pen,seaSprite,petSize,0,0,128); pen.restore()
  if(fireHit){pen.save();pen.globalAlpha=fireHit*.65;pen.globalCompositeOperation='screen';pen.translate(kx+(life.kyogre.right?256:0),ky);pen.scale(life.kyogre.right?-1:1,1);drawPetSprite(pen,seaSprite,petSize,0,0,128);pen.restore()}
  const groundPair=paired?life.groundState==='fight':life.state==='duel'&&life.opponent==='kyogre'
  const rm=megaMouth(rp),gm=groudonMouth(gp)
  const fireMouth=petPoint({x:gx,y:gy},gm,petSize,life.groudon.right,330,128)
  const km = kyogreMouth(kp), waterMouth = petPoint({x:kx,y:ky},km,petSize,life.kyogre.right,256)
  const rayAim=spritePoint({x:rx,y:ry},rm,RAY_SCALE*petSize,life.ray.right)
  const deoxysScale=DEOXYS_SCALE*petSize
  const freeAnchors:Record<FreeId,FreeAnchor>={
    ray:{mouth:rayAim,body:{x:rx+96,y:ry+90}},
    groudon:{mouth:fireMouth,body:{x:gx+165,y:gy+64}},
    kyogre:{mouth:waterMouth,body:{x:kx+128+kp.x,y:ky+95+kp.y}},
    deoxys:{mouth:{x:life.deoxys.x+96,y:life.deoxys.y+96-30*deoxysScale},body:{x:life.deoxys.x+96,y:life.deoxys.y+96-24*deoxysScale}},
  }
  for(const {id,pet,offset} of life.freeMembers()){const body={x:pet.x+96+offset.x,y:pet.y+88+offset.y};freeAnchors[id]={mouth:freeMouthCache.get(id)??body,body}}
  const freeMouth=(id:FreeId,mouth:{x:number;y:number},body?:{x:number;y:number})=>{if(!freeAnchors[id])return;freeAnchors[id]={mouth,body:body??freeAnchors[id].body};freeMouthCache.set(id,mouth)}
  const freeViewOf=(anchors:Record<FreeId,FreeAnchor>,spots:Map<number,{x:number;y:number}>,ground?:(id:FreeId,x:number)=>number)=>(id:FreeId):FreeCastView|undefined=>{
    const cast=freeMode?life.free.castOf(id):undefined
    if(!cast||!anchors[cast.caster]||!anchors[cast.target])return undefined
    const mine=anchors[cast.caster],theirs=anchors[cast.target],source=mine.mouth
    let clash:FreeCastView['clash']
    if(cast.clashAt!==undefined&&cast.clash){
      // Projectiles meet on the line between both casters; a rush is met where its body is.
      const key=Math.min(cast.id,cast.partner??cast.id),partner=life.free.castById(cast.partner),rushing=cast.skill.kind==='rush',answered=partner?.skill.kind==='rush'
      const at=spots.get(key)??(rushing&&answered?freeLerp(mine.body,theirs.body,.5):rushing?mine.body:answered?theirs.body:freeLerp(source,theirs.mouth,cast.clashRatio??.5))
      if(life.free.clock>=cast.clashAt)spots.set(key,at)
      clash={at,progress:life.free.progressAt(cast,cast.clashAt),result:cast.clash}
    }
    return {cast,progress:life.free.progress(cast),source,target:theirs.body,body:mine.body,clash,impactProgress:cast.hitAt===undefined?undefined:life.free.progressAt(cast,cast.hitAt),ground:ground?.(cast.caster,source.x)}
  }
  const freeView=freeViewOf(freeAnchors,freeClashSpots)
  // Kyogre and Deoxys aim their own renderers: at the collision, or through it when their skill wins.
  const freeAim=(view:FreeCastView)=>!view.clash||view.progress>=view.clash.progress&&view.clash.result==='win'?view.target:view.clash.at
  const kyogreView=freeView('kyogre'),kyogreAim=kyogreView?freeAim(kyogreView):undefined
  const deoxysView=freeView('deoxys'),deoxysAim=deoxysView?freeAim(deoxysView):rayAim
  pen.save(); pen.globalAlpha = kyogre.transitioning ? Math.min(1,kyogre.elapsed/1100) : 1
  if(kyogreView&&kyogreAim){if(!panorama&&ownRenderer(kyogreView.cast.skill.id))drawKyogreEffects(pen,kyogre.action,kp,kyogre.elapsed,waterMouth,life.kyogre.right,Math.max(1,Math.abs(kyogreAim.x-waterMouth.x)),189,kyogreAim.x,kyogreView.target,kyogreView.target,{pulseTop:kyogreAim.y,stormLeft:0})}
  else if(!divine&&!ultraBoss&&!(groundPair&&beat===4))fx('over',pen=>drawKyogreEffects(pen,kyogre.action,kp,kyogre.elapsed,waterMouth,life.kyogre.right,Math.max(1,fireMouth.x-waterMouth.x),189,groundPair&&beat===0?gx+145+gp.x:undefined,groundPair?{x:gx+160+gp.x,y:gy+70+gp.y}:undefined,groundPair?{x:gx+145+gp.x,y:gy+85+gp.y}:undefined,{pulseTop:gy+groudonMouth(groudon.pose()).y,stormLeft:0})); pen.restore()
  // Deoxys paints its body through the pet painter, so its skill effects can be recorded with it.
  fx('over',pen=>deoxys.draw(pen,deoxysLife,52,false,paired||divine||ultraBoss||!!deoxysView&&(panorama||!ownRenderer(deoxysView.cast.skill.id)),deoxysAim,deoxysHit,fright,{flip:divine&&life.deoxys.x+96<world.width/2,scale:DEOXYS_SCALE*petSize,opacity:paired?life.airDuel.deoxysOpacity:1,pose:airFight&&life.airDuel.turn===2?{leftArm:Math.sin(life.airDuel.elapsed*.017)*.65,rightArm:Math.sin(life.airDuel.elapsed*.019+1)*.65,head:-.08,glow:1}:ultimate&&life.airDuel.elapsed<14500?{leftArm:.25+gather*.9,rightArm:-.25-gather*.2,head:-.1-gather*.08,glow:1}:undefined}))
  const source = beat % 4 === 0 ? rayAim : fireMouth
  const target = beat % 4 === 0 ? { x: gx + 165, y: gy + 64 } : (paired||life.opponent === 'kyogre') ? { x:kx+128,y:ky+95 } : { x: rx + 110, y: ry + 85 }
  let phase = 'idle'
  if (paired) {
    phase=life.airDuel.phase
    const mouth=rayAim
    fx('over',pen=>drawAirDuel(pen,life.airDuel,mouth))
  }
  let groundEffect='idle'
  if(groundPair) {
    groundEffect=fx('over',pen=>drawGroundDuel(pen,beat,paired?life.groundElapsed:life.duelElapsed,waterMouth,fireMouth,{x:kx+128+kp.x,y:ky+95+kp.y},gx))
    phase=groundEffect;status.textContent=`Kyogre vs Groudon · ${['Hydro Cannon','Energy Burst','Precipice Blades','Meteor Rain','Water / Fire Clash'][beat]} · ${groundEffect}`
  } else if (paired?life.groundState==='fight':life.state === 'duel') {
    const turn = beat % 4
    const color = turn === 0 ? '#68f1c8' : '#ff9254'
    if (!(turn === 0 && (paired||life.opponent === 'kyogre')) && turn < 2 && p < .43) { phase = 'charge'; ring(source.x, source.y, 4 + p * 22, color) }
    else if (!(turn === 0 && (paired||life.opponent === 'kyogre')) && turn < 2 && p < .7) {
      phase = 'projectile'; const travel = (p - .43) / .27
      ring(source.x + (target.x - source.x) * travel, source.y + (target.y - source.y) * travel, 7, color)
      for (let i = 8; i >= 0; i--) { const f = Math.max(0, travel - i * .018); pixel(source.x + (target.x - source.x) * f, source.y + (target.y - source.y) * f, 3 + (8 - i), 3, i > 4 ? '#686399' : color) }
    } else if (p >= .7 && p < .88) {
      phase = 'shield'; ring(target.x, target.y, 18 + (p - .7) * 50, '#9bd5ff'); ring(target.x, target.y, 12, color)
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; pixel(target.x + Math.cos(a) * (p - .7) * 150, target.y + Math.sin(a) * (p - .7) * 150, 2, 2, color) }
    } else phase = 'recover'
    if (beat % 4 === 2 && p > .35 && p < .85) for (let i = 0; i < 4; i++) { const h = Math.max(0, Math.sin(Math.min(1, Math.max(0, (p - .35 - i * .04) * 4)) * Math.PI)) * 42; pixel(gx - 14 - i * 23, 189 - h, 8, h, '#8b4835'); pixel(gx - 12 - i * 23, 190 - h, 2, h, '#ffc262') }
    if(beat%4===3)fx('over',pen=>drawMeteorRain(pen,p,fireMouth,target))
    if (turn === 0 && (paired||life.opponent === 'kyogre')) phase = p < .43 ? 'charge' : p < .7 ? 'projectile' : p < .88 ? 'shield' : 'recover'
    status.textContent = `Sparring · ${(paired||life.opponent === 'kyogre') ? 'Kyogre & Groudon' : 'Rayquaza & Groudon'} · ${beat % 4 === 0 ? (paired||life.opponent === 'kyogre') ? 'Hydro Cannon' : 'Dragon Pulse' : ['','Energy Burst','Precipice Blades','Eruption'][beat % 4]} · ${phase}`
  } else if(freeMode) {
    status.textContent=`Auto · ${life.free.headline}`
  } else if(!paired) {
    if (life.ray.action === 'sleep' || life.groudon.action === 'sleep') { pen.fillStyle = '#b5e3df'; pen.font = '10px monospace'; pen.fillText('z Z', rx + 110, 44); pen.fillText('z Z', gx + 150, 64) }
    else { const x = 235 + Math.sin(t) * 45, y = 70 + Math.cos(t * 1.3) * 22; ring(x, y, 3, '#ffdb81'); pixel(x, y, 2, 2, '#fff2cc') }
    status.textContent = life.state === 'approach' ? 'Pets are moving into position…' : mode === 'rest' ? 'All four pets are resting' : `Auto · Rayquaza: ${life.ray.action} · Groudon: ${life.groudon.action} · Kyogre: ${life.kyogre.action}`
  }
  if(paired) {
    phase=life.airDuel.phase
    const names=['Flamethrower / Defense Barrier','Energy Orb Clash','Extreme Speed / Tentacle Frenzy','Psychic Pulse / Energy Clash','Dragon Ascent / Psycho Boost']
    status.textContent=`Rayquaza vs Deoxys · ${names[life.turn]} · ${phase} | Kyogre vs Groudon · ${life.groundState==='fight'?['Hydro Cannon','Energy Burst','Precipice Blades','Meteor Rain','Water / Fire Clash'][life.groundTurn]:'approach'}`
  }
  const creationAnchors: CreationAnchors[]=[]
  const origin = life.creation.origin ? originAtlases : undefined
  const freeOrigin=(name:typeof ORIGIN_PETS[number])=>{
    const age=life.originAge(name),cast=life.free.castOf(name)
    if(!originAtlases||age===undefined)return
    return roamingOrigin(name,age,cast?.skill.name,cast?life.free.progress(cast):0,cast?.skill.launch,cast?.skill.impact)
  }
  const originFrames = origin ? ORIGIN_PETS.map(pet => originVisual(pet, life.creation.elapsed)) : undefined
  const followUp=origin&&!life.creation.held&&life.creation.elapsed>=18200&&life.creation.elapsed<21500
  const liveCast=freeMode?life.free.casts.at(-1):undefined
  const liveLabel=liveCast?[liveCast.caster,liveCast.target].map(id=>id[0].toUpperCase()+id.slice(1)).join(' → ')+' · '+liveCast.skill.name:''
  const originLabel = followUp?'Hydro Pump · Flash Cannon · Shadow Ball':origin ? originStatus(life.creation.elapsed) : liveLabel
  const shadowHits=origin ? { rivals: 0, body: 0 } : giratinaHits(life.creation)
  const originImpact = (index: number) => {
    const progress = originFrames?.[index]?.hit ?? 0
    return Math.max(0, 1 - Math.abs(progress - .43) * 4)
  }
  const creationHits=[arceusContact(life.arceus,4)||bossContact(4,true)||shadowHits.rivals||freeHit('palkia')||originImpact(1),arceusContact(life.arceus,5)||bossContact(5,true)||shadowHits.rivals||freeHit('dialga')||Math.max(originImpact(0),originImpact(2))]
  let shadowCrown:{x:number;y:number}|undefined
  const shadowProtected=giratinaShieldActive(life.creation,ultraFire||divine&&life.arceus.stage==='cast')
  let shadowAnchors:{mouth:{x:number;y:number};left:{x:number;y:number};right:{x:number;y:number}}|undefined
  if(life.creation.active){
    fx('under',pen=>drawCreationPortals(pen,life.creation))
    for(const [i,pet] of [life.creation.palkia,life.creation.dialga].entries()){
      const name = ORIGIN_PETS[i], visual = originFrames?.[i]??freeOrigin(name)
      const position = visual ? { x: pet.x + visual.x + (i === 0 ? -1 : 1) * 8 * creationHits[i], y: pet.y + visual.y + 3 * creationHits[i] } : pet
      const pose=creationPose(i===0?'palkia':'dialga',life.creation,fright,creationHits[i],(divine&&life.arceus.stage==='assault')||ultraAssault||freeAssault(i===0?'palkia':'dialga')),texture=creationTextures[i],sprite=creationSprites[i]
      flashFree(sprite,i===0?'palkia':'dialga',freeHit(i===0?'palkia':'dialga'))
      sprite.getContext('2d')!.putImageData(new ImageData(texture.render(pose),192,192),0,0)
      if (originAtlases && visual) {
        paintOriginPet(sprite, originAtlases[name], visual)
        fx('over', pen => drawOriginChange(pen, name, petPoint(position, { x: 96, y: 86 }, petSize), visual.morph, petSize))
      }
      pen.save();pen.imageSmoothingEnabled=false;pen.globalAlpha=life.creation.opacity
      pen.translate(position.x+(pet.right?192:0),position.y);pen.scale(pet.right?-1:1,1);drawPetSprite(pen,sprite,petSize)
      if(creationHits[i]){pen.globalCompositeOperation='screen';pen.globalAlpha=life.creation.opacity*creationHits[i]*.5;drawPetSprite(pen,sprite,petSize)}
      pen.restore()
      const anchor=(kind:'mouth'|'gem'|'hand')=>{
        const at = visual && visual.mix > .5 ? (kind === 'mouth' ? { x: 61, y: 55 } : { x: 84, y: 85 }) : texture.anchor(kind,pose)
        return petPoint(position,at,petSize,pet.right)
      }
      creationAnchors.push({mouth:anchor('mouth'),gem:anchor('gem'),hand:anchor('hand')});freeMouth(i===0?'palkia':'dialga',anchor('mouth'))
    }
    if(life.creation.trio){
      const pet=life.creation.giratina,hit=arceusContact(life.arceus,6)||bossContact(6,true)||shadowHits.body||freeHit('giratina'),pose=giratinaPose(life.creation,hit,(divine&&life.arceus.stage==='assault')||ultraAssault||freeAssault('giratina')),offset=giratinaHeight(life.creation)
      const visual = originFrames?.[2]??freeOrigin('giratina')
      const shadow=shadowProtected ? .28 : life.creation.stage==='departure'?life.creation.phaseProgress:0
      const shadowPixels=shadowTexture.render(pose,shadow),shadowFlip=divine&&pet.right,shadowOrigin={x:pet.x,y:pet.y+offset}
      if (visual) {
        const flank = Math.min(world.width - 156, life.creation.dialga.x + 92)
        shadowOrigin.x += visual.x + (flank - pet.x) * visual.blink
        shadowOrigin.y += visual.y - 22 * visual.blink
        if (visual.blink > 0) fx('under', pen => {
          drawShadowPortal(pen, { x: pet.x + 96, y: pet.y + offset + 88 }, visual.blink, life.clock, petSize)
          drawShadowPortal(pen, { x: flank + 96, y: pet.y + offset + 66 }, visual.blink * .8, life.clock, petSize)
        })
      }
      if(shadowFlip)for(let y=0;y<192;y++)for(let x=0;x<96;x++)for(let c=0;c<4;c++){const a=(y*192+x)*4+c,b=(y*192+191-x)*4+c,temp=shadowPixels[a];shadowPixels[a]=shadowPixels[b];shadowPixels[b]=temp}
      const crown=giratinaShieldCrown(shadowPixels,shadowOrigin)
      shadowCrown=petPoint(shadowOrigin,{x:crown.x-shadowOrigin.x,y:crown.y-shadowOrigin.y},petSize)
      shadowSprite.getContext('2d')!.putImageData(new ImageData(shadowPixels,192,192),0,0);flashFree(shadowSprite,'giratina',freeHit('giratina'))
      if (originAtlases && visual) {
        paintOriginPet(shadowSprite, originAtlases.giratina, visual, shadowFlip)
        fx('over', pen => drawOriginChange(pen, 'giratina', petPoint(shadowOrigin, { x: 96, y: 86 }, petSize), visual.morph, petSize))
      }
      pen.save();pen.globalAlpha=life.creation.opacity;pen.beginPath();pen.rect(0,-world.height,world.width,189+world.height);pen.clip();if(shadowProtected)fx('under',pen=>{pen.save();pen.translate(shadowOrigin.x+96,shadowOrigin.y+96);pen.scale(petSize,petSize);pen.translate(-shadowOrigin.x-96,-shadowOrigin.y-96);drawGiratinaShield(pen,shadowPixels,shadowOrigin,arceusContact(life.arceus,6),life.clock);pen.restore()});pen.globalAlpha=life.creation.opacity;drawPetSprite(pen,shadowSprite,petSize,shadowOrigin.x,shadowOrigin.y)
      if(hit){pen.globalCompositeOperation='screen';pen.globalAlpha=hit*.45;drawPetSprite(pen,shadowSprite,petSize,shadowOrigin.x,shadowOrigin.y)}pen.restore()
      const anchor=(kind:'mouth'|'left'|'right')=>{
        const at = visual && visual.mix > .5 ? (kind === 'mouth' ? { x: 61, y: 65 } : { x: 96, y: 85 }) : shadowTexture.anchor(kind,pose)
        return petPoint(shadowOrigin,at,petSize,shadowFlip)
      }
      shadowAnchors={mouth:anchor('mouth'),left:anchor('left'),right:anchor('right')};freeMouth('giratina',shadowAnchors.mouth,{x:(shadowAnchors.left.x+shadowAnchors.right.x)/2,y:(shadowAnchors.left.y+shadowAnchors.right.y)/2})
    }
    if (originFrames && shadowAnchors) {
      const sources = [creationAnchors[0].gem, creationAnchors[1].mouth, shadowAnchors.mouth]
      const targets = [creationAnchors[1].gem, creationAnchors[0].gem, creationAnchors[1].gem]
      if(followUp){
        const cycle=[creationAnchors[1].gem,shadowAnchors.mouth,creationAnchors[0].gem]
        const mouths=[creationAnchors[0].mouth,creationAnchors[1].mouth,shadowAnchors.mouth]
        ;['hydro-pump','flash-cannon','giratina-ball'].forEach((id,i)=>{
          const elapsed=life.creation.elapsed-18200-i*550
          if(elapsed<0||elapsed>2200)return
          const from=mouths[i],to=cycle[i],art=skillArt(id)
          fx('over',pen=>{
            if(elapsed<650)art.charge(pen,from,elapsed/650,life.clock)
            else if(elapsed<1650){
              const q=(elapsed-650)/1000
              art.travel({ctx:pen,from,to,head:freeLerp(from,to,q),ms:life.clock,q})
            }else art.impact?.(pen,to,(elapsed-1650)/550,life.clock)
          })
        })
      }
      originFrames.forEach((visual, i) => {
        if (visual.released && visual.hit < 1) fx('over', pen => drawOriginHit(pen, ORIGIN_PETS[i], sources[i], targets[i], visual.hit))
      })
    } else {
      if(life.creation.stage==='signature-fire'&&life.creation.phaseProgress>.5)creationRift=shadowAnchors?giratinaClashes(creationAnchors[0],creationAnchors[1],shadowAnchors,true):[creationCollision(creationAnchors[0],creationAnchors[1],true)]
      fx('over',pen=>drawCreationBattle(pen,life.creation,creationAnchors[0],creationAnchors[1],creationRift,shadowAnchors))
      if(shadowAnchors){const shadow=shadowAnchors;fx('over',pen=>drawGiratinaEffects(pen,life.creation,shadow,creationAnchors))}
    }
    if(ultraFire||divine&&life.arceus.stage==='cast'&&life.arceus.skill==='judgment'){
      fx('over',pen=>drawCreationShields(pen,life.creation,creationHits,life.clock,petSize))
    }
    if(!divine)status.textContent=`${life.creation.trio?'Palkia & Dialga vs Giratina':'Palkia vs Dialga'} · ${life.creation.stage} · Spacial Rend / Roar of Time`
    if (!divine && originLabel) status.textContent = originLabel
  }
  const celestialAnchors:{x:number;y:number;color:string}[]=[],celestialHits=[arceusContact(life.arceus,life.celestialTargetIndex)||bossContact(life.celestialTargetIndex)||freeHit('lunala'),arceusContact(life.arceus,life.celestialTargetIndex+1)||bossContact(life.celestialTargetIndex+1)||freeHit('solgaleo')]
  if(life.sunMoon.active){
    const visit=life.sunMoon,poses=(["lunala","solgaleo"] as const).map(name=>celestialPose(name,visit)),pets=[visit.lunala,visit.solgaleo].map((pet,i)=>life.necrozma.active?{...pet,...life.necrozma.host(i?'solgaleo':'lunala',pet)}:{...pet,opacity:1})
    if(celestialFront&&celestialLayerY!==undefined)celestialFront.y+=visit.lunala.y-celestialLayerY
    celestialLayerY=visit.lunala.y
    poses.forEach((pose,i)=>{if(life.necrozma.active){const n=life.necrozma,host=i?'solgaleo':'lunala',charging=n.stage.endsWith('charge')||n.stage==='restoration-fire',strength=charging?n.stage.endsWith('charge')?n.progress:1:0;pose.mane=i?strength:0;pose.fold=i?0:strength*.4;pose.head+=i?strength*.24:-strength*.1;if(n.opponent===host&&n.stage.endsWith('fire'))pose.lean+=Math.sin(t*22)*.025}})
    poses.forEach((pose,i)=>{const id=i?'solgaleo':'lunala',hit=freeHit(id);if(hit){pose.lean+=Math.sin(t*29)*hit*.045;pose.lift-=hit*4}if(freeAssault(id)){if(i)pose.mane=1;else pose.fold=.25;pose.head-=.08}})
    poses.forEach((pose,i)=>{if(divine||ultraBoss){pose.head-=fright*.1;pose.lean+=Math.sin(t*29)*celestialHits[i]*.045;pose.lift-=celestialHits[i]*4;if(life.arceus.stage==='assault'||ultraAssault){pose.fold=i?0:.25;pose.head-=.08}}})
    const anchors=pets.map((pet,i)=>{const at=celestialTextures[i].anchor(poses[i]);return petPoint(pet,at,petSize,pet.right)})
    const gem=celestialTextures[1].anchor(poses[1],'forehead'),forehead=petPoint(visit.solgaleo,gem,petSize,visit.solgaleo.right)
    if(['ordinary-charge','signature-charge'].includes(visit.stage)||!celestialFront)celestialFront=celestialCollision(anchors[0],anchors[1])
    const front=celestialFront
    celestialAnchors.push(...anchors.map((at,i)=>({...at,color:i?'#ffd05b':'#c5a4ff'})));anchors.forEach((at,i)=>freeMouth(i?'solgaleo':'lunala',at))
    if(!life.necrozma.active)fx('under',pen=>drawCelestialEffects(pen,visit,anchors[0],anchors[1],front,true,forehead,{width:world.width,top:224-world.height}))
    pets.forEach((pet,i)=>{
      const pose=poses[i],hit=celestialHits[i]
      const sprite=celestialSprites[i],c=sprite.getContext('2d')!;flashFree(sprite,i?'solgaleo':'lunala',freeHit(i?'solgaleo':'lunala'));c.putImageData(new ImageData(celestialTextures[i].render(pose),192,192),0,0)
      pen.save();pen.globalAlpha=visit.opacity*pet.opacity;pen.translate(pet.x+(pet.right?192:0),pet.y);pen.scale(pet.right?-1:1,1);drawPetSprite(pen,sprite,petSize)
      if(!panorama&&(visit.stage==='signature-charge'||visit.stage==='signature-fire'||hit||(divine&&life.arceus.stage==='assault')||ultraAssault)){
        c.save();c.globalCompositeOperation='source-in';c.fillStyle=i?'#fff1aa':'#c6faff';c.fillRect(0,0,192,192);c.restore();pen.globalCompositeOperation='screen';pen.globalAlpha=visit.opacity*(hit?hit*.65:visit.stage==='signature-charge'?visit.progress*.55:.55);drawPetSprite(pen,sprite,petSize)
      }
      pen.restore()
    })
    if(!life.necrozma.active)fx('over',pen=>drawCelestialEffects(pen,visit,anchors[0],anchors[1],front,false,forehead,{width:world.width,top:224-world.height}))
    status.textContent=`Lunala & Solgaleo friendly encounter - ${visit.stage} - Lunar / Solar Beam`
  }
  if(life.necrozma.active){
    const visit=life.necrozma,pet=visit.actor,ultraHit=visit.battle.allied?arceusContact(life.arceus,life.ultraTargetIndex):0,origin={x:pet.x,y:pet.y+visit.heightOffset},pose=necrozmaPose(visit,life.clock)
    if(ultraHit){pose.lean+=Math.sin(t*35)*ultraHit*.055;pose.lift-=ultraHit*6}
    const hosts=[life.sunMoon.lunala,life.sunMoon.solgaleo].map((pet,i)=>{const pose=celestialPose(i?'solgaleo':'lunala',life.sunMoon),at=celestialTextures[i].anchor(pose);return petPoint(pet,at,petSize,pet.right)})
    fx('under',pen=>drawNecrozmaEffects(pen,visit,origin,hosts,true))
    const c=necrozmaSprite.getContext('2d')!;c.putImageData(new ImageData(necrozmaTextures[visit.form].render(pose),192,192),0,0)
    pen.save();pen.globalAlpha=visit.opacity;pen.translate(origin.x+96,origin.y+96);const size=visit.form==='ultra'?ULTRA_SCALE:1;pen.scale((divine?(visit.actor.right?-1:1):(visit.form==='dusk'||visit.form==='ultra'?-1:1))*size,size);pen.translate(-96,-96);drawPetSprite(pen,necrozmaSprite,petSize)
    if(!panorama&&(visit.form==='ultra'||visit.flash)){c.save();c.globalCompositeOperation='source-in';c.fillStyle='#fff3aa';c.fillRect(0,0,192,192);c.restore();pen.globalCompositeOperation='screen';pen.globalAlpha=visit.opacity*(visit.flash*.6+(visit.form==='ultra'?.3:0)+ultraHit*.4);drawPetSprite(pen,necrozmaSprite,petSize)}pen.restore()
    fx('over',pen=>drawNecrozmaEffects(pen,visit,origin,hosts))
    status.textContent=`Necrozma - ${visit.form} - ${visit.stage}`
  }
  const unovaAnchors:UnovaAnchors[]=[]
  const unovaHits:number[]=[]
  if(life.unova.active){
    const visit=life.unova,forms:UnovaForm[]=['reshiram','zekrom',visit.form]
    visit.pets.forEach((pet,index)=>{
      const id=FREE_GROUP_IDS.unova[index],hit=(divine?arceusContact(life.arceus,life.unovaTargetIndex+index):bossContact(life.unovaTargetIndex+index))||freeHit(id),pose=unovaPose(visit,index,life.clock,hit,divine&&life.arceus.stage==='assault'||ultraBoss&&ultra.stage==='ultra-assault'||freeAssault(id)),texture=unovaTextures[forms[index]]
      const movingHost=index===(visit.white?0:1)&&(visit.stage==='absorb'||visit.stage==='release'),q=movingHost?(visit.stage==='absorb'?visit.progress:1-visit.progress):0
      const x=pet.x+(visit.kyurem.x-pet.x)*q,y=pet.y+(visit.kyurem.y-pet.y)*q+(index===2&&visit.stage==='kyurem-arrival'?-55*(1-visit.progress):0)
      const anchor=(kind:'mouth'|'tail'|'back')=>{const at=texture.anchor(pose,kind);return petPoint({x,y},at,petSize,pet.right)}
      unovaAnchors.push({mouth:anchor('mouth'),tail:anchor('tail'),back:anchor('back')});unovaHits.push(hit);freeMouth(id,anchor('mouth'))
      flashFree(unovaSprites[index],id,freeHit(id));touch.identify(unovaSprites[index],`unova-${index}`,forms[index]);unovaSprites[index].getContext('2d')!.putImageData(new ImageData(texture.render(pose),192,192),0,0)
    })
    fx('under',pen=>drawUnovaEffects(pen,visit,unovaAnchors,true))
    visit.pets.forEach((pet,index)=>{
      const host=index===(visit.white?0:1)&&(visit.stage==='absorb'||visit.stage==='release'),q=host?(visit.stage==='absorb'?visit.progress:1-visit.progress):0,x=pet.x+(visit.kyurem.x-pet.x)*q,y=pet.y+(visit.kyurem.y-pet.y)*q+(index===2&&visit.stage==='kyurem-arrival'?-55*(1-visit.progress):0)
      pen.save();pen.globalAlpha=visit.opacityFor(index);if(unovaHits[index]>.2){pen.shadowColor='#d7f7ff';pen.shadowBlur=5}pen.translate(Math.round(x+(pet.right?192:0)),Math.round(y));if(pet.right)pen.scale(-1,1);drawPetSprite(pen,unovaSprites[index],petSize);pen.restore()
    })
    fx('over',pen=>drawUnovaEffects(pen,visit,unovaAnchors))
    status.textContent=`Unova Dragons - ${visit.form} - ${visit.stage}`
  }
  const kalosAnchors:KalosAnchors[]=[]
  const kalosHits:number[]=[]
  if(life.kalos.active){
    const visit=life.kalos,forms:KalosForm[]=['xerneas','yveltal',visit.form]
    visit.pets.forEach((pet,index)=>{
      const id=FREE_GROUP_IDS.kalos[index],hit=(divine?arceusContact(life.arceus,life.kalosTargetIndex+index):bossContact(life.kalosTargetIndex+index))||freeHit(id),pose=kalosPose(visit,index,life.clock,hit+(index<2?visit.pairHit:0),divine&&life.arceus.stage==='assault'||ultraBoss&&ultra.stage==='ultra-assault'||freeAssault(id)),texture=kalosTextures[forms[index]],offset=visit.offset(index),x=pet.x+offset.x,y=pet.y+offset.y
      const anchor=(kind:'mouth'|'tail'|'back')=>{const at=texture.anchor(pose,kind);return petPoint({x,y},at,petSize,pet.right)}
      kalosAnchors.push({mouth:anchor('mouth'),tail:anchor('tail'),back:anchor('back')});kalosHits.push(hit);freeMouth(id,anchor('mouth'))
      flashFree(kalosSprites[index],id,freeHit(id));touch.identify(kalosSprites[index],`kalos-${index}`,forms[index]);kalosSprites[index].getContext('2d')!.putImageData(new ImageData(texture.render(pose),192,192),0,0)
    })
    fx('under',pen=>drawKalosEffects(pen,visit,kalosAnchors,true))
    visit.pets.forEach((pet,index)=>{const offset=visit.offset(index);pen.save();pen.globalAlpha=visit.opacityFor(index);pen.translate(Math.round(pet.x+offset.x+(pet.right?192:0)),Math.round(pet.y+offset.y));if(pet.right)pen.scale(-1,1);drawPetSprite(pen,kalosSprites[index],petSize);pen.restore()})
    fx('over',pen=>drawKalosEffects(pen,visit,kalosAnchors))
    status.textContent=`Kalos Guardians - ${visit.form} - ${visit.stage}`
  }
  const galarAnchors:GalarAnchors[]=[]
  const galarHits:number[]=[]
  if(life.galar.active){
    const visit=life.galar,forms:GalarForm[]=['zacian-crowned','zamazenta-crowned',visit.form]
    visit.pets.forEach((pet,index)=>{
      const id=FREE_GROUP_IDS.galar[index],hit=(divine?arceusContact(life.arceus,life.galarTargetIndex+index):bossContact(life.galarTargetIndex+index))||freeHit(id),pose=galarPose(visit,index,life.clock,hit+(index<2?visit.hit:0),divine&&life.arceus.stage==='assault'||ultraBoss&&ultra.stage==='ultra-assault'||freeAssault(id)),texture=galarTextures[forms[index]],offset=visit.offset(index),x=pet.x+offset.x,y=pet.y+offset.y
      const anchor=(kind:'mouth'|'tail'|'back')=>{const at=texture.anchor(pose,kind);return petPoint({x,y},at,petSize,pet.right)}
      galarAnchors.push({mouth:anchor('mouth'),tail:anchor('tail'),back:anchor('back')});galarHits.push(hit);freeMouth(id,anchor('mouth'))
      flashFree(galarSprites[index],id,freeHit(id));touch.identify(galarSprites[index],`galar-${index}`,forms[index]);galarSprites[index].getContext('2d')!.putImageData(new ImageData(texture.render(pose),192,192),0,0)
    })
    fx('under',pen=>drawGalarEffects(pen,visit,galarAnchors,true))
    visit.pets.forEach((pet,index)=>{const offset=visit.offset(index);pen.save();pen.globalAlpha=visit.opacityFor(index);pen.translate(pet.x+offset.x+96,pet.y+offset.y+96);const size=index===2?ETERNATUS_SCALE:1;pen.scale((pet.right?-1:1)*size,size);drawPetSprite(pen,galarSprites[index],petSize,-96,-96);pen.restore()})
    fx('over',pen=>drawGalarEffects(pen,visit,galarAnchors))
    status.textContent=`Galar Heroes - ${visit.form} - ${visit.stage}`
  }
  const avianAnchors:AvianAnchors[]=[]
  if(life.avian.active){
    const visit=life.avian,forms:AvianForm[]=['ho-oh','lugia',visit.form]
    visit.visiblePets.forEach((pet,index)=>{
      const id=FREE_GROUP_IDS.avian[index],hit=(divine?arceusContact(life.arceus,life.avianTargetIndex+index):bossContact(life.avianTargetIndex+index))||freeHit(id),pose=avianPose(visit,index,life.clock,hit,divine&&life.arceus.stage==='assault'||ultraBoss&&ultra.stage==='ultra-assault'||freeAssault(id)),texture=avianTextures[forms[index]],offset=visit.offset(index)
      const anchor=(kind:'mouth'|'hand')=>{const at=texture.anchor(pose,kind);return petPoint({x:pet.x+offset.x,y:pet.y+offset.y},at,petSize,pet.right)}
      flashFree(avianSprites[index],id,freeHit(id));touch.identify(avianSprites[index],`avian-${index}`,forms[index]);avianAnchors.push({mouth:anchor('mouth'),hand:anchor('hand')});freeMouth(id,anchor('mouth'));if(visit.held&&!freeAssault(id)&&!divine&&!ultraBoss)visitorLoop(avianSprites[index],forms[index],life.clock)
      else avianSprites[index].getContext('2d')!.putImageData(new ImageData(texture.render(pose),192,192),0,0)
    })
    fx('under',pen=>drawAvianEffects(pen,visit,avianAnchors,true))
    visit.visiblePets.forEach((pet,index)=>{const offset=visit.offset(index);pen.save();pen.globalAlpha=visit.opacityFor(index);pen.translate(pet.x+offset.x+(pet.right?192:0),pet.y+offset.y);if(pet.right)pen.scale(-1,1);drawPetSprite(pen,avianSprites[index],petSize);pen.restore()})
    fx('over',pen=>drawAvianEffects(pen,visit,avianAnchors))
  }
  document.querySelector<HTMLButtonElement>('#arena-avian')!.disabled=life.avian.active||divine||life.necrozma.active&&!ultraBoss
  Object.assign(canvas.dataset,{rainbowX:String(hoohRainbow(life.avian.width).x),rainbowY:String(hoohRainbow(life.avian.width).y),rainbowTop:String(hoohRainbow(life.avian.width).top),avianStage:life.avian.stage,avianElapsed:String(life.avian.elapsed),avianForm:life.avian.form,avianCount:String(life.avian.visiblePets.length),residentCount:'4',avianMewtwo:String(life.avian.hasMewtwo),avianWing:String(avianPose(life.avian,0,life.clock).wing),hoohScreenX:String(life.avian.hooh.x+life.avian.offset(0).x),lugiaOffsetY:String(life.avian.offset(1).y),hoohY:String(life.avian.hooh.y),lugiaY:String(life.avian.lugia.y),mewtwoY:String(life.avian.mewtwo.y)})
  const riderAnchors:AvianAnchors[]=[]
  if(life.rider.active){
    const visit=life.rider
    visit.pets.forEach((pet,index)=>{
      const texture=index===0?avianTextures[visit.mewtwoForm]:riderTextures[index===1?'terapagos-stellar':index===2?visit.form:'mega-heatran'],hit=(divine?arceusContact(life.arceus,life.riderTargetIndex+index):bossContact(life.riderTargetIndex+index))||freeHit(FREE_GROUP_IDS.rider[index]),pose=riderPose(visit,index===2?1:index===0?0:2,life.clock,hit),offset=visit.offset(index)
      const anchor=(kind:'mouth'|'hand')=>{const at=texture.anchor(pose,kind);return petPoint({x:pet.x+offset.x,y:pet.y+offset.y},at,petSize,pet.right)}
      flashFree(riderSprites[index],FREE_GROUP_IDS.rider[index],Math.max(index===0?visit.megaGlow:0,freeHit(FREE_GROUP_IDS.rider[index])));touch.identify(riderSprites[index],`rider-${index}`,index===0?visit.mewtwoForm:index===1?'terapagos-stellar':index===2?visit.form:'mega-heatran');riderAnchors.push({mouth:anchor('mouth'),hand:anchor('hand')});freeMouth(FREE_GROUP_IDS.rider[index],anchor('mouth'));if(visit.held&&!freeAssault(FREE_GROUP_IDS.rider[index])&&!divine&&!ultraBoss)visitorLoop(riderSprites[index],texture.form,life.clock)
      else riderSprites[index].getContext('2d')!.putImageData(new ImageData(texture.render(pose),192,192),0,0)
    })
    const psychic=Object.assign(Object.create(visit),{calyrex:visit.terapagos}) as typeof visit
    const mounted=Object.assign(Object.create(visit),{mewtwo:visit.heatran,offset:(i:number)=>visit.offset(i===0?3:2)}) as typeof visit
    fx('under',pen=>drawRiderEffects(pen,psychic,riderAnchors.slice(0,2),true,'psychic'));fx('under',pen=>drawRiderEffects(pen,mounted,[riderAnchors[3],riderAnchors[2]],true,'rider'));fx('under',pen=>drawStellarMagma(pen,visit,riderAnchors,true))
    visit.pets.forEach((pet,index)=>{const offset=visit.offset(index);pen.save();pen.globalAlpha=visit.opacity;pen.translate(pet.x+offset.x+(pet.right?192:0),pet.y+offset.y);if(pet.right)pen.scale(-1,1);drawPetSprite(pen,riderSprites[index],petSize);pen.restore()})
    fx('over',pen=>drawRiderEffects(pen,psychic,riderAnchors.slice(0,2),false,'psychic'));fx('over',pen=>drawRiderEffects(pen,mounted,[riderAnchors[3],riderAnchors[2]],false,'rider'));fx('over',pen=>drawStellarMagma(pen,visit,riderAnchors))
  }
  document.querySelector<HTMLButtonElement>('#arena-rider')!.disabled=life.rider.active||divine||life.necrozma.active&&!ultraBoss
  Object.assign(canvas.dataset,{riderStage:life.rider.stage,riderCount:String(life.rider.active?4:0),riderForm:life.rider.form,riderMewtwo:life.rider.mewtwoForm,riderElapsed:String(life.rider.elapsed),riderFrozen:String(life.rider.frozen),terapagosY:String(life.rider.terapagos.y),terapagosX:String(life.rider.terapagos.x+96),heatranX:String(life.rider.heatran.x+96),riderX:String(life.rider.calyrex.x+96),riderMewtwoX:String(life.rider.mewtwo.x+96),deoxysCoreY:String(life.deoxys.y+74.4)})
  const portalAnchors:EncounterAnchor[]=[]
  for(const visit of [life.hoopa,life.paradox]){
    if(!visit.active)continue
    const anchors:EncounterAnchor[]=[],baseIndex=visit.kind==='hoopa'?life.portalTargetIndex:life.paradoxTargetIndex
    visit.pets.forEach((pet,index)=>{
      const offset=visit.offset(index),form=visit.forms[index],size=(visit.kind==='hoopa'?.85:1)*petSize
      const mouth= form==='hoopa-unbound'?{x:84,y:71}:form.startsWith('mega-lat')?{x:70,y:70}:form==='koraidon'?{x:71,y:71}:{x:76,y:64}
      const at=(point:{x:number;y:number})=>({x:pet.x+offset.x+96+(pet.right?96-point.x:point.x-96)*size,y:pet.y+offset.y+88+(point.y-88)*size})
      anchors.push({body:at({x:96,y:88}),mouth:at(mouth)});freeMouth(FREE_GROUP_IDS[visit.kind][index],at(mouth),at({x:96,y:88}))
    })
    portalAnchors.push(...anchors);fx('under',pen=>drawPortalParadox(pen,visit,anchors,true))
    visit.pets.forEach((pet,index)=>{
      const offset=visit.offset(index),form=visit.forms[index],frame=Math.floor(life.clock/50)%160,size=(visit.kind==='hoopa'?.85:1)*petSize
      const hit=(divine?arceusContact(life.arceus,baseIndex+index):ultraBoss?bossContact(baseIndex+index):encounterContact(visit,index))||freeHit(FREE_GROUP_IDS[visit.kind][index])
      pen.save();pen.globalAlpha=visit.opacity;pen.translate(pet.x+offset.x+96,pet.y+offset.y+88);pen.scale(pet.right?-size:size,size);pen.rotate(hit*Math.sin(t*31)*.055)
      let sprite=portalSprites.get(form);if(!sprite){sprite=document.createElement('canvas');sprite.width=sprite.height=128;portalSprites.set(form,sprite)}
      const spriteContext=sprite.getContext('2d')!;spriteContext.clearRect(0,0,128,128);spriteContext.drawImage(portalImages[form],frame%16*128,Math.floor(frame/16)*128,128,128,0,0,128,128)
      flashFree(sprite,FREE_GROUP_IDS[visit.kind][index],freeHit(FREE_GROUP_IDS[visit.kind][index]));touch.identify(sprite,`${visit.kind}-${index}`,form);drawPetSprite(pen,sprite,1,-64,-64,64,64)
      if(hit){pen.globalCompositeOperation='screen';pen.globalAlpha*=hit*.45;pen.drawImage(portalImages[form],frame%16*128,Math.floor(frame/16)*128,128,128,-64,-64,128,128)}pen.restore()
    })
    fx('over',pen=>drawPortalParadox(pen,visit,anchors))
  }
  for(const kind of ['hoopa','paradox'] as const){const visit=life[kind];document.querySelector<HTMLButtonElement>(`#arena-${kind}`)!.disabled=visit.active||divine||life.necrozma.active&&!ultraBoss}
  Object.assign(canvas.dataset,{hoopaCount:String(life.hoopa.active?3:0),paradoxCount:String(life.paradox.active?2:0),hoopaStage:life.hoopa.stage,paradoxStage:life.paradox.stage,hoopaY:String(life.hoopa.pets[0].y),paradoxY:String(life.paradox.pets[0].y),koraidonX:String(life.paradox.pets[0].x+96),miraidonX:String(life.paradox.pets[1].x+96),portalFrame:String(Math.floor(life.clock/50)%160),portalFacingCorrect:String(!divine||[...life.hoopa.pets,...life.paradox.pets].every(pet=>pet.right===(pet.x+96<world.width/2)))})
  // Free skills are drawn once every pet on stage has its current anchors, residents and visitors alike.
  if(freeMode){phase=panorama?freeStagePhase(freeView,freeAnchors):drawFreeStage(pen,freeView,freeAnchors);status.textContent=`Auto · ${life.free.headline}`}
  const ultraAt={x:life.necrozma.actor.x+96,y:life.necrozma.actor.y+79.5+life.necrozma.heightOffset}
  const allVisitorAnchors=[...creationAnchors,...(shadowAnchors?[{mouth:shadowAnchors.mouth,hand:shadowAnchors.left,gem:shadowAnchors.right}]:[])]
  const attackOrigins=[rayAim,{x:deoxysLife.x+96,y:deoxysLife.y+75,color:'#f5a9ec'},waterMouth,fireMouth,...allVisitorAnchors.map(at=>at.mouth),...celestialAnchors,...unovaAnchors.map(at=>at.mouth),...kalosAnchors.map(at=>at.mouth),...galarAnchors.map(at=>at.mouth),...avianAnchors.map(at=>at.mouth),...riderAnchors.map(at=>at.mouth),...portalAnchors.map(at=>at.mouth)]
  if(ultraBoss){fx('over',pen=>drawUltraBattle(pen,ultra,ultraAt,attackOrigins.map(at=>({...at,surface:Math.max(at.y+35,189)})),world.width));status.textContent=`Ultra Necrozma boss - ${ultra.stage} - Light That Burns the Sky`}
  const shields=divine&&life.arceus.stage==='cast'&&life.arceus.skill==='judgment'?[{index:0,pet:life.ray,color:'#ffe18d',radius:54},...(life.unova.active?[{index:life.unovaTargetIndex+2,pet:life.unova.pets[2],color:'#baf6ff',radius:52}]:[]),...(life.kalos.active?[{index:life.kalosTargetIndex+2,pet:life.kalos.pets[2],color:'#9affb3',radius:56}]:[]),...(life.galar.active?[{index:life.galarTargetIndex+2,pet:life.galar.pets[2],color:'#ef94ff',radius:58}]:[]),...(life.rider.active?[{index:life.riderTargetIndex,pet:life.rider.mewtwo,color:'#d2a3ff',radius:49}]:[]),...(ultra.allied?[{index:life.ultraTargetIndex,pet:life.necrozma.actor,color:'#fff1a5',radius:57}]:[])].map(s=>({...s,radius:s.radius*petSize,x:s.pet.x+96,y:s.pet.y+85})):[]
  const shieldTarget=(at:{x:number;y:number;surface:number;water?:boolean},index:number)=>{const shield=shields.find(s=>s.index===index);return shield?{x:shield.x,y:shield.y-shield.radius,surface:shield.y-shield.radius+4}:at}
  if(divine){
    const pose=arceusPose(life.arceus.skill,life.arceus.stage==='cast'?life.arceus.castElapsed:life.arceus.elapsed,life.arceus.stage==='cast')
    divineSprite.getContext('2d')!.putImageData(new ImageData(divineTexture.render(pose),192,192),0,0)
    fx('under',pen=>drawArceusHalo(pen,life.arceus,world.width/2,false))
    pen.save();pen.globalAlpha=life.arceus.opacity;pen.imageSmoothingEnabled=false
    drawPetSprite(pen,divineSprite,petSize,world.width/2-96,7+life.arceus.heightOffset);pen.restore()
    fx('over',pen=>drawArceusHalo(pen,life.arceus,world.width/2,true))
    const visitors=allVisitorAnchors.map((at,index)=>{const pet=index===2?life.creation.giratina:index?life.creation.dialga:life.creation.palkia,shield=(index<2?life.creation.shields[index]:life.creation.shadowShield)&&life.arceus.skill==='judgment';return shield?index===2&&shadowCrown?{...shadowCrown,surface:shadowCrown.y+4}:{x:pet.x+96,y:pet.y+85-65*petSize,surface:pet.y+90-65*petSize}:{x:at.mouth.x,y:at.mouth.y,surface:at.mouth.y+55}})
    fx('over',pen=>drawArceusEffects(pen,life.arceus,world.width/2,world.width,[{x:rayAim.x,y:rayAim.y,surface:189},{x:deoxysLife.x+96,y:deoxysLife.y+75,surface:189},{x:kx+128,y:ky+94,surface:189,water:true},{x:gx+154,y:gy+80,surface:189},...visitors,...celestialAnchors.map(at=>({...at,surface:at.y+45})),...unovaAnchors.map(at=>({...at.mouth,surface:at.mouth.y+45})),...kalosAnchors.map(at=>({...at.mouth,surface:at.mouth.y+45})),...galarAnchors.map(at=>({...at.mouth,surface:at.mouth.y+45})),...avianAnchors.map(at=>({...at.mouth,surface:at.mouth.y+45})),...riderAnchors.map(at=>({...at.mouth,surface:at.mouth.y+45})),...portalAnchors.map(at=>({...at.body,surface:at.body.y+40})),...(ultra.allied?[{...ultraAt,surface:ultraAt.y+45}]:[])].map(shieldTarget),[rayAim,{x:deoxysLife.x+96,y:deoxysLife.y+75},waterMouth,fireMouth,...allVisitorAnchors.map(at=>at.mouth),...celestialAnchors,...unovaAnchors.map((at,i)=>({...at.mouth,color:i===0?'#6ceaff':i===1?'#5dbfff':'#bcf1ff'})),...kalosAnchors.map((at,i)=>({...at.mouth,color:i===0?'#a9faff':i===1?'#ff95c9':life.kalos.mega?'#d99cff':'#98ffab'})),...galarAnchors.map((at,i)=>({...at.mouth,color:i===0?'#94eeff':i===1?'#ffc59a':'#f99ad8'})),...avianAnchors.map((at,i)=>({...at.mouth,color:['#ffc56d','#b5ffe9','#d8a3ff'][i]})),...riderAnchors.map((at,i)=>({...at.mouth,color:i===0?'#d8a3ff':i===1?'#c2ffff':i===3?'#ffc25b':life.rider.form==='calyrex-ice-rider'?'#c1f7ff':'#bf6cff'})),...portalAnchors.map(at=>({...at.mouth,color:'#d3b0ff'})),...(ultra.allied?[{...ultraAt,color:'#ffe48c'}]:[])]))
    for(const shield of shields)fx('over',pen=>{
      pen.save();const hit=arceusContact(life.arceus,shield.index);pen.globalAlpha=.7+hit*.3;pen.fillStyle=shield.color
      for(let ring=0;ring<2;ring++)for(let i=0;i<120;i++){const a=i*Math.PI/60,r=shield.radius+ring*3;pen.fillRect(Math.round(shield.x+Math.cos(a)*r),Math.round(shield.y+Math.sin(a)*r),2,2)}
      pen.globalAlpha=.12+hit*.2;pen.beginPath();pen.arc(shield.x,shield.y,shield.radius,0,Math.PI*2);pen.fill();pen.restore()
    })
    if(ultra.allied){const dx=ultraAt.x-world.width/2,dy=ultraAt.y-99,d=Math.max(1,Math.hypot(dx,dy));fx('over',pen=>drawUltraBattle(pen,ultra,ultraAt,[],world.width,{elapsed:life.arceus.elapsed,target:{x:world.width/2+dx/d*45,y:99+dy/d*45},power:life.arceus.stage==='assault'?arceusAssaultPower(life.arceus.elapsed):0,charge:life.arceus.stage==='arrival'||life.arceus.stage==='awe'?Math.min(1,life.arceus.elapsed/4200):0}))}
    status.textContent=`Arceus · ${life.arceus.stage==='cast'?life.arceus.skill:life.arceus.stage} · The nearby pets brace in awe`
  }
  Object.assign(canvas.dataset,{judgmentShields:String(shields.length),rayFacing:String(life.ray.right),mewtwoFacing:String(life.rider.mewtwo.right),arceusFacingCorrect:String(!divine||facingPets.every(pet=>pet.right===(pet.x+(pet===life.kyogre?128:pet===life.groudon?154:96)<world.width/2)))})
  status.textContent += ` · Deoxys: ${deoxysLife.form} / ${deoxysLife.state}`
  const shot=paired?life.airDuel.shot:deoxys.projectile
  Object.assign(canvas.dataset,{ultraBoss:String(ultraBoss),ultraAllied:String(ultra.allied),ultraStage:ultra.stage,ultraElapsed:String(ultra.elapsed),ultraAssaultTargets:String(ultraBoss?attackOrigins.length:0),ultraHit:String(bossContact(0)),ultraX:String(life.necrozma.actor.x),ultraY:String(life.necrozma.actor.y),ultraScale:String(ULTRA_SCALE),ultraRight:String(divine?life.necrozma.actor.right:true),eternatusScale:String(ETERNATUS_SCALE),ultraJudgmentHit:String(ultra.allied?arceusContact(life.arceus,life.ultraTargetIndex):0),necrozmaStage:life.necrozma.stage,necrozmaForm:life.necrozma.form,necrozmaElapsed:String(life.necrozma.elapsed),necrozmaOpacity:String(life.necrozma.opacity),lunalaVisible:String(life.necrozma.active?life.necrozma.host('lunala',life.sunMoon.lunala).opacity:life.sunMoon.opacity),solgaleoVisible:String(life.necrozma.active?life.necrozma.host('solgaleo',life.sunMoon.solgaleo).opacity:life.sunMoon.opacity)})
  Object.assign(canvas.dataset,{celestialStage:life.sunMoon.stage,celestialElapsed:String(life.sunMoon.elapsed),celestialOpacity:String(life.sunMoon.opacity),celestialCount:String(life.sunMoon.active?2:0),celestialFrontX:String(celestialFront?.x??''),celestialFrontY:String(celestialFront?.y??''),rayScale:String(RAY_SCALE),deoxysScale:String(DEOXYS_SCALE),airFinale:life.airDuel.finale,deoxysShield:String(life.airDuel.shieldActive),deoxysOpacity:String(paired?life.airDuel.deoxysOpacity:1),arceusStage:life.arceus.stage,arceusSkill:life.arceus.skill,arceusElapsed:String(life.arceus.elapsed),arceusX:String(world.width/2),arceusY:String(7+life.arceus.heightOffset),arceusPlates:String(divine?18:0),arceusShield:String(life.arceus.stage==='assault'),fright:String(fright),divineGroundHit:String(divineGroundHit),fireHit:String(fireHit),rayHit:String(rayHit),deoxysHit:String(deoxysHit),jetTop:String(gy+groudonMouth(groudon.pose()).y),vortexHit:String(vortexHit),bladesHit:String(bladesHit),thunderHit:String(thunderHit),thunderElapsed:String(kyogre.elapsed),waterHit:String(waterHit),groundEffect,fireMouthX:String(fireMouth.x),fireMouthY:String(fireMouth.y),waterMouthX:String(waterMouth.x),waterMouthY:String(waterMouth.y),rayAimX:String(rayAim.x),rayAimY:String(rayAim.y),shotTargetX:shot.target?String(shot.target.x):'',shotTargetY:shot.target?String(shot.target.y):'',airElapsed:String(life.airDuel.elapsed),deoxys:deoxysLife.form,deoxysState:deoxysLife.state,deoxysY:String(deoxysLife.y),groundState:life.groundState,groundTurn:String(life.groundTurn),groundElapsed:String(life.groundElapsed),airStage:life.airDuel.stage,airTurn:String(life.airDuel.turn),deoxysX:String(deoxysLife.x)})
  document.querySelector<HTMLButtonElement>('#arena-all')!.disabled = divine||life.summoningAll
  document.querySelector<HTMLButtonElement>('#arena-summon')!.disabled = divine
  document.querySelector<HTMLButtonElement>('#arena-creation')!.disabled = divine||life.creation.active||life.necrozma.active&&!ultra.active
  originButton.disabled = !originAtlases || divine || life.creation.active || life.necrozma.active
  Object.assign(canvas.dataset,{lunalaFold:String(celestialPose('lunala',life.sunMoon).fold),solgaleoMane:String(celestialPose('solgaleo',life.sunMoon).mane),lunalaX:String(life.sunMoon.lunala.x),solgaleoX:String(life.sunMoon.solgaleo.x),lunalaY:String(life.sunMoon.lunala.y),lunalaHit:String(celestialHits[0]),solgaleoHit:String(celestialHits[1])})
  document.querySelector<HTMLButtonElement>('#arena-unova')!.disabled=life.unova.active||divine||life.necrozma.active&&!ultraBoss
  Object.assign(canvas.dataset,{unovaStage:life.unova.stage,unovaElapsed:String(life.unova.elapsed),unovaForm:life.unova.form,unovaWhite:String(life.unova.white),unovaCount:String(life.unova.active?3:0),unovaHostOpacity:String(life.unova.opacityFor(life.unova.white?0:1)),unovaKyuremOpacity:String(life.unova.opacityFor(2)),unovaKyuremY:String(life.unova.kyurem.y),unovaKyuremHit:String(unovaHits[2]??0),unovaMissiles:String(life.unova.stage==='missile-fire'?4:0)})
  document.querySelector<HTMLButtonElement>('#arena-kalos')!.disabled=life.kalos.active||divine||life.necrozma.active&&!ultraBoss
  document.querySelector<HTMLButtonElement>('#arena-galar')!.disabled=life.galar.active||divine||life.necrozma.active&&!ultraBoss
  Object.assign(canvas.dataset,{kalosStage:life.kalos.stage,kalosElapsed:String(life.kalos.elapsed),kalosForm:life.kalos.form,kalosCount:String(life.kalos.active?3:0),kalosGuardianOpacity:String(life.kalos.opacityFor(2)),kalosHit:String(kalosHits[2]??0)})
  Object.assign(canvas.dataset,{galarStage:life.galar.stage,galarElapsed:String(life.galar.elapsed),galarForm:life.galar.form,galarCount:String(life.galar.active?3:0),galarEnemyOpacity:String(life.galar.opacityFor(2)),galarHit:String(galarHits[2]??0)})
  const backdrops=celestialBackdrops(life.sunMoon,{width:world.width,top:224-world.height})
  Object.assign(canvas.dataset,{skyTop:String(224-world.height),worldWidth:String(world.width),sunBackdropX:String(backdrops.sun.x),sunBackdropY:String(backdrops.sun.y),moonBackdropX:String(backdrops.moon.x),moonBackdropY:String(backdrops.moon.y)})
  Object.assign(canvas.dataset,{creationStage:life.creation.stage,creationElapsed:String(life.creation.elapsed),creationOpacity:String(life.creation.opacity),creationRift:String(life.creation.riftVisible),riftX:String(creationRift?.[0]?.x??''),riftY:String(creationRift?.[0]?.y??''),riftCount:String(life.creation.riftVisible?creationRift?.length??0:0),riftRightX:String(creationRift?.[1]?.x??''),riftRightY:String(creationRift?.[1]?.y??''),visitorCount:String(life.creation.active?(life.creation.trio?3:2):0),judgmentTargets:String(life.ultraTargetIndex+(ultra.allied?1:0)),palkiaHit:String(creationHits[0]),dialgaHit:String(creationHits[1]),palkiaX:String(life.creation.palkia.x),dialgaX:String(life.creation.dialga.x),assaultPower:String(divine&&life.arceus.stage==='assault'?arceusAssaultPower(life.arceus.elapsed):0),giratinaShield:String(shadowProtected),shadowClashes:String(shadowAnchors&&life.creation.stage.endsWith('fire')&&life.creation.phaseProgress>=(life.creation.stage.startsWith('signature')?.5:.42)?2:0),giratinaActive:String(life.creation.active&&life.creation.trio),giratinaY:String(life.creation.giratina.y+giratinaHeight(life.creation)),giratinaHit:String(arceusContact(life.arceus,6)||bossContact(6,true)||shadowHits.body),residentDuel:String(paired),extraSky:String(extraSky),sceneScale:String(scale),palkiaOrdinary:life.creation.ordinary,palkiaShield:String((divine&&life.arceus.stage==='cast'||ultraFire)&&life.creation.shields[0]),dialgaShield:String((divine&&life.arceus.stage==='cast'||ultraFire)&&life.creation.shields[1]),rayScreenX:String((life.ray.x+96)*scale),deoxysScreenX:String((life.deoxys.x+96)*scale),kyogreScreenX:String((life.kyogre.x+128)*scale),groundScreenX:String((life.groudon.x+154)*scale)})
  pen.restore()
  if(!panorama)touch.draw(pen,world.width,world.height)
  /**
   * Free skills over the enlarged panorama pets: each skill leaves the enlarged caster's mouth, lands on
   * the enlarged target and is drawn at the caster's own enlargement, above the bodies.
   */
  const drawPanoramaFree=():void=>{
    const lift=world.height-224
    const moved=(id:FreeId)=>{const image=freeSprites.get(id);return image?touch.projection(image):undefined}
    const grow=(id:FreeId)=>{const m=moved(id);return m?Math.max(1,Math.sqrt(Math.abs(m.a*m.d-m.b*m.c))):1}
    const place=(id:FreeId,point:{x:number;y:number})=>{const m=moved(id);if(!m)return point;const at=new DOMPoint(point.x,point.y+lift).matrixTransform(m);return {x:at.x,y:at.y-lift}}
    const shown={} as Record<FreeId,FreeAnchor>
    for(const [id,anchor] of Object.entries(freeAnchors) as [FreeId,FreeAnchor][])shown[id]={mouth:place(id,anchor.mouth),body:place(id,anchor.body)}
    const view=freeViewOf(shown,panoramaClashSpots,(id,x)=>place(id,{x,y:189}).y)
    ctx.save();ctx.setTransform(scale,0,0,scale,sceneLeft,sceneTop+lift*scale);ctx.imageSmoothingEnabled=false
    drawFreeStage(ctx,view,shown,grow,true)
    // Kyogre's water skills keep their own renderer, enlarged the same way.
    const water=view('kyogre'),aim=water&&freeAim(water)
    if(water&&aim&&ownRenderer(water.cast.skill.id)){
      const mouth=place('kyogre',waterMouth),surface=place('kyogre',{x:waterMouth.x,y:189}).y
      drawSized(ctx,grow('kyogre'),at=>{const from=at(mouth),to=at(aim),hit=at(water.target);drawKyogreEffects(ctx,kyogre.action,kp,kyogre.elapsed,from,life.kyogre.right,Math.max(1,Math.abs(to.x-from.x)),surface/grow('kyogre'),to.x,hit,hit,{pulseTop:to.y,stormLeft:0})})
    }
    ctx.restore()
    const live=new Set([...life.free.casts.map(cast=>Math.min(cast.id,cast.partner??cast.id)),...life.free.clashes.map(clash=>clash.id)])
    for(const key of panoramaClashSpots.keys())if(!live.has(key))panoramaClashSpots.delete(key)
  }
  ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.imageSmoothingEnabled = false
  const sceneLeft=(canvas.width-world.width*scale)/2,sceneTop=(canvas.height-world.height*scale)/2
  ctx.drawImage(world, sceneLeft, sceneTop, world.width * scale, world.height * scale)
  if(panorama){
    const skills=phase!=='idle'||(life.state!=='roam'&&life.state!=='rest')||life.residentDuel||life.arceus.active||life.necrozma.active||life.summoningAll||(mode==='play'&&life.free.engaged)
    // Authored cinematics follow the enlarged pets: behind them first, then over them.
    let warp:PanoramaWarp|undefined
    const authored=(layer:'under'|'over')=>{if(!authoredEffects.size)return;warp??=new PanoramaWarp(touch.warp(),{top:-sceneTop/scale,bottom:(canvas.height-sceneTop)/scale});authoredEffects.replay(ctx,layer,warp,[scale,0,0,scale,sceneLeft,sceneTop])}
    touch.presentPanorama(ctx,canvas.width,canvas.height,petZoom/100,{left:sceneLeft,top:sceneTop,scale},advancePanorama(skills||life.mode!=='rest'),magnify,()=>authored('under'))
    authored('over')
    if(freeMode)drawPanoramaFree()
    touch.draw(ctx,canvas.width,canvas.height)
  }
  canvas.dataset.petZoom=String(petZoom)
  Object.assign(canvas.dataset,{freeRoster:String(life.free.roster.length),freeVisitors:life.freeMembers().map(member=>member.id).join(','),freeCasts:String(freeMode?life.free.casts.length:0),freeHeadline:freeMode?life.free.headline:'',freeStats:JSON.stringify(life.free.stats),deoxysAimX:String(deoxysAim.x),deoxysAimY:String(deoxysAim.y)})
  Object.assign(canvas.dataset, { ready: 'true', mode, phase, elapsed: String(life.clock), ray: ray.action, groudon: groudon.action, state: life.state, rayX: String(rx), groundX: String(gx), rayY: String(ry), groundY: String(gy), worldWidth: String(world.width), coast: String(life.coast), kyogre:kyogre.action, kyogreX:String(kx), opponent:life.opponent })
  } finally {facingPets.forEach((pet,index)=>{pet.right=originalFacing[index]})}
}
const zoomOut=document.querySelector<HTMLButtonElement>('#arena-zoom-out')!,zoomIn=document.querySelector<HTMLButtonElement>('#arena-zoom-in')!,zoomReset=document.querySelector<HTMLButtonElement>('#arena-zoom-reset')!
function setPetZoom(value:number):void{
  petZoom=Math.max(50,Math.min(150,value));zoomReset.textContent=`${petZoom}%`;zoomOut.disabled=petZoom===50;zoomIn.disabled=petZoom===150;draw()
}
zoomOut.addEventListener('click',()=>setPetZoom(petZoom-10))
zoomIn.addEventListener('click',()=>setPetZoom(petZoom+10))
zoomReset.addEventListener('click',()=>setPetZoom(100))
const desktopButton=document.querySelector<HTMLButtonElement>('#arena-desktop')!
desktopButton.addEventListener('click',()=>{
 if(touch.away.size){api?.postMessage({type:'desktop-return-all'});return}
 touch.portal=!touch.portal;desktopButton.setAttribute('aria-pressed',String(touch.portal));interaction.textContent=touch.portal?'Touch a pet to send it through the desktop portal':'';draw()
})
window.addEventListener('message',(event:MessageEvent<unknown>)=>{
 const m=event.data as {type?:unknown;ids?:unknown;message?:unknown}|null
 if(m?.type==='desktop-state'){const ids=desktopIds(m.ids);if(!ids)return;const returning=touch.away.size>0;touch.setAway(ids);if(returning&&!ids.length){touch.portal=false;desktopButton.setAttribute('aria-pressed','false')}desktopPending=false;desktopButton.textContent=ids.length?`Return (${ids.length})`:'Desktop';if(ids.length||returning)interaction.textContent=ids.length?'Desktop visit · Arena keeps running. Drag pets into the desktop portal to return.':'Welcome back!';draw()}
 if(m?.type==='desktop-error'){desktopPending=false;interaction.textContent=typeof m.message==='string'?m.message.slice(0,240):'Desktop could not start. Try again.';draw()}
})
function pointerAt(event:PointerEvent){const rect=canvas.getBoundingClientRect(),at={x:event.clientX-rect.left,y:event.clientY-rect.top};return panorama?(at.x>=0&&at.x<rect.width&&at.y>=0&&at.y<rect.height?at:undefined):worldPointer(at,rect,world)}
function touchFloor(){return panorama?canvas.height*.86:world.height-35}
function touchCoast(){return panorama?canvas.width*208/480:life.coast}
let stroke:{id:number;at:{x:number;y:number};start:{x:number;y:number};client:{x:number;y:number};pet?:ReturnType<WorldTouch['transfer']>}|undefined
function sendDesktop(pet:NonNullable<ReturnType<WorldTouch['transfer']>>):void{
 if(desktopPending)return
 if(!api){interaction.textContent='Open this Arena in VS Code to use the desktop portal';return}
 desktopPending=true;api.postMessage({type:'desktop-transfer',pet});interaction.textContent='Opening the desktop portal…'
}
canvas.addEventListener('pointerdown',event=>{
 if(event.button!==0||desktopPending||stroke)return
 const at=pointerAt(event);if(!at)return
 canvas.focus();canvas.setPointerCapture(event.pointerId)
 const body=touch.hit(at)
 if(body&&randomMode)randomWorld?.social.touch(body.id)
 stroke={id:event.pointerId,at,start:at,client:{x:event.clientX,y:event.clientY},pet:body?touch.transfer(body.id):undefined}
 if(touch.portal&&body&&!desktopPending){
  if(stroke.pet)sendDesktop(stroke.pet)
 }else touch.touch(at,touchCoast(),touchFloor())
 draw()
})
canvas.addEventListener('pointermove',event=>{
 const rect=canvas.getBoundingClientRect(),at=pointerAt(event)
 if(stroke?.id===event.pointerId&&stroke.pet&&!desktopPending){
  const moved=Math.hypot(event.clientX-stroke.client.x,event.clientY-stroke.client.y)
  if(moved>24&&!touch.drag)touch.startDrag(stroke.pet.id,stroke.start)
  if(touch.drag){
   const scale=panorama?1:Math.min(rect.width/480,rect.height/world.height)
   touch.drag.at={x:stroke.start.x+(event.clientX-stroke.client.x)/scale,y:stroke.start.y+(event.clientY-stroke.client.y)/scale}
   canvas.style.cursor='grabbing';interaction.textContent='Drag to the edge to visit the desktop. Release inside to stay.'
   if(event.clientX<=rect.left+8||event.clientX>=rect.right-8||event.clientY<=rect.top+8||event.clientY>=rect.bottom-8){const pet=stroke.pet;touch.endDrag();stroke=undefined;sendDesktop(pet)}
   draw();return
  }
 }
 if(!at)return
 canvas.style.cursor=touch.hit(at)?(touch.portal?'alias':'grab'):'crosshair'
 if(stroke?.id===event.pointerId&&Math.hypot(at.x-stroke.at.x,at.y-stroke.at.y)>5){touch.touch(at,touchCoast(),touchFloor(),true);stroke.at=at;draw()}
})
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,event=>{
 const pointerId=(event as PointerEvent).pointerId
 if(stroke?.id!==pointerId)return
 if(touch.drag){touch.endDrag();interaction.textContent='Pet stays in Arena. Drag to an edge to visit the desktop.'}
 stroke=undefined;if(canvas.hasPointerCapture(pointerId))canvas.releasePointerCapture(pointerId);draw()
})
window.addEventListener('blur',()=>{touch.endDrag();stroke=undefined;draw()})
canvas.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();touch.selectFirst();draw()}})
const summons=document.querySelector<HTMLDivElement>('#arena-summons')!,summonMenu=document.querySelector<HTMLButtonElement>('#arena-summon-menu')!
const hud=document.querySelector<HTMLElement>('#arena-hud')!
new ResizeObserver(()=>document.documentElement.style.setProperty('--hud-height',hud.offsetHeight+'px')).observe(hud)
const options=document.querySelector<HTMLButtonElement>('#arena-options')!
const controls=document.querySelector<HTMLElement>('#arena-controls')!
function showTools(open:boolean,restore=false){
  controls.hidden=!open
  options.setAttribute('aria-expanded',String(open))
  if(open)controls.querySelector<HTMLButtonElement>('button[aria-pressed=true]')?.focus()
  else {closeSummons();if(restore)options.focus()}
}
options.addEventListener('click',()=>showTools(controls.hidden))
document.addEventListener('pointerdown',e=>{
  if(!controls.hidden&&!controls.contains(e.target as Node)&&!options.contains(e.target as Node))showTools(false)
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!controls.hidden&&summons.hidden){e.preventDefault();showTools(false,true)}
})
controls.addEventListener('click',e=>{
  if(e.isTrusted&&(e.target as HTMLElement).closest('button[data-mode],#arena-summons button,#arena-desktop'))showTools(false,true)
})
function closeSummons(restoreFocus=false):void{summons.hidden=true;summonMenu.setAttribute('aria-expanded','false');if(restoreFocus)summonMenu.focus()}
summonMenu.addEventListener('click',()=>{const open=summons.hidden;summons.hidden=!open;summonMenu.setAttribute('aria-expanded',String(open));if(open)summons.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()})
summons.addEventListener('click',event=>{
  if(randomMode&&(event.target as HTMLElement).closest('button')){
    document.querySelector<HTMLButtonElement>('button[data-mode=play]')!.click()
  }
},true)
summons.addEventListener('click',event=>{if((event.target as HTMLElement).closest('button'))closeSummons(true)})
document.addEventListener('pointerdown',event=>{if(!summons.contains(event.target as Node)&&!summonMenu.contains(event.target as Node))closeSummons()})
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!summons.hidden){closeSummons(true);event.preventDefault()}})

document.querySelectorAll<HTMLButtonElement>('button[data-mode]').forEach(button => button.addEventListener('click', () => {
  if(button.dataset.mode==='random'||button.dataset.mode==='shrine'){randomMode=true;if(randomWorld)randomWorld.shrine=button.dataset.mode==='shrine';document.querySelectorAll('button[data-mode]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));draw();return}
  const mode = button.dataset.mode; if (mode !== 'play' && mode !== 'duel' && mode !== 'rest') return
  randomMode=false
  life.select(mode as ArenaMode); actions()
  document.querySelectorAll('button[data-mode]').forEach(item => item.setAttribute('aria-pressed', String(item === button))); draw()
}))
document.querySelector<HTMLButtonElement>('#arena-all')!.addEventListener('click',()=>{
  if(!life.summonAll())return
  actions()
  document.querySelectorAll<HTMLButtonElement>('button[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===life.mode)))
  draw()
})
document.querySelector<HTMLButtonElement>('#arena-summon')!.addEventListener('click', () => {
  if (!life.summonArceus()) return
  actions()
  document.querySelectorAll<HTMLButtonElement>('button[data-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === life.mode)))
  draw()
})
function summonCreation(origin = false): void {
  if(!life.summonCreation(undefined, origin))return
  actions()
  document.querySelectorAll<HTMLButtonElement>('button[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===life.mode)))
  draw()
}
document.querySelector<HTMLButtonElement>('#arena-creation')!.addEventListener('click',()=>summonCreation())
originButton.addEventListener('click',()=>{ if (originAtlases) summonCreation(true) })
document.querySelector('#arena-celestial')!.addEventListener('click',()=>{if(!life.summonSunMoon())return;actions();document.querySelectorAll<HTMLButtonElement>('button[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===life.mode)));draw()})
document.querySelector('#arena-kalos')!.addEventListener('click',()=>{if(life.summonKalos()){document.querySelectorAll<HTMLButtonElement>('button[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode==='play')));actions();draw()}})
document.querySelector<HTMLButtonElement>('#arena-rider')!.addEventListener('click',()=>{life.summonRider();actions();draw()});
 document.querySelector('#arena-avian')!.addEventListener('click',()=>{if(!life.summonAvian())return;actions();document.querySelectorAll<HTMLButtonElement>('button[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===life.mode)));draw()})
document.querySelector('#arena-galar')!.addEventListener('click',()=>{if(life.summonGalar()){document.querySelectorAll<HTMLButtonElement>('button[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode==='play')));actions();draw()}})
document.querySelector('#arena-unova')!.addEventListener('click',()=>{if(!life.summonUnova())return;actions();document.querySelectorAll<HTMLButtonElement>('button[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===life.mode)));draw()})
document.querySelector('#arena-necrozma')!.addEventListener('click',()=>{if(!life.summonNecrozma())return;actions();document.querySelectorAll<HTMLButtonElement>('button[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===life.mode)));draw()})
document.querySelector('#arena-ultra')!.addEventListener('click',()=>{if(!life.summonUltra())return;actions();document.querySelectorAll<HTMLButtonElement>('button[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===life.mode)));draw()})
for(const kind of ['hoopa','paradox'] as const)document.querySelector(`#arena-${kind}`)!.addEventListener('click',()=>{if(!life.summonPortal(kind))return;actions();document.querySelectorAll<HTMLButtonElement>('button[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===life.mode)));draw()})
widePanel.addEventListener('change',draw)
new ResizeObserver(draw).observe(canvas)
async function load(): Promise<void> {
  await deoxys.load()
  const originBase = Object.fromEntries(ORIGIN_PETS.map(pet => [pet, document.querySelector<HTMLImageElement>(`#arena-${pet}`)!])) as Record<typeof ORIGIN_PETS[number], HTMLImageElement>
  void loadOriginAtlases(originBase).then(atlases => { originAtlases = atlases; draw() }).catch(() => {
    originButton.title = 'Origin Trio sprites could not load. Reinstall the extension to restore them.'
  })
  const images = ['#arena-ray', '#arena-groudon', '#arena-kyogre','#arena-arceus','#arena-palkia','#arena-dialga','#arena-giratina','#arena-lunala','#arena-solgaleo',...['normal','dawn','dusk','ultra'].map(form=>`#arena-necrozma-${form}`),...UNOVA_FORMS.map(form=>`#arena-${form}`),...KALOS_FORMS.map(form=>`#arena-${form}`),...GALAR_FORMS.map(form=>`#arena-${form}`),...AVIAN_FORMS.map(form=>`#arena-${form}`),...RIDER_FORMS.map(form=>`#arena-${form}`),...PORTAL_FORMS.map(form=>`#arena-${form}`)].map(id => document.querySelector<HTMLImageElement>(id)!)
  await Promise.all(images.map(image => image.complete && image.naturalWidth ? Promise.resolve() : new Promise<void>((resolve, reject) => { image.addEventListener('load', () => resolve(), { once: true }); image.addEventListener('error', reject, { once: true }) })))
  randomWorld=new RandomWorld(images.concat(DEOXYS_FORMS.map(form=>document.querySelector<HTMLImageElement>(`#arena-deoxys-${form}`)!)))
  randomWorld.shrine=document.querySelector('button[data-mode=shrine]')?.getAttribute('aria-pressed')==='true'
  const source = document.createElement('canvas'); source.width = source.height = 128; const context = source.getContext('2d')!
  const data = images.map(image => { context.clearRect(0, 0, 128, 128); context.drawImage(image, 0, 0, 128, 128, 0, 0, 128, 128); return context.getImageData(0, 0, 128, 128).data })
  rayTexture = new MegaTexture(data[0]); groundTexture = new GroudonTexture(data[1]); seaTexture = new KyogreTexture(data[2]); divineTexture=new ArceusTexture(data[3]); creationTextures=[new CreationTexture('palkia',data[4]),new CreationTexture('dialga',data[5])]; shadowTexture=new GiratinaTexture(data[6]);celestialTextures=[new CelestialTexture('lunala',data[7]),new CelestialTexture('solgaleo',data[8])];necrozmaTextures=Object.fromEntries((['normal','dawn','dusk','ultra'] as const).map((form,i)=>[form,new NecrozmaTexture(form,data[9+i])])) as Record<NecrozmaForm,NecrozmaTexture>;unovaTextures=Object.fromEntries(UNOVA_FORMS.map((form,i)=>[form,new UnovaTexture(form,data[13+i])])) as Record<UnovaForm,UnovaTexture>;kalosTextures=Object.fromEntries(KALOS_FORMS.map((form,i)=>[form,new KalosTexture(form,data[18+i])])) as Record<KalosForm,KalosTexture>;galarTextures=Object.fromEntries(GALAR_FORMS.map((form,i)=>[form,new GalarTexture(form,data[22+i])])) as Record<GalarForm,GalarTexture>;avianTextures=Object.fromEntries(AVIAN_FORMS.map((form,i)=>[form,new AvianTexture(form,data[26+i])])) as Record<AvianForm,AvianTexture>;riderTextures=Object.fromEntries(RIDER_FORMS.map((form,i)=>[form,new AvianTexture(form,data[26+AVIAN_FORMS.length+i])])) as Record<RiderForm,AvianTexture>;portalImages=Object.fromEntries(PORTAL_FORMS.map(form=>[form,document.querySelector<HTMLImageElement>(`#arena-${form}`)!])) as Record<PortalForm,HTMLImageElement>;ready = true; actions(); draw()
}
void load().catch(() => { status.textContent = 'Unable to load sprites. Reinstall the extension.' })
function tick(now: number): void {
  renderUsage()
  const delta = last ? Math.max(0, Math.min(100, now - last)) : 0; last = now
  if (ready && !document.hidden) {
    touch.advance(delta)
    if(randomMode&&!touch.drag)randomWorld?.advance(delta,touch.away,id=>touch.retire(id))
    if(!randomMode&&!touch.drag){
    life.advance(delta); actions()
    // Auto keeps the tall sky all the time, so arrivals never zoom the stage or move the pets already there.
    const sky=life.mode==='play'||life.necrozma.active||life.galar.active||life.kalos.active||life.unova.active||life.sunMoon.active||life.creation.active||life.hoopa.active?360:160
    extraSky=skySettled?extraSky+(sky-extraSky)*(1-Math.exp(-delta/300)):sky;skySettled=true
    // Attacks finish once per turn; breathing and roaming motions keep looping.
    ray.advance(life.state === 'duel'||life.residentDuel&&life.airDuel.stage==='fight' ? Math.max(0, Math.min(delta, MEGA_DURATION[ray.action] - 1 - ray.elapsed)) : delta, false)
    kyogre.advance((life.residentDuel?life.groundState==='fight':life.state==='duel'&&life.opponent==='kyogre') ? Math.max(0, Math.min(delta, KYOGRE_DURATION[kyogre.action]-1-kyogre.elapsed)) : delta,false)
    groudon.advance((life.residentDuel?life.groundState==='fight':life.state==='duel') ? Math.max(0, Math.min(delta, GROUDON_DURATION[groudon.action] - 1 - groudon.elapsed)) : delta, false)
    }
    if (now - paint >= 50) { paint = now; draw() }
  }
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)

