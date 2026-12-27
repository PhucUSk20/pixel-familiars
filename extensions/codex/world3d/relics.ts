import type {Vec3} from './gl'
import {hex,type Builder,type Color} from './geometry'
import {bodyOf,lathe,type Body} from './bodies'
import {LINEUPS} from './evolution'
import {adventOf} from './advents'
import {CARD,PIPE,Vfx,mix} from './vfx'
import type {Place} from './place'
import type {World} from './world'

const {sin,cos,PI,min,max,hypot,abs,exp}=Math
const clamp=(v:number)=>max(0,min(1,v)),ramp=(v:number,a:number,b:number)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const c=(...list:string[])=>list.map(hex)
const [ROCK,ROCK2,PALE,DARK,GOLD,STEEL,WHITE,INK,WOOD,MOSS]=c('#8b8f93','#6f757b','#d9d4c6','#3b3f49','#e9c35a','#c9d4de','#f7f4ec','#23252d','#8a5f3a','#6d8a55')

/** A thing out of the story of a legend, about one unit high. `where` is the land that suits it. */
export type Relic={id:string;name:string;/** Whose it is: the id of the pet. */of:string;where?:'shore'|'high'|'low';/** What stays on the ground, and what floats above it when it is awake. */base:(b:Builder)=>void;thing:(b:Builder)=>void;/** Height of its middle above the ground. */lift:number;says:string}

// ---- Shared parts ----
const plinth=(b:Builder,stone:Color=ROCK,top:Color=PALE,h=.34)=>{b.tube([0,-.2,0],[0,h*.55,0],.33,.27,stone,8);b.tube([0,h*.55,0],[0,h,0],.21,.24,top,8);b.tube([0,h-.045,0],[0,h+.005,0],.255,.255,GOLD,8,.3)}
const boulder=(b:Builder,color:Color=ROCK)=>{b.ellipsoid([0,.08,0],[.42,.26,.36],color,1,0,.35);b.ellipsoid([.28,.02,.2],[.2,.15,.18],ROCK2,1,0,.35);b.ellipsoid([-.12,.27,.1],[.19,.05,.15],MOSS,1,0,.3)}
const orb=(b:Builder,color:Color,heart:Color,r=.2)=>{b.ellipsoid([0,0,0],[r,r,r],color,2,.55);b.ellipsoid([0,0,r*.62],[r*.52,r*.52,r*.45],heart,1,.95)}
/** A crystal with two points. */
const crystal=(b:Builder,r:number,h:number,color:Color,n=6,glow=.55,down=h)=>{b.tube([0,0,0],[0,h,0],r,.012,color,n,glow);b.tube([0,0,0],[0,-down,0],r,.012,color,n,glow*.75)}
const feather=(b:Builder,colors:Color[],glow:number)=>{const n=7;for(let i=0;i<n;i++){const y=-.36+i*.11,w=.15*sin((i+1.2)/(n+1.4)*PI)+.03,t=colors[i%colors.length],bend=.07*sin(i/n*PI);for(const s of [-1,1])b.triangle([bend,y+.1,0],[bend+s*w,y+.14,0],[bend,y-.05,0],t,[0,0,-3],glow),b.triangle([bend,y+.1,0],[bend+s*w,y+.14,0],[bend,y-.05,0],t,[0,0,3],glow)}b.tube([0,-.55,0],[.03,.42,0],.018,.01,WHITE,4,.4)}
const ring=(b:Builder,r:number,t:number,color:Color,glow=0,tilt=0,n=16)=>{for(let i=0;i<n;i++){const p=(k:number):Vec3=>{const a=k/n*PI*2;return [cos(a)*r,sin(a)*r*cos(tilt),sin(a)*r*sin(tilt)]};b.tube(p(i),p(i+1.05),t,t,color,5,glow)}}

