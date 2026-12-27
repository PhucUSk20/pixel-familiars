// The settings webview and the audio renderer, with no speaker or account required.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
const require=createRequire(import.meta.url),mod={exports:{}}
const bundle=(entry,options)=>buildSync({entryPoints:['extensions/codex/'+entry],bundle:true,write:false,...options}).outputFiles[0].text
new Function('require','module',bundle('arena.ts',{platform:'node',external:['vscode']}))(n=>n==='vscode'?{}:require(n),mod)
const origin='https://mixer.test'
const markup=mod.exports.arenaHtml(origin+'/arena.js',origin+'/legendary.png',origin+'/groudon-primal.png',origin,'check',
  origin+'/kyogre-primal.png',['normal','attack','defense','speed'].map(form=>origin+'/deoxys-'+form+'.png')).replace('<body ','<body data-settings="true" data-spark3d="true" ')
const executablePath=process.env.PIXEL_PET_BROWSER||['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync)
const browser=await chromium.launch({executablePath})
const folder='dist/Spark-Audio'
mkdirSync(folder,{recursive:true})
try{
  const page=await browser.newPage({viewport:{width:688,height:690}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{window.sent=[];window.acquireVsCodeApi=()=>({postMessage:m=>window.sent.push(m)})})
  await page.route(origin+'/**',route=>{
    const file=new URL(route.request().url()).pathname
    if(file==='/')return route.fulfill({body:markup,contentType:'text/html'})
    if(file==='/arena.js')return route.fulfill({path:'dist/arena.js',contentType:'application/javascript'})
    if(/^\/[a-z0-9-]+\.png$/.test(file)){
      const path='extensions/codex'+(file.startsWith('/valley')?file:file.replace('.png','-128px-atlas.png'))
      if(existsSync(path))return route.fulfill({path,contentType:'image/png'})
      errors.push('Missing fixture '+file)
    }
    return route.fulfill({status:404})
  })
  await page.goto(origin+'/',{timeout:90000})
  await page.locator('#tab-audio').click()
  assert.deepEqual(errors,[])
  const select=page.locator('#spark-sound-mode'),last=()=>page.evaluate(()=>window.sent.at(-1))
  assert.equal(await select.inputValue(),'silent')
  for(const mode of ['zen','focus','rainy','night','living']){
    await select.selectOption(mode)
    assert.deepEqual(await last(),{type:'spark-sound-set',on:true,mode})
    assert.equal(await page.locator('#spark-battle-volume').isDisabled(),mode!=='living')
  }
  await page.locator('#spark-bell-events').selectOption('done')
  assert.deepEqual(await last(),{type:'spark-sound-set',events:'done'})
  const panel=page.locator('#spark-mix')
  await panel.screenshot({path:folder+'/Mixer.png'})
  await page.setViewportSize({width:324,height:700})
  assert.ok(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+1))
  for(const input of await panel.locator('input[type=range]').all()){
    const key=await input.getAttribute('data-channel')
    await input.fill('24');await input.dispatchEvent('change')
    assert.deepEqual(await last(),{type:'spark-sound-set',[key]:24})
  }
  await select.selectOption('silent')
  assert.deepEqual(await last(),{type:'spark-sound-set',on:false})
  await page.locator('#spark-sound-option').check()
  assert.equal(await select.inputValue(),'living')
  assert.equal(await page.locator('#spark-bell-volume').inputValue(),'24')
  assert.deepEqual(errors,[])
  console.log('Mixer controls, persistence messages, mute and narrow layout passed')
  const audio=await browser.newPage()
  await audio.addScriptTag({content:bundle('world3d/sound.ts',{loader:{'.wav':'binary'},format:'iife',globalName:'Sound'})})
  const cry=process.argv[2]?readFileSync(process.argv[2]).toString('base64'):null
  const results=await audio.evaluate(async cry=>{
    const rate=24000,seconds=14,files={}
    const at={pan:0,loud:1},bell={...at,kind:'bell'},roar={...at,kind:'roar',form:'preview'}
    const test=(v,why)=>{if(!v)throw Error(why)}
    const ctx=()=>new OfflineAudioContext(2,seconds*rate,rate)
    for(const mode of ['silent','living','zen','focus','rainy','night']){
      const c=ctx(),o=new Sound.Orchestra(c,mode==='silent'?0:.5,1,.65,{mode:mode==='silent'?'living':mode})
      if(cry)await o.learn('preview',Uint8Array.from(atob(cry),v=>v.charCodeAt(0)).buffer)
      for(let n=0;n<seconds*5;n++){
        const t=n/5
        o.surround({wind:.5,rain:0,water:.23+.7*Math.sin(Math.PI*t/seconds),beam:0,storm:0,
          night:0,forest:.85,sea:t>10?.75:0,temple:t>7&&t<10?.85:0,treePan:-.45,waterPan:.65-t*.09},t)
      }
      if(cry){
        test(o.play(roar,3)===!['focus','silent'].includes(mode),'first cry '+mode)
        test(!o.play(roar,3.9),'cry cooldown')
        if(mode==='zen')test(!o.play(roar,12),'long Zen gap')
      }
      test(o.play({...at,kind:'blast'},5)===(mode==='living'),'battle '+mode)
      test(o.play({...bell,call:'done'},10)===(mode!=='silent'),'completion '+mode)
      const data=await c.startRendering(),l=data.getChannelData(0),r=data.getChannelData(1)
      let peak=0,sum=0,str=''
      const pcm=new Int16Array(l.length*2)
      for(let i=0;i<l.length;i++){
        const fade=Math.min(1,(l.length-1-i)/rate)
        peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));sum+=l[i]*l[i]
        pcm[2*i]=Math.round(l[i]*32767*fade);pcm[2*i+1]=Math.round(r[i]*32767*fade)
      }
      test(mode==='silent'?peak===0:peak>.002&&peak<.95,'peak '+mode)
      const bytes=new Uint8Array(pcm.buffer)
      for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192))
      files[mode]={base64:btoa(str),rms:Math.sqrt(sum/l.length),peak}
    }
    const b=new Sound.Orchestra(ctx(),.5,1,.5,{events:'done'})
    for(const call of ['asked','called',undefined])test(!b.play({...bell,call}),'only done')
    for(let i=0;i<14;i++)b.play({...at,kind:'hit',of:'fire',size:4},i*.3)
    test(b.play({...bell,call:'done'},5),'reserved notification')
    const f=new Sound.Orchestra(ctx(),.5,1,.5,{mode:'focus'})
    test(!f.play({...bell,call:'asked'}),'focus prompt')
    const quiet=new Sound.Orchestra(ctx(),.5,1,0)
    test(!quiet.play({...bell,call:'done'}),'zero bell')
    return {files,rate}
  },cry)
  for(const [name,{base64,rms,peak}] of Object.entries(results.files)){
    console.log(name,'peak',peak.toFixed(4),'rms',rms.toFixed(5))
    const data=Buffer.from(base64,'base64'),head=Buffer.alloc(44)
    head.write('RIFF');head.writeUInt32LE(36+data.length,4);head.write('WAVEfmt ',8);head.writeUInt32LE(16,16)
    head.writeUInt16LE(1,20);head.writeUInt16LE(2,22);head.writeUInt32LE(results.rate,24);head.writeUInt32LE(results.rate*4,28)
    head.writeUInt16LE(4,32);head.writeUInt16LE(16,34);head.write('data',36);head.writeUInt32LE(data.length,40)
    writeFileSync(folder+'/'+name+'.wav',Buffer.concat([head,data]))
  }
}finally{await browser.close()}
