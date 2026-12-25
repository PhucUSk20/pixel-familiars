import type {Vec3} from './gl'
import {BALL,CARD,PIPE,TAPER,type Vfx} from './vfx'
import type {Haunt,HauntKind} from './haunts'
import type {World} from './world'
import type {Spirit,Troop} from './wilds'
import type {Season} from './choices'

const {sin,cos,PI,min,max,hypot,exp,atan2,floor}=Math
const ramp=(v:number,a:number,b:number)=>{const t=max(0,min(1,(v-a)/(b-a)));return t*t*(3-2*t)}

/** What spirits do at a place. Each has a tool, a pose and a small story of its own. */
export type Act='warm'|'roast'|'fish'|'feed'|'skip'|'spray'|'farm'|'pick'|'catch'|'sweep'|'shake'|'pray'|'incense'|'listen'|'skate'|'explore'|'cairn'|'picnic'|'camp'|'kite'|'music'|'stars'|'hanami'|'sparkler'|'rake'|'moon'|'snowman'|'snowball'
/** Tools, as the painter of the small bodies knows them. */
export const TOOL={none:0,rod:1,broom:2,basket:3,hoe:4,can:5,wood:6,skewer:7,net:8,flute:9,drum:10,stone:11,incense:12,seedling:13,sparkler:14,snow:15} as const
type Job={says:string;sit?:boolean;tool?:number;roam?:boolean;skate?:boolean;tread?:boolean;
  /** How far from the middle of the place they stand. */
  ring?:number}
export const JOB:Record<Act,Job>={
  warm:{says:'warms its hands at the fire',sit:true},roast:{says:'roasts a skewer over the fire',sit:true,tool:TOOL.skewer},
  fish:{says:'is fishing',sit:true,tool:TOOL.rod},feed:{says:'feeds the koi'},skip:{says:'skips stones over the water'},spray:{says:'sits in the spray of the falls',sit:true},
  farm:{says:'works in the field',roam:true,tool:TOOL.hoe},pick:{says:'picks flowers',roam:true,tool:TOOL.basket},catch:{says:'chases butterflies with a net',roam:true,tool:TOOL.net},
  sweep:{says:'sweeps under the tree',roam:true,tool:TOOL.broom},shake:{says:'shakes the tree',tool:TOOL.none},
  pray:{says:'prays at the shrine'},incense:{says:'offers incense',tool:TOOL.incense},listen:{says:'listens to the crystal',tread:true},skate:{says:'skates on the ice',skate:true},explore:{says:'studies the old stones',tread:true},
  cairn:{says:'builds a tower of stones',ring:1.1},picnic:{says:'has a picnic',sit:true,ring:1.1},camp:{says:'makes a campfire',ring:1.25},kite:{says:'flies a kite'},music:{says:'makes music',ring:1.35},stars:{says:'looks at the stars',sit:true},
  hanami:{says:'has a picnic under the blossoms',sit:true},sparkler:{says:'plays with a sparkler',ring:1.15,tool:TOOL.sparkler},rake:{says:'sweeps up the red leaves',roam:true,tool:TOOL.broom},moon:{says:'watches the autumn moon',sit:true,ring:1.15},
  snowman:{says:'builds a snowman',ring:1.3},snowball:{says:'throws snowballs',ring:1.9}}
/** What can be done at each kind of place, the usual thing first. */
export const ACTS:Partial<Record<HauntKind,Act[]>>={
  hearth:['roast','warm'],shore:['fish','fish','feed','skip'],falls:['spray'],field:['farm'],garden:['pick','catch'],tree:['sweep','shake'],shrine:['pray','incense'],crystal:['listen'],ice:['skate'],ruin:['explore','cairn'],open:['picnic','camp','camp','kite','music','cairn']}
