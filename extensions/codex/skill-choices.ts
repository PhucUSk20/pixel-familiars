import {FORM_DATA,MOVE_DATA} from './arena-move-data'
import {plateFor} from './plates'
import {burn,shock} from './dragon-art'
import {mind,wind} from './cinematic-art'
import {catalogByGeneration} from './hidden-pets'
import {islandMoves} from './island-skills'
import type {ArenaMove} from './arena-repertoire'

export const skillGroups=catalogByGeneration().map(({generation,pets})=>({
  generation,
  forms:pets.flatMap(pet=>{
    const forms=pet.forms.filter(f=>!['ray','kyogre','groudon'].includes(f))
    if(['dialga','palkia','giratina'].includes(pet.id))forms.push(pet.id+'-origin')
    return forms.map(form=>({form,species:pet.id,label:forms.length===1&&form===pet.id?pet.name:
      form.replace(/-/g,' ').replace(/\b\w/g,ch=>ch.toUpperCase())}))
  })
}))

// Editorial order within each group. Only intersect with the actual form's learnset.
const supporting:Record<string,string[]>={
  hooh:['Fire Blast','Flamethrower'],
  lugia:['Hydro Pump','Blizzard'],ray:['Extreme Speed','Dragon Pulse','Hyper Beam'],
  groudon:['Earth Power','Fire Blast','Flamethrower'],kyogre:['Hydro Pump','Blizzard','Thunder'],
  deoxys:['Shadow Ball','Ice Beam','Hyper Beam'],latias:['Dragon Pulse','Ice Beam'],
  latios:['Dragon Pulse','Ice Beam'],arceus:['Hyper Beam','Blizzard','Thunder'],
  dialga:['Flash Cannon','Dragon Pulse','Aura Sphere'],palkia:['Hydro Pump','Aura Sphere','Dragon Pulse'],
  regigigas:['Giga Impact','Hammer Arm','Heavy Slam','Hyper Beam'],
  heatran:['Earth Power','Flash Cannon','Flamethrower'],reshiram:['Dragon Pulse','Flamethrower'],
  zekrom:['Thunder','Thunderbolt'],kyurem:['Ice Beam','Blizzard','Dragon Pulse'],
  xerneas:['Moonblast','Thunderbolt','Aurora Beam'],yveltal:['Shadow Ball','Hyper Beam'],
  zygarde:['Dragon Pulse','Hyper Beam'],
  solgaleo:['Flash Cannon','Flamethrower'],lunala:['Shadow Ball','Ice Beam'],
  necrozma:['Sunsteel Strike','Moongeist Beam','Flash Cannon','Dragon Pulse'],
  eternatus:['Dragon Pulse','Flamethrower'],
  koraidon:['Flamethrower','Tera Blast'],miraidon:['Thunderbolt','Dragon Pulse'],
  terapagos:['Tera Blast','Ice Beam','Hyper Beam']
}
const byForm:Record<string,string[]>={
  'mega-mewtwo-x':['Drain Punch','Psycho Cut','Brick Break','Ice Punch','Aura Sphere'],
  'mega-mewtwo-y':['Psychic','Psyshock','Aura Sphere','Shadow Ball','Ice Beam'],
  'zacian-crowned':['Sacred Sword','Play Rough','Close Combat','Flash Cannon','Hyper Beam'],
  'zamazenta-crowned':['Wide Guard','Metal Burst','Body Press','Close Combat','Flash Cannon','Hyper Beam'],
  'calyrex-shadow-rider':['Psychic','Expanding Force','Dark Pulse','Phantom Force','Shadow Ball'],
  'calyrex-ice-rider':['High Horsepower','Stomp','Heavy Slam','Close Combat','Ice Beam','Blizzard'],
  giratina:['Shadow Claw','Dragon Pulse','Earthquake','Shadow Ball'],
  'giratina-origin':['Phantom Force','Shadow Sneak','Aura Sphere','Shadow Ball','Dragon Pulse'],
  'hoopa-unbound':['Phantom Force','Dark Pulse','Shadow Ball','Thunderbolt']
}
const lead:Record<string,string>={
  'necrozma-ultra':'Light That Burns the Sky','necrozma-dusk':'Sunsteel Strike',
  'necrozma-dawn':'Moongeist Beam','necrozma-normal':'Prismatic Laser',
  'kyurem-black':'Freeze Shock','kyurem-white':'Ice Burn','mega-zygarde-complete':'Nihil Light',
  eternatus:'Dynamax Cannon'
}
export const film:Record<string,string>={
  'Dragon Ascent':'Hoopa and the Clash of Ages','Origin Pulse':'Hoopa and the Clash of Ages',
  Judgment:'Arceus and the Jewel of Life','Roar of Time':'The Rise of Darkrai',
  'Spacial Rend':'The Rise of Darkrai','Shadow Force':'Giratina and the Sky Warrior',
  'Crush Grip':'Giratina and the Sky Warrior',Psystrike:'Genesect and the Legend Awakened'
}
const banks=new Map<string,ArenaMove[]>()
export function playable(form:string){
  const cached=banks.get(form)
  if(cached)return cached
  const species=skillGroups.flatMap(g=>g.forms).find(f=>f.form===form)?.species
  const moves=islandMoves(form)
  if(!species)return moves
  const names=new Set([lead[form],...signatures[species],...(byForm[form]??supporting[species]??[])])
  const bank=[...names].flatMap(name=>moves.filter(m=>m.name===name))
  if(!bank.length)throw Error('Empty skill list: '+form)
  banks.set(form,bank)
  return bank
}

