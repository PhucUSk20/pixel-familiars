// Draws local pets over a metre grid, from the side and the front, to compare them with their official size.
// Usage: node tools/codex/spark3d-sizes.mjs <models dir> <output.png> [slot numbers]. It only reads the GLB files.
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const [dir,output='dist/spark3d-sizes.png',list='',yaw='.72']=process.argv.slice(2)
if(!dir)throw Error('Give the folder that holds the numbered GLB files')
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const code=buildSync({stdin:{resolveDir:process.cwd(),contents:`
  import {Scene,lighting} from './extensions/codex/world3d/scene'
  import {World} from './extensions/codex/world3d/world'
  import {ORIGIN,COSMIC,SPECIES,visitors} from './extensions/codex/world3d/creatures'
  import {slots} from './extensions/codex/spark-glb'
  import {load} from './extensions/codex/world3d/imported'

  import {statureOf} from './extensions/codex/world3d/stature'
  window.sheet=async ids=>{
    const W=330,H=300,cols=6,out=document.querySelector('canvas');out.width=W*cols;out.height=Math.ceil(ids.length/3)*(H+18)
    const ctx=out.getContext('2d'),canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2'),report=[]
    canvas.width=W*2;canvas.height=H*2;ctx.fillStyle='#fff';ctx.fillRect(0,0,out.width,out.height);ctx.font='11px system-ui'
    for(const [n,id] of ids.entries()){
      const slot=slots[id],species=[...SPECIES,...COSMIC,ORIGIN,...visitors].find(s=>s.name===slot),world=new World(()=>.5,false,[species]),scene=new Scene(gl,world),pet=world.creatures[0]
      const model=await load(gl,slot,new Uint8Array(await (await fetch('/'+id+'.glb')).arrayBuffer()),lighting);scene.replace(slot,model);scene.inspect(0);pet.yaw=0
      const base=pet.motion(0);pet.motion=time=>({...base,time:0});for(let t=0;t<.5;t+=.05)model.update(pet,0)
      // The camera eases to a flying body; here the body is laid out straight.
      if(pet.serpent){pet.serpent.across=pet.length*1.25;pet.serpent.tall=pet.length*.3;pet.serpent.centre=[...pet.serpent.at(.5)]}
      const st=statureOf(slot),low=pet.centered?pet.origin[1]-pet.height/2:pet.origin[1]
      for(const [v,yaw] of [[0,Math.PI/2],[1,0]]){
        scene.yaw=yaw;scene.pitch=.0001;scene.zoom=1;world.time=0;scene.draw(world,W*2,H*2)
        const x=(n%3*2+v)*W,y=Math.floor(n/3)*(H+18)+18
        ctx.drawImage(canvas,x,y,W,H);ctx.fillStyle='#000';ctx.fillText(id+' '+slot+' official '+st.metres+' m',x+4,y-5)
        const q=(p)=>{const a=scene.locate(p);return [x+a.x*W,y+a.y*H]}
        const span=Math.max(pet.height,pet.length)/.8,unit=span>16?5:span>5?1:.5
        ctx.fillStyle='#ffff00'
        for(let m=0;m<=pet.height/.8+unit;m+=unit){const [,yy]=q([pet.origin[0],low+m*.8,pet.origin[2]]);ctx.strokeStyle=m%5?'#ffffff90':'#ffff00';ctx.beginPath();ctx.moveTo(x+20,yy);ctx.lineTo(x+W,yy);ctx.stroke();ctx.fillText(m,x+1,yy+3)}
        for(let m=-20;m<=20;m+=unit){const p=[pet.origin[0]+(v?m*.8:0),low,pet.origin[2]+(v?0:m*.8)],[xx]=q(p);if(xx<x+20||xx>x+W-4)continue;ctx.strokeStyle='#ffffff50';ctx.beginPath();ctx.moveTo(xx,y);ctx.lineTo(xx,y+H);ctx.stroke();ctx.fillText(m,xx-4,y+H-2)}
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
  const ids=list?list.split(',').map(Number):[...Array(52).keys()]
  for(const line of await page.evaluate(([ids,yaw])=>window.sheet(ids,yaw),[ids,Number(yaw)]))console.log(line)
  await page.locator('canvas').screenshot({path:output})
}finally{await browser.close()}
