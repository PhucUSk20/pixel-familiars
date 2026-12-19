import test from 'node:test'
import assert from 'node:assert/strict'
import {cpuPercent,cpuSnapshot,SystemMeter} from '../system-meter'

test('CPU measures busy time over a sampling interval across all cores',()=>{
  const core=(idle:number,user:number)=>({model:'test',speed:1,times:{idle,user,sys:0,nice:0,irq:0}})
  const a=cpuSnapshot([core(10,20),core(15,20)])
  const b=cpuSnapshot([core(70,60),core(105,30)])
  assert.equal(cpuPercent(a,b),25)
  for(const invalid of [undefined,b,{...a,count:1},{...a,idle:999}])assert.equal(cpuPercent(invalid,b),null)
})
test('visible surfaces share the sample and reset the baseline on hide',()=>{
  const seen:(number|null)[]=[]
  const meter=new SystemMeter(s=>{seen.push(s.cpu);assert.ok(s.used>=0&&s.used<=s.total)})
  try{
    meter.visible(true)
    meter.visible(false)
    meter.visible(true)
    assert.deepEqual(seen,[null,null])
  }finally{meter.dispose()}
})
