import type {Air,Cue,Voice} from './listener'
import type {Kind} from './moves'

const {min,max,pow,PI,exp,random}=Math
/** At most this many sounds at once, and a pause between two of a kind, so a brawl does not turn into noise. */
const CROWD=14,PAUSE:Partial<Record<Cue['kind'],number>>={roar:.35,cast:.12,hit:.1,step:.09,gate:.4,change:.5}

type Noise={from:number;to:number;q:number;type:BiquadFilterType;gain:number;time:number}
type Tone={wave:OscillatorType;from:number;to:number;gain:number;time:number;wobble?:[rate:number,depth:number]}
/** How each kind of move sounds when it begins. */
const CAST:Record<Kind,{noise?:Noise;tone?:Tone;grit?:number}>={
  fire:{noise:{from:260,to:1500,q:.7,type:'bandpass',gain:.6,time:1.1},grit:26},
  water:{noise:{from:1800,to:420,q:.9,type:'bandpass',gain:.55,time:1.1},tone:{wave:'sine',from:210,to:90,gain:.14,time:.8,wobble:[9,24]}},
  ice:{noise:{from:5200,to:7600,q:2.4,type:'bandpass',gain:.24,time:.9},tone:{wave:'sine',from:1480,to:1975,gain:.1,time:1,wobble:[14,12]}},
  electric:{noise:{from:3000,to:2100,q:.8,type:'highpass',gain:.22,time:.7},tone:{wave:'sawtooth',from:118,to:96,gain:.2,time:.7,wobble:[47,60]},grit:44},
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
/** The low voice of a large body and the higher one of a small one, in Hz. */
export const pitchOf=(size:number)=>max(36,min(170,150*pow(max(.6,size)/1.6,-.62)))

/** Every sound is made from oscillators and noise. Nothing is recorded and nothing is taken from a game. */
export class Orchestra {
  private readonly out:GainNode
  private readonly room:GainNode
  private readonly hiss:AudioBuffer
  private readonly beds:Record<'wind'|'rain'|'water'|'beam',GainNode>
  private readonly last=new Map<string,number>()
  private voices=0
  constructor(readonly ctx:BaseAudioContext,volume=.5){
    const limiter=ctx.createDynamicsCompressor()
    limiter.threshold.value=-14;limiter.ratio.value=8;limiter.attack.value=.004;limiter.release.value=.2
    this.out=ctx.createGain();this.out.gain.value=volume
    // Whatever still gets past the limiter bends softly instead of cutting off.
    const edge=ctx.createWaveShaper(),bend=new Float32Array(1025)
    for(let i=0;i<1025;i++){const v=i/512-1,a=Math.abs(v);bend[i]=Math.sign(v)*(a<.6?a:.6+.32*Math.tanh((a-.6)/.32))}
    edge.curve=bend
    this.out.connect(limiter);limiter.connect(edge);edge.connect(ctx.destination)
    // Two seconds of noise for everything that hisses, and the echo of open country.
    const rate=ctx.sampleRate,noise=this.hiss=ctx.createBuffer(1,rate*2,rate),data=noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=random()*2-1
    const echo=ctx.createBuffer(2,Math.floor(rate*1.9),rate)
    for(let c=0;c<2;c++){const d=echo.getChannelData(c);for(let i=0,low=0;i<d.length;i++){low+=(random()*2-1-low)*.35;d[i]=low*exp(-i/rate*3.1)*(i<rate*.018?0:1)}}
    const hall=ctx.createConvolver();hall.buffer=echo
    this.room=ctx.createGain();this.room.gain.value=.32
    this.room.connect(hall);hall.connect(this.out)
    const bed=(type:BiquadFilterType,hz:number,q:number)=>{
      const from=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
      from.buffer=noise;from.loop=true;filter.type=type;filter.frequency.value=hz;filter.Q.value=q;gain.gain.value=0
      from.connect(filter);filter.connect(gain);gain.connect(this.out);from.start(0,random()*1.5)
      return {gain,filter}
    }
    const wind=bed('bandpass',310,.8),rain=bed('highpass',2300,.4),water=bed('bandpass',620,.6),beam=bed('bandpass',190,1.6)
    // Gusts, and the murmur of water.
    const sway=(filter:BiquadFilterNode,rate:number,depth:number)=>{const lfo=ctx.createOscillator(),amount=ctx.createGain();lfo.frequency.value=rate;amount.gain.value=depth;lfo.connect(amount);amount.connect(filter.frequency);lfo.start()}
    sway(wind.filter,.11,130);sway(wind.filter,.043,90);sway(water.filter,.31,160);sway(beam.filter,7,45)
    this.beds={wind:wind.gain,rain:rain.gain,water:water.gain,beam:beam.gain}
  }
  set volume(v:number){this.out.gain.setTargetAtTime(v,this.ctx.currentTime,.08)}
  /** Follow the weather and a duel. */
  surround({wind,rain,water,beam}:Air){
    const at=this.ctx.currentTime,{beds}=this
    beds.wind.gain.setTargetAtTime(.1*wind,at,1.2);beds.rain.gain.setTargetAtTime(.14*rain,at,.9)
    beds.water.gain.setTargetAtTime(.045*water,at,1.2);beds.beam.gain.setTargetAtTime(.85*beam,at,.12)
  }
  play(cue:Cue,at=this.ctx.currentTime){
    const before=this.last.get(cue.kind)??-9
    if(cue.loud<.04||this.voices>=CROWD||at-before<(PAUSE[cue.kind]??0))return false
    this.last.set(cue.kind,at)
    const {ctx}=this,lane=ctx.createGain(),side=ctx.createStereoPanner()
    lane.gain.value=cue.loud;side.pan.value=cue.pan
    lane.connect(side);side.connect(this.out);side.connect(this.room)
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
      case 'roar':return this.roar(cue.voice,cue.size,cue.seed,at,to)
      case 'cast':{
        const {noise,tone,grit}=CAST[cue.of],deep=pow(max(.7,cue.size)/3,-.18),long=max(noise?.time??0,tone?.time??0)
        if(noise)this.noise({...noise,from:noise.from*deep,to:noise.to*deep},at,to,.16)
        if(tone)this.tone({...tone,from:tone.from*deep,to:tone.to*deep},at,to,.12)
        if(grit)this.grit(grit,long,at,to)
        return at+long
      }
      case 'hit':{
        const big=min(1.5,.75+cue.size*.07),k=CAST[cue.of].noise
        this.tone({wave:'sine',from:128/big,to:38,gain:.75*big,time:.5*big},at,to,.004)
        this.noise({from:(k?.from??900)*1.6,to:160,q:.6,type:'lowpass',gain:.55,time:.55*big},at,to,.005)
        return at+.6*big
      }
      case 'step':{
        if(cue.wet)this.noise({from:1500,to:420,q:.8,type:'bandpass',gain:.34,time:.5},at,to,.02)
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
      case 'gate':this.noise({from:260,to:1700,q:1.3,type:'bandpass',gain:.75,time:1.5},at,to,.7);this.tone({wave:'sine',from:196,to:392,gain:.07,time:1.5},at,to,.6);return at+1.6
      case 'duel':this.tone({wave:'sawtooth',from:55,to:110,gain:.24,time:1.2,wobble:[13,5]},at,to,.8);this.noise({from:200,to:1400,q:1.5,type:'bandpass',gain:.7,time:1.2},at,to,.9);return at+1.3
      case 'blast':this.tone({wave:'sine',from:110,to:30,gain:1,time:1.4},at,to,.004);this.noise({from:2600,to:90,q:.5,type:'lowpass',gain:.85,time:1.6},at,to,.006);return at+1.7
      case 'thunder':{
        // Light is faster than sound.
        const from=at+.5+random()*.9
        for(let i=0;i<4;i++)this.noise({from:240-i*30,to:55,q:.5,type:'lowpass',gain:(5-i*.8)*(.75+random()*.25),time:1.3+i*.4},from+i*(.16+random()*.3),to,i?.12:.02)
        return from+4.6
      }
      case 'passed':
        for(const [i,hz] of [293.7,370,440,587.3].entries()){this.tone({wave:'sine',from:hz,to:hz,gain:.15,time:2.4-i*.2},at+i*.13,to,.03);this.tone({wave:'triangle',from:hz/2,to:hz/2,gain:.06,time:2.2-i*.2},at+i*.13,to,.09)}
        return at+2.8
      case 'failed':
        for(const [i,hz] of [146.8,174.6].entries())this.tone({wave:'triangle',from:hz,to:hz*.97,gain:.17,time:1.9},at+i*.24,to,.04)
        return at+2.3
    }
  }
  /** One long breath through a throat: a rough source, two resonances that open and close, and air. */
  private roar(voice:Voice,size:number,seed:number,at:number,to:AudioNode){
    const {ctx}=this,base=pitchOf(size)*(.9+.2*seed),long=min(2.6,1.05+size*.11),end=at+long
    const throat=ctx.createGain(),mind=voice==='mind'
    throat.gain.setValueAtTime(0,at);throat.gain.linearRampToValueAtTime(1,at+.14+size*.012)
    throat.gain.setValueAtTime(1,at+long*.5);throat.gain.setTargetAtTime(0,at+long*.55,long*.13)
    const bend=(p:AudioParam,hz:number)=>{p.setValueAtTime(hz*.84,at);p.linearRampToValueAtTime(hz*1.12,at+long*.24);p.linearRampToValueAtTime(hz*1.02,at+long*.5);p.linearRampToValueAtTime(hz*.7,end)}
    const source=ctx.createGain();source.gain.value=mind?.3:.34
    const ratios=mind?[2,3,4.02,5]:voice==='machine'?[1,1.5,2.01,3.02]:[1,1.007,.5,2.01]
    for(const [i,ratio] of ratios.entries()){
      const o=ctx.createOscillator(),level=ctx.createGain()
      o.type=mind?(i?'sine':'triangle'):voice==='machine'?'square':'sawtooth'
      level.gain.value=mind?.55/(i+1):voice==='machine'?.32/(i+1):i===2?.55:.5
      bend(o.frequency,base*ratio);o.connect(level);level.connect(source);o.start(at);o.stop(end+.1)
      if(!mind){
        // Uneven vocal cords make a growl.
        const shake=ctx.createOscillator(),depth=ctx.createGain()
        shake.type=voice==='machine'?'square':'triangle';shake.frequency.value=(voice==='machine'?31:21)+i*4.3+seed*6;depth.gain.value=base*ratio*(voice==='machine'?.05:.085)
        shake.connect(depth);depth.connect(o.frequency);shake.start(at);shake.stop(end+.1)
      }
    }
    const breath=ctx.createBufferSource(),air=ctx.createGain();breath.buffer=this.hiss;breath.loop=true;air.gain.value=mind?.07:.32
    breath.connect(air);air.connect(source);breath.start(at,seed*1.5);breath.stop(end+.1)
    const width=pow(max(1,size)/3,-.24)
    for(const [hz,open,q,gain] of [[330,1.75,3,1.5],[880,1.5,4,.95],[2300,1.2,3,.3]]){
      const f=ctx.createBiquadFilter(),g=ctx.createGain(),top=hz*width*(.93+.14*seed)
      f.type='bandpass';f.Q.value=mind?q*.6:q;g.gain.value=gain
      f.frequency.setValueAtTime(top*.8,at);f.frequency.linearRampToValueAtTime(top*open,at+long*.28);f.frequency.linearRampToValueAtTime(top*.72,end)
      source.connect(f);f.connect(g);g.connect(throat)
    }
    if(!mind){const chest=ctx.createBiquadFilter(),g=ctx.createGain();chest.type='lowpass';chest.frequency.value=base*2.6;g.gain.value=.75;source.connect(chest);chest.connect(g);g.connect(throat)}
    const drive=ctx.createWaveShaper(),curve=new Float32Array(257),after=ctx.createGain()
    for(let i=0;i<257;i++)curve[i]=Math.tanh((i/128-1)*(mind?1.4:2.6))
    drive.curve=curve;after.gain.value=mind?1.15:.95
    throat.connect(drive);drive.connect(after);after.connect(to)
    return end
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
    for(let i=0;i<n;i++){const t=at+random()*time*.9;this.noise({from:2600+random()*2600,to:900,q:1.2,type:'bandpass',gain:.12+random()*.22,time:.05},t,to,.003)}
  }
}

/** Sound in the page. It is off until the viewer asks for it, and browsers want a click or a key first. */
export class Speaker {
  private ctx?:AudioContext
  private orchestra?:Orchestra
  private wanted=false
  constructor(private volume=.5){
    for(const type of ['pointerdown','keydown'] as const)window.addEventListener(type,this.wake,true)
    document.addEventListener('visibilitychange',this.follow)
  }
  get on(){return this.wanted}
  /** Whether something can be heard now. */
  get playing(){return this.wanted&&this.ctx?.state==='running'}
  switch(on:boolean,gesture=false){this.wanted=on;if(gesture)this.wake();else this.follow()}
  loud(volume:number){this.volume=max(0,min(1,volume));if(this.orchestra)this.orchestra.volume=this.volume}
  private wake=()=>{
    if(!this.wanted)return
    if(!this.ctx)try{this.ctx=new AudioContext({latencyHint:'balanced'});this.orchestra=new Orchestra(this.ctx,this.volume)}catch(e){this.wanted=false;console.warn('Spark sound:',e);return}
    this.follow()
  }
  private follow=()=>{
    const {ctx}=this
    if(!ctx||ctx.state==='closed')return
    if(this.wanted&&!document.hidden){if(ctx.state!=='running')void ctx.resume().catch(()=>{})}
    else if(ctx.state==='running')void ctx.suspend().catch(()=>{})
  }
  play(cues:Cue[],air:Air){
    if(!this.playing)return
    this.orchestra!.surround(air)
    for(const cue of cues)this.orchestra!.play(cue)
  }
  dispose(){
    this.wanted=false
    for(const type of ['pointerdown','keydown'] as const)window.removeEventListener(type,this.wake,true)
    document.removeEventListener('visibilitychange',this.follow)
    if(this.ctx&&this.ctx.state!=='closed')void this.ctx.close().catch(()=>{})
  }
}
