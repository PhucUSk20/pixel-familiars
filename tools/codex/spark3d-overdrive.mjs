// Contact sheet of the pets with two states, at rest and in Overdrive or Active Mode.
// Reads the local GLB files and never writes them.
// Usage: node tools/codex/spark3d-overdrive.mjs <models dir> <output.png> [slot numbers] [yaws] [powers] [zoom]
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const [dir,output='dist/spark3d-overdrive.png',list='30,31,10,11,33',yaws='.75,2.5',powers='0,1',zoom='1']=process.argv.slice(2)
if(!dir)throw Error('Give the folder that holds the numbered GLB files')
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const code=buildSync({stdin:{resolveDir:process.cwd(),contents:`
  import {Scene,lighting} from './extensions/codex/world3d/scene'
  import {World} from './extensions/codex/world3d/world'
  import {ORIGIN,COSMIC,SPECIES,visitors} from './extensions/codex/world3d/creatures'
  import {slots} from './extensions/codex/spark-glb'
  import {load} from './extensions/codex/world3d/imported'
  window.sheet=async(ids,yaws,powers,zoom)=>{
    const W=440,H=440,out=document.querySelector('canvas'),cells=powers.flatMap(p=>yaws.map(y=>[p,y]))
    out.width=W*cells.length;out.height=ids.length*H
    const ctx=out.getContext('2d'),canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2'),report=[]
    canvas.width=W*2;canvas.height=H*2
    for(const [row,id] of ids.entries()){
      const slot=slots[id],species=[...SPECIES,...COSMIC,ORIGIN,...visitors].find(s=>s.name===slot)
      const world=new World(()=>.5,false,[species]),scene=new Scene(gl,world),pet=world.creatures[0]
      const model=await load(gl,slot,new Uint8Array(await (await fetch('/'+id+'.glb')).arrayBuffer()),lighting)
      scene.replace(slot,model);scene.inspect(0);scene.pitch=.12;scene.zoom*=zoom;pet.yaw=0
      const base=pet.motion(0);pet.motion=time=>({...base,time})
      for(const [i,[power,yaw]] of cells.entries()){
        world.overdrive.power=()=>power;scene.yaw=yaw
        for(let t=.4;t<1;t+=.05)model.update(pet,t,power)
        world.time=1;scene.draw(world,W*2,H*2);ctx.drawImage(canvas,i*W,row*H,W,H)
        ctx.font='bold 15px system-ui';ctx.fillStyle='#eff5ff';ctx.fillText(slot+' '+power,i*W+8,row*H+20)
      }
      report.push(id+' '+slot+' gl='+gl.getError());model.dispose()
    }
    return report
  }
`},bundle:true,write:false,define:{DRACO_SOURCE:JSON.stringify(await readFile(require.resolve('three/examples/jsm/libs/draco/gltf/draco_decoder.js'),'utf8'))}}).outputFiles[0].text
const browser=await chromium.launch({executablePath:process.env.PIXEL_PET_BROWSER||(existsSync(chrome)?chrome:undefined),
  args:['--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='darwin'?['--use-angle=metal']:[])]})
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
  const ids=list?list.split(',').map(Number):[]
  const set=text=>text.split(',').map(Number)
  for(const line of await page.evaluate(([a,b,c,d])=>window.sheet(a,b,c,d),[ids,set(yaws),set(powers),Number(zoom)]))console.log(line)
  await page.locator('canvas').screenshot({path:output})
}finally{await browser.close()}
