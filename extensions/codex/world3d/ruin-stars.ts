import {hex} from './geometry'
import type {Vec3} from './gl'
import {smooth} from './place'
import {gem,hoop,mason,rubble,rune,shades,terrace,tone,wedge} from './ruin-stone'
import {GOLD,Ruin,fract,TAU,WHITE,about,add,after,bell,between,clamp,cross,gap,mix,roll,span,turned,unit,type Body,type Quat} from './ruin'
import {powerOf} from './seal-powers'
import {sigil} from './sigils'
import {BALL,CARD,PIPE,TAPER} from './vfx'
import type {World} from './world'

const {sin,cos,PI,min,max,hypot,atan2,sqrt,floor}=Math
/** How far each ring is from the sun, and how far the stars of the pets are. */
export const RINGS=[5.4,6.9,8.4,9.9,11.4],SKY=13
const P={sun:0,rays:1,rings:2,floor:7,rock:8,fork:9,tube:10,stones:11}
const NIGHT:Vec3=[.5,.68,1],SILVER:Vec3=[.8,.9,1],FOOT=-14.6
export type Shape='The Lone Star'|'The Twin Stars'|'The Hearth'|'The Serpent'|'The Crown'|'The Twin Camps'|'The Wide Sky'

/** The shortest lines that join all points. */
export function joined(points:readonly [number,number][]):[number,number][]{
  const lines:[number,number][]=[],inside=[0],out=points.map((_,i)=>i).slice(1)
  while(out.length){
    let best=Infinity,pair:[number,number]=[0,0]
    for(const a of inside)for(const b of out){const d=hypot(points[a][0]-points[b][0],points[a][1]-points[b][1]);if(d<best){best=d;pair=[a,b]}}
    lines.push(pair);inside.push(pair[1]);out.splice(out.indexOf(pair[1]),1)
  }
  return lines
}
/** Which figure the pets make on the map, and the lines that draw it. */
export function figure(points:readonly [number,number][]):{name:Shape;lines:[number,number][]}{
  const n=points.length,lines=joined(points);if(n<2)return {name:'The Lone Star',lines}
  if(n===2)return {name:'The Twin Stars',lines}
  const mx=points.reduce((s,p)=>s+p[0],0)/n,mz=points.reduce((s,p)=>s+p[1],0)/n,far=points.map(([x,z])=>hypot(x-mx,z-mz)),mean=far.reduce((a,b)=>a+b)/n
  if(mean<9)return {name:'The Hearth',lines}
  // One long gap between two groups that keep together.
  const long=[...lines].sort((a,b)=>len(b)-len(a));function len([a,b]:[number,number]){return hypot(points[a][0]-points[b][0],points[a][1]-points[b][1])}
  if(n>3){
    const [cut,next]=long,side=new Set([cut[0]]);for(let i=0;i<n;i++)for(const l of lines)if(l!==cut)for(const [a,b] of [l,[l[1],l[0]]])if(side.has(a))side.add(b)
    if(min(side.size,n-side.size)>1&&len(cut)>1.8*len(next))return {name:'The Twin Camps',lines}
  }
  // All on one line: the narrow side of the cloud is much shorter than the long one.
  let a=0,b=0,c=0;for(const [x,z] of points){a+=(x-mx)**2;b+=(x-mx)*(z-mz);c+=(z-mz)**2}
  const middle=(a+c)/2,off=sqrt(((a-c)/2)**2+b*b);if(sqrt(max(0,middle-off)/(middle+off))<.3)return {name:'The Serpent',lines}
  if(n>3&&sqrt(far.reduce((s,d)=>s+(d-mean)**2,0)/n)<mean*.28){const order=points.map((p,i)=>({i,a:atan2(p[1]-mz,p[0]-mx)})).sort((p,q)=>p.a-q.a),wide=order.every((o,i)=>{const d=(i+1<n?order[i+1].a:order[0].a+TAU)-o.a;return d<PI*.9});if(wide)return {name:'The Crown',lines:order.map((o,i)=>[o.i,order[(i+1)%n].i])}}
  return {name:'The Wide Sky',lines}
}

