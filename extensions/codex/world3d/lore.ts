import type {Slot} from '../spark-glb'
import type {Kind} from './moves'
import {LEARNED} from './moves'
import {AWAKENINGS,LINEUPS} from './evolution'
import {BRINGERS} from './skies'
import {statureOf} from './stature'

/** The pet picker of the 2D island knows some pets by another id, and both Mewtwo and both riders as one. */
const PICKED:Record<string,string>={rayquaza:'ray','ho-oh':'hooh','mewtwo-m':'mewtwo','mewtwo-f':'mewtwo','calyrex-ice':'calyrex','calyrex-shadow':'calyrex'}
/** The entry of `PET_CATALOG` that switches this pet on and off. */
export const catalogId=(member:string)=>PICKED[member]??member

type Type=Exclude<Kind,'light'>|'poison'
const TYPES:Record<Slot,readonly Type[]>={
  'Dialga':['steel','dragon'],'Dialga Origin':['steel','dragon'],
  'Palkia':['water','dragon'],'Palkia Origin':['water','dragon'],
  'Giratina':['ghost','dragon'],'Giratina Origin':['ghost','dragon'],
  'Arceus':['normal'],'Regigigas':['normal'],'Heatran':['fire','steel'],
  'Mewtwo':['psychic'],'Mega Mewtwo X':['psychic','fighting'],'Mega Mewtwo Y':['psychic'],
  'Lugia':['psychic','flying'],'Ho-Oh':['fire','flying'],
  'Groudon':['ground'],'Primal Groudon':['ground','fire'],
  'Kyogre':['water'],'Primal Kyogre':['water'],
  'Rayquaza':['dragon','flying'],'Mega Rayquaza':['dragon','flying'],
  'Mega Latias':['dragon','psychic'],'Mega Latios':['dragon','psychic'],
  'Deoxys Normal':['psychic'],'Deoxys Attack':['psychic'],'Deoxys Defense':['psychic'],'Deoxys Speed':['psychic'],
  'Reshiram':['dragon','fire'],'Zekrom':['dragon','electric'],
  'Kyurem':['dragon','ice'],'White Kyurem':['dragon','ice'],'Black Kyurem':['dragon','ice'],
  'Xerneas':['fairy'],'Yveltal':['dark','flying'],
  'Zygarde Complete':['dragon','ground'],'Mega Zygarde':['dragon','ground'],'Hoopa':['psychic','dark'],
  'Solgaleo':['psychic','steel'],'Lunala':['psychic','ghost'],
  'Necrozma':['psychic'],'Necrozma Dusk Mane':['psychic','steel'],'Necrozma Dawn Wings':['psychic','ghost'],'Ultra Necrozma':['psychic','dragon'],
  'Zacian':['fairy','steel'],'Zamazenta':['fighting','steel'],
  'Eternatus':['poison','dragon'],'Eternamax Eternatus':['poison','dragon'],
  'Calyrex Ice Rider':['psychic','ice'],'Calyrex Shadow Rider':['psychic','ghost'],
  'Koraidon':['fighting','dragon'],'Miraidon':['electric','dragon'],
  'Koraidon Apex Build':['fighting','dragon'],'Miraidon Ultimate Mode':['electric','dragon'],
  'Terapagos':['normal'],'Terapagos Terastal':['normal'],'Terapagos Stellar':['normal'],
}
export const typesOf=(form:Slot)=>TYPES[form]
/** Colours of the type labels. White text stays readable on each. */
export const TYPE_COLOR:Record<Type,string>={fire:'#b5451b',water:'#2563b8',ice:'#1f7485',electric:'#80620a',psychic:'#b52e67',dragon:'#5340c4',ghost:'#64498f',dark:'#54463d',
  fairy:'#a8407f',steel:'#556a7d',fighting:'#a8322d',ground:'#8a5a24',flying:'#4a66b0',normal:'#666356',grass:'#357a35',poison:'#8a3aa0'}

