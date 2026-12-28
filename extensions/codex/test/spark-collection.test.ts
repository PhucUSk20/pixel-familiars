import {test} from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {blank,journal} from '../spark-journal'
import {rules,defaultPrefs,writeBackup,restoreBackup,snapshot,parseIndex} from '../spark-backup'
import {Activity,FrameBudget,graphics} from '../world3d/graphics'
import {createRequire} from 'node:module'

const pkg=createRequire(import.meta.url)('../../../package.json')
const schema=rules(pkg.contributes.configuration.properties)
const state=snapshot({
  config:Object.fromEntries(Object.entries(schema).map(([k,v])=>[k,v.default])),
  prefs:defaultPrefs,
  journal:{...blank(),relics:['flute'],memories:[{relic:'flute',map:'sinnoh',at:Date.now()}]}
},schema)

test('all target rates preserve fractional intervals and slow down out of focus',()=>{
  for(const [mode,fps] of Object.entries({eco:12,balanced:24,high:30,cinematic:60,adaptive:30})){
    const b=new FrameBudget(graphics(mode))
    for(const focus of [true,false]){
      b.reset()
      let frames=0
      for(let i=0;i<600;i++)if(b.ready(i*1000/60,focus))frames++
      assert.equal(frames,10*(focus?fps:5))
    }
  }
  assert.equal(graphics('other'),'high')
})
test('adaptive drops under sustained GPU or CPU pressure and recovers slowly',()=>{
  for(const [interval,cost] of [[100,1],[42,40]]){
    const b=new FrameBudget('adaptive')
    for(let i=1;i<55;i++)b.sample(i*interval,cost)
    assert.equal(b.quality,'high')
    assert.equal(b.profile.fps,8)
    b.reset()
    for(let i=1;i<44;i++)b.sample(i*125,2)
    assert.equal(b.profile.fps,8)
    for(let i=44;i<54;i++)b.sample(i*125,2)
    assert.equal(b.profile.fps,15)
    assert.equal(b.profile.pixels,900000)
  }
})
test('schema migration uses stable slots and never accepts unrelated settings',()=>{
  assert.equal(state.config.spark3dGraphics,'high')
  assert.ok(!('session' in schema))
  const old={format:1,version:'0.1.0',files:[{slot:0,size:52,kind:'cry',sha256:'0'.repeat(64)}],
    state:{...state,config:{spark3dBellVolume:250},journal:{...blank(),memories:undefined}}}
  const parse=(x:object)=>parseIndex(Buffer.from(JSON.stringify({...old,...x})),schema)
  const migrated=parse({})
  assert.equal(migrated.files[0].slot,'Dialga')
  assert.deepEqual(migrated.state.journal.memories,[])
  assert.equal(migrated.state.config.spark3dGraphics,'high')
  assert.equal(migrated.state.config.spark3dBellVolume,100)
  assert.throws(()=>parse({format:3}),/version/)
  assert.throws(()=>parse({files:[...old.files,...old.files]}),/duplicate/)
  assert.throws(()=>parse({files:[{...old.files[0],slot:'../../outside'}]}))
  for(const config of [{other:true},{spark3dGraphics:42},{spark3dVolume:999},{hiddenPets:['unknown']}]){
    assert.throws(()=>snapshot({...state,config},schema))
  }
  assert.throws(()=>journal({...blank(),views:{valley:{spot:null}}}))
})
test('restore stages verified models, recordings and progress, cancellation and rollback preserve originals',async t=>{
  const root=await mkdtemp(join(tmpdir(),'spark-test-'))
  t.after(()=>rm(root,{recursive:true,force:true}))
  const backup=join(root,'pets.spark'),model=join(root,'spark-models','2.glb'),cry=join(root,'spark-cries','1.sound')
  await mkdir(join(root,'spark-models'));await mkdir(join(root,'spark-cries'))
  const glb=await readFile('extensions/codex/models/terapagos-stellar.glb'),sound=await readFile('extensions/codex/world3d/audio/bird.wav')
  await writeFile(model,glb);await writeFile(cry,sound)
  assert.equal((await writeBackup(root,backup,state,pkg.version)).length,2)
  await writeFile(model,'old');await writeFile(cry,'old')
  const yes=async()=>true,unchanged=async()=>{
    assert.equal(await readFile(model,'utf8'),'old');assert.equal(await readFile(cry,'utf8'),'old')
  }
  assert.equal(await restoreBackup(root,backup,schema,async()=>false,async()=>assert.fail()),false)
  await unchanged()
  await assert.rejects(restoreBackup(root,backup,schema,yes,async()=>{throw Error('settings failed')}),/settings failed/)
  await unchanged()
  const raw=await readFile(backup)
  for(const pos of [0,raw.length-50,raw.length-1]){
    const damaged=Buffer.from(raw)
    damaged[pos]^=1
    await writeFile(backup,damaged)
    await assert.rejects(restoreBackup(root,backup,schema,async()=>assert.fail(),async()=>assert.fail()),/Damaged|Invalid/)
    await unchanged()
  }
  await writeFile(backup,raw.subarray(5))
  await assert.rejects(restoreBackup(root,backup,schema,yes,async()=>assert.fail()),/Damaged|Missing/)
  await unchanged()
  await writeFile(backup,raw)
  assert.ok(await restoreBackup(root,backup,schema,yes,async restored=>assert.deepEqual(restored,state)))
  assert.deepEqual(await readFile(model),glb)
  assert.deepEqual(await readFile(cry),sound)
})