/** The Star Observatory: five rings around a small sun. Every legend has a star above it, and the rings turn until they run through these stars. */
export class Observatory extends Ruin{
  readonly kind='stars'
  protected story=[[0,'omen'],[3.5,'rise'],[13,'follow'],[21,'read'],[33,'again'],[43,'align'],[51,'fade'],[57,'end']] as const
  protected closing='fade'
  light=NIGHT
  /** The stars of the pets, in the frame of the observatory. */
  readonly stars=new Map<string,Vec3>()
  readonly normals:Vec3[]=RINGS.map((_,i)=>unit([.3*sin(i*2),1,.3*cos(i*2)]))
  private spin=RINGS.map((_,i)=>i*1.3)
  reading?:{name:Shape;lines:[string,string][];at:number}
  private pointing:Quat=[0,0,0,1]
  constructor(world:World){
    super(world)
    this.settle(world,12.5,17,[[-22,27,0],[0,27,0],[16,27,0],[-24,25,50],[0,25,51],[24,25,50],[-18,33,-12],[8,24,28]]);this.tops=[this.point(0,14.5),this.point(-13.5,4),this.point(13.5,4)]
  }
  body():Body{
    const b=mason(515),brass=hex('#c99a48'),light=hex('#f0cf7d'),silver=hex('#a9bddb'),dark=hex('#2a3154'),deep=hex('#3a4577'),stone=shades('#5d6688','#525a7a','#6a7497','#474f6d'),pale=hex('#e4efff')
    // The sun: a stone of light in a cage of thin bars.
    b.slot=P.sun;b.ellipsoid([0,0,0],[1.75,1.75,1.75],hex('#ffe3a1'),2,1);for(let i=0;i<3;i++){const n=24;for(let j=0;j<n;j++){const q=(a:number):Vec3=>turned(about([0,1,0],i*PI/3),[cos(a)*2.3,sin(a)*2.3,0]);b.tube(q(TAU*j/n),q(TAU*(j+1)/n),.075,.075,brass,5,.3)}}
    b.slot=P.rays;for(let i=0;i<24;i++){const a=TAU*i/24,l=i%2?.7:1.5;for(const s of [-1,1])b.triangle([cos(a-.07)*2.7,sin(a-.07)*2.7,0],[cos(a+.07)*2.7,sin(a+.07)*2.7,0],[cos(a)*(2.8+l),sin(a)*(2.8+l),0],i%2?brass:light,[0,0,s*5],.6)}
    for(let i=0;i<36;i++)hoop(b,[0,0,0],TAU*i/36,TAU*(i+1)/36,2.58,2.72,.06,light,.6,1)
    // Five rings with degrees, signs and a planet each.
    RINGS.forEach((r,k)=>{
      b.slot=P.rings+k;const n=60+k*6,main=k%2?silver:brass,trim=k%2?pale:light,w=.34+.05*k
      for(let i=0;i<n;i++){
        const a=TAU*i/n,e=TAU*(i+1)/n;hoop(b,[0,0,0],a,e,r-w,r,.16,i%2?main:tone(main,dark,.18),0,1);hoop(b,[0,0,0],a,e,r-.03,r+.07,.24,trim,.45,1);hoop(b,[0,0,0],a,e,r-w-.06,r-w+.03,.2,trim,.35,1)
        for(const z of [-.17,.17])b.tube([cos(a)*(r-w+.02),sin(a)*(r-w+.02),z],[cos(a)*(r-(i%5?w*.55:.04)),sin(a)*(r-(i%5?w*.55:.04)),z],.025,.025,trim,4,.8)
      }
      for(let i=0;i<4+k;i++){const a=TAU*i/(4+k)+.2;gem(b,[cos(a)*r,sin(a)*r,0],.2,.42,trim,.75,5)}
      const planet=[hex('#e8a46a'),hex('#7fc0ff'),hex('#e36f5a'),hex('#e9d3a0'),hex('#8fe3d2')][k],a=k*1.9,p:Vec3=[cos(a)*r,sin(a)*r,0];b.tube(add(p,[0,0,-.4]),add(p,[0,0,.4]),.62,.62,main,10);b.ellipsoid(p,[.62+.06*k,.62+.06*k,.62+.06*k],planet,2,.35)
      if(k===3)for(let i=0;i<20;i++)wedge(b,p,TAU*i/20,TAU*(i+1)/20,.98,1.42,-.03,.03,light,.4,1)
    })
    // The floor of the astronomers below it, torn out of its tower.
    b.slot=P.rock;rubble(b,[0,-1.2,0],5,5.4,stone,(i=>()=>roll(++i+300))(0))
    b.slot=P.floor;terrace(b,[0,0,0],3.6,5.6,-1.3,-.6,stone,14,.1,brass);terrace(b,[0,0,0],0,4.6,-.6,0,[deep,dark],16,0,light)
    for(let i=0;i<24;i++){const a=TAU*i/24;wedge(b,[0,0,0],a+.02,a+TAU/24-.02,3.75,3.88,.01,.05,light,.7,1);if(i%2)gem(b,[cos(a)*(1.7+1.7*roll(i)),.04,sin(a)*(1.7+1.7*roll(i))],.06,.03,pale,1,4)}
    // Two arms that carry the rings without touching them.
    b.slot=P.fork;b.tube([0,0,0],[0,1.1,0],1.15,.75,brass,8);b.tube([0,1.1,0],[0,1.3,0],.95,.95,light,8,.4)
    const arc=(a:number,z:number):Vec3=>[cos(a)*12.2,-FOOT+sin(a)*12.2,z]
    for(let i=0;i<26;i++){const a=-PI*(.06+.88*i/26),e=-PI*(.06+.88*(i+1)/26);for(const z of [-.5,.5])b.tube(arc(a,z),arc(e,z),.17,.17,brass,6);b.tube(arc(a,-.5),arc(e,.5),.07,.07,silver,4,.2);b.tube(arc(a,0),arc(e,0),.09,.09,light,4,.55)}
    for(const a of [-PI*.06,-PI*.94]){const p=arc(a,0);b.tube(p,add(p,[0,2.2,0]),.55,.04,brass,6);gem(b,add(p,[0,2.9,0]),.24,.5,pale,.95)}
    b.tube([0,1.3,0],[0,2.5,0],.5,.3,silver,8)
    // The telescope looks along z, around the middle of its mount.
    b.slot=P.tube;b.tube([0,0,-1.6],[0,0,.2],.26,.34,brass,10);b.tube([0,0,.2],[0,0,1.6],.42,.46,deep,10);b.tube([0,0,1.6],[0,0,2.1],.55,.6,brass,10,.2);b.tube([0,0,2.1],[0,0,2.14],.5,.5,pale,10,.95);for(const z of [-1.5,-.4,.2,1.1])b.tube([0,0,z],[0,0,z+.12],.5,.5,light,10,.4);b.tube([0,-.9,0],[0,0,0],.2,.3,silver,6)
    // Standing stones with the hours of the night.
    for(let i=0;i<6;i++){b.slot=P.stones+i;b.box([0,.9,0],[.95,1.8,.5],stone[i%4]);b.tube([0,-1.1,0],[0,0,0],.04,.5,stone[1],5);b.tube([0,1.8,0],[0,2.3,0],.5,.05,brass,4);rune(b,[0,.95,.28],.36,i+140,pale,.05,.95)}
    return b.attributes()
  }
  private local(p:Vec3):Vec3{const s=sin(this.yaw),c=cos(this.yaw),x=p[0]-this.at[0],z=p[2]-this.at[2];return [x*c-z*s,p[1]-this.at[1],x*s+z*c]}
  private pets(world:World){return world.creatures.filter(c=>!c.passage&&this.stars.has(c.id))}
  private readonly followed:[string,string?][]=[]
  /** What its sun is now: the sun of one legend, the moon of another, or dark, 0..1 each. Two of them take turns. */
  get orb(){
    const {t}=this,free=smooth(43.4,46,t),sun=this.power('dawn')*(1-free),moon=this.power('moon')*(1-free),dark=this.power('dark')*(1-free),turn=sun>.05&&moon>.05?.5+.5*sin(t*.45):sun>.05?1:0
    return {sun:sun*turn*(1-.8*dark),moon:moon*(1-turn)*(1-.8*dark),dark}
  }
  /** The two pets that ring `i` follows. It keeps them until one leaves or their stars come so close that no plane is certain. */
  private pair(i:number,list:readonly (readonly [string,Vec3])[]):[string,string?]{
    const apart=(a:Vec3,b:Vec3)=>hypot(...cross(a,b)),old=this.followed[i],[a,b]=old?[this.stars.get(old[0]),old[1]?this.stars.get(old[1]):undefined]:[]
    if(a&&(b?apart(a,b)>.28:list.length<2))return old
    const n=list.length,[id,star]=list[floor(i*n/RINGS.length)%n],others=list.filter(o=>o[0]!==id).map(o=>({id:o[0],far:apart(star,o[1])})).sort((p,q)=>q.far-p.far),wide=others.filter(o=>o.far>.5)
    return this.followed[i]=[id,(wide.length?wide[i%wide.length]:others[0])?.id]
  }
  private read(world:World){
    const pets=this.pets(world),{name,lines}=figure(pets.map(c=>[c.center[0],c.center[2]]));this.reading={name,lines:lines.map(([a,b])=>[pets[a].id,pets[b].id]),at:this.t}
    this.line='The rings read the ground · '+name+(pets.length>1?' of '+pets.length:'');this.sound('shine',.85);this.sound('lock',.8,pets.length%5)
  }
  protected step(world:World,dt:number){
    const {t}=this,part=min(.2,dt)
    if(this.once('omen'))this.line='The stars come out early';if(this.once('hum',.4))this.sound('halo',.6)
    if(this.once('rise',3.5)){this.line='The Star Observatory · nobody knows whom it watched';this.sound('grind',.7,2)}
    RINGS.forEach((_,i)=>{if(this.once('ring'+i,5.6+i*1.1))this.sound('lock',.5,i)})
    if(this.once('follow',13)){this.line='Each ring turns after two of the legends';this.sound('grind',.45,1)}
    if(!this.leaving){if(this.once('read',21))this.read(world);if(this.once('again',33))this.read(world)}
    if(this.once('align',43)){this.line='The rings stand in one line';this.sound('charge',.6)}
    if(this.once('one',46.4)){this.sound('peace',1);this.sound('shine',.9)}
    if(this.once('fade',51))this.line='The observatory follows its stars away'
    if(this.answer(world,'dawn',24,part,n=>'The sun of '+n+' burns in the middle of the rings'))this.sound('shine',.7)
    if(this.answer(world,'moon',26.4,part,n=>'The moon of '+n+' rises between the rings'))this.sound('halo',.6)
    if(this.answer(world,'dark',29,part,n=>n+' drinks the light \u00b7 the observatory goes dark'))this.sound('strain',.6)
    // The star of a pet stands above it, on the round sky of the observatory.
    const all=world.creatures.filter(c=>!c.passage),known=new Set(all.map(c=>c.id));for(const id of this.stars.keys())if(!known.has(id))this.stars.delete(id)
    // Counted from the middle of the map, wherever the observatory is, so the sky shows how they stand.
    const s=sin(this.yaw),q=cos(this.yaw)
    for(const c of all){const [u,,v]=c.center,x=u*q-v*s,z=u*s+v*q,goal=unit([x,max(11,hypot(x,z)*.5),z]),old=this.stars.get(c.id);this.stars.set(c.id,old?unit(mix(old,goal,1-Math.exp(-part*2.4))):goal)}
    const list=[...this.stars.entries()].sort((a,b)=>atan2(a[1][2],a[1][0])-atan2(b[1][2],b[1][0])),n=list.length,line=smooth(43,46.2,t)
    RINGS.forEach((_,i)=>{
      let goal:Vec3=unit([.5*sin(t*.31+i*1.4),.55+.3*cos(t*.23+i),.8*cos(t*.27+i*2)])
      if(t>12&&n){
        const [one,two]=this.pair(i,list),a=this.stars.get(one)!,b=two?this.stars.get(two)!:unit([cos(i*1.26),.3,sin(i*1.26)]) as Vec3;goal=unit(cross(a,b),goal)
      }
      // In the end all of them lie in one plane that looks at the viewer.
      if(line>0){const face:Vec3=[0,.46,.89];goal=unit(mix(goal[0]*face[0]+goal[1]*face[1]+goal[2]*face[2]<0?goal.map(v=>-v) as Vec3:goal,face,line))}
      const now=this.normals[i],d=now[0]*goal[0]+now[1]*goal[1]+now[2]*goal[2];if(d<0)goal=goal.map(v=>-v) as Vec3
      this.normals[i]=unit(mix(now,goal,1-Math.exp(-part*(line>0?2.6:2.2))),now);this.spin[i]+=part*(i%2?-1:1)*(.34-.04*i)*(1-.75*line)
    })
    const k=span(t,.5,6,50,56.5),{sun,dark}=this.orb,m=(a:Vec3,b:Vec3,c:Vec3)=>mix(mix(a,b,.55*sun),c,.75*dark);this.mood={low:m([.24,.3,.56],[.74,.46,.4],[.07,.05,.12]),high:m([.05,.07,.22],[.2,.12,.26],[.01,.01,.04]),cloud:m([.3,.36,.6],[.8,.56,.42],[.1,.08,.16]),air:m([.36,.42,.66],[.7,.52,.44],[.2,.18,.28]),sun:m([.42,.5,.82],[1,.72,.42],[.12,.1,.2]),share:min(1,(.84+.12*dark)*k),stars:1-.7*dark,dim:.9};this.lone=span(t,1,6,50,56)
    this.arrange(world,part)
  }
  private arrange(world:World,dt:number){
    const {t}=this,g=this.going,line=smooth(43,46.2,t),flash=bell((t-46.2)/3)
    const rise=(part:number,at:Vec3,from:number,order:number,pose:{turn?:Quat;heat?:number;size?:number}={},far=4)=>{const e=smooth(from,from+2.2,t),out=smooth(order*.5,order*.5+.5,g);this.set(part,[at[0],at[1]-far*(1-e)**2+out*out*7,at[2]],{...pose,shown:e*(1-out),heat:max(1-smooth(from+1,from+3,t),out,pose.heat??0)})}
    const bob=.15*sin(t*.5),{orb}=this;rise(P.sun,[0,0,0],4.4,.9,{turn:about([.2,1,0],t*.3),size:1+.12*flash+.3*orb.sun+.12*orb.moon,heat:orb.dark>.05?-orb.dark:orb.sun*.35},0);rise(P.rays,[0,0,0],5.2,.8,{turn:after(about([1,0,0],-.47),about([0,0,1],-t*.12)),heat:orb.dark>.05?-orb.dark:.5*flash+.5*orb.sun,size:1+.25*orb.sun-.3*orb.moon},0)
    RINGS.forEach((_,i)=>{const e=smooth(5.4+i*1.1,8+i*1.1,t);rise(P.rings+i,[0,0,0],5.4+i*1.1,.1+i*.16,{turn:after(between([0,0,1],this.normals[i]),about([0,0,1],this.spin[i]+(1-e)*4)),heat:max(.12*line,.7*flash*bell((t-46.2-i*.16)/2))},0)})
    rise(P.rock,[0,FOOT+bob,0],3.5,1);rise(P.floor,[0,FOOT+bob,0],3.9,.95);rise(P.fork,[0,FOOT+bob,0],4.6,.7,{},6)
    // The telescope takes one pet after the other.
    const pets=this.pets(world),pet=pets[floor(t/3.6)%max(1,pets.length)],mount:Vec3=[2.7,FOOT+2.1+bob,1.6],aim=pet?unit(add(this.local(pet.center),mount,-1)):[0,1,0] as Vec3,yaw=atan2(aim[0],aim[2]),pitch=-Math.asin(aim[1]),goal=after(about([0,1,0],yaw),about([1,0,0],pitch)),dot=goal.reduce((s,v,i)=>s+v*this.pointing[i],0)
    const q=this.pointing.map((v,i)=>v+(goal[i]*(dot<0?-1:1)-v)*(1-Math.exp(-dt*2))) as Quat,l=hypot(...q)||1;this.pointing=q.map(v=>v/l) as Quat;rise(P.tube,mount,6.4,.8,{turn:this.pointing})
    for(let i=0;i<6;i++){const a=TAU*i/6+t*.05;rise(P.stones+i,[cos(a)*7.2,FOOT-.4+.3*sin(t*.6+i*2),sin(a)*7.2],5+i*.25,.6,{turn:about([0,1,0],PI/2-a)})}
  }
  protected paint(world:World){
    const {t,vfx,back}=this,g=1-smooth(.2,.9,this.going),on=smooth(8,13,t)*g,sun=this.at,line=smooth(43,46.2,t),place=(v:Vec3,r=SKY):Vec3=>this.point(v[0]*r,v[1]*r,v[2]*r)
    // Lines of light on the empty sky first, where the rings will be.
    const draft=span(t,.6,3.4,9,13);if(draft>.01)for(let i=0;i<3;i++)back.card(sun,(6+3*i)*smooth(.6+i*.5,3+i*.5,t),i%2?SILVER:NIGHT,.75*draft,CARD.circle,{seed:i*2+1,spin:t*(i%2?-.12:.09),t:smooth(.5+i*.4,4,t)})
    back.card(sun,13,[.2,.3,.75],.42*on,CARD.glow);const {orb}=this,plain=(1-orb.moon)*(1-orb.dark);vfx.card(sun,4.2,GOLD,.6*on*plain,CARD.glow);vfx.card(sun,5.2+.5*sin(t*1.4),[1,.92,.7],.4*on*plain,CARD.flare)
    this.sent(world,()=>sun)
    if(orb.sun>.01){
      // A mane of fire, as the one has it who was sent by the sun.
      const f=orb.sun*g;vfx.card(sun,8.5,[1,.66,.24],.85*f,CARD.glow);vfx.card(sun,9.5+sin(t*1.3),[1,.86,.5],.9*f,CARD.flare)
      for(let i=0;i<16;i++){const a=TAU*i/16+t*.07,r=2.6+.2*sin(t*2+i),l=(i%2?2.6:4.3)*(.85+.15*sin(t*1.7+i*2)),dir=unit(add(add([0,0,0],vfx.right,cos(a)),vfx.up,sin(a)));vfx.pipe(add(sun,dir,r+l),add(sun,dir,r),.62,i%2?[1,.5,.16]:[1,.8,.36],.9*f,PIPE.streak+TAPER)}
      for(let i=0;i<3;i++){const q=fract(t*.22+i/3);back.card(sun,3+15*q,[1,.7,.34],.5*f*(1-q),CARD.ring)}
    }
    if(orb.moon>.01){
      const f=orb.moon*g,pale:Vec3=[.78,.84,1];vfx.card(sun,7.4,[.5,.5,1],.7*f,CARD.glow);vfx.ball(sun,2.75,pale,.95*f,BALL.orb);vfx.card(sun,4.1,pale,.8*f,CARD.ring);vfx.card(sun,5.8,[.62,.56,1],.6*f,CARD.circle,{seed:2,spin:t*.06,t:1})
      // Two wings of night stand around it like a crescent.
      for(const s of [-1,1])for(let i=0;i<7;i++){const a=(-.95+i*.3),b=a+.3,p=(v:number,r:number)=>add(add(sun,vfx.right,s*cos(v)*r),vfx.up,sin(v)*r);vfx.pipe(p(a,5+.5*cos(a)),p(b,5+.5*cos(b)),.4*cos(a*.9)+.06,i%2?[.6,.52,1]:pale,.85*f,PIPE.beam)}
    }
    if(orb.dark>.01){
      const f=orb.dark*g,thief=world.find(this.powers.get('dark')!.id);vfx.ball(sun,3.1,[.05,.04,.09],.96*f,BALL.dark);vfx.card(sun,4.3,[.75,.62,1],.75*f,CARD.ring);back.card(sun,12,[.03,.02,.07],.8*f,CARD.glow)
      for(let i=0;i<9;i++){const a=i*2.4+t*.1,r=4+1.6*roll(i);vfx.gem(add(add(sun,vfx.right,cos(a)*r),vfx.up,sin(a)*r),[cos(a),sin(a),.3],1.25,.3,[.1,.09,.16],.15,f)}
      if(thief)for(let i=0;i<8;i++){const q=fract(t*.34+i/8),p=(k:number)=>{const v=mix(sun,thief.center,k*k);v[1]+=2*sin(PI*k);return v};vfx.pipe(p(max(0,q-.07)),p(q),.26,i%3?[1,.94,.72]:[.7,.8,1],.9*f*bell(q),PIPE.streak)}
    }
    back.card(this.point(0,FOOT+.1),6.2,NIGHT,.6*on,CARD.circle,{flat:true,seed:5,spin:t*.06,t:1})
    for(let i=0;i<46;i++){const y=roll(i+3)*1.7-.7,a=roll(i+60)*TAU+t*.016,r=sqrt(max(0,1-y*y));back.card(this.point(cos(a)*r*SKY*1.05,y*SKY*1.05,sin(a)*r*SKY*1.05),.16+.2*roll(i),i%4?SILVER:GOLD,on*(.45+.4*sin(t*1.7+i*3)),CARD.star,{spin:i})}
    this.motes(20,this.point(0,FOOT-2,0),7,22,i=>i%3?NIGHT:GOLD,.6*on,.08)
    const drop=(i:number)=>clamp((t-47.2-i*.22)/2),pets=this.pets(world),shown=(id:string)=>this.stars.get(id)!
    pets.forEach((pet,i)=>{
      const {tone:dye}=powerOf(pet),born=smooth(12.4+i*.25,13.6+i*.25,t)*g,at=place(shown(pet.id)),q=drop(i);if(born<.01)return
      if(q<=0){
        vfx.card(at,2.1*born,dye,.7*born,CARD.glow);vfx.card(at,.95*born,mix(dye,WHITE,.35),born,CARD.sigil,{seed:sigil(pet.id),t:1});vfx.card(at,1.7*born,SILVER,.55*born,CARD.star,{spin:t*.2+i})
        // A thread of light keeps it above its pet.
        const head=pet.center;back.pipe(head,at,.11,dye,.34*born,PIPE.streak,i);vfx.card([head[0],world.place.surface(head[0],head[2])+.1,head[2]],max(1,pet.radius)*1.05,dye,.5*born,CARD.ring,{flat:true})
      }else if(q<1){
        const e=q*q,p=mix(at,pet.center,e),tail=mix(at,pet.center,max(0,e-.16));vfx.pipe(tail,p,.55,mix(dye,WHITE,.3),.95,PIPE.streak);vfx.card(p,2.4,dye,.9,CARD.glow);vfx.card(p,1.2,WHITE,1,CARD.star,{spin:t*2})
      }else{
        const h=(t-49.2-i*.22)/2.2;if(h<1){const [x,,z]=pet.center,foot:Vec3=[x,world.place.surface(x,z)+.1,z],r=max(1,pet.radius);vfx.card(foot,r*(1+1.6*h),dye,1-h,CARD.wave,{flat:true});vfx.card(foot,r*1.4,mix(dye,WHITE,.3),bell(h),CARD.sigil,{flat:true,seed:sigil(pet.id),t:1});vfx.pipe(foot,add(foot,[0,1,0],pet.height+8),r*.7,dye,.6*bell(h),PIPE.shaft);for(let j=0;j<6;j++){const a=j*TAU/6+h*2;vfx.card(add(pet.center,[cos(a)*r*(1+h),2*h+.4*sin(j*2),sin(a)*r*(1+h)]),.4,j%2?dye:WHITE,1-h,CARD.star,{spin:a})}}
      }
    })
    // Every ring runs through the stars it follows; where it does, it glows.
    if(t>13&&line<.9)RINGS.forEach((r,i)=>{for(const pet of pets){const v=shown(pet.id),n=this.normals[i],off=Math.abs(v[0]*n[0]+v[1]*n[1]+v[2]*n[2]);if(off<.1){const a=(1-off/.1)*(1-line)*g,p=place(v,r);vfx.card(p,.75,powerOf(pet).tone,a,CARD.glow);vfx.pipe(p,place(v),.06,powerOf(pet).tone,.5*a,PIPE.beam)}}})
    // The figure that was read: drawn between the stars, and once more on the ground.
    const {reading}=this
    if(reading){
      const q=t-reading.at,a=span(q,0,1,8.4,10.4)*(1-line)*g
      if(a>.01){
        const find=new Map(pets.map(c=>[c.id,c])),bright=1+1.4*bell(q/1.8)
        reading.lines.forEach(([one,two],i)=>{
          const p=find.get(one),r=find.get(two);if(!p||!r)return
          const e=smooth(.15*min(i,8),.15*min(i,8)+.7,q),u=place(shown(one)),v=place(shown(two)),dye=mix(powerOf(p).tone,powerOf(r).tone,.5);vfx.pipe(u,mix(u,v,e),.16*bright,mix(dye,WHITE,.4),min(1,a*.95),PIPE.beam)
          // On the ground it goes over hills, so it is drawn in short pieces.
          const A=p.center,B=r.center,n=max(3,min(22,Math.round(gap(A,B)/1.6))),spot=(k:number):Vec3=>{const [x,,z]=mix(A,B,k);return [x,world.place.surface(x,z)+.35,z]};for(let j=0;j<n*e;j++)vfx.pipe(spot(j/n),spot(min(e,(j+.62)/n)),.1,NIGHT,.75*a,PIPE.beam)
        })
        const ring=q/2.2;if(ring<1){vfx.card(sun,2+14*ring,SILVER,.8*(1-ring),CARD.wave)}
      }
    }
    if(line>.01){
      const face=unit(this.way(0,.46,.89)),f=line*g;vfx.card(sun,13.6,NIGHT,.55*f,CARD.circle,{normal:face,seed:4,spin:-t*.08,t:line});vfx.card(sun,7+11*bell((t-46.2)/2.4),[1,.93,.75],bell((t-46.2)/2.4),CARD.flare)
      const w=(t-46.4)/2.4;if(w>0&&w<1){for(let i=0;i<2;i++)vfx.card(sun,3+26*max(0,w-i*.1),i?NIGHT:GOLD,.8*(1-w),CARD.wave,{normal:face})}
      // One beam goes from the sun through all five rings, up into the night.
      vfx.pipe(sun,add(sun,face,34),1.1,[1,.93,.72],.3*f*bell((t-45)/7),PIPE.shaft)
    }
  }
}
