import {hex,type Builder} from './geometry'
import type {Vec3} from './gl'
import {smooth} from './place'
import {gem,hoop,mason,shades,slab,tone} from './ruin-stone'
import {GOLD,Ruin,TAU,WHITE,about,after,bell,clamp,fract,mix,roll,span,type Body} from './ruin'
import {powerOf} from './seal-powers'
import {sigil} from './sigils'
import {BALL,CARD,PIPE,TAPER,add,unit} from './vfx'
import type {World} from './world'

const {sin,cos,PI,min,max,sqrt}=Math
/** Half the width of the way through, and where its arch begins. */
const WIDE=4.4,SPRING=9.4,FEATHERS=9,SEATS=8,STEPS=8
const P={cloud:0,floor:3,left:4,right:5,spires:6,arch:8,crest:9,doors:10,seats:12,wings:20,halo:38,steps:39,heaven:47}
const SKY:Vec3=[.62,.84,1],DAWN:Vec3=[1,.9,.66]
const seat=(i:number):Vec3=>{const a=PI*(.09+.82*i/(SEATS-1));return [cos(a)*5.28,SPRING+sin(a)*5.28,.98]}

/** The Celestial Gate. The emblems of the pets are its keys; then two doors and two wings of marble open, and heaven looks down. */
export class Gate extends Ruin{
  readonly kind='gate'
  protected story=[[0,'omen'],[4,'rise'],[13,'keys'],[24,'open'],[31,'bless'],[45,'close'],[50,'fade'],[56,'end']] as const
  light=DAWN
  private lit=new Float32Array(SEATS)
  private keys:{id:string;seat:number;from:number}[]=[]
  constructor(world:World){
    super(world)
    // It hangs in the sky behind the island, beside it, or in front of its edge.
    this.settle(world,11,8,[[-22,27,-7],[0,27,-9],[17,27,-7],[-24,14,56],[0,14,57],[24,14,56],[-22,20,18],[22,20,18]])
    this.tops=[this.point(0,22.5),this.point(-10,19),this.point(10,19)]
  }
  /** How far the doors are open, 0..1. */
  get open(){return smooth(24.6,30.5,this.t)*(1-smooth(45,49,this.t))}
  body():Body{
    const b=mason(171),marble=shades('#f3eee4','#e6dfd6','#fbf8f1','#d9d3cf'),gold=hex('#e9b84e'),deep=hex('#b98a3a'),blue=hex('#7fa8d8'),shadow=hex('#b7aec2')
    const puff=(x:number,y:number,z:number,r:number)=>{const c=tone(hex('#c9bfd8'),hex('#fffaf2'),clamp(.35+y*.18+r*.1));b.ellipsoid([x,y,z],[r*1.35,r*.78,r],c,1,.3,.12)}
    // Clouds in three banks, each around its own middle.
    for(let k=0;k<3;k++){b.slot=P.cloud+k;const n=[13,10,10][k];for(let i=0;i<n;i++){const u=(i/(n-1)*2-1)*[9.5,5.5,5.5][k];puff(u,sin(i*2.4+k)*.55-Math.abs(u)*.05,cos(i*1.9+k)*1.5,(1.25+.85*roll(i+k*20))*(1-.35*(u/10)**2))}}
    // The floor: three broad steps on marble that was broken out of something larger.
    b.slot=P.floor
    for(let i=0;i<3;i++){const w=17-i*1.7,d=7-i*1.2;for(let j=0;j<6;j++)b.box([(j-2.5)*w/6,-.25-(2-i)*.5,0],[w/6-.06,.5,d],marble[(i+j)%4]);b.box([0,-.05-(2-i)*.5,d/2],[w,.12,.14],gold,0,.35)}
    for(let i=0;i<13;i++){const u=(i-6)*1.22,l=1.2+2.7*roll(i+4)*(1-Math.abs(u)/11);b.tube([u,-1.4,sin(i*2)*1.4],[u*.9,-1.5-l,sin(i*2)*.9],.95,.05,i%2?shadow:marble[3],6)}
    for(const s of [-1,1]){
      b.slot=s<0?P.left:P.right
      // Clustered pillars. Here every stone counts from the foot of its own pillar.
      const pillar=(x:number,z:number,r:number,h:number)=>{
        b.box([x,.35,z],[r*3.3,.7,r*3.3],marble[1]);b.box([x,.86,z],[r*2.9,.32,r*2.9],marble[2]);b.tube([x,1.02,z],[x,1.2,z],r*1.3,r*1.3,gold,10,.4)
        for(let i=0;i<8;i++){const a=TAU*i/8;b.tube([x+cos(a)*r*.68,1.2,z+sin(a)*r*.68],[x+cos(a)*r*.6,h,z+sin(a)*r*.6],r*.36,r*.33,marble[i%4],6)}
        for(const q of [.34,.67])b.tube([x,h*q,z],[x,h*q+.2,z],r*1.16,r*1.16,gold,12,.4)
        b.tube([x,h,z],[x,h+.24,z],r*1.18,r*1.18,gold,12,.45);b.tube([x,h+.24,z],[x,h+.9,z],r*1.05,r*1.62,marble[2],8);b.box([x,h+1.1,z],[r*3.4,.4,r*3.4],marble[0]);b.box([x,h+1.34,z],[r*3.6,.1,r*3.6],gold,0,.4)
      }
      pillar(0,0,.82,9.3);pillar(s*2.7,-.7,.55,6.4)
      b.tube([s*2.7,7.8,-.7],[s*2.7,10.2,-.7],.5,.03,marble[1],6);b.ellipsoid([s*2.7,10.3,-.7],[.16,.16,.16],gold,1,.7)
      // The wall between the pillar and the door.
      for(let i=0;i<6;i++)b.box([-s*1.18,.78+i*1.55,0],[.96,1.48,1.7],marble[(i+1)%4]);for(let i=0;i<5;i++)gem(b,[-s*1.18,1.6+i*1.55,.9],.13,.2,blue,.8,4)
      // A spire on top, which does not quite touch it.
      b.slot=s<0?P.spires:P.spires+1
      b.box([0,.22,0],[2.2,.44,2.2],marble[0]);b.tube([0,.44,0],[0,1.6,0],.82,.7,marble[1],8);b.tube([0,1.6,0],[0,1.76,0],.84,.84,gold,8,.45);b.tube([0,1.76,0],[0,5.2,0],.72,.03,marble[2],8)
      for(let i=0;i<4;i++){const a=TAU*(i+.5)/4;b.tube([cos(a)*.9,.44,sin(a)*.9],[cos(a)*.95,1.9,sin(a)*.95],.17,.01,marble[3],5)}
      gem(b,[0,5.7,0],.22,.42,hex('#fff0bd'),.95)
    }
    // The arch in two rows of stones with gold between them, and its leaves of gold.
    b.slot=P.arch
    for(let i=0;i<17;i++){const a=PI*i/17+.012,e=PI*(i+1)/17-.012;hoop(b,[0,0,0],a,e,4.52,5.98,.85,marble[(i*3)%4]);hoop(b,[0,0,0],a,e,6.02,6.5,.62,marble[(i*3+2)%4])}
    for(const [r,w] of [[4.46,.1],[5.96,.09],[6.48,.12]])for(let i=0;i<24;i++)hoop(b,[0,0,0],PI*i/24,PI*(i+1)/24,r,r+w,r>6?.7:.93,gold,.42,1)
    for(let i=0;i<15;i++){const a=PI*(i+1)/16,l=i===7?0:.75+.35*(i%2);if(l)b.tube([cos(a)*6.5,sin(a)*6.5,0],[cos(a)*(6.5+l),sin(a)*(6.5+l),0],.16,.01,i%2?gold:marble[2],5,i%2?.5:0)}
    // The sun above it.
    b.slot=P.crest
    b.tube([0,0,-.2],[0,0,.25],1.12,1.12,marble[2],18);b.tube([0,0,.25],[0,0,.42],.94,.86,gold,18,.55);b.ellipsoid([0,0,.45],[.55,.55,.3],hex('#fff3c4'),2,1)
    for(let i=0;i<16;i++){const a=TAU*i/16,l=i%2?1:1.7;for(const s of [-1,1])b.triangle([cos(a)*1.16,sin(a)*1.16,0],[cos(a+s*.13)*1.3,sin(a+s*.13)*1.3,.12],[cos(a)*(1.16+l),sin(a)*(1.16+l),0],i%2?deep:gold,[0,0,-4],.55)}
    // Two leaves of the door. Each hangs in its hinge at 0 and reaches to the middle.
    for(const s of [-1,1]){
      b.slot=s<0?P.doors:P.doors+1
      const n=8,w=WIDE-.04,top=(x:number)=>SPRING-.05+sqrt(max(0,WIDE*WIDE-(WIDE-x)**2)),k=-s,face=hex('#e9e3dc'),panel=hex('#8fb0d6'),line=(a:Vec3,e:Vec3,r=.06,c=gold,g=.6)=>b.tube(a,e,r,r,c,5,g)
      for(let i=0;i<n;i++){
        const x=w*i/n,y=w*(i+1)/n,q=(v:number,h:number,z:number):Vec3=>[k*v,h,z],inside=q((x+y)/2,5,0)
        for(const z of [-.2,.2])b.quad(q(x,0,z),q(y,0,z),q(y,top(y),z),q(x,top(x),z),i%2?face:marble[1],inside)
        b.quad(q(x,top(x),-.2),q(y,top(y),-.2),q(y,top(y),.2),q(x,top(x),.2),gold,inside,.3);line(q(x,top(x)-.14,.24),q(y,top(y)-.14,.24),.09)
      }
      for(const x of [.12,w-.02])line([k*x,.1,.24],[k*x,top(x)-.2,.24],.08);for(const h of [.12,3.1])line([k*.1,h,.24],[k*w,h,.24],.08)
      // Blue panels with a star each, and half of the sun that both leaves make together.
      for(const [x0,y0,x1,y1] of [[.5,.45,2.05,2.8],[2.35,.45,3.95,2.8]])b.quad([k*x0,y0,.23],[k*x1,y0,.23],[k*x1,y1,.23],[k*x0,y1,.23],panel,[0,5,-3],.12),gem(b,[k*(x0+x1)/2,(y0+y1)/2,.26],.3,.62,hex('#fff0bd'),.8,4)
      const cy=7.4;for(let i=0;i<=8;i++){const a=PI*(.5-i/8),u=w-cos(a)*(i%2?2.7:3.6),e=w-cos(a)*1.25;if(i>0&&i<8)line([k*e,cy+sin(a)*1.25,.25],[k*u,cy+sin(a)*(i%2?2.7:3.6),.25],i%2?.05:.085)}
      for(let i=0;i<8;i++){const a=PI*(.5-i/8),e=PI*(.5-(i+1)/8);for(const r of [1.12,.72])line([k*(w-cos(a)*r),cy+sin(a)*r,.26],[k*(w-cos(e)*r),cy+sin(e)*r,.26],.08)}
      for(let i=0;i<9;i++){const x=.5+3.3*roll(i+s*9+40),h=3.6+7.6*roll(i+60);if(h<top(x)-.7&&Math.hypot(w-x,h-cy)>1.8)gem(b,[k*x,h,.24],.09,.17,WHITE,.9,4)}
    }
    // Eight seats for the keys.
    for(let i=0;i<SEATS;i++){b.slot=P.seats+i;b.tube([0,0,-.1],[0,0,.12],.52,.46,deep,8,.3);b.tube([0,0,.12],[0,0,.2],.4,.34,marble[2],8);gem(b,[0,0,.3],.24,.38,hex('#dff0ff'),.35,6)}
    // Wings of marble. A feather begins at its root and points up.
    for(let k=0;k<2;k++)for(let i=0;i<FEATHERS;i++){
      b.slot=P.wings+k*FEATHERS+i
      const l=9.6-.62*i-.05*i*i,vane=(x:number,z:number,long:number,w:number,c:Vec3,edge:Vec3)=>{
        const bend=(h:number)=>(k?1:-1)*.045*h*h/long*2.2,rows=[[0,.2],[.12,.72],[.45,1],[.78,.86],[.93,.5],[1,.02]]
        rows.slice(1).forEach(([q,e],j)=>{const [p,f]=rows[j],a=long*p,d=long*q;for(const s of [-1,1]){const A:Vec3=[x+bend(a),a,z+.13],B:Vec3=[x+bend(d),d,z+.13],C:Vec3=[x+bend(d)+s*w*e,d-.12*long*.3*e,z],D:Vec3=[x+bend(a)+s*w*f,a-.12*long*.3*f,z];b.quad(A,B,C,D,s<0?c:edge,[x,a,z-3]);b.quad([A[0],A[1],z-.05],[B[0],B[1],z-.05],C,D,edge,[x,a,z+3])}
          b.tube([x+bend(a),a,z+.13],[x+bend(d),d,z+.13],.055,.045,gold,4,.45)})
      }
      vane(0,-.12*i,l,.62,marble[i%2?0:2],marble[3]);vane(0,.18-.12*i,l*.52,.5,tone(marble[2],DAWN,.35),marble[1]);if(i<7)vane(0,.44-.12*i,l*.26,.4,tone(gold,WHITE,.35),gold)
    }
    b.slot=P.halo
    for(let i=0;i<48;i++){const a=TAU*i/48;hoop(b,[0,0,0],a+.008,a+TAU/48-.008,8.3,8.52,.1,gold,.6,1);if(i%2)hoop(b,[0,0,0],a+.02,a+TAU/48-.02,7.9,8,.06,WHITE,.8,1)
      if(i%4===0){const r=i%8?1.2:2.3;for(const s of [-1,1])b.triangle([cos(a)*8.6,sin(a)*8.6,0],[cos(a+s*.03)*(8.7+r*.3),sin(a+s*.03)*(8.7+r*.3),0],[cos(a)*(8.6+r),sin(a)*(8.6+r),0],gold,[0,0,-9],.6)}}
    for(let i=0;i<STEPS;i++){b.slot=P.steps+i;const w=5.8+.28*i;b.box([0,0,0],[w,.34,1.7],marble[i%4],0,.12);b.box([0,.1,.86],[w,.2,.1],gold,0,.6);b.box([0,-.32,0],[w*.7,.3,1.1],shadow);for(const s of [-1,1])gem(b,[s*(w/2-.3),.5,0],.14,.26,hex('#fff0bd'),.9,4)}
    this.heaven(b);return b.attributes()
  }
  /** What lies behind the doors: a dawn, and above it the depth of the sky. */
  private heaven(b:Builder){
    b.slot=P.heaven
    const rows=12,all=SPRING+WIDE,colors=['#fff6dc','#ffe9b4','#ffdca0','#f7d8c4','#c9d8f4','#9fc4f2','#6f9fe2','#4c78c6','#35589f'].map(hex),half=(y:number)=>y<SPRING?WIDE:sqrt(max(0,WIDE*WIDE-(y-SPRING)**2))
    for(let i=0;i<rows;i++){const y=all*i/rows,e=all*(i+1)/rows;b.quad([-half(y),y,0],[half(y),y,0],[half(e),e,0],[-half(e),e,0],colors[min(8,Math.floor(i*.78))],[0,y,-5],1)}
    for(let i=0;i<34;i++){const y=6+7.4*roll(i+90),x=(roll(i+130)*2-1)*(half(y)-.4);gem(b,[x,y,.05],.035+.05*roll(i),.1+.09*roll(i+2),WHITE,1,4)}
    // Far towers of a city on the clouds.
    for(let i=0;i<11;i++){const x=(i-5)*.76,h=1.1+2.3*roll(i+200)*(1-Math.abs(x)/6);slab(b,[[x-.24,.2],[x+.24,.2],[x+.2,h],[x,h+.8],[x-.2,h]],.02,.06,tone(hex('#fff2cf'),hex('#f2c98e'),roll(i+7)),{glow:1})}
    slab(b,[[-1,.2],[1,.2],[.8,4.4],[0,6.4],[-.8,4.4]],.05,.09,hex('#fffaf0'),{glow:1})
  }
  protected step(world:World,dt:number){
    const {t}=this;this.lone=span(t,1,6,48,54)
    if(this.once('omen'))this.line='The clouds part above the Valley';if(this.once('hum',.5))this.sound('halo',.7)
    if(this.once('rise',4)){this.line='The Celestial Gate · a door without a wall';this.sound('grind',.6)}
    if(this.once('keys',13)){
      this.line='The legends are its keys'
      const pets=world.creatures.filter(c=>!c.passage),pause=min(1.15,8/max(1,pets.length))
      this.keys=pets.map((c,i)=>({id:c.id,seat:(i*3)%SEATS,from:13+i*pause}))
    }
    for(const k of this.keys){const q=(t-k.from)/2.1;if(q>=1&&this.once('key'+k.id)){this.lit[k.seat]=1;this.sound('lock',.42,k.seat,this.point(...seat(k.seat)))}}
    if(this.once('open',24)){this.lit.fill(1);this.line='The Celestial Gate opens';this.sound('grind',.95,1);this.sound('shine',.9)}
    if(this.once('bless',30.2)){this.line='Heaven looks down on the Valley';this.sound('peace',1);this.sounds.push({kind:'gate',at:this.at,loud:.8})}
    if(this.answer(world,'space',33,min(.2,dt),n=>n+' turns the lock of space \u00b7 another world lies behind the doors',44.6)){this.sound('awaken',.5);this.sounds.push({kind:'gate',at:this.at,loud:.9})}
    if(this.once('close',45)){this.line='The gate closes until another age';this.sound('grind',.7,2)}
    if(this.once('shut',48.8))this.sound('palm',.6)
    if(this.once('fade',50))this.sound('peace',.7)
    const k=span(t,1,8,47,55);const far=.8*this.power('space');this.mood={low:mix([1,.86,.66],[.96,.6,.8],far),high:mix([.4,.55,.86],[.34,.2,.56],far),cloud:mix([1,.93,.86],[1,.8,.94],far),air:mix([.86,.82,.84],[.8,.62,.8],far),sun:mix([1,.86,.6],[1,.7,.86],far),share:k*(.38+.4*this.open),stars:.2,dim:0}
    this.arrange()
  }
  private arrange(){
    const {t,open}=this,g=this.going,rise=(part:number,at:Vec3,from:number,order:number,turn=about([0,1,0],0),far=1.2,heat=0)=>{
      const e=smooth(from,from+1.9,t),out=smooth(order*.5,order*.5+.5,g)
      this.set(part,[at[0],at[1]-far*(1-e)+out*3.4,at[2]],{turn,shown:e*(1-out),heat:max((1-smooth(from+1,from+3,t)),out*2>1?1:out*2,heat)})
    }
    const wave=(i:number)=>.16*sin(t*.5+i*1.7)
    for(let i=0;i<3;i++){const come=smooth(.6+i*.5,5+i*.5,t),side=[0,-1,1][i];this.set(P.cloud+i,[side*(7.5+7*(1-come)),[-2.9,-1.9,-1.9][i]+wave(i),[1.2,2.6,2.6][i]],{shown:come*(1-smooth(.55,1,g)),size:.6+.4*come,heat:0})}
    rise(P.floor,[0,wave(4)*.3,0],4,.2);rise(P.left,[-6.35,0,0],5,.35);rise(P.right,[6.35,0,0],5.3,.35)
    rise(P.spires,[-6.35,11.1+wave(5),0],6.6,.75);rise(P.spires+1,[6.35,11.1+wave(6),0],6.9,.75)
    rise(P.arch,[0,SPRING,0],7.4,.6,undefined,-2);rise(P.crest,[0,SPRING+7.9+wave(7)*.6,.1],8.8,.9,about([0,0,1],t*.06),-2,.35*open)
    for(const s of [-1,1])rise(s<0?P.doors:P.doors+1,[s*WIDE,0,.1],8.2,.45,about([0,1,0],s*1.78*open),-1.5)
    for(let i=0;i<SEATS;i++)rise(P.seats+i,seat(i),9+i*.12,.62,undefined,-1,this.lit[i]*(.6+.12*sin(t*3+i))*(1-smooth(45,48,t)))
    // Folded, the feathers hang down. They spread one after the other, the highest first.
    for(let k=0;k<2;k++)for(let i=0;i<FEATHERS;i++){
      const s=k?1:-1,f=smooth(24.8+i*.28,29.6+i*.22,t)*(1-smooth(44.6+i*.12,48.6,t)),breath=.035*sin(t*.8-i*.35)*f,a=(2.72+.028*i)*(1-f)+(.34+.215*i)*f+breath
      rise(P.wings+k*FEATHERS+i,[s*(7.1+.06*i),8.7-.18*i,-1.5],9.2+i*.1,.55,about([0,0,1],-s*a),-.6)
    }
    rise(P.halo,[0,SPRING+.8,-2.2],9.8,.85,about([0,0,1],-t*.05),0,.2+.3*open)
    for(let i=0;i<STEPS;i++){const e=smooth(28+i*.42,29.4+i*.42,t)*(1-smooth(44.4+(STEPS-i)*.16,45.8+(STEPS-i)*.16,t));this.set(P.steps+i,[0,-1.75-i*1.02-(1-e)*1.6+.07*sin(t+i),4.7+i*1.95],{shown:e,heat:max(0,1-e)*.9})}
    this.set(P.heaven,[0,.02,-1.25],{shown:smooth(23,24.6,t)*(1-smooth(49,50,t))*(1-.96*this.power('space')),turn:after(about([0,1,0],0),about([1,0,0],0))})
  }
  protected paint(world:World){
    const {t,vfx,back,open}=this,k=1-smooth(.3,1,this.going),middle=this.point(0,7,-2.4)
    // One line of light in the sky, before anything else.
    const line=span(t,.8,3.6,7,11);if(line>.01){back.pipe(this.point(0,-4),this.point(0,20),.32,DAWN,line,PIPE.beam);back.card(this.point(0,8,0),13*line,DAWN,.5*line,CARD.glow);vfx.card(this.point(0,8,0),9,DAWN,.8*line,CARD.flare,{spin:PI/2})}
    for(let i=0;i<3;i++)back.card(this.point(0,-3.4+.5*i),(10-2*i)*smooth(1+i*.4,4+i*.4,t),GOLD,.5*span(t,1.2,3,14,18),CARD.circle,{flat:true,spin:t*(i%2?-.1:.08),seed:3+i,t:smooth(1,6,t)})
    // Mist around its foot.
    for(let i=0;i<9;i++){const a=TAU*i/9+t*.03;back.card(this.point(cos(a)*11,-2.6+sin(i*3)*.7,sin(a)*4),4.2,[1,.96,.93],.34*smooth(1.5,6,t)*k,CARD.mist,{seed:i,t:1})}
    back.card(middle,13,DAWN,.3*smooth(9,13,t)*k,CARD.glow)
    for(const key of this.keys){const pet=world.find(key.id);if(pet)this.emblem(pet,this.point(...seat(key.seat)),(t-key.from)/2.1,1,7)
      const hit=(t-key.from-2.1)/1.1;if(pet&&hit>0&&hit<1){const at=this.point(...seat(key.seat)),{tone:dye}=powerOf(pet);vfx.card(at,.6+2.4*hit,dye,1-hit,CARD.ring);vfx.card(at,1.6*(1-hit),WHITE,1-hit,CARD.star,{spin:t})}}
    for(let i=0;i<SEATS;i++)if(this.lit[i])vfx.card(this.point(...seat(i)),1.15,DAWN,.6*k*(1-smooth(45,48,t)),CARD.glow)
    this.sent(world,()=>this.point(0,7,.6));const space=this.power('space')*open
    if(space>.01){
      // Behind the doors lies a sky that is not ours: a violet deep, a broken ring of land, and three small moons.
      const look=unit(this.way(0,0,1)),pink:Vec3=[1,.62,.86],in_=(u:number,h:number,v=-1.3)=>this.point(u,h,v)
      back.card(in_(0,7.4,-1.9),8.6,[.2,.08,.36],space,CARD.night,{normal:look,seed:9,t:1});back.card(in_(0,7.4,-1.8),7.6,pink,.75*space,CARD.portal,{normal:look,spin:t*.35})
      for(let i=0;i<3;i++)back.ball(in_([-2.1,1.9,.7][i],[9.4,10.6,5][i]+.2*sin(t*.5+i)),[.72,.44,.34][i],[pink,[.7,.82,1],[1,.9,.7]][i] as Vec3,space,BALL.orb)
      for(let i=0;i<9;i++){const a=TAU*i/9+t*.09,p=in_(cos(a)*2.9,7+1.5*sin(a),-1.2);back.gem(add(p,[0,.35,0]),[0,-1,0],1.05+.3*sin(i*2),.3,[.62,.42,.66],.3,space)}
      // Space bends out of the door in round waves.
      for(let i=0;i<4;i++){const q=fract(t*.2+i/4);vfx.card(in_(0,7,.6+15*q),4.4+8*q,i%2?pink:[.72,.66,1],.7*space*bell(q),CARD.ring,{normal:look})}
      const lord=world.find(this.powers.get('space')!.id);if(lord)for(let i=0;i<4;i++){const q=fract(t*.25+i/4),p=mix(lord.center,in_(0,7,.6),q);p[1]+=4*sin(PI*q);vfx.card(p,.9,pink,.8*space*bell(q),CARD.ring,{normal:look});vfx.card(p,.5,WHITE,.7*space*bell(q),CARD.glow)}
    }
    if(open<.01)return
    // Light falls through the doors, over the stair and over the Valley.
    const beam=smooth(.12,.8,open),from=this.point(0,6,.4)
    back.card(from,11*beam,DAWN,.18*beam,CARD.glow);vfx.card(this.point(0,7,.5),13*bell((t-25.2)/3.4),WHITE,.9*bell((t-25.2)/3.4),CARD.flare)
    for(let i=0;i<7;i++){const u=(i-3)*1.05,l=.75+.25*sin(t*.9+i*2);vfx.pipe(this.point(u,1.2+roll(i)*7,.3),this.point(u*3.4,-15,20+3*sin(i)),2.2,i%2?DAWN:SKY,.11*beam*l,PIPE.shaft,i)}
    if(t>25&&t<28.5){const q=(t-25)/3.5;for(let i=0;i<2;i++)vfx.card(this.point(0,7,.6),4+30*max(0,q-i*.12),i?SKY:DAWN,.75*(1-q),CARD.wave)}
    // Birds of light come out, circle over the island, and are gone.
    for(let i=0;i<15;i++){
      const q=(t-29.4-i*.42)/11.5;if(q<=0||q>=1)continue
      const way=(v:number):Vec3=>{const a=-PI/2+(i%2?1:-1)*v*5.2,d=(5+13*sin(PI*min(1,v*1.15)))*(1+.08*(i%4)),p=this.point(cos(a)*d*1.15,5.5-13*smooth(0,.4,v)+15*smooth(.55,1,v)+sin(i)*1.2,12+sin(a)*d+(i%3)*1.4),start=this.point((i%5-2)*1.1,3+i%4*1.5,.6);return mix(start,p,smooth(0,.16,v))}
      const p=way(q),n=way(min(1,q+.012)),f=add(n,p,-1),l=Math.hypot(...f)||1,d=f.map(v=>v/l) as Vec3,side:Vec3=[d[2],0,-d[0]],flap=sin(t*4.6+i*1.3)*.62,s=.95+.2*(i%3),a=bell(q*.96+.02)
      vfx.pipe(add(p,d,-s*.9),add(p,d,s*.6),.13*s,WHITE,.95*a,PIPE.beam)
      for(const w of [-1,1]){const elbow=add(add(add(p,side,w*s*.85),[0,1,0],s*(.28+flap*.42)),d,s*.22),tip=add(add(add(p,side,w*s*1.9),[0,1,0],s*flap*.95),d,-s*.38);vfx.pipe(p,elbow,.12*s,DAWN,.9*a,PIPE.beam);vfx.pipe(tip,elbow,.1*s,DAWN,.85*a,PIPE.beam+TAPER);for(let j=1;j<4;j++)vfx.pipe(add(mix(elbow,tip,j/3),d,-s*.62),mix(elbow,tip,j/3),.07*s,WHITE,.6*a,PIPE.streak+TAPER)}
      for(let j=0;j<5;j++)vfx.card(way(max(0,q-.012*(j+1))),.34*(1-j/6),DAWN,.45*a,CARD.glow)
    }
    // A blessing for each of them: its emblem below its feet, and a column that is only light.
    const bless=span(t,31.5,34,42,45)
    if(bless>.01)for(const [i,c] of world.creatures.entries()){
      if(c.passage||c.veil>.3)continue
      const {tone:dye}=powerOf(c),[x,,z]=c.center,foot:Vec3=[x,world.place.surface(x,z)+.08,z],r=max(1,c.radius)*1.25,on=smooth(0,.4,bless-.02*(i%8));vfx.card(foot,r,mix(dye,DAWN,.4),.85*on,CARD.sigil,{flat:true,seed:sigil(c.id),t:on});vfx.card(foot,r*1.25,DAWN,.6*on,CARD.ring,{flat:true});vfx.pipe(foot,add(foot,[0,1,0],c.height+7),r*.8,DAWN,.28*on,PIPE.shaft,i)
    }
    // Feathers that come down slowly.
    const fall=span(t,28.5,32,43,48);if(fall>.01)for(let i=0;i<52;i++){const q=fract(t*.052*(.7+.6*roll(i))+roll(i+5)),a=roll(i+9)*TAU,d=26*sqrt(roll(i+15));vfx.card([cos(a)*d+1.6*sin(t*.8+i),27-24*q,sin(a)*d+1.6*cos(t*.7+i)],.42+.2*roll(i+3),i%3?WHITE:DAWN,.9*fall*bell(q),CARD.feather,{spin:sin(t*.9+i)*1.1+i})}
  }
}
