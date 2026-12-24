// Inspect the actual model shaders in isolation, using the same camera as the island.
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser=await chromium.launch({executablePath:process.env.PIXEL_PET_BROWSER||(existsSync(chrome)?chrome:undefined),args:['--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='darwin'?['--use-angle=metal']:[])]})
try{
  const page=await browser.newPage({viewport:{width:1100,height:860}})
  await page.setContent(`<style>body{margin:0;background:#171e33;color:white;font:600 17px system-ui;display:grid;grid-template-columns:1fr 1fr;text-align:center;align-items:center}div{line-height:44px}img{width:520px;height:388px;object-fit:contain;background:white}canvas,img{margin:auto}</style><div>Ảnh tham khảo · Pokémon Database</div><div>Model trong Spark · WebGL</div><img><canvas width="520" height="388"></canvas><img><canvas width="520" height="388"></canvas>`)
  const refs=process.argv.slice(2,4)
  if(refs.length===2)await page.evaluate(async urls=>Promise.all([...document.images].map((img,i)=>{img.src=urls[i];return img.decode()})),refs.map(f=>'data:image/jpeg;base64,'+readFileSync(f).toString('base64')))
  const code=buildSync({stdin:{resolveDir:process.cwd(),contents:`
    import {Scene} from './extensions/codex/world3d/scene'
    import {World} from './extensions/codex/world3d/world'
    window.rendered=(async()=>{
    const canvas=document.createElement('canvas')
    const world=new World(()=>.5),scene=new Scene(canvas.getContext('webgl2'),world)
    scene.island.draw=scene.pond.draw=()=>{}
    const views=[...document.querySelectorAll('canvas')]
    canvas.width=canvas.height=600
    window.paint=(t,animate=false)=>{
      for(let i=0;i<2;i++){
        const pet=world.creatures[i],m=pet.motion(t)
        world.creatures[1-i].rig.solve([60,0,0],0,1,!i,m)
        const y=animate?(i?.7:-2.99):i?.7:-4.51
        scene.yaw=i?.88:-1.08
        scene.pitch=i?.715:.16
        if(animate){
          scene.yaw+=2*Math.PI*t/10
          scene.pitch+=i?.185*Math.sin(t*.628):.37*(1-Math.cos(t*.628))
          m.pace=t<2?1:0;m.stride=Math.min(2,t)
          m.cheer=Math.max(0,1-Math.abs(t-3)*1.5)
          m.charge=Math.max(0,Math.min(1,(t-4)*1.5,(5.2-t)*6))
          m.release=Math.max(0,1-Math.abs(t-5.2)*3)
        }
        world.time=t
        pet.rig.solve([0,y,0],0,animate?1.87:i?2.62:2.77,!!i,m)
        scene.draw(world,600,600)
        views[i].getContext('2d').drawImage(canvas,animate?40:i?61:0,animate?106:i?95:106,520,388,0,0,520,388)
      }
    }
    paint(0)
    })()
  `},bundle:true,write:false}).outputFiles[0].text
  await page.evaluate(code)
  await page.evaluate(()=>window.rendered)
  await page.screenshot({path:'dist/spark3d-review.png'})
  if(process.argv.includes('--video')){
    const data=await page.evaluate(async()=>{
      const preview=document.createElement('canvas')
      preview.width=1040;preview.height=388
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
          views.forEach((v,i)=>ctx.drawImage(v,i*520,0))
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
    writeFileSync('dist/spark3d-motion.webm',Buffer.from(data,'base64'))
  }
}finally{await browser.close()}
