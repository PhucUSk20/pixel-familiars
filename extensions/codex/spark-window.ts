import * as vscode from 'vscode'
import {spawn,type ChildProcessWithoutNullStreams} from 'node:child_process'
import {join,relative,sep} from 'node:path'
import {createInterface} from 'node:readline'

/** A local WebView2 surface with a private, newline-delimited stdio channel. */
export class SparkWindow {
  private readonly messages=new vscode.EventEmitter<any>()
  private readonly closed=new vscode.EventEmitter<void>()
  private readonly visibility=new vscode.EventEmitter<void>()
  readonly onDidDispose=this.closed.event
  readonly onDidChangeVisibility=this.visibility.event
  readonly onDidReceiveMessage=this.messages.event
  readonly webview=this
  readonly cspSource='https://spark.invalid'
  private child?:ChildProcessWithoutNullStreams
  private timeout?:NodeJS.Timeout
  private finished=false
  private error=''
  visible=false

  constructor(private root:string,private density?:number){}

  setDensity(value:number){
    if(this.density===value)return
    this.density=value
    if(this.child?.stdin.writable)this.child.stdin.write('density '+value+'\n')
  }

  asWebviewUri(uri:vscode.Uri){
    return vscode.Uri.parse(this.cspSource+'/'+relative(this.root,uri.fsPath).split(sep).join('/'))
  }

  set html(markup:string){
    const child=this.child=spawn(join(this.root,'dist','mini','SparkMini.exe'),[],{stdio:'pipe',windowsHide:false})
    const fail=(e:Error)=>this.finish(e.message)
    child.once('error',fail)
    child.stdin.on('error',fail)
    child.stderr.on('data',chunk=>{this.error=String(chunk).slice(0,240)})
    child.once('exit',code=>this.finish(code||!this.visible?this.error||'The player closed before it was ready.':undefined))
    this.timeout=setTimeout(()=>this.finish('WebView2 took too long to start.'),20000)
    const output=createInterface({input:child.stdout})
    output.on('line',line=>{
      if(this.finished||line.length>110000)return
      let message
      try{message=JSON.parse(line)}catch{return}
      if(message?.type==='arena-ready'){
        clearTimeout(this.timeout)
        this.visible=true
        this.visibility.fire()
      }
      this.messages.fire(message)
    })
    const zoom=vscode.workspace.getConfiguration('window').get<number>('zoomLevel',0)
    const scale=this.density?'density '+this.density:'zoom '+Math.pow(1.2,zoom)
    child.stdin.write(scale+'\n'+Buffer.from(markup).toString('base64')+'\n')
  }

  postMessage(data:unknown){
    if(this.visible&&this.child?.stdin.writable)this.child.stdin.write(JSON.stringify(data)+'\n')
  }

  reveal(){
    if(this.child?.stdin.writable)this.child.stdin.write('show\n')
  }

  private finish(error?:string){
    if(this.finished)return
    this.finished=true
    clearTimeout(this.timeout)
    const child=this.child
    if(child){
      child.stdin.end()
      if(child.exitCode===null)setTimeout(()=>{if(child.exitCode===null)child.kill()},1500).unref()
    }
    this.closed.fire()
    this.closed.dispose();this.messages.dispose();this.visibility.dispose()
    if(error)void vscode.window.showErrorMessage('Spark Mini could not run. Check the Microsoft Edge WebView2 Runtime. '+error)
  }
  dispose(){this.finish()}
}
