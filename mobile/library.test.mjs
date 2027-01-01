// `node library.test.mjs book` and `node library.test.mjs world` run one half each.
// The book of pets, the close-up, the settings and the tools over the island, in the personal build.
import {chromium,devices} from 'playwright'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const types={html:'text/html',js:'text/javascript',css:'text/css',glb:'model/gltf-binary',webp:'image/webp'}
const server=createServer(async(req,res)=>{
  const path=req.url==='/'?'/index.html':req.url
  if(!/^\/(index\.html|game\.(js|css)|(models|portraits)\/\d+\.(glb|webp))$/.test(path))return res.writeHead(path==='/favicon.ico'?204:404).end()
  res.setHeader('Content-Type',types[path.split('.').pop()])
  res.end(await readFile('www'+path))
})
await new Promise(done=>server.listen(0,'127.0.0.1',done))
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=metal']})
try{
  const page=await browser.newPage({...devices['iPhone 13'],deviceScaleFactor:1,viewport:{width:412,height:914}})
  page.setDefaultTimeout(30000)
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.clock.setFixedTime(new Date(2026,0,12,19,0))
  await page.addInitScript(()=>{
    // The shrine that greets a new player keeps every other event away.
    localStorage.setItem('spark-stone-bell-revealed','true')
    // Less to draw, so that the test measures the screens and not the computer.
    if(!localStorage.getItem('spark-phone-settings'))localStorage.setItem('spark-phone-settings',JSON.stringify({graphics:'balanced'}))
  })
  const state=key=>page.evaluate(key=>document.querySelector('canvas').dataset[key],key)
  const wait=(key,value)=>page.waitForFunction(([key,value])=>document.querySelector('canvas').dataset[key]===value,[key,value])
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('spark-phone-settings')))
  const open=()=>page.goto('http://127.0.0.1:'+server.address().port)
  const book=page.locator('#library'),tab=name=>book.getByRole('tab',{name}).tap()
  const shot=name=>page.screenshot({path:'build/library-'+name+'.png'})
  const pictures=()=>page.waitForFunction(()=>[...document.querySelectorAll('#library img')].filter(i=>i.offsetParent&&i.getBoundingClientRect().top<innerHeight).every(i=>i.complete&&i.naturalWidth))
  await open()
  await page.locator('#hud').waitFor()
  assert.equal(await state('targetFps'),'24')

  const part=process.argv[2]
  if(part!=='world'){
  // The book and one page of it.
  await page.locator('#book').tap()
  assert.equal(await book.locator('.pet-card').count(),34)
  await pictures()
  const twins=await book.locator('.pet-card[data-pet^=mewtwo] img').evaluateAll(list=>list.map(i=>i.src))
  assert.equal(new Set(twins).size,2)
  await book.locator('input[type=search]').fill('primal')
  assert.equal(await book.locator('.pet-card').count(),2)
  await book.locator('input[type=search]').fill('')
  await book.locator('[data-pet=kyogre]').tap()
  await book.locator('.pet-hero h3').getByText('Kyogre').waitFor()
  await book.getByRole('button',{name:'Cho ở lại đảo'}).tap()
  assert.deepEqual((await saved()).residents,['kyogre'])
  await book.getByRole('button',{name:'Xem trên đảo'}).tap()
  await wait('focus','kyogre')
  const bar=page.locator('.close-up')
  await bar.waitFor()
  await page.waitForTimeout(1500)
  await shot('close-up')
  assert.equal(await page.locator('#tools').isVisible(),false)
  await bar.getByRole('button',{name:'Gầm'}).tap()
  await bar.getByRole('button',{name:'Chi tiết'}).tap()
  await book.getByText('Chiêu thức').waitFor()
  await page.locator('#library-close').tap()
  await bar.getByRole('button',{name:'Trở lại đảo'}).tap()
  await wait('focus','island')

  // The tools press the buttons of the island.
  await page.locator('#tune').tap()
  await page.locator('#tools').waitFor()
  await shot('tools')
  await page.locator('[data-tool=spin]').tap()
  assert.equal((await saved()).spin,true)
  await page.locator('[data-tool=spin]').tap()

  }
  if(part!=='book'){
  // Settings take effect at once.
  await page.locator('#gear').tap()
  await tab('Linh hồn')
  await book.locator('[name=style]').selectOption('fox')
  await wait('spirits','fox')
  await tab('Thế giới')
  await book.locator('[name=season]').selectOption('autumn')
  await wait('season','autumn')
  await book.getByRole('button',{name:'Gọi ngay'}).tap()
  // The island answers at once, and begins when the Valley is quiet and the legend has come.
  await page.waitForFunction(()=>/Dialga/.test(document.querySelector('#hud output').textContent))
  console.log('Answer:',await page.locator('#hud output').textContent())
  await page.waitForFunction(()=>document.querySelector('canvas').dataset.disaster,null,{timeout:100000})
  await page.waitForTimeout(600)
  await shot('disaster')
  await page.locator('#gear').tap()
  await tab('Âm thanh')
  const before=Number(await state('bell'))
  await book.getByRole('button',{name:'Nghe thử chuông'}).tap()
  await page.waitForFunction(before=>Number(document.querySelector('canvas').dataset.bell)+Number(document.querySelector('canvas').dataset.tolled)>before,before)

  // Another map, and a visit that comes back to the valley.
  if(!(await saved()).tools)await page.locator('#tune').tap()
  const maps=await page.locator('#map option').evaluateAll(list=>list.map(o=>o.value))
  assert.ok(maps.length>=10)
  await page.locator('#map').selectOption('4')
  await page.waitForFunction(()=>document.querySelector('canvas').dataset.map!=='valley')
  await page.waitForTimeout(1200)
  await shot('map')
  await page.setViewportSize({width:914,height:412})
  await page.locator('#book').tap()
  await pictures()
  await shot('wide-pets')
  await book.locator('[data-pet=rayquaza]').tap()
  await shot('wide-page')
  await book.getByRole('button',{name:'Xem trên đảo'}).tap()
  await wait('focus','rayquaza')
  await page.waitForTimeout(1500)
  await shot('wide-close-up')

  // Everything is there the next time.
  await open()
  await page.locator('#hud').waitFor()
  const kept=await saved()
  assert.deepEqual([kept.style,kept.season,kept.tools],['fox','autumn',true])
  await wait('season','autumn')
  }
  assert.deepEqual(errors,[])
  console.log('PASS:',part??'book and world')
}finally{
  await browser.close()
  server.close()
}
