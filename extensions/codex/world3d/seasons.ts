import {Mesh,Shader,type GL,type Vec3} from './gl'
import type {Place,Sky} from './place'
import type {World} from './world'
import {SEASONS,SEASON_CHOICES,type Season,type SeasonChoice} from './choices'
export {SEASONS,SEASON_CHOICES,type Season,type SeasonChoice}

const {sin,cos,min,max,abs,hypot,exp,floor,ceil,log2}=Math
const smooth=(a:number,b:number,v:number)=>{const t=max(0,min(1,(v-a)/(b-a)));return t*t*(3-2*t)}
/** Seconds of one season while the year passes on the island. */
export const SPELL=240
/** The season of a month, 0 is January. */
export const seasonOf=(month:number):Season=>SEASONS[floor(((month+10)%12)/3)]

const CELLS=256
/** Even noise over the ground, the same each time: where the ice begins, and where snow lies first. */
const grit=(x:number,z:number)=>{const v=sin(x*127.1+z*311.7)*43758.5453;return v-floor(v)}
const rough=(x:number,z:number)=>{const i=floor(x),k=floor(z),u=x-i,v=z-k,a=u*u*(3-2*u),b=v*v*(3-2*v);return (grit(i,k)*(1-a)+grit(i+1,k)*a)*(1-b)+(grit(i,k+1)*(1-a)+grit(i+1,k+1)*a)*b}

/** What the cold and the feet do to the ground of one map, as a picture seen from above.
    Red: how far snow or ice is trodden down or melted. Green: how readily water freezes. Blue: how much snow stays. Alpha: fallen leaves. */
export class Ground {
  readonly size=CELLS
  readonly data=new Uint8Array(CELLS*CELLS*4)
  /** Half the width of the map that the picture covers. */
  readonly reach:number
  /** Counts up whenever there is something new to show. */
  version=0
  private row=0
  private owed=0
  private touched=false
  constructor(private place:Place){this.reach=place.radius*1.18}
  get known(){return this.row>=CELLS}
  private at(i:number){return ((i+.5)/CELLS*2-1)*this.reach}
  /** Look at a few more rows of the map. All of it takes about a second, without a pause that could be seen. */
  survey(rows:number){
    const {place,data}=this
    for(;rows>0&&this.row<CELLS;rows--,this.row++){
      const z=this.at(this.row)
      for(let i=0;i<CELLS;i++){
        const x=this.at(i),o=(this.row*CELLS+i)*4
        if(hypot(x,z)>place.radius*1.12&&!place.isleAt(x,z))continue
        const lava=place.lava(x,z),cold=smooth(1.2,6.5,lava)
        if(place.wet(x,z)&&lava>0){
          // Ice grows from the banks and in quiet corners. Falling water and whirlpools keep the water open.
          const deep=max(0,-place.water(x,z)),{whirl}=place.region
          let calm=1
          for(const p of place.mist)calm=min(calm,smooth(1.4,4.2,hypot(p[0]-x,p[2]-z)))
          if(whirl)calm=min(calm,smooth(whirl[2],whirl[2]+3,hypot(whirl[0]-x,whirl[1]-z)))
          data[o+1]=255*max(0,min(1,(.38+.52*exp(-deep/1.1)+.62*(rough(x*.19+3,z*.19)-.42)+.2*(rough(x*.7,z*.7)-.5))*calm*cold))
        }else data[o+2]=255*cold*(.72+.28*rough(x*.35,z*.35))
      }
    }
    if(!this.known)return
    // Leaves gather below the trees.
    for(const t of place.obstacles)if(t.top>=1.8&&t.top<10&&t.r<2.4&&!t.aloft)this.dab(t.x,t.z,t.r+2.2,3,150)
    this.version++
  }
  private dab(x:number,z:number,r:number,channel:number,power:number){
    const {data,reach}=this,k=CELLS/(reach*2),u=(x+reach)*k-.5,v=(z+reach)*k-.5,w=max(.75,r*k)
    for(let j=max(0,ceil(v-w));j<=min(CELLS-1,floor(v+w));j++)for(let i=max(0,ceil(u-w));i<=min(CELLS-1,floor(u+w));i++){
      const d=hypot(i-u,j-v)/w,o=(j*CELLS+i)*4+channel
      if(d<1)data[o]=max(data[o],power*min(1,(1-d)*2.2))
    }
  }
  /** Something heavy or warm was here. */
  press(x:number,z:number,r:number,power=1){this.dab(x,z,r,0,255*min(1,power));this.touched=true}
  /** New snow fills the tracks, and open water freezes over again. */
  heal(dt:number){
    this.owed+=dt
    if(this.owed<.25)return
    if(this.touched){
      const {data}=this,by=this.owed*2.4;let left=false
      // Whole steps only; the rest waits for the next time.
      const step=floor(by)
      if(step<1)return
      for(let i=0;i<data.length;i+=4)if(data[i]){data[i]=data[i]>step?data[i]-step:0;left=true}
      this.touched=left;this.version++
      this.owed-=step/2.4
    }else this.owed=0
  }
  private read(x:number,z:number,channel:number){
    const i=floor((x/this.reach*.5+.5)*CELLS),k=floor((z/this.reach*.5+.5)*CELLS)
    return i<0||k<0||i>=CELLS||k>=CELLS?0:this.data[(k*CELLS+i)*4+channel]/255
  }
  /** 0..1, how readily the water freezes here, less where somebody has just broken the ice. */
  frozen(x:number,z:number){return max(0,this.read(x,z,1)-this.read(x,z,0)*1.4)}
}

