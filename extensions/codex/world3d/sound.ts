import type {Air,Cue} from './listener'
import {CallBank} from './calls'
export {pitchOf} from './calls'
import type {Kind} from './moves'
import type {Slot} from '../spark-glb'

const {min,max,pow,exp,random}=Math
/** At most this many sounds at once, and a pause between two of a kind, so a brawl does not turn into noise. */
const CROWD=14,PAUSE:Partial<Record<Cue['kind'],number>>={roar:1.25,cast:.25,hit:.22,step:.18,gate:.4,change:.5,crystal:.3}

type Noise={from:number;to:number;q:number;type:BiquadFilterType;gain:number;time:number}
type Tone={wave:OscillatorType;from:number;to:number;gain:number;time:number;wobble?:[rate:number,depth:number]}
/** What a pet makes itself: its cry, its steps and its moves. The rest is the island. */
const OWN:ReadonlySet<Cue['kind']>=new Set<Cue['kind']>(['roar','cast','hit','step','change','gate','duel','blast','tera','crystal'])
/** How loud each part is, 0..1. The bell has a level of its own, because it always rings, and goes up to `LOUDEST`. */
export type Levels={all:number;pets:number;bell:number}
/** The bell can be soft but never silent, and three times as loud as its recording. */
export const SOFTEST=.1,LOUDEST=3
/** What the limiter adds to all quiet sound. The bell goes past it, or it would be pressed down when it is loud, and gets the same here. */
const MAKEUP=1.1
const level=(v:number,least=0,most=1)=>Number.isFinite(v)?max(least,min(most,v)):.5
/** How each kind of move sounds when it begins. */
const CAST:Record<Kind,{noise?:Noise;tone?:Tone;grit?:number}>={
  fire:{noise:{from:260,to:1500,q:.7,type:'bandpass',gain:.6,time:1.1},grit:26},
  water:{noise:{from:1800,to:420,q:.9,type:'bandpass',gain:.55,time:1.1},tone:{wave:'sine',from:210,to:90,gain:.14,time:.8,wobble:[9,24]}},
  ice:{noise:{from:3700,to:4800,q:1.5,type:'bandpass',gain:.24,time:.9},tone:{wave:'sine',from:1480,to:1975,gain:.1,time:1,wobble:[14,12]}},
  electric:{noise:{from:2400,to:1400,q:.8,type:'bandpass',gain:.19,time:.7},tone:{wave:'sawtooth',from:118,to:96,gain:.2,time:.7,wobble:[47,32]},grit:18},
  psychic:{tone:{wave:'sine',from:330,to:740,gain:.24,time:1.2,wobble:[6,30]},noise:{from:900,to:2600,q:5,type:'bandpass',gain:.2,time:1.1}},
  dragon:{tone:{wave:'sawtooth',from:92,to:150,gain:.2,time:1,wobble:[19,14]},noise:{from:300,to:950,q:1.2,type:'bandpass',gain:.42,time:1}},
  ghost:{tone:{wave:'triangle',from:260,to:122,gain:.22,time:1.3,wobble:[4.5,26]},noise:{from:480,to:240,q:3,type:'bandpass',gain:.3,time:1.3}},
  dark:{tone:{wave:'triangle',from:150,to:64,gain:.28,time:1.1,wobble:[7,10]},noise:{from:700,to:180,q:1.4,type:'bandpass',gain:.34,time:1}},
  fairy:{tone:{wave:'sine',from:880,to:1318,gain:.13,time:1.1,wobble:[8,14]},noise:{from:3800,to:5600,q:3,type:'bandpass',gain:.12,time:1}},
  steel:{tone:{wave:'triangle',from:620,to:596,gain:.2,time:1,wobble:[31,90]},noise:{from:2600,to:1700,q:4,type:'bandpass',gain:.22,time:.6}},
  fighting:{noise:{from:900,to:280,q:.8,type:'bandpass',gain:.5,time:.36}},
  ground:{noise:{from:90,to:240,q:.6,type:'lowpass',gain:1,time:1.2},tone:{wave:'sine',from:46,to:62,gain:.4,time:1.1,wobble:[11,8]}},
  flying:{noise:{from:380,to:1900,q:1.1,type:'bandpass',gain:1.1,time:.9}},
  normal:{noise:{from:420,to:1200,q:.9,type:'bandpass',gain:.8,time:.7}},
  light:{tone:{wave:'sine',from:440,to:880,gain:.16,time:1.3,wobble:[5,6]},noise:{from:1500,to:4200,q:2,type:'bandpass',gain:.2,time:1.2}},
  grass:{noise:{from:2400,to:1300,q:1,type:'bandpass',gain:.35,time:.8}},
}
// Soften foreground transients without burying the quieter calls and weather.
const MIX:Record<Cue['kind'],number>={
  roar:1,cast:.84,hit:.39,step:.57,change:.76,gate:.83,duel:.65,
  blast:.35,thunder:.46,passed:.74,failed:.82,bell:.38,tera:.8,crystal:.62,
}