export class SkillChoices{
  plate:string='normal'
  private custom=new Map<string,ArenaMove[]>()
  private key='spark-skills-v1'
  constructor(){this.reload()}
  reload(){
    this.custom.clear()
    this.plate='normal'
    try{
      const saved=JSON.parse(localStorage.getItem(this.key)??'{}')
      this.plate=plateFor(saved?.plate)[1]
      for(const {forms} of skillGroups)for(const {form} of forms){
        const names=saved?.[form]
        if(Array.isArray(names)){
          const bank=playable(form).filter(move=>names.includes(move.name))
          if(bank.length)this.custom.set(form,bank)
        }
      }
    }catch{/* Default to the complete list if storage is unavailable. */}
  }
  get(form:string){return this.custom.get(form)??playable(form)}
  set(form:string,selection:ReadonlySet<string>){
    const all=playable(form),bank=all.filter(move=>selection.has(move.name))
    if(!bank.length)return false
    if(bank.length===all.length)this.custom.delete(form)
    else this.custom.set(form,bank)
    return this.store()
  }
  setPlate(type:string){
    this.plate=plateFor(type)[1]
    return this.store()
  }
  private store(){
    try{
      const entries=Array.from(this.custom,([id,moves])=>[id,moves.map(m=>m.name)])
      localStorage.setItem(this.key,JSON.stringify({...Object.fromEntries(entries),plate:this.plate}))
      if(typeof window!=='undefined')window.dispatchEvent(new Event('spark-skills-changed'))
      return true
    }catch{return false}
  }
}

// Curated highlights by species. A signature can also be learned by another species.
const signatures:Record<string,string[]>={
  mewtwo:['Psystrike',mind],hooh:['Sacred Fire'],lugia:['Aeroblast',wind],ray:['Dragon Ascent'],
  groudon:['Precipice Blades'],kyogre:['Origin Pulse'],deoxys:['Psycho Boost'],
  latias:['Mist Ball'],latios:['Luster Purge'],arceus:['Judgment'],dialga:['Roar of Time'],
  giratina:['Shadow Force'],palkia:['Spacial Rend'],regigigas:['Crush Grip'],heatran:['Magma Storm'],
  reshiram:['Blue Flare','Fusion Flare'],zekrom:['Bolt Strike','Fusion Bolt'],
  kyurem:[burn,shock,'Glaciate','Freeze Shock','Ice Burn','Fusion Bolt','Fusion Flare'],xerneas:['Geomancy'],yveltal:['Oblivion Wing'],
  hoopa:['Hyperspace Fury','Hyperspace Hole'],
  zygarde:['Core Enforcer','Thousand Arrows','Thousand Waves','Land’s Wrath','Nihil Light'],
  lunala:['Moongeist Beam'],solgaleo:['Sunsteel Strike'],
  necrozma:['Photon Geyser','Prismatic Laser','Light That Burns the Sky'],
  eternatus:['Eternabeam','Dynamax Cannon'],zacian:['Behemoth Blade'],zamazenta:['Behemoth Bash'],
  calyrex:['Glacial Lance','Astral Barrage'],koraidon:['Collision Course'],miraidon:['Electro Drift'],
  terapagos:['Tera Starstorm']
}
// Reviewed by species across games. Include distributions such as Victini's event moves.
const exclusive=new Set([
  'Psystrike','Aeroblast','Dragon Ascent','Precipice Blades','Origin Pulse','Mist Ball','Luster Purge',
  'Judgment','Shadow Force','Crush Grip','Magma Storm','Ice Burn','Freeze Shock','Geomancy','Oblivion Wing',
  'Hyperspace Fury','Hyperspace Hole','Core Enforcer','Thousand Arrows','Thousand Waves','Land\u2019s Wrath',
  'Nihil Light','Prismatic Laser','Photon Geyser','Dynamax Cannon','Eternabeam','Behemoth Blade','Behemoth Bash',
  'Glacial Lance','Astral Barrage','Collision Course','Electro Drift','Tera Starstorm'
])
const sharedSignatures=new Set(['Sacred Fire','Psycho Boost','Fusion Flare','Fusion Bolt','Blue Flare',
  'Bolt Strike','Glaciate','Moongeist Beam','Sunsteel Strike','Roar of Time','Spacial Rend'])
const markers:Record<string,string>={Ultimate:'\u{1f7e8}',Signature:'\u{1f7ea}',Exclusive:'\u{1f7e5}',
  Anime:'\u{1f7e6}',Game:'\u{1f7e9}',Shared:'\u2b1c'}
export const markTag=(tag:string)=>markers[tag]+'\u00a0'+tag
export function skillTags(form:string,move:ArenaMove){
  const species=skillGroups.flatMap(g=>g.forms).find(f=>f.form===form)?.species
  const labels:string[]=[],name=move.name,base=name.replace(' (Anime)','')
  if(playable(form)[0]?.name===name)labels.push('Ultimate')
  const signature=species&&signatures[species]?.includes(name)||lead[form]===name
  if(signature)labels.push('Signature')
  if(exclusive.has(base))labels.push('Exclusive')
  if(name!==base||film[name]&&!(name==='Psystrike'&&form==='mega-mewtwo-x'))labels.push('Anime')
  const learned=form==='regigigas'?['Crush Grip','Heavy Slam','Hammer Arm','Giga Impact','Hyper Beam'].includes(name):
    FORM_DATA[form]?.moves.some(id=>MOVE_DATA[id].name===name)
  if(learned&&name===base)labels.push('Game')
  if(sharedSignatures.has(base)||!signature&&!exclusive.has(base))labels.push('Shared')
  return labels
}
export function describeMove({data,rush}:ArenaMove){
  const kind=data?.category===1?'Status':data?.category===2?'Physical':data?.category===3?'Special':''
  return [data?.type,kind,rush?'Contact':'',data?.power?'Power '+data.power:
    data&&data.category!==1?'No fixed power':''].filter(Boolean).join(' · ')
}
