import {Builder,hex,seeded,type Color} from './geometry'
import type {Vec3} from './gl'

const {sin,cos,PI,min,max}=Math
const TAU=PI*2
/** What the masons of the lost age had: tools for all ruins. */
export const mason=(seed:number)=>new Builder(seeded(seed),.06)
export const shades=(...list:string[])=>list.map(hex)
export const tone=(a:Color,b:Color,t:number)=>a.map((v,i)=>v+(b[i]-v)*t) as Color

/** A piece of a round step, lying flat: from angle to angle, from radius to radius, from height to height. */
export function wedge(b:Builder,[x,y,z]:Vec3,a:number,e:number,r0:number,r1:number,y0:number,y1:number,c:Color,glow=0,cuts=3,under=c){
  const q=(a:number,r:number,h:number):Vec3=>[x+cos(a)*r,y+h,z+sin(a)*r],inside=q((a+e)/2,(r0+r1)/2,(y0+y1)/2)
  for(let i=0;i<cuts;i++){
    const u=a+(e-a)*i/cuts,v=a+(e-a)*(i+1)/cuts
    b.quad(q(u,r1,y0),q(v,r1,y0),q(v,r1,y1),q(u,r1,y1),c,inside,glow);b.quad(q(u,r0,y1),q(v,r0,y1),q(v,r1,y1),q(u,r1,y1),c,inside,glow)
    b.quad(q(u,r0,y0),q(v,r0,y0),q(v,r1,y0),q(u,r1,y0),under,inside,glow);if(r0>.01)b.quad(q(u,r0,y0),q(v,r0,y0),q(v,r0,y1),q(u,r0,y1),c,inside,glow)
  }
  for(const u of [a,e])b.quad(q(u,r0,y0),q(u,r1,y0),q(u,r1,y1),q(u,r0,y1),c,inside,glow)
}
/** A round step of blocks with narrow gaps. */
export function terrace(b:Builder,at:Vec3,r0:number,r1:number,y0:number,y1:number,colors:Color[],blocks:number,turn=0,trim?:Color){
  for(let i=0;i<blocks;i++){
    const a=TAU*i/blocks+turn+.012,e=TAU*(i+1)/blocks+turn-.012
    wedge(b,at,a,e,r0,r1,y0,y1,colors[(i*7+3)%colors.length])
    if(trim)wedge(b,at,a+.01,e-.01,r1-.22,r1+.06,y1-.16,y1+.04,trim,.35)
  }
}
/** A standing ring in the plane of x and y, `d` half its depth. */
export function hoop(b:Builder,[x,y,z]:Vec3,a:number,e:number,r0:number,r1:number,d:number,c:Color,glow=0,cuts=2){
  const q=(a:number,r:number,s:number):Vec3=>[x+cos(a)*r,y+sin(a)*r,z+s],inside=q((a+e)/2,(r0+r1)/2,0)
  for(let i=0;i<cuts;i++){
    const u=a+(e-a)*i/cuts,v=a+(e-a)*(i+1)/cuts
    for(const s of [-d,d])b.quad(q(u,r0,s),q(v,r0,s),q(v,r1,s),q(u,r1,s),c,inside,glow)
    for(const r of [r0,r1])b.quad(q(u,r,-d),q(v,r,-d),q(v,r,d),q(u,r,d),c,inside,glow)
  }
  for(const u of [a,e])b.quad(q(u,r0,-d),q(u,r1,-d),q(u,r1,d),q(u,r0,d),c,inside,glow)
}
/** Land that was torn out of the ground: rough above, splintered below. */
export function rubble(b:Builder,[x,y,z]:Vec3,r:number,deep:number,rock:Color[],random:()=>number,moss?:Color){
  b.tube([x,y-deep*.62,z],[x,y-.3,z],r*.12,r*.86,rock[1],9)
  const n=max(6,Math.round(r*2.1))
  for(let i=0;i<n;i++){
    const a=TAU*i/n+random()*.3,d=r*(.55+.3*random()),h=-.2-random()*deep*.2,s=r*(.26+.12*random())
    b.ellipsoid([x+cos(a)*d,y+h-s*.5,z+sin(a)*d],[s,s*(.9+.5*random()),s],rock[i%rock.length],1,0,.25)
    if(moss&&i%2)b.ellipsoid([x+cos(a)*(d+s*.4),y+h+s*.2,z+sin(a)*(d+s*.4)],[s*.62,s*.24,s*.6],moss,1,0,.2)
    const l=deep*(.4+.6*random())*(1-.35*d/r);b.tube([x+cos(a)*d*.8,y-.6-s*.5,z+sin(a)*d*.8],[x+cos(a)*d*.45,y-.6-l,z+sin(a)*d*.45],s*.62,.03,rock[(i+1)%rock.length],6)
  }
}
/** A cut stone with two points: what every ruin holds its light in. */
export function gem(b:Builder,[x,y,z]:Vec3,r:number,h:number,c:Color,glow:number,sides=6){b.tube([x,y-h,z],[x,y,z],.01,r,c,sides,glow);b.tube([x,y,z],[x,y+h,z],r,.01,c,sides,glow)}
/** A flat shape with an outline, from z0 to z1. The outline is convex and runs once around. */
export function slab(b:Builder,outline:readonly (readonly [number,number])[],z0:number,z1:number,c:Color,{glow=0,inset=0,side=c}:{glow?:number;/** How much smaller the front is, 0..1. */inset?:number;side?:Color}={}){
  const mx=outline.reduce((n,p)=>n+p[0],0)/outline.length,my=outline.reduce((n,p)=>n+p[1],0)/outline.length,inside:Vec3=[mx,my,(z0+z1)/2]
  const back=outline.map(([x,y]):Vec3=>[x,y,z0]),front=outline.map(([x,y]):Vec3=>[x+(mx-x)*inset,y+(my-y)*inset,z1])
  outline.forEach((_,i)=>{const j=(i+1)%outline.length;b.quad(back[i],back[j],front[j],front[i],side,inside,glow);b.triangle(front[i],front[j],[mx,my,z1],c,inside,glow);b.triangle(back[i],back[j],[mx,my,z0],side,inside,glow)})
}
/** A rune of a few strokes on a wall that faces z. */
export function rune(b:Builder,[x,y,z]:Vec3,s:number,key:number,c:Color,w=.06,glow=.85){
  const roll=(i:number)=>{const v=sin((key*13.1+i*7.7)*12.9898)*43758.5;return v-Math.floor(v)},p=(u:number,v:number):Vec3=>[x+u*s,y+v*s,z],bar=(a:Vec3,e:Vec3)=>b.tube(a,e,w,w,c,4,glow)
  const u=(roll(1)-.5)*.8;bar(p(u,-1),p(u,1))
  bar(p(-.6,roll(2)*1.4-.7),p(.6,roll(3)*1.4-.7));if(roll(4)>.4)bar(p(-.55,roll(5)*1.6-.8),p(.1,roll(6)*1.6-.8));if(roll(7)>.45)bar(p(.55,roll(8)*1.6-.8),p(0,roll(9)*1.6-.8))
}
/** One link of a chain along y, 0.62 long inside. */
export function chainLink(){
  const b=new Builder(seeded(5),.05),iron=hex('#e2dcef'),n=10,at=(i:number):Vec3=>{const a=TAU*i/n;return [cos(a)*.21,sin(a)*.4,0]}
  for(let i=0;i<n;i++)b.tube(at(i),at(i+1),.085,.085,iron,5)
  return b
}
export const lerp=(a:number,b:number,t:number)=>a+(b-a)*max(0,min(1,t))
