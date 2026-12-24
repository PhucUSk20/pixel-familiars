// Renders every synthesized sound of Spark 3D without a loudspeaker and checks level, clicks and length.
// `node tools/codex/spark3d-sound.mjs` also writes dist/spark3d-sound.wav, a tour of the sounds to listen to.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const code=(await build({entryPoints:['extensions/codex/world3d/sound.ts'],bundle:true,write:false,format:'iife',globalName:'Sound',target:'es2022'})).outputFiles[0].text
const executablePath=process.env.PIXEL_PET_BROWSER||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync)
const browser=await chromium.launch({executablePath})
try{
  const page=await browser.newPage()
  await page.addScriptTag({content:code})
  const rows=await page.evaluate(async()=>{
    const {Orchestra,pitchOf}=window.Sound,rate=44100
    const at={pan:0,loud:1},kinds=['fire','water','ice','electric','psychic','dragon','ghost','dark','fairy','steel','fighting','ground','flying','normal','light','grass']
    const cues=[...[['beast',1.6],['beast',4.3],['beast',8],['beast',30],['mind',1.6],['mind',4],['machine',3],['machine',16]].map(([voice,size])=>({kind:'roar',voice,size,seed:.4,...at})),
      ...kinds.flatMap(of=>[{kind:'cast',of,size:4,...at},{kind:'hit',of,size:4,...at}]),{kind:'step',wet:true,size:4,...at},{kind:'step',wet:false,size:4,...at},
      {kind:'change',seconds:5.2,...at},...['gate','duel','blast','thunder','passed','failed'].map(kind=>({kind,...at}))]
    const measure=async cue=>{
      const ctx=new OfflineAudioContext(2,rate*9,rate),o=new Orchestra(ctx,.5);o.play(cue,.05)
      const data=(await ctx.startRendering()).getChannelData(0)
      let peak=0,sum=0,step=0,last=0,cross=0
      for(let i=1;i<data.length;i++){const v=Math.abs(data[i]);peak=Math.max(peak,v);step=Math.max(step,Math.abs(data[i]-data[i-1]));if(v>.004)last=i}
      const from=Math.floor(rate*.05),to=Math.max(from+1,last)
      for(let i=from;i<to;i++){sum+=data[i]**2;if(data[i]>0!==data[i-1]>0)cross++}
      return {name:[cue.kind,cue.voice??cue.of??'',cue.size??''].join(' ').trim(),peak,rms:Math.sqrt(sum/(to-from)),step,seconds:last/rate,hz:cross*rate/2/(to-from),bad:data.some(v=>!Number.isFinite(v))}
    }
    const out=[]
    for(const cue of cues)out.push(await measure(cue))
    // Everything at once: a duel in a storm.
    const ctx=new OfflineAudioContext(2,rate*8,rate),o=new Orchestra(ctx,1);o.surround({wind:1,rain:1,water:1,beam:1,storm:1})
    let played=0
    for(let i=0;i<40;i++)if(o.play(cues[i%cues.length],.2+i*.1))played++
    const loud=await ctx.startRendering();let peak=0
    for(let c=0;c<2;c++)for(const v of loud.getChannelData(c))peak=Math.max(peak,Math.abs(v))
    // The tour.
    const tour=[{kind:'roar',voice:'beast',size:4.3,seed:.2},{kind:'roar',voice:'beast',size:9,seed:.7},{kind:'roar',voice:'mind',size:2,seed:.5},{kind:'roar',voice:'machine',size:3,seed:.4},
      {kind:'cast',of:'fire',size:4},{kind:'hit',of:'fire',size:4},{kind:'cast',of:'water',size:5},{kind:'hit',of:'water',size:5},{kind:'cast',of:'electric',size:3},{kind:'cast',of:'psychic',size:2},{kind:'cast',of:'dragon',size:6},
      {kind:'duel'},{kind:'blast'},{kind:'change',seconds:5.2},{kind:'thunder'},{kind:'failed'},{kind:'passed'}],gaps=[2.6,3.1,2.4,2.4,1.1,1.4,1.1,1.4,1.4,1.6,1.8,1.3,2.4,6,5,3,3.5]
    const long=gaps.reduce((a,b)=>a+b,1),show=new OfflineAudioContext(2,Math.ceil(rate*long),rate),band=new Orchestra(show,.6);band.surround({wind:.5,rain:0,water:.4,beam:0,storm:0})
    let when=.6
    tour.forEach((cue,i)=>{band.play({pan:0,loud:1,...cue},when);when+=gaps[i]})
    const buffer=await show.startRendering(),pcm=new Int16Array(buffer.length*2)
    for(let c=0;c<2;c++){const d=buffer.getChannelData(c);for(let i=0;i<d.length;i++)pcm[i*2+c]=Math.max(-1,Math.min(1,d[i]))*32767}
    let text='';const bytes=new Uint8Array(pcm.buffer);for(let i=0;i<bytes.length;i+=32768)text+=String.fromCharCode(...bytes.subarray(i,i+32768))
    return {out,peak,played,pcm:btoa(text),pitch:[1.6,4.3,8,30].map(pitchOf)}
  })
  for(const r of rows.out)console.log(r.name.padEnd(20),'peak',r.peak.toFixed(2),'rms',r.rms.toFixed(3),'step',r.step.toFixed(3),r.seconds.toFixed(1)+' s',Math.round(r.hz)+' Hz')
  console.log('storm and duel at full volume: peak',rows.peak.toFixed(2),'· sounds',rows.played,'· pitch of a roar',rows.pitch.map(Math.round).join(', '))
  const body=Buffer.from(rows.pcm,'base64'),head=Buffer.alloc(44)
  head.write('RIFF',0);head.writeUInt32LE(36+body.length,4);head.write('WAVEfmt ',8);head.writeUInt32LE(16,16);head.writeUInt16LE(1,20);head.writeUInt16LE(2,22)
  head.writeUInt32LE(44100,24);head.writeUInt32LE(176400,28);head.writeUInt16LE(4,32);head.writeUInt16LE(16,34);head.write('data',36);head.writeUInt32LE(body.length,40)
  await writeFile('dist/spark3d-sound.wav',Buffer.concat([head,body]))
  for(const r of rows.out){
    assert.ok(!r.bad&&r.peak>.04&&r.peak<.9,r.name+' peak '+r.peak)
    assert.ok(r.seconds>.15&&r.seconds<8.5,r.name+' lasts '+r.seconds)
  }
  assert.ok(rows.peak<=1.05&&rows.played<40,'a crowd of sounds stays bounded: '+rows.peak+' '+rows.played)
  assert.ok(rows.pitch.every((v,i,a)=>!i||v<a[i-1]),'a larger body has a deeper voice')
}finally{await browser.close()}