const HOT:ReadonlySet<string>=new Set(['Groudon','Primal Groudon','Reshiram','Ho-Oh','Heatran','Mega Heatran'])
/** The year on the island. It colours the leaves, lets snow settle on ground and roofs, freezes the ponds and gives everybody other things to do. */
export class Seasons {
  /** Set by the viewer. Without a choice the maps look as they were painted. */
  choice:SeasonChoice='off'
  /** A season that a festival brings, as the blossoms of the Lunar New Year. */
  guest?:Season
  /** How far the feast is in bloom, 0..1. */
  bloom=0
  /** How much of each season shows, 0..1. */
  readonly now:Record<Season,number>={spring:0,summer:0,autumn:0,winter:0}
  /** How deep the snow lies, and how cold the water is, 0..1. */
  snow=0
  ice=0
  /** Seconds of the year on the island, for the choice `cycle`. A new map goes on where the last one was. */
  clock=0
  ground?:Ground
  /** Set when the choice should show at once, as on a new map. */
  private fresh=true
  private steps=new Map<string,{x:number;z:number;side:number}>()
  constructor(private month:()=>number=()=>new Date().getMonth()){}
  /** The season that is here or on its way. */
  get season():Season|undefined{
    const {choice}=this
    if(this.guest&&choice!=='off')return this.guest
    return choice==='off'?undefined:choice==='calendar'?seasonOf(this.month()):choice==='cycle'?SEASONS[floor(this.clock/SPELL)%4]:choice
  }
  choose(choice:unknown){if(SEASON_CHOICES.includes(choice as SeasonChoice))this.choice=choice as SeasonChoice}
  /** Snowflakes in the air. It snows in slow waves and never stops for long. */
  flakes=0
  update(world:World,dt:number){
    this.clock+=dt
    const {season,now}=this,{skies,time,place}=world,ease=this.fresh?1:1-exp(-dt*.32)
    for(const s of SEASONS){now[s]+=((s===season?1:0)-now[s])*ease;if(now[s]<.002&&s!==season)now[s]=0}
    this.bloom+=((this.guest==='spring'?1:0)-this.bloom)*ease;if(this.bloom<.004&&!this.guest)this.bloom=0
    // The drought of Groudon melts it, the cold of Kyurem brings it at any time of the year.
    const heat=min(1,skies.now.sun*.3),brought=skies.now.snow*.9
    const lies=max(now.winter*.95,brought)*(1-heat),cold=max(now.winter,brought*.75)*(1-heat*.9)
    const settle=this.fresh?1:1-exp(-dt*(lies>this.snow?.12:.07)),freeze=this.fresh?1:1-exp(-dt*.09)
    this.snow+=(lies-this.snow)*settle;this.ice+=(cold-this.ice)*freeze
    if(this.snow<.004)this.snow=0
    if(this.ice<.004)this.ice=0
    this.flakes=now.winter*(.34+.3*(.5+.5*sin(time*.043+1.4))+.5*skies.now.rain)
    skies.frozen=now.winter
    this.fresh=false
    if(!this.snow&&!this.ice&&!now.autumn){this.steps.clear();return}
    const ground=this.ground??=new Ground(place)
    if(!ground.known)ground.survey(8)
    this.tread(world,ground)
    ground.heal(dt)
  }
  /** Feet leave prints, warm bodies break the ice, and fires and scorched ground melt what lies around them. */
  private print?:{x:number;z:number;side:number}
  private tread(world:World,ground:Ground){
    const h=world.hero
    if(!h.ground||h.ride||h.swims||this.snow<.12||world.place.wet(h.x,h.z)||Math.abs(world.place.surface(h.x,h.z)-h.y)>.24)this.print=undefined
    else if(h.pace>.02){
      const last=this.print,side=-(last?.side??1)
      if(!last||hypot(h.x-last.x,h.z-last.z)>.46){
        const x=h.x+cos(h.yaw)*side*.145,z=h.z-sin(h.yaw)*side*.145
        ground.press(x,z,.23,.9)
        ground.press(x+sin(h.yaw)*.135,z+cos(h.yaw)*.135,.2,.78)
        this.print={x:h.x,z:h.z,side}
      }
    }
    if(!this.snow&&!this.ice)return
    for(const c of world.creatures){
      const [x,y,z]=c.position,last=this.steps.get(c.id)
      if(c.centered||c.air>.3||c.leaping||c.veil>.5){
        // A serpent of the sea breaks the ice above it.
        if(c.centered&&abs(y-world.place.surface(x,z))<c.height&&world.place.wet(x,z))ground.press(x,z,c.radius*1.15)
        this.steps.delete(c.id);continue
      }
      // Whoever brings the drought melts the snow around itself.
      if(HOT.has(c.species.name))ground.press(x,z,c.radius*2.6+1.5,.9)
      const wide=max(.3,c.radius*.42)
      if(!last){this.steps.set(c.id,{x,z,side:1});ground.press(x,z,world.place.wet(x,z)?c.radius:wide,.8);continue}
      const dx=x-last.x,dz=z-last.z,far=hypot(dx,dz)
      if(far<c.radius*.62+.15)continue
      if(far<6){
        const out=c.radius*.34*last.side
        if(world.place.wet(x,z))ground.press(x,z,c.radius*.95);else ground.press(x-dz/far*out,z+dx/far*out,wide)
      }
      this.steps.set(c.id,{x,z,side:-last.side})
    }
    for(const f of world.wilds.trades.fires)if(f.heat>.05)ground.press(f.x,f.z,1.9*f.heat+.3,.95)
    for(const s of world.scars.places.length?world.scars.list:[])if(s.trace==='burn'&&s.t<s.life-3)ground.press(s.at[0],s.at[2],s.r*.9)
    for(const b of world.haunts.boats)if(b.shown>.5)ground.press(b.x,b.z,.8)
  }
  /** Whether small feet can walk over the ice here. */
  iced(x:number,z:number){return this.ice>.5&&!!this.ground?.known&&this.ground.frozen(x,z)*this.ice>.5}
  /** The light of the season: blue and low in winter, golden in autumn. */
  tone(sky:Sky):Sky{
    const {spring,summer,autumn,winter}=this.now
    if(spring+summer+autumn+winter<.01)return sky
    const by=(v:Vec3,s:Vec3,u:Vec3,a:Vec3,w:Vec3)=>v.map((c,i)=>c*(1+(s[i]-1)*spring+(u[i]-1)*summer+(a[i]-1)*autumn+(w[i]-1)*winter)) as Vec3
    return {...sky,sun:by(sky.sun,[1.03,1,.98],[1.07,1.03,.93],[1.1,.98,.8],[.82,.86,.94]),air:by(sky.air,[1.02,1.02,1.03],[1,1.03,1],[1.05,.98,.9],[.9,.95,1.06]),
      shade:by(sky.shade,[1,1,1.02],[1,1,1],[1.04,.98,.94],[.94,.98,1.08]),
      low:by(sky.low as Vec3,[1.03,1,1.03],[1,1.02,1.03],[1.07,.98,.88],[1.02,1.03,1.05]) as Sky['low'],high:by(sky.high as Vec3,[1,1.01,1.03],[.96,1.01,1.06],[1.03,.97,.93],[.95,.98,1.02]) as Sky['high']}
  }
}

