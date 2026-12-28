import type {Vec3} from './gl'
import {hex} from './geometry'
import {smooth} from './place'
import {CARD,PIPE,type Vfx} from './vfx'

// Match permanent member ids, never display names or the current evolution.
export const trios=[
  {key:'rift',name:'Time Rift',ids:['dialga','palkia','giratina']},
  {key:'tempest',name:'Stormbreak',ids:['groudon','kyogre','rayquaza']},
  {key:'spring',name:'Rebirth',ids:['ho-oh','lugia','xerneas']},
] as const
export type Voice={id:string;name:string;center:Vec3;species:{color:Vec3}}
const ordinary={key:'lanterns',name:'Lantern Night'} as const
export function match(ids:readonly string[]){
  return (ids.length===3&&trios.find(t=>t.ids.every(id=>ids.includes(id))))||ordinary
}
export function choose<T extends Voice>(pets:readonly T[],preferred:readonly string[]){
  const ids=new Set(pets.map(p=>p.id))
  const pinned=preferred.filter(id=>ids.has(id))
  const recipe=trios.find(t=>t.ids.every(id=>ids.has(id))&&pinned.every(id=>t.ids.some(v=>v===id)))
  const order=[...new Set([...pinned,...(recipe?.ids??ids)])]
  return order.slice(0,3).map(id=>pets.find(p=>p.id===id)!)
}

const {cos,sin,PI,min}=Math
const indigo=hex('#9877ff'),ice=hex('#70eaff'),rose=hex('#ff91c8'),leaf=hex('#b1f87d'),flame=hex('#ff8643')
const spectrum=['#ff8870','#ffc453','#ffef97','#78ea9e','#67dafa','#a599ff'].map(hex)
type Point=(u:number,y:number,v:number)=>Vec3

/** Keeps a memory of the three voices, without owning or suspending their pets. */
export class Chorus {
  voices:Voice[]=[]
  song:ReturnType<typeof match>=ordinary
  private lostTime=0
  bind(team:Voice[]){
    this.voices=team.map(({id,name,center,species})=>({id,name,center:[...center],species:{color:[...species.color]}}))
    this.song=match(this.voices.map(v=>v.id))
  }
  age(seconds:number){return seconds+this.lostTime}
  // Slow simulation briefly, but keep the blessing's lifetime on the original clock.
  step(ms:number,seconds:number){
    if(this.song.key!=='rift'||seconds>6)return ms
    const age=this.age(seconds)
    const slow=.65*smooth(.8,1.7,age)*(1-smooth(3.7,5.8,age))
    this.lostTime+=ms*slow/1000
    return ms*(1-slow)
  }
  draw(fx:Vfx,p:Point,age:number,alpha:number,still:boolean){
    const t=still?4:age,kind=this.song.key
    if(kind==='rift'){
      // A pair of clocks turn in opposite directions across the lake.
      for(const sign of [-1,1]){
        const at=p(sign*9,5+sin(t*.7),-2),tone=sign>0?rose:ice
        fx.card(at,3.8,indigo,.53*alpha,CARD.portal,{spin:sign*t*.27,t:1})
        fx.card(at,3.42,tone,.96*alpha,CARD.clock,{spin:-sign*t*.42,t:1})
        for(let i=0;i<12;i++){
          const a=i*PI/6+sign*t*.42
          fx.gem(p(sign*9+4*cos(a),5+sin(t*.7)+4*sin(a),-2),[0,1,0],i%3?.27:.72,.13,tone,1,alpha)
        }
      }
      for(let i=0;i<42;i++){
        const a=i*2.4+t*.31,r=7+i%8
        fx.card(p(r*cos(a),6+4*sin(a*2),r*sin(a)),.23,i%2?rose:ice,alpha,CARD.star,{spin:a})
      }
    }else if(kind==='tempest'){
      const storm=1-smooth(8,15,t)
      for(let i=0;i<32&&storm>0;i++){
        const a=i*2.4+t*.83,q=(i*.618+t*.37)%1,r=7+q*6,side=i%2?1:-1
        fx.pipe(p(r*cos(a),q*13-4,r*sin(a)),p(r*cos(a+.26),q*13-3.2,r*sin(a+.26)),.18,side>0?flame:ice,storm*alpha*sin(PI*q),side>0?PIPE.flame:PIPE.water)
      }
      const bow=alpha*(still?1:smooth(8,14,t))
      if(bow)for(let i=0;i<spectrum.length;i++){
        const r=17-i*.52
        const at=(a:number)=>p(r*cos(a),r*sin(a)-1,-6)
        for(let j=0;j<28;j++)fx.pipe(at(PI*j/28),at(PI*(j+1)/28),.27,spectrum[i],bow*.65,PIPE.beam)
      }
    }else if(kind==='spring'){
      for(let i=0;i<62;i++){
        const a=i*2.4+t*.085,q=(i*.617+t*.074)%1,r=6+12*q
        const at=p(r*cos(a),q*16-3+sin(a*4),r*sin(a))
        fx.card(at,i%3?.52:.84,i%3?rose:leaf,alpha*sin(PI*q),i%3?CARD.blossom:CARD.fern,{spin:a+t*.37,t:1})
      }
      for(let i=0;i<14;i++){
        const a=2*PI*i/14+t*.24
        fx.card(p(11*cos(a),2+sin(3*a),10*sin(a)),.94,spectrum[i%6],alpha*.92,CARD.feather,{spin:a,t:1})
      }
    }
    // Every combination contributes its own colours to the floating offerings.
    const voices=this.voices
    for(let i=0;i<voices.length;i++){
      const a=t*.36+i*PI*2/3,at=p(6.8*cos(a),4.4+sin(a*2),5*sin(a))
      fx.card(at,1.35,voices[i].species.color,alpha,CARD.glow)
      fx.card(at,.52,voices[i].species.color,min(1,alpha*1.4),CARD.star,{spin:a})
    }
  }
}
