import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {SparkOwner} from '../spark-owner'

test('Spark follows explicit selection, not focus or the shared VS Code view menu',async t=>{
  const root=mkdtempSync(join(tmpdir(),'spark-views-'))
  const events:string[]=[]
  const windows:SparkOwner[]=[]
  const open=(id:string,focused=true)=>{
    const win=new SparkOwner(root,id,focused,active=>events.push(id+(active?' on':' off')))
    windows.push(win)
    return win
  }
  t.after(()=>{
    windows.forEach(w=>w.dispose())
    rmSync(root,{recursive:true,force:true})
  })
  const b=open('B',false),a=open('A')
  b.initialize()
  assert.deepEqual(events,['A on'])
  b.select(false)
  assert.ok(a.active)
  b.select()
  for(let i=0;i<40&&a.active;i++)await sleep(50)
  assert.equal(a.active,false)
  assert.equal(b.active,true)
  assert.ok(events.includes('A off'))
  a.initialize()
  assert.equal(a.active,false)
  b.dispose()
  a.initialize()
  assert.equal(a.active,false)
  const restored=open('B')
  assert.ok(restored.active)
  restored.select(false)
  a.initialize()
  restored.initialize()
  assert.ok(!a.active&&!restored.active)
  a.select()
  assert.ok(a.active)
})
