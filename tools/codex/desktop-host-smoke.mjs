import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {runInNewContext} from 'node:vm'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
const root=resolve('.'),require=createRequire(import.meta.url),bundle=await build({entryPoints:['extensions/codex/desktop-host.ts'],bundle:true,write:false,platform:'node',format:'cjs',external:['vscode']})
const module={exports:{}},vscode={env:{},workspace:{getConfiguration:()=>({get:()=>''})}}
runInNewContext(bundle.outputFiles[0].text,{module,exports:module.exports,require:name=>name==='vscode'?vscode:require(name),process:{...process,env:{...process.env,PIXEL_FAMILIARS_TEST:'1'}},setTimeout,clearTimeout,console,Buffer})
const {DesktopHost}=module.exports,pet=JSON.parse(await readFile('dist/desktop-pet-fixture.json','utf8')),host=new DesktopHost(root,{appendLine:()=>{}})
const until=async predicate=>{const start=Date.now();while(!predicate()){if(Date.now()-start>15000)throw new Error('Host verification timed out');await new Promise(resolve=>setTimeout(resolve,50))}}
try{
 await host.transfer(pet);assert.deepEqual(Array.from(host.currentIds),[pet.id])
 host.returnAll();await until(()=>host.currentIds.length===0)
 await host.transfer({...pet,id:'repeat'});assert.deepEqual(Array.from(host.currentIds),['repeat'])
 host.dispose();await assert.rejects(host.transfer(pet),/Arena closed/)
 const early=new DesktopHost(root,{appendLine:()=>{}}),pending=early.transfer(pet);early.dispose();await assert.rejects(pending,/Arena closed/)
 const closingView=new DesktopHost(root,{appendLine:()=>{}}),entering=closingView.transfer(pet);closingView.returnAll();await assert.rejects(entering,/Arena closed/);closingView.dispose()
 console.log('PASS: shipped host launches installed desktop, private-pipe transfer acknowledgement, return-all, repeated transfer, disposed-host rejection and startup disposal cleanup.')
}finally{host.dispose()}
