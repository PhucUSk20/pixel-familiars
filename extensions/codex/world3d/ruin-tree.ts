import {hex,type Builder} from './geometry'
import type {Vec3} from './gl'
import {smooth,type Place} from './place'
import {gem,mason,rune,shades} from './ruin-stone'
import {Ruin,STILL,TAU,WHITE,about,add,bell,clamp,cross,fract,gap,mix,roll,span,unit,type Body} from './ruin'
import {powerOf} from './seal-powers'
import {sigil} from './sigils'
import {CARD,PIPE} from './vfx'
import type {World} from './world'

const {sin,cos,PI,min,max,hypot,atan2,floor,sqrt}=Math
export const ROOTS=14,FRUITS=12
/** Open water with room for its trunk: the front lake first, then all others from west to east. */
export const LAKES:readonly [number,number][]=[[8,8],[-20.5,8],[-13,8],[-5.5,8],[8,-11.5],[9.5,-23.5],[21.5,-13],[18.5,-25]]
/** How much larger than drawn the tree stands there. */
const LARGE=1.3
const P={trunk:0,limbs:1,leaves:2,roots:6,fruits:20,blooms:32},CROWNS=4
const GREEN:Vec3=[.6,1,.62],DAWN:Vec3=[1,.84,.45]
type Branch={from:Vec3;to:Vec3;r:number;born:number}

/** Whatever grows is drawn through this: it notes when each corner is born, and the line from which it swells. */
class Garden{
  constructor(readonly b:Builder){}
  grow(birth:(p:Vec3)=>number,line:(p:Vec3)=>Vec3,draw:()=>void){this.marks.push({from:this.b.corners,birth,line});draw()}
  private marks:{from:number;birth:(p:Vec3)=>number;line:(p:Vec3)=>Vec3}[]=[]
  /** A piece of wood that grows from one end to the other. */
  wood(a:Vec3,c:Vec3,r:number,e:number,color:Vec3,born:number,done:number,sides=6,glow=0){
    if(gap(a,c)<1e-4)return
    const d=add(c,a,-1),l=d[0]**2+d[1]**2+d[2]**2,along=(p:Vec3)=>clamp(((p[0]-a[0])*d[0]+(p[1]-a[1])*d[1]+(p[2]-a[2])*d[2])/l)
    this.grow(p=>born+(done-born)*along(p),p=>mix(a,c,along(p)),()=>this.b.tube(a,c,r,e,color,sides,glow))
  }
  /** A round thing that swells around its middle. */
  bud(at:Vec3,born:number,draw:()=>void){this.grow(()=>born,()=>at,draw)}
  attributes():Body{
    const {count,attributes}=this.b.attributes(),position=attributes[0].data,normal=attributes[1].data,blend=new Float32Array(count*3)
    this.marks.forEach(({from,birth,line},m)=>{for(let i=from,end=this.marks[m+1]?.from??count;i<end;i++){const p:Vec3=[position[i*3],position[i*3+1],position[i*3+2]];normal[i*4+3]=Math.round(127*clamp(birth(p)));blend.set(line(p),i*3)}})
    return {count,attributes:[...attributes,{data:blend,size:3}]}
  }
}
/** The way of a root over the land: around what stands there, and not over the edge. */
export function creep(place:Place,[x,z]:[number,number],way:number,goal:[number,number]|undefined,length:number,key:number):Vec3[]{
  const path:Vec3[]=[],free=(u:number,w:number)=>hypot(u,w)<place.rim(atan2(w,u))-1.6&&place.obstacles.every(o=>o.aloft||o.isle||hypot(o.x-u,o.z-w)>o.r+.75)
  let a=way
  for(let i=0;i<length;i++){
    path.push([x,place.surface(x,z),z])
    if(goal){const to=atan2(goal[1]-z,goal[0]-x);a+=atan2(sin(to-a),cos(to-a))*.16;if(hypot(goal[0]-x,goal[1]-z)<2.4)break}
    a+=.32*sin(i*.75+key*2.1)
    // Look to both sides until there is a free step.
    const turn=[0,.4,-.4,.8,-.8,1.3,-1.3,1.8,-1.8].find(o=>free(x+cos(a+o)*1.3,z+sin(a+o)*1.3));if(turn===undefined)break
    a+=turn;x+=cos(a)*1.3;z+=sin(a)*1.3
  }
  return path
}

