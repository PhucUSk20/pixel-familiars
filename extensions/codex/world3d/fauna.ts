import {Mesh,Shader,type GL,type Vec3} from './gl'
import {hex} from './geometry'
import {METRE,type Place} from './place'
import type {World} from './world'
import {SEAT,embered,grown,lit} from './wilds'
import {RIPE} from './trades'
import {BELL_LONG} from './altar'
import {debris} from './debris'
import {bodyOf,lathe,type Body} from './bodies'
import {bend,travellerParts} from './traveller'
import {EYES,HOVERS,type Look,faceOf,ghostFragment,ghostVertex,soulOf} from './souls'

const {sin,cos,PI,min,max,abs,hypot,exp,atan2,floor,sqrt}=Math
const ramp=(v:number,a:number,b:number)=>{const t=max(0,min(1,(v-a)/(b-a)));return t*t*(3-2*t)}
const turn=(from:number,to:number,k:number)=>from+(((to-from+PI)%(PI*2)+PI*2)%(PI*2)-PI)*k

// ---- Small bodies, built once ----
/** A koi: rings of colour from the nose to the root of the tail, then the fins. */
const koi=(coats:string[],fin:string)=>bodyOf(b=>{
  const zs=[.5,.4,.24,.06,-.12,-.28],rs=[.045,.105,.145,.14,.1,.045]
  for(let i=0;i<5;i++)b.tube([0,0,zs[i]],[0,0,zs[i+1]],rs[i],rs[i+1],hex(coats[i%coats.length]),7)
  const c=hex(fin),flat=(p:Vec3,q:Vec3,r:Vec3)=>b.triangle(p,q,r,c,[0,-4,0],.04)
  flat([0,.02,-.26],[.15,.03,-.56],[.02,.02,-.42]);flat([0,.02,-.26],[-.15,.03,-.56],[-.02,.02,-.42])
  for(const s of [-1,1])flat([.1*s,.02,.26],[.29*s,.02,.12],[.11*s,.02,.12])
  flat([0,.14,.12],[0,.2,-.08],[0,.12,-.14])
  for(const s of [-1,1])b.ellipsoid([.065*s,.045,.42],[.018,.018,.018],hex('#141a24'),0)
})
const frog=(back:string,belly:string)=>bodyOf(b=>{
  b.ellipsoid([0,.24,0],[.29,.2,.38],hex(back),1);b.ellipsoid([0,.18,.16],[.24,.13,.24],hex(belly),0)
  for(const s of [-1,1]){
    b.ellipsoid([.27*s,.16,-.14],[.13,.14,.27],hex(back),0)
    b.tube([.3*s,.05,-.05],[.38*s,.03,.17],.055,.035,hex(back),5);b.tube([.2*s,.18,.2],[.25*s,.02,.33],.05,.035,hex(back),5)
    b.ellipsoid([.15*s,.42,.21],[.085,.085,.085],hex(back),0);b.ellipsoid([.18*s,.43,.27],[.05,.055,.045],hex('#10161c'),0,.1)
  }
})
const bird=(back:string,breast:string,cap:string)=>bodyOf(b=>{
  b.ellipsoid([0,.3,0],[.2,.21,.33],hex(back),1);b.ellipsoid([0,.26,.1],[.17,.18,.23],hex(breast),0)
  b.ellipsoid([0,.53,.22],[.155,.15,.155],hex(cap),1);b.tube([0,.51,.35],[0,.49,.5],.045,0,hex('#e8a23c'),5)
  for(const s of [-1,1]){b.ellipsoid([.105*s,.56,.31],[.03,.03,.03],hex('#0e131b'),0,.1);b.tube([.07*s,.14,.02],[.07*s,0,.05],.016,.016,hex('#c98a45'),4)}
  const c=hex(back);b.triangle([-.08,.32,-.26],[.08,.32,-.26],[.11,.28,-.66],c,[0,-3,0]);b.triangle([-.08,.32,-.26],[-.11,.28,-.66],[.11,.28,-.66],c,[0,-3,0])
})
/** One wing, spread to +X from its root. */
const wing=(color:string)=>bodyOf(b=>{const c=hex(color),d=hex(color).map(v=>v*.72) as Vec3;b.triangle([0,0,.17],[0,0,-.17],[.46,0,.05],c,[0,-3,0]);b.triangle([0,0,-.17],[.46,0,.05],[.72,0,-.2],d,[0,-3,0])})
/** The small light that floats over many of them. */
const ember=bodyOf(b=>{const c=hex('#ff7c4a');for(const y of [-.075,.075])for(let i=0;i<4;i++){const p=(k:number):Vec3=>[.075*sin(k*PI/2),0,.075*cos(k*PI/2)];b.triangle([0,y*1.3,0],p(i),p(i+1),c,[0,0,0],.95)}})
/** Tools of the spirits, in the units of their bodies. What lies below 0 of the rod is its line, which is stretched down to the water. */
const rod=bodyOf(b=>{
  b.tube([.15,.36,.1],[.13,.6,.62],.014,.01,hex('#a9834e'),4);b.tube([.13,.6,.62],[.1,.66,1.05],.01,.005,hex('#c39a5e'),4)
  b.tube([.1,.66,1.05],[.1,-.02,1.05],.004,.004,hex('#e9edf0'),3,.3);b.ellipsoid([.1,-.04,1.05],[.04,.045,.04],hex('#e2492f'),0,.35);b.ellipsoid([.1,-.004,1.05],[.034,.03,.034],hex('#fbf4e6'),0,.35)
})
const broom=bodyOf(b=>{b.tube([.13,.62,.06],[.02,.14,.42],.014,.014,hex('#8a6238'),4);b.tube([.03,.17,.4],[0,.01,.52],.03,.085,hex('#d9b25c'),6);b.tube([.028,.165,.4],[.022,.14,.42],.036,.036,hex('#b34a36'),6)})
const basket=bodyOf(b=>{
  lathe(b,[[.25,.05],[.36,.085]],hex('#a87642'),7);for(let i=0;i<5;i++){const a=i*1.257;b.ellipsoid([.04*sin(a),.38,.04*cos(a)],[.032,.03,.032],hex(['#f08fae','#fff2b0','#c69af0','#ff9a6a','#fbe9f2'][i]),0,.2)}
  for(let i=0;i<5;i++){const at=(k:number):Vec3=>[.075*cos(k*PI/5),.36+.13*sin(k*PI/5),0];b.tube(at(i),at(i+1),.008,.008,hex('#8a5e34'),3)}
})
const hoe=bodyOf(b=>{b.tube([.13,.2,.16],[.1,.92,.5],.014,.012,hex('#8a6238'),4);b.quad([.02,.94,.5],[.18,.94,.5],[.17,.8,.64],[.03,.8,.64],hex('#8d969c'),[.1,0,0]);b.quad([.02,.94,.51],[.18,.94,.51],[.17,.8,.65],[.03,.8,.65],hex('#aab4ba'),[.1,2,3])})
const can=bodyOf(b=>{lathe(b,[[.3,.075],[.44,.065]],hex('#6f9a8a'),7);b.tube([.0,.34,.06],[0,.45,.24],.016,.012,hex('#5c8576'),4);b.tube([0,.45,.24],[0,.43,.28],.03,.035,hex('#8fb8a6'),5)},[.1,0,.24])
const wood=bodyOf(b=>{for(const [u,h,c] of [[-.03,.4,'#7a5234'],[.03,.4,'#8d6240'],[0,.445,'#6b4630']] as [number,number,string][])b.tube([-.2,h,.17+u],[.2,h,.17+u],.028,.026,hex(c),5)})
const skewer=bodyOf(b=>{b.tube([.1,.36,.12],[.05,.5,.66],.009,.007,hex('#a9834e'),3);for(const [t,c] of [[.7,'#f3d9b0'],[.82,'#e08a5a'],[.94,'#f3d9b0']] as [number,string][])b.ellipsoid([.1-.05*t,.36+.14*t,.12+.54*t],[.034,.034,.034],hex(c),0,.1)})
const net=bodyOf(b=>{b.tube([.13,.3,.1],[.1,.86,.4],.013,.011,hex('#a9834e'),4);const at=(k:number):Vec3=>[.1+.12*cos(k*PI/4),.95+.12*sin(k*PI/4),.46];for(let i=0;i<8;i++){b.tube(at(i),at(i+1),.011,.011,hex('#d9b98a'),3);b.triangle(at(i),at(i+1),[.1,.9,.26],hex('#eef4f2'),[.1,.95,.36],.25)}})
const flute=bodyOf(b=>b.tube([-.05,.64,.13],[.32,.6,.17],.016,.014,hex('#c9a45e'),5))
const drum=bodyOf(b=>{lathe(b,[[.02,.13],[.12,.15],[.22,.13]],hex('#a8452f'),8);lathe(b,[[.215,.13],[.22,.01]],hex('#f3e6cf'),8,.1)},[0,0,.34])
const pebble=bodyOf(b=>b.ellipsoid([0,.4,.2],[.1,.055,.085],hex('#9aa09a'),0))
const incense=bodyOf(b=>{for(const u of [-.02,0,.02])b.tube([u,.44,.2],[u*2.5,.62,.24],.006,.005,hex('#a8452f'),3);b.ellipsoid([0,.42,.2],[.05,.035,.05],hex('#c9a45e'),0)})
const seedling=bodyOf(b=>{for(let i=0;i<5;i++)b.triangle([.02*(i-2)-.012,.38,.2],[.02*(i-2)+.012,.38,.2],[.035*(i-2),.55,.22],hex(i&1?'#8fd45c':'#6fbf4c'),[0,.4,0],.15)})
const sparkler=bodyOf(b=>{b.tube([.13,.4,.12],[.02,.5,.6],.009,.006,hex('#8a5e34'),3);b.ellipsoid([.02,.5,.62],[.028,.028,.028],hex('#fff0b0'),0,1)})
const snowball=bodyOf(b=>b.ellipsoid([.08,.42,.22],[.09,.085,.09],hex('#eef4fb'),1))
/** A snowman in three parts, each one as high as it lies in the end. It looks along +Z. */
const snowman=[
  bodyOf(b=>{b.ellipsoid([0,.27,0],[.37,.31,.36],hex('#e6eef8'),1);b.ellipsoid([0,.02,0],[.5,.06,.48],hex('#dbe6f3'),1)}),
  bodyOf(b=>{
    b.ellipsoid([0,.7,0],[.265,.235,.255],hex('#e9f0f9'),1);for(const y of [.62,.72,.82])b.ellipsoid([0,y,.245-.25*abs(y-.7)],[.024,.024,.02],hex('#2c3038'),0)
    for(const s of [-1,1]){b.tube([.22*s,.74,.02],[.52*s,.92,.08],.016,.01,hex('#6b4630'),4);b.tube([.42*s,.86,.06],[.5*s,.83,.12],.01,.006,hex('#6b4630'),3)}
  }),
  bodyOf(b=>{
    b.ellipsoid([0,1.07,0],[.19,.18,.185],hex('#eef4fb'),1);for(const s of [-1,1])b.ellipsoid([.07*s,1.12,.165],[.022,.027,.016],hex('#20242c'),0);b.tube([0,1.07,.17],[0,1.055,.34],.026,.004,hex('#ee8a3c'),5)
    for(let i=0;i<4;i++){const x=-.06+.04*i;b.ellipsoid([x,1.0-.012*(i===0||i===3?-1:0),.172],[.011,.011,.009],hex('#20242c'),0)}
    lathe(b,[[.88,.2],[.93,.215],[.97,.18]],hex('#c9412f'),9);b.quad([.1,.92,.2],[.19,.92,.17],[.22,.68,.25],[.12,.67,.27],hex('#b83726'),[0,.8,0]);b.quad([.1,.92,.21],[.19,.92,.18],[.22,.68,.26],[.12,.67,.28],hex('#d64c38'),[0,.8,-3])
    lathe(b,[[1.17,.27],[1.2,.262],[1.34,.05],[1.37,.01]],hex('#c9a35a'),10);lathe(b,[[1.17,.27],[1.19,.02]],hex('#a9834e'),10)
  })]
