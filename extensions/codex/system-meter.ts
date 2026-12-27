import {execFile} from 'node:child_process'
import {cpus,freemem,totalmem} from 'node:os'

export function cpuSnapshot(cores=cpus()){
  let idle=0,total=0
  for(const {times} of cores){
    idle+=times.idle
    total+=times.idle+times.user+times.nice+times.sys+times.irq
  }
  return {idle,total,count:cores.length}
}
type Snapshot=ReturnType<typeof cpuSnapshot>
type Reading={time:number;cpu:number|null;used:number;total:number;pressure?:number;mac:boolean}

export function cpuPercent(before:Snapshot|undefined,after:Snapshot){
  if(!before||before.count!==after.count)return null
  const elapsed=after.total-before.total,idle=after.idle-before.idle
  if(elapsed<=0||idle<0||idle>elapsed)return null
  return Math.round(100*(elapsed-idle)/elapsed)
}

export class SystemMeter {
  private previous?:Snapshot
  private timer?:ReturnType<typeof setInterval>
  private latest?:Reading
  constructor(private send:(reading:Reading)=>void){}
  visible(on:boolean){
    if(!on){this.dispose();return}
    if(this.timer){
      if(this.latest)this.send(this.latest)
      return
    }
    const mac=process.platform==='darwin'
    let pressure:number|undefined,checked=-Infinity
    const sample=()=>{
      if(mac&&Date.now()-checked>=6000){
        checked=Date.now()
        execFile('/usr/sbin/sysctl',['-n','kern.memorystatus_vm_pressure_level'],{timeout:1200},(error,out)=>{
          pressure=!error&&/^(1|2|4)$/.test(out.trim())?Number(out):undefined
        })
      }
      const now=cpuSnapshot(),total=totalmem()
      this.latest={time:Date.now(),cpu:cpuPercent(this.previous,now),used:total-freemem(),total,pressure,mac}
      this.previous=now
      this.send(this.latest)
    }
    sample()
    this.timer=setInterval(sample,2000)
  }
  dispose(){
    clearInterval(this.timer)
    this.timer=undefined
    this.previous=undefined
    this.latest=undefined
  }
}
