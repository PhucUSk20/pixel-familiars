// Inspect the actual model shaders in isolation, using the same camera as the island.
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync,writeFileSync,readFileSync} from 'node:fs'
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser=await chromium.launch({executablePath:process.env.PIXEL_PET_BROWSER||(existsSync(chrome)?chrome:undefined),args:['--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='darwin'?['--use-angle=metal']:[])]})
try{
  const page=await browser.newPage({viewport:{width:1600,height:406}})
  await page.setContent('<body style="margin:0;background:#171e33;color:white;font:600 18px/46px system-ui;display:flex;text-align:center">'+['Dialga · Thời gian','Palkia · Không gian','Giratina · Phản vật chất','Giratina · Origin'].map(name=>'<div>'+name+'<canvas width="400" height="360"></canvas></div>').join(''))
  const code=buildSync({stdin:{resolveDir:process.cwd(),contents:`
    import {Scene} from './extensions/codex/world3d/scene'
    import {World} from './extensions/codex/world3d/world'
    import {COSMIC,ORIGIN} from './extensions/codex/world3d/creatures'
    window.rendered=(async()=>{
    const canvas=document.createElement('canvas')
    const world=new World(()=>.5,true),scene=new Scene(canvas.getContext('webgl2'),world)
    const origin=new World(()=>.5,false,[...COSMIC.slice(0,2),ORIGIN],4)
    scene.island.draw=scene.pond.draw=()=>{}
    const views=[...document.querySelectorAll('canvas')]
    canvas.width=canvas.height=600
    window.paint=(t,animate=false,angle)=>{
      for(let i=0;i<4;i++){
        const j=Math.min(i,2)
        const active=i===3?origin:world
        const pet=active.creatures[j],m=pet.motion(t)
        scene.inspect(j)
        scene.yaw=angle??(pet.species.inspectYaw+t*Math.PI/5)
        scene.pitch=.078+.53*Math.sin(t*Math.PI/10)**2
        pet.origin=[0,0,0]
        pet.yaw=0
        m.pace=animate?1:0;m.stride=t
        m.cheer=Math.max(0,1-Math.abs(t-2)*1.5)
        m.charge=Math.max(0,Math.min(1,(t-4)*1.5,(5.2-t)*6))
        m.release=Math.max(0,1-Math.abs(t-5.2)*3)
        active.time=t
        pet.rig.solve(pet.origin,0,1,pet.species.flies,m)
        scene.draw(active,600,600)
        views[i].getContext('2d').drawImage(canvas,20,48,560,504,0,0,400,360)
      }
    }
    paint(0)
    })()
  `},bundle:true,write:false}).outputFiles[0].text
  await page.evaluate(code)
  await page.evaluate(()=>window.rendered)
  await page.screenshot({path:'dist/cosmic.png'})
  if(process.argv.includes('--angles')){
    await page.setViewportSize({width:1200,height:854})
    await page.evaluate(()=>{
      const grid=document.createElement('canvas')
      grid.width=1200;grid.height=854;grid.id='angles'
      const ctx=grid.getContext('2d')
      ctx.textAlign='center';ctx.fillStyle='white';ctx.font='bold 18px system-ui'
      const views=[...document.querySelectorAll('canvas')]
      for(const [row,angle] of [0,Math.PI/2,Math.PI].entries()){
        window.paint(0,false,angle)
        views.forEach((c,i)=>{
          ctx.drawImage(c,i*300,44+row*270,300,270)
          if(!row)ctx.fillText(['Dialga','Palkia','Giratina','Giratina Origin'][i],i*300+150,30)
        })
      }
      grid.style.cssText='position:absolute;top:0;left:0;background:#171e33'
      document.body.append(grid)
    })
    await page.screenshot({path:'dist/sinnoh-angles.png'})
    await page.evaluate(()=>{document.querySelector('#angles').remove();window.paint(0)})
    await page.setViewportSize({width:1600,height:406})
  }
  const refs=process.argv.indexOf('--references')
  if(refs!==-1){
    const urls=['dialga','palkia','giratina','giratina-origin'].map(id=>'data:image/gif;base64,'+
      readFileSync(process.argv[refs+1]+'/'+id+'.gif').toString('base64'))
    await page.setViewportSize({width:1600,height:701})
    await page.evaluate(async urls=>{
      await Promise.all(urls.map(async(url,i)=>{
        const img=new Image()
        img.src=url
        await img.decode()
        const ref=document.createElement('canvas')
        ref.width=400;ref.height=295
        ref.style.display='block'
        const ctx=ref.getContext('2d')
        ctx.fillStyle='#e5e7ef';ctx.fillRect(0,0,400,295)
        ctx.imageSmoothingEnabled=false
        const w=img.width*252/img.height
        ctx.drawImage(img,(400-w)/2,21,w,252)
        document.querySelectorAll('div')[i].prepend(ref)
      }))
    },urls)
    await page.screenshot({path:'dist/sinnoh-comparison.png'})
    await page.evaluate(()=>document.querySelectorAll('div canvas:first-child').forEach(el=>el.remove()))
  }
  if(process.argv.includes('--video')){
    const data=await page.evaluate(async()=>{
      const preview=document.createElement('canvas')
      preview.width=1600;preview.height=360
      const ctx=preview.getContext('2d'),views=[...document.querySelectorAll('canvas')]
      const stream=preview.captureStream(30),chunks=[]
      const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp9',videoBitsPerSecond:4500000})
      recorder.ondataavailable=e=>chunks.push(e.data)
      const done=new Promise(resolve=>recorder.onstop=resolve)
      recorder.start()
      const start=performance.now()
      await new Promise(resolve=>{
        function draw(){
          const t=(performance.now()-start)/1000
          window.paint(t,true)
          views.forEach((v,i)=>ctx.drawImage(v,i*400,0))
          if(t<10)requestAnimationFrame(draw)
          else resolve()
        }
        draw()
      })
      recorder.stop();await done
      const reader=new FileReader()
      return new Promise(resolve=>{
        reader.onload=()=>resolve(reader.result.split(',')[1])
        reader.readAsDataURL(new Blob(chunks))
      })
    })
    writeFileSync('dist/cosmic.webm',Buffer.from(data,'base64'))
  }
}finally{await browser.close()}