/** Red and golden leaves, swept together. */
const heap=bodyOf(b=>{
  lathe(b,[[0,.52],[.12,.44],[.26,.26],[.35,.05]],hex('#b9552a'),9);const tones=['#d8452a','#ee8a2e','#f7c046','#c2572c','#e8682c']
  for(let i=0;i<46;i++){const u=((i*.618)%1),a=i*2.4,r=.56*sqrt(u),y=.37*(1-u*.98),c:Vec3=[sin(a)*r,y+.02,cos(a)*r],q=.055+.03*((i*.37)%1),w=a*1.7;b.triangle([c[0]+sin(w)*q,c[1]+.03*sin(i),c[2]+cos(w)*q],[c[0]+sin(w+2.3)*q,c[1]+.02,c[2]+cos(w+2.3)*q],[c[0]+sin(w+4)*q,c[1]-.01,c[2]+cos(w+4)*q],hex(tones[i%5]),[c[0]*.4,-2,c[2]*.4],.06)}
})
/** A stand with rice cakes for the moon, and silver grass in a vase. */
const moonStand=bodyOf(b=>{
  b.box([0,.09,0],[.2,.18,.2],hex('#a9784a'));b.box([0,.2,0],[.34,.03,.34],hex('#c99a62'));const c=hex('#fbf7ee')
  for(let i=0;i<9;i++)b.ellipsoid([(i%3-1)*.1,.265,(floor(i/3)-1)*.1],[.052,.05,.052],c,0,.18);for(let i=0;i<4;i++)b.ellipsoid([(i&1?.05:-.05),.345,(i>1?.05:-.05)],[.052,.05,.052],c,0,.18);b.ellipsoid([0,.425,0],[.052,.05,.052],c,0,.22)
})
const pampas=bodyOf(b=>{lathe(b,[[0,.07],[.12,.09],[.2,.045]],hex('#5f7f96'),7);for(let i=0;i<5;i++){const a=i*1.3,x=sin(a)*.16,z=cos(a)*.16;b.tube([0,.18,0],[x*.6,.52,z*.6],.007,.006,hex('#b59a5a'),3);b.tube([x*.6,.5,z*.6],[x*1.35,.76,z*1.35],.03,.004,hex('#efe3c4'),4,.12)}},[.42,0,-.05])
/** Rice on a small heap of dark earth: green at first, golden and heavy when it is ripe. */
const rice=(ripe:boolean)=>bodyOf(b=>{
  lathe(b,[[.0,.2],[.05,.1],[.07,.01]],hex('#5a4030'),6)
  for(let i=0;i<7;i++){const a=i*2.4,r=.05+.012*i,x=sin(a)*r,z=cos(a)*r,lean=ripe?.17:.07,tip:Vec3=[x+sin(a)*lean,ripe?.46:.42,z+cos(a)*lean];b.triangle([x-.02,.04,z],[x+.02,.04,z],tip,hex(ripe?i&1?'#d9b44a':'#c79a38':i&1?'#8fd45c':'#63b548'),[0,.1,0],.12);if(ripe&&i<5)b.ellipsoid([tip[0]+sin(a)*.03,tip[1]-.05,tip[2]+cos(a)*.03],[.025,.055,.025],hex('#f0cf62'),0,.18)}
})
const logs=bodyOf(b=>{for(let i=0;i<5;i++){const a=i*PI*.4;b.tube([sin(a)*.26,.05,cos(a)*.26],[sin(a)*.03,.3,cos(a)*.03],.045,.035,hex(i&1?'#6b4630':'#7a5234'),5)}for(let i=0;i<7;i++){const a=i*PI*2/7;b.ellipsoid([sin(a)*.36,.05,cos(a)*.36],[.09,.07,.08],hex(i&1?'#8b918b':'#777e79'),0)}})
const rock=bodyOf(b=>b.ellipsoid([0,.06,0],[.2,.075,.17],hex('#a2a8a1'),1))
/** A diamond of paper with a long tail. It looks at whoever holds the string. */
const kite=(a:string,c:string)=>bodyOf(b=>{
  const top:Vec3=[0,.42,0],low:Vec3=[0,-.5,0];for(const s of [-1,1]){const w:Vec3=[.32*s,.08,0];b.triangle(top,w,[0,.08,0],hex(s>0?a:c),[0,0,-1],.35);b.triangle(low,w,[0,.08,0],hex(s>0?c:a),[0,0,-1],.35);b.triangle(top,w,[0,.08,-.01],hex(s>0?a:c),[0,0,1],.35);b.triangle(low,w,[0,.08,-.01],hex(s>0?c:a),[0,0,1],.35)}
  for(let i=0;i<4;i++){const y=-.62-.17*i,x=.07*sin(i*1.8);for(const s of [-1,1])b.triangle([x,y,0],[x+.09*s,y+.05,0],[x+.09*s,y-.05,0],hex(i&1?a:c),[0,0,-1],.35)}
})
/** The boat that sails the sky between the islands: a slender hull with curled ends, a little shrine at the stern, lanterns on strings and long silk. */
const skyboat=bodyOf(b=>{
  const plank=hex('#7a4c30'),keel=hex('#4e3022'),rim=hex('#e0b257'),red=hex('#c9412f'),slate=hex('#4b5a78'),ridge=hex('#8292b3'),paper=hex('#ffcf7e'),n=12
  // Both ends rise in a curve and end in a scroll.
  const at=(i:number,w:number,y:number):Vec3=>{const t=i/n*2-1,e=Math.abs(t);return [w*sqrt(max(0,1-e**3.2)),y+.1+.46*e**3.4+(t>0?.12*e**6:0),t*1.22]}
  for(let i=0;i<n;i++)for(const s of [-1,1]){
    b.quad(at(i,.02*s,-.2),at(i+1,.02*s,-.2),at(i+1,.3*s,-.08),at(i,.3*s,-.08),keel,[0,.6,at(i,0,0)[2]]);b.quad(at(i,.3*s,-.08),at(i+1,.3*s,-.08),at(i+1,.42*s,.16),at(i,.42*s,.16),plank,[0,.4,at(i,0,0)[2]])
    b.quad(at(i,.28*s,.0),at(i+1,.28*s,.0),at(i+1,.39*s,.16),at(i,.39*s,.16),plank,[3*s,-1,at(i,0,0)[2]]);b.quad(at(i,.375*s,.165),at(i+1,.375*s,.165),at(i+1,.45*s,.175),at(i,.45*s,.175),rim,[0,-4,0],.12)
    b.triangle(at(i,.29*s,.0),at(i+1,.29*s,.0),[0,at(i,0,.0)[1],at(i,0,0)[2]],hex('#9a6a42'),[0,-4,0])
  }
  for(const s of [-1,1]){const z=1.22*s,y=s>0?.86:.74;for(let i=0;i<5;i++){const c=(k:number):Vec3=>{const a=k*.95-.4,q=.13-.018*k;return [0,y+.0+q*sin(a),z+s*(.1-q*cos(a))]};b.tube(c(i),c(i+1),.045-.006*i,.039-.006*i,rim,5,.15)}}
  // The shrine: four red posts and two roofs whose corners look up, as on the houses below.
  const cz=-.62;for(const u of [-1,1])for(const w of [-1,1])b.tube([u*.24,.12,cz+w*.25],[u*.24,.93,cz+w*.25],.026,.022,red,5)
  const roof=(y:number,out:number,high:number)=>{
    const c=(u:number,w:number):Vec3=>[u*out,y+.085,cz+w*out],m=(u:number,w:number):Vec3=>[u*out*.93,y,cz+w*out*.93],top:Vec3=[0,y+high,cz],up=(p:Vec3):Vec3=>[p[0]*.42,y+high*.42,cz+(p[2]-cz)*.42]
    for(const [p,q,r] of [[c(-1,-1),m(0,-1),c(1,-1)],[c(1,-1),m(1,0),c(1,1)],[c(1,1),m(0,1),c(-1,1)],[c(-1,1),m(-1,0),c(-1,-1)]] as Vec3[][])for(const [f,g] of [[p,q],[q,r]]){b.quad(f,g,up(g),up(f),slate,[0,y-2,cz]);b.triangle(up(f),up(g),top,slate,[0,y-2,cz]);b.triangle([f[0],f[1]-.02,f[2]],[g[0],g[1]-.02,g[2]],[0,y+.05,cz],red,[0,y+3,cz])}
    for(const u of [-1,1])for(const w of [-1,1]){b.tube(c(u,w),up(c(u,w)),.02,.018,ridge,4);b.tube(up(c(u,w)),top,.018,.018,ridge,4);b.ellipsoid([u*out*1.01,y+.1,cz+w*out*1.01],[.022,.03,.022],rim,0,.2)}
  }
  roof(.92,.46,.2);b.box([0,1.13,cz],[.24,.14,.24],red);roof(1.18,.29,.22);b.tube([0,1.38,cz],[0,1.5,cz],.022,.012,rim,5,.2);b.ellipsoid([0,1.52,cz],[.035,.04,.035],rim,0,.35)
  b.ellipsoid([0,.72,cz],[.07,.09,.07],paper,1,1);b.tube([0,.8,cz],[0,.94,cz],.008,.008,keel,3)
  // Two strings of lamps from the prow to the eaves.
  const bow:Vec3=[0,1.02,1.14];b.tube([0,.6,1.06],bow,.022,.014,red,5)
  for(const u of [-1,1]){const to:Vec3=[u*.44,1.0,cz+.45],on=(t:number):Vec3=>[bow[0]+(to[0]-bow[0])*t,bow[1]+(to[1]-bow[1])*t-.2*sin(t*PI),bow[2]+(to[2]-bow[2])*t];for(let i=0;i<8;i++)b.tube(on(i/8),on((i+1)/8),.006,.006,keel,3);for(let i=1;i<5;i++){const [x,y,z]=on(i/5);b.ellipsoid([x,y-.075,z],[.046,.06,.046],i&1?paper:hex('#ff9d5c'),0,1);b.tube([x,y-.15,z],[x,y-.135,z],.022,.026,red,4)}}
  b.ellipsoid([0,.9,1.2],[.065,.085,.065],paper,1,1)
  // Silk streams from the stern. The painter lets it wave.
  for(const [u,y,c] of [[-.3,.86,'#ffd9e4'],[.3,.86,'#d5ecff'],[0,1.2,'#fff1c9']] as [number,number,string][])for(let i=0;i<7;i++){const z=(k:number)=>-1.05-.2*k,h=(k:number)=>.05*(1-k/8);for(const inside of [-3,3])b.quad([u,y-.03*i+h(i),z(i)],[u,y-.03*(i+1)+h(i+1),z(i+1)],[u,y-.03*(i+1)-h(i+1),z(i+1)],[u,y-.03*i-h(i),z(i)],hex(c),[inside,y,z(i)],.5)}
})
/** The cloud that carries it. One can look through it. */
const cloud=bodyOf(b=>{for(const [x,y,z,r] of [[0,-.2,.0,.5],[.34,-.16,.42,.34],[-.36,-.17,.38,.33],[.36,-.18,-.4,.36],[-.34,-.16,-.44,.36],[0,-.15,.92,.3],[.05,-.17,-.98,.32],[.5,-.24,0,.28],[-.52,-.23,-.02,.28],[.12,-.2,-1.4,.2],[-.1,-.2,1.3,.18]])b.ellipsoid([x,y,z],[r,r*.52,r],hex(y<-.19?'#c9d8ff':'#f3f6ff'),1,.3);b.smooth()},[0,0,0],.01)
/** Two koi made of light swim ahead of it. */
const guide=[['#ffe0c4','#ff9f6a'],['#d4ecff','#86bfff']].map(([a,c])=>bodyOf(b=>{
  const zs=[.5,.4,.24,.06,-.12,-.3],rs=[.03,.1,.145,.14,.1,.03];for(let i=0;i<5;i++)b.tube([0,0,zs[i]],[0,0,zs[i+1]],rs[i],rs[i+1],hex(i&1?c:a),8,.42)
  const flat=(p:Vec3,q:Vec3,r:Vec3,d:number)=>{for(const y of [-4,4])b.triangle(p,q,r,hex(c),[0,y,0],d)}
  for(const s of [-1,1]){flat([0,.02,-.26],[.2*s,.04,-.78],[.02*s,.02,-.5],.26);flat([.1*s,.0,.26],[.4*s,.03,.02],[.11*s,0,.08],.24);b.ellipsoid([.075*s,.045,.42],[.018,.02,.018],hex('#2b2346'),0,1);b.tube([.05*s,-.02,.49],[.13*s,-.05,.62],.006,.003,hex(a),3,.6)}
  flat([0,.13,.16],[0,.27,-.12],[0,.11,-.18],.26);b.smooth()
},[0,0,0],.01))
/** A small boat of planks, with a lantern on a crook at its bow. */
const hull=bodyOf(b=>{
  const wood=hex('#8f6238'),rim=hex('#c08a4e'),dark=hex('#5f4028'),n=8,at=(i:number,w:number,y:number):Vec3=>{const t=i/n*2-1;return [w*Math.sqrt(max(0,1-t*t*t*t))*(1-.25*t*t),y+.2*t*t,t*.95]}
  for(let i=0;i<n;i++)for(const s of [-1,1]){
    b.quad(at(i,.13*s,-.1),at(i+1,.13*s,-.1),at(i+1,.34*s,.17),at(i,.34*s,.17),wood,[0,.4,at(i,0,0)[2]]);b.quad(at(i,.12*s,-.06),at(i+1,.12*s,-.06),at(i+1,.31*s,.17),at(i,.31*s,.17),dark,[3*s,-1,at(i,0,0)[2]])
    b.quad(at(i,.31*s,.175),at(i+1,.31*s,.175),at(i+1,.36*s,.175),at(i,.36*s,.175),rim,[0,-4,0]);b.triangle(at(i,.12*s,-.03),at(i+1,.12*s,-.03),[0,.02,at(i,0,0)[2]],dark,[0,-4,0])
  }
  b.quad([-.28,.13,-.12],[.28,.13,-.12],[.28,.13,-.32],[-.28,.13,-.32],rim,[0,-4,0])
  b.tube([0,.2,.8],[0,.74,.78],.018,.014,dark,4);b.tube([0,.74,.78],[0,.78,.6],.014,.012,dark,4);b.ellipsoid([0,.62,.6],[.075,.095,.075],hex('#ffcf74'),0,.95);for(const y of [.52,.72])b.tube([0,y-.012,.6],[0,y+.012,.6],.045,.045,dark,5)
})
/** The lamp and the cloth of a picnic. */
const picnic=bodyOf(b=>{
  const red=hex('#c8493c'),pale=hex('#f3e6cf');for(let i=-2;i<2;i++)for(let k=-2;k<2;k++)b.quad([i*.2,.035,k*.2],[i*.2+.2,.035,k*.2],[i*.2+.2,.035,k*.2+.2],[i*.2,.035,k*.2+.2],(i+k)&1?red:pale,[0,-4,0])
  b.tube([0,.04,0],[0,.09,0],.1,.1,hex('#4a3426'),6);b.ellipsoid([0,.2,0],[.1,.13,.1],hex('#ffcf74'),0,.95);b.tube([0,.31,0],[0,.35,0],.09,.04,hex('#4a3426'),6)
  b.ellipsoid([.24,.08,.2],[.07,.05,.07],hex('#f4f0e4'),0);b.ellipsoid([-.25,.08,.12],[.07,.05,.07],hex('#e99ab0'),0);b.tube([-.12,.04,-.26],[-.12,.13,-.26],.05,.04,hex('#6f9a8a'),6)
})
/** A lantern for the sky: a paper bag that is open below, with a small fire in it. */
const skyLamp=(paper:string,warm:string)=>bodyOf(b=>{
  lathe(b,[[0,.13],[.12,.17]],hex(warm),7,.95);lathe(b,[[.12,.17],[.3,.195],[.42,.17],[.48,.07]],hex(paper),7,.8);b.tube([0,.47,0],[0,.485,0],.075,.02,hex(paper),7,.75)
  lathe(b,[[-.015,.132],[.015,.134]],hex('#7a4a2c'),7);b.ellipsoid([0,.02,0],[.05,.06,.05],hex('#fff0b8'),0,1)
})
/** A lantern for the water: a square lamp on a small raft with paper petals. */
const pondLamp=(paper:string,petal:string)=>bodyOf(b=>{
  b.box([0,.03,0],[.36,.06,.36],hex('#8f6238'));b.box([0,.2,0],[.22,.28,.22],hex(paper),0,.92)
  for(const u of [-1,1])for(const w of [-1,1])b.box([u*.115,.2,w*.115],[.025,.32,.025],hex('#6b4a30'))
  b.box([0,.355,0],[.27,.03,.27],hex('#6b4a30'))
  for(let i=0;i<8;i++){const a=i*PI/4,p=(q:number,r:number,y:number):Vec3=>[sin(q)*r,y,cos(q)*r];b.triangle(p(a-.32,.17,.07),p(a+.32,.17,.07),p(a,.37,.17),hex(petal),[0,-2,0],.28)}
})
const LAMPS=[['#ffb75e','#ff8f3c','#f6b3c4'],['#ffcf7e','#ffa046','#fbe6ee'],['#ff9f58','#ff7a36','#f2a9b8'],['#ffd79a','#ffab54','#f7cbd6']]
/** The bell hangs below its beam at 0 and is one unit high. */
const BELL=bodyOf(b=>{
  const bronze=hex('#b98a3c'),pale=hex('#e2ba66'),dark=hex('#7c5a26'),n=14
  lathe(b,[[-1.02,.45],[-.96,.455]],pale,n,.1);lathe(b,[[-.96,.44],[-.86,.385],[-.78,.37]],bronze,n);lathe(b,[[-.78,.385],[-.72,.38]],pale,n,.1);lathe(b,[[-.72,.36],[-.44,.335]],bronze,n)
  lathe(b,[[-.44,.35],[-.39,.348]],pale,n,.1);lathe(b,[[-.39,.33],[-.2,.29],[-.1,.2],[-.06,.05]],bronze,n)
  for(let i=0;i<10;i++){const a=i*PI/5;b.ellipsoid([sin(a)*.32,-.3,cos(a)*.32],[.03,.03,.03],pale,0,.1)}
  for(let i=0;i<n;i++){const at=(k:number):Vec3=>[sin(k/n*PI*2)*.44,-1,cos(k/n*PI*2)*.44];b.triangle(at(i),at(i+1),[0,-.8,0],dark,[0,9,0])}
  for(let i=0;i<5;i++){const at=(k:number):Vec3=>[.1*cos(k*PI/5),-.07+.11*sin(k*PI/5),0];b.tube(at(i),at(i+1),.03,.03,dark,4)}
  b.tube([0,-.8,0],[0,-1.08,0],.025,.025,dark,5);b.ellipsoid([0,-1.12,0],[.08,.08,.08],dark,0)
})
const paddle=bodyOf(b=>{b.tube([-.06,.55,.1],[.4,.02,.16],.014,.014,hex('#a87642'),4);b.tube([.4,.02,.16],[.52,-.13,.18],.045,.03,hex('#c08a4e'),4)})
const moth=(color:string,tip:string)=>bodyOf(b=>{const c=hex(color),d=hex(tip);b.triangle([0,0,.12],[0,0,-.1],[.62,0,.42],c,[0,-3,0],.25);b.triangle([0,0,-.02],[.62,0,.42],[.5,0,-.05],d,[0,-3,0],.25);b.triangle([0,0,.02],[0,0,-.3],[.42,0,-.42],c,[0,-3,0],.25)})
const KOI=[['#f6f1e8','#e6502e','#f6f1e8','#e6502e','#f6f1e8'],['#f3b53a','#f6c65a','#f0a92c','#f6c65a','#f3b53a'],['#23262e','#e4532f','#23262e','#f2ece2','#e4532f'],['#f4efe6','#f4efe6','#e0452b','#f4efe6','#f4efe6'],['#e8ecef','#7f9cb8','#8fabc4','#7f9cb8','#e98a5a']]
const FROGS=[['#5fae4a','#dfe9a8'],['#3f8f6e','#cfe6c0'],['#9a7a42','#e6d6a4'],['#7cc24a','#f0efb4']]
const BIRDS=[['#8a6446','#e9dcc4','#6e4a34'],['#4d86c4','#f2e6b0','#3a6aa6'],['#6d6a66','#e07a4a','#5c5a58'],['#f2f2ee','#ffffff','#e6e4de'],['#d9b53c','#f7ecae','#3a3a3a'],['#5f7f53','#d6e0b2','#c24b3e']]

