import {hex} from './geometry'
import type {Vec3} from './gl'
import {smooth} from './place'
import {weightOf} from './lore'
import {RIVALS} from './clash'
import {gem,hoop,mason,rubble,rune,shades,slab,terrace,tone,wedge} from './ruin-stone'
import {GOLD,Ruin,TAU,WHITE,about,add,bell,clamp,fract,hang,links,mix,roll,span,type Body} from './ruin'
import {forceOf} from './influence'
import {powerOf} from './seal-powers'
import {sigil} from './sigils'
import {CARD,PIPE,TAPER} from './vfx'
import type {Creature,World} from './world'

const {sin,cos,PI,min,max,abs,tanh,sign}=Math
/** Where the beam rests, half its length, how far the pans hang below it, and the sway of the beam. */
const PIVOT=13.4,ARM=9.2,DROP=6.6,PAN=3.3,JUDGES=8
/** One weighing: the second side follows the first, then the verdict, then both go home. */
export const ROUND=13,SECOND=1.7,VERDICT=8.4,HOME=9.8
const P={rock:0,dais:1,sword:2,beam:3,eye:4,needle:5,pans:6,judges:8,dial:16,crown:17,jewels:18}

/** The Court of Judgement: a sword that stands in stone carries a pair of scales, and eight hooded judges watch what they say. */
export class Court extends Ruin{
  readonly kind='court'
  protected story:readonly (readonly [number,string])[]
  protected closing='sink'
  light:Vec3=[1,.78,.42]
  /** How far the beam leans to the right, and how fast it moves. */
  lean=0
  private turning=0
  /** Everybody who is weighed, two by two. */
  readonly pairs:[string,string][]=[]
  readonly verdicts:{heavier?:string;weights:[number,number]}[]=[]
  private best?:{id:string;weight:number}
  private size=1
  constructor(world:World){
    super(world)
    const {random}=world,fits=(c:Creature)=>max(c.width,c.length)<11,pool=world.creatures.filter(c=>!c.passage).sort((a,b)=>Number(fits(b))-Number(fits(a))||random()-.5)
    while(this.pairs.length<3&&pool.length>1){
      const a=pool.shift()!,rival=pool.findIndex(c=>RIVALS.some(r=>r.includes(a.id)&&r.includes(c.id))),b=pool.splice(max(0,rival),1)[0];this.pairs.push([a.id,b.id])
    }
    // Where there are only a few, everybody meets everybody.
    const all=world.creatures.filter(c=>!c.passage).map(c=>c.id),met=(x:string,y:string)=>this.pairs.some(p=>p.includes(x)&&p.includes(y)),often=(id:string)=>this.pairs.filter(p=>p.includes(id)).length
    while(this.pairs.length<3){
      const left=all.flatMap((x,i)=>all.slice(i+1).filter(y=>!met(x,y)).map((y):[string,string]=>[x,y])).sort((p,q)=>often(p[0])+often(p[1])-often(q[0])-often(q[1]));if(!left.length)break
      this.pairs.push(left[0])
    }
    const largest=max(3,...this.pairs.flat().map(id=>world.find(id)!).filter(fits).map(c=>max(c.width,c.length)))
    this.size=max(1,min(1.45,largest/6.6))
    const rounds=11+this.pairs.length*ROUND
    this.story=[[0,'omen'],[3,'rise'],[11,'weigh'],[rounds,'crown'],[rounds+6,'sink'],[rounds+11.5,'end']]
    // Over open water, in the sky behind the island, or in front of its edge.
    this.settle(world,13*this.size,8*this.size,[[-22,11,57],[0,10,58],[22,11,57],[-16,21,-8],[10,21,-10]],[[7.5,8.2,9],[15,8.2,-20],[-20.5,10,8],[-11,8.2,7]]);this.tops=[this.point(0,20*this.size),this.point(-ARM*this.size,16*this.size),this.point(ARM*this.size,16*this.size)]
  }
  /** Which pair is on the scales, and for how long. */
  get round(){const s=this.t-11,i=Math.floor(s/ROUND);return s>=0&&i<this.pairs.length?{i,s:s-i*ROUND}:undefined}
  body():Body{
    const b=mason(331),random=mason(9)&&((i=>()=>roll(++i+900))(0)),basalt=shades('#4d5263','#434858','#5a5f70','#3a3f4e'),ivory=hex('#e8dfc9'),gold=hex('#dda63f'),bronze=hex('#8d6a37'),steel=shades('#aebfd4','#8fa3bd'),night=hex('#20243a'),moss=hex('#5f7a58'),pale=hex('#cfe3ff')
    b.slot=P.rock;rubble(b,[0,-1.9,0],8.6,8,basalt,random,moss)
    b.slot=P.dais
    terrace(b,[0,0,0],5.2,9.2,-2.1,-1.35,basalt,18,.1,bronze);terrace(b,[0,0,0],3.4,7.7,-1.35,-.65,[basalt[2],basalt[0]],16,.2,gold);terrace(b,[0,0,0],0,6.1,-.65,0,basalt,12,0,gold)
    for(let i=0;i<24;i++){const a=TAU*i/24;wedge(b,[0,0,0],a+.03,a+TAU/24-.03,4.5,4.7,.01,.05,i%6?ivory:gold,.6,1);if(i%2)wedge(b,[0,0,0],a+.1,a+.16,2.2,4.1,.01,.05,gold,.55,1)}
    // The sword stands with its point in the stone.
    b.slot=P.sword
    const blade=(y:number)=>.62+.42*clamp((y-.3)/9),rows=[-.4,1,3,5,7,9,10.6]
    for(let i=1;i<rows.length;i++){const y=rows[i-1],e=rows[i],w=blade(y),v=blade(e);for(const s of [-1,1])for(const z of [-1,1]){b.quad([0,y,z*.3],[0,e,z*.3],[s*v*.55,e,z*.24],[s*w*.55,y,z*.24],steel[1],[0,y,0]);b.quad([s*w*.55,y,z*.24],[s*v*.55,e,z*.24],[s*v,e,0],[s*w,y,0],steel[0],[0,y,0],.08)}}
    for(let i=0;i<6;i++)for(const z of [-1,1])rune(b,[0,2+i*1.42,z*.31],.3,i+3,hex('#ffd98a'),.045)
    b.box([0,10.9,0],[3.4,.7,1.05],bronze);b.box([0,11.3,0],[3.7,.14,1.15],gold,0,.4);b.box([0,10.52,0],[3.7,.14,1.15],gold,0,.4)
    // The guard is a pair of wings that carry the beam.
    for(const s of [-1,1])for(let i=0;i<5;i++)b.tube([s*(1.2+i*.12),11-i*.12,0],[s*(2.9+.5*(4-i)*.8),11.9+(4-i)*.5-i*.35,0],.24-.02*i,.03,i%2?gold:bronze,6,i%2?.35:0)
    b.tube([0,11.4,-.1],[0,17.4,-.1],.3,.26,night,8);for(let i=0;i<9;i++)b.tube([0,11.9+i*.6,-.1],[0,12.05+i*.6,-.1],.34,.34,i%2?gold:bronze,8,.25)
    b.tube([0,17.4,-.1],[0,17.8,-.1],.62,.5,gold,8,.35);gem(b,[0,18.7,-.1],.62,.95,pale,.75,6)
    // The beam, two curved bars with a lattice of gold, and a hook at each end. It turns around 0.
    b.slot=P.beam
    const top=(x:number)=>.5+.7*(1-(x/ARM)**2),low=(x:number)=>-.15+.28*(1-(x/ARM)**2)-.1,n=18
    for(let i=0;i<n;i++){
      const x=-ARM+2*ARM*i/n,e=-ARM+2*ARM*(i+1)/n
      b.tube([x,top(x),0],[e,top(e),0],.2,.2,bronze,6);b.tube([x,low(x),0],[e,low(e),0],.17,.17,bronze,6);b.tube([x,top(x)+.19,0],[e,top(e)+.19,0],.06,.06,gold,4,.55)
      b.tube([x,i%2?top(x):low(x),0],[e,i%2?low(e):top(e),0],.08,.08,gold,5,.4)
    }
    for(const s of [-1,1]){b.ellipsoid([s*ARM,.25,0],[.55,.55,.55],gold,1,.25);b.tube([s*ARM,0,0],[s*ARM,-.7,0],.13,.13,gold,6,.3);for(let i=0;i<8;i++){const a=TAU*i/8;b.tube([s*ARM,.25,0],[s*ARM+cos(a)*1.05,.25+sin(a)*1.05,0],.12,.01,gold,4,.5)}}
    // The eye of the court in the middle, and the needle that points down to the dial.
    b.slot=P.eye
    b.tube([0,0,-.5],[0,0,.5],1.25,1.25,bronze,16);b.tube([0,0,.5],[0,0,.62],1.08,1,gold,16,.4);b.tube([0,0,.62],[0,0,.7],.72,.68,night,14);gem(b,[0,0,.74],.24,.56,pale,.95,4)
    for(let i=0;i<12;i++){const a=TAU*i/12,l=i%3?.5:.95;for(const s of [-1,1])b.triangle([cos(a+s*.13)*1.24,sin(a+s*.13)*1.24,.2],[cos(a)*1.24,sin(a)*1.24,.4],[cos(a)*(1.3+l),sin(a)*(1.3+l),.2],gold,[0,0,-3],.45)}
    b.slot=P.needle;b.tube([0,-1.2,.35],[0,-4.4,.35],.16,.05,ivory,5,.7);b.triangle([-.34,-4.15,.35],[.34,-4.15,.35],[0,-5,.35],hex('#fff0bd'),[0,-4,-2],.95);b.triangle([-.34,-4.15,.35],[.34,-4.15,.35],[0,-3.7,.35],hex('#fff0bd'),[0,-4,-2],.95)
    // Two pans: a bowl with a wide golden rim, a floor of stone and a clear stone below.
    for(let k=0;k<2;k++){
      b.slot=P.pans+k
      for(let i=0;i<16;i++){const a=TAU*i/16+.01,e=TAU*(i+1)/16-.01;wedge(b,[0,0,0],a,e,0,PAN-.35,-.22,0,i%2?basalt[2]:basalt[0],0,1);wedge(b,[0,0,0],a,e,PAN-.35,PAN,-.12,.3,i%4?bronze:gold,i%4?0:.35,1);wedge(b,[0,0,0],a,e,PAN-.06,PAN+.12,.26,.38,gold,.5,1);b.quad([cos(a)*PAN,-.12,sin(a)*PAN],[cos(e)*PAN,-.12,sin(e)*PAN],[cos(e)*1,-1.1,sin(e)*1],[cos(a)*1,-1.1,sin(a)*1],i%2?bronze:basalt[1],[0,2,0]);if(i%2)wedge(b,[0,0,0],a+.1,e-.1,1.5,1.7,.01,.04,gold,.65,1)}
      gem(b,[0,-1.5,0],.42,.7,pale,.7,6)
    }
    // The judges: robes of stone, and nothing in the hood but dark.
    for(let i=0;i<JUDGES;i++){
      b.slot=P.judges+i;const c=basalt[i%4],d=tone(c,[0,0,0],.25)
      b.tube([0,-1.5,0],[0,-.35,0],.1,1.15,basalt[1],7);b.tube([0,-.35,0],[0,0,0],1.15,1.05,c,8)
      for(let j=0;j<9;j++){const a=TAU*j/9;b.tube([cos(a)*.72,0,sin(a)*.72],[cos(a)*.36,3.1,sin(a)*.36],.3,.2,j%2?c:d,5)}
      b.tube([0,0,0],[0,3.2,0],.82,.5,d,8);b.ellipsoid([0,3.2,0],[.82,.44,.55],c,1);b.ellipsoid([0,4,-.08],[.52,.72,.54],c,1);b.tube([0,4.4,-.25],[0,5.1,-.5],.32,.02,c,6)
      b.ellipsoid([0,3.95,.22],[.34,.5,.3],hex('#0b0d18'),1)
      // Hands on the hilt of a sword that stands before each of them.
      b.tube([0,.05,.98],[0,2.5,.86],.05,.09,steel[0],4,.15);b.box([0,2.5,.86],[.62,.1,.12],gold,0,.4);b.tube([0,2.5,.86],[0,2.95,.86],.06,.06,night,5);for(const s of [-1,1])b.tube([s*.55,2.9,.25],[s*.08,2.62,.84],.2,.12,c,6)
      rune(b,[0,1.5,.74],.26,i+20,hex('#9fd0ff'),.045)
    }
    b.slot=P.dial
    for(let i=0;i<18;i++){const a=PI*(1.18+.64*i/18),e=PI*(1.18+.64*(i+1)/18);hoop(b,[0,0,0],a,e,5.15,5.6,.12,basalt[2],0,1);hoop(b,[0,0,0],a,e,5.08,5.17,.16,gold,.5,1);const r=i%3?.22:.42;b.tube([cos(a)*5.18,sin(a)*5.18,.15],[cos(a)*(5.18+r),sin(a)*(5.18+r),.15],.035,.035,i%3?ivory:gold,4,.75)}
    b.slot=P.crown
    for(let i=0;i<36;i++){const a=TAU*i/36;hoop(b,[0,0,0],a+.02,a+TAU/36-.02,6.6,6.84,.1,i%3?bronze:gold,i%3?.1:.55,1);if(i%3===0)slab(b,[[cos(a-.04)*7,sin(a-.04)*7],[cos(a)*(i%9?7.9:9),sin(a)*(i%9?7.9:9)],[cos(a+.04)*7,sin(a+.04)*7]],-.05,.05,gold,{glow:.5})}
    // Six stones above the scales. One lights up for each verdict.
    for(let i=0;i<3;i++){b.slot=P.jewels+i;b.tube([0,0,-.12],[0,0,.1],.6,.55,bronze,8);gem(b,[0,0,.2],.32,.55,hex('#ffe2a0'),.35,6)}
    return b.attributes()
  }
  private free_(id:string,world:World){const pet=world.find(id);return this.free(world,pet)&&max(pet.width,pet.length)<11*this.size?pet:undefined}
  /** The end of one arm. */
  private hook(side:number):Vec3{const {size:k}=this,y=PIVOT+.25-.7*cos(this.lean);return [side*ARM*cos(this.lean)*k,(y-side*ARM*sin(this.lean))*k,.1]}
  private pan(side:number):Vec3{const [x,y,z]=this.hook(side);return [x-this.turning*side*.25,y-DROP*this.size,z]}
  /** How much of its weight each side has on the pan now. */
  private load=[0,0]
  protected step(world:World,dt:number){
    const {t,round}=this
    if(this.once('omen'))this.line='Circles are written into the air';if(this.once('hum',.3))this.sound('halo',.5)
    if(this.once('rise',3)){this.line='The Court of Judgement · its scales are older than the gods';this.sound('grind',.8)}
    for(let i=0;i<JUDGES;i++)if(this.once('judge'+i,6.4+i*.3))this.sound('rock',.4,i,this.judge(i))
    if(round&&!this.leaving){
      const {i,s}=round,pets=this.pairs[i].map(id=>world.find(id)),names=pets.map(p=>p?.name??'Nobody')
      if(this.once('call'+i)){this.line=names[0]+' and '+names[1]+' stand before the scales'
        this.verdicts[i]={weights:pets.map(p=>p?weightOf(p):0) as [number,number]}}
      pets.forEach((pet,k)=>{
        if(s>(k?SECOND:.1)&&s<HOME-2.6&&pet&&!this.guests.has(pet.id)&&!this.told_('up'+i+k)){const able=this.free_(pet.id,world);if(able&&this.once('up'+i+k))this.take(world,able,this.point(...this.pan(k?1:-1)))}
        // Whoever is too large or busy sends its emblem instead.
        const landed=s>(k?SECOND:.1)+2.3&&s<HOME
        if(landed&&this.once('down'+i+k)){this.sound('ward',.6,k,this.point(...this.pan(k?1:-1)));this.turning+=(k?1:-1)*.35}
        this.load[k]+=((landed?this.verdicts[i].weights[k]:0)-this.load[k])*min(1,dt*7)
      })
      if(s>=VERDICT&&this.once('says'+i)){
        const v=this.verdicts[i],[a,c]=v.weights,heavy:number=a===c?-1:a>c?0:1
        if(heavy>=0)v.heavier=this.pairs[i][heavy]
        this.line=heavy<0?names[0]+' '+a+' · '+names[1]+' '+c+' · the scales are level':names[heavy]+' '+max(a,c)+' · '+names[1-heavy]+' '+min(a,c)+' · '+names[heavy]+' weighs more'
        pets.forEach((p,k)=>{if(p&&(!this.best||v.weights[k]>this.best.weight))this.best={id:p.id,weight:v.weights[k]}})
        this.sound('seal',.6);this.sounds.push({kind:'crystal',at:this.at,loud:.7})
      }
      if(s>=HOME)for(const id of this.pairs[i]){const g=this.guests.get(id);if(g)g.want=0}
    }else{this.load=this.load.map(v=>v*max(0,1-dt*6)) as [number,number];for(const g of this.guests.values())g.want=0}
    if(this.once('crown',this.from('crown'))&&!this.leaving&&this.best){const pet=world.find(this.best.id);if(pet){this.line='The court has spoken · '+pet.name+' carries the most weight';this.sound('repel',.45);this.sound('shine',.8)}}
    if(this.once('sink',this.from('sink'))){this.line='The judges turn back to stone and sleep';this.sound('sink',.7)}
    // The beam falls towards the heavier side, swings past it and comes to rest.
    const [a,c]=this.load,d=c-a,both=a>60&&c>60,goal=abs(d)<1?0:sign(d)*(both?.07+.2*tanh(abs(d)/70):.3*min(1,abs(d)/400))
    for(let left=min(.1,dt);left>1e-6;left-=.02){const h=min(.02,left);this.turning+=(-3.4*(this.lean-goal)-.62*this.turning)*h;this.lean=max(-.36,min(.36,this.lean+this.turning*h))}
    for(const [k,id] of (round?this.pairs[round.i]:[]).entries()){const g=this.guests.get(id);if(g){g.to=this.point(...this.pan(k?1:-1));g.to[1]+=.35*this.size}}
    this.carry(world,dt)
    const s=span(t,1.5,8,this.end-6,this.end-.5);this.mood={low:[.46,.42,.5],high:[.17,.18,.33],cloud:[.52,.47,.55],air:[.5,.49,.58],sun:[.62,.5,.32],share:.62*s,stars:.7,dim:.75}
    this.arrange()
  }
  private asked=new Set<string>()
  private told_(name:string){if(this.asked.has(name))return true;return false}
  protected once(name:string,at=0){const yes=super.once(name,at);if(yes)this.asked.add(name);return yes}
  private judge(i:number):Vec3{const a=TAU*(i+.5)/JUDGES,k=this.size;return this.point(cos(a)*11.2*k,.1+.25*sin(this.t*.6+i*1.9),sin(a)*11.2*k)}
  private arrange(){
    const {t,size:k,lean}=this,g=this.going,sway=.16*sin(t*.55)
    const rise=(part:number,at:Vec3,from:number,order:number,pose:{turn?:ReturnType<typeof about>;heat?:number}={},far=5)=>{
      const e=smooth(from,from+2.4,t),out=smooth(order*.5,order*.5+.5,g);this.set(part,[at[0]*k,(at[1]-far*(1-e)**2-out*out*6)*k,at[2]*k],{...pose,size:k,shown:e*(1-out),heat:max(1-smooth(from+1.2,from+3.2,t),out,pose.heat??0)})}
    rise(P.rock,[0,sway,0],3,.9,{},9);rise(P.dais,[0,sway,0],3.8,.8,{},8);rise(P.sword,[0,sway,0],5,.7,{},-14)
    const verdict=this.round&&this.round.s>VERDICT?bell((this.round.s-VERDICT)/2.6):0
    rise(P.eye,[0,PIVOT,.75],6.8,.5,{heat:.6*verdict});rise(P.dial,[0,PIVOT,.35],7.2,.45);rise(P.crown,[0,PIVOT,-1.2],7.6,.3,{turn:about([0,0,1],t*.045),heat:.5*verdict},-3)
    // The beam and all that hangs on it follow the balance.
    const e=smooth(6.6,9,t),out=smooth(.1,.6,g),pose={size:k,shown:e*(1-out),heat:max(1-smooth(8,10,t),out)}
    this.set(P.beam,[0,PIVOT*k,.1],{...pose,turn:about([0,0,1],-lean)});this.set(P.needle,[0,PIVOT*k,.4*k],{...pose,turn:about([0,0,1],-lean*1.9),heat:max(pose.heat,.7*verdict)})
    for(const s of [-1,1]){
      const at=this.pan(s),hook=this.hook(s);this.set(s<0?P.pans:P.pans+1,at,{...pose,turn:about([0,1,0],.2)})
      if(pose.shown>.02)for(let i=0;i<3;i++){const a=TAU*i/3+.6,p=this.point(...hook),q=this.point(at[0]+cos(a)*(PAN-.05)*k,at[1]+.3*k,at[2]+sin(a)*(PAN-.05)*k),size=.62*k;this.chain(hang(p,q,links(p,q,size)),size,pose.shown,()=>pose.heat)}
    }
    const heavy=this.round&&this.round.s>VERDICT?this.verdicts[this.round.i]:undefined
    for(let i=0;i<JUDGES;i++){
      const from=6+i*.3,come=smooth(from,from+1.6,t),gone=smooth(i*.05,.5+i*.05,g),at=this.judge(i),a=TAU*(i+.5)/JUDGES,right=cos(a)>0
      const votes=heavy?!heavy.heavier||(this.pairs[this.round!.i].indexOf(heavy.heavier)===1)===right?1:.0:0
      this.stone(P.judges+i,[at[0],at[1]-(1-come)**2*6-gone*gone*5,at[2]],about([0,1,0],this.yaw+PI/2-a+PI),k*1.02,come*(1-gone),max(1-smooth(from+1,from+2.6,t),gone,votes*.62*verdict))
    }
    for(let i=0;i<3;i++)rise(P.jewels+i,[(i-1)*2.1,PIVOT+6.4-abs(i-1)*.9,-.6],8.4+i*.2,.2,{heat:this.verdicts[i]&&this.asked.has('says'+i)?.75:0},-3)
  }
  /** What each power looks like when it runs over. */
  private spill(world:World,pet:Creature,at:Vec3,dye:Vec3,a:number){
    const {vfx,t,size:k}=this,force=forceOf(pet.id),[x,y,z]=at,low=(u:number,w:number)=>world.place.surface(u,w)+.12,floor=low(x,z),pale=mix(dye,WHITE,.4),drop=y-floor,flat=Math.floor,style:number=force==='life'?CARD.blossom:force==='death'?CARD.feather:force==='frost'?CARD.flake:force==='time'?CARD.clock:force==='space'?CARD.ring:CARD.star
    for(let i=0;i<9;i++){
      const w=TAU*i/9+t*.12,r=PAN*.92*k,edge:Vec3=[x+cos(w)*r,y+.1,z+sin(w)*r],run=(q:number):Vec3=>[edge[0]+cos(w)*1.3*q,edge[1]-drop*q*q,edge[2]+sin(w)*1.3*q]
      for(let j=0;j<4;j++)vfx.pipe(run(j/4),run((j+1)/4),.34*k*(1-.12*j),i%2?dye:pale,.6*a*(1-.14*j),force==='sun'||force==='dawn'?PIPE.flame:force==='void'||force==='dark'||force==='death'?PIPE.dark:PIPE.water,i)
      const q=fract(t*.55+roll(i+40));vfx.card(run(q),.42,pale,a*bell(q),style,{spin:t+i,t:1})
      if(force==='storm'&&i%3===0&&fract(t*1.3+i*.21)<.16)vfx.bolt(run(.1),run(1),.09,dye,i+flat(t*9),a)
    }
    for(let i=0;i<3;i++){const q=fract(t*.3+i/3);vfx.card([x,floor,z],(1.4+6.5*q)*k,dye,.7*a*(1-q),CARD.ring,{flat:true})}
    vfx.card([x,floor+.02,z],5.6*k,dye,.5*a,CARD.glow,{flat:true})
    if(force)for(let i=0;i<14;i++){const w=i*2.4,r=(1.4+4.6*roll(i+11))*k,u=x+cos(w)*r,v=z+sin(w)*r,o=smooth(i/14*.6,i/14*.6+.4,a);vfx.card([u,low(u,v)+.1,v],.55*o,i%2?dye:pale,.85*o,style,{flat:true,spin:w,t:1})}
  }
  protected paint(world:World){
    const {t,vfx,back,size:k,round}=this,g=1-smooth(0,.8,this.going),floor=this.point(0,.08),eye=this.point(0,PIVOT*k,1.6*k)
    const [x,,z]=this.at,water=world.place.wet(x,z)?world.place.surface(x,z)+.12:this.at[1]-7.5*k,mark=span(t,.3,2.6,8,11)
    back.card([x,water,z],9.4*k,GOLD,.8*mark,CARD.circle,{flat:true,seed:6,spin:t*.09,t:smooth(.2,3,t)});back.card([x,water+.06,z],6.4*k,[.6,.78,1],.7*mark,CARD.circle,{flat:true,seed:2,spin:-t*.14,t:smooth(.8,3.6,t)})
    back.pipe([x,water,z],[x,water+26,z],3.6*k,GOLD,.3*mark,PIPE.shaft)
    this.motes(26,[x,water,z],9*k,17,i=>i%3?GOLD:WHITE,.75*span(t,1,4,11,16),.2)
    const steady=smooth(8,11,t)*g;if(steady<.01)return
    vfx.card(floor,5.6*k,GOLD,.42*steady,CARD.circle,{flat:true,seed:9,spin:t*.05,t:1});back.card(this.point(0,PIVOT*k,-1.6*k),6.3*k,[.62,.8,1],.32*steady,CARD.ward,{seed:4,spin:t*.03,t:smooth(8.4,11,t)});vfx.card(eye,1.5*k,[.75,.88,1],.5*steady,CARD.glow)
    // The word that each stone holds shows below the judge.
    for(let i=0;i<JUDGES;i++){const at=this.judge(i);back.card(add(at,[0,.05,0]),1.9*k,[.5,.7,1],.4*steady,CARD.ring,{flat:true})}
    if(round&&this.verdicts[round.i]){
      const {i,s}=round,v=this.verdicts[i]
      for(const side of [0,1]){
        const pet=world.find(this.pairs[i][side]);if(!pet)continue
        const from=side?SECOND:.1,here=span(s,from,from+1.2,HOME,HOME+1.6),at=this.point(...this.pan(side?1:-1)),{tone:dye}=powerOf(pet),up:Vec3=[at[0],at[1]+.42*k,at[2]],guest=this.guests.get(pet.id)
        vfx.card(up,PAN*.82*k,dye,.95*here,CARD.sigil,{flat:true,seed:sigil(pet.id),t:here});vfx.card(up,PAN*.98*k,mix(dye,WHITE,.3),.7*here,CARD.ring,{flat:true})
        // Those who cannot stand here send their emblem as a star.
        if(!guest&&s<HOME){this.emblem(pet,add(up,[0,2.2,0]),(s-from)/2.3,1.5,5);const on=smooth(from+2.2,from+2.8,s);if(on){const p=add(up,[0,2.2+.15*sin(t*2),0]);vfx.card(p,2.4,dye,.6*on,CARD.glow);vfx.card(p,1.5,mix(dye,WHITE,.4),on,CARD.sigil,{seed:sigil(pet.id),t:1})}}
        // Its power runs over the edge of the pan and down onto the land.
        const full=span(s,from+2.4,from+3.6,HOME-.4,HOME+1);if(full>.01)this.spill(world,pet,up,dye,full)
        const hit=(s-from-2.3)/.9;if(hit>0&&hit<1){vfx.card(up,(1+3.6*hit)*k,dye,1-hit,CARD.wave,{flat:true});for(let j=0;j<8;j++){const a=TAU*j/8;vfx.pipe(add(up,[cos(a)*(1+2*hit)*k,.1,sin(a)*(1+2*hit)*k]),add(up,[cos(a)*(1.6+2.6*hit)*k,.5*(1-hit),sin(a)*(1.6+2.6*hit)*k]),.09,dye,1-hit,PIPE.streak)}}
        // The verdict: a column over whoever weighs more, or over both.
        const q=s-VERDICT;if(q>0&&(!v.heavier||v.heavier===pet.id)){const a=span(q,0,.5,1.3,3);vfx.pipe(up,add(up,[0,1,0],13),PAN*.7*k,mix(dye,GOLD,.4),.55*a,PIPE.shaft);for(let j=0;j<10;j++){const f=fract(q*.7+j/10),w=j*2.4;vfx.card(add(up,[cos(w)*PAN*.7*k,f*8,sin(w)*PAN*.7*k]),.3,j%2?dye:GOLD,a*bell(f),CARD.star,{spin:w})}
          const to=this.point((i-1)*2.1*k,(PIVOT+6.4-abs(i-1)*.9)*k,0),f=clamp(q/1.5);if(f<1)this.emblem(pet,to,f,.9,3)}
      }
      const q=(s-VERDICT)/1.5;if(q>0&&q<1){vfx.card(eye,(1+13*q)*k,GOLD,.9*(1-q),CARD.wave);vfx.card(eye,7*k*bell(q),[.85,.93,1],bell(q),CARD.flare)}
    }
    // Over the scales every verdict stays written.
    this.verdicts.forEach((v,i)=>{if(!this.asked.has('says'+i))return;const at=this.point((i-1)*2.1*k,(PIVOT+6.4-abs(i-1)*.9)*k,.4),ids=v.heavier?[v.heavier]:this.pairs[i];ids.forEach((id,j)=>{const p=add(at,vfx.right,ids.length>1?(j-.5)*.9:0);vfx.card(p,ids.length>1?.55:.85,mix(powerOf(world.find(id)??world.creatures[0]).tone,WHITE,.3),.95*steady,CARD.sigil,{seed:sigil(id),t:1})})})
    const c=span(t,this.from('crown')+.2,this.from('crown')+1.6,this.from('sink'),this.from('sink')+1.5),best=this.best&&world.find(this.best.id)
    if(c>.01&&best&&!this.leaving){
      const {tone:dye}=powerOf(best),[u,y,w]=best.center,top:Vec3=[u,y+best.height*.5+1.4,w],r=max(1,best.radius)
      back.card(this.point(0,PIVOT*k,-2*k),8.6*k,mix(dye,GOLD,.3),.85*c,CARD.sigil,{seed:sigil(best.id),t:smooth(0,.8,c)});vfx.pipe(eye,top,.2,GOLD,.55*c,PIPE.beam)
      for(let i=0;i<9;i++){const a=TAU*i/9+t*.5,p:Vec3=[top[0]+cos(a)*r*.75,top[1],top[2]+sin(a)*r*.75];vfx.pipe(add(p,[cos(a)*.15*r,(i%3?.5:.95)*r,sin(a)*.15*r]),p,.12*r,i%3?GOLD:WHITE,.9*c,PIPE.beam+TAPER)}
      vfx.card(top,r*1.1,GOLD,.9*c,CARD.ring,{flat:true});vfx.card([u,world.place.surface(u,w)+.08,w],r*1.8,GOLD,.8*c,CARD.circle,{flat:true,seed:3,spin:t*.2,t:c});vfx.pipe([u,world.place.surface(u,w),w],[u,y+14,w],r,GOLD,.35*c,PIPE.shaft)
    }
  }
}
