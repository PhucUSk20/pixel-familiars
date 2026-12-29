import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {buildSync} from 'esbuild'

const require=createRequire(import.meta.url)

test('the 3D button saves the setting and reloads the island in both directions',async()=>{
  const folder=mkdtempSync(join(tmpdir(),'spark-3d-')),values:Record<string,unknown>={},targets:unknown[]=[]
  const changed=new Set<(e:unknown)=>void>(),disposable={dispose(){}}
  const uri=(fsPath:string):any=>({fsPath,scheme:'file',toString:()=>'https://spark.test/'+fsPath})
  const messages:any[]=[]
  const data=Buffer.from('glTF')
  let selected:Uint8Array=data,choice=1
  let edit:(e:unknown)=>void=()=>{}
  const document={}
  const vscode={
    tasks:{taskExecutions:[],onDidStartTask:()=>disposable,onDidEndTask:()=>disposable},
    Uri:{joinPath:(base:{fsPath:string},...parts:string[])=>uri(join(base.fsPath,...parts))},
    Disposable:{from:(...all:{dispose():void}[])=>({dispose:()=>all.forEach(d=>d.dispose())})},ConfigurationTarget:{Global:1,Workspace:2},EventEmitter:class{event=()=>disposable;fire(){}},
    env:{},commands:{executeCommand:async()=>{}},
    window:{activeTextEditor:{document},showQuickPick:(options:unknown[])=>options[choice],showOpenDialog:()=>[uri('selected.glb')],
      showInformationMessage:()=>{},showErrorMessage:(message:string)=>messages.push({error:message}),state:{focused:true},onDidChangeWindowState:()=>disposable},
    workspace:{
      onDidChangeTextDocument:(fn:typeof edit)=>{edit=fn;return disposable},
      fs:{stat:()=>({size:selected.length}),readFile:()=>selected},
      getConfiguration:()=>({get:(k:string,d:unknown)=>values[k]??d,inspect:()=>({}),update:async(k:string,v:unknown,target:unknown)=>{
        values[k]=v;targets.push(target)
        for(const f of changed)f({affectsConfiguration:(name:string)=>name==='pixelPet.'+k})
      }}),
      onDidChangeConfiguration:(f:(e:unknown)=>void)=>{changed.add(f);return disposable},
    },
  }
  const code=buildSync({entryPoints:['extensions/codex/arena.ts'],platform:'node',bundle:true,external:['vscode'],write:false}).outputFiles[0].text
  const mod={exports:{} as any}
  new Function('require','module',code)((name:string)=>name==='vscode'?vscode:require(name),mod)
  const context={extension:{packageJSON:{version:'1.2.3'}},extensionUri:uri(folder),globalStorageUri:uri(folder),globalState:{get:()=>undefined},subscriptions:[]}
  let work:(mood:unknown)=>void=()=>{}
  const arena=new mod.exports.Arena(context,{subscribe:()=>disposable,visible:()=>{},work:(f:typeof work)=>{work=f;return disposable}})
  let receive:(m:unknown)=>void=()=>{},gone=()=>{}
  const view={description:'',visible:true,onDidChangeVisibility:()=>disposable,onDidDispose:(f:()=>void)=>{gone=f},
    webview:{html:'',cspSource:'https://spark.test',asWebviewUri:(u:unknown)=>u,postMessage:async(m:unknown)=>{messages.push(m);return true},onDidReceiveMessage:(f:typeof receive)=>{receive=f;return disposable}}}
  try{
    arena.resolveWebviewView(view)
    assert.equal(view.description,'v1.2.3')
    assert.match(view.webview.html,/data-spark3d="false"/)
    assert.doesNotMatch(view.webview.html,/data-world3d=/)
    receive({type:'spark-3d-set',on:true});await new Promise(setImmediate)
    assert.equal(values.spark3d,true)
    assert.match(view.webview.html,/data-world3d="[^"]+spark3d\.js"/)
    assert.doesNotMatch(view.webview.html,/<img [^>]*\ssrc="https/)
    await arena.chooseModel()
    assert.match(messages.at(-1).error,/GLB 2.0/)
    const make=(external:boolean)=>{
      const json=JSON.stringify({asset:{version:'2.0'},meshes:[{}],buffers:[{byteLength:4}],
        images:external?[{uri:'https://example.com/texture.png'}]:[]})
      const header=Buffer.from(json.padEnd(Math.ceil(json.length/4)*4))
      const words=(...values:number[])=>Buffer.from(new Uint32Array(values).buffer)
      return Buffer.concat([words(0x46546c67,2,32+header.length,header.length,0x4e4f534a),header,words(4,0x004e4942,0)])
    }
    selected=make(true)
    await arena.chooseModel()
    assert.match(messages.at(-1).error,/Embed all/)
    selected=make(false)
    await arena.chooseModel()
    const expected={type:'spark-model',slot:'Palkia',data:new Uint8Array(selected).buffer}
    // The page hears which models there are and asks for the ones it needs. Nothing is sent before that.
    assert.deepEqual(messages.pop(),{type:'spark-roster',available:['Palkia']})
    receive({type:'spark-models-ready'});await new Promise(setImmediate)
    assert.deepEqual(messages.pop(),{type:'spark-roster',available:['Palkia']})
    receive({type:'spark-load',slot:'Palkia'})
    for(let i=0;i<100&&!messages.some(m=>m.type==='spark-model');i++)await new Promise(resolve=>setTimeout(resolve,5))
    assert.deepEqual(messages.pop(),expected)
    await arena.chooseModel(true)
    assert.deepEqual(messages.pop(),{type:'spark-roster',available:[]})
    choice=7
    await arena.chooseModel()
    assert.deepEqual(messages.pop(),{type:'spark-roster',available:['Mewtwo']})
    receive({type:'spark-load',slot:'Mewtwo'})
    for(let i=0;i<100&&!messages.some(m=>m.type==='spark-model');i++)await new Promise(resolve=>setTimeout(resolve,5))
    assert.deepEqual(messages.pop(),{...expected,slot:'Mewtwo'})
    await arena.chooseModel(true)
    assert.deepEqual(messages.pop(),{type:'spark-roster',available:[]})
    receive({type:'spark-3d-set',on:'yes'});await new Promise(setImmediate)
    assert.equal(values.spark3d,true,'only booleans are accepted')
    // Seeing through scenery is a setting too. The page follows it without a reload.
    assert.match(view.webview.html,/data-spark-through="false"/)
    const html=view.webview.html
    receive({type:'spark-through-set',on:true});await new Promise(setImmediate)
    assert.equal(values.spark3dSeeThrough,true);assert.equal(view.webview.html,html)
    assert.deepEqual(messages.pop(),{type:'spark-through',on:true})
    // Reactions to the work can be switched off. The island hears moods only once it is ready.
    assert.match(html,/data-spark-reactions="true"/)
    const mood={busy:true,running:false,failing:false,passed:0,fresh:false}
    work(mood);assert.ok(!messages.some(m=>m.type==='spark-work'));receive({type:'arena-ready'})
    edit({document,contentChanges:[{}]})
    assert.ok(messages.some(m=>m.type==='spark-activity'&&m.edited>0))
    assert.deepEqual(messages.find(m=>m.type==='spark-work'),{type:'spark-work',work:mood});messages.length=0
    receive({type:'spark-reactions-set',on:false});await new Promise(setImmediate)
    assert.equal(values.spark3dReactions,false);assert.ok(messages.some(m=>m.type==='spark-reactions'&&m.on===false))
    // Sound is off until somebody asks for it. The page follows the switch and the volume without a reload.
    assert.match(html,/data-spark-sound="false" data-spark-bell="50" data-spark-volume="50"/)
    const saved={type:'spark-sound',on:false,mode:'living',events:'all',volume:50,water:100,wind:100,rain:100,nature:100,battle:75,bell:50,pets:true,petVolume:100}
    for(const change of [{mode:'zen',on:true},{volume:20},{wind:36},{rain:0},{water:60},{battle:74},{nature:63},{bell:0},{events:'done'},{bell:80},{pets:false},{petVolume:40},{on:false}]){
      receive({type:'spark-sound-set',...change});await new Promise(setImmediate)
      Object.assign(saved,change);assert.deepEqual(messages.pop(),saved)
    }
    const writes=targets.length
    for(const wrong of [{on:'yes'},{volume:900},{volume:'loud'},{bell:false},{bell:-1},{bell:301},{pets:1},{petVolume:101},{water:NaN},{wind:-1},{events:'always'},{mode:'constructor'}])receive({type:'spark-sound-set',...wrong})
    await new Promise(setImmediate);assert.equal(targets.length,writes)
    assert.equal(values.spark3dSound,false);assert.equal(values.spark3dVolume,20);assert.equal(values.spark3dBellVolume,80)
    // The number and the size of the spirits follow their sliders, and nothing but valid numbers.
    assert.match(html,/data-spark-spirits="100" data-spark-spirit-size="100" data-spark-aura="100"/)
    receive({type:'spark-spirits-set',count:0});await new Promise(setImmediate)
    assert.deepEqual(messages.pop(),{type:'spark-spirits',count:0,size:100,aura:100,season:'calendar',style:'mixed',glitter:true,ancients:true,disasters:true,ruins:true,signs:true,wills:true,festivals:true})
    receive({type:'spark-spirits-set',size:150});await new Promise(setImmediate)
    assert.deepEqual(messages.pop(),{type:'spark-spirits',count:0,size:150,aura:100,season:'calendar',style:'mixed',glitter:true,ancients:true,disasters:true,ruins:true,signs:true,wills:true,festivals:true})
    receive({type:'spark-spirits-set',aura:50});await new Promise(setImmediate)
    assert.deepEqual(messages.pop(),{type:'spark-spirits',count:0,size:150,aura:50,season:'calendar',style:'mixed',glitter:true,ancients:true,disasters:true,ruins:true,signs:true,wills:true,festivals:true})
    receive({type:'spark-spirits-set',season:'winter'});await new Promise(setImmediate);receive({type:'spark-spirits-set',style:'fox'});await new Promise(setImmediate)
    assert.deepEqual(messages.pop(),{type:'spark-spirits',count:0,size:150,aura:50,season:'winter',style:'fox',glitter:true,ancients:true,disasters:true,ruins:true,signs:true,wills:true,festivals:true})
    assert.match(html,/data-spark-season="calendar" data-spark-spirit-style="mixed" data-spark-pet-sound="true" data-spark-pet-volume="100"/)
    for(const v of ['cycle','autumn'])assert.match(html,new RegExp('<option value="'+v+'">'));assert.match(html,/<option value="pilgrim">Ghost pilgrims</)
    receive({type:'spark-spirits-set',festivals:false});await new Promise(setImmediate)
    assert.deepEqual(messages.pop(),{type:'spark-spirits',count:0,size:150,aura:50,season:'winter',style:'fox',glitter:true,ancients:true,disasters:true,ruins:true,signs:true,wills:true,festivals:false})
    receive({type:'spark-spirits-set',glitter:false});await new Promise(setImmediate)
    assert.equal(messages.pop().glitter,false)
    for(const wrong of [{glitter:'off'},{count:'many'},{count:-1},{size:900},{size:NaN},{aura:151},{season:'monsoon'},{style:3},{festivals:'no'}])receive({type:'spark-spirits-set',...wrong})
    await new Promise(setImmediate);assert.equal(values.spark3dSpirits,0);assert.equal(values.spark3dSpiritSize,150)
    receive({type:'spark-3d-set',on:false});await new Promise(setImmediate)
    assert.doesNotMatch(view.webview.html,/data-world3d=/)
    assert.deepEqual(targets,Array(25).fill(1))
  }finally{gone();arena.dispose();rmSync(folder,{recursive:true,force:true})}
})
