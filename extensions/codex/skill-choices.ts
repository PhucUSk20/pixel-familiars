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
  mewtwo:['Aura Sphere','Shadow Ball','Ice Beam'],hooh:['Fire Blast','Flamethrower'],
  lugia:['Hydro Pump','Blizzard'],ray:['Extreme Speed','Dragon Pulse','Hyper Beam'],
  groudon:['Earth Power','Fire Blast','Flamethrower'],kyogre:['Hydro Pump','Blizzard','Thunder'],
  deoxys:['Shadow Ball','Ice Beam','Hyper Beam'],latias:['Dragon Pulse','Ice Beam'],
  latios:['Dragon Pulse','Ice Beam'],arceus:['Hyper Beam','Blizzard','Thunder'],
  dialga:['Flash Cannon','Dragon Pulse','Aura Sphere'],palkia:['Hydro Pump','Aura Sphere','Dragon Pulse'],
  giratina:['Shadow Ball','Aura Sphere','Dragon Pulse'],regigigas:['Giga Impact','Hammer Arm','Heavy Slam','Hyper Beam'],
  heatran:['Earth Power','Flash Cannon','Flamethrower'],reshiram:['Dragon Pulse','Flamethrower'],
  zekrom:['Thunder','Thunderbolt'],kyurem:['Ice Beam','Blizzard','Dragon Pulse'],
  xerneas:['Moonblast','Thunderbolt','Aurora Beam'],yveltal:['Shadow Ball','Hyper Beam'],
  hoopa:['Shadow Ball','Thunderbolt'],zygarde:['Dragon Pulse','Hyper Beam'],
  solgaleo:['Flash Cannon','Flamethrower'],lunala:['Shadow Ball','Ice Beam'],
  necrozma:['Sunsteel Strike','Moongeist Beam','Flash Cannon','Dragon Pulse'],
  eternatus:['Dragon Pulse','Flamethrower'],zacian:['Flash Cannon','Hyper Beam'],
  zamazenta:['Flash Cannon','Hyper Beam'],calyrex:['Ice Beam','Shadow Ball','Blizzard'],
  koraidon:['Flamethrower','Tera Blast'],miraidon:['Thunderbolt','Dragon Pulse'],
  terapagos:['Tera Blast','Ice Beam','Hyper Beam']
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
  const names=new Set([lead[form],...signatures[species],...supporting[species]])
  const bank=[...names].flatMap(name=>moves.filter(m=>m.name===name))
  if(!bank.length)throw Error('Empty skill list: '+form)
  banks.set(form,bank)
  return bank
}

export class SkillChoices{
  private custom=new Map<string,ArenaMove[]>()
  private key='spark-skills-v1'
  constructor(){this.reload()}
  reload(){
    this.custom.clear()
    try{
      const saved=JSON.parse(localStorage.getItem(this.key)??'{}')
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
    try{
      const entries=Array.from(this.custom,([id,moves])=>[id,moves.map(m=>m.name)])
      localStorage.setItem(this.key,JSON.stringify(Object.fromEntries(entries)))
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
const owners=new Map<string,Set<string>>()
const badges=new Map<string,Map<string,string[]>>()
export function skillTags(form:string,move:ArenaMove){
  if(!owners.size){
    for(const {forms} of skillGroups)for(const {species,form:id} of forms){
      for(const m of islandMoves(id)){
        if(!owners.has(m.name))owners.set(m.name,new Set())
        owners.get(m.name)!.add(species)
      }
    }
  }
  if(!badges.has(form)){
    const species=skillGroups.flatMap(g=>g.forms).find(f=>f.form===form)!.species
    const moves=playable(form)
    const power=(m:ArenaMove)=>m.data?.category===1?0:m.data?.power??0
    const top=Math.max(...moves.map(power))
    const tied=moves.filter(m=>power(m)===top).length>1
    const tags=new Map<string,string[]>()
    for(const m of moves){
      const labels:string[]=[]
      if(m===moves[0])labels.push('Ultimate')
      if(signatures[species]?.includes(m.name)||lead[form]===m.name)labels.push('Signature')
      if(film[m.name]&&!(m.name==='Psystrike'&&form==='mega-mewtwo-x'))labels.push('Film')
      if(owners.get(m.name)?.size===1)labels.push('Unique')
      if(top&&power(m)===top)labels.push(tied?'Top power (tie)':'Top power')
      tags.set(m.name,labels)
    }
    badges.set(form,tags)
  }
  return badges.get(form)!.get(move.name)!
}
export function describeMove({data,rush}:ArenaMove){
  const kind=data?.category===1?'Status':data?.category===2?'Physical':data?.category===3?'Special':''
  return [data?.type,kind,rush?'Contact':'',data?.power?'Power '+data.power:
    data&&data.category!==1?'No fixed power':''].filter(Boolean).join(' · ')
}
