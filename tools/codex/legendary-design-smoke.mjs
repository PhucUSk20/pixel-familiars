import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {resolve,join,basename} from 'node:path'
import {createRequire} from 'node:module'
import {runInNewContext} from 'node:vm'

const root=resolve('.'),require=createRequire(import.meta.url),state=new Map(),messages=[],errors=[]
const bundle=await build({entryPoints:['extensions/codex/legendary.ts'],bundle:true,write:false,platform:'node',format:'cjs',external:['vscode']})
const module={exports:{}},vscode={Uri:{joinPath:(uri,...parts)=>({fsPath:join(uri.fsPath,...parts)})},window:{showErrorMessage:m=>errors.push(m)}}
runInNewContext(bundle.outputFiles[0].text,{module,exports:module.exports,require:name=>name==='vscode'?vscode:require(name)})
const provider=new module.exports.Legendary({extensionUri:{fsPath:root},subscriptions:[],globalState:{get:key=>state.get(key),update:async(key,value)=>state.set(key,value)}})
let origin,receive
function html(){let result;provider.resolveWebviewView({webview:{set options(value){},cspSource:origin,asWebviewUri:uri=>`${origin}/${basename(uri.fsPath)}`,onDidReceiveMessage:handler=>{receive=handler;return{dispose(){}}},set html(value){result=value}}});return result}
const server=createServer(async(req,res)=>{try{
 if(req.url==='/'){res.setHeader('Content-Type','text/html');res.end(html());return}
 if(req.url==='/legendary.js'){res.setHeader('Content-Type','text/javascript');res.end(await readFile('dist/legendary.js'));return}
 if(/^\/(legendary|mega-rayquaza-(SE|SW))-128px-atlas\.png$/.test(req.url)){res.setHeader('Content-Type','image/png');res.end(await readFile(join(root,'extensions/codex',basename(req.url))));return}
 res.writeHead(404);res.end()
}catch(error){res.writeHead(500);res.end(String(error))}})
await new Promise(done=>server.listen(0,'127.0.0.1',done));origin=`http://127.0.0.1:${server.address().port}`
const browser=await chromium.launch({headless:true,executablePath:process.env.PIXEL_PET_BROWSER||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)}),page=await browser.newPage({viewport:{width:700,height:480}})
page.on('pageerror',e=>errors.push(String(e)))
await page.exposeFunction('saveLegendary',message=>{messages.push(message);receive(message)})
await page.addInitScript(()=>{window.now=1000;window.requestAnimationFrame=cb=>{window.legendaryTick=cb;return 1};window.acquireVsCodeApi=()=>({postMessage:m=>window.saveLegendary(m)})})
const advance=ms=>page.evaluate(ms=>{for(let t=0;t<ms;t+=50)window.legendaryTick(window.now+=50)},ms)
const snapshot=()=>page.locator('#legendary').evaluate(c=>c.toDataURL())
const choose=action=>page.locator(`button[data-action=${action}]`).click()
try{
 await page.goto(origin);await page.waitForFunction(()=>document.querySelector('#legendary')?.dataset.design==='directional')
 assert.equal(await page.locator('#ray-design').inputValue(),'directional')
 for(const direction of ['SE','SW']){
  await page.locator('#ray-direction').selectOption(direction)
  const gif=(await readFile(`docs/images/mega-rayquaza-${direction}-128px.gif`)).toString('base64')
  assert.equal(await page.evaluate(async({gif,direction})=>{
   const decoder=new ImageDecoder({data:Uint8Array.from(atob(gif),c=>c.charCodeAt(0)),type:'image/gif'});await decoder.tracks.ready
   const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d',{willReadFrequently:true}),atlas=document.querySelector('#atlas-'+direction)
   try{for(let i=0;i<160;i++){
    const {image}=await decoder.decode({frameIndex:i});try{ctx.clearRect(0,0,128,128);ctx.drawImage(image,0,0)}finally{image.close()}
    const a=ctx.getImageData(0,0,128,128).data;ctx.clearRect(0,0,128,128);ctx.drawImage(atlas,i%16*128,Math.floor(i/16)*128,128,128,0,0,128,128);const b=ctx.getImageData(0,0,128,128).data
    for(let n=0;n<a.length;n+=4){const bg=a[n]===11&&a[n+1]===25&&a[n+2]===37;if(bg?b[n+3]!==0:b[n]!==a[n]||b[n+1]!==a[n+1]||b[n+2]!==a[n+2]||b[n+3]!==255)return false}
   }return true}finally{decoder.close()}
  },{gif,direction}),true,`${direction}: every supplied frame matches the transparent atlas`)
  await choose('original');await advance(1300)
  assert.equal(await page.locator('#legendary').evaluate((c,direction)=>{
   const expected=document.createElement('canvas');expected.width=c.width;expected.height=c.height;const ctx=expected.getContext('2d');ctx.imageSmoothingEnabled=false
   const size=Math.min(3,Math.max(1,Math.min(c.width-8,c.height-6))/192)*192,frame=Number(c.dataset.frame),sprite=document.createElement('canvas');sprite.width=sprite.height=192
   sprite.getContext('2d').drawImage(document.querySelector('#atlas-'+direction),frame%16*128,Math.floor(frame/16)*128,128,128,32,24,128,128)
   ctx.drawImage(sprite,Math.round((c.width-size)/2),Math.round((c.height-size)/2),size,size);return expected.toDataURL()===c.toDataURL()
  },direction),true,'Original displays the actual selected source frame')
  const poses=new Set()
  for(const action of ['fly','sleep','roar','pulse','dash']){await choose(action);await advance(2500);poses.add(await snapshot());assert.equal(await page.locator('#legendary').getAttribute('data-action'),action);await page.screenshot({path:`dist/rayquaza-new-${direction}-${action}.png`})}
  assert.equal(poses.size,5)
 }
 await choose('auto');const actions=new Set();for(let i=0;i<40;i++){await advance(1000);actions.add(await page.locator('#legendary').getAttribute('data-action'))}assert.equal(actions.size,5)
 await page.locator('#pause').click();const frozen=await snapshot();await advance(2000);assert.equal(await snapshot(),frozen)
 await choose('sleep');const transition=await snapshot();await advance(2000);assert.equal(await snapshot(),transition);await page.locator('#pause').click();await advance(1500)
 await page.locator('#ray-design').selectOption('classic');assert.equal(await page.locator('#ray-direction').isDisabled(),true);assert.equal(await page.locator('#legendary').getAttribute('data-design'),'classic')
 for(const action of ['original','fly','sleep','roar','pulse','dash']){await choose(action);await advance(1500);assert.equal(await page.locator('#legendary').getAttribute('data-action'),action)}
 for(const size of [{width:240,height:360},{width:1600,height:230}]){await page.setViewportSize(size);await advance(100);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}
 // Real provider restores its global preference after the webview is rebuilt.
 await page.reload();await page.waitForFunction(()=>document.querySelector('#legendary')?.dataset.ready==='true');assert.equal(await page.locator('#ray-design').inputValue(),'classic')
 await page.locator('#ray-design').selectOption('directional');await page.locator('#ray-direction').selectOption('SW');await page.waitForFunction(()=>document.querySelector('#legendary')?.dataset.design==='directional');await page.waitForTimeout(100)
 await page.reload();await page.waitForFunction(()=>document.querySelector('#legendary')?.dataset.design==='directional');assert.equal(await page.locator('#ray-direction').inputValue(),'SW')
 const saved=JSON.stringify(state.get('legendaryAppearance'));receive({type:'legendary-appearance',design:'invalid',direction:'NE'});assert.equal(JSON.stringify(state.get('legendaryAppearance')),saved)
 const failedPage=await browser.newPage()
 await failedPage.route('**/mega-rayquaza-SE-128px-atlas.png',route=>route.fulfill({status:404,body:'missing'}))
 await failedPage.route('**/legendary.js',async route=>{await new Promise(done=>setTimeout(done,200));await route.continue()})
 await failedPage.goto(origin);await failedPage.waitForFunction(()=>document.querySelector('#legendary')?.dataset.design==='classic')
 assert.ok(await failedPage.locator('[role=alert]').isVisible());assert.equal(await failedPage.locator('#ray-design option[value=directional]').evaluate(option=>option.disabled),true)
 await failedPage.close()
 assert.ok(messages.every(m=>m.type==='legendary-appearance'));assert.deepEqual(errors,[])
 console.log('PASS: supplied SE/SW source fidelity (320 frames), five articulated actions in both directions, original/Auto/pause/transitions, old design, saved preferences, malformed preference rejection and responsive controls.')
}finally{await browser.close();await new Promise(done=>server.close(done))}
