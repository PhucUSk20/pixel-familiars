import type {Vec3} from './gl'
import {hex,type Builder,type Color} from './geometry'
import {LOOKS,SOUL_STYLES,type Look,type SoulStyle} from './choices'
import {bodyOf,veil,type Body,type Ring} from './bodies'
export {LOOKS,SOUL_STYLES,type Look,type SoulStyle}

const {sin,cos,PI,min,max}=Math
type Coat=[body:string,deep:string,light:string]
/** Five coats of each look: the body, its lower part, and its light. */
const COATS:Record<Look,Coat[]>={
  flame:[['#bfeaff','#5aa8ff','#7cc8ff'],['#c9ffe6','#4fd9a4','#7ff0c4'],['#f0d3ff','#a878ff','#c79cff'],['#ffd9e6','#ff83ad','#ffa3c4'],['#fff0bf','#ffb84f','#ffd27a']],
  grove:[['#eefbe6','#a9e09a','#bff5ae'],['#e4fbf2','#8fdcc4','#a8f2dc'],['#f9fbe0','#d3dc84','#ecf59c'],['#f3f0ff','#b9b0ec','#cfc6ff'],['#fdeee6','#f0b896','#ffcfae']],
  fox:[['#fff6ea','#ffc9a0','#ffcf9c'],['#eaf4ff','#a5c8f5','#a9d4ff'],['#fff0f4','#f7afc6','#ffb9d2'],['#f4eeff','#c0a8f0','#d2b9ff'],['#f3fff4','#a9e2b8','#b9f5c8']],
  moon:[['#fbfbff','#c3cdf5','#d3dcff'],['#fff7e2','#f3d48e','#ffe6a0'],['#fdeef8','#eeb2dc','#ffc6ec'],['#e9fbff','#a0dcee','#b2efff'],['#f2ecff','#b9a4ec','#ccb6ff']],
  bell:[['#dff4ff','#86c2ff','#94d2ff'],['#ffe6f6','#ff9ed6','#ffb0e0'],['#e6fff6','#84e8c8','#98f7d8'],['#efe6ff','#ac94ff','#beaaff'],['#fff4d9','#ffcb78','#ffdc92']],
  pilgrim:[['#fdf6e8','#a9bfe4','#ffe2b0'],['#eef8fb','#8fc9d6','#bdeef7'],['#f3fbe8','#b2d694','#d9f7b8'],['#fff0ec','#f0b3a4','#ffcdbf'],['#f3eeff','#b7a2e0','#d9c8ff']]}
// Light needs colour to be seen against bright grass and snow, so every body takes some of its own light.
for(const l of LOOKS)for(const c of COATS[l]){const [a,b]=[hex(c[0]),hex(c[2])];c[0]='#'+a.map((v,i)=>Math.round((v+(b[i]-v)*(l==='flame'||l==='bell'?.62:.36))*255).toString(16).padStart(2,'0')).join('')}
/** The light around a spirit. */
const LIGHTS=Object.fromEntries(LOOKS.map(l=>[l,COATS[l].map(c=>hex(c[2]) as Vec3)])) as Record<Look,Vec3[]>
export const lightOf=(look:Look,coat:number)=>LIGHTS[look][coat%5]
/** Who has no feet and floats a little over the ground. */
export const HOVERS:ReadonlySet<Look>=new Set(['flame','bell'])
/** Height of the eyes, for blinking. */
export const EYES:Record<Look,number>={flame:.43,grove:.575,fox:.585,moon:.545,bell:.635,pilgrim:.6}

const INK=hex('#2b2346'),WHITE:Color=[1,1,1],ROSE=hex('#ff9fb4')
/** Wide dark eyes with a glint, a small mouth and rosy cheeks. The last number of every shape is how dense it is: 1 cannot be looked through. */
const eyes=(b:Builder,y:number,z:number,out:number,tall:number)=>{
  for(const s of [-1,1]){
    b.ellipsoid([out*s,y,z],[tall*.66,tall,.022],INK,1,1)
    b.ellipsoid([out*s+tall*.2,y+tall*.38,z+.02],[tall*.24,tall*.27,.01],WHITE,0,1);b.ellipsoid([out*s-tall*.22,y-tall*.42,z+.02],[tall*.12,tall*.13,.008],hex('#b9c4ff'),0,1)
    b.ellipsoid([out*1.72*s,y-tall*1.15,z-.028],[tall*.62,tall*.34,.014],ROSE,0,.78)
  }
  for(const s of [-1,1])b.tube([0,y-tall*1.2,z+.006],[.018*s,y-tall*1.02,z+.006],.005,.004,INK,3,1)
}
const FACES:Record<Look,(b:Builder)=>void>={
  flame:b=>eyes(b,.43,.232,.092,.05),grove:b=>eyes(b,.575,.212,.1,.046),fox:b=>{eyes(b,.585,.158,.088,.04);b.ellipsoid([0,.545,.222],[.018,.013,.012],INK,0,1)},
  moon:b=>eyes(b,.545,.168,.084,.044),bell:b=>eyes(b,.635,.262,.1,.044),pilgrim:b=>eyes(b,.6,.14,.07,.04)}
