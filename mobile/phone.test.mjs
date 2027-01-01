import {chromium,devices} from 'playwright'
import {toDataURL} from 'qrcode'
import {createServer} from 'node:http'
import {connect} from 'node:net'
import {readFile} from 'node:fs/promises'
import {build} from 'esbuild'
import assert from 'node:assert/strict'
import {createSocket} from 'node:dgram'
import {newSecret,pairingCode,servePhone} from '../extensions/codex/phone-server.ts'

const states=[]
const values={codex:{hp:80,mp:42},claude:{st:65},busy:true,
  detail:{codex:{used:20000,window:100000,parts:[['cached',12000],['fresh',8000]]},
    claude:{used:38000,window:100000,parts:[['prompts',18000],['files',20000]]}},
  machine:{cpu:31,used:4000000000,total:8000000000}}
const MAC='192.168.1.2'
const secret=newSecret()
let secrets=[secret]
const row=(kind,number,state,pulse)=>({kind,number,state,pulse,key:(kind==='codex'?'a':'b').repeat(23)+number})
const work={busy:true,running:false,failing:false,passed:0,fresh:false,finished:2,rung:false,asked:1,sent:false,
  sessions:[row('claude',1,'working',0),row('codex',2,'working',0)]}
const serve=port=>servePhone({port,secrets:()=>secrets,read:asked=>({...values,...asked?{work}:{}}),connected:on=>states.push(on),
  forget:secret=>{secrets=secrets.filter(item=>item!==secret)}})
