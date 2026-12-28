import type {Air} from './listener'
import type {balance} from '../spark-mix'

type Mix=ReturnType<typeof balance>
type Detail={kind:'bird'|'reply'|'cricket'|'chime'|'thunder';pan:number;variant:number}
const {min,max,exp,sin,PI,floor}=Math

/** Audio-clock scheduler. A late frame never replays a backlog of missed events. */
export class AmbientDirector {
  private rain=0
  private previous=0
  private gustStart=0
  private gustLength=12
  private strength=.56
  private restAt:number
  private restEnd=0
  private next=0
  private bird=1.3
  private cricket=.6
  private chime=2
  private thunder=7
  private reply?:{at:number;pan:number}
  private last=new Map<string,number>()
  constructor(private rand= Math.random){this.restAt=48+rand()*40}

  private detail(kind:Detail['kind'],pan:number):Detail{
    const key=kind==='reply'?'bird':kind
    const previous=this.last.get(key)
    const variant=previous===undefined?floor(this.rand()*4):(previous+1+floor(this.rand()*3))%4
    this.last.set(key,variant)
    return {kind,pan,variant}
  }

  update(a:Air,m:Mix,t:number,voices:number){
    const dt=min(.5,max(0,t-this.previous))
    this.previous=t
    const target=m.mode==='rainy'?max(.68,a.rain):a.rain
    this.rain+=(target-this.rain)*(1-exp(-dt/(target>this.rain?2.5:4)))
    if(t>=this.gustStart+this.gustLength){
      this.gustStart=t
      this.gustLength=8+this.rand()*17
      this.strength=.28+this.rand()*.48
    }
    const swell=.68+this.strength*sin(PI*(t-this.gustStart)/this.gustLength)**2
    if(t>=this.restAt){
      this.restEnd=t+8+this.rand()*10
      this.restAt=this.restEnd+48+this.rand()*40
    }
    const quiet=t<this.restEnd
    const wind=min(1,a.wind*swell)
    const night=m.mode==='night'?1:a.night??0
    const birds=m.nature>0&&(a.forest??0)>.16&&night<.55&&(a.snow??0)<.6&&this.rain<.65
    if(!birds||quiet||voices>=3||!m.all)this.reply=undefined
    let detail:Detail|undefined
    if(!quiet&&voices<3&&m.all&&t>=this.next){
      if(this.reply){
        if(t>=this.reply.at){
          if(t-this.reply.at<.8)detail=this.detail('reply',this.reply.pan)
          this.reply=undefined
        }
      }else if(m.mode==='rainy'&&m.rain&&t>=this.thunder){
        this.thunder=t+30+this.rand()*38
        detail=this.detail('thunder',this.rand()*1.2-.6)
      }else if(birds&&t>=this.bird){
        const pan=a.treePan??0
        detail=this.detail('bird',pan)
        this.bird=t+14+this.rand()*23
        if(this.rand()<.65)this.reply={at:t+1.6+this.rand()*1.4,pan:(pan>0?-1:1)*(.36+.42*this.rand())}
      }else if(m.nature&&m.wind&&wind>.32&&(a.temple??0)>.22&&t>=this.chime){
        this.chime=t+12+this.rand()*14+(1-wind)*22
        detail=this.detail('chime',a.chimePan??0)
      }else if(m.nature&&night>.24&&((a.snow??0)<.7||m.mode==='night')&&t>=this.cricket){
        this.cricket=t+2.8+this.rand()*5
        detail=this.detail('cricket',this.rand()*1.4-.7)
      }
      if(detail)this.next=t+(detail.kind==='bird'?1:detail.kind==='thunder'?5:detail.kind==='chime'?3:1.8)
    }
    return {rain:this.rain,wind,swell,night,quiet,detail}
  }
}

// Attenuate ongoing layers too. Leave headroom for the separate notification channel.
export const crowdGain=(voices:number)=>1/Math.sqrt(1+.38*Math.max(0,voices-1))