type Fish={x:number;z:number;yaw:number;speed:number;swim:number;kind:number;size:number;want:number;until:number;shown:number;deep:boolean;fright:number}
type Frog={at:Vec3;yaw:number;kind:number;size:number;wait:number;hop?:{from:Vec3;to:Vec3;t:number;time:number;high:number};water:number;breath:number}
type Bird={at:Vec3;yaw:number;kind:number;size:number;wait:number;fly?:{from:Vec3;to:Vec3;t:number;time:number;high:number;home:boolean};away:number;beat:number;peck:number;friend:number}

/** The animals of the island: koi in the water, frogs on its banks, small birds on trees, gates and roofs.
    Who is there, how many and where is new each time. */
export class Fauna {
  readonly fish:Fish[]=[]
  readonly frogs:Frog[]=[]
  readonly birds:Bird[]=[]
  /** Tops of the scenery where a bird can sit. The painter finds them in the finished map. */
  perches:readonly Vec3[]=[]
  private settled=false
  constructor(private random:()=>number=Math.random){}

  private inWater({place}:World,x:number,z:number,room=.55){
    return hypot(x,z)<place.radius*.93&&[[0,0],[room,0],[-room,0],[0,room],[0,-room]].every(([u,v])=>place.wet(x+u,z+v)&&place.lava(x+u,z+v)>0)
  }
  private pool(world:World,x=0,z=0,reach=world.place.radius*.92):[number,number]|undefined{
    for(let i=0;i<50;i++){const a=this.random()*PI*2,r=reach*sqrt(this.random()),u=x+cos(a)*r,v=z+sin(a)*r;if(this.inWater(world,u,v))return [u,v]}
  }
  /** Dry ground with water within a hop. */
  private bank(world:World,x=0,z=0,reach=world.place.radius*.9):Vec3|undefined{
    const {place}=world
    for(let i=0;i<60;i++){
      const a=this.random()*PI*2,r=reach*sqrt(this.random()),u=x+cos(a)*r,v=z+sin(a)*r
      if(hypot(u,v)>place.radius*.9||place.wet(u,v)||!place.footing(u,v,.25))continue
      if([0,1,2,3,4,5].some(k=>this.inWater(world,u+cos(k*PI/3)*1.1,v+sin(k*PI/3)*1.1,.2)))return [u,place.surface(u,v),v]
    }
  }
  private arrive(world:World){
    const {random}=this,many=(low:number,high:number)=>low+floor(random()*(high-low+1)),{region}=world.place
    this.settled=true
    for(let i=many(5,13);i>0;i--){const p=this.pool(world);if(p)this.fish.push({x:p[0],z:p[1],yaw:random()*6,speed:.3,swim:random()*9,kind:floor(random()*KOI.length),size:.85+random()*.5,want:random()*6,until:0,shown:0,deep:false,fright:0})}
    if(region.weather!=='snow')for(let i=many(3,8);i>0;i--){const p=this.bank(world);if(p)this.frogs.push({at:p,yaw:random()*6,kind:floor(random()*FROGS.length),size:.42+random()*.2,wait:random()*6,water:0,breath:random()*6})}
    for(let i=many(5,12);i>0;i--)this.birds.push({at:[0,-99,0],yaw:0,kind:floor(random()*BIRDS.length),size:.42+random()*.14,wait:0,away:random()*14,beat:random()*6,peck:0,friend:floor(random()*4)})
  }
  update(world:World,dt:number,landed:readonly {at:Vec3;foe:number}[]){
    if(!this.settled)this.arrive(world)
    for(let i=0;i<this.fish.length*world.wayside.density;i++)this.swim(world,this.fish[i],dt,landed)
    for(const f of this.frogs)this.leap(world,f,dt,landed)
    for(const b of this.birds)this.flit(world,b,dt,landed)
  }
  private scared(world:World,x:number,y:number,z:number,landed:readonly {at:Vec3;foe:number}[],near:number){
    return landed.some(l=>hypot(l.at[0]-x,l.at[2]-z)<5+2*l.foe)||world.creatures.some(c=>hypot(c.center[0]-x,c.center[2]-z)<c.radius+near&&abs(c.center[1]-y)<c.height*.5+near+.5)
  }
  private swim(world:World,f:Fish,dt:number,landed:readonly {at:Vec3;foe:number}[]){
    const {random}=this,{time}=world
    f.shown+=((f.deep?0:1)-f.shown)*(1-exp(-dt*1.5));f.fright=max(0,f.fright-dt*.6)
    // Sometimes one goes down into the deep, and another place of the water gets a visitor.
    if(f.deep&&f.shown<.02&&time>f.until){const p=this.pool(world);if(p){f.x=p[0];f.z=p[1]}f.deep=false;f.until=time+3}
    if(time>f.until&&!f.deep){f.want=f.yaw+(random()-.5)*2.4;f.until=time+1.5+random()*4;if(random()<.05){f.deep=true;f.until=time+4+random()*12}else if(random()<.1)world.ripple([f.x,world.place.surface(f.x,f.z)+.06,f.z],.1,.9,.5,1.6)}
    if(!f.fright&&this.scared(world,f.x,world.place.surface(f.x,f.z),f.z,landed,.4)){f.fright=1;f.want=f.yaw+PI*(.7+random()*.6)}
    // Look ahead and turn away from the bank before it is reached.
    const see=(a:number)=>this.inWater(world,f.x+sin(f.yaw+a)*1.1,f.z+cos(f.yaw+a)*1.1,.3)
    if(!see(0)){const left=see(.9),right=see(-.9);f.want=f.yaw+(left?1.1:right?-1.1:2.4)}
    f.yaw=turn(f.yaw,f.want,1-exp(-dt*(1.6+3*f.fright)));f.speed+=((.34+.16*sin(time*.4+f.swim*.1)+1.9*f.fright)-f.speed)*(1-exp(-dt*2.4))
    const x=f.x+sin(f.yaw)*f.speed*dt,z=f.z+cos(f.yaw)*f.speed*dt
    if(this.inWater(world,x,z,.25)){f.x=x;f.z=z}else f.want=f.yaw+2.2
    f.swim+=dt*(2.2+f.speed*6.5)
  }
  private leap(world:World,f:Frog,dt:number,landed:readonly {at:Vec3;foe:number}[]){
    const {random}=this,{place}=world,rain=world.skies.now.rain
    f.breath+=dt
    if(f.water>0){
      // Under the surface for a while, then out again on some other bank.
      if((f.water-=dt)>0)return
      const to=this.bank(world,f.at[0],f.at[2],9)??this.bank(world)
      if(!to){f.water=3;return}
      const a=atan2(to[0]-f.at[0],to[2]-f.at[2]);let from:Vec3=[to[0],to[1],to[2]]
      for(let k=0;k<8;k++){const b=a+k*PI/4,u=to[0]+cos(b)*1,w=to[2]+sin(b)*1;if(place.wet(u,w)){from=[u,place.surface(u,w),w];break}}
      f.at=from;this.jump(world,f,to,.5);return
    }
    if(f.hop){
      const h=f.hop,t=h.t=min(1,h.t+dt/h.time)
      f.at=[0,1,2].map(i=>h.from[i]+(h.to[i]-h.from[i])*t) as Vec3;f.at[1]+=h.high*4*t*(1-t)
      if(t>=1){
        f.hop=undefined;f.wait=(1+random()*7)*(1-.5*rain)
        if(place.wet(f.at[0],f.at[2])){this.splash(world,f.at);f.water=3+random()*9}
      }
      return
    }
    const fear=this.scared(world,...f.at,landed,.9)
    if((f.wait-=fear?dt*9:dt)>0)return
    // Along the bank with small hops, or with one long hop into the water.
    if(fear||random()<.22){
      const start=random()*6;for(let k=0;k<8;k++){const a=start+k*PI/4,u=f.at[0]+sin(a)*1.3,w=f.at[2]+cos(a)*1.3;if(this.inWater(world,u,w,.15))return this.jump(world,f,[u,place.surface(u,w),w],.75)}
    }
    const to=this.bank(world,f.at[0],f.at[2],1.7)
    if(to)this.jump(world,f,to,.3+.2*random());else f.wait=1
  }
  private jump(world:World,f:Frog,to:Vec3,high:number){
    const d=hypot(to[0]-f.at[0],to[2]-f.at[2]);f.yaw=atan2(to[0]-f.at[0],to[2]-f.at[2])
    f.hop={from:[...f.at],to,t:0,time:.34+.17*d,high:high+.12*d}
    if(world.place.wet(f.at[0],f.at[2]))this.splash(world,f.at)
  }
  private splash(world:World,at:Vec3){
    const {spark,random}=world.effects.stage
    world.ripple([at[0],at[1]+.06,at[2]],.12,1.1,.8,1.4);world.ripple([at[0],at[1]+.06,at[2]],.05,.6,.7,1)
    for(let i=0;i<4;i++){const a=random()*6.3;spark([at[0],at[1]+.1,at[2]],[cos(a)*.7,1.3+random(),sin(a)*.7],[.82,.96,1],.07,.5,-7)}
  }
  private perch(world:World,near?:Vec3):Vec3|undefined{
    const {random,perches,birds}=this,free=(p:Vec3)=>birds.every(b=>{const q=b.fly?.to??b.at;return hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])>.42})
    for(let i=0;i<14;i++){
      // Now and then one comes down to the ground to look for seeds.
      if(random()<.22){const a=random()*6.3,r=near?2+random()*7:world.place.radius*.8*sqrt(random()),x=(near?.[0]??0)+cos(a)*r,z=(near?.[2]??0)+sin(a)*r;if(world.place.footing(x,z,.4)&&!world.place.wet(x,z)&&hypot(x,z)<world.place.radius*.9)return [x,world.place.surface(x,z),z];continue}
      const p=perches[floor(random()*perches.length)]
      if(p&&free(p)&&(!near||hypot(p[0]-near[0],p[2]-near[2])<16))return p
    }
  }
  private flit(world:World,b:Bird,dt:number,landed:readonly {at:Vec3;foe:number}[]){
    const {random}=this
    if(b.away>0){
      if((b.away-=dt)>0)return
      // Birds of a kind like to come to the same tree.
      const friend=this.birds.find(o=>o!==b&&o.friend===b.friend&&!o.away),to=this.perch(world,friend&&random()<.7?friend.fly?.to??friend.at:undefined)
      if(!to){b.away=4+random()*6;return}
      const a=random()*6.3,r=world.place.radius*1.15
      b.at=[to[0]+cos(a)*r,to[1]+7+random()*5,to[2]+sin(a)*r];b.away=0;this.take(b,to);return
    }
    if(b.fly){
      const f=b.fly,t=f.t=min(1,f.t+dt/f.time),e=t*t*(3-2*t),old=b.at
      b.at=[0,1,2].map(i=>f.from[i]+(f.to[i]-f.from[i])*e) as Vec3;b.at[1]+=f.high*4*t*(1-t)
      if(hypot(b.at[0]-old[0],b.at[2]-old[2])>.002)b.yaw=turn(b.yaw,atan2(b.at[0]-old[0],b.at[2]-old[2]),1-exp(-dt*9))
      b.beat+=dt*(t<.75?21:12)
      if(t>=1){b.fly=undefined;b.wait=2+random()*9;if(f.home){b.away=8+random()*30;b.at=[0,-99,0]}}
      return
    }
    const fear=this.scared(world,...b.at,landed,1.1)
    b.peck=max(0,b.peck-dt*2.2)
    if(random()<dt*.5)b.yaw+=(random()-.5)*2.2
    if(!b.peck&&random()<dt*.6)b.peck=1
    if((b.wait-=fear?99:dt)>0)return
    if(random()<.16){const a=random()*6.3,r=world.place.radius*1.2;this.take(b,[b.at[0]+cos(a)*r,b.at[1]+9,b.at[2]+sin(a)*r],true);return}
    const to=this.perch(world,b.at)
    if(to)this.take(b,to);else b.wait=2
  }
  private take(b:Bird,to:Vec3,home=false){const d=hypot(to[0]-b.at[0],to[1]-b.at[1],to[2]-b.at[2]);b.fly={from:[...b.at],to:[...to],t:0,time:.5+d/6.2,high:min(2.6,.3+d*.12),home}}
}