/** One for every legend. The shapes are drawn after what the stories tell of them. */
export const RELICS:Relic[]=[
  {id:'adamant',name:'Adamant Crystal',of:'dialga',lift:.78,says:'Time holds its breath',base:b=>plinth(b,ROCK,PALE),thing:b=>{crystal(b,.2,.34,hex('#5aa7f2'),6,.6,.24);for(let i=0;i<4;i++){const a=i*PI/2+.4;b.tube([cos(a)*.2,-.12,sin(a)*.2],[cos(a)*.24,.1,sin(a)*.24],.05,.008,hex('#a8d8ff'),5,.7)}}},
  {id:'lustrous',name:'Lustrous Globe',of:'palkia',lift:.76,says:'Space folds softly around it',base:b=>plinth(b,ROCK,WHITE),thing:b=>{orb(b,hex('#f3b9dc'),hex('#fff0fa'),.23);ring(b,.32,.018,hex('#e89ac8'),.4,.5)}},
  {id:'griseous',name:'Griseous Core',of:'giratina',where:'low',lift:.82,says:'A shadow looks back at you',base:b=>{boulder(b,DARK);for(const [x,z,h] of [[.3,-.12,.4],[-.28,.18,.5],[-.05,-.32,.34]] as const)b.tube([x,.05,z],[x*1.3,h,z*1.3],.07,.01,INK,5)},thing:b=>{crystal(b,.16,.3,hex('#d9b648'),5,.45,.34);for(const s of [-1,1]){b.tube([s*.13,-.1,0],[s*.33,.12,0],.055,.02,INK,5);b.tube([s*.33,.12,0],[s*.3,.36,0],.03,.006,hex('#b22a45'),4,.5)}}},
  {id:'flute',name:'Azure Flute',of:'arceus',where:'high',lift:.72,says:'A song older than the world',base:b=>{plinth(b,PALE,WHITE,.42);for(const s of [-1,1])b.tube([s*.18,.4,0],[s*.18,.6,0],.022,.022,GOLD,5,.3)},thing:b=>{b.tube([-.4,0,0],[.4,.05,0],.055,.07,hex('#58b7e8'),8,.35);b.tube([.4,.05,0],[.5,.056,0],.095,.1,GOLD,8,.4);b.tube([-.44,-.003,0],[-.38,0,0],.075,.075,GOLD,8,.4);for(let i=0;i<5;i++)b.ellipsoid([-.2+i*.12,.07+.0065*i,0],[.022,.012,.022],INK,1);ring(b,.14,.014,GOLD,.5)}},
  {id:'colossus',name:'Golem Tablet',of:'regigigas',lift:.62,says:'Six dots begin to glow',base:b=>boulder(b,ROCK),thing:b=>{b.box([0,0,0],[.62,.72,.16],hex('#cfcabb'));b.box([0,.4,0],[.7,.09,.2],hex('#a9a595'));for(const s of [-1,1])for(let i=0;i<3;i++)b.ellipsoid([s*.13,.2-.19*i,.085],[.05,.05,.03],hex(i===1?'#e5604d':i?'#58a6e8':'#f2c14a'),1,.9);b.box([0,-.32,.07],[.42,.04,.05],hex('#5a9a55'))}},
  {id:'magma',name:'Magma Stone',of:'heatran',where:'low',lift:.42,says:'Heat rises out of the ground',base:b=>{b.ellipsoid([0,.02,0],[.5,.16,.44],hex('#4a332c'),1,0,.35);for(let i=0;i<5;i++){const a=i*1.257;b.box([cos(a)*.3,.13,sin(a)*.27],[.17,.03,.045],hex('#ff7a2c'),-a,.95)}},thing:b=>{b.ellipsoid([0,0,0],[.25,.22,.24],hex('#7a3b28'),1,0,.35);for(let i=0;i<6;i++){const a=i*1.05,y=.12*sin(i*2.3);b.ellipsoid([cos(a)*.21,y,sin(a)*.2],[.06,.05,.06],hex('#ff9238'),1,1)}}},
  {id:'capsule',name:'Broken Capsule',of:'mewtwo-m',lift:.62,says:'Something was made here, and left',base:b=>{b.tube([0,-.1,0],[0,.16,0],.38,.36,DARK,10);b.tube([0,.16,0],[0,.2,0],.33,.33,STEEL,10);for(let i=0;i<7;i++){const a=i*.9,h=i%3?.2+.1*(i%2):.42;b.box([cos(a)*.29,.2+h/2,sin(a)*.29],[.13,h,.02],hex('#b9d9ee'),PI/2-a,.3)}for(const s of [-1,1])b.tube([s*.36,.02,.1],[s*.62,.02,.34],.035,.035,INK,5)},thing:b=>{b.ellipsoid([0,0,0],[.11,.15,.11],hex('#c6a3ee'),2,.75);ring(b,.2,.012,hex('#e8d2ff'),.8,1.35);ring(b,.27,.01,hex('#b27cf0'),.8,1.1)}},
  {id:'helix',name:'Gene Helix',of:'mewtwo-f',lift:.72,says:'Two threads of the same dream',base:b=>{b.tube([0,-.1,0],[0,.14,0],.32,.3,DARK,8);b.tube([0,.14,0],[0,.18,0],.22,.22,hex('#f08cc8'),8,.7)},thing:b=>{for(let i=0;i<11;i++){const y=-.4+i*.08,p=(k:number,s:number):Vec3=>[cos(k*.62+s)*.15,-.4+k*.08,sin(k*.62+s)*.15];for(const s of [0,PI])if(i<10)b.tube(p(i,s),p(i+1.05,s),.024,.024,s?hex('#f08cc8'):hex('#b48cf5'),4,.6);if(i%2)b.tube(p(i,0),p(i,PI),.012,.012,WHITE,4,.6);void y}}},
  {id:'silver-wing',name:'Silver Wing',of:'lugia',where:'shore',lift:.86,says:'The sea grows calm',base:b=>{boulder(b,hex('#8fa0ad'));b.tube([0,.28,0],[0,.36,0],.09,.06,PALE,6)},thing:b=>feather(b,c('#dfe9f4','#bcd0e6'),.4)},
  {id:'rainbow-wing',name:'Rainbow Wing',of:'ho-oh',where:'high',lift:.88,says:'A rainbow answers far away',base:b=>{b.tube([0,-.1,0],[0,.2,0],.34,.28,hex('#a8402f'),8);b.tube([0,.2,0],[0,.27,0],.33,.33,GOLD,8,.3)},thing:b=>feather(b,c('#ff5a4a','#ffa23c','#ffe05a','#6fd66a','#54b6f2','#9a7cf0'),.55)},
  {id:'red-orb',name:'Red Orb',of:'groudon',where:'high',lift:.7,says:'The ground hums under your feet',base:b=>plinth(b,hex('#7a4a3a'),hex('#c98f6c')),thing:b=>{orb(b,hex('#e23a2c'),hex('#ffb25a'));b.box([0,-.2,0],[.26,.06,.26],GOLD,.4,.3)}},
  {id:'blue-orb',name:'Blue Orb',of:'kyogre',where:'shore',lift:.7,says:'Waves turn towards the shore',base:b=>plinth(b,hex('#4a6a86'),hex('#a9cbe0')),thing:b=>{orb(b,hex('#2f6fe0'),hex('#9fe4ff'));b.box([0,-.2,0],[.26,.06,.26],hex('#dfe8ee'),.4,.3)}},
  {id:'jade-orb',name:'Jade Orb',of:'rayquaza',where:'high',lift:.86,says:'The wind comes down from very high',base:b=>{plinth(b,hex('#5f7a5c'),hex('#b9d3a4'));for(let i=0;i<9;i++){const a=i*.75,h=.34+i*.045;b.tube([cos(a)*.24,h,sin(a)*.24],[cos(a+.78)*.24,h+.045,sin(a+.78)*.24],.035,.03,hex('#2f9a5c'),5,.15)}},thing:b=>orb(b,hex('#2fb56a'),hex('#e8ff9a'),.18)},
  {id:'soul-dew',name:'Soul Dew',of:'latias',where:'shore',lift:.66,says:'It keeps watch over the water',base:b=>{b.tube([0,-.1,0],[0,.22,0],.3,.2,PALE,10);b.tube([0,.22,0],[0,.3,0],.36,.4,WHITE,10);b.tube([0,.29,0],[0,.31,0],.34,.34,hex('#7cc9ee'),10,.6)},thing:b=>{b.tube([0,0,0],[0,.24,0],.15,.01,hex('#a7c8ff'),8,.7);b.ellipsoid([0,-.02,0],[.155,.15,.155],hex('#8fb4ff'),2,.7)}},
  {id:'mask',name:'Twin Stones',of:'latios',where:'shore',lift:.74,says:'Two lights fly side by side',base:b=>plinth(b,ROCK,PALE),thing:b=>{for(const s of [-1,1]){const t=hex(s<0?'#e8536a':'#4d7ff0');b.ellipsoid([s*.17,.02*s,0],[.14,.2,.09],t,2,.45);b.triangle([s*.17,.14,.1],[s*.17-.07,-.06,.1],[s*.17+.07,-.06,.1],WHITE,[0,0,-2],.9)}}},
  {id:'meteor',name:'Fallen Meteorite',of:'deoxys',lift:.46,says:'Its heart comes from another star',base:b=>{for(let i=0;i<9;i++){const a=i*.698;b.ellipsoid([cos(a)*.46,.03,sin(a)*.42],[.15,.1+.03*(i%3),.13],ROCK2,1,0,.4)}b.ellipsoid([0,0,0],[.42,.06,.38],DARK,1)},thing:b=>{b.ellipsoid([0,0,0],[.27,.23,.25],hex('#5b4a55'),1,0,.4);for(const [x,y,z] of [[.2,.1,.12],[-.14,.14,.16],[.02,-.08,.23],[-.22,-.02,-.08],[.1,.05,-.22]] as const)b.ellipsoid([x,y,z],[.065,.06,.06],hex('#ff7ab0'),1,1)}},
  {id:'light-stone',name:'Light Stone',of:'reshiram',lift:.7,says:'A white flame asks for the truth',base:b=>plinth(b,PALE,WHITE),thing:b=>{b.ellipsoid([0,0,0],[.23,.23,.23],WHITE,2,.6);ring(b,.235,.02,hex('#ff9a4a'),.7,.5);ring(b,.235,.016,hex('#ffd6a0'),.7,2)}},
  {id:'dark-stone',name:'Dark Stone',of:'zekrom',lift:.7,says:'Blue sparks ask for an ideal',base:b=>plinth(b,DARK,ROCK2),thing:b=>{b.ellipsoid([0,0,0],[.23,.23,.23],INK,2);ring(b,.235,.02,hex('#4fb6ff'),.95,.5);ring(b,.235,.016,hex('#8fe0ff'),.95,2)}},
  {id:'splicers',name:'DNA Splicers',of:'kyurem',where:'high',lift:.74,says:'It remembers being one with others',base:b=>{for(const [x,z,h,r] of [[0,0,.42,.17],[.24,.08,.3,.12],[-.22,.12,.34,.13],[.04,-.26,.26,.11]] as const)b.tube([x,-.1,z],[x*1.35,h,z*1.35],r,.015,hex('#a9e4f6'),5,.25)},thing:b=>{for(const s of [-1,1]){b.tube([s*.03,-.24,0],[s*.16,.06,0],.05,.05,hex('#8d95a3'),6);b.tube([s*.16,.06,0],[s*.05,.34,0],.045,.008,s<0?hex('#fff3e4'):INK,6,s<0?.4:0);b.ellipsoid([s*.16,.06,0],[.06,.06,.06],hex('#ffd23f'),1,.6)}b.box([0,-.22,0],[.16,.09,.09],hex('#5fc9e8'),0,.4)}},
  {id:'antler',name:'Life Tree Sprout',of:'xerneas',lift:.55,says:'Flowers open in eight colours',base:b=>{b.ellipsoid([0,.02,0],[.44,.13,.4],MOSS,1,0,.3);for(let i=0;i<7;i++){const a=i*.9;b.ellipsoid([cos(a)*.34,.14,sin(a)*.3],[.05,.035,.05],c('#ffd1ec','#fff2a6','#b9e6ff')[i%3],1,.4)}},thing:b=>{const T=hex('#3e6fd0');b.tube([0,-.48,0],[0,.02,0],.05,.04,hex('#2f3f63'),6);for(const s of [-1,1]){b.tube([0,0,0],[s*.24,.22,0],.035,.028,T,5,.2);b.tube([s*.24,.22,0],[s*.2,.46,0],.026,.012,T,5,.3);b.tube([s*.24,.22,0],[s*.42,.36,0],.024,.012,T,5,.3);b.tube([s*.12,.11,0],[s*.08,.34,0],.02,.01,T,5,.3);for(const [i,[x,y]] of [[.2,.48],[.43,.38],[.08,.36],[.32,.29]].entries())b.ellipsoid([s*x,y,0],[.045,.05,.04],c('#ff6f7d','#ffd84f','#62d0ff','#b78cff')[i],1,1)}}},
  {id:'cocoon',name:'Cocoon of Destruction',of:'yveltal',where:'low',lift:.62,says:'It beats once, like a heart',base:b=>{b.ellipsoid([0,.02,0],[.42,.12,.38],hex('#3a2a30'),1,0,.35);for(let i=0;i<5;i++){const a=i*1.257+.3;b.tube([cos(a)*.36,0,sin(a)*.33],[cos(a)*.2,.42,sin(a)*.18],.035,.012,INK,4)}},thing:b=>{lathe(b,[[-.42,.04],[-.3,.17],[-.05,.25],[.18,.2],[.38,.07],[.48,.01]],hex('#8a1f33'),9,.12);for(let i=0;i<9;i++){const a=i*.698;b.tube([cos(a)*.2,-.22,sin(a)*.2],[cos(a+.7)*.19,.22,sin(a+.7)*.19],.013,.01,hex('#ff4a5e'),4,.9)}}},
  {id:'cube',name:'Zygarde Cube',of:'zygarde',where:'low',lift:.6,says:'Cells wake in the grass around it',base:b=>{boulder(b,ROCK2);for(let i=0;i<5;i++){const a=i*1.257;b.ellipsoid([cos(a)*.46,.06,sin(a)*.42],[.045,.05,.045],hex('#5be05a'),1,1)}},thing:b=>{b.box([0,0,0],[.34,.34,.34],hex('#dfe6e2'),.6);for(const y of [-.12,.12])b.box([0,y,0],[.36,.035,.36],INK,.6);for(let i=0;i<4;i++){const a=.6+i*PI/2;b.ellipsoid([sin(a)*.17,0,cos(a)*.17],[.075,.075,.075],hex('#58e06a'),1,1)}}},
  {id:'bottle',name:'Prison Bottle',of:'hoopa',lift:.72,says:'Something inside would like to come out',base:b=>{plinth(b,hex('#b28a5c'),hex('#e6c68c'))},thing:b=>{lathe(b,[[-.28,.1],[-.24,.16],[-.1,.2],[.06,.14],[.16,.07],[.24,.065]],hex('#6f4a9a'),10,.12);lathe(b,[[.24,.1],[.3,.1],[.36,.03]],hex('#e88ab8'),10,.3);ring(b,.26,.024,GOLD,.45,.2);for(const s of [-1,1])b.tube([s*.12,.06,0],[s*.24,.2,0],.025,.012,GOLD,5,.3)}},
  {id:'sun-flute',name:'Sun Flute',of:'solgaleo',where:'high',lift:.74,says:'The day answers',base:b=>plinth(b,hex('#c99a52'),hex('#f2d9a0')),thing:b=>{for(let i=0;i<5;i++)b.tube([-.2+i*.1,-.2+.03*i,0],[-.2+i*.1,.16+.03*abs(i-2),0],.042,.042,hex(i%2?'#ffcf5a':'#ff9f3a'),7,.35);b.box([0,-.02,.02],[.52,.06,.1],hex('#f7f0de'));b.ellipsoid([0,-.02,.08],[.08,.08,.04],hex('#ff6a3a'),1,.9);for(let i=0;i<8;i++){const a=i*PI/4;b.tube([cos(a)*.08,-.02+sin(a)*.08,.08],[cos(a)*.15,-.02+sin(a)*.15,.08],.018,.004,GOLD,4,.7)}}},
  {id:'moon-flute',name:'Moon Flute',of:'lunala',where:'high',lift:.74,says:'The night answers',base:b=>plinth(b,hex('#4a4a80'),hex('#b7b5e6')),thing:b=>{for(let i=0;i<5;i++)b.tube([-.2+i*.1,-.2+.03*(4-i),0],[-.2+i*.1,.16+.03*abs(i-2),0],.042,.042,hex(i%2?'#8f8af0':'#5e58c4'),7,.35);b.box([0,-.02,.02],[.52,.06,.1],hex('#ecebff'));for(let i=0;i<9;i++){const a=.7+i*.52;b.ellipsoid([cos(a)*.085,-.02+sin(a)*.085,.08],[.032-.0022*abs(i-4)*2,.032-.0022*abs(i-4)*2,.02],hex('#fff2b0'),1,1)}}},
  {id:'prism',name:'Dark Prism',of:'necrozma',where:'low',lift:.74,says:'It drinks the light around it',base:b=>{b.ellipsoid([0,.02,0],[.4,.12,.36],INK,1,0,.35);for(const [x,z,h] of [[.24,.1,.3],[-.26,.02,.38],[.02,-.27,.26]] as const)b.tube([x,0,z],[x*1.3,h,z*1.3],.08,.01,hex('#39405a'),4)},thing:b=>{crystal(b,.17,.32,hex('#2a2d42'),4,.05,.32);b.tube([0,-.02,0],[0,.2,0],.1,.01,hex('#ffffff'),4,1);for(let i=0;i<4;i++){const a=i*PI/2;b.ellipsoid([cos(a)*.2,.02,sin(a)*.2],[.03,.03,.03],c('#ff6b6b','#ffe066','#69db7c','#74c0fc')[i],1,1)}}},
  {id:'rusted-sword',name:'Rusted Sword',of:'zacian',lift:.82,says:'The blade remembers its king',base:b=>{boulder(b);b.box([0,.3,0],[.24,.06,.13],ROCK2)},thing:b=>{const RUST=hex('#a9744a'),EDGE=hex('#7fc3ee');
    // It stands with its point in the stone, as it was found.
    for(const s of [-1,1]){b.quad([0,.2,.035],[s*.085,.17,0],[s*.07,-.42,0],[0,-.55,.02],EDGE,[0,0,-2],.35);b.quad([0,.2,-.035],[s*.085,.17,0],[s*.07,-.42,0],[0,-.55,-.02],EDGE,[0,0,2],.35);b.tube([s*.04,.24,0],[s*.3,.33,0],.045,.02,GOLD,5,.3);b.tube([s*.3,.33,0],[s*.33,.2,0],.022,.006,GOLD,5,.3)}
    b.box([0,.22,0],[.2,.08,.1],RUST);b.tube([0,.24,0],[0,.5,0],.034,.03,hex('#5a3b63'),6);b.ellipsoid([0,.54,0],[.055,.055,.055],hex('#e05a7a'),1,.7)}},
  {id:'rusted-shield',name:'Rusted Shield',of:'zamazenta',lift:.56,says:'It still stands between you and the dark',base:b=>boulder(b),thing:b=>{const rows=[[.38,.12],[.3,.3],[.08,.34],[-.18,.24],[-.4,.02]];
    for(let i=0;i<4;i++){const [y0,w0]=rows[i],[y1,w1]=rows[i+1];for(const s of [-1,1])for(const z of [1,-1])b.quad([0,y0,.1*z],[s*w0,y0,.02*z],[s*w1,y1,.02*z],[0,y1,.1*z],hex(i%2?'#c43b45':'#b03440'),[0,0,-3*z],.08);for(const s of [-1,1])b.tube([s*w0,y0,.02],[s*w1,y1,.02],.026,.026,GOLD,5,.3)}
    b.ellipsoid([0,.08,.1],[.1,.13,.04],GOLD,1,.4);for(const s of [-1,1])b.tube([s*.05,.1,.12],[s*.2,.26,.07],.022,.008,WHITE,4,.4)}},
  {id:'wishing-star',name:'Wishing Star',of:'eternatus',where:'low',lift:.6,says:'Dark red light seeps into the ground',base:b=>{b.ellipsoid([0,.02,0],[.44,.11,.4],hex('#40252f'),1,0,.35);for(let i=0;i<4;i++){const a=i*1.57+.5;b.box([cos(a)*.3,.1,sin(a)*.27],[.2,.025,.035],hex('#ff3a6a'),-a,.95)}},thing:b=>{for(let i=0;i<5;i++){const a=PI/2+i*1.257;b.tube([0,0,0],[cos(a)*.31,sin(a)*.31,0],.11,.012,hex(i%2?'#d42a5c':'#f04a78'),4,.6)}b.ellipsoid([0,0,0],[.11,.11,.1],hex('#ffd0dc'),1,1)}},
  {id:'ice-carrot',name:'Iceroot Carrot',of:'calyrex-ice',where:'high',lift:.56,says:'Hooves ring on ice',base:b=>{b.ellipsoid([0,.02,0],[.42,.13,.38],hex('#e9f4fa'),1,0,.3);b.ellipsoid([.2,.1,.14],[.14,.1,.13],WHITE,1,0,.3)},thing:b=>{b.tube([0,.12,0],[0,-.34,0],.13,.015,hex('#8fd8f2'),7,.35);for(let i=0;i<3;i++)b.tube([0,.02-.1*i,0],[0,0-.1*i,0],.132-.028*i,.126-.028*i,hex('#d8f4ff'),7,.5);for(let i=0;i<5;i++){const a=i*1.257;b.tube([0,.12,0],[cos(a)*.15,.38,sin(a)*.15],.03,.006,hex('#bfeedd'),4,.3)}}},
  {id:'shade-carrot',name:'Shaderoot Carrot',of:'calyrex-shadow',where:'low',lift:.56,says:'Hooves pass without a sound',base:b=>{b.ellipsoid([0,.02,0],[.42,.13,.38],hex('#4a3f5e'),1,0,.3);for(let i=0;i<3;i++){const a=i*2.1;b.box([cos(a)*.32,.2,sin(a)*.3],[.14,.32,.06],ROCK2,a)}},thing:b=>{b.tube([0,.12,0],[0,-.34,0],.13,.015,hex('#5c4a9c'),7,.25);for(let i=0;i<3;i++)b.tube([0,.02-.1*i,0],[0,0-.1*i,0],.132-.028*i,.126-.028*i,hex('#9a86e8'),7,.6);for(let i=0;i<5;i++){const a=i*1.257;b.tube([0,.12,0],[cos(a)*.15,.38,sin(a)*.15],.03,.006,hex('#3f6a63'),4,.2)}}},
  {id:'scarlet-book',name:'Scarlet Book',of:'koraidon',lift:.72,says:'Pages turn back to the first days',base:b=>plinth(b,hex('#9a6a44'),hex('#e0b98a')),thing:b=>book(b,hex('#c8452f'),hex('#f2a24a'))},
  {id:'violet-book',name:'Violet Book',of:'miraidon',lift:.72,says:'Pages turn to days that have not been',base:b=>plinth(b,hex('#565a78'),hex('#b9bfe4')),thing:b=>book(b,hex('#6a3fc0'),hex('#9fe4ff'))},
  {id:'tera-disc',name:'Terastal Shard',of:'terapagos',where:'low',lift:.76,says:'Eighteen lights run through it',base:b=>{for(const [x,z,h,t] of [[.26,.08,.3,'#8fe6ff'],[-.24,.14,.36,'#ffb3e6'],[.02,-.27,.28,'#fff0a0']] as const)b.tube([x,-.05,z],[x*1.3,h,z*1.3],.1,.012,hex(t),5,.45);b.ellipsoid([0,.02,0],[.36,.1,.32],PALE,1,0,.3)},thing:b=>{for(let i=0;i<9;i++){const a=i*.698,p=(q:number,r:number,y:number):Vec3=>[cos(q)*r,y,sin(q)*r],t=c('#ff8a8a','#ffc46b','#fff07a','#93e88a','#7fe0e0','#7fb4ff','#b39bff','#f49be0','#ffffff')[i];b.triangle([0,.3,0],p(a,.22,0),p(a+.72,.22,0),t,[0,0,0],.6);b.triangle([0,-.24,0],p(a,.22,0),p(a+.72,.22,0),t,[0,0,0],.4)}}},
]
function book(b:Builder,cover:Color,seal:Color){for(const s of [-1,1]){b.quad([0,-.05,-.21],[s*.31,.05,-.21],[s*.31,.05,.21],[0,-.05,.21],cover,[0,4,0],.1);b.quad([0,-.02,-.19],[s*.28,.075,-.19],[s*.28,.075,.19],[0,-.02,.19],WHITE,[0,-4,0],.25);for(let i=0;i<4;i++){const z=-.12+i*.08;b.quad([s*.05,.003,z],[s*.22,.062,z],[s*.22,.062,z+.02],[s*.05,.003,z+.02],i===1?seal:WOOD,[0,-4,0],i===1?.8:0)}}b.ellipsoid([0,-.07,.0],[.05,.04,.05],seal,1,.9)}

