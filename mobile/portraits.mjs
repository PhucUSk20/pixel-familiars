// Draws a picture of every form in the personal collection, in the light and the pose of the island.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {mkdir,readFile,stat,writeFile} from 'node:fs/promises'
import {slots} from '../extensions/codex/spark-glb.ts'

const SIZE=288
const names=JSON.parse(await readFile('www/models/list.json','utf8'))
const force=process.argv.includes('--all'),due=[]
await mkdir('www/portraits',{recursive:true})
for(const name of names){
  const id=slots.indexOf(name),model=await stat('www/models/'+id+'.glb')
  const picture=await stat('www/portraits/'+id+'.webp').catch(()=>undefined)
  if(force||!picture||picture.mtimeMs<model.mtimeMs)due.push(name)
}
if(due.length){
  const decoder=await readFile('../node_modules/three/examples/jsm/libs/draco/gltf/draco_decoder.js','utf8')
  const code=await build({
    stdin:{resolveDir:process.cwd(),loader:'ts',contents:`
      import {World} from '../extensions/codex/world3d/world'
      import {Scene,lighting} from '../extensions/codex/world3d/scene'
      import {LINEUPS} from '../extensions/codex/world3d/evolution'
      import {load} from '../extensions/codex/world3d/imported'
      window.portrait=async(form,id)=>{
        const canvas=document.createElement('canvas')
        const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false})
        const line=LINEUPS.find(l=>l.members.some(m=>m.forms.includes(form)||m.spare===form))
        const member=line.members.find(m=>m.forms.includes(form)||m.spare===form)
        const world=new World(()=>.5,false,[{...member,forms:[form]}],line.gen),scene=new Scene(gl,world)
        const pet=world.creatures[0]
        const bytes=new Uint8Array(await (await fetch('/models/'+id+'.glb')).arrayBuffer())
        const big=900,body=await load(gl,form,bytes,lighting)
        scene.replace(pet.model,body)
        world.auras.power=0
        for(let i=0;i<4;i++)world.advance(33)
        scene.inspect(0)
        scene.yaw=pet.species.inspectYaw??scene.yaw
        scene.zoom=.62
        canvas.width=canvas.height=big
        const shoot=()=>{
          const page=new OffscreenCanvas(big,big).getContext('2d',{willReadFrequently:true})
          scene.draw(world,big,big)
          page.drawImage(canvas,0,0)
          return page
        }
        for(let i=0;i<3;i++){world.advance(33);scene.draw(world,big,big)}
        // Terapagos opens its crystal first.
        if((pet.swell??1)<1)for(let i=0;i<300;i++)world.advance(33)
        const draw=body.draw
        let full,x0,y0,x1,y1
        for(const zoom of [.62,.42,.35]){
          scene.zoom=zoom
          full=shoot()
          // The same picture without the pet tells where the pet is.
          body.draw=()=>{}
          const empty=shoot().getImageData(0,0,big,big).data,data=full.getImageData(0,0,big,big).data
          body.draw=draw
          x0=y0=big;x1=y1=0
          for(let y=0;y<big;y++)for(let x=0;x<big;x++){
            const i=(y*big+x)*4
            if(Math.abs(data[i]-empty[i])+Math.abs(data[i+1]-empty[i+1])+Math.abs(data[i+2]-empty[i+2])<24)continue
            x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
          }
          if(x0>2&&y0>2&&x1<big-3&&y1<big-3)break
        }
        if(x1<=x0)throw Error(form+' is not in the picture')
        const side=Math.min(big,Math.max(x1-x0,y1-y0)*1.16)
        const left=Math.max(0,Math.min(big-side,(x0+x1-side)/2)),top=Math.max(0,Math.min(big-side,(y0+y1-side)/2))
        const small=document.createElement('canvas')
        small.width=small.height=${SIZE}
        const pen=small.getContext('2d')
        pen.imageSmoothingQuality='high'
        pen.drawImage(full.canvas,left,top,side,side,0,0,${SIZE},${SIZE})
        const picture=small.toDataURL('image/webp',.86)
        scene.disposeModels()
        gl.getExtension('WEBGL_lose_context').loseContext()
        return picture
      }`},
    bundle:true,write:false,format:'iife',target:'es2022',loader:{'.wav':'empty'},tsconfig:'../tsconfig.codex.json',
    define:{DRACO_SOURCE:JSON.stringify(decoder)}
  })
  const server=createServer(async(req,res)=>{
    if(/^\/models\/\d+\.glb$/.test(req.url))return res.end(await readFile('www'+req.url))
    res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>Portraits</title>')
  })
  await new Promise(done=>server.listen(0,'127.0.0.1',done))
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=metal']})
  try{
    const queue=[...due]
    await Promise.all([1,2,3].map(async()=>{
      const page=await browser.newPage()
      await page.goto('http://127.0.0.1:'+server.address().port)
      await page.addScriptTag({content:code.outputFiles[0].text})
      for(let name=queue.shift();name;name=queue.shift()){
        const id=slots.indexOf(name)
        const picture=await page.evaluate(([name,id])=>window.portrait(name,id),[name,id])
        await writeFile('www/portraits/'+id+'.webp',Buffer.from(picture.split(',')[1],'base64'))
      }
    }))
  }finally{
    await browser.close()
    server.close()
  }
}
console.log('Portraits:',due.length,'drawn,',names.length-due.length,'kept')
