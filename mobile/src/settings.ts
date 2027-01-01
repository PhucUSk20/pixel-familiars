import {SEASON_CHOICES,SOUL_STYLES,type SeasonChoice,type SoulStyle} from '../../extensions/codex/world3d/choices'
import {modes as qualities,type Graphics} from '../../extensions/codex/world3d/graphics'
import {channelKeys,channels,isBell,isMode,type BellMode,type Levels,type Mode} from '../../extensions/codex/spark-mix'
import {readHiddenPets,readResidents} from '../../extensions/codex/hidden-pets'
import type {World3D} from '../../extensions/codex/world3d'

/** The same choices as in VS Code, kept on this phone. */
export type Settings={
  graphics:Graphics
  size:number;aura:number;hidden:string[];residents:string[]
  season:SeasonChoice;glitter:boolean;festivals:boolean;ancients:boolean;disasters:boolean;ruins:boolean;signs:boolean;wills:boolean
  roam:boolean;through:boolean;spin:boolean
  style:SoulStyle;spirits:number;spiritSize:number
  sound:boolean;mode:Mode;bells:BellMode;petSound:boolean;mix:Record<keyof typeof channels,number>
  reactions:boolean;notices:boolean;asks:boolean;vibrate:boolean;background:boolean
  system:boolean;codex:boolean;claude:boolean;gemini:boolean
  tools:boolean
}
const KEY='spark-phone-settings'
const usual=():Settings=>({
  graphics:'cinematic',size:100,aura:100,hidden:[],residents:[],
  season:'calendar',glitter:true,festivals:true,ancients:true,disasters:true,ruins:true,signs:true,wills:true,
  roam:false,through:false,spin:false,style:'mixed',spirits:100,spiritSize:100,
  sound:false,mode:'living',bells:'all',petSound:true,mix:Object.fromEntries(channelKeys.map(key=>[key,channels[key][2]])) as Settings['mix'],
  reactions:true,notices:true,asks:true,vibrate:true,background:false,
  system:true,codex:true,claude:true,gemini:true,tools:false,
})
/** The smallest and largest value, and the step between them. */
export const RANGES={size:[50,180,5],aura:[0,150,10],spirits:[0,200,25],spiritSize:[60,200,10]} as const

/** Takes only what is valid. Everything else stays as usual. */
export function readSettings(value:unknown):Settings{
  const out=usual(),raw=value&&typeof value==='object'?value as Record<string,unknown>:{}
  for(const key of Object.keys(out) as (keyof Settings)[])if(typeof out[key]==='boolean'&&typeof raw[key]==='boolean')Object.assign(out,{[key]:raw[key]})
  for(const key of Object.keys(RANGES) as (keyof typeof RANGES)[]){
    const n=raw[key],[least,most]=RANGES[key]
    if(typeof n==='number'&&n>=least&&n<=most)out[key]=Math.round(n)
  }
  if(qualities.includes(raw.graphics as Graphics))out.graphics=raw.graphics as Graphics
  if(SEASON_CHOICES.includes(raw.season as SeasonChoice))out.season=raw.season as SeasonChoice
  if(SOUL_STYLES.includes(raw.style as SoulStyle))out.style=raw.style as SoulStyle
  if(isMode(raw.mode))out.mode=raw.mode
  if(isBell(raw.bells))out.bells=raw.bells
  const mix=raw.mix&&typeof raw.mix==='object'?raw.mix as Record<string,unknown>:{}
  for(const key of channelKeys){
    const n=mix[key]
    if(typeof n==='number'&&n>=0&&n<=100)out.mix[key]=Math.round(n)
  }
  out.hidden=readHiddenPets(raw.hidden)
  out.residents=readResidents(raw.residents,out.hidden)
  return out
}
export const levels=(s:Settings):Levels=>({mode:s.mode,events:s.bells,all:s.mix.volume/100,pets:s.petSound?s.mix.petVolume/100:0,
  water:s.mix.water/100,wind:s.mix.wind/100,rain:s.mix.rain/100,nature:s.mix.nature/100,battle:s.mix.battle/100,bell:s.mix.bell/100})

export class Preferences{
  readonly now:Settings
  private world?:World3D
  private listeners=new Set<(changed:(keyof Settings)[])=>void>()
  constructor(){
    let saved:unknown
    try{saved=JSON.parse(localStorage.getItem(KEY)??'null')}catch{/* Starts as usual. */}
    this.now=readSettings(saved)
  }
  onChange(listener:(changed:(keyof Settings)[])=>void){this.listeners.add(listener)}
  /** Hands everything to an island that has just opened. */
  attach(world:World3D){
    this.world=world
    this.apply(Object.keys(this.now) as (keyof Settings)[])
  }
  set(change:Partial<Settings>){
    Object.assign(this.now,readSettings({...this.now,...change}))
    // A pet that is hidden cannot live here.
    this.now.residents=readResidents(this.now.residents,this.now.hidden)
    try{localStorage.setItem(KEY,JSON.stringify(this.now))}catch{/* Kept until Spark closes. */}
    const changed=Object.keys(change) as (keyof Settings)[]
    if(changed.includes('hidden'))changed.push('residents')
    this.apply(changed)
    for(const listener of this.listeners)listener(changed)
  }
  reset(){
    const {hidden,residents,sound}=this.now
    // Who lives on the island is a collection, not a setting.
    this.set({...usual(),hidden,residents,sound})
  }
  private apply(keys:(keyof Settings)[]){
    const {world,now}=this,some=(...names:(keyof Settings)[])=>names.some(name=>keys.includes(name))
    if(!world)return
    if(some('graphics'))world.graphics(now.graphics)
    if(some('size'))world.setSize(now.size)
    if(some('aura'))world.aura(now.aura/100)
    if(some('hidden'))world.hide(now.hidden)
    if(some('residents'))world.settle(now.residents)
    if(some('season','style'))world.look(now.season,now.style)
    if(some('spirits','spiritSize'))world.spirits(now.spirits/100,now.spiritSize/100)
    if(some('through'))world.seeThrough(now.through)
    if(some('roam'))world.roam(now.roam)
    for(const key of ['glitter','festivals','ancients','disasters','ruins','signs','wills'] as const)if(some(key))world[key](now[key])
    if(some('sound','mode','bells','petSound','mix'))world.sound(now.sound,levels(now))
  }
}
