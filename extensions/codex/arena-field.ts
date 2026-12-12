import { FORM_DATA } from './arena-move-data'
import type { SocialActor } from './social-world'
import { bolt, ring } from './free-skills'

type Entry=Pick<SocialActor,'name'|'id'>
type Climate='primordial-sea'|'desolate-land'|'delta-stream'|'sun'|'rain'|'snow'|'sand'
const weatherMoves:Record<string,Climate>={'Rain Dance':'rain','Sunny Day':'sun',Hail:'snow',Snowscape:'snow',Sandstorm:'sand'}
const terrainMoves=['Electric Terrain','Misty Terrain','Grassy Terrain','Psychic Terrain']

/** Arena time runs continuously, so temporary field effects use seconds instead of battle turns. */
export class ArenaField {
  weather?:Climate
  terrain=''
  private source=''
  private names=new Map<string,string>()
  private active=new Set<string>()
  private weatherUntil=0
  private terrainUntil=0
  private announcement=''
  private until=0
  private clock=0
  get label(){return this.clock<this.until?this.announcement:''}
  sync(actors:Iterable<Entry>,clock:number){
    this.clock=clock
    const present=new Map([...actors].map(a=>[a.id,a.name]))
    this.active.clear()
    if(clock>=this.weatherUntil||this.source&&present.get(this.source)!==this.names.get(this.source)){
      this.weather=undefined;this.source=''
    }
    if(clock>=this.terrainUntil)this.terrain=''
    for(const [id,name] of present){
      const ability=FORM_DATA[name]?.abilities[0]
      if(!ability)continue
      this.active.add(ability)
      if(this.names.get(id)===name)continue
      if(ability==='teraform-zero'){
        this.source='';this.weather=undefined;this.terrain=''
      }else if(ability==='primordial-sea'||ability==='desolate-land'||ability==='delta-stream'){
        this.weather=ability;this.source=id;this.weatherUntil=Infinity
      }else if(ability==='orichalcum-pulse')this.cast('Sunny Day')
      else if(ability==='hadron-engine')this.cast('Electric Terrain')
      else if(!['dark-aura','fairy-aura','intrepid-sword','dauntless-shield'].includes(ability))continue
      this.announcement=ability.replace(/-/g,' ').replace(/\b\w/g,c=>c.toUpperCase())
      this.until=clock+1700
    }
    this.names=present
  }
  cast(move:string){
    if(weatherMoves[move]&&!this.source){
      this.weather=weatherMoves[move];this.weatherUntil=this.clock+15000
    }
    if(terrainMoves.includes(move)){
      this.terrain=move;this.terrainUntil=this.clock+15000
    }
  }
  strength(type:string,form:string,category:number){
    if(this.weather==='primordial-sea'&&type==='fire'||this.weather==='desolate-land'&&type==='water')return 0
    const sunny=this.weather==='sun'||this.weather==='desolate-land'
    const rainy=this.weather==='rain'||this.weather==='primordial-sea'
    let gain=(type==='fairy'&&this.active.has('fairy-aura')||type==='dark'&&this.active.has('dark-aura'))?1.3:1
    if(type==='water')gain*=rainy?1.5:sunny?.5:1
    if(type==='fire')gain*=sunny?1.5:rainy?.5:1
    if(category===2&&(form==='zacian-crowned'||form==='koraidon'&&sunny))gain*=1.3
    if(category===3&&form==='miraidon'&&this.terrain==='Electric Terrain')gain*=1.3
    return gain
  }
  draw(c:CanvasRenderingContext2D,w:number){
    if(!this.weather&&!this.terrain)return
    c.save()
    const t=this.clock/1000
    c.globalAlpha=.35
    if(this.terrain){
      const color=this.terrain==='Electric Terrain'?'#ffe56b':this.terrain==='Grassy Terrain'?'#a8ff94':'#ffaaff'
      for(let i=0;i<6;i++){
        const p={x:w/2+Math.sin(i*31)*144,y:185+i*16}
        if(this.terrain==='Electric Terrain')bolt(c,p,{x:p.x+40,y:p.y+4},color,this.clock,i,1,4)
        else ring(c,p,10+(t*20+i*8)%32,color,.3,1)
      }
    }
    if(this.weather==='rain'||this.weather==='primordial-sea'){
      c.fillStyle='#152e47';c.fillRect(0,0,w,384)
      this.rain(c,w,false)
    }else if(this.weather==='snow'){
      c.fillStyle='#fff'
      for(let i=0;i<95;i++){
        const y=(i*59+t*24)%384
        c.fillRect((i*83+y*.22)%w,y,2,2)
      }
    }
    c.restore()
  }
  foreground(c:CanvasRenderingContext2D,w:number){
    if(this.weather==='rain'||this.weather==='primordial-sea')this.rain(c,w,true)
  }
  private rain(c:CanvasRenderingContext2D,w:number,near:boolean){
    const t=this.clock/1000,storm=this.weather==='primordial-sea'
    const wind=.13+.05*Math.sin(t*.93)+.02*Math.sin(t*2)
    const count=Math.ceil(w*(near?.064:.28)*(storm?1.65:1))
    c.save();c.strokeStyle='#cae5fb';c.lineCap='round'
    for(let i=0;i<count;i++){
      const seed=(i+1)*(near?136.743:58.253)
      const depth=seed%1,ground=184+((seed*127.53)%1)*199
      const cycle=(t*(near?1.8:1.12+depth*.45)+seed)
      const progress=cycle%1
      const x=((seed*313.3+Math.floor(cycle)*197.4)%(w+96))-48
      c.globalAlpha=(near?.18:.07)+depth*.14
      c.lineWidth=near?1:.66
      c.beginPath()
      if(progress<.85){
        const y=progress/.85*(ground+18)-18,u=x+(ground-y)*wind
        const len=(near?10:4)+depth*6
        c.moveTo(u,y);c.lineTo(u-wind*len,y+len)
      }else{
        const age=(progress-.85)/.15
        c.globalAlpha*=1-age
        c.ellipse(x,ground,1+age*6,.5+age*1.6,0,0,Math.PI*2)
      }
      c.stroke()
    }
    c.restore()
  }
}
