import {hex} from './geometry'
import type {Vec3} from './gl'
import {smooth} from './place'
import {gem,hoop,mason,rubble,rune,shades,slab,tone} from './ruin-stone'
import {GOLD,Ruin,TAU,WHITE,about,add,after,bell,clamp,gap,hang,links,mix,roll,span,turned,type Body} from './ruin'
import {powerOf} from './seal-powers'
import {BALL,CARD,PIPE} from './vfx'
import type {World} from './world'

const {sin,cos,PI,min,max,hypot,floor}=Math
export const CHAINS=9
const P={body:0,lid:1,locks:2,posts:11,stones:20,void:28}
const VIOLET:Vec3=[.62,.3,1],COLD:Vec3=[.72,.62,1],DARK:Vec3=[.3,.08,.5],HOLY:Vec3=[1,.86,.5]
const SIZE=1.7,SLACK=1.03
/** The outline of the coffin. */
const SHAPE=[[-1.75,6.1],[1.75,6.1],[3,3.1],[2.05,-6],[-2.05,-6],[-3,3.1]] as const
/** It leans back a little, so its lid looks at whoever stands below the sky. */
const LEAN=about([1,0,0],-.34)

/** A chain with weight. It holds two points together until it breaks; then both halves fall and swing. */
export class Chain{
  readonly points:Vec3[]
  private was:Vec3[]
  private readonly length:number
  /** Where it is broken, and how far it has been forged again, 0..1. */
  cut=-1
  mended=0
  constructor(a:Vec3,b:Vec3){const n=links(a,b,SIZE);this.points=hang(a,b,n,.5);this.was=this.points.map(p=>[...p]);this.length=gap(a,b)/n*SLACK}
  break(at:number){this.cut=max(1,min(this.points.length-3,floor(at*this.points.length)));this.mended=0}
  step(dt:number,a:Vec3,b:Vec3,shake=0,time=0){
    const {points:p,was,length}=this,n=p.length-1
    if(this.cut>=0&&this.mended>0){
      // Light draws the two ends together again.
      const goal=hang(a,b,n,.35),k=1-Math.exp(-dt*(1+9*this.mended));for(let i=0;i<=n;i++){p[i]=mix(p[i],goal[i],k);was[i]=[...p[i]]}
      if(this.mended>=1)this.cut=-1
      return
    }
    for(let i=1;i<n;i++){
      const [x,y,z]=p[i],[u,v,w]=was[i],drag=.985;was[i]=[x,y,z]
      p[i]=[x+(x-u)*drag+shake*sin(time*31+i*1.7)*dt*.4,y+(y-v)*drag-15*dt*dt+shake*cos(time*37+i*2.1)*dt*.4,z+(z-w)*drag]
    }
    p[0]=[...a];p[n]=[...b]
    for(let round=0;round<14;round++)for(let i=0;i<n;i++){
      if(i===this.cut)continue
      const q=p[i],r=p[i+1],d=add(r,q,-1),l=hypot(...d)||1e-6,off=(l-length)/l;if(off<0&&this.cut<0)continue
      const left=i===0?0:i===n-1?1:.5,right=i===n-1?0:i===0?1:.5;p[i]=add(q,d,off*left);p[i+1]=add(r,d,-off*right)
    }
  }
}

