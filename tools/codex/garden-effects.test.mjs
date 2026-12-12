import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {existsSync} from 'node:fs'
import {startArenaFixture} from './arena-test-server.mjs'
const browser=await chromium.launch({executablePath:process.env.PIXEL_PET_BROWSER||
  ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)})
const server=await startArenaFixture()
try{
  const page=await browser.newPage({viewport:{width:768,height:640}})
  await page.route('**/test',route=>route.fulfill({contentType:'text/html',body:'<body></body>'}))
  await page.goto(server.url+'/test')
  const script=await build({stdin:{resolveDir:process.cwd()+'/extensions/codex',contents:`
    export {gardenArt} from './garden-skills'
    export {ArenaField} from './arena-field'
    export {beatWings,destination} from './garden-motion'
    export {Shrine} from './shrine'
  `},bundle:true,write:false,globalName:'garden'})
  await page.addScriptTag({content:script.outputFiles[0].text})
  const results=await page.evaluate(async()=>{
    document.body.innerHTML='<canvas width="768" height="640"></canvas>'
    document.body.style.margin='0'
    const c=document.querySelector('canvas').getContext('2d')
    c.imageSmoothingEnabled=false
    const shrine=new garden.Shrine()
    const sequence=document.createElement('canvas')
    sequence.width=960;sequence.height=576
    const frames=sequence.getContext('2d')
    for(let i=0;i<6;i++){
      shrine.draw(c,768,3000+i*460)
      frames.drawImage(c.canvas,0,0,768,384,i%2*480,Math.floor(i/2)*192,480,192)
    }
    window.sequence=sequence
    shrine.draw(c,768,1300)
    const field=new garden.ArenaField()
    field.sync([],1200)
    field.cast('Sunny Day')
    const frame=()=>c.canvas.toDataURL()
    const before=frame()
    field.draw(c,768)
    const clear=before===frame()
    field.weather='delta-stream'
    field.draw(c,768)
    if(before!==frame())throw Error('Wind overlay still visible')
    field.cast('Rain Dance');field.draw(c,768);field.foreground(c,768)
    const rain=before!==frame()
    const effects=new Set()
    for(const [i,name] of ['Uproar','Hydro Pump','Aura Sphere','Shadow Ball','Flash Cannon','Luster Purge','Confusion'].entries()){
      const tile=document.createElement('canvas')
      tile.width=190;tile.height=74
      const pen=tile.getContext('2d')
      pen.translate(15,37)
      const art=garden.gardenArt(name)
      const from={x:0,y:0},head={x:92,y:0},to={x:137,y:0}
      art.charge(pen,from,.79,1300)
      art.travel({ctx:pen,from,head,to,q:.67,ms:1300})
      art.impact(pen,to,.33,1300)
      c.drawImage(tile,190*(i%4),203+74*Math.floor(i/4));effects.add(tile.toDataURL())
    }
    c.fillStyle='#253435';c.fillRect(0,384,768,256)
    let changed=0
    for(const [i,name] of ['lugia','ho-oh','yveltal','lunala','necrozma-dawn','giratina'].entries()){
      const img=new Image();img.src='/'+name+'.png';await img.decode()
      for(const [j,time] of [.35,1.15].entries()){
        c.save();c.translate(i*128,384+j*128)
        garden.beatWings(c,img,name,time);c.restore()
      }
      const top=c.getImageData(i*128,384,128,128).data
      const bottom=c.getImageData(i*128,512,128,128).data
      if(top.filter((v,k)=>v!==bottom[k]).length>300)changed++
    }
    const points=Array.from({length:300},()=>garden.destination('lugia',Math.random,[]))
    return {clear,rain,changed,count:effects.size,free:points.some(p=>p.x<0||p.y<0||p.y>320||p.x>320),land:garden.destination('solgaleo',Math.random,[]).z}
  })
  await page.screenshot({path:'dist/garden-effects.png'})
  await page.evaluate(()=>document.body.replaceChildren(window.sequence))
  await page.locator('canvas').screenshot({path:'dist/blessing-frames.png'})
  assert.deepEqual(results,{clear:true,rain:true,changed:6,count:7,free:true,land:0})
}finally{await browser.close();await server.close()}
