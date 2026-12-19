import type {Position,Spell,SocialActor} from './social-world'
import {islandPoint} from './shrine'
import type {SkillArt} from './free-skills'
import {clashLight} from './clash-light'
import {lerp,stroke,ring} from './free-skills'

type Side=0|1
type Link={kind?:string;owner:string;from:Position;start:number;caster:string;moveIndex:number}
export type Recoil={kind?:string;from:Position;start:number;force:number}
// Signed distance to the line through the live contact, perpendicular to the shot axis.
export function supportSide(p:Position,hub:Position,left:Position,right:Position,width:number,camera?:{actor:(p:Position)=>Point}):Side|undefined{
  const screen=(v:Position)=>{
    if(camera)return camera.actor(v)
    const at=islandPoint(v.x,v.y,width)
    return {x:at.x,y:at.y-v.z}
  }
  const a=screen(left),b=screen(right),h=screen(hub),s=screen(p)
  const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy)
  if(length<1)return
  const offset=(v:Point)=>((v.x-h.x)*dx+(v.y-h.y)*dy)/length
  if(offset(a)>=0||offset(b)<=0)return
  const d=offset(s)
  if(Math.abs(d)<10||Math.hypot(s.x-h.x,s.y-h.y)<48)return
  return d<0?0:1
}
export class TeamClash{
  teams:[Link[],Link[]]
  readonly finish:number
  private next:number
  private bias=0
  private readonly anchors:[Link,Link]
  point:Position
  constructor(readonly origin:Position,pair:[Spell,Spell],readonly kind:string,readonly start:number,private random:()=>number){
    const link=(s:Spell)=>({kind:s.kind,owner:s.owner,from:s.from,start:start-400,caster:s.caster!,moveIndex:s.moveIndex!})
    this.anchors=[link(pair[0]),link(pair[1])]
    this.teams=[[this.anchors[0]],[this.anchors[1]]]
    this.finish=start+1850+random()*1250
    this.next=random()<.36?start:start+150+random()*500
    this.point={...origin}
  }
  get members(){return this.teams.flat()}
  get leader():Side|undefined{
    const n=this.teams[0].length-this.teams[1].length
    return n===0?undefined:n>0?0:1
  }
  tick(now:number,dt:number,actors:Map<string,SocialActor>,suspended:Set<string>,select:(actor:SocialActor)=>{form:string;index:number;kind?:string;support?:boolean},width=640,camera?:{actor:(p:Position)=>Point}){
    for(const side of [0,1] as const)this.teams[side]=this.teams[side].filter(m=>actors.has(m.owner)&&!suspended.has(m.owner))
    if(this.anchors.some((m,i)=>this.teams[i][0]!==m)){
      this.teams=[[],[]]
      return false
    }
    const sideOf=(p:Position)=>supportSide(p,this.point,this.anchors[0].from,this.anchors[1].from,width,camera)
    const trim=()=>{
      for(const side of [0,1] as const){
        this.teams[side]=this.teams[side].filter((m,i)=>{
          if(i===0||sideOf(m.from)===side)return true
          const actor=actors.get(m.owner)!
          actor.until=now+300
          return false
        })
      }
    }
    trim()
    if(now>=this.next&&now<this.finish-440){
      this.next=now+300+this.random()*410
      const busy=new Set(this.members.map(m=>m.owner))
      const candidates=[...actors.values()].flatMap(a=>{
        if(a.state!=='roam'||suspended.has(a.id)||busy.has(a.id))return []
        const side=sideOf(a)
        return side===undefined?[]:[{a,side}]
      })
      if(candidates.length&&(now===this.start||this.random()<.57)){
        const {a,side}=candidates[Math.floor(this.random()*candidates.length)]
        a.dueling=true
        const move=select(a)
        a.dueling=false
        if(!move.support){
          const from={x:a.x,y:a.y,z:a.z}
          this.teams[side].push({kind:move.kind,owner:a.id,from,start:now,caster:move.form,moveIndex:move.index})
          a.target=this.teams[1-side][0].owner
          a.facing=Math.atan2(this.point.y-a.y,this.point.x-a.x)
          a.next=this.finish+1000+this.random()*2500
        }
      }
    }
    for(const m of this.members){
      const a=actors.get(m.owner)!
      a.state='recover';a.until=Math.max(a.until,this.finish+400)
    }
    const target=Math.max(-.7,Math.min(.7,(this.teams[0].length-this.teams[1].length)*.35))
    this.bias+=(target-this.bias)*(1-Math.exp(-dt/230))
    const to=this.teams[this.bias>0?1:0][0].from
    for(const k of ['x','y','z'] as const)this.point[k]=this.origin[k]+(to[k]-this.origin[k])*Math.abs(this.bias)
    trim()
    return now<this.finish+320
  }
}
type Point={x:number;y:number}
export function drawContest(c:CanvasRenderingContext2D,b:TeamClash,now:number,project:(p:Position)=>Point,artFor:(m:Link)=>SkillArt){
  const hub=project(b.point),release=Math.min(1,Math.max(0,(now-b.finish)/320))
  const [left,right]=b.teams
  const color=(m:Link)=>artFor(m).palette[0]
  c.save()
  const colors=['#6cdcff','#ff9d6c']
  const pressure=Math.min(1,(now-b.start)/230)
  const flare=(p:Point,r:number,hue:string)=>{
    const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r)
    g.addColorStop(0,hue);g.addColorStop(1,'transparent')
    c.fillStyle=g;c.fillRect(p.x-r,p.y-r,2*r,2*r)
  }
  c.globalAlpha=.18*pressure*(1-release)
  c.fillStyle='#071226';c.fillRect(0,0,c.canvas.width,c.canvas.height)
  for(const side of [0,1] as const){
    for(const link of b.teams[side]){
      const from=project(link.from),q=Math.min(1,(now-link.start)/330)
      const art=artFor(link),shade=art.palette[0]
      const team=colors[side],angle=Math.atan2(hub.y-from.y,hub.x-from.x)
      const vx=Math.cos(angle),vy=Math.sin(angle)
      const length=Math.hypot(hub.x-from.x,hub.y-from.y)
      const inset=Math.min(12,length*.25)
      const root={x:from.x+vx*inset,y:from.y+vy*inset}
      const end=lerp(root,hub,q)
      c.globalAlpha=(1-release)*q
      flare(root,26,team)
      ring(c,root,12+2*Math.sin(now*.014),team,.36,1.6,angle+Math.PI/2)
      ring(c,from,31,team,.91,1)
      const primary=link===b.teams[side][0]
      const opacity=q*(1-release)
      c.globalAlpha=.19*opacity
      stroke(c,root,end,14,team)
      c.globalAlpha=opacity
      stroke(c,root,end,primary?4:5,shade)
      if(primary){
        // Preserve the original attack, clipped at the contact instead of continuing through it.
        c.save()
        c.translate(root.x,root.y);c.rotate(angle)
        c.beginPath();c.rect(0,-17,length-inset,34);c.clip()
        c.rotate(-angle);c.translate(-root.x,-root.y)
        c.globalAlpha=.8*opacity
        art.travel({ctx:c,from:root,head:hub,to:hub,q:1,ms:now,
          cue:{body:from,source:root,target:hub,ground:hub.y+28}})
        c.restore()
      }
      stroke(c,root,end,1.6,'#fffef0')
      for(let j=0;j<5;j++){
        const f=((now-link.start)/480+j/5)%1
        stroke(c,lerp(root,end,Math.max(0,f-.055)),lerp(root,end,f),3,j%2?team:'#fff')
      }
      if(q<1)flare(end,18,shade)
      if(release&&b.leader!==undefined&&side!==b.leader){
        const hit=lerp(hub,from,release*release)
        c.globalAlpha=1
        flare(hit,35,colors[b.leader])
        stroke(c,hub,hit,15,colors[b.leader])
        ring(c,hit,18+release*10,colors[b.leader],.38,2,angle+Math.PI/2)
        stroke(c,hub,hit,6,'#fff')
      }
    }
  }
  c.restore()
  c.save();c.globalCompositeOperation='source-over'
  clashLight(c,hub,[lerp(hub,project(left[0].from),.14),lerp(hub,project(right[0].from),.14)],[color(left[0]),color(right[0])],b.kind,release?.36+release*.64:.16+.13*Math.sin(now*.017))
  c.restore()
  c.save();c.translate(hub.x,hub.y)
  for(let j=0;j<4;j++){
    const phase=(now/610+j*.25)%1
    c.globalAlpha=(1-phase)*(1-release)*.84
    ring(c,{x:0,y:0},14+phase*29,colors[j%2],.48,1.6,now*.002+j*1.57)
  }
  c.restore()
}
