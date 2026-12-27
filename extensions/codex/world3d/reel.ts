import type {Vec3} from './gl'
import {CARD,add,mix,unit,type Vfx} from './vfx'

const {sin,cos,exp,max,min,hypot}=Math
/** How fast a body swings when it is hit, and how soon it stands still again. */
const RATE=6.4,CALM=.34,MOST=.5
/** The light of a blow lasts this long, in seconds. */
const LIGHT=1.15
export type Blow={t:number;/** The way it pushes, over the ground. */way:[number,number];color:Vec3;power:number;seed:number}

/** What a blow does to a body: it is bent away from it, swings back and forth on its feet, and comes to rest. Nothing jumps from one frame to the next. */
export class Reel {
  /** Forward and to its right, in radians. */
  readonly lean:[number,number]=[0,0]
  private readonly speed:[number,number]=[0,0]
  blow?:Blow
  /** `yaw` is where the body looks, `mass` how large it is: big ones lean less far. */
  hit(way:[number,number],yaw:number,mass:number,power:number,color:Vec3){
    // Several parts of the same move count as one blow.
    if(this.blow&&this.blow.t<.22)return false
    const l=hypot(...way)||1,u=way[0]/l,v=way[1]/l,ahead=u*sin(yaw)+v*cos(yaw),left=u*cos(yaw)-v*sin(yaw),k=3.7*power/(.8+.2*mass)
    this.speed[0]+=ahead*k;this.speed[1]-=left*k
    this.blow={t:0,way:[u,v],color,power,seed:(this.blow?.seed??3)+7.3}
    return true
  }
  step(dt:number){
    for(let left=dt;left>1e-6;left-=1/90){
      const h=min(left,1/90)
      for(const i of [0,1] as const){
        this.speed[i]+=(-RATE*RATE*this.lean[i]-2*CALM*RATE*this.speed[i])*h;this.lean[i]+=this.speed[i]*h
        if(Math.abs(this.lean[i])>MOST){this.lean[i]=Math.sign(this.lean[i])*MOST;this.speed[i]*=.5}
      }
    }
    if(this.blow&&(this.blow.t+=dt)>LIGHT+.5)this.blow=undefined
  }
  /** 0..1, white light on the whole body right after the blow. */
  get flash(){const t=this.blow?.t??9;return t<.07?t/.07:exp(-(t-.07)*7)}
  /** 0..1, the colour of the move that stays on the body for a moment longer. */
  get stain(){const t=this.blow?.t??9;return t<LIGHT?min(1,t/.1)*(1-t/LIGHT)**1.4:0}
}
/** What the viewer sees of a blow on the body: glass cracks in the air where it struck, light runs over the body, and dust is thrown up behind the feet. */
export function strike(v:Vfx,{t,way,color,power,seed}:Blow,at:Vec3,size:[wide:number,high:number],foot?:Vec3){
  const [wide,high]=size,r=min(3.4,max(.5,.5*wide+.35*high)),front=add(add(at,[-way[0]*wide*.55,.08*high,-way[1]*wide*.55]),v.eye,.35*r)
  const crack=min(1,t/.13),fade=max(0,1-t/.75),white:Vec3=[1,1,1]
  if(fade>0){
    v.card(front,1.25*r*power,mix(color,white,.6),fade**.7,CARD.shatter,{t:.25+.75*crack,seed})
    if(t<.3)v.card(front,(1+1.6*t/.3)*r*power,white,(1-t/.3)**2,CARD.star,{spin:seed})
    // Chips fly the way the blow went.
    for(let i=0;i<9;i++){const a=i*2.4+seed,q=1-(1-min(1,t/.75))**2,o=add(front,[(way[0]*1.5+cos(a)*.8)*q*r,(.5+.6*sin(i*3.1))*q*r-.9*t*t*r,(way[1]*1.5+sin(a)*.8)*q*r]);v.gem(o,unit([sin(t*5+i),cos(t*4+i),sin(a)]),.24*r*fade,.12*r*fade,i%3?color:white,.7,fade,.2)}
  }
  if(foot&&t<.95){
    const q=1-(1-t/.95)**2
    v.card(foot,(.55*wide+.5)*(.8+1.1*q),color,.7*(1-q),CARD.ring,{flat:true})
    for(let i=0;i<7;i++){const a=Math.atan2(way[1],way[0])+(i-3)*.42,d=wide*.4+(.5+1.3*q)*(.7+.1*(i%3))*r*.7;v.card([foot[0]+cos(a)*d,foot[1]+.12+.35*q*(1+i%2)*.6,foot[2]+sin(a)*d],(.2+.45*q)*r*.7,[.78,.73,.66],.42*(1-q),CARD.mist,{seed:i+seed})}
  }
}