/** Finds places to sit in a finished map: level tops of trees, gates, lamps and roofs with nothing above them. */
export function perchesOf(position:Float32Array,normal:Int8Array,place:Place,random:()=>number,most=70):Vec3[]{
  const tops=new Map<number,number>(),cell=(x:number,z:number)=>(floor(x*2)+4096)*8192+floor(z*2)+4096
  for(let i=0;i<position.length;i+=3){const k=cell(position[i],position[i+2]),y=position[i+1];if(y>(tops.get(k)??-99))tops.set(k,y)}
  const list:Vec3[]=[],n=position.length/9
  for(let tries=0;tries<n&&tries<9000&&list.length<most;tries++){
    const i=floor(random()*n),j=i*9,x=(position[j]+position[j+3]+position[j+6])/3,y=(position[j+1]+position[j+4]+position[j+7])/3,z=(position[j+2]+position[j+5]+position[j+8])/3
    if(normal[i*12+1]<96||hypot(x,z)>place.radius*.93)continue
    const over=y-place.height(x,z)
    if(over<1.1||over>13)continue
    let top=-99;for(const u of [-.5,0,.5])for(const v of [-.5,0,.5])top=max(top,tops.get(cell(x+u,z+v))??-99)
    if(top-y<.28&&list.every(p=>hypot(p[0]-x,p[2]-z)>.7))list.push([x,y,z])
  }
  return list
}

