import type {Vec3} from './gl'
import {BALL,CARD,PIPE,TAPER,add,gap,mix,unit} from './vfx'
import {UP,WHITE,aloft,clamp,foot,hue,near,orbit,ramp,reach,rnd,swell,type Cast} from './brush'

const {sin,cos,PI,floor}=Math
/** What the stories tell about a move, drawn on top of its choreography. */
type Legend={fly?(c:Cast):void;hit?(c:Cast):void}
const roll=(i:number)=>{const v=sin(i*127.1+11.7)*43758.5453;return v-floor(v)}
const gold:Vec3=[1,.84,.42],ice:Vec3=[.68,.9,1]
/** Seventeen plates, one for each type. */
const PLATES=17

// ---- Brushes of the stories ----
/** Pieces of the ground that lose their weight and rise around a point. */
const lift=(c:Cast,at:Vec3,q:number,color:Vec3,n=8,r=1.6,size=.3,high=1.6)=>{
  if(q<=0)return
  for(let i=0;i<n;i++){const a=i*2.4+c.seed+c.age*.5,d=r*(.6+.6*roll(i)),x=at[0]+cos(a)*d,z=at[2]+sin(a)*d,y=c.ground(x,z)+high*q*(.35+.65*roll(i+4))+.1*sin(c.age*2+i);c.vfx.gem([x,y,z],[sin(i+c.age),1,cos(i*2+c.age)],size*(.6+.7*roll(i+8)),size*.4,color,.05,Math.min(1,q*2))}
}
/** Feathers that drift out of a point. */
const plume=(c:Cast,at:Vec3,q:number,color:(i:number)=>Vec3,n=7,r=2,size=.22)=>{
  if(q<=0||q>=1)return
  for(let i=0;i<n;i++){const a=i*2.4+c.seed+q*1.6,d=r*(.35+.8*q)*(.6+.5*roll(i));c.vfx.card([at[0]+cos(a)*d,at[1]+r*(.7*roll(i+3)-.5*q),at[2]+sin(a)*d],size,color(i),sin(q*PI),CARD.feather,{spin:i+c.age*1.2})}
}
/** A circle of cards that turns around a point. */
const wheel=(c:Cast,at:Vec3,r:number,n:number,size:number,style:number,color:(i:number)=>Vec3,alpha:number,turn=.8,tilt=.12)=>{
  if(alpha>.01)for(let i=0;i<n;i++){const a=i/n*PI*2+c.age*turn;c.vfx.card(orbit(at,r,a,0,tilt),size,color(i),alpha,style,{normal:[cos(a),.1,sin(a)],seed:i})}
}
/** Rings on the ground that run back to the middle. */
const inward=(c:Cast,at:Vec3,r:number,color:Vec3,q:number,n=3)=>{for(let i=0;i<n;i++){const s=(c.age*.55+i/n)%1;c.vfx.card(at,r*(1.05-s),color,sin(s*PI)*q,CARD.ring,{flat:true})}}
/** Stars that light up in the dark. */
const night=(c:Cast,at:Vec3,r:number,q:number,n:number,color:(i:number)=>Vec3,size=.14)=>{
  if(q>.01)for(let i=0;i<n;i++){const y=1-2*(i+.5)/n,s=Math.sqrt(1-y*y),a=i*2.4+c.age*.12;c.vfx.card(add(at,[cos(a)*s*r,y*r*.7,sin(a)*s*r]),size*(.6+.7*roll(i)),color(i),q*(.45+.55*sin(c.age*2.2+i*1.7)),CARD.star)}
}
/** Cells of light that flow into a point. */
const cells=(c:Cast,at:Vec3,r:number,q:number,color:(i:number)=>Vec3,n=10)=>{
  if(q>.01)for(let i=0;i<n;i++){const s=(c.age*.6+roll(i))%1,a=i*2.4+c.seed,d=r*(1-s);c.vfx.card([at[0]+cos(a)*d,at[1]+(1-s)*r*(roll(i+3)-.6),at[2]+sin(a)*d],.16*c.k+.05,color(i),sin(s*PI)*q,CARD.hex,{spin:a})}
}
const mist=(c:Cast,at:Vec3,r:number,color:Vec3,q:number,n=5)=>{if(q>.01)for(let i=0;i<n;i++){const a=i*2.4+c.seed+c.age*.15,d=r*(.4+.7*roll(i));c.vfx.card([at[0]+cos(a)*d,at[1]+.3*r*roll(i+2),at[2]+sin(a)*d],r*(.5+.3*roll(i+5)),color,q,CARD.mist,{seed:i+c.seed,wide:1.5})}}
/** Wind that winds around the way of a shot. */
const spiral=(c:Cast,q:number,color:Vec3,r:number)=>{
  if(q<=0)return
  const l=gap(c.from,c.to),d=unit(add(c.to,c.from,-1),[0,0,1]),side=unit([d[2],0,-d[0]],[1,0,0])
  for(const k of [0,PI])for(let i=0;i<14;i++){
    const at=(j:number)=>{const s=j/14*q,a=j*.75-c.age*7+k,w=r*(.4+s);return add(add(mix(c.from,c.to,s),side,cos(a)*w),UP,sin(a)*w)}
    c.vfx.pipe(at(i),at(i+1),.035*c.k*(l>1?1:.5),color,.65*(1-i/20),PIPE.streak)
  }
}
/** Lines of life that leave the target for the user. */
const drink=(c:Cast,q:number,color:Vec3,n=8)=>{for(let i=0;i<n;i++){const s=clamp(q*1.6-i*.07);if(s<=0||s>=1)continue;const o=orbit(c.to,.8*c.foe,i*.8,.3),at=(v:number)=>add(mix(o,c.body,v),UP,sin(v*PI)*(1.2+.6*roll(i)));c.vfx.pipe(at(Math.max(0,s-.16)),at(s),.06*c.k,color,.8,PIPE.streak);c.vfx.card(at(s),.24*c.k,color,.8,CARD.glow)}}
/** Ground that stands up in slabs. */
const slabs=(c:Cast,at:Vec3,q:number,r:number,color:Vec3,glow=.05,n=9)=>{if(q>0&&!aloft(c))for(let i=0;i<n;i++){const a=i/n*PI*2+c.seed,x=at[0]+cos(a)*r,z=at[2]+sin(a)*r;c.vfx.gem([x,c.ground(x,z)-.2,z],[cos(a)*.75,1,sin(a)*.75],(.9+.6*roll(i))*r*.55*q,r*.22,color,glow)}}

