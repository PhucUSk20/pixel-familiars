import type {Slot} from '../spark-glb'
import type {Vec3} from './gl'

const {sin,cos,max,min,atan2,hypot,exp,PI}=Math
/** In the story its body only floats there, coiled and still. All it uses is the hand with five fingers at its end. */
export const HANDED:Slot='Eternamax Eternatus'
/** Measures of that body, as shares of its length: the elbow, the way to the wrist and the way to the light in the palm. */
const ELBOW:Vec3=[.1,-.125,.035],FORE=.124,HAND=.195,TIPS=.075
/** How much of a turn the forearm takes. The wrist does the rest. */
export const SHARE=.3
/** How far the hand can turn aside, down and up. */
const ASIDE=1.15,DOWN=1.15,UPWARD=.7
export type Palm={yaw:number;pitch:number}
type Body={origin:Vec3;yaw:number;length:number}
const wrap=(a:number)=>atan2(sin(a),cos(a))
const ahead=(yaw:number,pitch:number):Vec3=>[sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)]
const elbow=({origin:[x,y,z],yaw,length}:Body):Vec3=>{const [a,b,c]=ELBOW,s=sin(yaw),k=cos(yaw);return [x+(a*k+c*s)*length,y+b*length,z+(c*k-a*s)*length]}
/** The place where the light gathers between the fingers. */
export function palmAt(body:Body,{yaw,pitch}:Palm):Vec3{
  const e=elbow(body),a=ahead(body.yaw+yaw*SHARE,pitch*SHARE),b=ahead(body.yaw+yaw,pitch),l=body.length
  return e.map((v,i)=>v+(a[i]*FORE+b[i]*HAND)*l) as Vec3
}
/** The five fingertips. */
export function fingertips(body:Body,palm:Palm):Vec3[]{
  const at=palmAt(body,palm),yaw=body.yaw+palm.yaw,side:Vec3=[cos(yaw),0,-sin(yaw)],d=ahead(yaw,palm.pitch),up:Vec3=[d[1]*side[2]-d[2]*side[1],d[2]*side[0]-d[0]*side[2],d[0]*side[1]-d[1]*side[0]]
  return [0,1,2,3,4].map(i=>{const a=PI/2+i*PI*.4,r=TIPS*body.length;return at.map((v,j)=>v+(side[j]*cos(a)+up[j]*sin(a))*r) as Vec3})
}
/** Turns the hand towards something, softly. Without a target it wanders a little. */
export function reachOut(palm:Palm,body:Body,to:Vec3|undefined,time:number,dt:number){
  let yaw=.16*sin(time*.31),pitch=.1*sin(time*.23+1)
  if(to){
    const [x,y,z]=elbow(body),u=to[0]-x,v=to[1]-y,w=to[2]-z
    yaw=max(-ASIDE,min(ASIDE,wrap(atan2(u,w)-body.yaw)));pitch=max(-DOWN,min(UPWARD,atan2(v,max(.5,hypot(u,w)))))
  }
  const ease=1-exp(-dt*(to?4.2:1.4))
  palm.yaw+=(yaw-palm.yaw)*ease;palm.pitch+=(pitch-palm.pitch)*ease
}
