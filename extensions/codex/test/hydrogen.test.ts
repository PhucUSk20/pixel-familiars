import {test} from 'node:test'
import assert from 'node:assert/strict'
import {dailyWindow,hydrogenTurns,HydrogenMonitor} from '../hydrogen'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

test('Pacific reset changes with daylight saving',()=>{
  for(const [date,hours] of [['2026-03-08',23],['2026-11-01',25],['2026-12-12',24]] as const){
    const {reset,start}=dailyWindow(Date.parse(date+'T12:00Z'))
    assert.equal(reset*1000-start,hours*3600000)
  }
})

test('only saved Google Hydrogen turns count, context excludes summaries and messages',async()=>{
  const now=Date.now(),modelId='gemini/Google/models/gemini-4-hydrogen'
  const turn={modelId,timestamp:now,message:'private'}
  const data=[
    {kind:0,v:{requests:[{...turn,modelId:'copilot/gemini-4-hydrogen'},turn]}},
    {kind:2,k:['requests'],v:[{...turn,timestamp:now-1}]},
    {kind:1,k:['requests',1,'result'],v:{metadata:{summary:{usage:{prompt_tokens:42}}}}}
  ].map(x=>JSON.stringify(x)).join('\n')
  assert.deepEqual(hydrogenTurns(data+'\n{'),[{time:now},{time:now-1}])
  const dir=await mkdtemp(join(tmpdir(),'spark-'))
  try {
    const monitor=new HydrogenMonitor(dir),file=join(dir,'ab.jsonl')
    await writeFile(file,data)
    assert.equal((await monitor.sample(now)).count,2)
    await writeFile(file,data+'\n'+JSON.stringify({kind:1,k:['requests',1,'result'],v:{usage:{prompt_tokens:220000}}}))
    assert.equal((await monitor.sample(now)).context,78)
    assert.equal((await monitor.sample(now+26*3600000)).count,0)
  }finally{await rm(dir,{recursive:true})}
})
