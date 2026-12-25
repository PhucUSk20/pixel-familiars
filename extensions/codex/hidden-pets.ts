/**
 * Pets the user has turned off, from the Arena's Pets picker or the `pixelPet.hiddenPets` setting.
 * Random, Shrine and Valley simply never bring a hidden pet. Scripted encounters cannot lose one
 * member without breaking their choreography, so an encounter with a hidden member is not summoned.
 */
export interface CatalogPet {
  readonly id:string; readonly name:string; readonly generation:number
  /** Base stat total of the base form, and of the strongest form the Arena draws. */
  readonly bst:number; readonly peak:number; readonly peakForm?:string
  /** True when the strongest form's total is not confirmed. */
  readonly estimated?:boolean
  /** Sprite names in the Arena, including the names Random gives the renamed residents. */
  readonly forms:readonly string[]
}
const pet=(id:string,name:string,generation:number,bst:number,forms:readonly string[],peak=bst,peakForm?:string,estimated=false):CatalogPet=>
  ({id,name,generation,bst,peak,peakForm,forms,...estimated?{estimated}:{}})

export const PET_CATALOG:readonly CatalogPet[]=[
  pet('mewtwo','Mewtwo',1,680,['mega-mewtwo-x','mega-mewtwo-y'],780,'Mega Mewtwo X/Y'),
  pet('lugia','Lugia',2,680,['lugia']),
  pet('hooh','Ho-Oh',2,680,['ho-oh']),
  pet('ray','Rayquaza',3,680,['ray','mega-rayquaza'],780,'Mega Rayquaza'),
  pet('kyogre','Kyogre',3,670,['kyogre','primal-kyogre'],770,'Primal Kyogre'),
  pet('groudon','Groudon',3,670,['groudon','primal-groudon'],770,'Primal Groudon'),
  pet('deoxys','Deoxys',3,600,['deoxys-normal','deoxys-attack','deoxys-defense','deoxys-speed']),
  pet('latias','Latias',3,600,['mega-latias'],700,'Mega Latias'),
  pet('latios','Latios',3,600,['mega-latios'],700,'Mega Latios'),
  pet('arceus','Arceus',4,720,['arceus']),
  pet('dialga','Dialga',4,680,['dialga']),
  pet('palkia','Palkia',4,680,['palkia']),
  pet('giratina','Giratina',4,680,['giratina']),
  pet('regigigas','Regigigas',4,670,['regigigas']),
  pet('heatran','Heatran',4,600,['mega-heatran'],700,'Mega Heatran',true),
  pet('reshiram','Reshiram',5,680,['reshiram']),
  pet('zekrom','Zekrom',5,680,['zekrom']),
  pet('kyurem','Kyurem',5,660,['kyurem','kyurem-white','kyurem-black'],700,'White/Black Kyurem'),
  pet('xerneas','Xerneas',6,680,['xerneas']),
  pet('yveltal','Yveltal',6,680,['yveltal']),
  pet('zygarde','Zygarde',6,600,['zygarde-complete','mega-zygarde-complete'],708,'Complete Forme'),
  pet('hoopa','Hoopa',6,600,['hoopa-unbound'],680,'Hoopa Unbound'),
  pet('solgaleo','Solgaleo',7,680,['solgaleo']),
  pet('lunala','Lunala',7,680,['lunala']),
  pet('necrozma','Necrozma',7,600,['necrozma-normal','necrozma-dawn','necrozma-dusk','necrozma-ultra'],754,'Ultra Necrozma'),
  pet('eternatus','Eternatus',8,690,['eternatus','eternatus-eternamax'],1125,'Eternamax'),
  pet('zacian','Zacian',8,670,['zacian-crowned'],700,'Crowned Sword'),
  pet('zamazenta','Zamazenta',8,670,['zamazenta-crowned'],700,'Crowned Shield'),
  pet('calyrex','Calyrex',8,500,['calyrex-ice-rider','calyrex-shadow-rider'],680,'Ice/Shadow Rider'),
  pet('koraidon','Koraidon',9,670,['koraidon']),
  pet('miraidon','Miraidon',9,670,['miraidon']),
  pet('terapagos','Terapagos',9,450,['terapagos-stellar'],700,'Stellar Form'),
]
export type HiddenPetId=string
export type BlockableEncounter='rider'|'hoopa'

const BY_ID=new Map(PET_CATALOG.map(entry=>[entry.id,entry]))
/** Deoxys and the other residents never appear inside an encounter, so they block none. */
const ENCOUNTER:Readonly<Record<string,BlockableEncounter>>={heatran:'rider',latias:'hoopa',latios:'hoopa'}

/** Settings and webview messages are untrusted: keep catalog ids only, once each. */
export function readHiddenPets(value:unknown):HiddenPetId[]{
  if(!Array.isArray(value))return []
  return [...new Set(value.filter((id):id is string=>typeof id==='string'&&BY_ID.has(id)))]
}
/** How many may live on the 3D island for good. There is always room left for visitors. */
export const RESIDENTS=6
/** Pets of the `pixelPet.residentPets` setting: they never leave. A hidden pet cannot be one of them. */
export function readResidents(value:unknown,hidden:readonly HiddenPetId[]=[]):HiddenPetId[]{
  return readHiddenPets(value).filter(id=>!hidden.includes(id)).slice(0,RESIDENTS)
}
export function hiddenForms(ids:readonly HiddenPetId[]):ReadonlySet<string>{return new Set(ids.flatMap(id=>BY_ID.get(id)?.forms??[]))}
export function isHiddenForm(form:string,forms:ReadonlySet<string>):boolean{return forms.has(form)}
export function blockedEncounters(ids:readonly HiddenPetId[]):ReadonlySet<BlockableEncounter>{return new Set(ids.flatMap(id=>ENCOUNTER[id]??[]))}
/** The picker's groups: generations in order, strongest base form first, then by name. */
export function catalogByGeneration():{generation:number;pets:CatalogPet[]}[]{
  const generations=[...new Set(PET_CATALOG.map(entry=>entry.generation))].sort((a,b)=>a-b)
  return generations.map(generation=>({generation,pets:PET_CATALOG.filter(entry=>entry.generation===generation).sort((a,b)=>b.bst-a.bst||a.name.localeCompare(b.name))}))
}
