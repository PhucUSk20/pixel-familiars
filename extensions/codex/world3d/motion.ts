import {groudonPose} from '../primal-groudon'
import {kyogrePose} from '../primal-kyogre'

export type Motion={
  time:number;stride:number;pace:number;bank:number
  roar:number;charge:number;release:number;hurt:number
  /** 0 on the ground, 1 in full flight. Only pets that do both set it. */
  air?:number
}

/** Drive the original joints with distance travelled, so turns and rests stop the feet. */
export function walkingPose(m:Motion){
  const {time,stride,pace,roar,charge,release,hurt}=m
  const p=groudonPose('walk',stride*1200)
  const call=roar
  p.leftLeg*=pace
  p.rightLeg*=pace
  p.leftLift*=pace
  p.rightLift*=pace
  p.leftArm=p.leftArm*pace+.24*call+.32*charge-.27*release
  p.rightArm=p.rightArm*pace+.18*call+.28*charge-.24*release
  p.tail=p.tail*pace+.09*Math.sin(time*2.6)-.14*charge
  p.head=p.head*pace+.045*Math.sin(time*2)+.24*call-.14*charge+.23*release-.15*hurt
  p.jaw=.53*call+.21*charge+.55*release
  p.angle=p.angle*pace+.05*call-.06*charge+.07*release
  return p
}

/** Sweep the fins out before a strike and tuck them on the downstroke. */
export function swimmingPose(m:Motion){
  const {time,bank,roar,charge,release,hurt}=m
  const p=kyogrePose('swim',time*1320)
  const wave=.6*roar
  const spread=.33*charge-.3*release+.18*wave
  p.y+=4*release-4*charge+roar*2
  p.leftFin+=spread+.16*bank
  p.rightFin-=spread-.16*bank+.16*Math.cos(time*4.092)
  p.tail+=.23*wave-.18*charge+.15*release
  p.head+=.021*Math.cos(time*4.092)+.15*roar+.13*charge-.13*release
  p.jaw=.22*roar+.31*release
  p.angle+=.34*bank+.08*wave+.14*charge-.19*release-.16*hurt
  return p
}
