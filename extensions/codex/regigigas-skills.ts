import type {ArenaMove} from './arena-repertoire'
import {MOVE_DATA,type RecordedMove} from './arena-move-data'
import {lerp,orb,ring,stroke,type Point,type SkillArt} from './free-skills'

type Pen=CanvasRenderingContext2D
const {PI,cos,sin,min,max}=Math
const gold='#ffcb39',white='#fffde1'
const grip:RecordedMove={name:'Crush Grip',type:'normal',category:2,power:0,target:10,priority:0,flags:[1,4,7],hits:1,heal:0}
const origin={x:0,y:0}

// The supplied loop faces left. Separate the two forearms at their cuffs,
// keeping both feet on the ground while winding up and thrusting forward.
let arms:{path:Path2D;x:number;y:number}[]|undefined
function makeArms(){return [
  {path:new Path2D('M8 54 L31 54 L42 63 L38 81 L32 86 L8 86Z'),x:37,y:62},
  {path:new Path2D('M78 61 L98 56 L113 65 L108 83 L98 91 L79 86Z'),x:98,y:60}
]}
export function titanPose(c:Pen,image:HTMLImageElement,sx:number,sy:number,charge:number,age?:number){
  arms??=makeArms()
  const throwPhase=age===undefined?0:min(1,age/360)
  const wind=age===undefined?charge:max(0,1-age/130)
  const thrust=sin(PI*throwPhase)
  const frame=()=>c.drawImage(image,sx,sy,128,128,0,0,128,128)
  c.save()
  c.imageSmoothingEnabled=false
  c.translate(64,104);c.rotate(.13*wind-.2*thrust);c.translate(-64,-104)
  frame()
  for(const arm of arms){
    c.save();c.clip(arm.path);c.clearRect(0,0,128,128);c.restore()
  }
  for(const [i,arm] of arms.entries()){
    c.save()
    c.translate(arm.x,arm.y)
    c.rotate((i?1.04:1.42)*wind+(.85+i*.25)*thrust)
    c.translate(-arm.x,-arm.y)
    c.clip(arm.path);frame();c.restore()
  }
  c.restore()
}

function glow(c:Pen,p:Point,r:number,color:string){
  const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r)
  g.addColorStop(0,white);g.addColorStop(.24,color+'ba');g.addColorStop(1,color+'00')
  c.fillStyle=g;c.fillRect(p.x-r,p.y-r,r*2,r*2)
}
function spike(c:Pen,x:number,y:number,dx:number,dy:number,w:number,color:string){
  const n=w/(Math.hypot(dx,dy)||1)
  c.fillStyle=color;c.beginPath();c.moveTo(x-dy*n,y+dx*n)
  c.lineTo(x+dx,y+dy);c.lineTo(x+dy*n,y-dx*n);c.fill()
}

// Three curved fingers on each side converge on the victim, then release.
function clasp(c:Pen,p:Point,gap:number,opacity:number){
  c.save();c.translate(p.x,p.y);c.globalCompositeOperation='source-over'
  c.globalAlpha=opacity
  for(const side of [-1,1]){
    c.save();c.scale(side,1);c.translate(gap,0)
    for(let j=-1;j<=1;j++){
      c.beginPath();c.moveTo(24,9*j)
      c.bezierCurveTo(13,17*j,0,21*j,-9,13*j)
      for(const [tint,width] of [['#ff7b2859',14],[gold,7],[white,4]] as const){
        c.strokeStyle=tint;c.lineCap='round';c.lineWidth=width;c.stroke()
      }
    }
    c.restore()
  }
  c.restore()
}