let link=await serve(0)
const qr=await toDataURL(pairingCode(MAC,link.port,secrets[0]),{width:370})
const html=await readFile('src/index.html','utf8')
const css=await readFile('src/game.css','utf8')
const script=await build({stdin:{contents:`import {connectPhone} from './src/phone'
import {Preferences} from './src/settings'
const prefs=new Preferences()
window.prefs=prefs
window.news=[]
connectPhone({prefs,work:mood=>document.body.dataset.busy=String(mood.busy),news:list=>window.news.push(...list.map(item=>item.text))})`,resolveDir:process.cwd()},bundle:true,write:false})
const server=createServer((req,res)=>{
  if(req.url==='/game.js')return res.writeHead(200,{'Content-Type':'text/javascript'}).end(script.outputFiles[0].text)
  if(req.url==='/game.css')return res.writeHead(200,{'Content-Type':'text/css'}).end(css)
  res.writeHead(200,{'Content-Type':'text/html'}).end(html.replace('id="hud" hidden','id="hud"'))
})
await new Promise(done=>server.listen(0,'127.0.0.1',done))
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({...devices['iPhone 13'],deviceScaleFactor:1,defaultBrowserType:'chromium'})
  // What the Android plugin does, with the Mac at an address that the test can move.
  let address=MAC,saved,full=false,deaf=false,searches=0,requests=0
  const heard=[]
  await page.exposeFunction('sparkLink',(method,options)=>({
    save:()=>{if(full)throw Error('Not saved');saved=options.value;return {}},
    load:()=>saved?{value:saved}:{},
    forget:()=>{saved=undefined;return {}},
    watch:()=>({on:options.on}),
    frozen:()=>({frozen:true}),
    heard:()=>{heard.push(options);return {}},
    exchange:()=>new Promise((resolve,reject)=>{
      requests++
      if(deaf||options.host!==address)return reject(Error('Connection failed'))
      const socket=connect(options.port,'127.0.0.1',()=>socket.write(options.frame+'\n'))
      socket.on('error',reject)
      socket.on('close',()=>reject(Error('Connection failed')))
      socket.on('data',data=>resolve({frame:data.toString().trim()}))
    }),
    find:()=>new Promise(resolve=>{
      searches++
      const socket=createSocket('udp4')
      const end=replies=>{clearTimeout(timer);socket.close();resolve({replies})}
      const timer=setTimeout(()=>end([]),500)
      socket.on('message',data=>end([{host:address,frame:data.toString()}]))
      socket.send(options.frame,options.port,'127.0.0.1')
    }),
  })[method]())
  await page.addInitScript(qr=>{
    window.androidBridge={}
    window.Capacitor={PluginHeaders:[{name:'SparkLink',methods:['exchange','find','save','load','forget','watch','heard','frozen','unfreeze'].map(name=>({name,rtype:'promise'}))}],
      nativePromise:(_plugin,method,options)=>window.sparkLink(method,options)}
    navigator.mediaDevices.getUserMedia=async()=>{
      const canvas=document.createElement('canvas')
      canvas.width=640
      canvas.height=480
      const picture=new Image()
      picture.src=qr
      await picture.decode()
      const ctx=canvas.getContext('2d')
      const frame=()=>{
        ctx.fillStyle='#fff'
        ctx.fillRect(0,0,640,480)
        ctx.drawImage(picture,135,55)
      }
      setInterval(frame,100)
      return canvas.captureStream(10)
    }
  },qr)
  await page.goto('http://127.0.0.1:'+server.address().port)
  await page.locator('#mac').click()
  await page.locator('#scan').click()
  await page.locator('#usage-dock').waitFor({timeout:12000})
  assert.equal(await page.locator('#phone').isVisible(),false)
  async function beside(horizontal){
    const game=await page.locator('#spark-screen').boundingBox()
    const dock=await page.locator('#usage-dock').boundingBox()
    assert.ok(game&&dock&&game.width>0&&game.height>0)
    assert.ok(horizontal?game.x+game.width<=dock.x+1:game.y+game.height<=dock.y+1)
  }
  await beside(false)
  await page.screenshot({path:'build/usage-portrait.png'})
  await page.locator('#usage-toggle').click()
  await page.locator('.usage-parts').first().waitFor({timeout:12000})
  await page.locator('#usage-head strong').evaluate(h=>h.textContent='Mac · Dữ liệu mẫu')
  assert.equal(await page.locator('.usage-plot').count(),2)
  assert.equal(await page.locator('.usage-parts i').count(),6)
  assert.equal(await page.locator('body').getAttribute('data-busy'),'true')
  values.codex.mp=60
  await page.locator('#usage .usage-short span').filter({hasText:'60%'}).first().waitFor({timeout:8000})
  assert.equal(await page.locator('#usage-detail .usage-limit').count(),0)
  assert.equal(await page.locator('.usage-context').first().isVisible(),false)
  assert.equal(await page.locator('#usage-detail').getByText('5 giờ').count(),0)
  assert.equal(await page.locator('#usage-detail').getByText('Tuần').count(),0)
  // The sessions, what they do, and the news when one of them is done.
  const sessions=page.locator('.usage-sessions')
  await sessions.getByText('Claude 1').waitFor()
  assert.deepEqual(await page.evaluate(()=>window.news),[])
  Object.assign(work,{finished:3,rung:true,sessions:[row('claude',1,'completed',1),row('codex',2,'approval',0)]})
  await page.waitForFunction(()=>window.news.length===2,null,{timeout:8000})
  assert.deepEqual(await page.evaluate(()=>window.news),['Claude 1 đã xong task','Codex 2 đang chờ bạn duyệt'])
  await sessions.getByText('Chờ bạn duyệt').waitFor()
  assert.equal(heard.length,0)
  await page.evaluate(()=>window.prefs.set({background:true}))
  await page.waitForTimeout(2600)
  assert.deepEqual(heard.at(-1),{finished:3,asks:true,done:true})
  assert.equal(await page.evaluate(()=>window.news.length),2)
  await page.screenshot({path:'build/usage-sessions.png'})
  await page.setViewportSize({width:844,height:390})
  await page.locator('#usage-toggle').click()
  await beside(false)
  assert.ok((await page.locator('#usage-dock').boundingBox()).height<=65)
  await page.locator('#usage-settings').click()
  await page.locator('#usage-scale').fill('125')
  await page.locator('#usage-size').fill('32')
  await page.locator('#usage-config form button').click()
  assert.equal(await page.evaluate(()=>localStorage.getItem('spark-data-scale')),'125')
  assert.ok((await page.locator('#usage-dock').boundingBox()).height>115)
  await page.locator('#usage-settings').click()
  await page.locator('#usage-reset').click()
  await page.locator('#usage-config form button').click()
  assert.equal(await page.locator('.usage-context').first().isVisible(),true)
  await page.screenshot({path:'build/usage-landscape-bottom.png'})
  await page.locator('#usage-position').click()
  await beside(true)
  const grip=await page.locator('#usage-grip').boundingBox()
  await page.mouse.move(grip.x+4,grip.height/2)
  await page.mouse.down()
  await page.mouse.move(grip.x-65,grip.height/2,{steps:4})
  await page.mouse.up()
  assert.ok((await page.locator('#usage-dock').boundingBox()).width>260)
  await page.locator('#usage-settings').click()
  await page.locator('#usage-reset').click()
  await page.locator('#usage-config form button').click()
  await page.locator('.usage-parts').first().waitFor()
  assert.equal(await page.evaluate(()=>localStorage.getItem('spark-usage-position')),'right')
  await page.screenshot({path:'build/usage-landscape-right.png'})
  await page.setViewportSize({width:390,height:664})
  await beside(false)
  await page.locator('#usage-position').waitFor({state:'hidden'})
  await page.setViewportSize({width:844,height:390})
  await page.locator('body.usage-right').waitFor()
  await beside(true)
  await page.locator('#usage-position').click()
  await beside(false)
  assert.equal(await page.evaluate(()=>localStorage.getItem('spark-usage-position')),'bottom')
  await page.locator('#mac').click()
  assert.equal(await page.locator('#usage-dock').isHidden(),true)
  await page.locator('#mac').click()
  await beside(false)
  const dock=page.locator('#usage-dock'),phone=page.locator('#phone')
  const text=value=>phone.locator('[role=status]').filter({hasText:value}).waitFor({state:'attached',timeout:12000})
  assert.ok(saved.startsWith('spark://'+MAC))

  // Opened again: no scan. The Mac has another address by now.
  address='192.168.1.77'
  await page.reload()
  await dock.waitFor({timeout:12000})
  assert.ok(searches>0)
  assert.ok(saved.startsWith('spark://192.168.1.77:'+link.port+'/'))
  assert.equal(await phone.isVisible(),false)

  // In the background the phone is silent, and comes back by itself.
  const background=hidden=>page.evaluate(hidden=>{
    Object.defineProperty(document,'hidden',{value:hidden,configurable:true})
    document.dispatchEvent(new Event('visibilitychange'))
  },hidden)
  await background(true)
  await page.waitForTimeout(300)
  const quiet=requests
  await page.waitForTimeout(2600)
  assert.equal(requests,quiet)
  values.codex.mp=33
  await background(false)
  await page.locator('#usage .usage-short span').filter({hasText:'33%'}).first().waitFor({timeout:1500})
  // The phone had frozen the watch. Spark says what to do, and nothing that the watch has told already.
  assert.match((await page.evaluate(()=>window.news)).join(),/^Điện thoại đã chặn Spark/)

  // VS Code restarts on the same port.
  const port=link.port
  link.close()
  await page.locator('#usage-dock.stale').waitFor({timeout:6000})
  await page.screenshot({path:'build/usage-waiting.png'})
  link=await serve(port)
  await page.locator('#usage-dock:not(.stale)').waitFor({timeout:8000})

  // A Mac that is found but does not accept the connection is not asked in a hurry.
  deaf=true
  const calm=requests
  await page.waitForTimeout(5000)
  assert.ok(requests-calm<=3,String(requests-calm))
  deaf=false
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
  await page.locator('#usage-dock:not(.stale)').waitFor({timeout:6000})

  // The cross ends the connection and keeps the Mac.
  await page.locator('#usage-unlink').click()
  assert.equal(await dock.isHidden(),true)
  await page.locator('#mac').click()
  await text('vẫn nhớ')
  await page.screenshot({path:'build/phone-remembered.png'})
  await page.locator('#again').click()
  await dock.waitFor({timeout:6000})

  // A hidden panel stays hidden the next time.
  await page.locator('#mac').click()
  await page.reload()
  await page.locator('#mac[aria-pressed=true]').waitFor({timeout:8000})
  assert.equal(await dock.isHidden(),true)
  await page.locator('#mac').click()
  await dock.waitFor()

  // Forgetting takes two touches and removes the key on both sides.
  await page.locator('#usage-settings').click()
  const forget=page.locator('#usage-config .forget-mac')
  await forget.click()
  assert.equal(secrets.length,1)
  await page.screenshot({path:'build/phone-forget.png'})
  await forget.click()
  await text('Đã quên Mac')
  assert.deepEqual([saved,secrets.length],[undefined,0])
  assert.equal(await page.locator('#again').isVisible(),false)
  await page.reload()
  await page.waitForTimeout(600)
  assert.equal(await dock.isHidden(),true)

  // A phone that cannot keep the key says so, and still works until it is closed.
  secrets=[secret]
  full=true
  await page.locator('#mac').click()
  await page.locator('#scan').click()
  await text('không lưu được khóa')
  assert.equal(await phone.isVisible(),true)
  assert.equal(await dock.isVisible(),true)
  console.log('PASS: one scan, charts, layouts, new address, background, restart, hide and forget')
}finally{
  link.close()
  await browser.close()
  server.close()
}
