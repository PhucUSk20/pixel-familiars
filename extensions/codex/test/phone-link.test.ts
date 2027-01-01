import {test} from 'node:test'
import assert from 'node:assert/strict'
import {connect} from 'node:net'
import {createSocket} from 'node:dgram'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {newSecret,servePhone} from '../phone-server'
import {PhoneHome} from '../phone-home'
import {findTag,openFrame,phoneSnapshot,requestForget,requestUsage,seal,sessionKey} from '../phone-wire'
import {arenaHudState} from '../arena-hud'
import {PARTS,type Part} from '../context-detail'

const sender=(port:number)=>(frame:string)=>new Promise<string>((resolve,reject)=>{
  const socket=connect(port,'127.0.0.1',()=>socket.write(frame+'\n'))
  socket.setEncoding('ascii')
  let data=''
  socket.on('data',chunk=>{data+=chunk})
  socket.on('end',()=>data?resolve(data.trim()):reject(Error('Rejected')))
  socket.on('close',()=>{if(!data)reject(Error('Rejected'))})
  socket.on('error',reject)
})
const find=(port:number,frame:string,wait=400)=>new Promise<string|undefined>(resolve=>{
  const socket=createSocket('udp4')
  const end=(value?:string)=>{clearTimeout(timer);socket.close();resolve(value)}
  const timer=setTimeout(end,wait)
  socket.on('message',data=>end(data.toString('ascii')))
  socket.send(frame,port,'127.0.0.1')
})
const usage=arenaHudState({active:{label:'private'},codex:{hp:77,mp:44,st:25},claude:{hp:58}})
const read=()=>phoneSnapshot(usage,true)

test('phone receives only usage and activity through a paired local connection',async()=>{
  const states:boolean[]=[],seen:string[]=[]
  const secret=newSecret(),other=newSecret()
  let secrets=[other,secret]
  const server=await servePhone({port:0,secrets:()=>secrets,read,connected:on=>states.push(on),seen:item=>seen.push(item)})
  const key=await sessionKey(secret),send=sender(server.port)
  try{
    await assert.rejects(send('unauthorized'))
    await assert.rejects(requestUsage(await sessionKey(newSecret()),1,send))
    assert.deepEqual(states,[])
    const result=await requestUsage(key,1,send)
    assert.deepEqual(result,{codex:usage.codex,claude:usage.claude,busy:true,claudeEnabled:false})
    assert.deepEqual(states,[true])
    assert.deepEqual(seen,[secret])
    await assert.rejects(requestUsage(key,1,send))
    usage.codex.hp=50
    assert.equal((await requestUsage(key,2,send)).codex.hp,50)
    usage.codex.hp=77
    // A second phone counts for itself.
    await requestUsage(await sessionKey(other),1,send)
    secrets=[other]
    await assert.rejects(requestUsage(key,3,send))
  }finally{server.close()}
  assert.deepEqual(states,[true,false])
})

test('the work reaches a phone that asks for it, as facts without names or text',async()=>{
  const row=(number:number)=>({kind:'codex' as const,number,state:'working' as const,pulse:number,key:number.toString(16).padStart(24,'0'),model:'m'.repeat(40),effort:'high',since:1893456000000,ended:1893456000000})
  const mood={busy:true,running:false,failing:false,passed:1,fresh:false,finished:3,rung:true,asked:2,sent:false,sessions:[row(1)]}
  const secret=newSecret(),asked:boolean[]=[]
  const server=await servePhone({port:0,secrets:()=>[secret],connected(){},
    read:work=>{asked.push(work);return phoneSnapshot(usage,true,undefined,undefined,work?{...mood,prompt:'private',sessions:[{...row(1),title:'private'}]}:undefined)}})
  try{
    const key=await sessionKey(secret),send=sender(server.port)
    const {work}=await requestUsage(key,1,send)
    assert.deepEqual([work?.finished,work?.rung,work?.sessions?.[0].number],[3,true,1])
    assert.ok(!JSON.stringify(work).includes('private'))
    // Spark 1.9 asks without it, and gets what it always got.
    const request=await seal(key,{seq:2},'spark-usage-v1')
    assert.equal('work' in (await openFrame(key,await send(request),request) as object),false)
    assert.deepEqual(asked,[true,false])
  }finally{server.close()}
  const crowd=phoneSnapshot(usage,true,undefined,undefined,{...mood,sessions:Array.from({length:60},(_,i)=>row(i+1))})
  assert.ok((await seal(await sessionKey(newSecret()),crowd,'x')).length<12000)
})