/** Leaves, grass, snow and ice. It needs `rough` and `grit` of the scars. `crowns` is 1 for scenery, where green means leaves. */
export const seasonal=`
uniform vec4 season;uniform vec4 frost;uniform sampler2D ground;uniform float crowns;
vec4 groundAt(vec3 p){return texture(ground,p.xz*frost.z+.5);}
vec3 aged(vec3 c,vec3 p,vec3 n,float leaf,float glow){
  if(glow>.3||season.x+season.y+season.z+season.w<.004)return c;
  float lum=dot(c,vec3(.3,.59,.11)),green=smoothstep(0.,.07,c.g-max(c.r,c.b)),pink=leaf*(1.-green),crown=max(leaf,crowns*green*.85),grass=green*(1.-crown);
  // Every tree has a colour of its own, and small patches in it differ a little.
  float tree=rough(vec3(p.x*.24,3.,p.z*.24)),h=clamp(tree*1.5-.25+(grit(floor(p*4.))-.5)*.34,0.,1.),up=clamp(n.y,0.,1.);
  vec3 old=c;
  if(season.x>.004){
    // Above 1 is the Lunar New Year: almost every tree stands in peach blossom, and some in the gold of apricot.
    float feast=clamp(season.x-1.,0.,1.);vec3 festive=mix(mix(vec3(1.,.42,.56),vec3(1.,.70,.78),h),vec3(1.,.80,.26),step(.63,tree));
    vec3 bloom=mix(mix(vec3(1.,.60,.77),vec3(1.,.83,.90),h),festive,feast)*(lum*1.35+.34),fresh=c*vec3(1.16,1.17,.74)+vec3(.01,.02,0.);
    vec3 s=mix(c,mix(fresh,bloom,smoothstep(.56-.36*feast,.64-.36*feast,tree)),crown*(1.-pink));
    s=mix(s,festive*(lum*1.35+.3),pink*feast*.8);
    s=mix(s,fresh,grass*.75);
    float dot_=step(.985,grit(floor(p*vec3(9.,0.,9.))))*up*grass;
    s=mix(s,mix(vec3(1.,.78,.88),vec3(1.,.95,.6),step(.5,grit(floor(p*vec3(9.,0.,9.))+7.))),dot_*.9);
    c=mix(c,s,min(season.x,1.));
  }
  if(season.y>.004){
    vec3 s=mix(old,old*vec3(.84,1.07,.66),max(grass,crown));
    s=mix(s,vec3(.32,.62,.24)*(lum*1.25+.12),pink);
    c=mix(c,s,season.y);
  }
  if(season.z>.004){
    vec3 fire=h<.5?mix(vec3(.80,.20,.12),vec3(.95,.44,.12),h*2.):mix(vec3(.95,.44,.12),vec3(1.,.77,.22),h*2.-1.);
    vec3 s=mix(old,fire*(lum*1.55+.2),max(crown,pink)*.94);
    s=mix(s,lum*vec3(1.42,1.08,.5)+vec3(.03,.015,0.),grass*.6);
    // Fallen leaves lie as small squares, many below the trees and a few everywhere.
    vec3 q=floor(p*vec3(5.5,1.,5.5));
    float lies=step(1.-(.05+.62*groundAt(p).a),grit(q))*smoothstep(.6,.85,n.y)*(1.-crowns);
    s=mix(s,mix(vec3(.78,.24,.12),vec3(.98,.68,.2),grit(q+3.))*(.72+.4*grit(q+9.)),lies*.9);
    c=mix(c,s,season.z);
  }
  if(season.w>.004){
    vec3 s=mix(old,lum*vec3(.80,.92,.96)+vec3(.03,.05,.06),max(crown,pink)*.62);
    s=mix(s,lum*vec3(1.05,.96,.74)+.02,grass*.7);
    c=mix(c,s,season.w);
  }
  return c;
}
/** Snow on everything that looks up. In \`cap\` how much of it lies here. */
vec3 snowed(vec3 c,vec3 p,vec3 n,float glow,out float cap){
  cap=0.;
  if(frost.x<.004||glow>.3)return c;
  vec4 g=groundAt(p);float q=rough(p*.85)*.6+rough(p*2.9)*.4,up=smoothstep(.3,.68,n.y);
  float stays=mix(g.b,1.,crowns*.92),deep=frost.x*stays*(1.-(1.-crowns)*g.r);
  cap=smoothstep(q*.86,q*.86+.2,deep*1.16)*up;
  // Prints are pressed snow, a little darker and bluer, before the ground shows.
  vec3 white=mix(vec3(.60,.69,.84),vec3(.79,.845,.92),.3+.7*q);
  float worn=(1.-crowns)*g.r*frost.x*stays;
  c=mix(c,white*(1.-.3*worn),cap*.97);
  c=mix(c,vec3(.52,.61,.78),(1.-crowns)*up*smoothstep(.12,.5,worn)*smoothstep(1.,.62,worn)*.8);
  // A dusting on steep sides, and a white edge below the crowns.
  c=mix(c,white,.3*frost.x*stays*smoothstep(-.1,.5,n.y)*step(.55,q)*(1.-up));
  return c;
}
/** Single crystals that catch the light. */
vec3 glitter(vec3 p,float cap,float time){if(frost.w<.5||cap<=0.)return vec3(0.);float s=grit(floor(p*8.)+floor(time*.7+grit(floor(p*8.))*9.));return vec3(.5,.56,.66)*cap*step(.991,s);}
/** How much ice lies on the water here. */
float icy(vec3 p){
  if(frost.y<.004)return 0.;
  vec4 g=groundAt(p);
  return smoothstep(.43,.5,g.g*frost.y-g.r*1.4*frost.y+(rough(p*1.4+5.)-.5)*.13);
}
vec3 iced(vec3 c,vec3 p,float k,float time){
  if(k<.004)return c;
  float q=rough(p*.55+2.),vein=abs(rough(vec3(p.x*.62,1.,p.z*.62)+8.)-.5),fine=abs(rough(vec3(p.x*1.7,4.,p.z*1.7))-.5);
  vec3 i=mix(vec3(.42,.63,.78),vec3(.64,.80,.90),q);
  // Light and dark bubbles below a clear surface, white cracks, drifts of snow on top.
  i=mix(i,c*.55+vec3(.16,.26,.34),.4*smoothstep(.55,.3,q));
  i=mix(i,vec3(.86,.94,1.),.85*smoothstep(.013,.004,vein)+.4*smoothstep(.012,.004,fine));
  i=mix(i,vec3(.80,.86,.94),smoothstep(.56,.7,rough(p*.8+14.))*frost.x*.92);
  // Thicker at the rim, where it meets open water.
  i=mix(i,vec3(.84,.93,.98),smoothstep(.98,.6,k)*.8);
  return mix(c,i,k*.96);
}`

