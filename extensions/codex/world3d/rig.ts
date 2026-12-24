import type {Vec3} from './gl'
import {walkingPose,swimmingPose,type Motion} from './motion'

export const petVertex=`
in vec3 position;in vec4 normal;in vec4 color;in float slot;
in vec3 blend;
uniform mat4 view,bones[23];
out vec3 rest; flat out int jointId;
out vec3 world;out vec3 facing;out vec4 tint;
void main(){
  rest=position; jointId=int(slot);
  mat4 bone=bones[jointId];
  // Blend the wrist and tail joints over their attachment, including the markings.
  if(slot==3.||slot==4.){
    float w=smoothstep(1.1,2.55,abs(position.x));
    bone=bone*(1.-w)+bones[int(slot)+5]*w;
  }else if(slot==5.){
    float w=smoothstep(1.5,2.8,-position.z);
    bone=bone*(1.-w)+bones[10]*w;
  }
  // Six independent ribbons. The tips follow the roots with a delayed wave.
  if(slot>=17.){
    int root=jointId<19?jointId-14:jointId-6;
    float follow=smoothstep(.49,2.47,-position.z);
    bone=bones[root]*(1.-follow)+bone*follow;
  }
  if(blend.y>.5){
    mat4 torso=bones[0]*(1.-blend.z)+bones[11]*blend.z;
    bone=torso*(1.-blend.x)+bone*blend.x;
    jointId=-int(blend.y);
  }
  world=(bone*vec4(position,1.)).xyz;
  mat3 basis=mat3(bone);
  vec3 stretch=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
  facing=basis*(normal.xyz/max(stretch,vec3(.00001)));
  tint=color;
  gl_Position=view*vec4(world,1.);
}`

