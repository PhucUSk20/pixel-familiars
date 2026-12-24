// Render the same pose from four camera angles, with no simulation ticks between views.
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser=await chromium.launch({executablePath:process.env.PIXEL_PET_BROWSER||(existsSync(chrome)?chrome:undefined),args:['--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='darwin'?['--use-angle=metal']:[])]})
try{
  const page=await browser.newPage({viewport:{width:1280,height:620}})
  await page.setContent('<body style="margin:0;background:#141b31"><canvas width="1280" height="620"></canvas>')
  const code=buildSync({stdin:{resolveDir:process.cwd(),contents:`
    import {Scene} from './extensions/codex/world3d/scene'
    import {World} from './extensions/codex/world3d/world'
    window.rendered=(async()=>{
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=874
    const world=new World(()=>.5),scene=new Scene(canvas.getContext('webgl2'),world)
    // Isolate the models so the shrine and trees never obscure the silhouettes.
    scene.island.draw=scene.pond.draw=()=>{}
    const ctx=document.querySelector('canvas').getContext('2d')
    ctx.fillStyle='#eff5ff';ctx.font='bold 19px system-ui';ctx.textAlign='center'
    for(let row=0;row<2;row++){
      const pet=world.creatures[row]
      world.creatures[1-row].rig.solve([60,0,0],0,1,!row,pet.motion(0))
      const y=row?3.5:2.5
      pet.rig.solve([0,y,0],0,1,!!row,pet.motion(0))
      for(const [i,angle] of [0,.76,Math.PI/2,Math.PI].entries()){
        scene.yaw=angle
        scene.draw(world,874,874)
        const p=scene.locate([0,row?y:y+1.4,0])
        ctx.drawImage(canvas,Math.round(p.x*874)-158,Math.round(p.y*874)-142,316,284,i*320+2,44+row*288,316,284)
        if(!row)ctx.fillText(['Chính diện','Góc nghiêng','Nhìn ngang','Từ sau'][i],160+320*i,29)
      }
    }
    })()
  `},bundle:true,write:false}).outputFiles[0].text
  await page.evaluate(code)
  await page.evaluate(()=>window.rendered)
  await page.screenshot({path:'dist/spark3d-angles.png'})
}finally{await browser.close()}