/** Enough for twice the usual number of spirits, seen close, together with all animals. */
/** The body of the traveller is built a little over one unit tall. */
const HERO=1.6*METRE/1.37
const ROOM=110000,SPIRITS=150000
/** Corners that are gathered anew for every frame. */
class Heap {
  readonly position:Float32Array
  readonly normal:Int8Array
  readonly color:Uint8Array
  count=0
  constructor(readonly room:number){this.position=new Float32Array(room*3);this.normal=new Int8Array(room*4);this.color=new Uint8Array(room*4)}
}
/** Puts all animals into one mesh, so the light, the shadows and the outlines of the map apply to them. The spirits have a second one, which light shines through. */
export class FaunaPainter {
  private solid=new Heap(ROOM)
  private ghosts=new Heap(SPIRITS)
  private into=this.solid
  private point:Vec3=[0,0,0]
  /** The camera is inside the head of the traveller, so its body is left out. */
  hollow=false
  private mesh:Mesh
  private pale:Mesh
  private ghost:Shader
  private koi=KOI.map((c,i)=>koi(c,i===1?'#f8d680':'#f7ead8'))
  private frogs=FROGS.map(([a,b])=>frog(a,b))
  private tools=[rod,broom,basket,hoe,can,wood,skewer,net,flute,drum,pebble,incense,seedling,sparkler,snowball]
  private rice=[rice(false),rice(true)]
  private kites=[kite('#e2553f','#fbe3a8'),kite('#4f8fd0','#eaf4ff'),kite('#7cc05a','#fff2b0')]
  private moths=[['#ffb25c','#4a2f28'],['#8fc4ff','#dff0ff'],['#fff6d8','#f2b7cf'],['#c9a0f4','#5a3f86']].map(([a,b])=>moth(a,b))
  private lamps=LAMPS.map(([paper,warm,petal])=>[skyLamp(paper,warm),pondLamp(paper,petal)])
  private birds=BIRDS.map(([a,b,c])=>({body:bird(a,b,c),wing:wing(a)}))
  constructor(private gl:GL){
    const mesh=({position,normal,color,room}:Heap)=>new Mesh(gl,0,[{data:position,size:3},{data:normal,size:4},{data:color,size:4},{data:new Uint8Array(room),size:1}])
    this.mesh=mesh(this.solid);this.pale=mesh(this.ghosts);this.ghost=new Shader(gl,ghostVertex,ghostFragment,['position','normal','color'])
  }

