import {chromium,devices} from 'playwright'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const files={'/':'index.html','/game.js':'game.js','/game.css':'game.css'}
const server=createServer(async(req,res)=>{
  if(req.url==='/favicon.ico') return res.writeHead(204).end()
  if(/^\/models\/\d+\.glb$/.test(req.url)){
    res.setHeader('Content-Type','model/gltf-binary')
    return res.end(await readFile('www'+req.url))
  }
  if(/^\/portraits\/\d+\.webp$/.test(req.url)){
    res.setHeader('Content-Type','image/webp')
    return res.end(await readFile('www'+req.url))
  }
  if(!files[req.url]) return res.writeHead(404).end()
  res.setHeader('Content-Type',{'/':'text/html','/game.js':'text/javascript','/game.css':'text/css'}[req.url])
  res.end(await readFile('www/'+files[req.url]))
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=metal']})
try {
  const page=await browser.newPage({...devices['iPhone 13'],deviceScaleFactor:2.625,viewport:{width:412,height:914}})
  const models=[]
  page.on('response',response=>{if(response.url().endsWith('.glb')&&response.ok())models.push(response.url())})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().startsWith('Spark GLB:'))console.log(m.text().slice(0,180))})
  await page.clock.setFixedTime(new Date(2026,0,12,19,0))
  await page.goto('http://127.0.0.1:'+server.address().port)
  const canvas=page.locator('canvas#arena-3d')
  const wait=(key,value)=>page.waitForFunction(([k,v])=>document.querySelector('canvas').dataset[k]===v,[key,value],{timeout:90000})
  const tap=key=>page.locator('[data-key='+key+']').first().tap()
  const report=async name=>{
    console.log(name,await canvas.evaluate(el=>[el.dataset.hero,el.dataset.crowd,el.dataset.ancient,el.dataset.sign]),errors)
    await page.screenshot({path:'build/'+name+'.png'})
  }
  await wait('mountain','true')
  await page.waitForTimeout(1200)
  assert.equal(await canvas.getAttribute('data-map'),'valley')
  await report('valley')
  const graphics=await canvas.evaluate(el=>[el.width,el.height,el.dataset.targetFps,el.dataset.models])
  console.log('Graphics',graphics,'GLB downloads',models.length)
  assert.equal(graphics[2],'60')
  assert.ok(graphics[0]>=1080)
  if(process.argv.includes('--personal'))assert.ok(Number(graphics[3])>=3 && models.length>=3)
  await tap('KeyP')
  await wait('walk','eyes')
  await report('walk')
  await page.waitForTimeout(2700)
  const touch=await page.context().newCDPSession(page)
  const angles=()=>canvas.evaluate(c=>[Number(c.dataset.yaw),Number(c.dataset.pitch)])
  const before=await angles()
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:240,y:420}]})
  await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:300,y:380}]})
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await page.waitForTimeout(750)
  const after=await angles()
  console.log('Swipe right and up',before,after)
  assert.ok(after[0]<before[0]&&after[1]<before[1])
  await tap('KeyB')
  await wait('guided','true')
  await wait('guided','false')
  await page.waitForTimeout(900)
  assert.equal(await canvas.getAttribute('data-aboard'),'49')
  await tap('KeyB')
  await page.waitForTimeout(900)
  const box=await page.locator('#stick').boundingBox()
  const point={x:box.x+box.width/2,y:box.y+box.height/2}
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
  await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...point,y:point.y-36}]})
  await page.locator('[data-key=KeyG]').waitFor({timeout:45000})
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await report('heart')
  await tap('KeyG')
  await wait('ancient','omen')
  await tap('KeyH')
  await wait('ancient','halo')
  await report('awake')
  assert.equal(await canvas.getAttribute('data-aboard'),'49')
  assert.match(await canvas.getAttribute('data-sign'),/^totality/)
  await tap('KeyG')
  await wait('ancient','sink')
  await page.locator('#book').tap()
  await page.locator('#library-close').tap()
  assert.deepEqual(errors,[])
  console.log('PASS')
} finally {
  await browser.close()
  server.close()
}
