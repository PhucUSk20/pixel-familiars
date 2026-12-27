import type {Vec3} from './gl'
import {hex} from './geometry'
import {bodyOf,lathe,type Body} from './bodies'
import type {Hero} from './hero'

const {sin,cos,min,max,abs,PI}=Math
/** `at` is the joint that a part hangs from. A part with `fold` hangs from the limb above it, at its knee or elbow. */
export type Part={body:Body;at:Vec3;limb?:'thigh'|'shin'|'arm'|'hand'|'head'|'umbrella'|'scarf';side:-1|0|1;fold?:Vec3}
const SKIN=hex('#eab48b'),BLUSH=hex('#e79a7c'),HAIR=hex('#7a3f2a'),SHINE=hex('#a35a35'),STREAK=hex('#f0c98a'),INK=hex('#22252f'),EYE=hex('#3d7f6b'),WHITE=hex('#fbf7ee')
const JACKET=hex('#e0a02f'),SEAM=hex('#b87a1f'),SHIRT=hex('#f4ead6'),SCARF=hex('#1f8f8a'),TASSEL=hex('#bfe9df'),SHORTS=hex('#34405f'),SOCK=hex('#e9e2d3'),SHOE=hex('#2a7c84'),SOLE=hex('#f2ede2')
const GLOVE=hex('#4a4f63'),LEATHER=hex('#8a5733'),BRASS=hex('#e2c064'),FELT=hex('#d8c39a'),FOLD=hex('#b69c70'),PAPER=hex('#d9483b'),CREAM=hex('#f6e3bb'),WOOD=hex('#7a5638')
let parts:Part[]|undefined
/** A young trainer of our own: a mustard jacket with a hood, a long teal scarf, a felt hat over auburn hair and a satchel. */
export const travellerParts=()=>parts??=[
  {side:0,at:[0,0,0],body:bodyOf(b=>{
    lathe(b,[[.43,.13],[.45,.165],[.56,.16],[.6,.14]],SHORTS,10)
    b.box([0,.585,0],[.3,.045,.27],LEATHER);b.box([0,.585,.137],[.06,.055,.015],BRASS)
    // The jacket is open in front, over a light shirt.
    lathe(b,[[.575,.15],[.62,.172],[.82,.168],[.95,.15],[1.02,.085]],JACKET,11);lathe(b,[[.56,.176],[.605,.18]],SEAM,11)
    b.quad([-.045,.6,.176],[.045,.6,.176],[.04,1.0,.135],[-.04,1.0,.135],SHIRT,[0,.8,0]);for(const s of [-1,1])b.tube([.05*s,.59,.172],[.045*s,1.0,.13],.011,.011,SEAM,4)
    for(const s of [-1,1])b.box([.115*s,.69,.13],[.075,.07,.03],SEAM,.7*s)
    // The hood lies on the back.
    b.ellipsoid([0,.97,-.13],[.135,.085,.075],JACKET,1);b.ellipsoid([0,1.0,-.115],[.095,.05,.055],SEAM,1)
    lathe(b,[[.985,.1],[1.0,.135],[1.05,.142],[1.09,.1]],SCARF,10);b.ellipsoid([-.07,1.02,.12],[.045,.04,.035],SCARF,1)
    // A satchel on its strap.
    b.tube([.12,1.0,.07],[-.17,.62,.09],.016,.016,LEATHER,4);b.tube([.12,1.0,-.08],[-.17,.62,-.1],.016,.016,LEATHER,4)
    b.box([-.205,.55,-.01],[.075,.16,.2],LEATHER);b.box([-.247,.585,-.01],[.016,.095,.205],hex('#a56c41'));b.box([-.258,.55,-.01],[.012,.035,.035],BRASS)
  })},
  {side:0,limb:'head',at:[0,1.06,0],body:bodyOf(b=>{
    b.tube([0,-.04,0],[0,.06,0],.055,.055,SKIN,7);b.ellipsoid([0,.155,.006],[.15,.158,.15],SKIN,2)
    b.ellipsoid([0,.2,-.034],[.17,.158,.158],HAIR,2)
    for(const s of [-1,1]){
      b.ellipsoid([.156*s,.14,.0],[.022,.036,.028],SKIN,1)
      // Eyes that catch the light, brows, and a little red on the cheeks.
      b.ellipsoid([.058*s,.152,.143],[.03,.036,.014],WHITE,1);b.ellipsoid([.056*s,.149,.151],[.021,.03,.011],EYE,1);b.ellipsoid([.055*s,.147,.157],[.012,.018,.008],INK,1);b.ellipsoid([.049*s,.163,.163],[.007,.008,.004],WHITE,0,.6)
      b.tube([.03*s,.2,.152],[.088*s,.203,.138],.008,.006,HAIR,4);b.ellipsoid([.092*s,.103,.118],[.024,.014,.014],BLUSH,1)
      // Locks in front of the ears.
      b.tube([.142*s,.22,.05],[.15*s,.075,.065],.036,.006,HAIR,5)
    }
    b.ellipsoid([0,.115,.156],[.013,.012,.014],BLUSH,0);b.tube([-.022,.077,.146],[.022,.077,.146],.005,.005,hex('#a9553f'),4)
    // Waves on the brow and at the neck, with one light strand.
    for(const [x,y,z,u,v,w,r,tone] of [[-.03,.25,.12,.08,.2,.162,.04,HAIR],[-.08,.25,.1,-.02,.205,.165,.036,SHINE],[-.12,.24,.07,-.11,.175,.13,.034,HAIR],[.07,.25,.11,.105,.19,.14,.028,STREAK],
      [.1,.15,-.1,.15,.05,-.14,.05,HAIR],[-.1,.15,-.1,-.15,.05,-.14,.05,HAIR],[.04,.14,-.15,.06,.02,-.2,.055,SHINE],[-.04,.14,-.15,-.05,.03,-.2,.055,HAIR]] as const)b.tube([x,y,z],[u,v,w],r,.008,tone,6)
    // A felt hat with a wide brim that dips in front, a teal band and a feather.
    const n=18,brim=(q:number,r:number,out:number):Vec3=>{const a=q/n*PI*2;return [sin(a)*r,.272-out*(.018+.03*cos(a)**2)+.02*abs(sin(a))*out,cos(a)*r*.98-.012]}
    for(let i=0;i<n;i++){
      b.quad(brim(i,.14,0),brim(i+1,.14,0),brim(i+1,.272,1),brim(i,.272,1),FELT,[0,-3,0]);b.quad(brim(i,.14,.12),brim(i+1,.14,.12),brim(i+1,.268,1.2),brim(i,.268,1.2),FOLD,[0,3,0]);b.tube(brim(i,.27,1.05),brim(i+1,.27,1.05),.0085,.0085,FOLD,4)
    }
    lathe(b,[[.268,.178],[.31,.172],[.38,.152],[.415,.12],[.425,.07],[.41,0]],FELT,14);lathe(b,[[.272,.183],[.312,.177]],SCARF,14)
    b.tube([.165,.29,.03],[.215,.43,-.06],.02,.022,WHITE,5);b.tube([.215,.43,-.06],[.205,.5,-.12],.022,.003,TASSEL,5);b.ellipsoid([.176,.292,.032],[.02,.024,.024],BRASS,1)
  })},
  {side:0,limb:'scarf',at:[-.06,1.03,-.12],body:bodyOf(b=>{b.box([0,-.12,0],[.1,.25,.022],SCARF)})},
  {side:0,limb:'scarf',at:[-.06,1.03,-.12],fold:[0,-.24,0],body:bodyOf(b=>{b.box([0,-.1,0],[.105,.21,.02],SCARF);b.box([0,-.175,0],[.107,.03,.024],TASSEL);b.box([0,-.225,0],[.1,.035,.016],TASSEL)})},
  ...([-1,1] as const).flatMap((side):Part[]=>[
    {side,limb:'thigh',at:[.08*side,.5,0],body:bodyOf(b=>{b.ellipsoid([0,-.01,0],[.09,.08,.09],SHORTS,1);b.tube([0,0,0],[.005*side,-.2,0],.088,.086,SHORTS,8);b.tube([.005*side,-.18,0],[.005*side,-.25,0],.06,.055,SKIN,7)})},
    {side,limb:'shin',at:[.08*side,.5,0],fold:[.005*side,-.245,0],body:bodyOf(b=>{
      b.ellipsoid([0,0,0],[.056,.05,.056],SKIN,1);b.tube([0,-.01,0],[0,-.17,0],.053,.046,SOCK,7);b.tube([0,-.035,0],[0,-.055,0],.057,.057,SCARF,7)
      b.tube([0,-.13,0],[0,-.2,0],.06,.062,SHOE,7);b.ellipsoid([0,-.2,.04],[.062,.044,.108],SHOE,1);b.box([0,-.234,.035],[.118,.022,.2],SOLE);b.box([0,-.17,.085],[.05,.016,.05],SOLE)
    })},
    {side,limb:'arm',at:[.165*side,.955,0],body:bodyOf(b=>{b.ellipsoid([0,-.005,0],[.062,.06,.062],JACKET,1);b.tube([0,0,0],[.02*side,-.175,0],.06,.056,JACKET,8);b.tube([.016*side,-.135,0],[.018*side,-.155,0],.061,.061,SHIRT,8)})},
    {side,limb:'hand',at:[.165*side,.955,0],fold:[.02*side,-.17,0],body:bodyOf(b=>{b.tube([0,.015,0],[.004*side,-.06,0],.062,.058,SEAM,8);b.tube([0,-.04,0],[.006*side,-.13,.004],.038,.034,SKIN,7);b.tube([.005*side,-.11,.003],[.006*side,-.16,.005],.043,.043,GLOVE,7);b.ellipsoid([.007*side,-.18,.008],[.036,.042,.036],GLOVE,1);b.ellipsoid([.004*side,-.215,.014],[.028,.022,.028],SKIN,1)})},
  ]),
  {side:0,limb:'umbrella',at:[.2,1.0,.14],body:bodyOf(b=>{
    b.tube([0,-.12,0],[0,.92,0],.014,.012,WOOD,5)
    // Twelve paper panes, with a light ring near the rim.
    for(let i=0;i<12;i++){
      const at=(q:number,r:number,y:number):Vec3=>{const a=q/12*PI*2;return [sin(a)*r,y,cos(a)*r]}
      b.triangle([0,.95,0],at(i,.44,.8),at(i+1,.44,.8),PAPER,[0,0,0],.12);b.quad(at(i,.44,.8),at(i+1,.44,.8),at(i+1,.56,.73),at(i,.56,.73),CREAM,[0,0,0],.12)
      b.quad(at(i,.56,.73),at(i+1,.56,.73),at(i+1,.68,.64),at(i,.68,.64),PAPER,[0,0,0],.12)
      b.tube([0,.5,0],at(i,.44,.785),.006,.006,WOOD,3)
    }
  })},
]
/** Bends a part of the traveller for this moment. The points come in around their joint. */
export function bend(hero:Hero,part:Part,time:number):(p:Vec3)=>void{
  const {pace,step,shade,swims,ground,sits,kneels}=hero,{side,limb,fold}=part,run=min(1,pace*2.2)*(1-sits)*(1-kneels),swing=sin(step)*side*(.25+.6*pace)*run,[jx,jy,jz]=part.at,lean=(swims?.5:.05+.2*pace*(1-.3*sits)),mix=(a:number,b:number)=>a+(b-a)*sits
  const wide=limb==='umbrella'?.12+.88*max(0,shade):1,tall=limb==='umbrella'?min(1,max(0,shade)*1.6):1,leg=limb==='thigh'||limb==='shin'
  let turn=0,out=0,splay=0,crook=0
  if(leg){
    // The knee bends while the foot comes forward. In the saddle the legs lie around the back of the pet.
    turn=mix(swims?-.35+.4*sin(step*2+side):ground?swing-.06*run:.3*side-.25+.1*sin(time*2),-1.18+.03*sin(step*2));splay=sits*.62*side
    crook=mix(swims?.5+.3*sin(step*2+side+1):ground?(.5+.75*pace)*run*max(0,-cos(step)*side)+.05*run:.7-.3*side,1.02)
  }else if(limb==='arm'||limb==='hand'){
    turn=mix(swims?-1.5+.6*sin(step+side*PI/2):-swing*.9,-.72);crook=-mix(swims?.3:.12+(.25+.95*pace)*run,.55)
    // One hand holds the umbrella up, the other helps to keep the balance.
    if(side>0){turn+=(-2.35-turn)*shade;crook*=1-shade}else{turn*=1-shade;out=-.75*shade}
    // Hands together in front of the chest.
    if(kneels){turn+=(-.95-turn)*kneels;crook+=(-1.15-crook)*kneels;splay-=side*.5*kneels}
  }else if(limb==='head')turn=-lean*.8+.03*sin(time*.9)+.42*kneels
  else if(limb==='scarf'){turn=.22+1.05*min(1,pace*1.1+shade*.5)+(.05+.1*pace)*sin(time*(3+5*pace));crook=(.08+.28*pace)*sin(time*(3+5*pace)-1.3)-.1;splay=.14*sin(time*1.9)}
  // On both knees: the shins lie on the ground behind.
  if(leg&&kneels){turn+=(.06-turn)*kneels;crook+=(1.5-crook)*kneels}
  const c=cos(turn),s=sin(turn),co=cos(out),so=sin(out),cw=cos(splay),sw=sin(splay),ck=cos(crook),sk=sin(crook),cl=cos(lean),sl=sin(lean),lift=(abs(cos(step))*.035*run+.008*sin(time*1.7)*(1-run))
  return p=>{
    let x=p[0]*wide,y=p[1]*tall,z=p[2]*wide
    if(fold){[y,z]=[y*ck-z*sk,z*ck+y*sk];x+=fold[0];y+=fold[1];z+=fold[2]}
    ;[y,z]=[y*c-z*s,z*c+y*s];[x,y]=[x*co-y*so,y*co+x*so];if(splay)[x,z]=[x*cw+z*sw,z*cw-x*sw]
    x+=jx;y+=jy;z+=jz
    // The whole body leans from the hips, except for the legs.
    if(!leg||swims){const h=y-.5;y=.5+h*cl-z*sl;z=z*cl+h*sl}
    p[0]=x;p[1]=y+lift-.205*kneels;p[2]=z
  }
}