test('only the paired Mac answers a search, with its port',async()=>{
  const secret=newSecret()
  const server=await servePhone({port:0,secrets:()=>[secret],read,connected(){}})
  try{
    const key=await sessionKey(secret),request=await seal(key,{find:true},findTag)
    const reply=await find(server.port,request)
    assert.ok(reply)
    assert.deepEqual(await openFrame(key,reply,request),{port:server.port})
    assert.equal(await find(server.port,await seal(await sessionKey(newSecret()),{find:true},findTag),200),undefined)
    assert.equal(await find(server.port,'hello',200),undefined)
  }finally{server.close()}
})

test('the fullest snapshot fits in the frame that Spark 1.8 reads',async()=>{
  const parts=(Object.keys(PARTS) as Part[]).map(part=>[part,1234567] as [Part,number])
  const detail={used:1999999,window:2000000,parts,model:'m'.repeat(40),cached:1234567,output:1234567,turns:9999,tools:9999,packed:99,packedAt:1234567,estimated:true}
  const reset=1893456000
  const full=phoneSnapshot(arenaHudState({codex:{hp:33.3,mp:44.4,st:25.5,mpReset:reset,stReset:reset},claude:{hp:33.3,mp:44.4,st:25.5,mpReset:reset,stReset:reset},claudeEnabled:true,detail:{codex:detail,claude:detail}}),true,
    {cpu:33,used:17179869184,total:17179869184,own:{cpu:33,bytes:17179869184},graphics:{cpu:33,bytes:17179869184}},{count:20,reset,context:55,partial:true})
  const frame=await seal(await sessionKey(newSecret()),full,'x')
  assert.ok(full.detail?.claude?.parts.length)
  assert.ok(frame.length<4096,String(frame.length))
})

test('windows share remembered phones and the chosen window answers',async t=>{
  const root=mkdtempSync(join(tmpdir(),'spark-phone-'))
  let saved:string|undefined
  const store={get:async()=>saved,set:async(value:string|undefined)=>{saved=value}}
  const homes:PhoneHome[]=[]
  const on:Record<string,boolean>={}
  const open=(window:string,patience=300)=>{
    const home=new PhoneHome({root,window,store,patience,read,connected:value=>{on[window]=value}})
    homes.push(home)
    return home
  }
  t.after(()=>{homes.forEach(home=>home.dispose());rmSync(root,{recursive:true,force:true})})
  let a=open('A')
  const b=open('B')
  await a.tick()
  assert.equal(a.here,false)
  const {port,secret}=await a.pair()
  const key=await sessionKey(secret),send=sender(port)
  assert.equal(saved,undefined)
  await requestUsage(key,1,send)
  await a.tick()
  assert.deepEqual(JSON.parse(saved!),[secret])
  assert.ok(!readFileSync(join(root,'phone-window.json'),'utf8').includes(secret))
  assert.equal(on.A,true)

  // B only stands in while A is closed.
  await b.tick()
  assert.equal(b.here,false)
  a.dispose()
  assert.equal(on.A,false)
  await new Promise(done=>setTimeout(done,350))
  await b.tick()
  assert.equal(b.here,true)
  await requestUsage(key,2,send)
  a=open('A')
  await a.tick()
  await b.tick()
  await a.tick()
  assert.deepEqual([a.here,b.here],[true,false])
  await requestUsage(key,3,send)

  // The user chooses B.
  const moving=b.move()
  for(let i=0;i<20&&!b.here;i++){await a.tick();await new Promise(done=>setTimeout(done,100))}
  await moving
  await a.tick()
  assert.deepEqual([a.here,b.here],[false,true])
  await requestUsage(key,4,send)

  // An unused code leaves the remembered phone alone.
  const unused=await b.pair()
  assert.equal(unused.port,port)
  await b.cancel()
  await assert.rejects(requestUsage(await sessionKey(unused.secret),1,send))
  await requestUsage(key,5,send)

  // The phone forgets the Mac.
  assert.equal(await requestForget(key,6,send),true)
  await assert.rejects(requestUsage(key,7,send))
  await b.tick()
  await a.tick()
  assert.equal(saved,undefined)
  assert.deepEqual([a.here,b.here,b.phones],[false,false,0])

  // The Mac forgets the phone.
  const again=await a.pair(),next=await sessionKey(again.secret)
  await requestUsage(next,1,sender(again.port))
  await a.tick()
  assert.equal(a.phones,1)
  await a.forget()
  await assert.rejects(requestUsage(next,2,sender(again.port)))
  assert.equal(saved,undefined)
})