function titan(data:RecordedMove,color:string,rim:string):ArenaMove{
  const crush=data===grip,beam=data.name==='Hyper Beam',hammer=data.name==='Hammer Arm'
  const slam=data.name==='Heavy Slam'
  const art:SkillArt={
    palette:[color,rim,white],beam,
    charge(c,p,q,ms){
      c.save();c.globalCompositeOperation='lighter'
      glow(c,p,12+q*34,rim)
      for(let i=0;i<22;i++){
        const a=i*2.4+ms*.002,r=6+((i*.39+1-q)%1)*39
        spike(c,p.x+r*cos(a),p.y+r*sin(a),-cos(a)*r*.45,-sin(a)*r*.45,1.4,i%3?color:white)
      }
      orb(c,p,3+q*10,white,color)
      c.restore()
    },
    travel({ctx:c,head,from,to,q,ms}){
      const angle=Math.atan2(to.y-from.y,to.x-from.x)
      const height=hammer?71:slam?88:0
      const path=(u:number)=>{
        const p=lerp(from,head,u)
        p.y-=height*sin(PI*q*u)
        return p
      }
      const core=path(1)
      c.save()
      if(beam){
        for(const [w,tint] of [[31,'#ff6e252e'],[17,'#ff9227a8'],[10,color],[5,white]] as const)
          stroke(c,from,head,w,tint)
        glow(c,from,36,color)
      }
      c.globalCompositeOperation='lighter'
      const length=Math.hypot(head.x-from.x,head.y-from.y)
      const span=beam?1:min(1,125/max(1,length))
      for(let i=0;i<26;i++){
        const f=(i*.618+ms*.0016)%1
        const a=i*2.4+ms*.009+f*6
        const p=path(1-f*span),b=path(max(0,1-(f+.16)*span))
        const off=(9+f*15)*sin(a)
        const x=p.x-sin(angle)*off,y=p.y+cos(angle)*off
        c.globalAlpha=(1-f)*.84
        spike(c,x,y,b.x-x-off*sin(angle)*1.4,b.y-y+off*cos(angle)*1.4,i%4?2:5,i%3?rim:color)
      }
      c.globalAlpha=1
      glow(c,core,43+sin(ms*.03)*4,rim)
      if(crush){
        clasp(c,to,12+49*(1-min(1,q/.92)**3),min(1,q*2))
        const gap=12+26*(1-q)
        for(const side of [-1,1]){
          c.save();c.translate(core.x,core.y);c.rotate(angle+side*PI/2)
          for(let j=-1;j<=1;j++){
            c.beginPath();c.moveTo(-20,gap+j*4)
            c.quadraticCurveTo(0,gap+14+j*4,23,gap-6+j*4)
            c.strokeStyle=j?color:white;c.lineWidth=j?2:4;c.stroke()
          }
          c.restore()
        }
      }else if(slam||hammer){
        ring(c,head,29-16*q,color,.32,2)
        for(let j=-2;j<=2;j++)spike(c,core.x+j*5,core.y,0,-33+6*Math.abs(j),4,color)
      }else{
        for(let j=0;j<4;j++){
          const f=(j/4+ms*.002)%1
          ring(c,path(1-f*span),9+f*17,j%2?color:rim,.38,2,angle+PI/2)
        }
      }
      orb(c,core,beam?10:15,white,color)
      c.restore()
    },
    impact(c,p,f){
      if(crush&&f<.4)clasp(c,p,10+f*68,1-f/.4)
      c.save();c.translate(p.x,p.y+14);c.scale(.55,.55)
      const fade=(1-f)**2,burst=min(1,f*6),width=crush?62:46
      c.globalCompositeOperation='lighter'
      c.globalAlpha=fade
      glow(c,origin,90*burst+22,rim)
      for(let i=0;i<3;i++){
        const radius=10+Math.sqrt(f)*(75+i*17)
        ring(c,origin,radius,i===1?white:color,.34,1+3*fade)
      }
      // A fan of split columns erupts from the crushed ground, then breaks into embers.
      for(let i=0;i<23;i++){
        const u=sin(i*47),x=u*width*burst
        const h=(crush?154:slam?82:110)*(.65+.32*cos(i*6.8))*(1-f)
        const dx=u*h*(hammer ? .75 : .34)+12*cos(i*13)
        c.globalAlpha=fade*(.6+.4*cos(i+f*19))
        spike(c,x,0,dx,-h,9,rim)
        spike(c,x,0,dx,-h,4,color)
        spike(c,x,0,dx,-h*.85,1.6,white)
      }
      for(let i=0;i<37;i++){
        const a=i*2.4,d=(22+i%7*12)*burst
        const x=cos(a)*d,y=sin(a)*d*.4-155*f*(1-f)*(1+i%3*.44)
        c.globalAlpha=(1-f)*(.7+.3*sin(i+f*27))
        spike(c,x,y,-7*cos(a),13-22*f,1+i%3,i%3?color:white)
      }
      c.restore()
    }
  }
  return {name:data.name,art,data,rush:false}
}
export const regigigasMoves=[titan(grip,gold,'#ff8629'),titan(MOVE_DATA[359],'#ffb847','#ff4528'),
  titan(MOVE_DATA[484],'#94edff','#347aff'),titan(MOVE_DATA[416],'#ffbc46','#ad52fc'),titan(MOVE_DATA[63],gold,'#ff5424')]
