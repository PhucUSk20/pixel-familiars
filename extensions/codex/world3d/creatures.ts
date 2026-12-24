import {extraPets,type Slot} from '../spark-glb'
import {groudon,kyogre} from './models'
import {dialga,palkia,giratina,originForm} from './cosmic'
import {LEARNED,MOVES,TINT} from './moves'
import type {Vec3} from './gl'

export type ActorSpecies={
  id:string;name:string;flies:boolean;speed:number;color:Vec3
  build?:typeof groudon;moves:string[];inspectYaw?:number
}
export type Species=ActorSpecies & {build:typeof groudon}
/** Light of a pet: the colour of its signature move. */
const light=(name:string):Vec3=>TINT[MOVES[LEARNED[name][0]].kind]
const visitor=(id:string,name:string,flies:boolean,speed:number,inspectYaw:number):ActorSpecies=>
  ({id,name,flies,speed,color:light(name),moves:LEARNED[name],inspectYaw})
export const visitors:ActorSpecies[]=[
  visitor('rayquaza','Mega Rayquaza',true,1.7,1.06),
  visitor('mewtwo','Mewtwo',false,1.1,.62),
  visitor('lugia','Lugia',true,1.4,.85),
  visitor('zygarde','Zygarde Complete',false,.85,.36),
  visitor('white-kyurem','White Kyurem',false,1,.75),
  visitor('black-kyurem','Black Kyurem',false,1,.75),
  ...extraPets.map(({name,flies})=>visitor('local-'+name.toLowerCase().replaceAll(' ','-'),name,flies,flies?1.48:1.04,.72)),
]
export const SPECIES:Species[]=[
  {id:'groudon',name:'Primal Groudon',flies:false,speed:.95,color:[1,.52,.2],build:groudon,moves:LEARNED['Primal Groudon']},
  {id:'kyogre',name:'Primal Kyogre',flies:true,speed:1.75,color:[.18,.72,1],build:kyogre,moves:LEARNED['Primal Kyogre']},
]
export const COSMIC:Species[]=[
  {id:'dialga',name:'Dialga',flies:false,speed:1.07,color:[.26,.81,1],build:dialga,inspectYaw:.566,moves:LEARNED.Dialga},
  {id:'palkia',name:'Palkia',flies:false,speed:1.18,color:[1,.47,.91],build:palkia,inspectYaw:1.07,moves:LEARNED.Palkia},
  {id:'giratina',name:'Giratina',flies:false,speed:.88,color:[1,.28,.31],build:giratina,inspectYaw:.462,moves:LEARNED.Giratina},
]
export const ORIGIN:Species={...COSMIC[2],name:'Giratina Origin',flies:true,speed:1.63,build:originForm,inspectYaw:.826,moves:LEARNED['Giratina Origin']}
const known=new Map<string,ActorSpecies>([...visitors,...SPECIES,...COSMIC,ORIGIN].map(s=>[s.name,s]))
export const speciesOf=(name:Slot)=>known.get(name)!
/** Pets that can be drawn without an imported model. */
export const builtIn=(name:string)=>!!known.get(name)?.build
