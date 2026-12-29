import type {Climate} from './skies'
import type {Creature,World} from './world'

const {max,min,exp}=Math
/** What a legend can do to old stone. Each word is the power of its story. */
export type Force='rain'|'sun'|'storm'|'frost'|'life'|'death'|'void'|'forge'|'time'|'space'|'dawn'|'moon'|'dark'
const FORCES:Record<string,Force>={kyogre:'rain',lugia:'storm',groudon:'sun',reshiram:'sun','ho-oh':'life',koraidon:'sun',zekrom:'storm',miraidon:'storm',rayquaza:'storm',kyurem:'frost','calyrex-ice':'frost',
  xerneas:'life',yveltal:'death',giratina:'void','calyrex-shadow':'void',arceus:'forge',heatran:'sun',dialga:'time',palkia:'space',hoopa:'space',solgaleo:'dawn',lunala:'moon',necrozma:'dark',eternatus:'dark'}
/** The one whose story it is comes first, when several can do the same. */
const FIRST=['kyogre','groudon','xerneas','yveltal','giratina','arceus','dialga','palkia','solgaleo','lunala','necrozma','zekrom','kyurem']
export const forceOf=(id:string):Force|undefined=>FORCES[id]
/** Who on this map can do it now. */
export function masterOf(world:World,force:Force):Creature|undefined{
  const able=world.creatures.filter(c=>FORCES[c.id]===force&&!c.passage&&c.veil<.3)
  return able.sort((a,b)=>(FIRST.includes(a.id)?0:1)-(FIRST.includes(b.id)?0:1))[0]
}
/** The weather alone, for stone that nobody fights. */
export const weatherOf=({rain,sun,snow,storm}:Climate)=>[min(1,rain*1.8),sun,min(1,snow*1.8),min(1,storm*1.5)]
/** What the powers of all legends do to stone, 0..1 each: it is wet, hot, frozen, charged. It follows them slowly. */
export class Weathering{
  readonly now=[0,0,0,0]
  /** What wears it down most. */
  get name(){return ['Rain','The sun','Frost','Lightning'][this.now.indexOf(max(...this.now))]}
  /** How many of them wear it down, 0..1. */
  get worn(){return min(1,this.now.reduce((a,b)=>a+b)*.55)}
  update(world:World,dt:number,climate:Climate=world.skies.now){
    const has=(f:Force)=>masterOf(world,f)?.85:0,want=[max(climate.rain*1.8,has('rain')),max(climate.sun,has('sun')),max(climate.snow*1.8,has('frost')),max(climate.storm*1.5,has('storm'))]
    // Water and heat take from each other.
    const steam=min(want[0],want[1])*.45;want[0]-=steam;want[1]-=steam
    want.forEach((v,i)=>{this.now[i]+=(min(1,v)-this.now[i])*(1-exp(-dt*.5))})
  }
}
