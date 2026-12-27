// Shared by the extension host, both webviews and the offline renderer.
export const modes={
  living:'Living World',zen:'Zen',focus:'Deep Focus',rainy:'Rainy Day',night:'Night',
} as const
export type Mode=keyof typeof modes
export const bells={all:'All events',done:'AI completion only',off:'Off'} as const
export type BellMode=keyof typeof bells
export const isMode=(v:unknown):v is Mode=>typeof v==='string'&&Object.hasOwn(modes,v)
export const isBell=(v:unknown):v is BellMode=>typeof v==='string'&&Object.hasOwn(bells,v)
export const channels={
  volume:['Volume','Master',50],water:['WaterVolume','Brook & sea',100],wind:['WindVolume','Wind & leaves',100],
  rain:['RainVolume','Rain & storm',100],nature:['NatureVolume','Wildlife',100],petVolume:['PetVolume','Pets',100],
  battle:['BattleVolume','Combat',75],bell:['BellVolume','Temple bell',50],
} as const
export const channelKeys=Object.keys(channels) as (keyof typeof channels)[]
export type Levels={all:number;pets:number;bell:number;water:number;wind:number;rain:number;nature:number;battle:number;mode:Mode;events:BellMode}
export const defaults:Levels={all:.5,pets:1,bell:.5,water:1,wind:1,rain:1,nature:1,battle:.75,mode:'living',events:'all'}
export type Settings={on:boolean;pets:boolean;mode:Mode;events:BellMode}&Record<keyof typeof channels,number>
const profiles={
  living:{wind:1,water:1,rain:1,nature:1,pets:1,battle:1,bell:1,gap:4},
  zen:{wind:.58,water:1,rain:.25,nature:.74,pets:.22,battle:0,bell:.55,gap:22},
  focus:{wind:.38,water:.44,rain:.3,nature:0,pets:0,battle:0,bell:.8,gap:0},
  rainy:{wind:.68,water:.9,rain:1,nature:.25,pets:.17,battle:0,bell:.55,gap:15},
  night:{wind:.54,water:.46,rain:.22,nature:1,pets:.095,battle:0,bell:.28,gap:24},
}
export function balance(l:Levels){
  const p=profiles[l.mode],pets=p.pets*l.pets
  // Old installations can have a 300% bell and two 15% sliders. Protect that mix without writing preferences.
  const bell=Math.min(1,l.bell)*p.bell*(pets>0?Math.min(1,Math.max(.1,l.pets*1.1)):1)
  return {...l,wind:p.wind*l.wind,water:p.water*l.water,rain:p.rain*l.rain,nature:p.nature*l.nature,
    battle:p.battle*l.battle,pets,bell:l.events==='off'?0:bell,gap:p.gap,
    completeOnly:l.mode==='focus'||l.events==='done'}
}