/** All transforms are in world space. The camera enters only in the projection above. */
export class Rig {
  readonly bones=new Float32Array(23*16)
  constructor(private id=""){}
  pulse=0
  private joint(index:number,parent:number,pivot:Vec3,pitch=0,yaw=0,roll=0,lift=0,advance=0){
    const a=Math.cos(pitch),b=Math.sin(pitch),c=Math.cos(yaw),d=Math.sin(yaw),e=Math.cos(roll),f=Math.sin(roll)
    const r=[c*e+d*b*f,a*f,-d*e+c*b*f,d*b*e-c*f,a*e,c*b*e+d*f,d*a,-b,c*a]
    const out=this.bones,i=index*16,p=parent*16
    for(let row=0;row<3;row++){
      const x=out[p+row],y=out[p+4+row],z=out[p+8+row]
      let shift=out[p+12+row]+y*lift+z*advance
      for(let k=0;k<3;k++){
        const j=3*k,v=x*r[j]+y*r[j+1]+z*r[j+2]
        out[i+4*k+row]=v
        shift+=(out[p+4*k+row]-v)*pivot[k]
      }
      out[i+12+row]=shift
    }
    out[i+15]=1
  }
  solve(origin:Vec3,yaw:number,size:number,flies:boolean,m:Motion){
    const c=Math.cos(yaw)*size,s=Math.sin(yaw)*size
    this.bones.set([c,0,-s,0,0,size,0,0,s,0,c,0,...origin,1])
    this.pulse=-.015+.055*Math.sin(m.time*3)+.56*m.charge+.38*m.release
    const dial=this.id==='dialga',palk=this.id==='palkia',gira=this.id==='giratina'
    // Preserve the silhouette proportions in both island and inspection views.
    // Applying proportions at the root also scales all joint pivots and the muzzle.
    if(dial||palk||gira){
      const width=dial?.91:palk?.92:flies?1:.878
      const depth=dial?.844:palk?.815:flies?.926:1.018
      this.bones.set([c*width,0,-s*width,0,0,size,0,0,s*depth,0,c*depth,0])
    }
    const eyeHeight=dial?4.11:palk?4.022:gira?(flies?.65:3.96):flies?.078:2.955
    if(dial||palk||gira){
      const t=m.time,step=m.stride*(palk?4.3:3.54),gait=Math.sin(step)*m.pace
      const breath=Math.sin(t*(dial?2.04:palk?2.56:1.86))
      const flex=.19*m.charge-.21*m.release-.13*m.roar
      const y=flies?-1.2:1.69,z=flies?.48:dial?.81:.12
      const lean=palk?.029:dial?.046:flies?.124:0
      this.joint(11,0,[0,y,z],lean+.032*breath+flex,palk?.021:0,flies?.32*m.bank:.04*gait,.042*breath,palk?.318:0)
      this.joint(1,11,[0,eyeHeight-.21,flies?1.46:gira?.88:1.49],
        -lean*.86-(palk?.123:0)+.054*Math.sin(t*2.55)+flex*.53-.083*gait,(dial?.028:palk?-.046:0)+.15*Math.sin(t*1.36)*(1-m.charge),.086*m.roar)
      if(dial){
        // The dorsal saddle follows the same chest/pelvis blend as the
        // spine under it, including during the recoil of Roar of Time.
        for(let i=0;i<16;i++)this.bones[13*16+i]=this.bones[i]*.44+this.bones[11*16+i]*.56
        // Keep the tip of the crest fixed while shortening the face. The
        // jaw, lids and upper neck all inherit this same local frame.
        for(const [axis,scale] of [.86,.848,.93].entries())for(let row=0;row<3;row++){
          const index=16+axis*4+row
          this.bones[28+row]+=this.bones[index]*(1-scale)*[0,5.67,1.6][axis]
          this.bones[index]*=scale
        }
      }
      this.joint(2,1,[0,eyeHeight-.16,gira?flies?2:1.28:1.92],(dial?.133:.043)+.36*m.roar+.51*m.release+.18*m.charge)
      // Lower the curled tip as the wings sweep down on release.
      this.joint(5,0,[0,flies?-1.25:dial?2:1.34,flies?.12:-1],
        (flies?.185:palk?.066:.092)*breath-(palk?.107*m.release:0),(palk?.124:.2)*Math.sin(t*2)+.11*gait)
      this.joint(10,5,[0,flies?-1:dial?2:1,-2.16],(palk?.113:.16)*Math.sin(t*2.26-.63),(palk?.144:.22)*Math.sin(t*2-.86))
      for(const side of [-1,1]){
        const k=side<0?0:1
        if(gira&&flies){
          for(const [i,slot] of [3,13,15].entries()){
            const a=t*2.73-i*.96+side*.39
            this.joint(slot+k,11,[side*.37,-.67-i*.238,.34-i*.246],.119*Math.sin(a)+flex,side*(.093*Math.cos(a)-.118),side*(.091*Math.sin(a)+flex))
            this.joint(17+i*2+k,slot+k,[side*(1.19+i*.32),2.256-i*1.062,-1.07],.246*Math.sin(a-1.37),side*.147*Math.cos(a-.98),side*.169*Math.sin(a-1.4))
          }
        }else{
          const leg=(slot:number,offset:number,hip:number,depth:number)=>{
            const phase=step+offset+(side<0?Math.PI:0)
            const swing=Math.max(0,Math.cos(phase))*m.pace
            const reach=Math.sin(phase)*m.pace
            if(dial||palk){
              // Translate the planted foot parallel to the ground. The thigh
              // blends out this displacement, and the toes only tilt mid-air.
              this.joint(slot+k,0,[side*.75,hip,depth],.067*swing,0,0,.215*swing,-.36*reach+.118*swing)
            }else{
              this.joint(slot+k,0,[side*.75,hip,depth],reach*(gira?.16:.218),0,0,.222*swing)
            }
          }
          leg(6,0,dial?1.82:1.45,dial?-1.16:palk?0:.715)
          if(dial)leg(3,Math.PI,1.83,.88)
          if(palk){
            this.joint(3+k,11,[side*1.05,3.06,.53],(side>0?1.673:.38)+side*.136*gait
              -(side>0?1.944:.56)*m.release+.23*m.charge-.3*m.roar+.056*Math.sin(t*2.56-.47),
              side*.07*breath,side*.062*breath)
            // The guarding forearm folds towards the chest and opens on release.
            const guard=side>0?1.886:.465
            this.joint(13+k,3+k,[side*1.342,2.472,1.053],
              -guard*(1-.91*m.release)-.16*m.charge+.085*breath+.033*gait,
              side*.112,side*.09*m.roar)
          }
          if(gira){
            leg(13,Math.PI,1.45,-.392)
            leg(15,0,1.45,-1.499)
            this.joint(3+k,11,[side*.42,2.59,-.33],0,side*(.124+.16*Math.sin(t*2.7)),side*(.146*breath+flex))
          }
        }
        this.joint(8+k,3+k,[side*1.71,flies?.7:3,-.63],gira?.154*Math.sin(t*2.73-.92):0)
      }
    }else if(flies){
      const p=swimmingPose(m)
      // Bank and pitch the trunk before attaching the fins, jaw and tail.
      const a=Math.cos(p.angle),f=Math.sin(p.angle),h=Math.cos(-p.y*.035),k=Math.sin(-p.y*.035)
      this.bones.set([c*a+s*k*f,size*h*f,-s*a+c*k*f,0,
        -c*f+s*k*a,size*h*a,s*f+c*k*a,0,s*h,-size*k,c*h,0])
      this.joint(1,0,[0,0,.5],-p.head)
      this.joint(2,1,[0,-.2,.7],p.jaw)
      const sweep=.113*Math.sin(m.time*4.092-.62)+.21*m.charge-.18*m.release
      this.joint(3,0,[-.84,0,0],sweep,-sweep,-p.leftFin)
      this.joint(4,0,[.84,0,0],sweep,sweep,-p.rightFin)
      this.joint(5,0,[0,0,-1.55],p.tail+.128,.11*Math.sin(m.time*3))
      const ripple=.235*Math.sin(m.time*4.092-1.24)+.29*m.roar-.18*m.release
      this.joint(8,3,[-1.75,0,.36],0,.08*m.bank,-ripple)
      this.joint(9,4,[1.75,0,.36],0,.08*m.bank,ripple)
      this.joint(10,5,[0,.22,-2.25],.225*Math.sin(m.time*4.09-.18),.135*Math.sin(m.time*3))
    }else{
      const p=walkingPose(m)
      // Shift weight above the planted foot. Keep the feet independent of chest motion.
      const gait=Math.sin(m.stride*5.04)*m.pace
      const idle=(1-m.pace)*(1-m.charge)*(1-m.roar)
      const breath=.032*Math.sin(m.time*2.35)
      this.joint(11,0,[0,.94,-.32],.12*m.charge-.18*m.release-.09*m.roar+breath,0,.065*gait,breath-.13*m.charge)
      this.joint(1,11,[0,2.85,1.55],-p.head-p.angle,.16*Math.sin(m.time*1.35)*idle)
      this.joint(2,1,[0,2.525,1.73],p.jaw)
      this.joint(3,11,[-.94,2.4,.93],.365-p.leftArm*1.55)
      this.joint(4,11,[.94,2.4,.93],.06-p.rightArm*1.55)
      this.joint(8,3,[-1.27,1.62,1.25],-.24*m.roar+.12*gait,.19*gait,-.17*m.charge)
      this.joint(9,4,[1.27,1.62,1.25],-.24*m.roar-.12*gait,-.19*gait,.17*m.charge)
      this.joint(5,0,[0,1,-.65],.08*Math.sin(m.time*2),p.tail*1.39)
      this.joint(10,5,[0,.8,-2],.1*Math.sin(m.time*2-.25),.14*Math.sin(m.time*2.6-.32))
      const stagger=.485*(1-m.pace)+.255*Math.cos(m.stride*5.04)*m.pace
      this.joint(6,0,[-.73,.87,-.15],p.leftLeg*.36,-.56,0,p.leftLift*.052,-stagger)
      this.joint(7,0,[.73,.87,-.15],p.rightLeg*.36,.16,0,p.rightLift*.052,stagger)
    }
    // Compress the iris around the eye centre, leaving the socket in the head.
    const phase=(m.time+(palk?2.7:gira?4.17:flies?1.17:0))%(flies?5.3:4.15)
    const blink=Math.max(m.hurt,Math.max(0,1-Math.abs(phase-2.1)/.107))
    const y=eyeHeight
    this.joint(12,1,[0,y,0])
    for(let k=0;k<3;k++){
      const v=this.bones[12*16+4+k]*blink*.988
      this.bones[12*16+4+k]-=v
      this.bones[12*16+12+k]+=y*v
    }
  }
  point(slot:number,x:number,y:number,z:number):Vec3{
    const b=this.bones,i=slot*16
    return [0,1,2].map(j=>b[i+j]*x+b[i+j+4]*y+b[i+j+8]*z+b[i+j+12]) as Vec3
  }
}
