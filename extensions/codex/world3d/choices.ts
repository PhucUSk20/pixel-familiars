// What the viewer can choose for the island. The settings and the island read the same lists, so nothing else is imported here.

export const SEASONS=['spring','summer','autumn','winter'] as const
export type Season=typeof SEASONS[number]
/** `calendar` follows the date, `cycle` lets the year pass on the island, and `off` shows the maps as they were painted. */
export type SeasonChoice='calendar'|'cycle'|'off'|Season
export const SEASON_CHOICES:readonly SeasonChoice[]=['calendar','cycle',...SEASONS,'off']
export const SEASON_NAMES:Record<SeasonChoice,string>={calendar:'By the calendar',cycle:'Let the year pass',spring:'Spring',summer:'Summer',autumn:'Autumn',winter:'Winter',off:'As painted'}

/** How a spirit can look. */
export const LOOKS=['flame','grove','fox','moon','bell','pilgrim'] as const
export type Look=typeof LOOKS[number]
/** `mixed` gives every troop a look of its own. */
export type SoulStyle='mixed'|Look
export const SOUL_STYLES:readonly SoulStyle[]=['mixed',...LOOKS]
export const SOUL_NAMES:Record<SoulStyle,string>={mixed:'Mixed',flame:'Flame wisps',grove:'Grove children',fox:'Moonlit foxes',moon:'Star rabbits',bell:'Sky bells',pilgrim:'Ghost pilgrims'}

/** Rare evenings of the island. */
export const FEASTS=['newyear','tet','moon','eclipse','bloodmoon','clouds','meteors','aurora'] as const
export type Feast=typeof FEASTS[number]
export const FEAST_NAMES:Record<Feast,string>={newyear:"New Year's Eve",tet:'Lunar New Year',moon:'Mid-Autumn night',eclipse:'Solar eclipse',bloodmoon:'Blood moon',clouds:'Sea of clouds',meteors:'Meteor shower',aurora:'Winter aurora'}

/** The disasters of the legends that change the whole Valley: who brings each one, and what it is called. */
export const DISASTERS=['time','space','mirror','magma','flood','storm','genesis'] as const
export type Disaster=typeof DISASTERS[number]
export const DISASTER_NAMES:Record<Disaster,{id:string;legend:string;title:string}>={
  time:{id:'dialga',legend:'Dialga',title:'Time stands still and runs backwards'},
  space:{id:'palkia',legend:'Palkia',title:'Space is cut into floating pieces'},
  mirror:{id:'giratina',legend:'Giratina',title:'An inverted Valley opens in the sky'},
  magma:{id:'groudon',legend:'Groudon',title:'The land splits and lava runs to the lake'},
  flood:{id:'kyogre',legend:'Kyogre',title:'The sea rises over the Valley'},
  storm:{id:'rayquaza',legend:'Rayquaza',title:'A great storm closes around the Valley'},
  genesis:{id:'arceus',legend:'Arceus',title:'Sacred light makes the land anew'},
}

/** The ruins of a lost age that appear over Lantern Valley for about a minute. */
export const RUINS=['gate','court','tomb','stars','tree'] as const
export type RuinKind=typeof RUINS[number]
export const RUIN_NAMES:Record<RuinKind,{name:string;title:string}>={
  gate:{name:'Celestial Gate',title:'A gate opens between the clouds'},
  court:{name:'Court of Judgement',title:'Ancient scales weigh the strength of the legends'},
  tomb:{name:'Void Tomb',title:'Nine chains hold a coffin shut'},
  stars:{name:'Star Observatory',title:'Great rings follow the formation of the pets'},
  tree:{name:'World Tree',title:'A sacred tree rises from the lake, its roots cover the Valley'},
}

/** The rare signs in the sky. `odds`: how many of them come in an hour that the island is watched. */
export const SIGNS=['souls','bloodmoon','totality','twins','nine','rent','lastday'] as const
export type SignKind=typeof SIGNS[number]
export type Rarity='Rare'|'Very rare'|'Legendary'|'Mythic'
export const ODDS:Record<Rarity,number>={Rare:.2,'Very rare':.07,Legendary:.02,Mythic:.006}
export const SIGN_NAMES:Record<SignKind,{name:string;rarity:Rarity;title:string;leads:string}>={
  souls:{name:'Rain of soul stars',rarity:'Rare',title:'Stars fall as souls and look for the legends they knew',leads:'The World Tree may answer'},
  bloodmoon:{name:'Red moon',rarity:'Rare',title:'Old grudges wake under a moon like blood',leads:'The Void Tomb may open'},
  totality:{name:'Total eclipse',rarity:'Very rare',title:'The moon covers the sun, and the stars come out by day',leads:'The Star Observatory may appear'},
  twins:{name:'Two moons',rarity:'Very rare',title:'A second moon rises, and the lake lifts to both of them',leads:'The Celestial Gate may open'},
  nine:{name:'Nine worlds in line',rarity:'Legendary',title:'Nine worlds stand in one line, and their light reaches the lake',leads:'The Court of Judgement, or Arceus itself, may answer'},
  rent:{name:'The sky torn in two',rarity:'Legendary',title:'Another sky looks in through the tear',leads:'Giratina or Palkia may reach through it'},
  lastday:{name:'The last day of the Valley',rarity:'Mythic',title:'A burning world falls, and all legends stand together',leads:'The blow may wake the Ancient'},
}
