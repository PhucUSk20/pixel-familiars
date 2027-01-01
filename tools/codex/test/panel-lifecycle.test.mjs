import {test} from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {runInNewContext} from 'node:vm'
import {mkdtemp, readFile, readdir, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join, resolve} from 'node:path'

test('observer resources exist only while Companion or Arena is visible', async () => {
  const manifest = JSON.parse(await readFile('package.json', 'utf8'))
  assert.ok(!manifest.activationEvents.includes('onStartupFinished'), 'VS Code startup must not activate the extension')
  const directory = await mkdtemp(join(tmpdir(), 'pixel-panel-lifecycle-'))
  const bundle = await build({entryPoints:['extensions/codex/extension.ts'], tsconfig:'tsconfig.codex.json', bundle:true, write:false, platform:'node', format:'cjs', external:['vscode']})
  const providers = new Map(), commands = new Map(), intervals = new Set(), watchers = new Set()
  const subscriptions = [], messages = [], errors = []
  let projectWatchers = 0, fetches = 0, visibility, disposed
  const disposable = () => ({dispose(){}})
  const event = () => disposable()
  const config = {get: (_key, fallback) => fallback}
  const vscode = {
    env: { remoteName: undefined },
    workspace: {
      isTrusted:true, workspaceFolders:[], getConfiguration:()=>config,
      createFileSystemWatcher:()=>{projectWatchers++;return {dispose(){projectWatchers--},onDidChange:event,onDidCreate:event,onDidDelete:event}},
      onDidChangeTextDocument:event,onDidChangeConfiguration:event,onDidChangeWorkspaceFolders:event,onDidSaveTextDocument:event,
    },
    window: {
      createOutputChannel:()=>({appendLine:value=>errors.push(value),dispose(){}}),
      registerWebviewViewProvider:(id,provider)=>{providers.set(id,provider);return disposable()},
    },
    commands:{registerCommand:(id,handler)=>{commands.set(id,handler);return disposable()}},
    languages:{onDidChangeDiagnostics:event,getDiagnostics:()=>[]},
    tasks:{onDidStartTask:event,onDidEndTask:event,onDidEndTaskProcess:event,taskExecutions:[],fetchTasks:async()=>{fetches++;return []}},
    Uri:{joinPath:(uri,...parts)=>({fsPath:join(uri.fsPath,...parts)})},
  }
  const context = {
    extension:{packageJSON:{version:'0.41.0'}},extensionUri:{fsPath:resolve('.')},subscriptions,
    globalState:{get(){},async update(){}},workspaceState:{get(){},async update(){}},
  }
  const require = createRequire(import.meta.url), host = {exports:{}}
  const fs = {...require('node:fs'),watch:()=>{
    const watcher={on(){return watcher},close(){watchers.delete(watcher)}}
    watchers.add(watcher);return watcher
  }}
  const settle = async () => {for(let i=0;i<30;i++)await new Promise(done=>setTimeout(done,5))}
  try {
    runInNewContext(bundle.outputFiles[0].text, {
      module:host,exports:host.exports,require:name=>name==='vscode'?vscode:name==='node:fs'?fs:require(name),
      process:{...process,env:{...process.env,CODEX_HOME:directory}},Buffer,console,TextEncoder,setTimeout,clearTimeout,
      setInterval:handler=>{intervals.add(handler);return handler},clearInterval:handler=>intervals.delete(handler),
    })
    host.exports.activate(context)
    const companion = providers.get('pixelPet.companion')
    companion.settingsChanged()
    await settle()
    assert.deepEqual(await readdir(directory), [], 'activation and hidden settings changes do not create bridge files')
    assert.equal(intervals.size,0);assert.equal(watchers.size,0);assert.equal(projectWatchers,0);assert.equal(fetches,0)
    const view = {
      visible:true,onDidChangeVisibility:handler=>{visibility=handler;return disposable()},onDidDispose:handler=>{disposed=handler;return disposable()},
      webview:{asWebviewUri:()=>'/webview.js',onDidReceiveMessage:event,postMessage:async value=>{messages.push(value);return true}},
    }
    companion.resolveWebviewView(view)
    await settle()
    assert.equal(intervals.size,1);assert.equal(watchers.size,2);assert.equal(projectWatchers,1);assert.equal(fetches,1)
    view.visible=false;visibility()
    assert.equal(intervals.size,0);assert.equal(watchers.size,0);assert.equal(projectWatchers,0)
    const count=messages.length
    await companion.poll(true)
    assert.equal(messages.length,count,'forced poll does no work while hidden')
    companion.setArenaVisible(true)
    await settle()
    assert.equal(intervals.size,1);assert.equal(watchers.size,2);assert.equal(projectWatchers,0,'Arena usage does not need workspace file monitoring')
    companion.setArenaVisible(false)
    view.visible=true;visibility();view.visible=false;visibility()
    await settle()
    assert.equal(intervals.size,0);assert.equal(watchers.size,0,'an in-flight bridge setup cannot reattach hidden watchers')
    view.visible=true;visibility()
    await settle()
    assert.equal(intervals.size,1);assert.equal(watchers.size,2);assert.equal(projectWatchers,1)
    disposed()
    assert.equal(intervals.size,0);assert.equal(watchers.size,0);assert.equal(projectWatchers,0)
    assert.deepEqual(errors,[])
  } finally {
    for(const subscription of subscriptions)subscription.dispose()
    await settle()
    await rm(directory,{recursive:true,force:true})
  }
})
