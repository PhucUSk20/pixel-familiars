import type {Vec3} from './gl'

const {sin,cos,min,max,hypot,exp,PI}=Math
const unit=(v:Vec3,fallback:Vec3=[0,0,1]):Vec3=>{const l=hypot(...v);return l>1e-6?[v[0]/l,v[1]/l,v[2]/l]:fallback}
const add=(a:Vec3,b:Vec3,k=1):Vec3=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
const dot=(a:Vec3,b:Vec3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a:Vec3,b:Vec3):Vec3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const NODES=34,HOLD=6
/** The most one link may turn from the next, in radians: the tightest curl is a round ring of about half the body. */
const BEND=.36
/** `way`, brought within an angle of `near`. */
const supple=(way:Vec3,near:Vec3,angle=BEND):Vec3=>{
  const c=max(-1,min(1,dot(way,near)))
  if(c>=cos(angle))return way
  const off=unit(add(way,near,-c),cross(near,[0,1,0]))
  return add([near[0]*cos(angle),near[1]*cos(angle),near[2]*cos(angle)],off,sin(angle))
}

/**
 * A long body that flies head first. The head is steered; every link behind it is pulled
 * along the way the head took, so turns, climbs and loops travel down to the tail.
 * Index 0 is the snout. Nothing here needs a GPU, so tests can run it.
 */
export class Serpent {
  /** The body as shown, with the swimming wave added. */
  readonly body:Vec3[]
  readonly ups:Vec3[]
  /** A smooth box around the body, for the camera. */
  centre:Vec3
  across=1
  tall=1
  private links:Vec3[]
  private ways:Vec3[]=[]
  private phase=0
  private orbit=0
  private trick?:{t:number;roll:boolean}
  private rest=5
  private height?:number
  private coil=0
  constructor(head:Vec3,yaw:number,private length:number,private random:()=>number){
    const seg=length/(NODES-1),back:Vec3=[-sin(yaw),0,-cos(yaw)]
    this.links=Array.from({length:NODES},(_,i)=>add(head,back,i*seg))
    this.body=this.links.map(p=>[...p] as Vec3)
    this.ups=this.links.map(()=>[0,1,0] as Vec3)
    this.centre=[...this.links[NODES>>1]]
  }
  /** Lay the body out again behind another starting point. */
  lay(head:Vec3,yaw:number){
    const back:Vec3=[-sin(yaw),0,-cos(yaw)],seg=this.length/(NODES-1)
    for(let i=0;i<NODES;i++){this.links[i]=add(head,back,i*seg);this.body[i]=[...this.links[i]];this.ups[i]=[0,1,0]}
    this.ways=[];this.centre=[...this.links[NODES>>1]];this.height=head[1];this.trick=undefined
  }
  /** Start a loop in the air. */
  play(){this.trick??={t:0,roll:this.random()<.5}}
  get looping(){return !!this.trick}

  step(dt:number,guide:Vec3,yaw:number,length:number,m:{pace:number;charge:number;release:number;roar:number;/** With a rider it flies calmly: no loops, no circles. */rein?:unknown},aim:Vec3|undefined,floor:(x:number,z:number)=>number,diving=false){
    this.length=length
    const calm=(1-min(1,m.pace*1.15))*(m.rein?.12:1),forward:Vec3=[sin(yaw),0,cos(yaw)],side:Vec3=[cos(yaw),0,-sin(yaw)]
    this.phase+=dt*(1.5+1.5*m.pace)
    this.orbit+=dt*1.45
    if(!m.rein)this.rest-=dt
    if(this.rest<0&&m.pace>.6&&m.charge<.05&&!diving){this.play();this.rest=8+this.random()*8}
    // On the way it weaves; without a destination it circles, so the body never hangs still.
    let head=add(guide,side,length*(m.rein?.035:.12)*sin(this.phase)*(1-calm))
    const r=length*.2*calm
    head=add(head,[cos(this.orbit)*r,length*(.08*sin(this.phase*.83)+.035*calm*sin(this.orbit*.6)),sin(this.orbit)*r])
    // It corkscrews up into the sky and then falls straight on its goal.
    const rise=(guide[1]-(this.height??guide[1]))/max(dt,1e-3)
    this.height=guide[1]
    this.coil+=((diving&&rise>-length*.15?1:0)-this.coil)*min(1,dt*(diving?7:3))
    if(diving){
      const turn=this.orbit*4.2,wide=length*.2*this.coil
      head=add(guide,[cos(turn)*wide,0,sin(turn)*wide]);this.trick=undefined
    }
    if(this.trick){
      this.trick.t+=dt/2.9
      const t=min(1,this.trick.t),a=t*PI*2-sin(t*PI*2)*.35,R=length*.15
      head=add(head,this.trick.roll?side:forward,sin(a)*R)
      head[1]+=(1-cos(a))*R
      if(t>=1)this.trick=undefined
    }
    head=add(head,aim??forward,length*.1*m.release*(1-m.release)*4)
    head[1]=max(head[1],floor(head[0],head[2])+length*.07)

    const {links}=this,seg=length/(NODES-1)
    if(!diving&&hypot(...add(head,links[0],-1))>length*2){
      // Moved to another place: lay the body out again.
      links.forEach((_,i)=>{links[i]=add(head,forward,-i*seg)})
    }
    // Cap the speed of the head, so a sudden change of plan still draws a curve.
    const leap=add(head,links[0],-1),far=hypot(...leap),reach=length*(diving?3.4:1.1)*dt
    links[0]=far>reach?add(links[0],leap,reach/far):head
    for(let i=1;i<NODES;i++){
      const pull=unit(add(links[i],links[i-1],-1),[-forward[0],0,-forward[2]])
      links[i]=add(links[i-1],pull,seg)
      const low=floor(links[i][0],links[i][2])+length*.085
      if(links[i][1]<low)links[i][1]+=(low-links[i][1])*min(1,dt*12)
    }
    this.show(dt,seg,m,floor,aim)
  }