  /** `shape` moves a point of the body before it is turned and placed. */
  private stamp(body:Body,at:Vec3,yaw:number,size:number,shape?:(p:Vec3)=>void,wash=0,water:ArrayLike<number>=[0,0,0],shine=0){
    const {into}=this
    if(into.count+body.count>into.room||size<.01)return
    // This runs for every corner of every small body in every frame, so it keeps to plain numbers.
    const s=sin(yaw)*size,c=cos(yaw)*size,su=s/size,cu=c/size,[ax,ay,az]=at,n=body.count,from=into.count
    const {position,normal,color}=into,{position:bp,normal:bn,color:bc}=body,p=this.point
    if(shape)for(let i=0,j=0,o=from*3;i<n;i++,j+=3,o+=3){
      p[0]=bp[j];p[1]=bp[j+1];p[2]=bp[j+2];shape(p)
      const x=p[0],z=p[2];position[o]=ax+x*c+z*s;position[o+1]=ay+p[1]*size;position[o+2]=az+z*c-x*s
    }else for(let i=0,j=0,o=from*3;i<n;i++,j+=3,o+=3){const x=bp[j],z=bp[j+2];position[o]=ax+x*c+z*s;position[o+1]=ay+bp[j+1]*size;position[o+2]=az+z*c-x*s}
    for(let k=0,o=from*4,end=n*4;k<end;k+=4,o+=4){const x=bn[k],z=bn[k+2];normal[o]=x*cu+z*su;normal[o+1]=bn[k+1];normal[o+2]=z*cu-x*su}
    color.set(bc,from*4)
    if(wash||shine)for(let k=from*4,end=k+n*4;k<end;k+=4){for(let q=0;q<3;q++)color[k+q]=color[k+q]*(1-wash)+water[q]*255*wash;color[k+3]=max(color[k+3],shine*255)}
    into.count+=n
  }
  /** A spirit: its body and, from near, a face that blinks. `pose` bends both alike. */
  private soul(world:World,look:Look,s:{kind:number;robe:number;offset:number},at:Vec3,yaw:number,size:number,detail:number,pose?:(p:Vec3)=>void){
    const body=soulOf(look,s.robe,s.kind),{time}=world
    this.into=this.ghosts
    this.stamp(detail>1?body.far:detail?body.mid:body.near,at,yaw,size,pose)
    if(detail<2||size>.9){
      // The eyes close for a moment every few seconds, and stay narrow while it bows or listens.
      const beat=(time*.21+s.offset*.37)%1,open=max(.12,1-1.1*max(0,1-abs(beat-.5)/.018)),y=EYES[look]
      this.stamp(faceOf(look)[detail?1:0],at,yaw,size,p=>{p[1]=y+(p[1]-y)*open;pose?.(p)})
    }
    this.into=this.solid
  }
  /** Fill the mesh for this frame. */
  gather(world:World){
    const {fauna,place,time,effects,skies,wilds}=world
    this.solid.count=this.ghosts.count=0;this.into=this.solid
    const {x,z,half,reach}=effects.view,seen=(u:number,w:number)=>hypot(u-x,w-z)<reach*1.5+4,grow=max(1,min(1.7,half/12)),{shallow}=place.region.sea
    const size=grown(world),whole=half>14*wilds.scale?2:half>9?1:0
    let detail=whole
    /** The traveller sees some from near and others from afar at once. */
    const from=(x:number,y:number,z:number)=>{if(world.gaze){const far=world.gaze.far([x,y,z]);detail=far>24?2:far>11?1:0}}
    if(world.gaze?!this.hollow:seen(world.hero.x,world.hero.z))for(const part of travellerParts()){
      const {hero}=world
      if(part.limb==='umbrella'&&hero.shade<.04)continue
      this.stamp(part.body,[hero.x,hero.y,hero.z],hero.yaw,HERO,bend(hero,part,time))
    }
    /** Only who is in the picture, or close to its edge. */
    const shown=(s:{x:number;y:number;z:number})=>{if(!seen(s.x,s.z))return false;if(world.gaze)return world.gaze.sees([s.x,s.y+.5,s.z]);const p=world.frame?.at([s.x,s.y+.5,s.z]);return !p||abs(p[0])<1.12&&abs(p[1])<1.15}
    /** Legs folded: the lower part of the robe spreads on the ground, and the rest comes down. */
    const seat=(p:Vec3,sit:number)=>{if(p[1]<.36){const low=1-p[1]/.36;p[2]+=sit*.1*low;p[0]*=1+.25*sit*low;p[1]*=1-SEAT/.36*sit}else p[1]-=SEAT*sit}
    for(const g of world.guides.visitors)if(shown(g)){
      from(g.x,g.y,g.z)
      const rest=g.state==='idle',moving=g.state==='working'&&!skies.still
      const y=g.y+(moving?.06+.05*sin(time*3+g.phase):.02)*g.size
      this.soul(world,'pilgrim',{kind:rest||g.state==='completed'?0:1,robe:g.kind==='claude'?4:1,offset:g.phase},
        [g.x,y,g.z],g.yaw,g.size,detail,rest?p=>seat(p,1):undefined)
    }
    for(const t of wilds.troops)if(t.act==='picnic'&&t.post&&t.shown>.1&&seen(t.post.x,t.post.z))this.stamp(picnic,[t.post.x,t.post.y,t.post.z],t.phase*6,size*1.25*t.shown)
    for(const t of wilds.troops)if((t.act==='hanami'||t.act==='moon')&&t.post&&t.shown>.1&&seen(t.x,t.z)){
      // Beside the tree the cloth lies in their middle.
      const by=t.act==='hanami'&&hypot(t.x-t.post.x,t.z-t.post.z)>t.post.r+.45?[t.x,place.surface(t.x,t.z),t.z] as Vec3:t.act==='moon'?[t.post.x,t.post.y,t.post.z] as Vec3:undefined
      if(by){if(t.act==='hanami')this.stamp(picnic,by,t.phase*6,size*.95*t.shown);else{this.stamp(moonStand,by,t.phase*6,size*1.1*t.shown);this.stamp(pampas,by,t.phase*6,size*1.1*t.shown,p=>{p[0]+=.05*p[1]*sin(time*1.1+t.phase*9)})}}
    }
    for(const t of wilds.troops)if(t.shown>.02)for(const s of t.spirits)if(shown(s)){
      from(s.x,s.y,s.z)
      const run=min(1,s.pace/1.1)*(1-s.glide),stride=sin(s.step),lift=abs(cos(s.step))*.025*run+sin((1-s.hop)*PI)*.16*(s.hop>0?1:0),lean=.1*run+.16*s.glide,bow=s.bow*.75,cb=cos(bow),sb=sin(bow),breath=.008*sin(time*1.6+s.offset),k=s.size*size*(.35+.65*t.shown)
      const look=wilds.lookOf(t),hover=HOVERS.has(look)?(.1+.045*sin(time*1.4+s.offset))*(1-s.sit*.7):0
      this.soul(world,look,s,[s.x,s.y+(lift+hover)*k,s.z],s.yaw,k,detail,detail>1&&abs(s.bow)<.12&&s.sit<.1?undefined:p=>{
        // The hem swings like legs in a robe, the body leans into the walk, and it bows from the waist.
        if(p[1]<.36)p[2]+=stride*(p[0]>0?.075:-.075)*(1-p[1]/.36)*run
        else if(abs(bow)>.01){const y=p[1]-.36,z=p[2];p[1]=.36+y*cb-z*sb;p[2]=z*cb+y*sb}
        p[2]+=p[1]*p[1]*lean;p[0]+=stride*.02*p[1]*run+s.glide*p[1]*.1*sin(time*1.9+s.offset);p[1]*=1+breath
        if(s.sit>.01)seat(p,s.sit)
      })
      // On a picture of the whole map a rod or a broom is thinner than a point.
      if(s.tool&&half<34&&t.shown>.3&&!t.hush){
        const {x,z,y,yaw}=s,drop=s.tool===1?(place.surface(x+sin(yaw)*1.05*k,z+cos(yaw)*1.05*k)-y)/k:0,sweep=(s.tool===2||s.tool===8)&&run<.3?sin(time*2.6+s.offset)*.7:0
        // The rod is on the shoulder until its owner sits at the water.
        if(s.tool!==1||s.sit>.5)this.stamp(this.tools[s.tool-1],[x,y+lift*k,z],yaw+sweep,k,s.tool===1?p=>{if(p[1]<.03)p[1]+=drop+.05+s.bite*.6*sin(s.bite*PI);else{p[1]+=s.bite*p[2]*.45-SEAT*s.sit}}:s.tool===3?p=>{p[0]+=.2;p[2]+=.12+.2*s.bow;p[1]-=.12*s.bow}:undefined)
        if(s.tool===1&&s.bite>.25){const t=(1-s.bite)/.75,u=1.05*k;this.stamp(this.koi[s.robe%KOI.length],[x+sin(yaw)*u,y+drop*k+sin(t*PI)*.75*k,z+cos(yaw)*u],yaw+PI/2,.42*k,p=>{const c=cos(1.1-2.2*t),q=sin(1.1-2.2*t),v=p[1];p[1]=v*c+p[2]*q;p[2]=p[2]*c-v*q})}
      }
      if(s.lamp!==undefined&&s.lamp>0){
        // First it is held low while the paper fills, then high over the hat.
        const up=ramp(s.lamp,.35,.95),ahead=(.34-.06*up)*k
        this.stamp(this.lamps[s.robe%LAMPS.length][0],[s.x+sin(s.yaw)*ahead,s.y+(.34+.78*up)*k,s.z+cos(s.yaw)*ahead],s.yaw,k*(.35+.65*ramp(s.lamp,0,.5))*.95)
      }
      if(s.ember)this.stamp(ember,[s.x+sin(s.yaw)*.3*s.bow*k,s.y+(embered(s,time)+lift)*k,s.z+cos(s.yaw)*.3*s.bow*k],time*.8+s.offset,k*(.4+.6*t.shown))
    }
    const {trades}=wilds
    for(const c of trades.crops)if(seen(c.x,c.z)){
      const grown=min(1,c.age/RIPE),ripe=c.age>RIPE,k=size*(.4+.6*ramp(grown,0,.8))*(1-ramp(c.age,RIPE*3,RIPE*3.2)),w=.05*sin(time*1.3+c.turn)
      this.stamp(this.rice[ripe?1:0],[c.x,c.y,c.z],c.turn,k*1.15,p=>{p[0]+=w*p[1]})
    }
    for(const p of trades.piles)if(seen(p.x,p.z)){
      const fade=ramp(p.left,0,8)
      if(p.kind==='leaves')this.stamp(heap,[p.x,p.y,p.z],p.turn,size*(.45+.75*p.n)*fade)
      else for(const [i,body] of snowman.entries()){const on=ramp(p.n,i*.34-.02,i*.34+.24);if(on>.02)this.stamp(body,[p.x,p.y-(1-on)*[.0,.5,.85][i]*size*.9-(1-fade)*.5*size,p.z],p.turn,size*1.08*(.35+.65*on)*(.4+.6*fade))}
    }
    for(const f of trades.fires)if(seen(f.x,f.z)&&f.wood>.02)this.stamp(logs,[f.x,f.y,f.z],f.turn,size*(.55+.45*f.wood)*(f.kept?1.45:1)*min(1,f.left))
    for(const c of trades.cairns)if(seen(c.x,c.z))for(let i=0;i<c.n;i++){const k=1-.1*i;this.stamp(rock,[c.x+.03*sin(i*2.3+c.turn)*size,c.y+(.13*i-.006*i*i)*size,c.z+.03*cos(i*1.9)*size],c.turn+i*1.4,size*k*min(1,c.left))}
    for(const t of wilds.troops)if(t.act==='kite'&&t.game==='work'){const s=t.spirits[0];if(s.task>.4&&s.shy<=0&&seen(s.x,s.z)){const at=trades.kite(s,time,s.size*size);this.stamp(this.kites[s.robe%3],at,atan2(at[0]-s.x,at[2]-s.z),size*1.15*t.shown,p=>{if(p[1]<-.5)p[0]+=.1*sin(time*5+p[1]*7)})}}
    for(const f of wilds.ferries?.list??[])if(hypot(f.at[0]-x,f.at[2]-z)<reach*1.5+14){const tip=f.flying?.02*sin(time*.9):.008*sin(time*.7);const k=size*1.18,sn=sin(f.yaw),cs=cos(f.yaw),pitch=(f.flying?.05:.02)*sin(time*.8)
      this.stamp(skyboat,f.at,f.yaw,k,p=>{if(p[2]<-1.04){const far=-1.04-p[2];p[0]+=.13*far*sin(time*2.3-far*4.2+p[1]*2);p[1]+=.09*far*sin(time*1.7-far*3)}else{p[1]+=p[2]*pitch;p[0]+=p[1]*tip}})
      this.soul(world,wilds.lookOf({look:f.look}),{kind:0,robe:4,offset:f.look*1.7},[f.at[0]-sn*.62*k,f.at[1]+.1*k,f.at[2]-cs*.62*k],f.yaw+.35*sin(time*.3),size*.62,(from(...f.at),detail))
      this.into=this.ghosts
      this.stamp(cloud,f.at,f.yaw,k,p=>{const q=1+.07*sin(time*.9+p[0]*5+p[2]*3);p[0]*=q;p[1]*=q;p[2]*=q})
      // On the way they swim before the prow; at the landing they circle around the boat.
      for(const side of [-1,1]){
        const a=time*.55+(side>0?PI:0),go=f.flying?ramp(min(f.t,f.flight-f.t),0,3):0,u=(1-go)*cos(a)*1.45+go*(.62*side+.3*sin(time*.7+side)),w=(1-go)*sin(a)*1.75+go*(2.25+.3*sin(time*.5+side*2)),turned=(1-go)*(-a)+go*.3*cos(time*.7+side),back=time*4.4+side
        this.stamp(guide[side>0?1:0],[f.at[0]+(u*cs+w*sn)*k,f.at[1]+(.42+.16*sin(time*.8+side*2))*k,f.at[2]+(w*cs-u*sn)*k],f.yaw+turned,k*.78,p=>{const tail=max(0,.5-p[2]);p[0]+=sin(back-tail*4)*.085*tail*1.6})
      }
      this.into=this.solid}
    for(const l of wilds.lanterns)if(hypot(l.x-x,l.z-z)<reach*1.5+16){
      const tip=.1*sin(time*.9+l.seed),k=l.size*size*(.3+.7*lit(l))
      this.stamp(this.lamps[l.tone][l.water?1:0],[l.x,l.y,l.z],l.yaw,k,p=>{p[0]+=p[1]*tip*(l.water?.5:1)})
    }
    detail=whole;const {temple}=place
    if(temple){
      const {lean,shine}=world.bell,c=cos(lean),s=sin(lean)
      this.stamp(BELL,temple.bell,temple.yaw,BELL_LONG*temple.size,p=>{const u=p[0],v=p[1];p[0]=u*c-v*s;p[1]=v*c+u*s},.35*shine,[1,.86,.5],.42*shine)
    }
    world.relics.each(world,(body,at,yaw,k,shine,tone)=>{if(seen(at[0],at[2]))this.stamp(body,at,yaw,k,undefined,0,tone,shine)})
    if(temple&&seen(temple.x,temple.z))debris(world,(body,at,yaw,k,lean,shine)=>this.stamp(body,at,yaw,k,lean,0,[1,.86,.5],shine))
    for(const b of world.haunts.boats)if(seen(b.x,b.z)){
      const k=1.15*size*(.3+.7*b.shown),y=place.surface(b.x,b.z)+.05+.025*sin(time*1.3+b.x),stroke=sin(time*2.1),rock=.03*sin(time*1.1+b.z)
      const tilt=(p:Vec3)=>{p[1]+=p[0]*rock}
      this.stamp(hull,[b.x,y,b.z],b.yaw,k,tilt);from(b.x,y,b.z)
      this.soul(world,wilds.lookOf({look:b.look}),{kind:0,robe:b.look,offset:b.look*2},[b.x-sin(b.yaw)*.2*k,y+.02*k,b.z-cos(b.yaw)*.2*k],b.yaw,k*.92,detail,p=>{seat(p,1);p[2]+=p[1]*.08*stroke;tilt(p)})
      this.stamp(paddle,[b.x-sin(b.yaw)*.1*k,y+.05*k,b.z-cos(b.yaw)*.1*k],b.yaw+.35*stroke,k,p=>{p[1]+=.05*cos(time*2.1)*p[0]})
    }
    const {winter}=world.seasons.now
    for(const [i,f] of world.haunts.flutters.entries())if(i%4<4*world.wayside.density&&half<30&&winter<.5&&skies.falling<.22&&seen(f.at[0],f.at[2]))for(const side of [-1,1]){const up=sin(f.beat);this.stamp(this.moths[f.kind],f.at,f.yaw,.24*min(1.6,grow),p=>{const u=p[0];p[0]=side*u*cos(up);p[1]+=u*sin(up)})}
    for(const [i,f] of fauna.fish.entries())if(i<fauna.fish.length*world.wayside.density&&f.shown>.03&&seen(f.x,f.z)){
      // The back shows through the surface. Deeper down it takes the colour of the water.
      const wag=.075+.05*min(1,f.speed)
      this.stamp(this.koi[f.kind],[f.x,place.surface(f.x,f.z)-.015,f.z],f.yaw,f.size*grow*(.4+.6*f.shown),p=>{const back=max(0,.5-p[2]);p[0]+=sin(f.swim-back*4.2)*wag*back*1.5;p[1]=p[1]*.42+.02},min(.92,.16+.7*(1-f.shown)+(world.seasons.iced(f.x,f.z)?.5:0)),shallow)
    }
    for(const f of fauna.frogs)if(!f.water&&winter<.5&&seen(f.at[0],f.at[2])){
      const h=f.hop?sin(f.hop.t*PI):0,breath=.035*sin(f.breath*4.2)
      this.stamp(this.frogs[f.kind],f.at,f.yaw,f.size*grow,p=>{if(h){if(p[2]<0)p[2]*=1+1.1*h;p[1]*=1-.16*h;p[1]+=(p[2]*.45+.1)*h*(f.hop!.t<.5?1:-.4)}else{p[1]*=1+breath;p[0]*=1-breath*.5}})
    }
    for(const b of fauna.birds)if(!b.away&&seen(b.at[0],b.at[2])){
      const {body,wing}=this.birds[b.kind],size=b.size*grow,flap=b.fly?sin(b.beat):0,nod=sin(b.peck*PI)*.75,s=sin(b.yaw),c=cos(b.yaw),puff=1+.1*min(1,skies.now.snow+skies.now.rain)
      this.stamp(body,b.at,b.yaw,size,b.fly?p=>{p[1]+=-.02*flap;if(p[1]<.13)p[1]=.16}:p=>{p[0]*=puff;if(nod&&p[1]>.1){const y=p[1]-.1,z=p[2];p[1]=.1+y*cos(nod)-z*sin(nod)*.8;p[2]=z*cos(nod)+y*sin(nod)}})
      for(const side of [-1,1]){
        const root:Vec3=[b.at[0]+c*.15*side*size,b.at[1]+.4*size,b.at[2]-s*.15*side*size]
        this.stamp(wing,root,b.yaw,size,p=>{const u=p[0];if(b.fly){p[0]=side*u*cos(flap*.95);p[1]+=u*sin(flap*.95)}else{p[0]=side*(.05+u*.05);p[1]=-u*.26-.02;p[2]=p[2]*.8-u*.5}})
      }
    }
    for(const [heap,mesh] of [[this.solid,this.mesh],[this.ghosts,this.pale]] as const){
      if(heap.count){mesh.update(0,heap.position,heap.count*3);mesh.update(1,heap.normal,heap.count*4);mesh.update(2,heap.color,heap.count*4)}
      mesh.limit(heap.count)
    }
    return this.solid.count
  }
  draw(){if(this.solid.count)this.mesh.draw()}
  /** The spirits, after everything solid: first how deep they are, so no body shows through itself, then their light. */
  drawGhosts(view:Float32Array,eye:Vec3,time:number,night:number,snow=0){
    if(!this.ghosts.count)return
    const {gl}=this
    this.ghost.use().mat4('view',view).vec3('eye',eye).float('time',time).float('night',night).float('pale',snow*(1-night))
    gl.colorMask(false,false,false,false);this.pale.draw();gl.colorMask(true,true,true,true)
    gl.enable(gl.BLEND);gl.depthFunc(gl.LEQUAL);gl.depthMask(false)
    // The picture keeps in its alpha how dark the outline is. Light has none.
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA)
    this.pale.draw()
    gl.depthMask(true);gl.depthFunc(gl.LESS);gl.disable(gl.BLEND)
  }
}