/** What a season changes in that list. An empty list means that nobody works there now. */
const SEASONAL:Record<Season,Partial<Record<HauntKind,Act[]>>>={
  spring:{tree:['hanami','hanami','sweep'],open:['picnic','kite','kite','camp','music','cairn']},
  summer:{garden:['catch','catch','pick'],shore:['fish','skip','feed'],open:['sparkler','sparkler','picnic','camp','kite','music']},
  autumn:{tree:['rake','rake','shake'],garden:[],open:['moon','moon','camp','kite','music','cairn']},
  winter:{tree:['shake'],garden:[],field:[],shore:['fish'],hearth:['warm','roast','warm'],open:['snowman','snowman','snowball','snowball','camp','camp','camp']}}
/** What can be done at a kind of place now. Without snow nobody plays with it. */
export const actsOf=(kind:HauntKind,season?:Season,snow=1):readonly Act[]=>(season&&SEASONAL[season][kind]||ACTS[kind]||[]).filter(a=>snow>.35||a!=='snowman'&&a!=='snowball')

export type Crop={x:number;y:number;z:number;age:number;turn:number;water:number;cut?:number}
/** Young rice stands in the field, grows for this many seconds and turns gold. */
export const RIPE=70
/** A campfire that spirits have made: how much wood lies there, and how well it burns. */
export type Fire={x:number;y:number;z:number;wood:number;heat:number;turn:number;left:number;
  /** One of the great fires that burn all winter. */
  kept?:boolean}
export type Cairn={x:number;y:number;z:number;n:number;turn:number;left:number}
/** A snowman or a heap of leaves. `n` tells how far it is. */
export type Pile={kind:'snow'|'leaves';x:number;y:number;z:number;n:number;turn:number;left:number}
type Snowball={x:number;y:number;z:number;vx:number;vy:number;vz:number;to:Spirit}
type Pebble={x:number;y:number;z:number;vx:number;vz:number;vy:number;hops:number}