  private show(dt:number,seg:number,m:{pace:number;charge:number;release:number;roar:number},floor:(x:number,z:number)=>number,aim?:Vec3){
    const {links,body,ups}=this,ways:Vec3[]=[]
    const raw=links.slice(1).map((p,i)=>unit(add(links[i],p,-1)))
    // Spread sharp corners over their neighbours: a spine bends, it does not fold.
    for(let pass=0;pass<9;pass++){
      const old=raw.map(v=>[...v] as Vec3)
      for(let i=1;i+1<raw.length;i++)raw[i]=unit(add(add(old[i],old[i-1],.5),old[i+1],.5),old[i])
    }
    const stare=min(1,m.charge+m.release*1.4)*.9
    for(let i=0;i<NODES-1;i++){
      let way=raw[i]
      // Keep each link's own up direction: a loop turns the belly to the sky without a twist.
      let up=unit(add(ups[i],way,-dot(ups[i],way)),[0,1,0])
      const level:Vec3=[0,1,0],flat=unit(add(level,way,-way[1]),up)
      up=unit(add(up,flat,(1-Math.abs(way[1]))*min(.5,dt*2.2)),up)
      up=unit(add(up,way,-dot(up,way)),up)
      ups[i]=up
      const right=cross(up,way),k=i/(NODES-1),strength=.14+.3*k
      const wave=this.phase*1.9-k*8.6
      way=unit(add(add(way,right,strength*sin(wave)),up,strength*.55*sin(wave*.77+1.3)))
      if(aim&&i<HOLD)way=unit(add(way.map(v=>v*(1-stare*(1-i/HOLD))) as Vec3,aim,stare*(1-i/HOLD)),way)
      // A sudden change of plan swings the neck around; it never snaps to the other side.
      if(dt&&this.ways[i])way=supple(way,this.ways[i],min(1.5,dt*9))
      ways.push(way)
    }
    for(let i=HOLD-1;i>=0;i--)ways[i]=supple(ways[i],ways[i+1])
    for(let i=HOLD+1;i<ways.length;i++)ways[i]=supple(ways[i],ways[i-1])
    this.ways=ways
    ups[NODES-1]=ups[NODES-2]
    body[HOLD]=[...links[HOLD]]
    // Looking down at a foe must not push the snout into a hill: raise the neck until it is clear.
    for(let tries=0;;tries++){
      let low=0
      for(let i=HOLD-1;i>=0;i--){body[i]=add(body[i+1],ways[i],seg);low=max(low,floor(body[i][0],body[i][2])+this.length*.03-body[i][1])}
      if(!low||tries>7)break
      for(let i=HOLD-1;i>=0;i--)ways[i]=supple(unit(add(ways[i],[0,1,0],.16)),ways[i+1])
    }
    for(let i=HOLD+1;i<NODES;i++){
      let next=add(body[i-1],ways[i-1],-seg)
      // The same for the rest of the body: it slides over the ground, never through it.
      const low=floor(next[0],next[2])+this.length*.04-next[1]
      if(low>0){
        const tilt=add(ways[i-1],[0,-1,0],min(.5,low/seg*.5))
        ways[i-1]=i>HOLD+1?supple(unit(tilt),ways[i-2]):unit(tilt);next=add(body[i-1],ways[i-1],-seg)
      }
      body[i]=next
    }
    const low:Vec3=[1e9,1e9,1e9],high:Vec3=[-1e9,-1e9,-1e9]
    for(const p of body)for(let a=0;a<3;a++){low[a]=min(low[a],p[a]);high[a]=max(high[a],p[a])}
    const ease=dt?1-exp(-dt*2.4):1
    for(let a=0;a<3;a++)this.centre[a]+=((low[a]+high[a])/2-this.centre[a])*ease
    this.across+=(hypot(high[0]-low[0],high[2]-low[2])*1.1-this.across)*ease
    this.tall+=(high[1]-low[1]+this.length*.12-this.tall)*ease
  }
  private between(list:Vec3[],s:number):Vec3{
    const v=max(0,min(NODES-1.0001,s*(NODES-1))),i=Math.floor(v),t=v-i
    return add([list[i][0]*(1-t),list[i][1]*(1-t),list[i][2]*(1-t)],list[i+1],t)
  }
  /** A point on the body: 0 is the snout and 1 the tip of the tail. Past the tip it goes straight on. */
  at(s:number):Vec3{
    if(s<=1)return this.between(this.body,s)
    const end=this.body[NODES-1],before=this.body[NODES-2]
    return add(end,add(end,before,-1),(s-1)*(NODES-1))
  }
  up(s:number){return unit(this.between(this.ups,min(1,s)),[0,1,0])}
}