/** Bright at the head, deeper in colour towards the hem. */
const shade=([body,deep]:Coat,from:number,to:number)=>{const a=hex(deep),c=hex(body);return (y:number):Color=>{const t=max(0,min(1,(y-from)/(to-from)));return a.map((v,i)=>v+(c[i]-v)*t) as Color}}
const leaf=(b:Builder,at:Vec3,to:Vec3,wide:number,color:string,dense=.8)=>{const m=at.map((v,i)=>(v+to[i])/2) as Vec3,side:Vec3=[m[0]-(to[2]-at[2])*wide,m[1]+.02,m[2]+(to[0]-at[0])*wide],other:Vec3=[m[0]+(to[2]-at[2])*wide,m[1]+.02,m[2]-(to[0]-at[0])*wide];b.triangle(at,side,to,hex(color),[0,-3,0],dense);b.triangle(at,other,to,hex(color),[0,-3,0],dense)}

const SHAPES:Record<Look,(b:Builder,coat:Coat,far:number)=>void>={
  // A drop of cold fire whose tip curls backwards.
  flame(b,coat,far){
    const tint=shade(coat,.05,.42),n=far?7:12,bend=(y:number):[number,number]=>y>.5?[.075*sin((y-.5)*7),-.62*(y-.5)**2]:[0,0]
    const rings:Ring[]=[[.03,.02,0],[.1,.11,.06],[.2,.19,.2],[.32,.24,.36],[.45,.248,.48],[.57,.205,.46],[.69,.138,.36],[.82,.075,.24],[.96,.008,.1]]
    veil(b,far>1?rings.filter((_,i)=>i%2===0):rings,tint,n,bend)
    for(const s of [-1,1])b.ellipsoid([.235*s,.33,.1],[.055,.045,.055],hex(coat[0]),far?0:1,.5)
    if(far<2)for(const s of [-1,1])b.tube([.1*s,.6,-.05],[.2*s,.78,-.12],.055,0,hex(coat[1]),far?3:6,.22)
  },
  // A child of the woods: a great round head, a little cloak, and a sprout that grows from it.
  grove(b,coat,far){
    const tint=shade(coat,.02,.36),n=far?6:10
    veil(b,[[.02,.155,.02],[.1,.16,.12],[.24,.125,.3],[.4,.07,.45]],tint,n)
    b.ellipsoid([0,.6,0],[.245,.215,.225],hex(coat[0]),far?far>1?0:1:2,.5)
    for(const s of [-1,1])b.ellipsoid([.15*s,.3,.07],[.042,.06,.042],hex(coat[0]),0,.45)
    if(far<2){
      b.tube([0,.8,0],[.01,.9,-.01],.012,.01,hex('#8fcf6c'),4,.85)
      leaf(b,[.01,.89,-.01],[.17,.97,.02],.36,'#a5e57e');leaf(b,[.01,.89,-.01],[-.15,.99,-.03],.36,'#86d06a')
      if(!far)for(const [x,y,z] of [[.12,.755,.12],[-.15,.735,.07],[-.02,.795,.11]])b.ellipsoid([x,y,z],[.02,.016,.02],hex(coat[2]),0,.9)
    }else leaf(b,[-.12,.86,0],[.15,.95,0],.4,'#9ade76')
  },
  // A fox of moonlight on two feet. The tail is a flame of its own.
  fox(b,coat,far){
    const tint=shade(coat,.02,.34),n=far?6:10,body=hex(coat[0]),deep=hex(coat[1])
    veil(b,[[.02,.165,.02],[.1,.17,.14],[.25,.13,.32],[.42,.08,.46]],tint,n)
    b.ellipsoid([0,.6,0],[.205,.168,.172],body,far?far>1?0:1:2,.52)
    for(const s of [-1,1]){
      b.tube([.115*s,.68,-.01],[.185*s,.93,-.03],.078,0,body,far?4:7,.5)
      if(far<2)b.tube([.12*s,.7,.028],[.176*s,.87,.004],.042,0,ROSE,far?3:5,.62)
      b.ellipsoid([.145*s,.29,.1],[.04,.055,.045],body,0,.45)
    }
    if(far<2)b.ellipsoid([0,.548,.165],[.075,.048,.062],WHITE,far?0:1,.6)
    // Four pieces that swell and end in a bright tip.
    const spine:[Vec3,number,Color,number][]=[[[0,.16,-.12],.045,deep,.25],[[.02,.24,-.29],.1,body,.36],[[.05,.42,-.4],.125,body,.42],[[.08,.62,-.38],.09,hex(coat[2]),.4],[[.07,.8,-.28],0,hex(coat[2]),.3]]
    for(let i=far>1?1:0;i<4;i++)b.tube(spine[i][0],spine[i+1][0],spine[i][1],spine[i+1][1],spine[i][2],far?5:8,spine[i][3])
    if(!far)for(const [x,y] of [[0,.7],[-.045,.69],[.045,.69]])b.ellipsoid([x,y,.142-Math.abs(x)*.3],[.011,.024,.008],hex('#ff6f7d'),0,.95)
  },
  // A rabbit from the moon. Its long ears hang and sway.
  moon(b,coat,far){
    const tint=shade(coat,.02,.32),n=far?6:10,body=hex(coat[0])
    veil(b,[[.02,.14,.02],[.1,.185,.16],[.22,.19,.34],[.34,.14,.42],[.42,.09,.46]],tint,n)
    b.ellipsoid([0,.55,.01],[.2,.172,.18],body,far?far>1?0:1:2,.52)
    for(const s of [-1,1]){
      b.tube([.07*s,.66,-.02],[.11*s,.86,-.05],.042,.058,body,far?4:7,.5);b.tube([.11*s,.86,-.05],[.215*s,.97,.0],.058,.012,body,far?4:7,.42)
      if(!far)b.tube([.076*s,.7,.022],[.112*s,.85,.002],.02,.028,ROSE,5,.6)
      b.ellipsoid([.15*s,.27,.12],[.042,.05,.05],body,0,.48);if(far<2)b.ellipsoid([.085*s,.05,.09],[.055,.035,.085],body,0,.3)
    }
    b.ellipsoid([0,.18,-.19],[.065,.065,.06],WHITE,0,.55)
    // The sickle of the moon on its forehead.
    if(!far)for(let i=0;i<6;i++){const a=PI*(.62+.76*i/5),r=.034;b.ellipsoid([cos(a)*r+.012,.655+sin(a)*r,.142],[.009+.006*sin(i/5*PI),.011,.008],hex(coat[2]),0,1)}
  },
  // A bell of light that swims through the air, with ribbons below.
  bell(b,coat,far){
    const tint=shade(coat,.42,.78),n=far?8:14
    veil(b,[[.5,.2,.16],[.505,.265,.3],[.57,.292,.42],[.67,.272,.48],[.78,.205,.46],[.86,.11,.4],[.895,.004,.36]].filter((_,i)=>far<2||i%2===0) as Ring[],tint,n)
    b.ellipsoid([0,.62,0],[.1,.1,.1],hex(coat[2]),0,.6)
    const ribbons=far>1?3:7,steps=far?2:5
    for(let i=0;i<ribbons;i++){
      const a=i/ribbons*PI*2+.3,long=i&1?.44:.33,at=(k:number,side:number):Vec3=>{const t=k/steps,r=.17-.06*t+.03*sin(t*7+i*2),q=a+side*.16*(1-.55*t);return [sin(q)*r,.52-long*t,cos(q)*r]}
      for(let k=0;k<steps;k++)for(const inside of [0,9])b.quad(at(k,-1),at(k,1),at(k+1,1),at(k+1,-1),hex(coat[i&1?1:2]),[inside*sin(a),.3,inside*cos(a)],.32*(1-k/steps)+.04)
    }
    if(!far)for(let i=0;i<9;i++){const a=i/9*PI*2;b.ellipsoid([sin(a)*.285,.535,cos(a)*.285],[.017,.017,.017],WHITE,0,.95)}
  },
  // The pilgrim under a straw hat, long gone and still on its way.
  pilgrim(b,coat,far){
    const tint=shade(coat,.02,.4),n=far?6:10,body=hex(coat[0]),deep=hex(coat[1]),straw=hex('#f2cf8a')
    veil(b,[[.02,.2,.0],[.09,.185,.1],[.22,.145,.28],[.36,.105,.42],[.47,.075,.5]],tint,n)
    for(const s of [-1,1])b.tube([.07*s,.44,.0],[.155*s,.3,.09],.036,.056,body,far?3:6,.42)
    veil(b,[[.445,.1,.62],[.485,.115,.62],[.52,.09,.62]],()=>deep,n)
    if(!far)for(const s of [-1,1])b.triangle([.02,.49,-.09],[-.02,.49,-.09],[.06*s,.24,-.24],deep,[0,.4,3*s],.45)
    b.ellipsoid([0,.605,0],[.152,.132,.15],body,far?far>1?0:1:2,.56)
    veil(b,[[.715,.03,.6],[.7,.275,.5]],()=>hex('#c79758'),n+2);veil(b,[[.7,.275,.56],[.79,.12,.62],[.9,.008,.62]],()=>straw,n+2)
  }}