const LEAVES:Vec3[]=[[.86,.26,.14],[.96,.5,.16],[1,.76,.26],[.8,.34,.14]]
/** The things that spirits make and use: fields, fires, towers of stones, kites. They stay behind for a while. */
export class Trades {
  readonly crops:Crop[]=[]
  readonly fires:Fire[]=[]
  readonly cairns:Cairn[]=[]
  readonly pebbles:Pebble[]=[]
  readonly piles:Pile[]=[]
  readonly balls:Snowball[]=[]
  constructor(private random:()=>number=Math.random){}
  /** Choose what to do at a place. `clear` tells whether a kite has room there. */
  choose(h:Haunt,troop:Troop,night:number,clear:boolean,season?:Season,snow=0):Act{
    const {random}=this,list=actsOf(h.kind,season,snow),all=list.filter(a=>(a!=='kite'||clear)&&(a!=='music'&&a!=='snowball'||troop.spirits.length>1)&&(a!=='cairn'||h.kind!=='ruin'||h.r<2.6)&&a!==troop.act),act=all[floor(random()*all.length)]??list[0]
    return h.kind==='open'&&night>.6&&season!=='winter'&&random()<.3?'stars':act
  }
  /** Hands and tools as the work begins. */
  begin(t:Troop){
    for(const [i,s] of t.spirits.entries()){
      s.tool=JOB[t.act!].tool??0;s.stage=0;s.seatAt=s.goal&&[...s.goal]
      if(t.act==='music')s.tool=i===0?TOOL.flute:i===1&&t.spirits.length>2?TOOL.drum:0
      if(t.act==='farm')s.stage=i%3
    }
  }
  fire(h:Haunt){return this.fires.find(f=>hypot(f.x-h.x,f.z-h.z)<.1)}
  private cairn(h:Haunt){
    // On a ruin the tower stands beside the old walls, where the first of them works.
    return this.cairns.find(c=>hypot(c.x-h.x,c.z-h.z)<h.r+2.4)
  }
  /** One frame of work of a spirit at its spot. `size` is its height. */
  work(world:World,t:Troop,s:Spirit,i:number,dt:number,size:number,next:(from?:number)=>[number,number]|undefined){
    const {random}=this,h=t.post!,{place,time}=world,{spark}=world.effects.stage,ahead=(d:number):[number,number]=>[s.x+sin(s.yaw)*d*size,s.z+cos(s.yaw)*d*size],often=(n:number)=>random()<n*dt
    switch(t.act){
      case 'farm':this.till(world,t,s,size,next);break
      case 'fish':
        // A long wait, then a short pull, and a fish jumps on the line.
        s.bite=max(0,s.bite-dt*.8)
        if(s.task>5+3*(.5+.5*sin(s.offset*7))){
          s.task=-random()*4;s.bite=1
          const [x,z]=ahead(1.05),y=place.surface(x,z)
          world.ripple([x,y+.06,z],.08,.9,.7,1.4);for(let k=0;k<4;k++)spark([x,y+.1,z],[(random()-.5)*.9,1.4+random(),(random()-.5)*.9],[.82,.96,1],.06,.5,-7)
        }else if(often(.35)){const [x,z]=ahead(1.05);world.ripple([x,place.surface(x,z)+.05,z],.04,.4,.45,1.2)}
        break
      case 'feed':
        if(s.task>2.6){
          s.task=-random()*1.4;s.hop=.5
          for(let k=0;k<4;k++){const [x,z]=ahead(1.2+random()*1.3);if(!place.wet(x,z))continue;const y=place.surface(x,z);spark([s.x+sin(s.yaw)*.3,s.y+.6*size,s.z+cos(s.yaw)*.3],[(x-s.x)*1.3,1.5,(z-s.z)*1.3],[1,.86,.55],.05,.75,-5);world.ripple([x,y+.05,z],.05,.55,.55,1.5)}
        }
        break
      case 'skip':
        if(s.task>3.4){s.task=-random()*2;s.hop=.7;const v=2.6+random();this.pebbles.push({x:s.x,y:s.y+.5*size,z:s.z,vx:sin(s.yaw)*v,vz:cos(s.yaw)*v,vy:.5,hops:0})}
        break
      case 'sweep':
        if(often(2.2)){const a=s.yaw+sin(time*2.6+s.offset)*.7;spark([s.x+sin(a)*.55,s.y+.1,s.z+cos(a)*.55],[sin(a)*.9,.5+random()*.4,cos(a)*.9],[[1,.7,.8],[.7,.85,.4],[.95,.75,.35]][floor(random()*3)] as Vec3,.07,.7,-1.6)}
        break
      case 'shake':
        // Two pushes, then fruit and leaves come down.
        if(s.task>4){s.task=-random()*2.5;s.hop=.8;for(let k=0;k<7;k++){const a=random()*6.3,d=h.r+.3+random()*1.1;spark([h.x+cos(a)*d,h.y+h.top*(.5+.25*random()),h.z+sin(a)*d],[0,-.2,0],world.seasons.snow>.4?[.95,.98,1]:k%3?[1,.5,.3]:[.62,.86,.4],k%3?.1:.07,1.1+random()*.4,-3.4)}}
        break
      case 'catch':
        if(s.task>1.7){s.hop=.9;const [x,z]=ahead(.7);spark([x,s.y+.9*size,z],[(random()-.5)*.8,1.1,(random()-.5)*.8],[1,.92,.6],.07,1.1,.2)}
        break
      case 'incense':if(often(1.1)){const [x,z]=ahead(.42);spark([x,s.y+.62*size,z],[.08*sin(time),.42,.06],[.86,.86,.92],.075,2.4,.02)}break
      case 'music':if(s.tool&&often(1.5))spark([s.x,s.y+1.15*size,s.z],[(random()-.5)*.5,.62,(random()-.5)*.5],([[1,.8,.45],[.6,.9,1],[1,.66,.85],[.7,1,.65]] as Vec3[])[floor(random()*4)],.085,1.6,-.05);break
      case 'roast':if(often(.7)){const [x,z]=ahead(.72);spark([x,s.y+.5*size,z],[0,.4,0],[1,.72,.4],.05,1,.1)}break
      case 'camp':this.camp(world,t,s,i,dt,size);break
      case 'snowman':this.roll(world,t,s);break
      case 'snowball':this.battle(world,t,s,size);break
      case 'rake':
        if(often(3)){const a=s.yaw+sin(time*2.6+s.offset)*.7;spark([s.x+sin(a)*.55,s.y+.1,s.z+cos(a)*.55],[sin(a)*1.1,.6+random()*.5,cos(a)*1.1],LEAVES[floor(random()*4)],.085,.9,-1.6)}
        this.gather(world,t,s,dt);break
      case 'hanami':if(often(.9))spark([s.x+(random()-.5)*1.6,s.y+2.2+random(),s.z+(random()-.5)*1.6],[.25,-.45,.1],[1,.76,.86],.075,4,0);break
      case 'sparkler':
        // A small golden flower that burns down, and then the next one.
        if(s.task>.4&&s.task<9){for(let k=0;k<2;k++)if(random()<dt*26){const a=random()*6.3,b=random()*2-1,[x,z]=ahead(.62);spark([x,s.y+.5*size,z],[cos(a)*1.1,b*.9+.25,sin(a)*1.1],random()<.3?[1,.98,.8]:[1,.76,.36],.05,.34,-2.4)}}
        else if(s.task>11)s.task=-random()*1.5
        break
      case 'cairn':this.pile(world,t,s,size);break
    }
    // Some work goes on a few steps further.
    const pause=t.act==='sweep'||t.act==='rake'?4.5:t.act==='pick'?3.2:t.act==='catch'?1.7:0
    if(pause&&s.task>pause){
      if(t.act==='pick')for(let k=0;k<4;k++)spark([s.x+sin(s.yaw)*.4,s.y+.15,s.z+cos(s.yaw)*.4],[(random()-.5)*.5,.7+random()*.6,(random()-.5)*.5],[1,.72,.86],.06,.9,-.4)
      const to=next();s.task=random()*-.6;if(to)s.goal=to
    }
  }
  /** Break the ground, set a seedling, water it, and go on. Where rice is ripe, it is cut first. */
  private till(world:World,t:Troop,s:Spirit,size:number,next:()=>[number,number]|undefined){
    const {random,crops}=this,{spark}=world.effects.stage,x=s.x+sin(s.yaw)*.5*size,z=s.z+cos(s.yaw)*.5*size,on=()=>{const to=next();if(to)s.goal=to;s.stage=0;s.tool=TOOL.hoe;s.task=-random()*.5}
    if(s.stage===3){
      if(s.task<2)return
      const crop=crops.find(c=>c.cut===s.offset)
      if(crop){crops.splice(crops.indexOf(crop),1);for(let k=0;k<7;k++)spark([crop.x,crop.y+.3,crop.z],[(random()-.5)*1.1,1+random()*.7,(random()-.5)*1.1],[1,.86,.4],.07,1,-1.6)}
      on();return
    }
    if(s.stage===0){
      s.tool=TOOL.hoe
      if(random()<.05&&sin(s.task*4.2)<-.85)for(let k=0;k<3;k++)spark([x,s.y+.08,z],[(random()-.5)*.9,.9+random()*.5,(random()-.5)*.9],[.5,.36,.24],.07,.55,-4)
      if(s.task>3.6){s.stage=1;s.tool=TOOL.seedling;s.task=0}
    }else if(s.stage===1){
      if(s.task>1.9){
        // One seedling to a spot; an old one that stands in the way is left to grow.
        if(crops.length<90&&!crops.some(c=>hypot(c.x-x,c.z-z)<.42)&&world.place.footing(x,z,.2)&&!world.place.wet(x,z))crops.push({x,y:world.place.surface(x,z),z,age:0,turn:random()*6,water:0})
        s.stage=2;s.tool=TOOL.can;s.task=0
      }
    }else{
      if(random()<.35)spark([x+(random()-.5)*.2,s.y+.42*size,z+(random()-.5)*.2],[0,-.3,0],[.62,.88,1],.045,.4,-4)
      for(const c of crops)if(hypot(c.x-x,c.z-z)<.7)c.water=1
      if(s.task>2.2){
        const ripe=crops.find(c=>c.age>RIPE&&c.cut===undefined&&hypot(c.x-t.post!.x,c.z-t.post!.z)<t.post!.r+.6)
        if(ripe){ripe.cut=s.offset;s.stage=3;s.tool=TOOL.basket;s.task=-1;s.goal=[ripe.x+sin(s.offset)*.42,ripe.z+cos(s.offset)*.42];if(!world.place.footing(...s.goal,.3))s.goal=[s.x,s.z]}
        else on()
      }
    }
  }
  /** Look for something in the grass around the place, and carry it back. True when it has been put down. */
  private fetch(world:World,s:Spirit,tool:number,wait:number){
    const {random}=this,{place}=world
    if(s.stage===0){
      // The way out: a spot a few steps behind it.
      for(let k=0;k<10;k++){const a=atan2(s.z-s.seatAt![1],s.x-s.seatAt![0])+random()*6.3,d=1.8+random()*1.8,x=s.seatAt![0]+cos(a)*d,z=s.seatAt![1]+sin(a)*d;if(place.footing(x,z,.35)&&!place.wet(x,z)&&Math.abs(place.surface(x,z)-s.y)<.8){s.goal=[x,z];break}}
      s.stage=1;s.task=-1
    }else if(s.stage===1&&s.task>wait){s.stage=2;s.tool=tool;s.goal=[...s.seatAt!];s.task=-.4}
    else if(s.stage===2&&s.task>.5&&hypot(s.x-s.seatAt![0],s.z-s.seatAt![1])<.6){s.tool=0;s.task=0;return true}
    return false
  }
  private camp(world:World,t:Troop,s:Spirit,i:number,dt:number,size:number){
    const {random}=this,h=t.post!,{spark}=world.effects.stage
    let f=this.fire(h)
    if(!f){f={x:h.x,y:h.y,z:h.z,wood:0,heat:0,turn:random()*6,left:14};this.fires.push(f)}
    f.left=14
    if(s.stage!<3){if(this.fetch(world,s,TOOL.wood,1.3)){f.wood=min(1,f.wood+1/t.spirits.length+.01);s.stage=3}return}
    // The first one strikes a light, the others sit down and wait for it.
    if(f.wood>.98&&f.heat<1){if(i===0){if(random()<.1&&f.heat<.25)spark([f.x,f.y+.2,f.z],[(random()-.5)*1.2,1,(random()-.5)*1.2],[1,.85,.4],.05,.4,-3);f.heat=min(1,f.heat+dt*.22)}}
    if(f.heat>.6)s.tool=TOOL.skewer
    void size
  }
  /** Everybody rolls a ball of snow and puts it on top: a large one, a smaller one, and a head. */
  private roll(world:World,t:Troop,s:Spirit){
    const h=t.post!
    let p=this.piles.find(p=>p.kind==='snow'&&hypot(p.x-h.x,p.z-h.z)<.2)
    if(!p){p={kind:'snow',x:h.x,y:h.y,z:h.z,n:0,turn:h.yaw,left:150};this.piles.push(p);
      // It looks to the open side, where the viewer is.
      p.turn=world.frame?.yaw??.785}
    p.left=max(p.left,150)
    if(s.stage!<3){if(p.n>=1)s.stage=3;else if(this.fetch(world,s,TOOL.snow,1.6)){p.n=min(1,p.n+.17);s.stage=p.n<1?0:3;s.hop=.6;for(let k=0;k<5;k++)world.effects.stage.spark([p.x,p.y+.2+p.n*.9,p.z],[(this.random()-.5)*.8,.6+this.random()*.5,(this.random()-.5)*.8],[.94,.98,1],.07,.7,-3)}}
    else if(s.task>3){s.task=-this.random()*4;s.hop=.8}
  }
  /** They stand in a ring and throw at each other, softly. */
  private battle(world:World,t:Troop,s:Spirit,size:number){
    const {random}=this
    s.tool=s.task>1?TOOL.snow:0
    if(s.task<2.4)return
    s.task=-random()*2.6
    const foes=t.spirits.filter(o=>o!==s),to=foes[floor(random()*foes.length)],from:Vec3=[s.x+sin(s.yaw)*.3*size,s.y+.7*size,s.z+cos(s.yaw)*.3*size],time=.55+.07*hypot(to.x-s.x,to.z-s.z)
    s.hop=.45;if(this.balls.length<24)this.balls.push({x:from[0],y:from[1],z:from[2],vx:(to.x-from[0])/time,vz:(to.z-from[2])/time,vy:(to.y+.55*to.size-from[1])/time+3.4*time,to})
    void world
  }
  /** The leaves come together in a heap beside the tree. When it is large, one jumps into it. */
  private gather(world:World,t:Troop,s:Spirit,dt:number){
    const {random}=this,h=t.post!,a=t.phase*6.3
    let p=this.piles.find(p=>p.kind==='leaves'&&hypot(p.x-h.x,p.z-h.z)<h.r+2.6)
    if(!p){
      let at:[number,number]|undefined
      for(let k=0;k<12&&!at;k++){const x=h.x+cos(a+k*.52)*(h.r+1.5),z=h.z+sin(a+k*.52)*(h.r+1.5);if(world.place.footing(x,z,.4)&&!world.place.wet(x,z))at=[x,z]}
      if(!at)return
      p={kind:'leaves',x:at[0],y:world.place.surface(...at),z:at[1],n:.1,turn:random()*6,left:60};this.piles.push(p)
    }
    p.left=60;p.n=min(1,p.n+dt*.035)
    if(p.n>=1&&s===t.spirits[0]){
      p.n=.45;s.hop=1
      for(let k=0;k<26;k++){const b=random()*6.3;world.effects.stage.spark([p.x,p.y+.3,p.z],[cos(b)*(.6+random()*1.4),1.4+random()*1.6,sin(b)*(.6+random()*1.4)],LEAVES[k%4],.1,1.9,-1.8)}
    }
  }
  /** Fires that burn all winter at some of the homes. `most` goes to 0 with the season. */
  keep(x:number,y:number,z:number,cold:number){
    let f=this.fires.find(f=>hypot(f.x-x,f.z-z)<.1)
    if(!f){if(cold<.5)return;f={x,y,z,wood:1,heat:.02,turn:x*3+z,left:14,kept:true};this.fires.push(f)}
    if(cold>.4){f.left=14;f.heat=min(1,f.heat+.004)}
  }
  private pile(world:World,t:Troop,s:Spirit,size:number){
    const {random}=this,h=t.post!
    let c=this.cairn(h)
    if(!c){const out=h.kind==='ruin'?.62:1,x=h.x+(s.x-h.x)*out,z=h.z+(s.z-h.z)*out,[u,v]=h.kind==='ruin'?[x,z]:[h.x,h.z];c={x:u,y:world.place.surface(u,v),z:v,n:0,turn:random()*6,left:60};this.cairns.push(c)}
    c.left=60
    if(s.stage!<3){if(c.n<7&&this.fetch(world,s,TOOL.stone,1.1)){c.n++;s.stage=c.n<7?0:3;s.hop=.5;world.effects.stage.spark([c.x,c.y+.14*c.n+.1,c.z],[0,.5,0],[1,.95,.8],.08,.8,0)}else if(c.n>=7)s.stage=3}
    void size
  }
  /** How it bends over its work, 0 upright, 1 deep. */
  bow(t:Troop,s:Spirit,time:number){
    const beat=(time*.12+s.offset*.05)%1,twice=ramp(beat,.05,.17)*(1-ramp(beat,.24,.36))+ramp(beat,.42,.54)*(1-ramp(beat,.61,.73))
    switch(t.act){
      case 'farm':return s.stage===0?.42-.42*sin(s.task*4.2):s.stage===1?.95*max(0,sin(min(1,max(0,s.task)/1.9)*PI))**.5:s.stage===3?.9*max(0,sin(min(1,max(0,s.task)/2)*PI))**.5:.22
      case 'pick':return .95*max(0,sin(PI*max(0,min(1,s.task/3.2))))**.6
      case 'sweep':case 'rake':return .18
      case 'shake':return s.task>2.6?.3+.3*sin(s.task*9):.05
      case 'pray':return twice
      case 'incense':return .28+.3*twice
      case 'listen':case 'explore':return .4*twice
      case 'feed':case 'skip':return s.task<.3?.35:.05
      case 'sparkler':return .12
      case 'snowball':return s.task<.25?.4:0
      case 'camp':case 'cairn':case 'snowman':return s.stage===1&&s.task>0?.85*max(0,sin(min(1,s.task/1.3)*PI)):s.stage===3&&t.act==='camp'&&s===t.spirits[0]&&(this.fire(t.post!)?.heat??1)<.6?.7:0
      case 'stars':return -.12
      default:return 0
    }
  }
  /** Whether it sits now. */
  sits(t:Troop,s:Spirit){return t.act==='camp'?s.stage===3&&(s!==t.spirits[0]||(this.fire(t.post!)?.heat??0)>.6):t.act==='music'?s.tool===TOOL.drum:!!JOB[t.act!].sit}
  /** Where a kite is, high above the one who holds it. */
  kite(s:Spirit,time:number,size:number):Vec3{const k=ramp(s.task,0,5),w=.35*sin(time*.31+s.offset);return [s.x+(1.6+.5*sin(time*.5+s.offset))*k*cos(w+.6),s.y+.6*size+(3.4+.45*sin(time*.8+s.offset*2))*k,s.z-(1.6+.4*cos(time*.43+s.offset))*k*sin(w+.9)]}
  update(world:World,dt:number,vfx:Vfx){
    const {random,crops,fires,cairns,pebbles,piles,balls}=this,{snow}=world.seasons,{time,place}=world,{spark}=world.effects.stage
    for(let i=crops.length-1;i>=0;i--){const c=crops[i];c.age+=dt*(1+.6*c.water);c.water=max(0,c.water-dt*.06);if(c.age>RIPE*3.2)crops.splice(i,1)}
    for(let i=fires.length-1;i>=0;i--){
      const f=fires[i]
      if((f.left-=dt)<9)f.heat=max(0,f.heat-dt*.16)
      if(f.left<0){fires.splice(i,1);continue}
      if(f.heat>.02){
        const l=(.35+.65*f.heat)*(.9+.1*sin(time*7+f.turn))*(f.kept?1.4:1)
        vfx.pipe([f.x,f.y+1.05*l,f.z],[f.x,f.y+.05,f.z],.27*l,[1,.52,.18],.9*min(1,f.heat*2),PIPE.fire+TAPER,i);vfx.card([f.x,f.y+.4,f.z],1.7*l,[1,.55,.2],.42*f.heat,CARD.glow);vfx.card([f.x,f.y+.06,f.z],2.1*l,[1,.6,.25],.3*f.heat,CARD.glow,{flat:true})
        if(random()<dt*3*f.heat)spark([f.x+(random()-.5)*.2,f.y+.5,f.z+(random()-.5)*.2],[(random()-.5)*.3,1.1+random()*.6,(random()-.5)*.3],[1,.62,.25],.05,1.3,.2)
      }else if(f.left<8&&f.wood>.5&&random()<dt*2)spark([f.x,f.y+.3,f.z],[.12,.5,.05],[.62,.62,.66],.12,2,0)
    }
    // A snowman melts away when it gets warm, and the wind takes the leaves.
    for(let i=piles.length-1;i>=0;i--){const p=piles[i];p.left-=dt*(p.kind==='snow'&&snow<.3?9:1);if(p.left<0)piles.splice(i,1)}
    for(let i=balls.length-1;i>=0;i--){
      const b=balls[i];b.vy-=6.8*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt
      const hit=hypot(b.x-b.to.x,b.z-b.to.z)<.3&&b.y<b.to.y+1.1*b.to.size,down=b.y<place.surface(b.x,b.z)
      if(hit||down){if(hit&&b.to.hop<=0)b.to.hop=.55;for(let k=0;k<7;k++)spark([b.x,b.y,b.z],[(random()-.5)*1.5,.5+random()*.8,(random()-.5)*1.5],[.95,.98,1],.07,.55,-4);balls.splice(i,1);continue}
      vfx.ball([b.x,b.y,b.z],.085,[.96,.98,1],1,BALL.orb)
    }
    for(let i=cairns.length-1;i>=0;i--)if((cairns[i].left-=dt)<0)cairns.splice(i,1)
    for(let i=pebbles.length-1;i>=0;i--){
      const p=pebbles[i];p.vy-=5.5*dt;p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt
      const y=place.surface(p.x,p.z)
      if(p.y<y+.05){
        if(!place.wet(p.x,p.z)||p.hops>=3){if(place.wet(p.x,p.z))world.ripple([p.x,y+.05,p.z],.08,.7,.6,1.4);pebbles.splice(i,1);continue}
        p.hops++;p.y=y+.06;p.vy=1.25-.25*p.hops;p.vx*=.86;p.vz*=.86;world.ripple([p.x,y+.05,p.z],.05,.6,.6,1.3)
        for(let k=0;k<3;k++)spark([p.x,y+.08,p.z],[(random()-.5)*.6,.9,(random()-.5)*.6],[.85,.97,1],.05,.4,-5)
      }
      vfx.ball([p.x,p.y,p.z],.06,[.75,.78,.8],1,BALL.orb)
    }
  }
  /** Light that belongs to the hands of one spirit: the string of its kite, the smoke of its incense. */
  shine(t:Troop,s:Spirit,time:number,size:number,show:number,vfx:Vfx){
    if(t.game!=='work'||s.shy>0)return
    if(t.act==='kite'&&s.task>.4&&s===t.spirits[0]){const a:Vec3=[s.x+sin(s.yaw)*.2*size,s.y+.55*size,s.z+cos(s.yaw)*.2*size],b=this.kite(s,time,size),m:Vec3=[(a[0]+b[0])/2,(a[1]+b[1])/2-.35,(a[2]+b[2])/2];vfx.pipe(a,m,.007,[.95,.95,.9],.6*show,PIPE.beam);vfx.pipe(m,b,.007,[.95,.95,.9],.6*show,PIPE.beam)}
    if(t.act==='incense'&&s.task>0)vfx.card([s.x+sin(s.yaw)*.42*size,s.y+.62*size,s.z+cos(s.yaw)*.42*size],.13*size,[1,.6,.3],.8*show,CARD.glow)
    if(t.act==='sparkler'&&s.task>.4&&s.task<9){const x=s.x+sin(s.yaw)*.62*size,z=s.z+cos(s.yaw)*.62*size;vfx.card([x,s.y+.5*size,z],.55*size,[1,.78,.4],(.6+.2*sin(time*19+s.offset))*show,CARD.glow);vfx.card([x,s.y+.5*size,z],.3*size,[1,.95,.75],.9*show,CARD.star,{spin:time*5})}
    if(t.act==='moon'&&s===t.spirits[0])vfx.card([t.post!.x,t.post!.y+.6,t.post!.z],1.1,[1,.93,.7],.3*show,CARD.glow)
    if(t.act==='stars'||t.act==='moon')for(let i=0;i<2;i++){const u=(time*.11+i/2+s.offset)%1;vfx.card([s.x+.8*sin(i*3+s.offset),s.y+2+.8*i,s.z+.8*cos(i*3+s.offset)],.09,[.9,.94,1],.8*sin(u*PI)*show,CARD.star)}
  }
}
