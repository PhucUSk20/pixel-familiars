import {METRE} from './place'

/** Where a pet lives. `both` walks and takes off; `hover` floats low; `sky` stays high above the map. */
export type Habitat='land'|'air'|'hover'|'sea'|'both'|'sky'
export type Stature={
  /** Width, height and length in world units at 100 %. */
  w:number;h:number;l:number
  /** Which side the official size describes, so a model is scaled by that side. */
  axis:'h'|'l';habitat:Habitat;metres:number
  /** Height or length of the body alone, in world units. */
  body:number
  /** Scale of the built-in rig, whose parts were drawn at `nominal` units. */
  factor:number
}
type Row=[metres:number,w:number,h:number,l:number,habitat?:Habitat,axis?:'h'|'l'|'long',part?:number]
// Official Pokédex sizes in metres, then the proportions of the local models (width, height, length).
// A standing pet is measured by its height. Whales and birds are measured along the body, and a
// Rayquaza along its spine from snout to tail tip. `part` is how much of that side the official size covers:
// 0.57 for a rider whose lance rises far above the head, more than 1 for a body that curls. Held
// weapons, raised wings and trailing feathers never count. Checked on every model with a metre grid.
const rows:Record<string,Row>={
  'Dialga':[5.4,.559,.81,1,'both'],
  'Palkia':[4.2,.584,.773,1,'both'],
  'Giratina':[4.5,1,.869,.984,'both','h',.9],
  'Giratina Origin':[6.9,.904,.839,1,'air','l',1.31],
  'Primal Groudon':[5,.496,.508,1],
  'Primal Kyogre':[9.8,1,.213,.891,'sea','l'],
  'Mega Rayquaza':[10.8,.12,.12,1,'air','l'],
  'Mewtwo':[2,.661,.745,1,'both'],
  'Lugia':[5.2,1,.723,.746,'air','h',.825],
  'Zygarde Complete':[4.5,1,.666,.584],
  'White Kyurem':[3.6,.711,.652,1,'both'],
  'Black Kyurem':[3.3,.5,.734,1,'both','h',.76],
  'Mega Mewtwo X':[2.3,.828,1,.612,'both'],
  'Mega Mewtwo Y':[1.5,.886,1,.831,'hover'],
  'Ho-Oh':[3.8,1,.402,.849,'air','l',.71],
  'Mega Latias':[1.8,1,.303,.613,'air','long'],
  'Mega Latios':[2.3,1,.303,.613,'air','long'],
  'Groudon':[3.5,.517,.534,1],
  'Kyogre':[4.5,1,.219,.799,'sea','l'],
  'Rayquaza':[7,.12,.12,1,'air','l'],
  'Deoxys Normal':[1.7,1,.608,.141,'hover'],
  'Deoxys Attack':[1.7,1,.55,.139,'hover'],
  'Deoxys Defense':[1.7,1,.623,.176,'hover'],
  'Deoxys Speed':[1.7,1,.579,.228,'hover'],
  'Arceus':[3.2,.585,.997,1,'both'],
  'Dialga Origin':[7,.543,1,.715,'both'],
  'Palkia Origin':[6.3,.371,.898,1,'both','h',.83],
  'Regigigas':[3.7,1,.642,.374],
  'Heatran':[1.7,1,.441,.657],
  'Hoopa':[6.5,.988,.923,1,'hover'],
  'Reshiram':[3.2,1,.556,.817,'both'],
  'Zekrom':[2.9,.837,.768,1,'both','h',.915],
  // Its wings are frozen stumps. It walks, as in its film; only the one it takes in lends it flight.
  'Kyurem':[3,.736,.549,1],
  'Xerneas':[3,.902,1,.67],
  'Yveltal':[5.8,1,.486,.611,'air','long'],
  'Mega Zygarde':[7.7,.414,.741,1],
  // It gallops across the sky and through the Ultra Space as easily as over grass.
  'Solgaleo':[3.4,.332,.511,1,'both'],
  'Lunala':[4,1,.572,.108,'air','h',.84],
  'Necrozma':[2.4,1,.73,.583,'hover'],
  'Necrozma Dawn Wings':[4.2,1,.708,.447,'air','h',.76],
  'Necrozma Dusk Mane':[3.8,1,.757,.858,'both'],
  'Ultra Necrozma':[7.5,1,.613,.395,'air'],
  'Zacian':[2.8,.656,.699,1,'land','h',.77],
  'Zamazenta':[2.9,.618,.707,1,'land','h',.885],
  'Eternatus':[20,.607,.478,1,'air','l'],
  'Calyrex Ice Rider':[2.4,.425,1,.532,'land','h',.571],
  'Calyrex Shadow Rider':[2.4,.387,.887,1],
  // 100 m is wider than any map. This is the only pet that is drawn smaller than its real size.
  'Eternamax Eternatus':[40,.802,.375,1,'sky','l'],
  'Koraidon':[2.5,.464,.477,1,'both'],
  'Miraidon':[3.5,.524,.505,1,'both'],
  'Koraidon Apex Build':[2.5,.86,.877,1,'both','h',.84],
  'Miraidon Ultimate Mode':[3.5,.57,1,.63,'hover'],
  'Terapagos':[.2,.58,.75,1],
  'Terapagos Terastal':[.3,.64,.31,1],
  'Terapagos Stellar':[1.7,.8,1,.79,'hover'],
}
const nominal:Record<string,number>={Dialga:4.86,Palkia:4.1,Giratina:4.35,'Giratina Origin':6.2,'Primal Groudon':3,'Primal Kyogre':5.5}

const known=new Map<string,Stature>()
export function statureOf(name:string):Stature{
  let found=known.get(name)
  if(!found){
    const [metres,w,h,l,habitat='land',along='h',part=1]=rows[name]??[4,.7,.8,1]
    const axis=along==='long'?(h>l?'h':'l'):along,unit=metres*METRE/((axis==='h'?h:l)*part)
    const side=(axis==='h'?h:l)*unit
    known.set(name,found={w:w*unit,h:h*unit,l:l*unit,axis,habitat,metres,body:side*part,factor:nominal[name]?side/nominal[name]:Math.max(h,l)*unit/5})
  }
  return found
}
/** How long a pet that can do both stays in the air and on its feet, in seconds: least and most. Each time it chooses anew. */
export const moodOf=(name:string):{up:[number,number];down:[number,number]}=>WINGED.has(name)?{up:[40,70],down:[9,16]}:FREE.has(name)?{up:[16,40],down:[16,44]}:{up:[14,28],down:[20,42]}
const WINGED=new Set(['Reshiram','Zekrom','Giratina'])
/** No wings carry these, but time, space, thought or creation itself obeys them. They rise and come down as they like. */
const FREE=new Set(['Arceus','Dialga','Dialga Origin','Palkia','Palkia Origin','Mewtwo','Mega Mewtwo X'])
/** Long bodies whose every link follows the head. */
export const serpentine=(name:string)=>name==='Rayquaza'||name==='Mega Rayquaza'
/** These models hang from their middle instead of standing on their feet. */
export const floats=(habitat:Habitat)=>habitat!=='land'&&habitat!=='both'
export const statureNames=Object.keys(rows)
