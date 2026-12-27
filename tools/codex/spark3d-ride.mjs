// Contact sheet of the traveller on the back of every pet that carries a rider.
// Reads the local GLB files and never writes them.
// Usage: node tools/codex/spark3d-ride.mjs <models dir> <output.png> [slot numbers] [yaws] [seconds]
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {readFile,readdir} from 'node:fs/promises'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const [dir,output='dist/spark3d-ride.png',list='',yaws='1.57,.5',seconds='1.2']=process.argv.slice(2)
if(!dir)throw Error('Give the folder that holds the numbered GLB files')
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const code=buildSync({stdin:{resolveDir:process.cwd(),contents:`
  import {Scene,lighting} from './extensions/codex/world3d/scene'
  import {World} from './extensions/codex/world3d/world'
  import {ORIGIN,COSMIC,SPECIES,visitors} from './extensions/codex/world3d/creatures'
  import {slots} from './extensions/codex/spark-glb'
  import {load} from './extensions/codex/world3d/imported'
  import {rideable} from './extensions/codex/world3d/ride'
  window.sheet=async(ids,yaws,seconds)=>{
    ids=ids.filter(id=>slots[id]&&rideable(slots[id]))
    const W=360,H=330,PER=Math.max(1,Math.floor(4/yaws.length)),out=document.querySelector('canvas')
    out.width=W*yaws.length*PER;out.height=Math.ceil(ids.length/PER)*H
    const ctx=out.getContext('2d'),canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2'),report=[];let scene
    canvas.width=W*2;canvas.height=H*2
    for(const [n,id] of ids.entries()){
      const slot=slots[id],species=[...SPECIES,...COSMIC,ORIGIN,...visitors].find(s=>s.name===slot)
      const world=new World(()=>.5,false,[species],1),pet=world.creatures[0],{hero}=world
      scene??=new Scene(gl,world)
      const model=await load(gl,slot,new Uint8Array(await (await fetch('/'+id+'.glb')).arrayBuffer()),lighting)
      scene.replace(slot,model)
      Object.assign(hero,{x:pet.position[0]+2,y:pet.position[1],z:pet.position[2]})
      const no=hero.mount(world,pet);if(no)report.push(no);else hero.ride.t=1
      for(let t=0;t<seconds;t+=1/30){
        world.advance(33);hero.update(world,1/30,{ahead:0,side:0,run:false,lift:false})
        const half=Math.max(pet.length,pet.height,pet.width*.8)*.62+.3,[x,y,z]=pet.center,last=t+1/30>=seconds
        for(const [i,yaw] of (last?yaws:yaws.slice(0,1)).entries()){
          scene.film={at:[x,y+.5,z],half,yaw:pet.yaw+yaw,pitch:.2};scene.draw(world,W*2,H*2)
          if(!last)continue
          const px=((n%PER)*yaws.length+i)*W,py=Math.floor(n/PER)*H
          ctx.drawImage(canvas,px,py,W,H);ctx.font='bold 14px system-ui';ctx.fillStyle='#fff';ctx.strokeStyle='#000';ctx.lineWidth=3;ctx.strokeText(id+' '+slot,px+6,py+18);ctx.fillText(id+' '+slot,px+6,py+18)
        }
      }
      report.push(id+' '+slot+' seat='+pet.seat?.map(v=>v.toFixed(2)));scene.replace(slot)
    }
    return report
  }
`},bundle:true,write:false,define:{DRACO_SOURCE:JSON.stringify(await readFile(require.resolve('three/examples/jsm/libs/draco/gltf/draco_decoder.js'),'utf8'))}}).outputFiles[0].text
const browser=await chromium.launch({executablePath:process.env.PIXEL_PET_BROWSER||(existsSync(chrome)?chrome:undefined),args:['--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='darwin'?['--use-angle=metal']:[])]})
try{
  const page=await browser.newPage()
  page.on('console',m=>m.type()==='error'&&console.error(m.text()));page.on('pageerror',e=>console.error(e.message))
  await page.route('https://spark.test/**',async route=>{
    const name=new URL(route.request().url()).pathname.slice(1)
    if(!name)return route.fulfill({body:'<!doctype html><body style="margin:0"><canvas></canvas>',contentType:'text/html'})
    if(!/^\d+\.glb$/.test(name))return route.fulfill({status:404})
    return route.fulfill({body:await readFile(dir+'/'+name),contentType:'model/gltf-binary'})
  })
  await page.goto('https://spark.test/')
  await page.evaluate(code)
  const all=(await readdir(dir)).filter(f=>/^\d+\.glb$/.test(f)).map(f=>parseInt(f)).sort((a,b)=>a-b),ids=list?list.split(',').map(Number):all
  for(const line of await page.evaluate(([a,b,c])=>window.sheet(a,b,c),[ids,yaws.split(',').map(Number),Number(seconds)]))console.log(line)
  await page.locator('canvas').screenshot({path:output})
}finally{await browser.close()}
