// Contact sheet of the imported pets in fixed poses: rest, two walk frames,
// charge, attack, cheer and hurt. Reads the local GLB files and never writes them.
// Usage: node tools/codex/spark3d-poses.mjs <models dir> <output.png> [slot numbers] [yaw]
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const [dir,output='dist/spark3d-poses.png',list='',yaw='.72']=process.argv.slice(2)
if(!dir)throw Error('Give the folder that holds the numbered GLB files')
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const code=buildSync({stdin:{resolveDir:process.cwd(),contents:`
  import {Scene,lighting} from './extensions/codex/world3d/scene'
  import {World} from './extensions/codex/world3d/world'
  import {ORIGIN,COSMIC,SPECIES,visitors} from './extensions/codex/world3d/creatures'
  import {slots} from './extensions/codex/spark-glb'
  import {load} from './extensions/codex/world3d/imported'
  const poses=[['Nghỉ',{}],['Đi / bay 1',{stride:.32,pace:1,time:.5}],['Đi / bay 2',{stride:.95,pace:1,time:1.4}],
    ['Lấy đà',{charge:1,time:.6}],['Ra đòn',{release:.78,time:.6}],['Mừng',{cheer:1,time:.6}],['Trúng đòn',{hurt:.78,time:.6}]]
  window.sheet=async(ids,yaw)=>{
    const W=230,H=230,out=document.querySelector('canvas')
    out.width=W*poses.length;out.height=ids.length*(H+22)
    const ctx=out.getContext('2d'),canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2'),report=[]
    canvas.width=W*2;canvas.height=H*2
    ctx.fillStyle='#141b31';ctx.fillRect(0,0,out.width,out.height)
    ctx.font='bold 13px system-ui';ctx.fillStyle='#eff5ff'
    for(const [row,id] of ids.entries()){
      const slot=slots[id],species=[...SPECIES,...COSMIC,ORIGIN,...visitors].find(s=>s.name===slot)
      const world=new World(()=>.5,false,[species]),scene=new Scene(gl,world),pet=world.creatures[0]
      const bytes=new Uint8Array(await (await fetch('/'+id+'.glb')).arrayBuffer())
      const model=await load(gl,slot,bytes,lighting)
      scene.replace(slot,model);scene.inspect(0);scene.yaw=yaw;scene.pitch=.2
      report.push(id+' '+slot+' clips='+model.clips)
      const base=pet.motion(0)
      pet.yaw=0
      for(const [i,[label,pose]] of poses.entries()){
        // Step the mixer far enough for cross fades to end.
        pet.motion=time=>({...base,...pose,time})
        const end=pose.time??0
        for(let t=end-.6;t<end-.01;t+=.05)model.update(pet,t)
        world.time=end;scene.draw(world,W*2,H*2)
        ctx.drawImage(canvas,i*W,row*(H+22)+22,W,H)
        ctx.fillText((i?'':id+' '+slot+' · ')+label,i*W+6,row*(H+22)+15)
      }
      model.dispose()
    }
    return report
  }
`},bundle:true,write:false,define:{DRACO_SOURCE:JSON.stringify(await readFile(require.resolve('three/examples/jsm/libs/draco/gltf/draco_decoder.js'),'utf8'))}}).outputFiles[0].text
const browser=await chromium.launch({executablePath:process.env.PIXEL_PET_BROWSER||(existsSync(chrome)?chrome:undefined),
  args:['--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='darwin'?['--use-angle=metal']:[])]})
try{
  const page=await browser.newPage()
  page.on('pageerror',e=>console.error(e.message))
  await page.route('https://spark.test/**',async route=>{
    const name=new URL(route.request().url()).pathname.slice(1)
    if(!name)return route.fulfill({body:'<!doctype html><body style="margin:0"><canvas></canvas>',contentType:'text/html'})
    if(!/^\d+\.glb$/.test(name))return route.fulfill({status:404})
    return route.fulfill({body:await readFile(dir+'/'+name),contentType:'model/gltf-binary'})
  })
  await page.goto('https://spark.test/')
  await page.evaluate(code)
  const ids=list?list.split(',').map(Number):[...Array(50).keys()]
  for(const line of await page.evaluate(([ids,yaw])=>window.sheet(ids,yaw),[ids,Number(yaw)]))console.log(line)
  await page.locator('canvas').screenshot({path:output})
}finally{await browser.close()}