/** The Void Tomb: a coffin of stone, nine chains, and something that wants out. Chain after chain breaks. The last one holds. */
export class Tomb extends Ruin{
  readonly kind='tomb'
  protected story=[[0,'omen'],[4,'rise'],[14,'stir'],[36,'breach'],[43,'bind'],[50,'shut'],[54,'sink'],[61,'end']] as const
  protected closing='sink'
  light=COLD
  readonly chains:Chain[]=[]
  /** Which chains break, one after the other, and when. The ninth is never among them. */
  readonly breaks:{chain:number;at:number}[]=[]
  private posts:Vec3[]=[]
  private sway={at:[0,0,0] as Vec3,v:[0,0,0] as Vec3,roll:0,spin:0}
  private jolt=0
  /** The chain that somebody holds in the moment in which it breaks, and since when. */
  frozen?:{chain:number;at:number}
  /** How far the lid is open, 0..1. */
  gape=0
  private flashes:{at:Vec3;t:number}[]=[]
  constructor(world:World){
    super(world)
    const {random}=world
    this.settle(world,14,10,[[-24,18.5,6],[0,18.5,2],[14,18.5,2],[-24,19,54],[0,18,55],[24,19,54],[0,31,-14],[-20,30,-12]])
    for(let i=0;i<CHAINS;i++){const a=PI/2+TAU*(i+.5)/CHAINS;this.posts.push([cos(a)*14.2,sin(a)*(sin(a)<0?9.4:10.6)+.6,2.6*sin(i*2.3)])}
    this.tops=[this.point(0,14),this.point(-13,9),this.point(13,9)]
    // Between five and eight of the nine give way, faster and faster.
    const count=5+floor(random()*4),order=Array.from({length:CHAINS},(_,i)=>i);for(let i=CHAINS-1;i>0;i--){const j=floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
    for(let j=0;j<count;j++)this.breaks.push({chain:order[j],at:17+17.4*(j/(count-1))**.78})
  }
  get dread(){return this.t>2&&this.t<52}
  /** How many chains are broken now. */
  get broken(){return this.chains.filter(c=>c.cut>=0).length}
  body():Body{
    const b=mason(909),stone=shades('#4b4458','#3f394c','#565064','#352f41'),iron=hex('#6b6878'),edge=hex('#8f87a4'),glow=hex('#a56bff'),black=hex('#07040f'),old=hex('#9a8355'),grow=(k:number):[number,number][]=>SHAPE.map(([x,y])=>[x*k,y*(1+(k-1)*.55)]);let n=0;const random=()=>roll(++n+700)
    b.slot=P.body
    slab(b,grow(1),-2,.35,stone[1],{side:stone[0]});slab(b,grow(1.12),-2.15,-1.5,stone[2],{side:stone[3]});slab(b,grow(1.08),.05,.35,stone[2],{side:edge})
    slab(b,grow(.86),.34,.37,black,{glow:1})
    for(const s of [-1,1])for(let i=0;i<7;i++){const y=-4.6+i*1.35,x=s*(y>3.1?3-(y-3.1)*.42:2.05+(y+6)*.104);b.box([x,y,-.75],[.24,.9,1.1],i%2?stone[2]:stone[3]);gem(b,[x+s*.14,y,-.75],.12,.24,glow,.8,4)}
    b.tube([0,-6.1,-.9],[0,-8.4,-.9],1.1,.04,stone[0],6);for(const s of [-1,1])b.tube([s*1.3,-6,-.9],[s*1.1,-7.3,-.9],.5,.03,stone[3],6)
    b.tube([0,6.1,-.9],[0,8.2,-.9],.8,.04,stone[2],6);for(const s of [-1,1])b.tube([s*1.35,6,-.9],[s*2.1,7.6,-.9],.42,.03,stone[1],6)
    // The lid turns on its left edge, which is its 0.
    b.slot=P.lid
    b.shift=[2.6,0,0]
    slab(b,grow(1.02),0,.5,stone[2],{side:stone[0]});slab(b,grow(.9),.5,.78,stone[0],{inset:.05,side:edge});slab(b,grow(.72),.78,.98,stone[1],{inset:.06,side:stone[2]})
    // A seal of three rings with nine marks, and words down to the foot.
    for(let i=0;i<27;i++){const a=TAU*i/27;hoop(b,[0,2.1,1],a+.02,a+TAU/27-.02,1.5,1.62,.05,glow,.9,1);if(i%3)hoop(b,[0,2.1,1],a+.02,a+TAU/27-.02,1.12,1.18,.04,old,.5,1)}
    for(let i=0;i<9;i++){const a=PI/2+TAU*i/9;b.tube([cos(a)*.42,2.1+sin(a)*.42,1.02],[cos(a)*1.05,2.1+sin(a)*1.05,1.02],.045,.07,glow,4,.9)}
    b.tube([0,2.1,.95],[0,2.1,1.12],.36,.3,old,9,.3);gem(b,[0,2.1,1.16],.15,.26,WHITE,.95,4)
    for(let i=0;i<4;i++)rune(b,[0,-.4-i*1.25,1.01],.4,i+51,glow,.055);for(const s of [-1,1])for(let i=0;i<6;i++)rune(b,[s*1.28,-.2-i*.86,.8],.22,i+70+s,old,.04,.5)
    // Bands of iron.
    for(const [y,w] of [[4.2,2.35],[-1.9,2.35],[-4.7,2.1]])b.box([0,y,.68],[w*2,.42,.52],iron),b.box([0,y,.95],[w*2-.2,.12,.06],old,0,.25),[-1,-.5,0,.5,1].forEach(k=>b.ellipsoid([k*w*.9,y,.96],[.13,.13,.1],edge,0))
    b.shift=[0,0,0]
    // Nine locks where the chains hold on.
    for(let i=0;i<CHAINS;i++){b.slot=P.locks+i;b.tube([0,0,-.22],[0,0,.22],.72,.72,iron,9);b.tube([0,0,.22],[0,0,.32],.56,.5,old,9,.2);rune(b,[0,0,.36],.3,i+90,glow,.05,.95);for(let j=0;j<9;j++){const a=TAU*j/9;b.tube([cos(a)*.7,sin(a)*.7,0],[cos(a)*.98,sin(a)*.98,0],.12,.02,edge,4)}}
    // Nine broken pillars that hang in the air, with a ring of iron around each.
    for(let i=0;i<CHAINS;i++){
      b.slot=P.posts+i;const c=stone[i%4],h=2.7+.7*roll(i+5)
      b.tube([0,-3.4-roll(i)*1.2,0],[0,-1.4,0],.05,1.02,stone[(i+1)%4],6);b.tube([0,-1.4,0],[0,-.7,0],1.16,1.08,c,6);b.tube([0,-.7,0],[0,h*.55,0],.78,.7,stone[(i+2)%4],6);b.tube([0,h*.55,0],[0,h*.62,0],.86,.86,iron,6);b.tube([0,h*.62,0],[.2,h,0],.66,.08,c,5)
      b.tube([0,-.28,0],[0,.28,0],.9,.9,iron,8);for(let j=0;j<4;j++){const a=TAU*(j+.5)/4;b.tube([cos(a)*.86,0,sin(a)*.86],[cos(a)*1.2,0,sin(a)*1.2],.14,.03,edge,4)}
      rune(b,[0,-1.05,1.04],.24,i+30,glow,.04,.85)
    }
    for(let i=0;i<8;i++){b.slot=P.stones+i;const s=.45+.7*roll(i+11);b.ellipsoid([0,0,0],[s,s*.8,s*.9],stone[i%4],1,0,.35);if(i%2)rubble(b,[0,.1,0],s*.8,s*2,[...stone],random)}
    // What is left of an altar below it.
    b.slot=P.void;for(let i=0;i<18;i++){const a=TAU*i/18;hoop(b,[0,0,0],a+.03,a+TAU/18-.03,7.2,7.75,.2,stone[i%4],0,1);hoop(b,[0,0,0],a+.03,a+TAU/18-.03,7.4,7.52,.24,tone(glow,WHITE,.15),.8,1)}
    return b.attributes()
  }
  private get hold():Vec3{const [x,y,z]=this.sway.at;return [x,y+.22*sin(this.t*.5)-(1-smooth(4,10,this.t))**2*7-smooth(.25,1,this.going)**2*9,z]}
  private get tilt(){return after(about([0,0,1],this.sway.roll),LEAN)}
  /** Where a chain is fixed on the coffin. */
  private lock(i:number):Vec3{const a=PI/2+TAU*(i+.5)/CHAINS,c=cos(a),s=sin(a);let r=9;for(let j=0;j<SHAPE.length;j++){const [x,y]=SHAPE[j],[u,v]=SHAPE[(j+1)%SHAPE.length],ex=u-x,ey=v-y,d=c*ey-s*ex,k=(x*ey-y*ex)/d,m=(x*s-y*c)/d;if(k>0&&m>=0&&m<=1)r=min(r,k)}return [c*(r+.15),s*(r+.15),-.6]}
  private spot(local:Vec3):Vec3{const p=turned(this.tilt,local);return this.point(...add(this.hold,p))}
  private post(i:number):Vec3{const [x,y,z]=this.posts[i],e=smooth(4.6+i*.42,7.4+i*.42,this.t),g=smooth(.3,1,this.going);return this.point(x*(1.35-.35*e),y+.2*sin(this.t*.6+i*2)-(1-e)**2*5-g*g*7,z)}
  protected step(world:World,dt:number){
    const {t}=this,said=(n:number)=>['','One','Two','Three','Four','Five','Six','Seven','Eight'][n]
    if(this.once('omen'))this.line='It grows dark over the Valley';if(this.once('low',.4))this.sound('rumble',.8)
    if(this.once('rise',4)){this.line='The Void Tomb · nine chains hold it shut';this.sound('grind',.8,1)}
    if(!this.chains.length&&t>8.6){for(let i=0;i<CHAINS;i++)this.chains.push(new Chain(this.post(i),this.spot(this.lock(i))))}
    for(let i=0;i<CHAINS;i++)if(this.once('tie'+i,8.6+i*.42))this.sound('chain',.5,i,this.post(i))
    if(this.once('stir',14)){this.line='Something inside wants out';this.sound('strain',.75)}
    // The one who was banished helps to break them; the one who rules time does not let the last of them go.
    if(this.answer(world,'void',18,min(.2,dt),n=>n+' pulls at the chains from the other side'))for(const b of this.breaks)if(b.at>t)b.at=t+(b.at-t)*.58
    if(this.answer(world,'time',21,min(.2,dt),n=>n+' stops a chain in the moment in which it breaks')&&this.breaks.length>4&&this.breaks.at(-1)!.at>t){this.frozen={chain:this.breaks.pop()!.chain,at:t};this.sound('lock',.8,2)}
    if(this.answer(world,'forge',42.6,min(.2,dt),n=>n+' forges all nine chains at once'))this.sound('shine',.9)
    const last=this.breaks.length,forged=this.powers.has('forge')
    if(!this.leaving)this.breaks.forEach(({chain,at},i)=>{
      if(t<at||!this.once('snap'+i))return
      const c=this.chains[chain];c.break(.3+.4*roll(chain+i*3));const p=c.points[c.cut];this.flashes.push({at:[...p],t:0});this.jolt=1
      this.line=i===last-1?(CHAINS-last===1?'Eight chains are broken · only one still holds':said(last)+' chains are broken'):said(i+1)+(i?' chains are':' chain is')+' broken'
      this.sound('shatter',.85,i%4,p);this.sound('chain',.7,i,p);if(i%2)this.sound('strain',.5)
      const a=PI/2+TAU*(chain+.5)/CHAINS;this.sway.v=add(this.sway.v,[-cos(a),-sin(a),0],2.6);this.sway.spin+=(chain%2?1:-1)*.35
    })
    if(this.once('breach',36)&&!this.leaving){this.line='The lid moves · the void looks out';this.sound('awaken',.8);this.jolt=1.4}
    if(this.once('bind',43)){this.line='The legends forge the chains anew';this.sound('charge',.6)}
    if(this.leaving||t>=43)this.breaks.forEach(({chain},i)=>{const c=this.chains[chain];if(!c||c.cut<0)return;const from=forged?45.4:44.4+i*4.4/last;c.mended=this.leaving?min(1,c.mended+dt*.7):clamp((t-from)/1.5);if(c.mended>=1){c.cut=-1;this.sound('lock',.7,i%5,this.post(chain))}})
    if(this.once('shut',50)){this.line='The ninth chain held · the tomb is shut';this.sound('seal',1);this.jolt=.5;this.flashes.push({at:this.spot([0,2.1,1.6]),t:0})}
    if(this.once('sink',54)){this.line='The tomb goes back into the void';this.sound('sink',.8)}
    // The coffin hangs in the pull of the chains that are left.
    const pull:Vec3=[0,0,0];this.chains.forEach((c,i)=>{if(c.cut>=0&&c.mended<.5){const a=PI/2+TAU*(i+.5)/CHAINS;pull[0]-=cos(a)*.62;pull[1]-=sin(a)*.5}})
    const s=this.sway,stir=span(t,13,20,49,50.4),beat=max(0,sin(t*2.3)*sin(t*.71+1))**3*stir;this.jolt=max(0,this.jolt-dt*1.5)
    for(let left=min(.12,dt);left>1e-6;left-=.02){
      const h=min(.02,left);for(let k=0;k<3;k++){s.v[k]+=((pull[k]-s.at[k])*16-s.v[k]*2.2)*h;s.at[k]+=s.v[k]*h}
      s.spin+=(-s.roll*14-s.spin*1.7+pull[0]*-.5)*h;s.roll+=s.spin*h
      const shake=(beat*5+this.jolt*9);s.v[0]+=sin(t*43)*shake*h*2;s.v[1]+=cos(t*51)*shake*h*2;s.spin+=sin(t*37)*shake*h*.35
      if(t<54)this.chains.forEach((c,i)=>c.step(h,this.post(i),this.spot(this.lock(i)),shake,t))
    }
    if(t>=54)this.chains.forEach((c,i)=>{const p=hang(this.post(i),this.spot(this.lock(i)),c.points.length-1,.35);p.forEach((v,j)=>c.points[j]=v)})
    // Knocks open the lid by a finger; the breach opens it wide.
    const wide=this.leaving?0:smooth(36,38.6,t)*(1-smooth(48.6,50,t)),ajar=this.leaving?0:this.broken/CHAINS*.12+beat*.05+this.jolt*.04
    this.gape+=(max(wide,ajar)-this.gape)*min(1,dt*(wide<this.gape?9:4))
    for(const f of this.flashes)f.t+=dt;this.flashes=this.flashes.filter(f=>f.t<1.6)
    const k=span(t,.5,8,53,60);this.mood={low:[.2,.15,.3],high:[.04,.03,.1],cloud:[.26,.2,.36],air:[.29,.26,.42],sun:[.2,.15,.3],share:k*(.78+.12*wide),stars:.5,dim:.95};this.lone=span(t,1,6,55,60)
    this.arrange()
  }
  private arrange(){
    const {t,hold,tilt}=this,g=this.going,e=smooth(4,7.4,t),out=smooth(.35,.95,g),shut=bell((t-50)/2.4),heat=max(1-smooth(5.4,8.6,t),out*.9)
    this.set(P.body,hold,{turn:tilt,shown:e*(1-out),heat});this.set(P.lid,add(hold,turned(tilt,[-2.6,0,.36])),{turn:after(tilt,about([0,1,0],-this.gape*1.32)),shown:e*(1-out),heat:max(heat,.5*shut)})
    for(let i=0;i<CHAINS;i++){
      const c=this.chains[i],on=smooth(8.2+i*.42,9+i*.42,t),bound=c&&c.cut<0,strain=bound?.3+.5*this.jolt+.3*this.broken/CHAINS:.05
      this.set(P.locks+i,add(hold,turned(tilt,add(this.lock(i),[0,0,.35]))),{turn:tilt,shown:on*(1-out),heat:max(1-smooth(9+i*.42,10.6+i*.42,t),out,strain*.7,shut*.8)})
      const come=smooth(4.6+i*.42,6.6+i*.42,t),a=this.posts[i];this.stone(P.posts+i,this.post(i),after(about([0,1,0],this.yaw+i),about([0,0,1],.12*sin(i*4+t*.3)-a[0]*.012)),1,come*(1-out),max(1-smooth(6+i*.42,8+i*.42,t),out))
      if(!c)continue
      // A chain runs out from its pillar, link by link.
      const n=c.points.length-1,taut=c.cut<0?this.frozen?.chain===i?.55*this.power('time'):.16+.3*this.jolt+.22*this.broken/CHAINS:.04,run=smooth(8.6+i*.42,10+i*.42,t),glow=(j:number)=>max(taut,shut*.8,c.mended>0&&c.cut>=0?.9:0,out,(1-smooth(0,.1,run-j/n))*.9,c.cut>=0&&(j===c.cut||j===c.cut-1)?.5*bell(this.jolt):0)
      const part=(from:number,to:number)=>{const pts=c.points.slice(from,to+1);if(pts.length>1)this.chain(pts,SIZE,1-out,j=>glow(from+j))},end=max(1,Math.ceil(n*run))
      if(run<=0)continue
      if(c.cut>=0&&c.mended<.75){part(0,c.cut);part(c.cut+1,n)}else part(0,end)
    }
    for(let i=0;i<8;i++){const a=TAU*i/8+t*.045,r=9.5+3*roll(i+40),come=smooth(5+i*.3,7+i*.3,t);this.set(P.stones+i,[cos(a)*r,sin(a*2+i)*4+1.4*sin(t*.3+i),sin(a)*r*.5-3],{turn:about([.5,.7,.5],t*.13+i),shown:come*(1-out),heat:max((1-come),out)})}
    this.set(P.void,[0,hold[1]*.4,-3.4],{turn:about([0,0,1],-t*.06),shown:smooth(6,8,t)*(1-out),heat:max(1-smooth(7,9,t),out,.3*this.gape)})
  }
  protected paint(world:World){
    const {t,vfx,back,gape}=this,g=1-smooth(.3,.9,this.going),on=smooth(5,9,t)*g,face=(x:number,y:number,z=1.1)=>this.spot([x,y,z]),front=turned(about([0,1,0],this.yaw),turned(this.tilt,[0,0,1])),middle=face(0,0,-1.4)
    // Dark comes together first, and in the end it takes the tomb back.
    const gather=span(t,.6,4,7,11);for(let i=0;i<22;i++){const q=(t*.34+roll(i))%1,a=i*2.4+q*1.6,r=16*(1-q);if(gather>.02)back.pipe(this.point(cos(a)*r,sin(a)*r*.7,0),this.point(cos(a+.16)*r*.82,sin(a+.16)*r*.57,0),.5*(1-q*.5),i%3?DARK:VIOLET,.7*gather*bell(q),i%3?PIPE.dark:PIPE.streak)}
    const hole=max(gather*.8,bell((this.going-.05)*1.05));if(hole>.02){back.card(this.point(0,-1-9*smooth(.2,1,this.going),-3.6),13*hole,VIOLET,.95*hole,CARD.portal,{spin:t*.4});back.card(this.point(0,-1-9*smooth(.2,1,this.going),-3.7),19*hole,DARK,.8*hole,CARD.glow)}
    back.card(middle,14,DARK,.75*on,CARD.glow);back.card(this.point(0,this.hold[1]*.4,-3.3),7.1,VIOLET,.55*on,CARD.night,{seed:6,t:.9})
    for(let i=0;i<8;i++){const a=TAU*i/8+t*.05;back.card(this.point(cos(a)*7.5,-7.4+sin(i*3+t*.3)*.8,sin(a)*4),4.6,[.24,.13,.38],.5*on,CARD.mist,{seed:i,t:1})}
    this.motes(24,this.point(0,-8,0),11,17,i=>i%3?VIOLET:COLD,.75*on,.1,.17)
    // What leaks out of the gap.
    if(gape>.01&&on>.1){
      const k=clamp(gape*3),wide=clamp((gape-.15)/.6)
      for(let i=0;i<7;i++){const y=-4.6+i*1.5,x=2.1+.7*sin(i*2);vfx.pipe(face(x,y,.7),add(face(x,y,.7),this.way(1.6+2.6*k+sin(t*3+i)*.5,.4+.6*sin(i*5),1.4)),.42*k,i%2?VIOLET:COLD,.5*k*on,PIPE.shaft,i)}
      if(wide>.02){
        // The coffin has no floor any more. Things turn over in the dark, and cold light runs along its edge.
        for(let i=0;i<7;i++){const x=(i-3)*.62,a=t*(.7+.13*i)+i*1.9;vfx.tendril(face(x+.5*sin(a),-5+.5*cos(a),.5),face(x*.8+.7*sin(a*.8+2),4.6+.6*sin(a),.5),.8,i%2?DARK:VIOLET,.8*wide,PIPE.dark,i*2.3,.16)}
        const rim=SHAPE.map(([x,y])=>face(x*.93,y*.95,.5));rim.forEach((p,i)=>vfx.pipe(p,rim[(i+1)%rim.length],.24,VIOLET,.9*wide,PIPE.beam))
        back.card(face(0,1,-2),9*wide,VIOLET,.4*wide,CARD.glow)
        // Far back it looks at the world: two narrow eyes that never blink.
        for(const s of [-1,1]){const at=face(.1+s*.85,2.3+.1*sin(t*.7),.85),side=this.way(.62,s*.3);vfx.pipe(add(at,side,-1),add(at,side),.3*wide,COLD,wide,PIPE.beam);vfx.card(at,1.5*wide,VIOLET,.55*wide,CARD.glow)}
        for(let i=0;i<9;i++){
          const from=face(.9*sin(i*2.1),-3.6+i*.95,.6),long=(4+3.4*roll(i+3))*wide*(1-.75*smooth(47.6,49.8,t)),a=-.9+i*.24+.24*sin(t*.9+i*2),to=add(from,this.way(cos(a)*long*(i%3?1:.5),sin(a*1.3)*long*.8-1.2,long*.75))
          vfx.tendril(from,to,.62,VIOLET,.96*wide,PIPE.dark,i*1.7,.22)
          for(let j=0;j<3;j++)vfx.gem(to,this.way(cos(a+(j-1)*.55),sin(a+(j-1)*.55)-.25,.6),(1.05-.2*(j%2))*wide,.12,DARK,.4,wide)
        }
      }
    }
    // Where iron gives way.
    for(const f of this.flashes){const q=f.t/1.6;vfx.card(f.at,1+6*q,COLD,(1-q)**2,CARD.wave);vfx.card(f.at,3.6*(1-q),WHITE,(1-q)**2,CARD.star,{spin:q*2});for(let j=0;j<12;j++){const a=j*2.4,s=5*q*(.6+.6*roll(j));vfx.gem(add(f.at,[cos(a)*s,sin(a*1.7)*s*.7-6*q*q,sin(a)*s]),[sin(j+t*6),cos(j),1],.42*(1-q),.1,[.75,.72,.85],.35,1-q)}}
    const {frozen}=this
    this.sent(world,f=>f==='time'&&frozen?this.chains[frozen.chain]?.points[7]??this.at:f==='forge'?this.point(0,1,2):middle)
    const pull=this.power('void')*g,puller=pull>.01?world.find(this.powers.get('void')!.id):undefined
    if(puller&&t<45){const k=pull*(1-smooth(42,45,t));for(let i=0;i<5;i++){const a=t*.4+i*1.3;vfx.tendril(puller.center,face(1.8*sin(a),3.4*cos(a*1.3),.6),.75,i%2?DARK:[.86,.24,.3],.9*k,PIPE.dark,i*2.7,.34)}vfx.card(middle,9,[.7,.16,.3],.4*k,CARD.glow)}
    const hold=this.power('time')*g,kept=frozen&&this.chains[frozen.chain]
    if(kept&&hold>.01){
      // Sparks hang still in the air around the link that will not break.
      const p=kept.points[floor(kept.points.length/2)],blue:Vec3=[.5,.82,1];vfx.card(p,3.6,blue,.95*hold,CARD.clock,{normal:front,spin:0,t:(t*.02)%1});vfx.card(p,4.7,blue,.6*hold,CARD.ring,{normal:front});vfx.ball(p,2.1,blue,.4*hold,BALL.dome)
      for(let i=0;i<16;i++){const a=i*2.4,r=1.3+2.6*roll(i+8);vfx.gem(add(p,this.way(cos(a)*r,sin(a)*r,.8*sin(i))),[sin(i*3),cos(i*2),.4],.36,.09,[.8,.92,1],.8,hold)}
      for(let k=2;k<kept.points.length;k+=2)vfx.pipe(kept.points[k-2],kept.points[k],.2,blue,.6*hold,PIPE.beam)
    }
    const forge=this.power('forge')*(1-smooth(51.5,54,t))
    if(forge>.01){
      const back_=this.point(0,.6,-2.6);back.card(back_,15,GOLD,.55*forge,CARD.glow);vfx.card(back_,12.6*smooth(0,1,forge),GOLD,.95*forge,CARD.circle,{normal:front,seed:4,spin:t*.12,t:forge});vfx.card(back_,9.4,[1,.95,.8],.7*forge,CARD.ward,{normal:front,seed:4,spin:-t*.09,t:forge})
      const strike=clamp((t-45.4)/1.5);for(const c of this.chains){for(let k=2;k<c.points.length;k+=2)vfx.pipe(c.points[k-2],c.points[k],.36*bell(strike),[1,.9,.6],bell(strike),PIPE.beam);const m=c.points[floor(c.points.length/2)];if(strike>0&&strike<1){vfx.card(m,1+4*strike,GOLD,1-strike,CARD.wave);vfx.card(m,3*(1-strike),WHITE,1-strike,CARD.star,{spin:strike*2})}}
    }
    // The pets send their light into the broken chains.
    const last=this.breaks.length
    if(t>42.6&&t<51&&!this.leaving)world.creatures.forEach((pet,i)=>{
      if(pet.passage)return
      const j=i%last,{chain}=this.breaks[j],c=this.chains[chain],from=43+j*4.4/last+floor(i/last)*.12,goal=c?.points[floor(c.points.length/2)]??this.at;this.emblem(pet,goal,(t-from)/1.5,1.1,4)
      const q=(t-from-1.5)/1.7,{tone:dye}=powerOf(pet);if(q>0&&q<1&&c){for(let k=2;k<c.points.length;k+=2)vfx.pipe(c.points[k-2],c.points[k],.34*bell(q),mix(dye,HOLY,.5),.85*bell(q),PIPE.beam);vfx.card(goal,1+4*q,dye,1-q,CARD.ring)}
    })
    const shut=(t-50)/2.6;if(shut>0&&shut<1){const at=face(0,2.1,1.6);vfx.card(at,2+22*shut,HOLY,(1-shut)*.95,CARD.wave,{normal:front});vfx.card(at,3.4,HOLY,bell(shut),CARD.ward,{normal:front,seed:4,t:smooth(0,.35,shut)});vfx.ball(middle,9*(.8+.3*shut),HOLY,.5*(1-shut),BALL.dome)}
    // The nine words around the seal glow as long as their chains hold.
    for(let i=0;i<CHAINS;i++){const c=this.chains[i];if(c&&c.cut<0)vfx.card(this.spot(add(this.lock(i),[0,0,.8])),.95,mix(VIOLET,HOLY,smooth(49,50.5,t)),.5*on,CARD.glow)}
  }
}