const bodies=new Map<string,Body>()
const thingOf=(r:Relic)=>{let b=bodies.get(r.id);if(!b)bodies.set(r.id,b=bodyOf(r.thing));return b}
const ownerOf=(id:string)=>LINEUPS.flatMap(l=>l.members).find(m=>m.id===id)!
export const toneOf=(r:Relic)=>{const {color,accent}=adventOf(ownerOf(r.of).forms[0]);return {color,accent}}

/** How large they are on the map, how close the traveller has to come, how long one stays awake, and how long it rests after that. */
const LARGE=1.05,REACH=1.9,AWAKE=9,REST=5
export type Spot={relic:Relic;x:number;y:number;z:number;yaw:number}
const spots=new WeakMap<Place,Spot[]>()
/** Finds a corner for each: beside something that stands there already, on land that suits it, away from the ways of the pets. The same every time. */
export function enshrine(place:Place){
  const shared=place.region.cycle||place.region.id==='grand'||place.region.id==='valley',own=LINEUPS.filter(l=>l.gen===place.region.gen).flatMap(l=>l.members.map(m=>m.id)),list=RELICS.filter(r=>shared||own.includes(r.of)),{radius,home:[hx,hz]}=place.region,done:Spot[]=[],t=place.temple
  const corners:{x:number;z:number;y:number;by:number;shore:number;cover:number}[]=[]
  let high=-9,low=99
  for(let i=0;i<1700;i++){
    const a=i*2.39996,r=radius*.86*Math.sqrt((i+.5)/1700),x=cos(a)*r,z=sin(a)*r
    // The floor of the arena is for duels.
    if(hypot(x-hx,z-hz)<(place.region.id==='grand'?17.5:4)||place.wet(x,z)||!place.footing(x,z,.62)||place.lava(x,z)<1.4||t&&(hypot(x-t.x,z-t.z)<t.peak.wide+3.2||place.temple!.bell&&hypot(x-t.bell[0],z-t.bell[2])<2.4))continue
    let by=9;for(const o of place.obstacles)if(!o.aloft&&!o.isle)by=min(by,hypot(o.x-x,o.z-z)-o.r)
    if(by<.55)continue
    const y=place.surface(x,z);high=max(high,y);low=min(low,y);corners.push({x,z,y,by,shore:place.shore(x,z),cover:place.cover(x,z)})
  }
  const gap=shared?5.2:4.2
  place.apart=true
  for(const relic of list){
    let best:typeof corners[number]|undefined,least=1/0
    for(const q of corners){
      const near=done.length?min(...done.map(s=>hypot(s.x-q.x,s.z-q.z))):99
      if(near<gap)continue
      const up=(q.y-low)/(high-low||1),suits=relic.where==='shore'?min(1,abs(q.shore-1.7)/6):relic.where==='high'?1-up:relic.where==='low'?up:.35
      // `seed`: each looks for another part of the map first.
      const a=(RELICS.indexOf(relic)*2.39996)%(PI*2),far=hypot(q.x-cos(a)*radius*.55,q.z-sin(a)*radius*.55)/radius,cost=suits*1.5+min(3,q.by)*.3+far*.8-min(near,9)*.05+q.cover*2.2
      if(cost<least){least=cost;best=q}
    }
    if(!best)continue
    const {x,z,y}=best,yaw=PI*.2+.5*sin(done.length*2.3),spot:Spot={relic,x,z,y,yaw}
    done.push(spot);corners.splice(corners.indexOf(best),1)
    place.put(x,z,.4*LARGE,1*LARGE,(b,u,v,w)=>{const {shift,scale}=b;b.shift=[u*scale+shift[0],v*scale+shift[1],w*scale+shift[2]];b.scale=scale*LARGE;relic.base(b);b.shift=shift;b.scale=scale})
    place.glim([x,y+.7,z],2.2,.35)
  }
  place.apart=false
  spots.set(place,done);return done
}
export const relicsOf=(place:Place)=>spots.get(place)??[]