/** Who they are, retold in our own words. */
const STORY:Record<string,string>={
  dialga:'Time began to flow when it was born. It is said that its heartbeat keeps the hours moving.',
  palkia:'It rules space and lives in a gap beside our world. Where it bends the air, places meet that lie far apart.',
  giratina:'It was banished for its violence and watches the living world from the Distortion World, where up and down mean nothing.',
  arceus:'It came from an egg in a place where nothing was yet. The legends of Sinnoh say that it shaped all there is.',
  regigigas:'It is told that it pulled whole continents with ropes. After its long sleep it needs time to find its strength.',
  heatran:'It lives in volcanic caves and climbs walls and ceilings on its cross-shaped claws. Its blood boils like magma.',
  'mewtwo-m':'Made from the genes of Mew in a laboratory, it asked who it was, and left to find the answer itself. Its power grows into Mega Mewtwo X.',
  'mewtwo-f':'Another Mewtwo with a past of its own. It came to protect others from people who make living weapons, and grows into Mega Mewtwo Y.',
  lugia:'The guardian of the sea sleeps in the deep. One beat of its wings can raise a storm of forty days, so it stays away from the coast.',
  'ho-oh':'It gave three Pokémon a new life after the tower burned, and flies the skies in search of a trainer with a pure heart.',
  groudon:'It raised the land with light that dried up the flood. Its old enemy is Kyogre; when they meet, the world shakes.',
  kyogre:'It widened the sea with endless rain and sleeps in a trench of the ocean. Its old enemy is Groudon.',
  rayquaza:'It has lived for ages in the ozone layer. When Groudon and Kyogre fight, it comes down and calms them both.',
  latias:'She understands people and hides from those who mean harm by bending light around her down. Latios is her brother.',
  latios:'He can show others what he has seen or thinks. He fights only for a trainer with a kind heart. Latias is his sister.',
  deoxys:'A virus from space changed when a laser struck it, and Deoxys came to be. The crystal in its chest works as its brain.',
  reshiram:'It helps those who want to build a world of truth. The fire of its tail stirs the air and changes the weather of the whole world.',
  zekrom:'It helps those who want to build a world of ideals. It hides in thunderclouds, and its tail makes the lightning.',
  kyurem:'The empty shell left when one dragon became Reshiram and Zekrom. It waits in the cold for truth or ideals to fill it.',
  xerneas:'When the horns on its head shine in seven colours, it is said to share everlasting life. It slept a thousand years as a tree.',
  yveltal:'When its wings and tail feathers spread and glow red, it takes the life around it. Then it sleeps again as a cocoon.',
  zygarde:'It watches over the balance of nature. When that is in danger, all of its cells gather into this complete form.',
  hoopa:'Its rings pull anything through space. In this unbound form its power was once too great, and it was sealed in a bottle.',
  solgaleo:'The beast that devours the sun. It is honoured as a messenger that opens a way to another world.',
  lunala:'The beast that calls the moon. It drinks light and turns the brightest day into night.',
  necrozma:'It once gave light to a world and lost its own when people wanted more. Since then it searches for light, and its body hurts.',
  zacian:'The hero who cuts everything with one stroke. It carries the rusted sword of old and fought the Darkest Day beside Zamazenta.',
  zamazenta:'The hero that nothing can move. It carries the rusted shield of old and fought the Darkest Day beside Zacian.',
  eternatus:'It fell in a meteorite twenty thousand years ago. The core in its chest draws energy from the land of Galar.',
  'calyrex-ice':'The king who once ruled Galar, reunited with Glastrier. They ride as one, and winter follows their steps.',
  'calyrex-shadow':'The king who once ruled Galar, reunited with Spectrier. They ride as one through the night.',
  koraidon:'It came from an ancient past and resembles the creature that old books call the Winged King.',
  miraidon:'It came from a distant future and resembles the creature that old books call the Iron Serpent.',
  terapagos:'It slept in crystal below Area Zero. The light of Terastal energy is said to come from it.',
}
/** What is different in another form. */
const FORM:Partial<Record<Slot,string>>={
  'Terapagos Terastal':'It wrapped itself in Terastal energy, and its shell became a shield that no first blow can break.',
  'Terapagos Stellar':'Its complete form: a world of crystal rests on its shell, with the light of every type around it.',
  'Koraidon Apex Build':'Its full strength is back: it stands upright, the feathers of its crest open, and its throat holds the breath of an ancient sun.',
  'Miraidon Ultimate Mode':'Its full strength is back: it floats on its own current, and feathers of light open around its head.',
  'Dialga Origin':'In its Origin Forme it looks more like its creator, and time runs as it wants.',
  'Palkia Origin':'In its Origin Forme it stands on four legs and shapes space without limits.',
  'Giratina Origin':'This is the shape it has in the Distortion World, where it needs no legs.',
  'Mega Mewtwo X':'Its mind now drives its muscles: one kick is enough to shake a building.',
  'Mega Mewtwo Y':'Its body became small because all of its strength went into its mind.',
  'Primal Groudon':'It drew back the energy of nature that it once lost. Magma runs through its body.',
  'Primal Kyogre':'It drew back the energy of nature that it once lost. The sea shines through its body.',
  'Mega Rayquaza':'It ate meteoroids for ages, and their power let it change by itself to protect the planet.',
  'Deoxys Attack':'In this form it gives up all protection for force.',
  'Deoxys Defense':'In this form its body closes into a shield.',
  'Deoxys Speed':'In this form it becomes light and faster than any other.',
  'White Kyurem':'It took Reshiram in. The fire of truth now burns inside the ice.',
  'Black Kyurem':'It took Zekrom in. The lightning of ideals now runs through the ice.',
  'Mega Zygarde':'All of its order is gathered in one weapon, for a danger that nothing else can stop.',
  'Necrozma Dusk Mane':'It holds Solgaleo and drinks the light of the sun.',
  'Necrozma Dawn Wings':'It holds Lunala and drinks the light of the moon.',
  'Ultra Necrozma':'For a moment it has its light back, and with it the shape it used to have.',
  'Eternamax Eternatus':'All energy of the Power Spot flows into it. This is what brought the Darkest Day.',
}
/** Real sizes that differ from the drawn one. Nothing else is drawn smaller than it is. */
const REAL:Partial<Record<Slot,number>>={'Eternamax Eternatus':100}

