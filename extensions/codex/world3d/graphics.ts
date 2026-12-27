export const modes=['eco','balanced','high','cinematic','adaptive'] as const
export type Graphics=typeof modes[number]
export const graphics=(value:unknown):Graphics=>modes.includes(value as Graphics)?value as Graphics:'high'
export const labels:Record<Graphics,string>={
  eco:'Eco · 12 FPS',balanced:'Balanced · 24 FPS',high:'High · 30 FPS',cinematic:'Cinematic · 60 FPS',adaptive:'Adaptive · Auto'
}
const profiles={
  eco:{fps:12,shadow:768,pixels:260000},
  balanced:{fps:24,shadow:1536,pixels:620000},
  high:{fps:30,shadow:2048,pixels:900000},
  cinematic:{fps:60,shadow:2048,pixels:2000000},
}
const steps=['eco','balanced','high','cinematic'] as const

export class Activity {
  editingUntil=0
  playingUntil=0
  building=false
  private hotUntil=0

  system(now:number,cpu:number|null,ram:number,mac:boolean,pressure?:number){
    // macOS counts reclaimable cache as used. An unavailable pressure reading
    // there is unknown, not an indication of overload.
    if((cpu??0)>=85||(mac?(pressure??0)>=2:ram>=94))this.hotUntil=now+6500
  }
  target(now:number,busy:boolean,held:boolean){
    if(now<this.hotUntil)return 8
    if(held||now<this.playingUntil)return 60
    if(now<this.editingUntil)return 15
    return busy||this.building?12:30
  }
}

/** Sample actual throughput as well as CPU time. A saturated GPU can stall the
 * next animation callback even when the JS work itself was very short. */
export class FrameBudget {
  private detail=2
  get density(){return Math.min(this.quality==='eco'?.25:this.quality==='balanced'?.65:1,[.25,.55,1][this.detail])}
  private level=3
  private target=30
  private building=false
  update(target:number,building:boolean){
    if(this.mode!=='adaptive'||this.target===target&&this.building===building)return
    this.target=target
    this.building=building
    this.reset()
  }
  private since=0
  private count=0
  private cost=0
  private spare=0
  private due=0
  constructor(public mode:Graphics='high'){}
  get quality(){
    if(this.mode!=='adaptive')return this.mode
    return steps[Math.min(this.level,this.building||this.target<=15?0:this.target===30?2:3)]
  }
  get profile(){
    const base=profiles[this.quality]
    return this.mode==='adaptive'?{...base,fps:Math.min(this.target,[8,15,30,60][this.level])}:base
  }
  reset(){
    this.due=this.since=this.count=this.cost=this.spare=0
  }
  ready(now:number,focused:boolean){
    const interval=1000/(focused?this.profile.fps:5)
    if(now+1<this.due)return false
    // Preserve fractional intervals (especially 24 FPS on 60 Hz), skip missed frames.
    this.due=(now-this.due>=interval?now:this.due)+interval
    return true
  }
  sample(now:number,ms:number){
    if(!this.since){this.since=now;return}
    this.count++
    this.cost+=ms
    const elapsed=now-this.since
    if(elapsed<2000)return
    const load=this.cost*this.profile.fps/(1000*this.count)
    const ratio=this.count*1000/(elapsed*this.profile.fps)
    if(ratio<.84||load>.85){
      this.detail=Math.max(0,this.detail-1)
      this.level=0
      this.spare=0
    }else if(ratio>.94&&load<.38){
      if(++this.spare>=3){this.detail=Math.min(2,this.detail+1);this.level=Math.min(steps.length-1,this.level+1);this.spare=0}
    }else this.spare=0
    this.since=now
    this.cost=this.count=0
  }
}
