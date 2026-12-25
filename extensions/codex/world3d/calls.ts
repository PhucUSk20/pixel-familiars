import type {Slot} from '../spark-glb'
import bell from './audio/bell.wav'
import brook from './audio/brook.wav'

export const pitchOf=(size:number)=>Math.max(36,Math.min(170,150*Math.pow(Math.max(.6,size)/1.6,-.62)))

/** How loud every cry is made, as the mean of its loud part, and the highest peak that is left. */
const LEVEL=.2,PEAK=.9
type Cry={buffer:AudioBuffer;gain:number}
/** Recordings differ in level. Brings a cry to the common one, by its loudest quarter so that a long tail does not count. */
export function levelOf(data:Float32Array){
  const step=1024,power:number[]=[];let peak=0
  for(let i=0;i<data.length;i+=step){
    let sum=0,n=0
    for(let k=i;k<Math.min(i+step,data.length);k++){const v=data[k];sum+=v*v;n++;peak=Math.max(peak,Math.abs(v))}
    power.push(sum/n)
  }
  power.sort((a,b)=>b-a)
  const loud=power.slice(0,Math.max(1,Math.ceil(power.length/4))),rms=Math.sqrt(loud.reduce((a,b)=>a+b,0)/loud.length)
  return rms>1e-4?Math.min(LEVEL/rms,PEAK/peak):0
}

/** The cries that the viewer has imported, and the two sounds of the island itself.
    A cry plays as it was recorded: its pitch and length are part of who the pet is. A pet without one stays silent. */
export class CallBank {
  private readonly buffers=new Map<Uint8Array,AudioBuffer>()
  private readonly cries=new Map<Slot,Cry>()
  constructor(private readonly ctx:BaseAudioContext){}
  // Our own fixed-format clips are bundled offline and read at once, so that the first
  // stroke after a click also works in an OfflineAudioContext.
  private read(bytes:Uint8Array){
    const ready=this.buffers.get(bytes)
    if(ready)return ready
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
    if(view.getUint32(0)!==0x52494646||view.getUint32(8)!==0x57415645||view.getUint32(12)!==0x666d7420||
       view.getUint16(20,true)!==1||view.getUint16(22,true)!==1||view.getUint16(34,true)!==16||
       view.getUint32(36)!==0x64617461||view.getUint32(40,true)!==bytes.length-44)
      throw Error('Spark sound needs canonical mono PCM16 WAV')
    const buffer=this.ctx.createBuffer(1,(bytes.length-44)/2,view.getUint32(24,true))
    const data=buffer.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=view.getInt16(44+i*2,true)/32768
    this.buffers.set(bytes,buffer)
    return buffer
  }
  water(){return this.read(brook)}
  bell(){return this.read(bell)}
  /** Takes a recording in. One that cannot be decoded leaves its pet silent. */
  async learn(slot:Slot,bytes:ArrayBuffer){
    try{
      // Decoding takes the memory away, and the page may need the bytes again.
      const buffer=await this.ctx.decodeAudioData(bytes.slice(0))
      if(buffer.duration>12)throw Error('longer than 12 seconds')
      this.cries.set(slot,{buffer,gain:levelOf(buffer.getChannelData(0))})
    }catch(e){this.cries.delete(slot);console.warn('Spark cry of '+slot+':',e)}
  }
  forget(){this.cries.clear()}
  knows(slot:Slot|undefined){return !!slot&&this.cries.has(slot)}
  /** Returns when the cry has ended. */
  play(slot:Slot,at:number,to:AudioNode){
    const {buffer,gain}=this.cries.get(slot)!,source=this.ctx.createBufferSource(),level=this.ctx.createGain()
    source.buffer=buffer;level.gain.value=gain
    source.connect(level);level.connect(to);source.start(at)
    return at+buffer.duration
  }
}