/** Imported cries, the bell and the brook, and the island's procedural sounds share one bus. */
export class Orchestra {
  private readonly bank:CallBank
  private readonly out:GainNode
  private readonly pets:GainNode
  private readonly chime:GainNode
  private readonly room:GainNode
  /** The echo of the pets, which follows their level. */
  private readonly den:GainNode
  private readonly hiss:AudioBuffer
  private readonly beds:Record<'wind'|'rain'|'water'|'beam',GainNode>
  private readonly last=new Map<string,number>()
  private voices=0
  constructor(readonly ctx:BaseAudioContext,volume=.5,pets=1,bell=volume){
    this.bank=new CallBank(ctx)
    const limiter=ctx.createDynamicsCompressor()
    limiter.threshold.value=-14;limiter.ratio.value=8;limiter.attack.value=.004;limiter.release.value=.2
    this.out=ctx.createGain();this.out.gain.value=volume
    this.pets=ctx.createGain();this.pets.gain.value=pets;this.pets.connect(this.out)
    this.chime=ctx.createGain();this.chime.gain.value=bell*MAKEUP
    // Whatever still gets past the limiter bends softly instead of cutting off.
    const edge=ctx.createWaveShaper(),bend=new Float32Array(1025)
    for(let i=0;i<1025;i++){const v=i/512-1,a=Math.abs(v);bend[i]=Math.sign(v)*(a<.6?a:.6+.32*Math.tanh((a-.6)/.32))}
    edge.curve=bend
    this.out.connect(limiter);limiter.connect(edge);this.chime.connect(edge);edge.connect(ctx.destination)
    // Two seconds of noise for everything that hisses, and the echo of open country.
    const rate=ctx.sampleRate,noise=this.hiss=ctx.createBuffer(1,rate*2,rate),data=noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=random()*2-1
    const echo=ctx.createBuffer(2,Math.floor(rate*1.9),rate)
    for(let c=0;c<2;c++){const d=echo.getChannelData(c);for(let i=0,low=0;i<d.length;i++){low+=(random()*2-1-low)*.35;d[i]=low*exp(-i/rate*3.1)*(i<rate*.018?0:1)}}
    const hall=ctx.createConvolver();hall.buffer=echo
    this.room=ctx.createGain();this.room.gain.value=.23
    this.room.connect(hall);hall.connect(this.out)
    this.den=ctx.createGain();this.den.gain.value=pets;this.den.connect(this.room)
    const bed=(type:BiquadFilterType,hz:number,q:number,buffer=noise)=>{
      const from=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
      from.buffer=buffer;from.loop=true;filter.type=type;filter.frequency.value=hz;filter.Q.value=q;gain.gain.value=0
      from.connect(filter);filter.connect(gain);gain.connect(this.out);from.start(0,random()*1.5)
      return {gain,filter}
    }
    const wind=bed('bandpass',310,.8),rain=bed('bandpass',1450,.48),water=bed('lowpass',4100,.2,this.bank.water()),beam=bed('bandpass',190,1.6)
    // Gusts, and the murmur of water.
    const sway=(filter:BiquadFilterNode,rate:number,depth:number)=>{const lfo=ctx.createOscillator(),amount=ctx.createGain();lfo.frequency.value=rate;amount.gain.value=depth;lfo.connect(amount);amount.connect(filter.frequency);lfo.start()}
    sway(wind.filter,.11,130);sway(wind.filter,.043,90);sway(beam.filter,7,45)
    beam.gain.disconnect();beam.gain.connect(this.pets)
    this.beds={wind:wind.gain,rain:rain.gain,water:water.gain,beam:beam.gain}
  }
  set levels({all,pets,bell}:Levels){const at=this.ctx.currentTime;this.out.gain.setTargetAtTime(all,at,.08);for(const g of [this.pets,this.den])g.gain.setTargetAtTime(pets,at,.08);this.chime.gain.setTargetAtTime(bell*MAKEUP,at,.02);this.quiet=pets<=0}
  private quiet=false
  /** Follow the weather and a duel. */
  surround({wind,rain,water,beam}:Air){
    const at=this.ctx.currentTime,{beds}=this
    beds.wind.gain.setTargetAtTime(.085*wind,at,1.5);beds.rain.gain.setTargetAtTime(.095*rain,at,1.2)
    beds.water.gain.setTargetAtTime(.32*water,at,1.4);beds.beam.gain.setTargetAtTime(.46*beam,at,.24)
  }
  learn(slot:Slot,bytes:ArrayBuffer){return this.bank.learn(slot,bytes)}
  forget(){this.bank.forget()}
  play(cue:Cue,at=this.ctx.currentTime){
    // Nobody gets a voice that is not its own.
    if(cue.kind==='roar'&&!this.bank.knows(cue.form)||this.quiet&&OWN.has(cue.kind))return false
    const before=this.last.get(cue.kind)??-9
    if(cue.loud<.04||this.voices>=CROWD||at-before<(PAUSE[cue.kind]??0))return false
    this.last.set(cue.kind,at)
    const {ctx}=this,lane=ctx.createGain(),side=ctx.createStereoPanner()
    lane.gain.value=cue.loud*MIX[cue.kind];side.pan.value=cue.pan*.79
    lane.connect(side);side.connect(cue.kind==='bell'?this.chime:OWN.has(cue.kind)?this.pets:this.out)
    if(cue.kind!=='bell')side.connect(OWN.has(cue.kind)?this.den:this.room)
    const end=this.compose(cue,at,lane)
    // One silent source marks the end, so the nodes go away with it.
    const clock=ctx.createBufferSource(),mute=ctx.createGain()
    mute.gain.value=0;clock.buffer=this.hiss;clock.loop=true;clock.connect(mute);mute.connect(lane)
    this.voices++;clock.onended=()=>{this.voices--;lane.disconnect();side.disconnect()}
    clock.start(at);clock.stop(end+.05)
    return true
  }
  private compose(cue:Cue,at:number,to:AudioNode):number{
    switch(cue.kind){
      case 'roar':return this.bank.play(cue.form!,at,to)
      case 'cast':{
        const {noise,tone,grit}=CAST[cue.of],deep=pow(max(.7,cue.size)/3,-.18),long=max(noise?.time??0,tone?.time??0)
        if(noise)this.noise({...noise,from:noise.from*deep,to:noise.to*deep},at,to,.16)
        if(tone)this.tone({...tone,from:tone.from*deep,to:tone.to*deep},at,to,.12)
        if(grit)this.grit(grit,long,at,to)
        return at+long
      }
      case 'hit':{
        const big=min(1.5,.75+cue.size*.07),k=CAST[cue.of].noise
        this.tone({wave:'sine',from:128/big,to:38,gain:.75*big,time:.5*big},at,to,.027)
        this.noise({from:(k?.from??900)*1.6,to:160,q:.6,type:'lowpass',gain:.55,time:.55*big},at,to,.031)
        return at+.6*big
      }
      case 'step':{
        if(cue.wet)this.noise({from:1500,to:420,q:.8,type:'bandpass',gain:.57,time:.5},at,to,.02)
        else this.tone({wave:'sine',from:92,to:44,gain:.4,time:.22},at,to,.005)
        return at+.5
      }
      case 'change':{
        // A chord that opens while the light grows.
        const {seconds:s}=cue
        for(const [i,hz] of [146.8,220,293.7,440].entries())this.tone({wave:i%2?'sine':'triangle',from:hz*.5,to:hz,gain:.11,time:s*.86,wobble:[5+i,hz*.004]},at+i*s*.05,to,s*.42)
        this.noise({from:350,to:5200,q:1.6,type:'bandpass',gain:.16,time:s*.62},at,to,s*.5)
        this.tone({wave:'sine',from:96,to:40,gain:.5,time:.9},at+s*.58,to,.01)
        return at+s+.4
      }
      case 'crystal':
        // A handful of thin glasses, struck one after the other, and dust of glass that falls.
        for(const [i,hz] of [1318.5,1760,2093,2637,3520].entries()){this.tone({wave:'sine',from:hz,to:hz*.998,gain:.1-.012*i,time:1.7-i*.15},at+i*.055,to,.004);this.tone({wave:'sine',from:hz*2.76,to:hz*2.75,gain:.022,time:.5},at+i*.055,to,.003)}
        this.noise({from:7200,to:4200,q:2.4,type:'bandpass',gain:.13,time:.55},at,to,.01)
        return at+2
      case 'tera':{
        // Eighteen lights, eighteen notes; below them the ground hums, until the crystal breaks open.
        const {seconds:s}=cue,scale=[0,2,4,7,9]
        for(let i=0;i<18;i++){const hz=293.66*2**((scale[i%5]+12*Math.floor(i/5))/12);this.tone({wave:'sine',from:hz,to:hz,gain:.085-.0025*i,time:1.5},at+.35+i*.13,to,.006);this.tone({wave:'sine',from:hz*2.76,to:hz*2.76,gain:.016,time:.5},at+.35+i*.13,to,.004)}
        for(const [i,hz] of [73.4,110,146.8].entries())this.tone({wave:'triangle',from:hz*.5,to:hz,gain:.13,time:s,wobble:[4+i,hz*.006]},at,to,s*.8)
        this.noise({from:300,to:6200,q:1.7,type:'bandpass',gain:.17,time:s},at,to,s*.92)
        for(const [i,hz] of [587.3,740,880,1174.7,1760,2349.3].entries())this.tone({wave:'sine',from:hz,to:hz*.997,gain:.12-.012*i,time:3.2-i*.3},at+s+i*.02,to,.005)
        this.tone({wave:'sine',from:98,to:36,gain:.6,time:1.3},at+s,to,.02);this.noise({from:6400,to:900,q:.8,type:'bandpass',gain:.42,time:1.5},at+s,to,.01)
        return at+s+3.4
      }
      case 'gate':this.noise({from:260,to:1700,q:1.3,type:'bandpass',gain:.75,time:1.5},at,to,.7);this.tone({wave:'sine',from:196,to:392,gain:.07,time:1.5},at,to,.6);return at+1.6
      case 'duel':this.tone({wave:'sawtooth',from:55,to:110,gain:.24,time:1.2,wobble:[13,5]},at,to,.8);this.noise({from:200,to:1400,q:1.5,type:'bandpass',gain:.7,time:1.2},at,to,.9);return at+1.3
      case 'blast':this.tone({wave:'sine',from:110,to:30,gain:1,time:1.4},at,to,.052);this.noise({from:2600,to:90,q:.5,type:'lowpass',gain:.85,time:1.6},at,to,.074);return at+1.7
      case 'thunder':{
        // Light is faster than sound.
        const from=at+.5+random()*.9
        for(let i=0;i<4;i++)this.noise({from:240-i*30,to:55,q:.5,type:'lowpass',gain:(5-i*.8)*(.75+random()*.25),time:1.3+i*.4},from+i*(.16+random()*.3),to,i?.12:.02)
        return from+4.6
      }
      case 'passed':
        for(const [i,hz] of [293.7,370,440,587.3].entries()){this.tone({wave:'sine',from:hz,to:hz,gain:.15,time:2.4-i*.2},at+i*.13,to,.03);this.tone({wave:'triangle',from:hz/2,to:hz/2,gain:.06,time:2.2-i*.2},at+i*.13,to,.09)}
        return at+2.8
      case 'bell':{
        // Keep the recorded pitch and decay. The sustained bell needs less gain than the short calls.
        const strike=this.ctx.createBufferSource()
        strike.buffer=this.bank.bell()
        strike.connect(to)
        strike.start(at)
        return at+strike.buffer.duration
      }
      case 'failed':
        for(const [i,hz] of [146.8,174.6].entries())this.tone({wave:'triangle',from:hz,to:hz*.97,gain:.17,time:1.9},at+i*.24,to,.04)
        return at+2.3
    }
  }
  private envelope(gain:number,time:number,at:number,rise:number){
    const g=this.ctx.createGain(),up=min(rise,time*.8)
    g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(gain,at+up);g.gain.setTargetAtTime(0,at+up,max(.02,(time-up)/4.5))
    return g
  }
  private noise({from,to:goal,q,type,gain,time}:Noise,at:number,to:AudioNode,rise:number){
    const {ctx}=this,s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=this.envelope(gain,time,at,rise)
    s.buffer=this.hiss;s.loop=true;f.type=type;f.Q.value=q
    f.frequency.setValueAtTime(from,at);f.frequency.exponentialRampToValueAtTime(goal,at+time)
    s.connect(f);f.connect(g);g.connect(to);s.start(at,random()*1.9);s.stop(at+time+.05)
  }
  private tone({wave,from,to:goal,gain,time,wobble}:Tone,at:number,to:AudioNode,rise:number){
    const {ctx}=this,o=ctx.createOscillator(),g=this.envelope(gain,time,at,rise)
    o.type=wave;o.frequency.setValueAtTime(from,at);o.frequency.exponentialRampToValueAtTime(goal,at+time)
    if(wobble){const l=ctx.createOscillator(),d=ctx.createGain();l.frequency.value=wobble[0];d.gain.value=wobble[1];l.connect(d);d.connect(o.frequency);l.start(at);l.stop(at+time+.05)}
    o.connect(g);g.connect(to);o.start(at);o.stop(at+time+.05)
  }
  /** Short crackles, for fire and sparks. */
  private grit(rate:number,time:number,at:number,to:AudioNode){
    const n=min(16,Math.floor(rate*time*.5))
    for(let i=0;i<n;i++){const t=at+random()*time*.9;this.noise({from:1700+random()*1700,to:900,q:.9,type:'bandpass',gain:.065+random()*.11,time:.075},t,to,.013)}
  }
}

