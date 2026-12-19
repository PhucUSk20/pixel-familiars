import {spawn,type ChildProcessWithoutNullStreams} from 'node:child_process'
import {createInterface} from 'node:readline'

/** A single in-flight sample shared by the sidebar and the native player. */
export class SparkTasks {
  private child?:ChildProcessWithoutNullStreams
  private timer?:NodeJS.Timeout
  private latest?:object
  constructor(private executable:string,private send:(data:object)=>void){}

  visible(on:boolean){
    if(!on){this.dispose();return}
    if(this.child){
      if(this.latest)this.send(this.latest)
      return
    }
    const child=this.child=spawn(this.executable,['--memory'],{windowsHide:true,stdio:'pipe'})
    const stop=()=>{
      if(this.child!==child)return
      this.dispose()
      this.send({type:'tasks',top:[]})
    }
    child.once('error',stop)
    child.once('exit',stop)
    child.stdin.on('error',stop)
    child.stderr.resume()
    const sample=()=>{
      if(child===this.child&&child.stdin.writable)child.stdin.write('sample\n')
    }
    createInterface({input:child.stdout}).on('line',line=>{
      if(child!==this.child)return
      try{
        const {top,icon}=JSON.parse(line)
        this.latest={type:'tasks',top,icon}
      }catch{stop();return}
      this.send(this.latest)
      this.timer=setTimeout(sample,6000)
    })
    sample()
  }

  dispose(){
    clearTimeout(this.timer)
    this.latest=undefined
    this.child?.stdin.end()
    this.child=undefined
  }
}