/** The lamp or the staff that some of them carry is as real as its light. */
const carried=(b:Builder,kind:number,far:number)=>{
  if(kind===1){if(far<2)b.tube([.18,.3,.12],[.33,.5,.31],.012,.009,hex('#8a6a4e'),3,.8);b.ellipsoid([.33,.36,.31],[.062,.082,.062],hex('#ffdf95'),far?0:1,1);if(!far)for(const y of [.28,.44])b.tube([.33,y-.012,.31],[.33,y+.012,.31],.036,.036,hex('#8a5a3c'),6,.95)}
  if(kind===2&&far<2){b.tube([.21,.03,.12],[.21,.95,.12],.012,.011,hex('#a98a6a'),4,.7);b.ellipsoid([.21,.99,.12],[.045,.045,.045],hex('#fff0b8'),0,1)}
}
export type Soul={near:Body;mid:Body;far:Body}
const built=new Map<string,Soul>(),faces=new Map<Look,[Body,Body]>()
/** Bodies are built when they are first seen, because nobody uses all looks at once. */
export const soulOf=(look:Look,coat:number,kind:number):Soul=>{
  const key=look+coat%5+kind;let s=built.get(key)
  if(!s){const c=COATS[look][coat%5],draw=(far:number)=>bodyOf(b=>{SHAPES[look](b,c,far);carried(b,kind,far);if(!far)b.smooth()},[0,0,0],.012);built.set(key,s={near:draw(0),mid:draw(1),far:draw(2)})}
  return s
}
/** The face, apart from the body so it can blink: from near, and as two dark dots from farther off. */
export const faceOf=(look:Look)=>{
  let f=faces.get(look)
  if(!f)faces.set(look,f=[bodyOf(FACES[look],[0,0,0],0),bodyOf(b=>{const y=EYES[look],[out,z,tall]=({flame:[.092,.24,.052],grove:[.1,.225,.05],fox:[.088,.17,.044],moon:[.084,.18,.048],bell:[.1,.275,.048],pilgrim:[.07,.15,.044]} as Record<Look,Vec3>)[look];for(const s of [-1,1])b.ellipsoid([out*s,y,z],[tall*.72,tall,.02],INK,0,1)},[0,0,0],0)])
  return f
}