test('host exports only Spark data, waits for an explicit choice and rolls back settings on a failed restore',async t=>{
  const {buildSync}=await import('esbuild')
  const root=await mkdtemp(join(tmpdir(),'spark-host-'))
  t.after(()=>rm(root,{recursive:true,force:true}))
  const file={fsPath:join(root,'collection.spark')}
  const config=new Map<string,unknown>([['spark3dGraphics','eco'],['spark3dVolume',35],['session','private']])
  const stored=new Map<string,unknown>([['spark.preferences.v1',{...defaultPrefs,zoom:125}],['spark.journal.v1',state.journal]])
  const errors:string[]=[],reviews:string[]=[]
  let answer='cancel',fail=false
  function createWebviewPanel(){
    let close=()=>{},receive=(message:string)=>{}
    return {
      onDidDispose(f:()=>void){close=f},dispose:()=>close(),
      webview:{
        onDidReceiveMessage(f:typeof receive){receive=f},
        set html(s:string){assert.match(s,/Review your Spark/);queueMicrotask(()=>receive('next'))},
        async postMessage(m:{done:boolean;summary:string}){
          assert.equal(m.done,true)
          reviews.push(m.summary)
          setImmediate(()=>receive(answer))
          return true
        }
      }
    }
  }
  const vscode={
    Uri:{joinPath:()=>({})},ConfigurationTarget:{Global:1,Workspace:2},ViewColumn:{Active:1},
    window:{showSaveDialog:()=>file,showOpenDialog:()=>[file],showInformationMessage(){},showErrorMessage:(s:string)=>errors.push(s),createWebviewPanel},
    workspace:{getConfiguration:()=>({
      get:(key:string,fallback:unknown)=>config.get(key)??fallback,
      inspect:(key:string)=>({globalValue:config.get(key)}),
      update:async(key:string,value:unknown)=>{
        if(fail&&key==='spark3dVolume')throw Error('denied')
        config.set(key,value)
      }
    })}
  }
  const context={
    globalStorageUri:{fsPath:root},extensionUri:{fsPath:root},extension:{packageJSON:pkg},
    globalState:{get:(key:string,def:unknown)=>stored.get(key)??def,update:async(key:string,value:unknown)=>{stored.set(key,value)}}
  }
  const host=buildSync({entryPoints:['extensions/codex/arena.ts'],platform:'node',bundle:true,external:['vscode'],write:false})
  const mod={exports:{} as any},require=createRequire(import.meta.url)
  new Function('require','module',host.outputFiles[0].text)((id:string)=>id==='vscode'?vscode:require(id),mod)
  const arena=new mod.exports.Arena(context)
  t.after(()=>arena.dispose())
  await arena.collection('export')
  assert.deepEqual(errors,[])
  assert.equal((await readFile(file.fsPath)).includes('private'),false)
  config.set('spark3dGraphics','high');config.set('spark3dVolume',60)
  stored.clear()
  await arena.collection('restore')
  assert.equal(reviews.length,1)
  assert.equal(config.get('spark3dGraphics'),'high')
  assert.equal(stored.size,0)
  answer='save';fail=true
  await arena.collection('restore')
  assert.match(errors.pop()!,/denied/)
  assert.equal(config.get('spark3dGraphics'),'high')
  fail=false
  await arena.collection('restore')
  assert.deepEqual(errors,[])
  assert.equal(config.get('spark3dGraphics'),'eco')
  assert.equal(config.get('spark3dVolume'),35)
  assert.equal(config.get('session'),'private')
  assert.deepEqual(stored.get('spark.journal.v1'),state.journal)
  assert.deepEqual(stored.get('spark.preferences.v1'),{...defaultPrefs,zoom:125})
})

test('Adaptive prioritizes pressure over play, coding and background work',()=>{
  const a=new Activity(),b=new FrameBudget('adaptive')
  assert.equal(a.target(1,false,false),30)
  assert.equal(a.target(1,true,false),12)
  a.editingUntil=5000
  assert.equal(a.target(1,true,false),15)
  a.system(2,42,100,true,1)
  assert.equal(a.target(2,true,true),60)
  a.building=true
  b.update(a.target(2,false,true),a.building)
  assert.equal(b.quality,'high')
  assert.equal(b.profile.fps,60)
  a.system(3,42,80,true,2)
  assert.equal(a.target(4,true,true),8)
  assert.equal(a.target(7000,false,false),12)
  a.building=false
  a.system(7001,90,40,false)
  assert.equal(a.target(7002,false,false),8)
  assert.equal(a.target(14000,false,false),30)
  a.system(14001,10,97,false)
  assert.equal(a.target(14002,false,false),8)
})