const DRIFTS=1400
/** What falls: 0 snow, 1 petals, 2 leaves, 3 seeds on the summer wind. */
const driftVertex=`
in vec2 corner;in vec4 seed;uniform mat4 view;uniform vec3 middle,right,up;uniform vec4 field;uniform vec2 size;uniform float time,kind;out vec2 at;out float fade;out float tone;out float face;
void main(){
  // As with the rain, every place follows from the world. Nothing is uploaded, and the camera never drags the flakes along.
  float wide=field.x,high=field.y,low=field.z,a=fract(seed.w*61.7),b=fract(seed.w*137.3),fall=kind<.5?.95+.75*a:kind<2.5?.6+.5*a:.12+.1*a;
  float y=low+mod(seed.z*high-time*fall,high),h=(y-low)/high,swing=kind<.5?.32:kind<2.5?.75:.5;
  vec2 p=seed.xy*wide+vec2(time*(kind<.5?.42:.62)+sin(time*(.5+.6*a)+seed.w*90.)*swing,time*.22+cos(time*(.42+.5*b)+seed.w*50.)*swing);
  p=middle.xz+mod(p-middle.xz+wide*.5,wide)-wide*.5;
  float spin=time*(.5+1.3*a)*(b>.5?1.:-1.)+seed.w*40.,flip=kind<.5||kind>2.5?1.:cos(time*(1.1+1.2*b)+seed.w*70.);
  vec2 c=vec2(corner.x*cos(spin)-corner.y*flip*sin(spin),corner.x*sin(spin)+corner.y*flip*cos(spin));
  float s=size.x*(.6+.8*b);
  at=corner;tone=a;face=flip;fade=smoothstep(0.,.06,h)*smoothstep(1.,.86,h)*smoothstep(field.w,field.w*.9,seed.w);
  gl_Position=seed.w<=field.w?view*vec4(vec3(p.x,y,p.y)+(right*c.x+up*c.y)*s,1.):vec4(2.,2.,2.,1.);
  if(gl_Position.w!=1.)fade*=smoothstep(1.2,4.,gl_Position.w);
}`
const driftFragment=`in vec2 at;in float fade;in float tone;in float face;uniform float kind,light;out vec4 result;
void main(){
  float r=length(at),a;vec3 c;
  if(kind<.5){a=smoothstep(1.,.35,r);c=vec3(.95,.975,1.);}
  else if(kind<1.5){vec2 q=vec2(at.x*1.5,at.y);a=smoothstep(1.,.86,length(q)+.25*max(0.,at.y)*step(abs(at.x),.12));c=mix(vec3(1.,.72,.84),vec3(1.,.9,.94),tone);}
  else if(kind<2.5){vec2 q=vec2(at.x*1.9*(1.+.5*at.y),at.y);a=smoothstep(1.,.84,length(q));c=tone<.4?vec3(.84,.24,.13):tone<.75?vec3(.96,.5,.15):vec3(1.,.78,.26);c*=.86+.14*smoothstep(.1,.0,abs(at.x));}
  else{a=smoothstep(1.,.2,r)*.75;c=vec3(1.,.98,.84);}
  a*=fade;if(kind>.5&&kind<2.5)c*=.78+.22*face;
  if(a<.01)discard;
  result=vec4(c*light*a,a);
}`
/** Snow, petals and leaves in the air, all from one fixed scatter. */
export class DriftPainter {
  private shader:Shader
  private mesh:Mesh
  constructor(private gl:GL){
    this.shader=new Shader(gl,driftVertex,driftFragment,['corner','seed'])
    const seeds=new Float32Array(DRIFTS*4),roll=(n:number)=>{const v=sin(n*91.7+8.3)*43758.5453;return v-floor(v)}
    for(let i=0;i<DRIFTS;i++)seeds.set([roll(i),roll(i+.27),roll(i+.59),(i+.5)/DRIFTS],i*4)
    this.mesh=new Mesh(gl,6,[{data:new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),size:2},{data:seeds,size:4,instanced:true}])
  }
  draw(amounts:readonly number[],view:{matrix:Float32Array;right:Vec3;up:Vec3},middle:Vec3,half:number,tall:number,pitch:number,width:number,time:number,light:number){
    if(!amounts.some(a=>a>.02))return
    const {gl}=this,pixel=half*2/width,high=16,flat=max(half,(half*tall+high*.5*cos(pitch))/max(.3,sin(pitch))),wide=8*2**ceil(log2(max(1,flat*2/8))),low=floor((middle[1]-6)/4)*4
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)
    this.shader.use().mat4('view',view.matrix).vec3('middle',middle).vec3('right',view.right).vec3('up',view.up).float('time',time).float('light',light)
    for(const [kind,amount] of amounts.entries())if(amount>.02){
      // As many for each part of the picture from near and from afar; from afar each stays large enough to be seen.
      const share=min(1,amount*(wide*wide)/(flat*half*4)*[.5,.16,.2,.09][kind])
      this.shader.float('kind',kind).vec4('field',[wide,high,low,share]).vec2('size',max(pixel*[1.5,2.3,2.6,1.4][kind],[.045,.09,.11,.05][kind]),0)
      this.mesh.draw(max(1,ceil(DRIFTS*share)))
    }
    gl.disable(gl.BLEND);gl.depthMask(true)
  }
}
