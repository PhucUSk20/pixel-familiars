import {createHash,randomUUID} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,renameSync,unwatchFile,watchFile,writeFileSync} from 'node:fs'
import {join} from 'node:path'

// VS Code syncs view visibility between windows. Keep the selection separate
// and expose only a local context key to the workbench in each window.
export class SparkOwner {
  private readonly key:string
  private readonly file:string
  private selected=false
  private closed=false

  constructor(root:string,workspace:string|undefined,focused:boolean,private readonly change:(active:boolean)=>void){
    this.key=createHash('sha256').update(workspace??randomUUID()).digest('hex')
    mkdirSync(root,{recursive:true})
    this.file=join(root,'spark-window')
    watchFile(this.file,{interval:400,persistent:false},this.refresh)
    if(focused)this.initialize()
    else this.refresh()
  }

  get active(){return this.selected}

  initialize(){
    if(this.closed)return
    if(existsSync(this.file)){this.refresh();return}
    try{writeFileSync(this.file,this.key,{flag:'wx'})}
    catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST')throw e}
    this.refresh()
  }

  private refresh=()=>{
    if(this.closed)return
    let next=false
    try{next=readFileSync(this.file,'utf8')===this.key}
    catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')console.warn('Spark selection unavailable',e)}
    if(this.selected===next)return
    this.selected=next
    this.change(next)
  }

  select(show=true){
    if(this.closed)return
    this.refresh()
    if(this.active===show)return
    const tmp=this.file+'.'+randomUUID()
    writeFileSync(tmp,show?this.key:'hidden',{flag:'wx'})
    renameSync(tmp,this.file)
    this.refresh()
  }

  dispose(){
    this.closed=true
    unwatchFile(this.file,this.refresh)
  }
}