/** The light of a spirit: thin where one looks straight through, bright at the rim, and dense only at eyes and lamps. */
export const ghostVertex=`
in vec3 position;in vec4 normal;in vec4 color;uniform mat4 view;out vec3 world;out vec3 facing;out vec4 tint;
void main(){world=position;facing=normal.xyz;tint=color;gl_Position=view*vec4(position,1.);}`
export const ghostFragment=`
in vec3 world;in vec3 facing;in vec4 tint;uniform vec3 eye;uniform float pale;uniform float time,night;out vec4 result;
void main(){
  float side=1.-abs(dot(normalize(facing),eye)),rim=pow(side,1.5),solid=smoothstep(.72,.96,tint.a);
  // Slow bands of light rise through the body.
  float flow=.5+.5*sin(world.y*7.5-time*1.5+sin(world.x*3.+time*.6)+cos(world.z*3.-time*.5));
  // Bright inside the rim, and a thin line of deeper colour at the very edge, so it stands out by day and on snow.
  float there=smoothstep(.02,.26,tint.a),line=smoothstep(.66,.9,side)*there;
  vec3 inner=tint.rgb*(.96+.14*flow)+vec3(.03,.04,.06),edge=mix(tint.rgb,vec3(1.),.7)*1.1,deep=tint.rgb*tint.rgb*vec3(.62,.66,.86);
  vec3 c=mix(mix(mix(inner,edge,smoothstep(.12,.62,rim)*.7),deep,line*.62),tint.rgb,solid);
  // Pale light is lost on white snow, so by day in winter the colours are deeper.
  c=mix(c,pow(c,vec3(2.3))*vec3(.9,.93,1.05),pale*.8*(1.-solid));
  float a=mix(min(.93+.05*pale,tint.a*(1.42+.2*flow)+rim*.42*there),1.,solid);
  c*=mix(1.,.93,night*(1.-solid));
  result=vec4(c,clamp(a,0.,1.));
}`
