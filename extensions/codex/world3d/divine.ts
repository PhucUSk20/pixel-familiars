import type {Vec3} from './gl'
import {CARD,PIPE,TAPER,Vfx} from './vfx'
import {round,stepAt,turnAt} from './altar'
import type {World} from './world'
const {sin,cos,PI,min,max}=Math
const fract=(v:number)=>v-Math.floor(v),roll=(i:number)=>fract(sin(i*91.7+3.1)*43758.5453)
const DAY:Vec3=[1,.9,.62],NIGHT:Vec3=[.72,.82,1],WHITE:Vec3=[1,1,1],GOLD:Vec3=[1,.84,.46]
/** How high the light comes from. */
const SKY=24
/**
 * What tells that gods live here. It is made of light alone, so nothing takes up room on the land:
 * shafts of sun or moon that wander over the map, feathers that drift down in them, and around the mountain a halo and clouds.
 */
export class Divine {
  readonly vfx=new Vfx()
  /** 0..1, how clear the sky is. */
  private clear=0
  update(world:World,dt:number){
    const {vfx}=this,{stage}=world.effects,{place,time,skies}=world
    vfx.begin(time);vfx.right=stage.vfx.right;vfx.up=stage.vfx.up;vfx.eye=stage.vfx.eye
    const dim=skies.dim(place.dusk(time)),{rain,gloom,storm,dark}=skies.now,open=max(0,1-rain*1.4-gloom-storm-dark*1.3)
    this.clear+=(open-this.clear)*min(1,dt*.7)
    const tone=DAY.map((v,i)=>v+(NIGHT[i]-v)*dim) as Vec3,k=this.clear
    if(k>.03)this.shafts(world,tone,k*(.8+.2*dim))
    this.mountain(world,tone,dim)
  }
  /** Shafts of light through the clouds. Each opens, moves on slowly and closes, and another one opens somewhere else. */
  private shafts(world:World,tone:Vec3,k:number){
    const {vfx}=this,{place,time}=world,n=max(3,min(7,Math.round(place.radius/6)))
    for(let i=0;i<n;i++){
      const v=time/(26+7*roll(i))+roll(i+20),turn=Math.floor(v),u=v-turn,a=(i*2.4+turn*1.9)%(PI*2),r=place.radius*(.18+.62*roll(i*7+turn)),x=cos(a+u*.12)*r,z=sin(a+u*.12)*r
      const y=place.surface(x,z),show=sin(u*PI)**1.3*k,wide=1.1+1.7*roll(i+turn*3)
      if(show<.03)continue
      const foot:Vec3=[x,y+.05,z],top:Vec3=[x-7.5,y+SKY,z-6]
      vfx.pipe(foot,top,wide,tone,.26*show,PIPE.shaft,i);vfx.pipe(top,foot,wide*.55,WHITE,.16*show,PIPE.shaft,i+9)
      vfx.card(foot,wide*1.7,tone,.2*show,CARD.glow,{flat:true})
      for(let j=0;j<2;j++){const q=fract(time*.055+j/2+roll(i+j)),w=time*.5+i+j*3,p:Vec3=[x+cos(w)*wide*.7-7.5*(1-q)*.35,y+.3+(1-q)*8,z+sin(w)*wide*.7-6*(1-q)*.35];vfx.card(p,.15,j?WHITE:tone,.8*sin(q*PI)*show,CARD.feather,{spin:.8*sin(time*.9+i+j),seed:i+j})}
    }
  }
  private mountain(world:World,tone:Vec3,dim:number){
    const at=world.place.temple
    if(!at)return
    const {vfx}=this,{time}=world,{shine}=world.bell,k=at.peak,s=at.size,base=at.top-k.high,heart:Vec3=[at.x,at.y-.72*s,at.z],power=.7+.25*dim-.2*shine-.35*world.magic.open
    // The halo stands behind the circles from wherever one looks: two thin circles and rays between them, long and short.
    const back:Vec3=[heart[0]-vfx.eye[0]*1.1*s,heart[1]-vfx.eye[1]*1.1*s,heart[2]-vfx.eye[2]*1.1*s],breath=1+.025*sin(time*.9),{right:u,up:v}=vfx
    vfx.card(back,1.62*s*breath,GOLD,.85*power,CARD.ring);vfx.card(back,2.3*s*breath,GOLD,.42*power,CARD.ring);vfx.card(back,2.9*s,tone,.5*power,CARD.glow)
    for(let i=0;i<24;i++){
      const a=i/24*PI*2+time*.035,long=(i%3?i%3===1?2.35:2.15:2.95)*s*(breath+.03*sin(time*1.3+i*2)),p=(r:number):Vec3=>[back[0]+(u[0]*cos(a)+v[0]*sin(a))*r,back[1]+(u[1]*cos(a)+v[1]*sin(a))*r,back[2]+(u[2]*cos(a)+v[2]*sin(a))*r]
      vfx.pipe(p(long),p(1.5*s),(i%3?.03:.055)*s,i%3?GOLD:WHITE,(i%3?.55:.8)*min(1,power),PIPE.beam+TAPER,i)
    }
    // Light falls from the sky on the altar, by day and by night.
    const floor:Vec3=[at.x,at.top+.04,at.z],sky:Vec3=[at.x,at.top+SKY,at.z]
    vfx.pipe(sky,floor,at.wide*.95,tone,.22*power,PIPE.shaft);vfx.pipe(floor,sky,at.wide*.6,GOLD,.17*power,PIPE.shaft,3)
    // Its foot stands in clouds, and a thin wreath of them hangs around the top.
    for(let i=0;i<11;i++){const a=i/11*PI*2+time*.02,r=k.wide+.75+.35*roll(i),p:Vec3=[at.x+cos(a)*r,base+.35+.3*roll(i+4)+.07*sin(time*.4+i),at.z+sin(a)*r];vfx.card(p,(.95+.5*roll(i+8))*s*.8,[.97,.96,1],.42*(1-.35*dim),CARD.mist,{seed:i*3,wide:1.7})}
    for(let i=0;i<6;i++){const a=i/6*PI*2-time*.03,r=k.flat+1.7*s;vfx.card([at.x+cos(a)*r,at.top-.75*s+.15*sin(time*.3+i*2),at.z+sin(a)*r],.72*s,[1,.98,.94],.34*(1-.3*dim),CARD.mist,{seed:i*5+40,wide:2})}
    // Sparks of gold climb the stair, so the way up can be seen from afar.
    const all=round(k),n=k.size>1?12:7
    for(let i=0;i<n;i++){const q=fract(time*.03+i/n),m=q*all,st=stepAt(k,Math.floor(m)),a=at.door+turnAt(m+.5),r=st.out-.06;vfx.card([at.x+cos(a)*r,base+st.y+.16+.05*sin(time*2+i),at.z+sin(a)*r],.2,GOLD,.9*sin(q*PI)**.5*min(1,power),CARD.glow)}
  }
}
