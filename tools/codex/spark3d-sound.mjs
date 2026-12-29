// Renders the sounds of Spark 3D without a loudspeaker and checks level, clicks and length.
// `node tools/codex/spark3d-sound.mjs` also writes dist/spark3d-sound.wav, a tour of the sounds to listen to.
// With a folder of imported cries as argument it checks each of them too, and the tour lets some be heard.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {readFile,writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const folder=process.argv[2],{slots}=await import('data:text/javascript;base64,'+Buffer.from((await build({entryPoints:['extensions/codex/spark-glb.ts'],bundle:true,write:false,format:'esm'})).outputFiles[0].text).toString('base64'))
const cries={}
if(folder)for(const [i,slot] of slots.entries()){const file=folder+'/'+i+'.sound';if(existsSync(file))cries[slot]=(await readFile(file)).toString('base64')}
const code=(await build({stdin:{contents:"export * from './sound';export {ancientEffects} from './ancient-sound'",resolveDir:'extensions/codex/world3d',loader:'ts'}, loader:{'.wav':'binary'},bundle:true,write:false,format:'iife',globalName:'Sound',target:'es2022'})).outputFiles[0].text
const executablePath=process.env.PIXEL_PET_BROWSER||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync)
const browser=await chromium.launch({executablePath})
try{
  const page=await browser.newPage()
  await page.addScriptTag({content:code})
  const rows=await page.evaluate(async cries=>{
    const {Orchestra,pitchOf}=window.Sound,rate=44100
    const at={pan:0,loud:1},kinds=['fire','water','ice','electric','psychic','dragon','ghost','dark','fairy','steel','fighting','ground','flying','normal','light','grass']
    const unpack=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0)).buffer
    // A quiet hum that rises to a call, in place of a recording.
    const probe=new ArrayBuffer(44+rate*2),head=new DataView(probe),word=(at,text)=>[...text].forEach((c,i)=>head.setUint8(at+i,c.charCodeAt(0)))
    word(0,'RIFF');head.setUint32(4,36+rate*2,true);word(8,'WAVEfmt ');head.setUint32(16,16,true);head.setUint16(20,1,true);head.setUint16(22,1,true)
    head.setUint32(24,rate,true);head.setUint32(28,rate*2,true);head.setUint16(32,2,true);head.setUint16(34,16,true);word(36,'data');head.setUint32(40,rate*2,true)
    for(let i=0;i<rate;i++)head.setInt16(44+i*2,900*Math.sin(i*.04)*Math.sin(Math.PI*i/rate),true)
    const files={...Object.fromEntries(Object.entries(cries).map(([slot,text])=>[slot,unpack(text)]))}
    files.probe=probe
    const teach=async o=>{for(const [slot,file] of Object.entries(files))await o.learn(slot,file)}
    const cues=[...Object.keys(files).map(form=>({kind:'roar',form,voice:'beast',size:4,seed:.4,...at})),
      ...kinds.flatMap(of=>[{kind:'cast',of,size:4,...at},{kind:'hit',of,size:4,...at}]),{kind:'step',wet:true,size:4,...at},{kind:'step',wet:false,size:4,...at},
      {kind:'change',seconds:5.2,...at},{kind:'tera',seconds:4.7,...at},{kind:'crystal',...at},...['gate','duel','blast','thunder','passed','failed','bell'].map(kind=>({kind,...at}))]
    const measure=async cue=>{
      const ctx=new OfflineAudioContext(2,rate*10,rate),o=new Orchestra(ctx,.5);if(cue.form)await o.learn(cue.form,files[cue.form]);o.play(cue,.05)
      const data=(await ctx.startRendering()).getChannelData(0)
      let peak=0,sum=0,step=0,last=0,cross=0
      for(let i=1;i<data.length;i++){const v=Math.abs(data[i]);peak=Math.max(peak,v);step=Math.max(step,Math.abs(data[i]-data[i-1]));if(v>.004)last=i}
      const from=Math.floor(rate*.05),to=Math.max(from+1,last)
      for(let i=from;i<to;i++){sum+=data[i]**2;if(data[i]>0!==data[i-1]>0)cross++}
      return {name:[cue.kind,cue.form??cue.of??cue.effect??'',cue.size??''].join(' ').trim(),peak,rms:Math.sqrt(sum/(to-from)),step,seconds:last/rate,hz:cross*rate/2/(to-from),bad:data.some(v=>!Number.isFinite(v))}
    }
    const out=[]
    for(const cue of cues)out.push(await measure(cue))
    const giant=effect=>({...at,kind:'ancient',effect,variant:0})
    for(const effect of window.Sound.ancientEffects)out.push(await measure(giant(effect)))
    for(const mode of ['zen','focus','rainy','night']){
      const o=new Orchestra(new OfflineAudioContext(2,rate,rate),1,1,1,{mode})
      if(o.play(giant('awaken')))throw Error('The Ancient disturbed '+mode)
    }
    // Everything at once: a duel in a storm.
    const ctx=new OfflineAudioContext(2,rate*8,rate),o=new Orchestra(ctx,1);await teach(o)
    // Keep the weather clock running so rain reaches the mix during the duel.
    for(let i=0;i<40;i++)o.surround({wind:1,rain:1,water:1,beam:1,storm:1},i/5)
    const mute=new Orchestra(new OfflineAudioContext(2,rate,rate),.5),silent=!mute.play({kind:'roar',form:'Mewtwo',voice:'mind',size:2,seed:.5,...at})&&!mute.play({kind:'roar',voice:'beast',size:4,seed:.5,...at})
    // All channels follow the master. Combat and pet calls are independent.
    const only=async(levels,cue)=>{const c=new OfflineAudioContext(2,rate*4,rate),b=new Orchestra(c,levels.all,levels.pets,levels.bell);b.levels=levels;b.play(cue,.4);let top=0;for(const v of (await c.startRendering()).getChannelData(0))top=Math.max(top,Math.abs(v));return top}
    const bell={kind:'bell',...at},cast={kind:'cast',of:'fire',size:4,...at},apart=[await only({all:0,pets:0,bell:.5},bell),await only({all:.5,pets:1,bell:.5},bell),await only({all:.5,pets:1,bell:1},bell),await only({all:.5,pets:1,bell:3},bell),await only({all:1,pets:1,battle:0,bell:.5},cast),await only({all:1,pets:0,bell:.5},cast),await only({all:1,pets:0,bell:.5},{kind:'passed',...at})]
    if(await only({all:1,battle:0},giant('palm'))!==0||await only({all:0},giant('seal'))!==0)throw Error('Muted Ancient leaked')
    if(await only({all:1,rain:0,pets:0},giant('palm'))<.03)throw Error('Hand impact depends on rain or pets')
    let played=0
    const crowd=[cues[0],...cues.filter(c=>c.kind!=='roar'&&c.kind!=='bell')]
    for(let i=0;i<40;i++)if(o.play(crowd[i%crowd.length],.2+i*.1))played++
    if(!o.play({kind:'bell',call:'done',...at},4.3))throw Error('No room for completion bell')
    const loud=await ctx.startRendering();let peak=0
    for(let c=0;c<2;c++)for(const v of loud.getChannelData(c))peak=Math.max(peak,Math.abs(v))
    // The tour.
    const all=[{kind:'roar',form:'Groudon',voice:'beast',size:4.3,seed:.2},{kind:'roar',form:'Kyogre',voice:'beast',size:9,seed:.7},{kind:'roar',form:'Mewtwo',voice:'mind',size:2,seed:.5},{kind:'roar',form:'Miraidon',voice:'machine',size:3,seed:.4},
      {kind:'cast',of:'fire',size:4},{kind:'hit',of:'fire',size:4},{kind:'cast',of:'water',size:5},{kind:'hit',of:'water',size:5},{kind:'cast',of:'electric',size:3},{kind:'cast',of:'psychic',size:2},{kind:'cast',of:'dragon',size:6},
      {kind:'duel'},{kind:'blast'},{kind:'change',seconds:5.2},{kind:'thunder'},{kind:'failed'},{kind:'passed'},{kind:'bell'}],rests=[5,5,5,5,1.1,1.4,1.1,1.4,1.4,1.6,1.8,1.3,2.4,6,5,3,3.5,5]
    const heard=all.map((c,i)=>[c,rests[i]]).filter(([c])=>c.kind!=='roar'||files[c.form]),tour=heard.map(h=>h[0]),gaps=heard.map(h=>h[1])
    const long=gaps.reduce((a,b)=>a+b,1),show=new OfflineAudioContext(2,Math.ceil(rate*long),rate),band=new Orchestra(show,.6);await teach(band);band.surround({wind:.5,rain:0,water:.4,beam:0,storm:0})
    let when=.6
    // Offline scheduling all at once would count even future cues against the live crowd limit.
    // Suspend before the second batch so earlier voices have time to retire.
    const schedule=(i)=>{
      if(!band.play({pan:0,loud:1,...tour[i]},when))throw Error('Missing tour cue: '+tour[i].kind)
      when+=gaps[i]
    }
    for(let i=0;i<10;i++)schedule(i)
    const pause=show.suspend(when-.1),rendering=show.startRendering()
    await pause
    for(let i=10;i<tour.length;i++)schedule(i)
    await show.resume()
    const buffer=await rendering,pcm=new Int16Array(buffer.length*2)
    for(let c=0;c<2;c++){const d=buffer.getChannelData(c);for(let i=0;i<d.length;i++)pcm[i*2+c]=Math.max(-1,Math.min(1,d[i]))*32767}
    let text='';const bytes=new Uint8Array(pcm.buffer);for(let i=0;i<bytes.length;i+=32768)text+=String.fromCharCode(...bytes.subarray(i,i+32768))
    return {out,peak,played,silent,apart,pcm:btoa(text),pitch:[1.6,4.3,8,30].map(pitchOf)}
  },cries)
  for(const r of rows.out)console.log(r.name.padEnd(20),'peak',r.peak.toFixed(2),'rms',r.rms.toFixed(3),'step',r.step.toFixed(3),r.seconds.toFixed(1)+' s',Math.round(r.hz)+' Hz')
  console.log('storm and duel at full volume: peak',rows.peak.toFixed(2),'· sounds',rows.played,'· pitch of a roar',rows.pitch.map(Math.round).join(', '))
  const body=Buffer.from(rows.pcm,'base64'),head=Buffer.alloc(44)
  head.write('RIFF',0);head.writeUInt32LE(36+body.length,4);head.write('WAVEfmt ',8);head.writeUInt32LE(16,16);head.writeUInt16LE(1,20);head.writeUInt16LE(2,22)
  head.writeUInt32LE(44100,24);head.writeUInt32LE(176400,28);head.writeUInt16LE(4,32);head.writeUInt16LE(16,34);head.write('data',36);head.writeUInt32LE(body.length,40)
  await writeFile('dist/spark3d-sound.wav',Buffer.concat([head,body]))
  for(const r of rows.out){
    assert.ok(!r.bad&&r.peak>.022&&r.peak<.9,r.name+' peak '+r.peak)
    if(r.name==='bell')assert.ok(r.rms>.012&&r.rms<.05,'a clear bell at half volume: '+r.rms)
    assert.ok(r.seconds>.15&&r.seconds<9.5,r.name+' lasts '+r.seconds)
  }
  assert.ok(rows.silent,'a pet without a recording stays silent')
  const [muted,mixed,louder,legacy,hushed,cast,island]=rows.apart
  console.log('master off, half bell, full bell, legacy 300, combat off, combat with pets off, island',rows.apart)
  assert.ok(muted===0&&mixed>.03&&louder>mixed*1.5&&Math.abs(legacy-louder)<.004,'the master controls the bell and legacy levels are capped')
  assert.ok(hushed<.002&&cast>.025&&island>.025,'combat is independent of pets and the island')
  assert.ok(rows.peak<=1.05&&rows.played>5&&rows.played<=13,'a crowd of sounds stays bounded: '+rows.peak+' '+rows.played)
  assert.ok(rows.pitch.every((v,i,a)=>!i||v<a[i-1]),'a larger body has a deeper voice')
}finally{await browser.close()}