type Woken={t:number;first:boolean}
/** The relics of this map. Whoever comes close can wake one: it is remembered, lights up, and calls the legend it belongs to. */
export class Relics{
  readonly vfx=new Vfx()
  /** Which ones the viewer has found, on any map. The page keeps them. */
  found:ReadonlySet<string>=new Set()
  /** Told when another one was found. */
  onFind?:(ids:string[])=>void
  private awake=new Map<string,Woken>()
  private beacon?:{id:string;t:number}
  /** All of them are found: they shine together for a while. */
  private glory=-1
  constructor(readonly spots:readonly Spot[]){}
  get total(){return RELICS.length}
  /** The one the traveller stands at. */
  near(world:World){const {hero}=world;return hero.ride?undefined:this.spots.filter(s=>hypot(s.x-hero.x,s.z-hero.z)<REACH&&abs(s.y-hero.y)<1.8).sort((a,b)=>hypot(a.x-hero.x,a.z-hero.z)-hypot(b.x-hero.x,b.z-hero.z))[0]}
  /** Wake it. Answers with what to tell the viewer. */
  wake(world:World,spot:Spot):string{
    const {relic}=spot,name=ownerOf(relic.of).name??ownerOf(relic.of).forms[0]
    if(this.awake.has(relic.id))return 'The '+relic.name+' is awake already'
    const first=!this.found.has(relic.id);this.awake.set(relic.id,{t:0,first});if(this.beacon?.id===relic.id)this.beacon=undefined
    if(first){this.found=new Set([...this.found,relic.id]);this.onFind?.([...this.found])}
    // Its legend answers where it stands, or comes through the circles.
    const pet=world.find(relic.of),here=!!pet&&!pet.passage
    if(here&&world.idle(pet!))world.greet(relic.of);else if(!pet&&!world.prayer.busy)world.prayer.call(world,false,relic.of)
    const count=this.spots.length&&this.found.size===RELICS.length&&first
    if(count){this.glory=0;world.bell.ring('called')}
    return relic.name+' · '+relic.says+' · '+(count?'all '+RELICS.length+' relics are found, and every legend knows your name':here?name+' answers':!pet&&world.gathering?.called?.id===relic.of?'the circles call '+name:name+' hears it')+(first&&!count?' · '+this.found.size+' of '+RELICS.length+' found':'')
  }
  /** Lights up one that was not found yet, the closest to `from`. Answers with a hint. */
  hint(from:readonly [number,number]){
    const open=this.spots.filter(s=>!this.found.has(s.relic.id)).sort((a,b)=>hypot(a.x-from[0],a.z-from[1])-hypot(b.x-from[0],b.z-from[1])),next=open.find(s=>s.relic.id!==this.beacon?.id)??open[0]
    if(!next)return this.found.size>=RELICS.length?'All '+RELICS.length+' relics are found':'Every relic of this map is found · '+this.found.size+' of '+RELICS.length+' in all'
    this.beacon={id:next.relic.id,t:0}
    return 'A light stands over the '+next.relic.name+' · click it, or walk there and press G · '+this.found.size+' of '+RELICS.length+' found'
  }
  /** How far one is awake, 0..1. */
  power(id:string){const w=this.awake.get(id);return max(w?ramp(w.t,0,.7)*(1-ramp(w.t,AWAKE-2,AWAKE)):0,this.glory>=0?ramp(this.glory,0,2)*(1-ramp(this.glory,20,24)):0)}
  /** Hands out the floating part of each one. */
  each(world:World,draw:(body:Body,at:Vec3,yaw:number,size:number,shine:number,tone:Vec3)=>void){
    for(const s of this.spots){const q=this.power(s.relic.id),w=this.awake.get(s.relic.id),{color}=toneOf(s.relic),found=this.found.has(s.relic.id);draw(thingOf(s.relic),[s.x,s.y+(s.relic.lift+.34*q)*LARGE+(q||found?.035*sin(world.time*1.3+s.x)*(.4+q):0),s.z],s.yaw+(w?ramp(w.t,0,AWAKE)*PI*4:0),LARGE*(1+.22*q),.55*q,color)}
  }
  update(world:World,dt:number){
    const {vfx,awake}=this,{stage,view}=world.effects,{time}=world,{random}=world
    vfx.begin(time);vfx.right=stage.vfx.right;vfx.up=stage.vfx.up;vfx.eye=stage.vfx.eye;vfx.magnify=max(1,min(1.6,view.half/11))
    for(const [id,w] of awake)if((w.t+=dt)>AWAKE+REST)awake.delete(id)
    if(this.glory>=0&&(this.glory+=dt)>24)this.glory=-1
    if(this.beacon&&(this.beacon.t+=dt)>14)this.beacon=undefined
    for(const s of this.spots){
      const {relic}=s;if(hypot(s.x-view.x,s.z-view.z)>view.reach*1.5+3)continue
      const q=this.power(relic.id),w=awake.get(relic.id),found=this.found.has(relic.id),{color,accent}=toneOf(relic),soft=mix(color,[1,1,1],.35),foot:Vec3=[s.x,s.y+.06,s.z],heart:Vec3=[s.x,s.y+(relic.lift+.34*q)*LARGE,s.z]
      // A found one keeps a faint circle; one that waits glints now and then.
      if(found)vfx.card(foot,.62,color,.42+.4*q,CARD.circle,{flat:true,spin:time*.12,seed:RELICS.indexOf(relic),t:1})
      else{const g=max(0,sin(time*.9+s.x*3+s.z))**14;if(g>.02)vfx.card(heart,.42,soft,g,CARD.star,{spin:.4})}
      vfx.card(heart,.62+.5*q,color,.16+.4*q,CARD.glow)
      if(this.beacon?.id===relic.id){const u=this.beacon.t,k=ramp(u,0,.8)*(1-ramp(u,12,14));vfx.pipe(foot,[s.x,s.y+15,s.z],.5,soft,.75*k,PIPE.column);vfx.card(foot,1.3+.3*sin(time*2.6),color,.8*k,CARD.ring,{flat:true});vfx.card([s.x,s.y+2.2+.2*sin(time*2.2),s.z],.5,soft,k,CARD.star,{spin:time*.3})}
      if(q<.01)continue
      const t=w?.t??this.glory
      // The circle of its legend opens on the ground, and smaller ones rise from it one after the other.
      vfx.card(foot,(1.1+1.5*q),color,.95*q,CARD.circle,{flat:true,spin:time*.35,t:ramp(t,0,1.1),seed:RELICS.indexOf(relic)});vfx.card([s.x,s.y+.1,s.z],2*q,accent,.7*q,CARD.circle,{flat:true,spin:-time*.5,t:ramp(t,.3,1.3),seed:RELICS.indexOf(relic)+2})
      for(let i=0;i<4;i++){const u=(time*.22+i/4)%1;vfx.card([s.x,s.y+.2+u*3.4,s.z],1.25*(1-.65*u),i%2?accent:color,sin(u*PI)*.9*q,CARD.circle,{normal:[.12*sin(time+i),1,.12*cos(time+i)],spin:time*(i%2?.8:-.7)+i,t:1,seed:i+4})}
      vfx.card(heart,1.15*q,soft,.75*q,CARD.star,{spin:time*.25});vfx.pipe(foot,[s.x,s.y+9*q,s.z],.55,color,.42*q,PIPE.column,s.x)
      for(let i=0;i<8;i++){const a=i*PI/4+time*.8,r=.85+.12*sin(time*2+i);vfx.gem([s.x+cos(a)*r,s.y+.7+.35*sin(time*1.4+i*1.9),s.z+sin(a)*r],[0,1,0],.16*q,.05*q,i%2?accent:color,.8,q)}
      if(t<1.4){const e=ramp(t,0,1.4);for(let i=0;i<2;i++)vfx.card(foot,(.6+(6-2*i)*e),i?accent:color,(1-e)*.9,CARD.ring,{flat:true})}
      if(random()<dt*14*q){const a=random()*PI*2;stage.spark([s.x+cos(a)*.7,s.y+.1,s.z+sin(a)*.7],[-cos(a)*.2,1.1+random()*1.3,-sin(a)*.2],i2(random())?color:accent,.07,1.6,0)}
      world.effects.light??={at:heart,radius:4.5,color:color.map(v=>v*.8*q) as Vec3}
    }
    void exp
  }
}
const i2=(v:number)=>v<.6