const primal=(c:Cast,style:number,color:Vec3)=>{const q=ramp(c.p,.05,.25)*(1-ramp(c.p,.6,.85));c.vfx.card(add(c.body,UP,2.1*c.k),1.15*c.k,color,q,style);c.vfx.card(add(c.body,UP,2.1*c.k),2.4*c.k,color,q*.4,CARD.glow)}
const turbine=(c:Cast,color:Vec3,q:number)=>{const d=unit(add(c.to,c.body,-1),[0,0,1]),tail=add(c.body,d,-1.15*c.k);for(let i=0;i<3;i++)c.vfx.card(add(tail,d,-.22*i*c.k),(.5+.16*i)*c.k,color,q*(1-.22*i),CARD.ring,{normal:d,spin:c.age*(6+i)});c.vfx.card(tail,1.5*c.k,color,q*.6,CARD.glow)}
const order=(c:Cast)=>{cells(c,c.body,3*c.k,1-ramp(c.p,.5,.7),i=>i%7===0?[1,.4,.35]:i%7===3?[.4,.7,1]:[.4,1,.4],14)}
const sunrise=(c:Cast,at:Vec3,r:number,q:number)=>{for(let i=0;i<12;i++){const a=i/12*PI*2+c.age*.35,l=r*(1+.25*sin(c.age*3+i*2));c.vfx.pipe(orbit(at,r*.45,a,0,1),orbit(at,l,a,0,1),.07*r,[1,.8,.35],q*.6,PIPE.streak+TAPER)}}
const moonrise=(c:Cast,at:Vec3,r:number,q:number)=>{c.vfx.card(at,r,[.93,.88,1],q,CARD.blade,{spin:.7});night(c,at,r*2,q*.9,12,i=>i%3?[.8,.75,1]:[1,.92,.7])}
/** Light of many colours that a point drinks from the land. */
const steal=(c:Cast,at:Vec3,q:number)=>{if(q>.01)for(let i=0;i<10;i++){const s=(c.age*.7+roll(i))%1,a=i*2.4+c.seed,o=orbit(at,3.2*c.k*(1-s),a,(1-s)*(roll(i+2)-.7)*2*c.k);c.vfx.pipe(o,mix(o,at,.22),.05*c.k,hue(i/10),s*q,PIPE.streak)}}
const redsky=(c:Cast,q:number)=>{const top=add(c.body,UP,3.4*c.k+2);for(let i=0;i<5;i++)c.vfx.card(orbit(top,1.6*c.k,i*1.26+c.age*.5),1.7*c.k,[.62,.1,.3],q*.5,CARD.mist,{seed:i,wide:1.5});for(let i=0;i<3;i++){const s=(c.age*.7+i/3)%1;c.vfx.card(top,(2.8-2.2*s)*c.k,[1,.25,.5],sin(s*PI)*q*.7,CARD.ring,{flat:true})}}

