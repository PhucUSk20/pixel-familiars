import type {Creature} from './world'
import type {Vec3} from './gl'

/** What a rider asks of the pet: a heading, how much of its pace, and up or down for those that fly. */
export type Rein={range?:import('./highlands').Highlands;way:number;strength:number;run:boolean;lift:boolean;sink:boolean}

/**
 * Where a rider sits on each model: sideways and ahead, as a share of its width and length from the middle,
 * and `y` world units above the highest point of the back there. `top` is the highest share of the height that can be the back,
 * so wings, crests and fins above it are left out. All of them were looked at one by one.
 */
export type Seat={x?:number;z:number;y?:number;top?:number}
export const SEATS:Record<string,Seat>={
  'Arceus':{z:.02,top:.66},'Dialga Origin':{z:-.06,top:.66},'Lunala':{z:-.3,top:.66},'Necrozma Dawn Wings':{z:-.14,top:.68},'Ultra Necrozma':{z:-.06,top:.74},
  'Koraidon Apex Build':{z:.02,top:.7},'Miraidon Ultimate Mode':{z:-.04,top:.72},'Necrozma Dusk Mane':{z:-.1},'Lugia':{z:.05},'Palkia':{z:-.025},
}
export const seatOf=(name:string):Seat=>SEATS[name]??{z:0}

const SMALL='is too small to carry you',PROUD='lets nobody on its back',TAKEN='carries its king already'
const NO:Record<string,string>={
  'Mewtwo':PROUD,'Mega Mewtwo X':PROUD,'Mega Mewtwo Y':PROUD,'Deoxys Normal':PROUD,'Deoxys Attack':PROUD,'Deoxys Defense':PROUD,'Deoxys Speed':PROUD,
  'Hoopa':PROUD,'Necrozma':PROUD,'Terapagos':SMALL,'Terapagos Terastal':SMALL,'Terapagos Stellar':PROUD,
  'Calyrex Ice Rider':TAKEN,'Calyrex Shadow Rider':TAKEN,'Eternamax Eternatus':'is far too wild to ride',
}
export const rideable=(name:string)=>!NO[name]
/** Why a pet cannot be ridden, or nothing when it can. */
export const refusal=(c:Creature)=>NO[c.species.name]&&c.name+' '+NO[c.species.name]
/** Where the back is when no model has been measured, in the frame of the body. */
export const guess=(c:Creature):Vec3=>[0,(c.centered?.22:.74)*c.height,-.02*c.length]