/** What the scales go by: the sum of the base stats of each form in the games. */
export const WEIGHTS:Record<Slot,number>={
  'Dialga':680,'Dialga Origin':680,'Palkia':680,'Palkia Origin':680,'Giratina':680,'Giratina Origin':680,'Arceus':720,'Regigigas':670,'Heatran':600,
  'Mewtwo':680,'Mega Mewtwo X':780,'Mega Mewtwo Y':780,'Lugia':680,'Ho-Oh':680,'Groudon':670,'Primal Groudon':770,'Kyogre':670,'Primal Kyogre':770,'Rayquaza':680,'Mega Rayquaza':780,
  'Mega Latias':700,'Mega Latios':700,'Deoxys Normal':600,'Deoxys Attack':600,'Deoxys Defense':600,'Deoxys Speed':600,
  'Reshiram':680,'Zekrom':680,'Kyurem':660,'White Kyurem':700,'Black Kyurem':700,'Xerneas':680,'Yveltal':680,'Zygarde Complete':708,'Mega Zygarde':778,'Hoopa':680,
  'Solgaleo':680,'Lunala':680,'Necrozma':600,'Necrozma Dusk Mane':680,'Necrozma Dawn Wings':680,'Ultra Necrozma':754,'Zacian':700,'Zamazenta':700,'Eternatus':690,'Eternamax Eternatus':1125,
  'Calyrex Ice Rider':680,'Calyrex Shadow Rider':680,'Koraidon':670,'Miraidon':670,'Koraidon Apex Build':670,'Miraidon Ultimate Mode':670,'Terapagos':450,'Terapagos Terastal':600,'Terapagos Stellar':700,
}
export const weightOf=(pet:{species:{name:string}})=>WEIGHTS[pet.species.name as Slot]??600

export type Card={name:string;form?:string;gen:number;types:readonly Type[];size:string;home:string;story:string;moves:string[];power?:string;sky?:string;others:Slot[];
  /** What it remembers: whom it stands by, against whom, and who has beaten it last. */
  near?:string;against?:string;avenge?:string}
const HOME={land:'Walks on land and water',air:'Flies',hover:'Floats above the ground',sea:'Swims',both:'Walks and flies',sky:'Stays high in the sky'}
/** What the card says about a pet as it is now. */
export function cardOf(pet:{id:string;name:string;forms:readonly Slot[];species:{name:string}}):Card{
  const form=pet.species.name as Slot,{metres,axis,habitat}=statureOf(form),real=REAL[form],other=form!==pet.forms[0]
  const size=(real??metres).toFixed(1).replace(/\.0$/,'')+' m '+(axis==='h'?'tall':'long')+(real?' (drawn at '+metres+' m)':'')
  const line=LINEUPS.find(l=>l.members.some(m=>m.id===pet.id)),sky=BRINGERS[form]?.call,named=line?.members.find(m=>m.id===pet.id)?.name
  return {name:pet.name,form:other&&named?named:undefined,gen:line?.gen??0,types:TYPES[form],size,home:HOME[habitat],story:other&&FORM[form]||STORY[pet.id],
    moves:[...new Set(LEARNED[form].map(m=>m.replace(' (Anime)','')))],power:AWAKENINGS[form]?.call,sky:sky&&sky[0].toUpperCase()+sky.slice(1),others:pet.forms.filter(f=>f!==form)}
}
export const STORIES=Object.keys(STORY)