export const LEGENDS:Record<string,Legend>={
  // Its thoughts take on weight: the ground around it rises, and the wave breaks like glass.
  'Psystrike':{fly(c){lift(c,c.body,ramp(c.p,.03,.35)*(1-ramp(c.p,.85,1)),[.5,.45,.6],9,2*c.k,.24*c.k,2*c.k);inward(c,foot(c,c.body),2.4*c.k,[1,.55,.85],1-ramp(c.p,.4,.6))},
    hit(c){for(let i=0;i<12;i++){const a=i*2.4+c.seed,r=reach(c)*(.4+2.1*(1-(1-c.t)**2)),y=1-2*(i+.5)/12;c.vfx.gem(add(c.to,[cos(a)*r,y*r*.8,sin(a)*r]),[cos(a),y,sin(a)],.45*c.foe,.12*c.foe,i%2?[1,.6,.9]:[.7,.5,1],.8,1-c.t)}}},
  // The fire of the tower that burned, and of the three that it gave a new life.
  'Sacred Fire':{fly(c){const q=ramp(c.p,.05,.3);wheel(c,add(c.body,UP,.6*c.k),1.7*c.k,3,.55*c.k,CARD.glow,i=>[[1,.85,.3],[1,.4,.2],[.35,.65,1]][i] as Vec3,q*(1-ramp(c.p,.7,.9)),2.2);plume(c,c.body,c.p,i=>hue(i*.14),8,2.2*c.k,.24*c.k)},
    hit(c){for(let i=0;i<7;i++)for(let j=0;j<6;j++){const r=(2.5+.16*i)*c.foe,at=(k:number)=>{const a=k/6*PI*ramp(c.t,0,.35);return add(foot(c),[cos(a)*r,sin(a)*r,0])};c.vfx.pipe(at(j),at(j+1),.09*c.foe,hue(i/7),.4*(1-ramp(c.t,.55,1)))}}},
  // The breath of its wings alone lifts the sea.
  'Aeroblast':{fly(c){spiral(c,ramp(c.p,.45,.95),[.85,.96,1],.9*c.k);plume(c,c.body,c.p,()=>[.93,.97,1],7,2.2*c.k,.26*c.k)},hit(c){for(let i=0;i<3;i++)c.vfx.card(foot(c),(1.4+i+4.4*c.t)*c.foe,[.8,.95,1],(1-c.t)*.55,CARD.ring,{flat:true});plume(c,c.to,.15+c.t*.85,()=>WHITE,8,2.6*c.foe,.26)}},
  'Aeroblast (Anime)':{fly(c){spiral(c,ramp(c.p,.36,.6),[.85,.96,1],.8*c.k);plume(c,c.body,c.p,()=>[.93,.97,1],7,2.2*c.k,.26*c.k)}},
  // It comes from above the clouds, with the sign of the delta on its brow.
  'Dragon Ascent':{fly(c){const q=ramp(c.p,.1,.3)*(1-ramp(c.p,.8,1));c.vfx.card(add(c.body,UP,1.5*c.k),1.15*c.k,[.5,1,.55],q,CARD.delta);if(c.p>.5)for(let i=0;i<4;i++)c.vfx.card(add(c.body,UP,(1+i*1.5)*c.k),(1.5+.45*i)*c.k,[.8,1,.85],(.65-.13*i)*ramp(c.p,.5,.65),CARD.ring,{flat:true})},
    hit(c){for(let i=0;i<3;i++)c.vfx.card(add(c.to,UP,3+i*2),(2+7*c.t)*(1+.3*i),[.85,1,.92],(1-c.t)*.45,CARD.ring,{flat:true});slabs(c,c.to,1-ramp(c.t,.6,1),1.8*c.foe,[.42,.5,.42])}},
  // It widened the land: magma opens the ground, and stone grows out of it.
  'Precipice Blades':{fly(c){primal(c,CARD.omega,[1,.4,.12]);lift(c,c.body,ramp(c.p,.05,.4)*(1-ramp(c.p,.85,1)),[.42,.24,.18],8,2.4*c.k,.34*c.k,1.5*c.k);const a=foot(c,c.body),b=foot(c);for(let i=0;i<9;i++){const s=(i+.5)/9,q=ramp(c.p,.12+.7*s,.3+.7*s);if(q>0){const p=mix(a,b,s);p[1]=c.ground(p[0],p[2])+.08;c.vfx.card(p,1.1*c.k,[1,.42,.1],q*.8,CARD.crack,{flat:true,t:q,seed:i});c.vfx.card(p,1.5*c.k,[1,.4,.1],q*.4,CARD.glow,{flat:true})}}},
    hit(c){for(let i=0;i<5;i++){const a=i*1.26+c.seed,p=orbit(foot(c),1.5*c.foe,a);c.vfx.pipe(p,add(p,UP,1.7*c.foe*sin(Math.min(1,c.t*1.3)*PI)),.24*c.foe,[1,.5,.14],1,PIPE.fire,i)}}},
  // It widened the sea: water stands up around it before the light falls.
  'Origin Pulse':{fly(c){primal(c,CARD.alpha,[.3,.75,1]);const q=ramp(c.p,.08,.35)*(1-ramp(c.p,.85,1)),o=foot(c,c.body);for(let i=0;i<7;i++){const a=i/7*PI*2+c.age*.5,p=orbit(o,2.1*c.k,a);c.vfx.pipe(p,add(p,UP,(1.3+.5*sin(c.age*3+i))*c.k*q),.2*c.k,[.3,.68,1],q*.8,PIPE.water+TAPER,i)}inward(c,o,3*c.k,[.6,.9,1],q)},
    hit(c){for(let i=0;i<3;i++)c.vfx.card(foot(c),(1.2+i*.8+4*c.t)*c.foe,[.65,.93,1],1-c.t,CARD.ring,{flat:true})}},
  // A gene from space, under the northern lights.
  'Psycho Boost':{fly(c){const q=ramp(c.p,.05,.35)*(1-ramp(c.p,.8,1));for(let i=0;i<10;i++)for(const k of [0,PI]){const a=i*.62+c.age*3+k;c.vfx.card(orbit(add(c.body,UP,(i/9-.5)*2.6*c.k),.95*c.k,a),.16*c.k,k?[.35,.95,.85]:[1,.5,.4],q,CARD.glow)}for(let i=0;i<3;i++)c.vfx.card(orbit(add(c.body,UP,.8*c.k),1.5*c.k,i*2.1+c.age*.3),1.9*c.k,[[.35,1,.7],[.6,.45,1],[1,.5,.75]][i] as Vec3,q*.5,CARD.veil,{seed:i})},
    hit(c){for(let i=0;i<9;i++){const a=i*.7+c.seed,r=reach(c)*2.2*(1-(1-c.t)**2);c.vfx.gem(add(c.to,[cos(a)*r,sin(i*2.3)*r*.5,sin(a)*r]),[cos(a),sin(i),sin(a)],.4*c.foe,.16*c.foe,i%2?[1,.5,.4]:[.4,.9,.85],.5,1-c.t)}}},
  // Glassy down that bends the light, and with it what others see.
  'Mist Ball':{fly(c){plume(c,c.body,c.p,i=>i%2?[1,.62,.68]:WHITE,8,2*c.k,.24*c.k);c.vfx.ball(c.body,1.5*c.k,[1,.7,.78],.5*(1-ramp(c.p,.6,.9)),BALL.prism)},hit(c){plume(c,c.to,.1+c.t*.9,i=>i%2?[1,.7,.78]:WHITE,10,2.6*c.foe,.26);mist(c,c.to,1.8*c.foe,[1,.86,.93],(1-c.t)*.6)}},
  'Luster Purge':{fly(c){plume(c,c.body,c.p,i=>i%2?[.5,.68,1]:WHITE,8,2*c.k,.24*c.k);c.vfx.ball(c.body,1.5*c.k,[.6,.75,1],.5*(1-ramp(c.p,.6,.9)),BALL.prism)},hit(c){c.vfx.ball(c.to,reach(c)*(.8+1.6*c.t),[.75,.85,1],1-c.t,BALL.prism);plume(c,c.to,.1+c.t*.9,i=>i%2?[.6,.78,1]:WHITE,8,2.6*c.foe,.26)}},
  // The plates it made the world with stand around it while it judges.
  'Judgment':{fly(c){const q=ramp(c.p,.02,.2)*(1-ramp(c.p,.86,1));wheel(c,add(c.body,UP,.5*c.k),1.9*c.k,PLATES,.3*c.k,CARD.plate,i=>hue(i/PLATES),q,1.1,.1);c.vfx.card(foot(c,c.body),2.3*c.k,gold,q*.8,CARD.seal,{flat:true,spin:c.age*.4});if(c.p>.45)c.vfx.card(add(mix(c.body,c.to,.6),UP,8.2),3.6*c.k,gold,ramp(c.p,.45,.6)*(1-ramp(c.p,.9,1))*.6,CARD.seal,{flat:true,spin:-c.age*.5})},
    hit(c){for(let i=0;i<PLATES;i++){const a=i/PLATES*PI*2+c.t,r=(1+2.6*(1-(1-c.t)**2))*c.foe;c.vfx.card(orbit(c.to,r,a,.4*c.foe),.26*c.foe,hue(i/PLATES),1-c.t,CARD.plate,{normal:[cos(a),0,sin(a)]})}}},
  // Time began to flow with its heart. Now it stops, and then it runs the other way.
  'Roar of Time':{fly(c){const o=foot(c),q=ramp(c.p,.03,.25);for(let i=0;i<22;i++){const a=i*2.4,r=(1+2.6*roll(i))*c.foe,halt=c.p<.45?c.age*.35:c.p*.2+.3,y=(roll(i+3)*2.6+halt)%2.8;c.vfx.card(add(o,[cos(a)*r,y*c.foe,sin(a)*r]),.13,i%4?[.6,.88,1]:gold,q*.9,CARD.star)}inward(c,foot(c,c.body),2.6*c.k,[.5,.8,1],q*(1-ramp(c.p,.8,1)));for(let i=0;i<2;i++)c.vfx.card(c.body,(1.5+.5*i)*c.k,i?gold:[.5,.8,1],q*(1-ramp(c.p,.55,.7))*.75,CARD.clock,{t:i?.6:2.4,normal:[sin(c.age+i*2),.4,cos(c.age+i*2)]})},
    hit(c){for(let i=0;i<3;i++){const s=1-ramp(c.t,.12*i,.6+.12*i);c.vfx.card(add(c.to,UP,(i-1)*.7*c.foe),(.6+3.6*s)*c.foe,i%2?gold:[.55,.85,1],sin(ramp(c.t,.1*i,.8+.1*i)*PI),CARD.clock,{flat:true,t:-9})}}},
  // Space comes apart like cloth. Another sky shows behind it.
  'Spacial Rend':{fly(c){const q=ramp(c.p,.03,.3)*(1-ramp(c.p,.8,1));for(let i=0;i<6;i++)c.vfx.ball(orbit(c.body,1.7*c.k,i*1.05+c.age*1.1,.4*c.k*sin(i*2+c.age)),(.16+.1*roll(i))*c.k,[1,.7,.95],q,BALL.prism,1,i);c.vfx.card(add(c.body,UP,.5*c.k),2.1*c.k,[1,.5,.88],q*.7,CARD.seal,{spin:c.age})},
    hit(c){const open=ramp(c.t,0,.2)*(1-ramp(c.t,.65,1));c.vfx.card(c.to,2.9*c.foe*open+.02,[1,.5,.92],1,CARD.portal,{spin:.5,wide:.35});night(c,c.to,1.7*c.foe,open,12,i=>i%2?[1,.8,.95]:WHITE,.16);for(let i=0;i<8;i++){const a=i*.785,r=reach(c)*(2.6-2*c.t);c.vfx.gem(add(c.to,[cos(a)*r,sin(i*2)*r*.5,sin(a)*r]),[cos(a+1),1,sin(a+1)],.4*c.foe,.2*c.foe,[1,.62,.92],.6,sin(c.t*PI))}}},
  // The world on the other side: no weight, no sun, everything upside down.
  'Shadow Force':{fly(c){const q=swell(c.p,.05,.95);lift(c,c.to,q,[.24,.18,.32],9,2.6*c.foe,.36*c.foe,3*c.foe);mist(c,foot(c),2.2*c.foe,[.16,.05,.24],q*.7,6)},hit(c){lift(c,c.to,1-c.t,[.26,.18,.34],8,2.8*c.foe,.32*c.foe,3.4*c.foe)}},
  'Phantom Force':{fly(c){mist(c,foot(c),2*c.foe,[.3,.16,.45],swell(c.p,.2,1)*.6,6)}},
  // It once pulled whole continents. The ground remembers.
  'Crush Grip':{fly(c){const q=ramp(c.p,.03,.4)*(1-ramp(c.p,.92,1)),o=foot(c,c.body);lift(c,c.body,q,[.5,.46,.38],8,2.2*c.k,.4*c.k,1.4*c.k);for(let i=0;i<7;i++)c.vfx.card(orbit(add(o,UP,.05),2*c.k,i/7*PI*2),.34*c.k,i%2?[1,.7,.3]:[.45,.9,1],q*(.3+.7*Math.max(0,sin(c.age*5-i*.9))),CARD.glow,{flat:true})},
    hit(c){slabs(c,c.to,1-ramp(c.t,.6,1),1.9*c.foe,[.48,.44,.38])}},
  // Magma from inside its body, hot enough to melt its own steel.
  'Magma Storm':{fly(c){const q=ramp(c.p,.35,.7);for(let i=0;i<9;i++){const s=(c.age*.9+roll(i))%1,a=i*2.4+s*3;c.vfx.ball(orbit(foot(c),(1.7+.6*sin(i))*c.foe,a,sin(s*PI)*3*c.foe),.17*c.foe,i%2?[1,.55,.15]:[1,.3,.08],q)}inward(c,foot(c),3*c.foe,[1,.5,.15],q)},hit(c){for(let i=0;i<8;i++){const a=i*.785+c.seed,r=(.8+2.8*c.t)*c.foe;c.vfx.ball(add(foot(c),[cos(a)*r,Math.max(0,3*c.t*(1-c.t)*2.6*c.foe),sin(a)*r]),.2*c.foe*(1-c.t*.5),[1,.45,.12],1-c.t*c.t)}}},
  // The turbine in its tail turns, and the air of the world grows warm. White feathers for truth.
  'Blue Flare':{fly(c){turbine(c,[.4,.75,1],ramp(c.p,.02,.25)*(1-ramp(c.p,.85,1)));plume(c,c.body,c.p,()=>[1,.98,.95],8,2.3*c.k,.26*c.k)},hit(c){for(let i=0;i<2;i++)c.vfx.pipe(foot(c),add(foot(c),UP,(6-2*i)*c.foe),(1.1-.4*i)*c.foe,i?WHITE:[.3,.6,1],(1-c.t)*.8,PIPE.funnel,i);plume(c,c.to,.1+c.t*.9,()=>[.8,.92,1],8,2.6*c.foe,.24)}},
  'Fusion Flare':{fly(c){turbine(c,[1,.6,.25],ramp(c.p,.02,.25)*(1-ramp(c.p,.85,1)));sunrise(c,add(c.from,UP,1.3*c.k),1.7*c.k,ramp(c.p,.1,.4)*(1-ramp(c.p,.55,.7)))},hit(c){for(let i=0;i<3;i++)c.vfx.card(foot(c),(1+i+3.6*c.t)*c.foe,[1,.6,.2],1-c.t,CARD.ring,{flat:true})}},
  // The generator in its tail hums inside a thundercloud. Black feathers of lightning for ideals.
  'Bolt Strike':{fly(c){turbine(c,[.4,.75,1],ramp(c.p,.02,.25)*(1-ramp(c.p,.9,1)));mist(c,add(c.body,UP,2.6*c.k),2*c.k,[.2,.24,.36],ramp(c.p,.02,.2)*(1-ramp(c.p,.5,.7)),6)},hit(c){for(let i=0;i<4;i++)c.vfx.bolt(add(c.to,UP,6*c.foe),orbit(foot(c),1.4*c.foe*c.t,i*1.57+c.seed),.07*c.foe,[.6,.88,1],i,(1-c.t)*.9,false)}},
  'Fusion Bolt':{fly(c){turbine(c,[.5,.82,1],ramp(c.p,.02,.25)*(1-ramp(c.p,.9,1)));mist(c,add(c.to,UP,4*c.foe),2.2*c.foe,[.18,.22,.36],ramp(c.p,.1,.4)*.9,6)},hit(c){c.vfx.card(foot(c),(1+3*c.t)*c.foe,[.5,.8,1],1-c.t,CARD.crack,{flat:true,t:1,seed:c.seed})}},
  // Absolute zero leaks out of an empty shell: the air itself stands still.
  'Glaciate':{fly(c){const q=ramp(c.p,.05,.35);mist(c,foot(c,c.body),2.6*c.k,[.85,.95,1],q*.7*(1-ramp(c.p,.85,1)),7);for(let i=0;i<12;i++){const a=i*2.4,r=(1+2*roll(i))*c.foe;c.vfx.card(add(c.to,[cos(a)*r,(roll(i+2)*2.4-.9)*c.foe,sin(a)*r]),.2,WHITE,q*.85,CARD.flake,{spin:i})}},hit(c){c.vfx.ball(c.to,reach(c)*1.25,ice,(1-ramp(c.t,.55,1))*.8,BALL.prism);mist(c,foot(c),2.6*c.foe,[.88,.96,1],(1-c.t)*.8,7)}},
  'Ice Burn':{fly(c){turbine(c,[1,.65,.35],ramp(c.p,.05,.3)*(1-ramp(c.p,.85,1)));mist(c,c.to,1.8*c.foe,[.95,.97,1],ramp(c.p,.2,.6)*.6)},hit(c){mist(c,foot(c),2.4*c.foe,[1,.93,.88],(1-c.t)*.7,7)}},
  'Freeze Shock':{fly(c){turbine(c,[.5,.85,1],ramp(c.p,.05,.3)*(1-ramp(c.p,.85,1)))},hit(c){for(let i=0;i<8;i++){const a=i*.785,r=reach(c)*(1+1.8*c.t);c.vfx.gem(add(c.to,[cos(a)*r,sin(i*2.1)*r*.4,sin(a)*r]),[cos(a),.4,sin(a)],.55*c.foe,.15*c.foe,[.55,.85,1],.6,1-c.t)}}},
  // Eternal life goes out from its horns: flowers open wherever the light runs.
  'Geomancy':{fly(c){const o=foot(c,c.body),q=ramp(c.p,.1,.7);for(let i=0;i<20;i++){const a=i*2.4,r=(1+2.6*roll(i))*c.k,on=ramp(q*3.8*c.k-r,0,.6*c.k);if(on>0){const x=o[0]+cos(a)*r,z=o[2]+sin(a)*r,p:Vec3=[x,c.ground(x,z)+.25*c.k*on,z];c.vfx.card(p,.24*c.k*on,hue(i/20),1,CARD.blossom,{spin:i+c.age*.2});c.vfx.card(add(p,UP,-.12*c.k),.26*c.k*on,[.4,.75,.35],1,CARD.fern,{seed:i})}}},
    hit(c){for(let i=0;i<7;i++)c.vfx.card(foot(c,c.body),(1.5+.35*i+4*c.t)*c.k,hue(i/7),(1-c.t)*.6,CARD.ring,{flat:true})}},
  // When its wings open they drink the life of everything near.
  'Oblivion Wing':{fly(c){const q=ramp(c.p,.03,.35)*(1-ramp(c.p,.8,1)),d=unit(add(c.to,c.body,-1),[0,0,1]),s:Vec3=[d[2],0,-d[0]];for(const k of [-1,1])for(let i=0;i<5;i++)c.vfx.pipe(add(c.body,s,k*.25*c.k),add(add(add(c.body,s,k*(1.1+.42*i)*c.k*q),UP,(1.7-.55*i)*c.k*q),d,-.3*i*c.k),.12*c.k,[1,.12,.24],q*.7,PIPE.dark+TAPER,i);plume(c,c.body,c.p,i=>i%2?[.85,.08,.18]:[.1,.06,.1],8,2.4*c.k,.26*c.k);inward(c,foot(c,c.body),3*c.k,[1,.15,.25],q)},hit(c){drink(c,c.t,[1,.2,.3],10)}},
  // Its rings join any two places. What it reaches for is always near.
  'Hyperspace Fury':{fly(c){const q=ramp(c.p,.02,.2)*(1-ramp(c.p,.9,1));for(let i=0;i<3;i++)c.vfx.card(c.body,(1.4+.4*i)*c.k,i%2?[.85,.45,1]:gold,q*.9,CARD.ring,{normal:[sin(c.age*2+i*2),1,cos(c.age*2+i*2)]});night(c,c.to,2.6*c.foe,q*.6,10,i=>i%2?gold:[.9,.6,1])}},
  // Keeper of order: every cell in the land gives its strength.
  'Core Enforcer':{fly:order,hit(c){cells(c,c.to,2.6*c.foe,1-c.t,()=>[.5,1,.45],12)}},
  'Nihil Light':{fly:order,hit(c){cells(c,c.to,3.2*c.foe,1-c.t,i=>i%5?[.6,1,.5]:[1,.5,.4],14);for(let i=0;i<3;i++)c.vfx.card(foot(c),(1.4+i+5*c.t)*c.foe,[.6,1,.5],1-c.t,CARD.seal,{flat:true,spin:c.t*(i-1)})}},
  'Thousand Arrows':{fly:order,hit(c){if(aloft(c))for(let i=0;i<6;i++){const a=i*1.05,o=orbit(c.to,.9*c.foe,a),x=o[0],z=o[2];c.vfx.pipe(o,[x,c.ground(x,z),z],.05*c.foe,[.5,1,.35],(1-c.t)*.8,PIPE.streak)}}},
  'Thousand Waves':{fly:order},
  'Land’s Wrath':{fly:order,hit(c){slabs(c,c.to,1-ramp(c.t,.6,1),1.9*c.foe,[.34,.5,.28],.2)}},
  // The beast that calls the moon, and the beast that devours the sun.
  'Moongeist Beam':{fly(c){const q=ramp(c.p,.03,.3)*(1-ramp(c.p,.85,1));moonrise(c,add(c.body,UP,1.9*c.k),1.2*c.k,q);mist(c,add(c.body,UP,1.6*c.k),2.2*c.k,[.16,.1,.36],q*.7,5)},hit(c){night(c,c.to,2.4*c.foe,1-c.t,14,i=>i%3?[.8,.7,1]:[1,.92,.7],.2)}},
  'Sunsteel Strike':{fly(c){sunrise(c,c.body,2.2*c.k,ramp(c.p,.05,.35)*(1-ramp(c.p,.92,1)))},hit(c){sunrise(c,c.to,(1.6+2.6*c.t)*c.foe,1-c.t);slabs(c,c.to,1-ramp(c.t,.6,1),1.9*c.foe,[.55,.42,.3])}},
  // It lost its light, so it takes what is here, and gives it back in one ray.
  // The crystal of Area Zero grows wherever its light falls.
  'Tera Starstorm':{hit(c){const o=foot(c);if(!aloft(c))for(let i=0;i<9;i++){const a=i*.7+c.seed,p=orbit(o,(1.1+.35*(i%3))*c.foe,a),q=ramp(c.t,.02*i,.2+.02*i)*(1-ramp(c.t,.75,1));c.vfx.gem(p,[cos(a)*.4,1,sin(a)*.4],.9*c.foe*q+.001,.2*c.foe,hue(i/9),.55,q)}}},
  'Prismatic Laser':{fly(c){steal(c,add(c.body,UP,.4*c.k),1-ramp(c.p,.35,.55))},hit(c){for(let i=0;i<10;i++){const a=i*.63+c.seed,r=reach(c)*2.3*(1-(1-c.t)**2);c.vfx.gem(add(c.to,[cos(a)*r,sin(i*2.1)*r*.6,sin(a)*r]),[cos(a),sin(i),sin(a)],.42*c.foe,.15*c.foe,hue(i/10),.8,1-c.t)}}},
  'Photon Geyser':{fly(c){steal(c,add(c.body,UP,c.k),1-ramp(c.p,.4,.6));inward(c,foot(c),3*c.foe,gold,ramp(c.p,.2,.5))}},
  'Light That Burns the Sky':{fly(c){steal(c,c.body,1-ramp(c.p,.3,.5));night(c,add(mix(c.body,c.to,.5),UP,5.5),6,ramp(c.p,.1,.35)*(1-ramp(c.p,.8,1)),18,i=>hue(i/18),.22)},hit(c){for(let i=0;i<9;i++){const a=i/9*PI*2,o=foot(c);c.vfx.pipe(orbit(o,1.5*c.foe,a,.2),orbit(o,(2+5*c.t)*c.foe,a,1.6*c.foe),.13*c.foe,hue(i/9),1-c.t,PIPE.streak+TAPER)}}},
  // The Darkest Day: red cloud turns above it, and the land feeds its core.
  'Dynamax Cannon':{fly(c){redsky(c,ramp(c.p,.03,.35)*(1-ramp(c.p,.85,1)));inward(c,foot(c,c.body),3.2*c.k,[1,.3,.55],1-ramp(c.p,.5,.7))}},
  'Eternabeam':{fly(c){redsky(c,ramp(c.p,.03,.35)*(1-ramp(c.p,.85,1)));inward(c,foot(c,c.body),3.6*c.k,[1,.3,.55],1-ramp(c.p,.5,.7));spiral(c,ramp(c.p,.46,.7),[1,.45,.7],1.2*c.k)},hit(c){mist(c,foot(c),3*c.foe,[.55,.1,.35],(1-c.t)*.8,7)}},
  // The sword and the shield of the king that slept in the fog of the Weald.
  'Behemoth Blade':{fly(c){mist(c,foot(c,c.body),2.6*c.k,[.86,.93,1],ramp(c.p,.03,.25)*(1-ramp(c.p,.7,.95))*.7,7);night(c,c.body,1.9*c.k,ramp(c.p,.1,.4)*(1-ramp(c.p,.85,1)),12,i=>i%2?[.65,.88,1]:gold,.18)},hit(c){slabs(c,c.to,1-ramp(c.t,.6,1),1.8*c.foe,[.5,.55,.6],.15)}},
  'Behemoth Bash':{fly(c){mist(c,foot(c,c.body),2.6*c.k,[1,.93,.88],ramp(c.p,.03,.25)*(1-ramp(c.p,.7,.95))*.7,7);wheel(c,c.body,1.8*c.k,4,.55*c.k,CARD.shield,()=>[1,.62,.42],ramp(c.p,.1,.35)*(1-ramp(c.p,.55,.7)),1.4)},hit(c){for(let i=0;i<8;i++){const a=i*.785,r=(1+2.6*c.t)*c.foe;c.vfx.card(orbit(c.to,r,a),.36*c.foe,i%2?gold:[1,.5,.4],1-c.t,CARD.hex,{normal:[cos(a),0,sin(a)]})}}},
  // The white horse of the snowfields. Where its frost melts, the harvest grows.
  'Glacial Lance':{fly(c){mist(c,foot(c,c.body),2.6*c.k,[.9,.96,1],ramp(c.p,.03,.3)*(1-ramp(c.p,.8,1))*.7,7);wheel(c,add(c.body,UP,1.7*c.k),1.1*c.k,6,.26*c.k,CARD.flake,()=>WHITE,ramp(c.p,.05,.3)*(1-ramp(c.p,.6,.8)),1.6)},hit(c){for(let i=0;i<9;i++){const p=orbit(foot(c),(1.2+1.4*roll(i))*c.foe,i*2.4+c.seed),q=ramp(c.t,.4+.03*i,.7+.03*i)*(1-ramp(c.t,.92,1));if(q>0)c.vfx.card(add(p,UP,.2),.26*c.foe*q,[.5,.9,.55],1,CARD.fern,{seed:i})}}},
  // The black horse runs through the dark, and the souls of the graveyard follow it.
  'Astral Barrage':{fly(c){const q=ramp(c.p,.02,.25)*(1-ramp(c.p,.8,1));mist(c,foot(c,c.body),2.6*c.k,[.24,.14,.42],q*.8,7);for(let i=0;i<6;i++){const a=i*1.05+c.age*.7,p=orbit(foot(c,c.body),1.7*c.k,a,.3*c.k);c.vfx.pipe(p,add(p,UP,.7*c.k),.16*c.k,[.62,.36,1],q,PIPE.fire,i)}}},
  // The pulse of a sun from an age before people, and light from an age after them.
  'Collision Course':{fly(c){sunrise(c,c.body,1.8*c.k,ramp(c.p,.05,.35)*(1-ramp(c.p,.9,1)));plume(c,c.body,c.p,i=>i%2?[1,.45,.25]:[.95,.85,.55],7,2.2*c.k,.24*c.k)},hit(c){slabs(c,c.to,1-ramp(c.t,.6,1),2.1*c.foe,[.55,.4,.32],.12,11);for(let i=0;i<3;i++)c.vfx.card(foot(c),(1.2+i+4*c.t)*c.foe,[1,.6,.25],1-c.t,CARD.ring,{flat:true})}},
  'Electro Drift':{fly(c){const o=foot(c,c.body),q=ramp(c.p,.03,.25);for(let i=0;i<10;i++){const a=i*2.4,r=(.6+2*roll(i))*c.k,x=o[0]+cos(a)*r,z=o[2]+sin(a)*r;c.vfx.card([x,c.ground(x,z)+.08,z],.34*c.k,i%3?[.6,.45,1]:[1,.9,.4],q*(.35+.65*Math.max(0,sin(c.age*7-r*2))),CARD.hex,{flat:true})}},hit(c){for(let i=0;i<9;i++){const a=i*.7,r=(.8+2.6*c.t)*c.foe;c.vfx.gem(add(c.to,[cos(a)*r,sin(i*2)*.7*c.foe,sin(a)*r]),[cos(a),1,sin(a)],.4*c.foe,.15*c.foe,hue(i/9),.8,1-c.t)}}},
  // ---- The common moves get the element they are made of ----
  'Hydro Pump':{hit(c){for(let i=0;i<9;i++){const a=i*.7+c.seed,r=(.6+2.4*c.t)*c.foe,h=Math.max(0,c.t*(1-c.t)*6*c.foe);c.vfx.ball(add(c.to,[cos(a)*r,h-c.t*1.4*c.foe,sin(a)*r]),.17*c.foe*(1-c.t*.6),[.6,.86,1],.9*(1-c.t))}for(let i=0;i<2;i++)c.vfx.card(foot(c),(1+i+3*c.t)*c.foe,[.75,.95,1],1-c.t,CARD.ring,{flat:true})}},
  'Flamethrower':{hit(c){mist(c,add(c.to,UP,c.foe*(.6+c.t)),1.3*c.foe,[.32,.28,.27],(1-c.t)*.55,4)}},
  'Fire Blast':{hit(c){mist(c,add(c.to,UP,c.foe*(.8+1.2*c.t)),1.6*c.foe,[.3,.26,.25],(1-c.t)*.6,5);for(let i=0;i<5;i++){const a=PI/2+i*PI*.4,{right,up}=c.vfx,r=(1+1.8*c.t)*c.foe;c.vfx.pipe(add(add(c.to,right,cos(a)*r*.4),up,sin(a)*r*.4),add(add(c.to,right,cos(a)*r),up,sin(a)*r),.3*c.foe,[1,.5,.15],1-c.t,PIPE.fire,i)}}},
  'Ice Beam':{hit(c){mist(c,foot(c),1.5*c.foe,[.88,.96,1],(1-c.t)*.6,4)}},
  'Blizzard':{hit(c){mist(c,foot(c),2.2*c.foe,[.9,.97,1],(1-c.t)*.7,6)}},
  'Earthquake':{hit(c){lift(c,c.to,sin(c.t*PI),[.5,.4,.32],8,1.8*c.foe,.32*c.foe,1.4*c.foe);mist(c,foot(c),2*c.foe,[.72,.62,.48],(1-c.t)*.6,6)}},
  'Moonblast':{fly(c){moonrise(c,add(c.body,UP,2.2*c.k),1.1*c.k,ramp(c.p,.03,.3)*(1-ramp(c.p,.8,1)))}},
  'Hyper Beam':{hit(c){for(let i=0;i<8;i++)c.spark(near(c,c.to,.4*c.foe),[rnd(c,5),c.random()*4,rnd(c,5)],i&1?WHITE:gold,.12,.5,-4)}},
}
