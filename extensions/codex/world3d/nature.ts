import type {Air} from './listener'
import type {balance} from '../spark-mix'

const {random,max,min,sin}=Math
type Mix=ReturnType<typeof balance>
/** Environmental detail, generated locally. No sample downloads or background timers. */
export class Nature {
  private bird=1.3
  private cricket=.6
  private chime=1.8
  private thunder=6
  private next=0
  private readonly leaves:GainNode
  private readonly surf:GainNode
  private readonly tree:StereoPannerNode
  constructor(private ctx:BaseAudioContext,hiss:AudioBuffer,out:AudioNode,private wildlife:AudioNode,private room:GainNode){
    const layer=(hz:number,type:BiquadFilterType,to:AudioNode)=>{
      const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
      src.buffer=hiss;src.loop=true;src.playbackRate.value=.8+random()*.35
      filter.type=type;filter.frequency.value=hz;filter.Q.value=.55;gain.gain.value=0
      src.connect(filter).connect(gain).connect(to);src.start(0,random())
      return gain
    }
    this.tree=ctx.createStereoPanner();this.tree.connect(out)
    this.leaves=layer(3300,'bandpass',this.tree)
    this.surf=layer(850,'lowpass',out)
  }
  /** Short sliding calls and resonant, inharmonic wind chime partials. */
  private sweep(t:number,f:number,mid:number,end:number,duration:number,peak:number,pan:number,attack:number){
    const {ctx}=this,o=ctx.createOscillator(),v=ctx.createGain(),p=ctx.createStereoPanner()
    p.pan.value=max(-1,min(1,pan))
    o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(mid,t+duration*.46)
    o.frequency.exponentialRampToValueAtTime(end,t+duration)
    v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(peak,t+attack)
    v.gain.exponentialRampToValueAtTime(.00001,t+duration)
    o.connect(v).connect(p).connect(this.wildlife)
    o.start(t);o.stop(t+duration)
  }
  update(a:Air,m:Mix,t:number){
    if(t<this.next)return false
    this.next=t+.12
    const {forest=0,temple=0,sea=0,snow=0,treePan=0,chimePan=0}=a
    const night=m.mode==='night'?1:a.night??0
    const calm=(1-.55*snow)*(1-.55*(a.cover??0))
    this.tree.pan.setTargetAtTime(treePan,t,.32)
    this.leaves.gain.setTargetAtTime(m.wind*forest*calm*(.037+.015*sin(1.5*t)+.009*sin(3.7*t)),t,.33)
    const wave=(.5+.5*sin(t*.83+.48*sin(t*.35)))**2
    this.surf.gain.setTargetAtTime(m.water*sea*calm*(.042+.14*wave),t,.35)
    if(m.nature&&t>=this.bird&&forest>.16&&night<.55&&snow<.6){
      const f=1550+random()*640,count=random()<.5?2:3
      for(let i=0;i<count;i++){
        const start=f*(.87+.19*random())
        this.sweep(t+.21*i,start,start*1.36,start*1.16,.17+random()*.09,.026*forest*calm*(1-night),treePan,.043)
      }
      this.bird=t+7+random()*10
    }
    if(m.nature&&t>=this.cricket&&night>.24&&(snow<.7||m.mode==='night')){
      const f=2810+random()*570,pan=random()*1.4-.7
      for(let i=0;i<5;i++)this.sweep(t+.075*i,f,f*1.04,f,.068,.018*night*calm,pan,.013)
      this.cricket=t+1.1+random()*2.1
    }
    if(m.nature&&t>=this.chime&&temple>.22){
      const f=770+random()*300
      for(const [ratio,gain] of [[1,.038],[2.71,.009],[4.23,.003]])this.sweep(t,f*ratio,f*ratio*.998,f*ratio,2.9,.9*gain*temple*calm,chimePan,.024)
      this.chime=t+8+random()*10
    }
    this.room.gain.setTargetAtTime(.14+.15*(a.cover??0)+.46*(a.cave??0),t,.36)
    if(m.mode==='rainy'&&m.rain&&t>=this.thunder){this.thunder=t+18+random()*20;return true}
    return false
  }
}