/** The World Tree: it grows out of the lake in a few breaths, its roots run over the Valley to the legends, and each of them gets a fruit. */
export class Tree extends Ruin{
  readonly kind='tree'
  protected story=[[0,'omen'],[3,'sprout'],[19,'bloom'],[25,'fruit'],[41,'gold'],[48,'wither'],[57,'end']] as const
  protected closing='wither'
  light=DAWN
  /** The ways of its roots, on the map. */
  readonly roots:Vec3[][]=[]
  private land:Place
  private fruits:{id:string;at:Vec3;from:number}[]=[]
  /** While it stands nobody walks through it. */
  private post?:{x:number;z:number;r:number;top:number}
  constructor(world:World){
    super(world);this.land=world.place
    const {random,place}=world,lakes=LAKES.map(([x,z]):Vec3=>[x,place.surface(x,z)-.5,z]);this.settle(world,13,0,[],lakes)
    const [x,,z]=this.at;this.tops=[this.point(0,32),this.point(-13,26),this.point(13,26)]
    // Its roots go to the legends first; the others spread evenly.
    const pets=world.creatures.filter(c=>!c.passage).map((c):[number,number]=>[c.center[0],c.center[2]]),turn=random()*TAU
    for(let i=0;i<ROOTS;i++){const a=turn+TAU*i/ROOTS,near=pets.filter(p=>Math.abs(atan2(sin(atan2(p[1]-z,p[0]-x)-a),cos(atan2(p[1]-z,p[0]-x)-a)))<PI/ROOTS*1.6)[0];this.roots.push(creep(place,[x+cos(a)*1.6,z+sin(a)*1.6],a,near,22+floor(random()*14),i))}
  }
  body():Body{
    const b=mason(77),g=new Garden(b),bark=shades('#7d6a58','#6b5a4b','#8d7964','#5c4d42'),pale=hex('#d9c8a4'),moss=hex('#6f9a4e'),sap=hex('#ffe08a'),greens=['#1f6a46','#2b8551','#3ea25a','#66c06a','#a5dd7f'].map(hex)
    // The trunk: nine strands that wind around each other, with light in the gaps.
    b.slot=P.trunk
    const wide=(y:number)=>1.15+1.75*Math.exp(-y*.42)+.28*smooth(9,13,y),strand=(k:number,y:number,out=1):Vec3=>{const a=TAU*k/9+y*.17+.18*sin(y*.7+k),r=wide(y)*out*(1+.07*sin(y*1.3+k*2));return [cos(a)*r+.35*sin(y*.21),y,sin(a)*r]}
    for(let k=0;k<9;k++)for(let i=0;i<13;i++){const y=i*1.05-.5,e=y+1.07,r=(v:number)=>.36+.5*wide(v)*.62*(1-.22*(k%3)/2);g.wood(strand(k,y),strand(k,e),r(y),r(e),bark[(k+(i>>2))%4],.42*i/13,.42*(i+1)/13,6)}
    for(let i=0;i<13;i++)g.wood([.35*sin((i*1.05-.5)*.21),i*1.05-.5,0],[.35*sin((i*1.05+.57)*.21),i*1.05+.57,0],wide(i*1.05-.5)*.92,wide(i*1.05+.57)*.92,bark[3],.42*i/13,.42*(i+1)/13,9)
    for(let k=0;k<5;k++)for(let i=0;i<24;i++){const y=.3+i*.52,p=(v:number):Vec3=>{const a=TAU*k/5+v*.29+.3*sin(v+k),r=wide(v)*1.36+.16;return [cos(a)*r+.35*sin(v*.21),v,sin(a)*r]};g.wood(p(y),p(y+.53),.085,.085,sap,.1+.4*i/24,.1+.4*(i+1)/24,4,1)}
    // Words that somebody cut into it when it was young.
    for(let i=0;i<4;i++){const y=2.6+i*1.5,z=wide(y)*1.62;const at:Vec3=[.35*sin(y*.21),y,0];g.bud(add(at,[0,0,z]),.5+.04*i,()=>rune(b,add(at,[0,0,z]),.42,i+210,sap,.07,1))}
    for(let i=0;i<16;i++){const k=(i*4)%9,y=.2+3.6*roll(i+5),p=strand(k,y,1.25);g.bud(p,.3+.2*roll(i),()=>b.ellipsoid(p,[.62,.3,.6],moss,1,0,.3))}
    // Limbs. Each divides twice.
    b.slot=P.limbs
    const tips:Branch[]=[],curve=(from:Vec3,to:Vec3,bow:Vec3,r:number,e:number,born:number,done:number,n:number,color:number)=>{let p=from;for(let i=1;i<=n;i++){const k=i/n,q=add(mix(from,to,k),bow,sin(PI*k));g.wood(p,q,r+(e-r)*(i-1)/n,r+(e-r)*k,bark[(color+i)%4],born+(done-born)*(i-1)/n,born+(done-born)*k,6);p=q}}
    for(let i=0;i<8;i++){
      const a=TAU*i/8+.35*sin(i*3),up=i%2,from:Vec3=[cos(a)*.8,11.2+up*1.3,sin(a)*.8],reach=up?4.2:6.4,to:Vec3=[cos(a)*reach,(up?19.2:15.6)+.9*sin(i*2),sin(a)*reach];curve(from,to,[cos(a)*.8,up?-.4:-1.1,sin(a)*.8],.82,.38,.36,.6,5,i)
      for(let j=0;j<3;j++){const w=a+(j-1)*.62+.15*sin(i+j),l=3+.8*roll(i*3+j),end:Vec3=add(to,[cos(w)*l,1.4+1.5*(j===1?1:.3)+roll(i+j*5),sin(w)*l]);curve(to,end,[0,-.35,0],.36,.13,.58,.74,3,i+j);tips.push({from:to,to:end,r:.13,born:.7})
        // Garlands with small lights hang down from the ends.
        const n=4+floor(4*roll(i*7+j));for(let v=0;v<n;v++){const p=add(end,[.16*sin(v+i),-v*.62-.2,.16*cos(v*1.3+j)]),q=add(end,[.16*sin(v+1+i),-(v+1)*.62-.2,.16*cos(v*1.3+1.3+j)]);g.wood(p,q,.05,.045,greens[2],.8+.03*v,.83+.03*v,4);if(v%2)g.bud(q,.88+.02*v,()=>gem(b,q,.11,.2,sap,1,5))}}
    }
    curve([.4,12.4,0],[.2,22.4,0],[.5,0,.4],.95,.3,.38,.66,7,1);tips.push({from:[.2,20,0],to:[.2,23,0],r:.2,born:.68})
    // The crown: round clouds of leaves around the ends, larger ones inside.
    let seed=2000;const cloud=(at:Vec3,r:number,born:number,n:number)=>{
      b.slot=P.leaves+n%CROWNS;const puff=(p:Vec3,s:number,when:number)=>g.bud(p,when,()=>b.leaves(p,[s*1.18,s*.8,s*1.18],greens,clamp((p[1]-13)/12)*2-1,()=>roll(++seed),1));puff(at,r*.86,born)
      // Smaller tufts sit around a large one, so its edge is never smooth.
      if(r>1.7)for(let i=0;i<13;i++){const y=1-1.62*(i+.5)/13,a=i*2.4+n,d=sqrt(1-y*y);puff(add(at,[cos(a)*d*r*.98,y*r*.66,sin(a)*d*r*.98]),r*(.36+.12*roll(n*13+i)),min(.8,born+.05+.1*roll(i+n)))}
    }
    tips.forEach(({to},i)=>{cloud(add(to,[0,.5,0]),2.15+.5*roll(i+30),.02+.55*roll(i+9),i);for(let j=0;j<3;j++){const a=TAU*(j+roll(i))/3;cloud(add(to,[cos(a)*1.9,.2+.9*roll(i+j*4),sin(a)*1.9]),1.2+.5*roll(i*3+j),.25+.55*roll(i*2+j),i+j+1)}})
    for(let i=0;i<14;i++){const a=i*2.4,r=1.2+3.9*sqrt(i/14);cloud([cos(a)*r,21.4+2.1*(1-r/5.4)+.5*sin(i*3),sin(a)*r],2.1+.4*roll(i+70),.2+.5*roll(i+80),i)}
    // Blossom on top of the leaves.
    for(let i=0;i<90;i++){const s=tips[i%tips.length].to,a=roll(i+400)*TAU,u=roll(i+500),p=add(s,[cos(a)*2.6*u,1.6+1.1*sqrt(1-u*u)*(.8+.4*roll(i)),sin(a)*2.6*u]);b.slot=P.leaves+i%CROWNS;g.bud(p,.78+.2*roll(i+600),()=>b.ellipsoid(p,[.24,.17,.24],i%3?hex('#fff4d2'):hex('#ffd1dd'),1,.55))}
    // The blossoms that only a legend can call: large ones, all over the outside.
    b.slot=P.blooms
    for(let i=0;i<150;i++){
      const s=tips[(i*7)%tips.length].to,a=roll(i+800)*TAU,u=.25+.75*sqrt(roll(i+900)),h=sqrt(max(0,1-u*u*.86)),p=add(s,[cos(a)*3.15*u,.7+2.35*h,sin(a)*3.15*u]),c=hex(['#ffc4dc','#ffe6f0','#ff9dc6','#e2f1ff','#ffd9e8'][i%5]),born=.8*roll(i+950),r=.46+.2*roll(i+70)
      g.bud(p,born,()=>{for(let j=0;j<5;j++){const w=TAU*j/5+i,q:Vec3=[p[0]+cos(w)*r*.78,p[1]+.12,p[2]+sin(w)*r*.78];b.ellipsoid(q,[r*.62,r*.3,r*.62],c,0,.3)}b.ellipsoid(add(p,[0,.26,0]),[r*.36,r*.3,r*.36],hex('#ffd76a'),0,.8)})
    }
    // Roots lie on the land where they are. The first piece comes out of the trunk.
    this.roots.forEach((path,i)=>{
      b.slot=P.roots+i;const n=path.length;if(n<3)return
      const side=(j:number):Vec3=>{const a=path[max(0,j-1)],c=path[min(n-1,j+1)];return unit(cross([0,1,0],add(c,a,-1)),[1,0,0])},spot=(j:number,off=0):Vec3=>{const p=path[j];return add(add(p,this.at,-1),add([0,(j<4?2-j*.55:.16+.3*max(0,sin(j*1.15+i))),0],side(j),off))},thick=(j:number)=>.14+.95*(1-j/n)**1.15
      for(let j=0;j+1<n;j++){
        const a=spot(j),c=spot(j+1),born=.84*j/n,done=.84*(j+1)/n;g.wood(a,c,thick(j),thick(j+1),bark[(i+(j>>2))%4],born,done,6)
        // Where the land steps up or down, the root climbs along it.
        const w=.46*sin(j*.9+i*2),e=.46*sin((j+1)*.9+i*2);g.wood(add(a,side(j),w),add(c,side(j+1),e),thick(j)*.46,thick(j+1)*.46,bark[(i+j+1)%4],born+.02,done+.02,5)
        if(j%3===1)g.wood(add(a,[0,thick(j)*.82,0]),add(c,[0,thick(j+1)*.82,0]),.05,.05,sap,born+.04,done+.04,4,.95)
        if(j>2&&j%4===i%4){const s=(j+i)%2?1:-1,q=path[j],d=side(j),end:Vec3=[q[0]+d[0]*s*2.3,0,q[2]+d[2]*s*2.3];end[1]=this.land.surface(end[0],end[2])+.1;const at=add(end,this.at,-1),bow=add(mix(a,at,.5),[0,.35,0]);g.wood(a,bow,thick(j)*.5,thick(j)*.32,bark[(i+j)%4],done,done+.05,5);g.wood(bow,at,thick(j)*.32,.04,bark[(i+j)%4],done+.05,done+.1,5);g.bud(at,min(1,done+.14),()=>{b.ellipsoid(add(at,[0,.1,0]),[.4,.2,.4],moss,1);gem(b,add(at,[0,.5,0]),.15,.24,j%8<4?sap:hex('#c9f5ff'),.95,5)})}
        if(j%5===2)g.bud(a,min(1,done+.1),()=>b.ellipsoid(add(a,[0,thick(j)*.7,0]),[thick(j)*.8+.12,.16,thick(j)*.8+.12],moss,1,0,.25))
      }
    })
    // A fruit is a lantern of thin gold around a light. It hangs from its 0.
    g.grow(()=>0,p=>p,()=>{for(let i=0;i<FRUITS;i++){b.slot=P.fruits+i;b.tube([0,0,0],[0,-.9,0],.04,.05,greens[2],4);b.ellipsoid([0,-1.5,0],[.5,.6,.5],hex('#fff2c4'),2,1);for(let j=0;j<6;j++){const a=TAU*j/6,p=(k:number):Vec3=>[cos(a)*.6*sin(PI*k),-.86-1.34*k,sin(a)*.6*sin(PI*k)];for(let k=0;k<5;k++)b.tube(p(k/5),p((k+1)/5),.05,.05,pale,4,.3)}for(let j=0;j<4;j++){const a=TAU*j/4;b.ellipsoid([cos(a)*.34,-.82,sin(a)*.34],[.34,.07,.2],greens[3],1)}}})
    return g.attributes()
  }
  /** Where fruit `i` of `n` hangs: around the outside of the crown, below its leaves. */
  private hang(i:number,n:number):Vec3{const a=TAU*(i+.5)/n+.4,r=(7.1+.8*sin(i*2.6))*LARGE;return [this.at[0]+cos(a)*r,this.at[1]+(13.9+1.1*sin(i*1.9))*LARGE,this.at[2]+sin(a)*r]}
  /** How golden its leaves are, 0..1. */
  get gilt(){return max(smooth(41,45.5,this.t),.9*this.power('sun'))}
  protected step(world:World,dt:number){
    const {t}=this
    if(this.once('omen'))this.line='Something wakes at the bottom of the lake';if(this.once('hum',.5))this.sound('rumble',.5)
    if(this.once('sprout',3)){this.line='The World Tree';this.sound('strain',.4);this.sound('peace',.7)}
    if(this.once('roots',8)){this.line='The World Tree · its roots run over the Valley';this.sound('rumble',.6)}
    if(this.once('bloom',19)){this.line='It blossoms once in an age';this.sound('shine',.8)}
    const pets=world.creatures.filter(c=>!c.passage)
    if(this.once('fruit',25)&&!this.leaving){this.line='A fruit ripens for every legend';this.sound('halo',.5);const n=min(FRUITS,max(1,pets.length)),pause=min(1.3,9/max(1,pets.length));this.fruits=pets.map((c,i)=>({id:c.id,at:this.hang(i%n,n),from:29.5+i*pause}))}
    for(const f of this.fruits){if(t>=f.from+1.7&&this.once('eat'+f.id)){const pet=world.find(f.id);if(pet)this.sound('ward',.4,f.id.length%5,pet.center)}}
    if(this.once('gold',41)){this.line='Its leaves turn to gold';this.sound('shine',.6)}
    if(this.once('wither',48)){this.line='The roots draw back into the deep';this.sound('strain',.35);this.sound('sink',.6)}
    // The legends of rain and sun, of life and of its end.
    const part=min(.2,dt)
    if(this.answer(world,'rain',19.6,part,n=>'The rain of '+n+' wakes a thousand blossoms'))this.sound('peace',.6)
    if(this.answer(world,'sun',22.4,part,n=>'The sun of '+n+' turns the leaves to gold before their time'))this.sound('shine',.5)
    if(this.answer(world,'death',25.2,part,n=>n+' breathes in \u00b7 a part of the crown withers',this.powers.has('life')&&this.powers.get('life')!.q>.1?0:46))this.sound('strain',.45)
    if(this.answer(world,'life',this.powers.has('death')?31.6:26,part,n=>this.powers.has('death')?n+' gives back what was taken':n+' lets the whole crown bloom'))this.sound('halo',.6)
    // Nobody stands inside the wood when it comes; from then on they go around it.
    const [x,,z]=this.at,{obstacles}=world.place
    if(t>5&&t<50&&!this.post&&!world.creatures.some(c=>hypot(c.position[0]-x,c.position[2]-z)<4.4+c.radius)){this.post={x,z,r:3.7,top:30};obstacles.push(this.post)}
    if(t>=50)this.clear(world)
    const k=span(t,.5,8,46,55),gold=this.gilt;this.mood={low:mix([.72,.9,.78],[1,.8,.52],gold),high:mix([.24,.45,.5],[.5,.42,.5],gold),cloud:[.86,.95,.86],air:mix([.66,.8,.72],[.86,.74,.56],gold),sun:mix([.86,1,.72],[1,.8,.45],gold),share:.5*k,stars:.4,dim:.35};this.lone=span(t,1,6,48,55)
    this.arrange()
  }
  private clear(world:World){if(this.post){const {obstacles}=world.place,i=obstacles.indexOf(this.post);if(i>=0)obstacles.splice(i,1);this.post=undefined}}
  finish(world:World){this.clear(world);super.finish(world)}
  private arrange(){
    const {t}=this,back=t-48,grow=(a:number,b:number,c:number,d:number)=>smooth(a,b,t)*(1-smooth(c,d,back)),gold=this.gilt,dry=this.power('death'),still=STILL
    const wood=grow(2.6,14,1.8,8.6);this.stone(P.trunk,this.at,still,LARGE,wood>0?1:0,0,wood);this.stone(P.limbs,this.at,still,LARGE,wood>0?1:0,0,wood*(1-smooth(1,6,back)),.05*wood)
    for(let i=0;i<CROWNS;i++){const g=grow(9.5+i*.5,18.5+i*.4,0,5.5);const ash=i%5===1||i%5===3?dry:0;this.stone(P.leaves+i,this.at,still,LARGE,g>.001?(1-smooth(-3+i*.6,3+i*.7,back))*(1-.12*ash):0,ash>.05?-ash:gold*(.42+.3*this.power('sun')+.12*sin(t*1.3+i*2)),g,.16)}
    const called=max(this.power('rain'),this.power('life'));this.stone(P.blooms,this.at,still,LARGE,called>.01?1-smooth(-2,4,back):0,0,called*(1-smooth(0,6,back)),.16)
    for(let i=0;i<ROOTS;i++){const g=smooth(6.4+(i*5%ROOTS)*.24,18.5+(i*5%ROOTS)*.16,t)*(1-smooth((i*3%ROOTS)*.1,6+(i*3%ROOTS)*.14,back));this.stone(P.roots+i,this.at,still,1,g>.001?1:0,0,g)}
    for(let i=0;i<FRUITS;i++){
      const own=this.fruits.filter((_,j)=>j%FRUITS===i),last=own.at(-1);if(!last){this.stone(P.fruits+i,this.at,still,1,0);continue}
      const e=smooth(25+i*.12,28+i*.12,t),fallen=smooth(last.from,last.from+.25,t);this.stone(P.fruits+i,last.at,about([sin(i),0,cos(i)],.12*sin(t*1.4+i)),.5+.9*e,e*(1-fallen),max(0,1-e)*.6)
    }
  }
  protected paint(world:World){
    const {t,vfx,back}=this,g=1-smooth(.1,.95,this.going),[x,y,z]=this.at,water:Vec3=[x,y+.62,z],crown:Vec3=[x,y+24,z],gold=this.gilt,rain=this.power('rain')*g,sun=this.power('sun')*g,life=this.power('life')*g,dry=this.power('death')*g,tide=mix(GREEN,DAWN,.25+.6*gold)
    // The lake answers before the tree is there.
    const stir=span(t,.2,2.4,46,54);for(let i=0;i<4;i++){const q=fract(t*.16+i/4);back.card(water,2+11*q,i%2?GREEN:DAWN,.55*stir*(1-q),CARD.ring,{flat:true})}
    back.card(add(water,[0,.05,0]),6.6,tide,.75*stir,CARD.circle,{flat:true,seed:7,spin:t*.05,t:smooth(.3,3.5,t)});back.pipe(water,add(water,[0,1,0],30),3.4,tide,.5*span(t,1,3.2,9,14),PIPE.shaft)
    back.card(crown,17,tide,.32*smooth(12,19,t)*g,CARD.glow)
    // Light runs out along the roots as they grow, and later again and again to the legends.
    this.roots.forEach((path,i)=>{
      const n=path.length;if(n<3)return
      const at=(k:number):Vec3=>{const f=clamp(k)*(n-1),j=min(n-2,floor(f));return add(mix(path[j],path[j+1],f-j),[0,.5,0])},head=smooth(6.4+(i*5%ROOTS)*.24,18.5+(i*5%ROOTS)*.16,t)
      if(head>0&&head<1){const p=at(head*1.1);vfx.card(p,1.5,DAWN,.8,CARD.glow);vfx.card(p,.8,WHITE,.8,CARD.star,{spin:t})}
      if(t>19&&t<47){const q=fract(t*.13+i*.31),a=bell(q)*span(t,19,21,45,47);for(let j=0;j<5;j++)vfx.pipe(at(q-.03*(j+1)),at(q-.03*j),.2*(1-j/6),i%2?DAWN:GREEN,.75*a*(1-j/6),PIPE.streak);vfx.card(at(q),.8,DAWN,.6*a,CARD.glow)}
    })
    this.motes(34,[x,y+13,z],14,18,i=>i%3?GREEN:DAWN,.8*smooth(14,20,t)*g,.07,.24)
    // Petals in the wind, and later golden leaves.
    const fall=span(t,19,22,46,52);if(fall>.01)for(let i=0;i<70;i++){const q=fract(t*.055*(.7+.7*roll(i))+roll(i+5)),a=roll(i+9)*TAU+q*1.4,d=5+18*q*(.4+.7*roll(i+15)),leaf=roll(i+44)<gold;vfx.card([x+cos(a)*d+.7*sin(t*1.1+i),y+30-30*q,z+sin(a)*d+.7*cos(t+i)],leaf?.46:.32,leaf?mix(DAWN,[1,.62,.2],roll(i)):i%2?[1,.93,.84]:[1,.76,.85],.95*fall*bell(q),leaf?CARD.feather:CARD.blossom,{spin:sin(t*1.2+i)*1.4+i,t:1})}
    this.sent(world,()=>crown)
    const round=(i:number,r:number,low=0):Vec3=>{const a=i*2.4,u=roll(i+300);return [x+cos(a)*r*1.5*u,y+26+low+10*sqrt(max(0,1-u*u)),z+sin(a)*r*1.5*u]}
    if(rain>.01){
      // Water runs down through the crown, and every drop leaves a blossom.
      for(let i=0;i<34;i++){const q=fract(t*(.62+.3*roll(i))+roll(i+3)),a=i*2.4,d=12*sqrt(roll(i+40)),from:Vec3=[x+cos(a)*d,y+41-36*q,z+sin(a)*d];back.pipe(from,add(from,[0,1.7,0]),.045,[.62,.86,1],.65*rain*bell(q),PIPE.streak)}
      for(let i=0;i<3;i++){const q=fract(t*.4+i/3);back.card(water,3+9*q,[.6,.88,1],.7*rain*(1-q),CARD.ring,{flat:true})}
      back.card(crown,14,[1,.7,.86],.2*rain,CARD.glow)
    }
    if(sun>.01){for(let i=0;i<7;i++){const a=t*.05+i*TAU/7;back.pipe(add(crown,[cos(a)*5,4,sin(a)*5]),add(crown,[cos(a)*21,15+3*sin(i),sin(a)*21]),1.1,[1,.76,.34],.2*sun,PIPE.shaft)}back.card(add(crown,[0,10,0]),7,[1,.8,.4],.7*sun,CARD.flare);this.motes(20,[x,y+15,z],13,16,()=>[1,.8,.36],.8*sun,.09,.3)}
    if(dry>.01){
      // Its life goes to whoever took it.
      const pet=world.find(this.powers.get('death')!.id);for(let i=0;i<26;i++){const q=fract(t*.12+roll(i)),p=round(i,11);vfx.card([p[0]+2*sin(t+i)*q,p[1]-19*q,p[2]+2*cos(t*.8+i)*q],.4,i%4?[.34,.3,.32]:[.86,.2,.26],dry*bell(q),CARD.feather,{spin:t+i,t:1})}
      if(pet)for(let i=0;i<5;i++){const q=fract(t*.3+i/5),p=round(i*7,10,-2),e=mix(p,pet.center,q*q),f=mix(p,pet.center,max(0,q-.08)**2);vfx.pipe(f,e,.22,[.95,.2,.3],.85*dry*bell(q),PIPE.streak)}
    }
    if(life>.01){
      const hue=(i:number):Vec3=>[0,.33,.67].map(o=>.66+.34*cos(TAU*(i/7+o))) as Vec3
      for(let i=0;i<7;i++){const a=t*.22+i*TAU/7,r=9.5+2.4*sin(t*.4+i);vfx.card([x+cos(a)*r,y+17+2*sin(t*.7+i*2),z+sin(a)*r],1.6,hue(i),.8*life,CARD.star,{spin:t*.3});for(let j=1;j<6;j++){const b=a-j*.09;vfx.card([x+cos(b)*r,y+17+2*sin(t*.7+i*2-j*.06),z+sin(b)*r],.7*(1-j/7),hue(i),.5*life,CARD.glow)}}
      for(let i=0;i<30;i++){const o=smooth(i/30*.7,i/30*.7+.3,life),p=round(i+70,12);vfx.card(p,.75*o,hue(i),.9*o,CARD.blossom,{spin:i,t:1})}
      const w=(t-this.powers.get('life')!.from-1.7)/3;if(w>0&&w<1)vfx.card(crown,4+22*w,[.66,1,.8],1-w,CARD.wave)
    }
    // The fruit of each legend.
    this.fruits.forEach((f,i)=>{
      const pet=world.find(f.id);if(!pet)return
      const {tone:dye}=powerOf(pet),ripe=smooth(26+i*.12,28.6+i*.12,t),at=add(f.at,[0,-2.1,0]),q=(t-f.from)/1.7
      if(q<0){if(i>=FRUITS&&t<f.from-1.2)return;vfx.card(at,2.6*ripe,dye,.75*ripe,CARD.glow);vfx.card(at,.95*ripe,mix(dye,WHITE,.45),ripe,CARD.sigil,{seed:sigil(pet.id),t:1})}
      else if(q<1){const p=(k:number):Vec3=>{const v=mix(at,pet.center,k*k);v[1]+=2.2*sin(PI*k);return v};for(let j=0;j<7;j++)vfx.pipe(p(max(0,q-.03*(j+1))),p(max(0,q-.03*j)),.3*(1-j/8),dye,.9*(1-j/8),PIPE.streak);vfx.card(p(q),2.2,dye,.9,CARD.glow);vfx.card(p(q),1,mix(dye,WHITE,.4),1,CARD.sigil,{seed:sigil(pet.id),t:1})}
      else{
        const h=(t-f.from-1.7)/5;if(h>1||this.going>.5)return
        const [u,,w]=pet.center,foot:Vec3=[u,world.place.surface(u,w)+.1,w],r=max(1,pet.radius),a=span(h,0,.12,.6,1),ring=h/.25;vfx.card(foot,r*1.35,mix(dye,GREEN,.3),.9*a,CARD.sigil,{flat:true,seed:sigil(pet.id),t:smooth(0,.12,h)});if(ring<1)vfx.card(foot,r*(1+2*ring),dye,1-ring,CARD.wave,{flat:true})
        // A wreath of leaves climbs around it.
        for(let j=0;j<16;j++){const k=j/16,b=j*.8+h*7,p:Vec3=[u+cos(b)*r*1.15,foot[1]+(k*.9+.25*h)*(pet.height+1.5),w+sin(b)*r*1.15];vfx.card(p,.42,j%3?GREEN:mix(dye,WHITE,.3),a*(1-.5*k),j%3?CARD.feather:CARD.blossom,{spin:b,t:1})}
        vfx.pipe(foot,add(foot,[0,1,0],pet.height+4),r*.8,mix(dye,GREEN,.4),.3*a,PIPE.shaft)
      }
    })
    const ring=(t-19)/2.8;if(ring>0&&ring<1)vfx.card(crown,3+22*ring,[1,.95,.8],.8*(1-ring),CARD.wave)
  }
}