/** Sound in the page. It is off until the viewer asks for it, and browsers want a click or a key first. */
export class Speaker {
  private ctx?:AudioContext
  private orchestra?:Orchestra
  private wanted=false
  private broken=false
  /** How many strokes could be heard. */
  tolled=0
  private silence=0
  private cries:[Slot,ArrayBuffer][]=[]
  /** How many cries could be heard. */
  cried=0
  private levels:Levels={all:.5,pets:1,bell:.5}
  constructor(levels:Partial<Levels>={}){
    this.loud(levels)
    for(const type of ['pointerdown','keydown'] as const)window.addEventListener(type,this.wake,true)
    document.addEventListener('visibilitychange',this.follow)
  }
  get on(){return this.wanted}
  /** Whether something can be heard now. */
  get playing(){return this.wanted&&this.ctx?.state==='running'}
  switch(on:boolean,gesture=false){this.wanted=on;if(gesture)this.wake();else this.follow()}
  loud(l:Partial<Levels>){
    const {all,pets,bell}={...this.levels,...l}
    this.levels={all:level(all),pets:level(pets),bell:level(bell,SOFTEST,LOUDEST)};if(this.orchestra)this.orchestra.levels=this.levels
  }
  /** One stroke, so the viewer hears the level that was just chosen. */
  sample(){this.toll({kind:'bell',pan:0,loud:1})}
  /** The recordings that the viewer has imported. They replace all earlier ones. */
  voices(cries:[Slot,ArrayBuffer][]){this.cries=cries;this.teach()}
  private teach(){
    if(!this.orchestra)return
    this.orchestra.forget()
    for(const [slot,bytes] of this.cries)void this.orchestra.learn(slot,bytes)
  }
  private wake=()=>{if(this.wanted&&this.open())this.follow()}
  private open(){
    if(!this.ctx&&!this.broken)try{this.ctx=new AudioContext({latencyHint:'balanced'});this.orchestra=new Orchestra(this.ctx);this.orchestra.levels=this.levels;this.teach()}catch(e){this.wanted=false;this.broken=true;console.warn('Spark sound:',e)}
    return !!this.ctx
  }
  /** Opening the audio device takes almost half a second. Done behind the loading screen, the first sound does not hold up the picture. */
  prepare(){
    if(this.ctx||!this.open())return
    if(this.wanted)this.follow();else void this.ctx!.suspend().catch(()=>{})
  }
  private follow=()=>{
    const {ctx}=this
    if(!ctx||ctx.state==='closed')return
    if(this.wanted&&!document.hidden){if(ctx.state!=='running')void ctx.resume().catch(()=>{})}
    else if(ctx.state==='running')void ctx.suspend().catch(()=>{})
  }
  /** One stroke of the bell while the island is silent. The page goes quiet again when it has faded. */
  private toll(cue:Cue){
    if(document.hidden||!this.open())return
    const ctx=this.ctx!,asked=performance.now()
    clearTimeout(this.silence);this.silence=window.setTimeout(this.follow,9500)
    // Before the first click on the page a browser keeps it silent. A late stroke would only startle.
    void ctx.resume().then(()=>{
      if(performance.now()-asked>900||document.hidden)return
      if(!this.wanted)this.orchestra!.surround({wind:0,rain:0,water:0,beam:0,storm:0})
      if(this.orchestra!.play(cue))this.tolled++
    }).catch(()=>{})
  }
  play(cues:Cue[],air:Air){
    if(!this.playing){for(const cue of cues)if(cue.kind==='bell')this.toll(cue);return}
    this.orchestra!.surround(air)
    for(const cue of cues)if(this.orchestra!.play(cue)){if(cue.kind==='bell')this.tolled++;if(cue.kind==='roar')this.cried++}
  }
  dispose(){
    this.wanted=false;clearTimeout(this.silence)
    for(const type of ['pointerdown','keydown'] as const)window.removeEventListener(type,this.wake,true)
    document.removeEventListener('visibilitychange',this.follow)
    if(this.ctx&&this.ctx.state!=='closed')void this.ctx.close().catch(()=>{})
  }
}
