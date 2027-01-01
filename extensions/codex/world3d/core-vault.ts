import {Builder,hex} from './geometry'
import type {Vec3} from './gl'
export const centre:Vec3=[35,21.5,-5]

/** A processional walk cut into the eastern shoulder. The inlay runs all the way to the landing. */
export function carve(b:Builder,vault:number){
  const ash=hex('#29293b'),blue=hex('#3b435d'),gold=hex('#e5ac5c'),ice=hex('#76fff1'),sun=hex('#fff1ad')
  b.slot=vault
  b.box([35,18.65,3],[10,.7,26],ash)
  b.box([35,25.2,0],[10,.7,20],blue)
  b.box([35,22,-9.8],[10,6,.6],ash)
  for(const s of [-1,1]){
    b.box([35+s*4.85,22,0],[.54,6,20],ash)
    for(let i=0;i<6;i++){
      const z=13.5-i*4
      b.box([35+s*3.96,21.7,z],[.84,5.8,.84],blue,.18*s)
      for(const y of [19.28,24.4])b.box([35+s*3.96,y,z],[1.25,.36,1.25],gold)
      b.box([35+s*3.96,22,z+.46],[.11,2.6,.09],ice,0,1)
    }
    for(let i=0;i<12;i++){
      const z=15-i*2
      const pave=(x:number,w:number,y:number,color:Vec3,glow:number)=>b.quad([x-w,y,z-.98],[x+w,y,z-.98],[x+w,y,z+.98],[x-w,y,z+.98],color,[x,18,z],glow)
      pave(35+s*2,1.98,19.04,i%2?blue:ash,.08)
      pave(35+s*1.65,.045,19.06,gold,.85)
      const x=35+s*1.24
      b.quad([x,19.06,z-.27],[x+.11,19.06,z],[x,19.06,z+.27],[x-.11,19.06,z],ice,[x,18,z],.95)
    }
    b.tube([35+s*4,24.6,13.5],[35,26,13.5],.42,.34,gold,5)
  }
  const [x,y,z]=centre
  for(let j=0;j<2;j++){
    const at=(a:number,r:number):Vec3=>[x+Math.cos(a)*(2+j*.4+r),y+Math.sin(a)*(2+j*.4+r),z+Math.cos(a)*(.8-1.6*j)]
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12,d=a+.25,r=i%3?.055:.13
      b.quad(at(a,-r),at(d,-r),at(d,r),at(a,r),i%3?gold:ice,[x,y,z-3],.91)
    }
  }
  for(const s of [-1,1])b.tube(centre,[x,y+s*1.75,z],.96,0,s===1?sun:ice,6,1)
}
