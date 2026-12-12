import { FREE_SKILLS,type FreeSkill } from './free-life'
import { islandMoves } from './island-skills'
import { registerMoveArt } from './free-skills'
import type { ArenaLife } from './arena-life'

const fixed:Record<string,string>={
  ray:'mega-rayquaza',groudon:'primal-groudon',kyogre:'primal-kyogre',hooh:'ho-oh',
  heatran:'mega-heatran',terapagos:'terapagos-stellar',hoopa:'hoopa-unbound',
  latias:'mega-latias',latios:'mega-latios',zacian:'zacian-crowned',zamazenta:'zamazenta-crowned',
}
const banks=new Map<string,FreeSkill[]>()

/** Auto duels only take damaging actions. Support moves belong to the island social simulation. */
export function autoSkills(life:ArenaLife,id:string):readonly FreeSkill[]{
  const form=(life.originAge(id)??-1)>=675?id+'-origin':id==='mewtwo'?life.rider.mewtwoForm:id==='deoxys'?'deoxys-'+life.deoxys.form:
    id==='calyrex'?life.rider.form:id==='kyurem'?life.unova.form:id==='zygarde'?life.kalos.form:
    id==='eternatus'?life.galar.form:fixed[id]??id
  const cached=banks.get(form)
  if(cached)return cached
  const authored=FREE_SKILLS.filter(s=>s.caster===id)
  const skills=islandMoves(form).filter(m=>!m.rush&&m.data?.category!==1&&m.name!=='Snore'&&m.name!=='Dream Eater').map((move):FreeSkill=>{
    const native=authored.find(s=>s.name===move.name)
    if(native)return native
    const key='auto/'+form+'/'+move.name
    registerMoveArt(key,move.art)
    const kind=move.art.beam?'beam':move.art.area?'sky':'bolt'
    const action=id==='ray'?'pulse':id==='groudon'?'burst':id==='kyogre'?'pulse':id==='deoxys'?'skill':'cast'
    const power=Math.min(.25,.1+(move.data?.power??80)*.00085)
    return {id:key,name:move.name,caster:id,action,kind,power,duration:id==='kyogre'?7000:6500,
      launch:.42,impact:.72,cooldown:move.data?.flags.includes(3)?20000:11000}
  })
  const ranged=skills.filter(skill=>skill.kind!=='rush')
  banks.set(form,ranged)
  return ranged
}
