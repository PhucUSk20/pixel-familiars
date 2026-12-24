// Close-up study of the real head and jaw rig. The same pose is held for each view.
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
const id=process.argv.includes('--palkia')?'palkia':'dialga'
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser=await chromium.launch({executablePath:process.env.PIXEL_PET_BROWSER||(existsSync(chrome)?chrome:undefined),args:['--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='darwin'?['--use-angle=metal']:[])]})
try{
  const page=await browser.newPage({viewport:{width:1440,height:970}})
  await page.setContent('<body style="margin:0;background:#171e33;color:white;font:600 18px/45px system-ui;display:flex;text-align:center">'+['Chính diện','Góc nghiêng','Nhìn ngang'].map(name=>'<div>'+name+'<canvas width="480" height="925"></canvas></div>').join(''))
  const code=buildSync({stdin:{resolveDir:process.cwd(),contents:`
    import {Scene} from './extensions/codex/world3d/scene'
    import {World} from './extensions/codex/world3d/world'
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=1400
    const world=new World(()=>.5,true),scene=new Scene(canvas.getContext('webgl2'),world)
    const index=world.creatures.findIndex(c=>c.species.id==='${id}')
    const pet=world.creatures[index]
    pet.origin=[0,0,0];pet.yaw=0
    pet.rig.solve(pet.origin,0,1,false,pet.motion(0))
    scene.inspect(index)
    for(const [i,angle] of [0,pet.species.inspectYaw,Math.PI/2].entries()){
      const ctx=document.querySelectorAll('canvas')[i].getContext('2d')
      scene.yaw=angle;scene.pitch=.078
      scene.draw(world,1400,1400)
      const p=scene.locate(pet.rig.point(1,0,index?4.02:4.56,index?2.18:1.6))
      ctx.drawImage(canvas,1400*p.x-240,1400*p.y-223,480,440,0,0,480,440)
      ctx.drawImage(canvas,180,180,1040,1040,0,445,480,480)
    }
    // Fixed cameras let us check silhouette and articulation independently.
    window.review=(animate)=>{
      const angles=animate?[.566,.566,.566,1.34,1.34,1.34]:index?[1.07,-2.18,1.24,0,Math.PI,Math.PI/2]:[0,Math.PI,Math.PI/2,-.707,-Math.PI/2,Math.PI-.72]
      const grid=document.createElement('canvas')
      grid.width=1296;grid.height=864
      const ctx=grid.getContext('2d')
      for(const [i,angle] of angles.entries()){
        const m=pet.motion(0)
        if(animate){
          m.time=1;m.pace=1;m.stride=i<3?1.33:.46
          m.charge=i%3===1?1:0;m.release=i%3===2?1:0
        }
        pet.rig.solve(pet.origin,0,1,false,m)
        scene.yaw=angle
        scene.draw(world,1400,1400)
        const pad=index?(animate?190:249):180
        ctx.drawImage(canvas,pad,pad,1400-2*pad,1400-2*pad,(i%3)*432,Math.floor(i/3)*432,432,432)
      }
      document.body.replaceChildren(grid)
    }
  `},bundle:true,write:false}).outputFiles[0].text
  await page.evaluate(code)
  await page.screenshot({path:'dist/'+id+'-study.png'})
  await page.setViewportSize({width:1296,height:864})
  for(const mode of ['views','poses']){
    await page.evaluate(animate=>window.review(animate),mode==='poses')
    await page.screenshot({path:'dist/'+id+'-'+mode+'.png'})
  }
}finally{await browser.close()}
