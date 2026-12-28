import type {AmbientDirector} from './ambient'
import type {Air} from './listener'
import type {balance} from '../spark-mix'

const {random,max,min,sin}=Math
type Mix=ReturnType<typeof balance>
/** Environmental detail, generated locally. No sample downloads or background timers. */
export class Nature {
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
  update(a:Air,m:Mix,t:number,state:ReturnType<AmbientDirector['update']>){
    const {forest=0,temple=0,sea=0,snow=0,treePan=0}=a
    const {night,swell,detail}=state
    const calm=(1-.55*snow)*(1-.55*(a.cover??0))
    this.tree.pan.setTargetAtTime(treePan,t,.32)
    this.leaves.gain.setTargetAtTime(swell*m.wind*forest*calm*(.037+.015*sin(1.5*t)+.009*sin(3.7*t)),t,.33)
    const wave=(.5+.5*sin(t*.83+.48*sin(t*.35)))**2
    this.surf.gain.setTargetAtTime(m.water*sea*calm*(.042+.14*wave),t,.35)
    this.room.gain.setTargetAtTime(.14+.15*(a.cover??0)+.46*(a.cave??0),t,.36)
    if(!detail)return
    const {kind,pan,variant}=detail
    if(kind==='bird'||kind==='reply'){
      const far=kind==='reply',f=(1470+variant*170+random()*140)*(far?.89:1)
      const gap=.18+random()*.09
      for(let i=0;i<(far?2:2+variant%2);i++){
        const start=f*(.92+.14*random()),rise=variant<2?1.3:1.16
        this.sweep(t+gap*i,start,start*rise,start*(variant%2?1.12:.94),.16+random()*.08,
          (far?.009:.018)*forest*calm*(1-night),pan,.043)
      }
    }else if(kind==='cricket'){
      const f=2640+variant*160+random()*120,gap=.074+random()*.025
      for(let i=0;i<3+variant;i++)this.sweep(t+gap*i,f,f*1.04,f,.068,.012*night*calm,pan,.013)
    }else if(kind==='chime'){
      const f=720+variant*90+random()*55
      for(const [ratio,gain] of [[1,.03],[2.71,.007],[4.23,.002]])
        this.sweep(t,f*ratio,f*ratio*.998,f*ratio,2.9,gain*temple*calm*state.wind*m.wind,pan,.045)
    }
  }
}
