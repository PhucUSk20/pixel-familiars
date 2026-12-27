// Contact sheet of moves and of the arrivals after a prayer, moment by moment, with the real models.
// Reads the local GLB files and never writes them.
// Usage: node tools/codex/spark3d-stage.mjs <models dir> <output.png> move "<slot>:<move>:<target slot>;…" [moments 0..2] [yaw] [size]
//        node tools/codex/spark3d-stage.mjs <models dir> <output.png> advent "<slot>;…" [seconds] [yaw] [size]
//        node tools/codex/spark3d-stage.mjs <models dir> <output.png> summon "<slot>:<map>;…" [0,0,seconds…] [yaw] [size]   A finished task: the circles open above the altar and a legend is born in them.
//        node tools/codex/spark3d-stage.mjs <models dir> <output.png> relics <map>   Where the relics lie, and each from close by.
//        node tools/codex/spark3d-stage.mjs <models dir> <output.png> altar "<map>;…"   The mountain, the stair and a prayer. 10 is Lantern Valley, 0 the arena.
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const [dir,output,mode='advent',list='',moments=mode==='altar'?'0,1,2,3,4,5':mode==='summon'?'0,0,2.2,3.45,3.75,4.4,5.6,6.9':mode==='move'?'.2,.42,.6,.85,1.08,1.35':'1,2.2,3.2,3.7,4.4,5.4',yaw='.6',size='1']=process.argv.slice(2)
if(!dir||!output)throw Error('Give the folder that holds the numbered GLB files, and the picture to write')
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const code=buildSync({stdin:{resolveDir:process.cwd(),contents:`
  import {Scene,lighting} from './extensions/codex/world3d/scene'
  import {World} from './extensions/codex/world3d/world'
  import {ORIGIN,COSMIC,SPECIES,visitors} from './extensions/codex/world3d/creatures'
  import {slots} from './extensions/codex/spark-glb'
  import {load} from './extensions/codex/world3d/imported'
  import {MOVES} from './extensions/codex/world3d/moves'
  const all=[...SPECIES,...COSMIC,ORIGIN,...visitors],kind=name=>{const s=all.find(s=>s.name===name);if(!s)throw Error('Unknown pet '+name);return s}
  window.sheet=async(mode,rows,moments,yaw,size)=>{
    const W=430,H=360,out=document.querySelector('canvas'),canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2'),report=[];let scene
    out.width=W*moments.length;out.height=rows.length*H;canvas.width=W*2;canvas.height=H*2
    const ctx=out.getContext('2d'),models={}
    for(const [row,line] of rows.entries()){
      if(mode==='altar'){
        const world=new World(()=>.5,false,undefined,Number(line)),{hero,place}=world,{temple:at}=place;scene??=new Scene(gl,world);world.creatures.length=1
        const {peak}=at,deep=at.y+.6,base=at.top-peak.high,shoot=(i,film)=>{for(let k=0;k<2;k++){scene.film=film;scene.draw(world,W*2,H*2)}ctx.drawImage(canvas,i*W,row*H,W,H)}
        for(let k=0;k<70;k++)world.advance(33)
        world.time=20
        const door=Math.PI/2-at.door,mid=[at.x,(base+deep)/2,at.z],half=(deep-base)*.62
        shoot(0,{at:mid,half,yaw:door,pitch:.3});shoot(1,{at:mid,half,yaw:door+2.6,pitch:.42});shoot(2,{at:mid,half:half*3,yaw:.6,pitch:.5})
        const a=at.door+Math.PI*2*(peak.turns%1)+.35;hero.x=at.x+Math.cos(a)*peak.flat*.74;hero.z=at.z+Math.sin(a)*peak.flat*.74;hero.y=at.top+.02;for(let k=0;k<9;k++)hero.update(world,1/30)
        hero.yaw=Math.atan2(at.x-hero.x,at.z-hero.z);const top=[at.x,at.top+1.3*at.size,at.z],close=2.1*at.size+.5
        shoot(3,{at:top,half:close,yaw:hero.yaw+2.5,pitch:.16});report.push('begins '+world.prayer.begin(world))
        for(let k=0;k<58;k++){world.advance(33);hero.update(world,1/30);if(!(k%5)){scene.film={at:top,half:close,yaw:hero.yaw+2.5,pitch:.16};scene.draw(world,W*2,H*2)}}
        shoot(4,{at:top,half:close,yaw:hero.yaw+2.5,pitch:.16});shoot(5,{at:[hero.x,hero.y+.5,hero.z],half:1,yaw:hero.yaw+1.5,pitch:.5})
        report.push(place.region.id+' gl='+gl.getError());continue
      }
      if(mode==='relics'){
        // The whole map, then every relic from close by. Every second one is awake.
        const world=new World(()=>.5,false,undefined,Number(line)),spots=world.relics.spots,COLS=8,w=300,h=280;scene??=new Scene(gl,world);world.creatures.length=1;canvas.width=1200;canvas.height=1120
        out.width=COLS*w;out.height=(Math.ceil(spots.length/COLS)+4)*h;for(let k=0;k<70;k++)world.advance(33);world.time=20
        const draw=(film,x,y,u,v)=>{for(let k=0;k<2;k++){scene.film=film;scene.draw(world,1200,1120)}ctx.drawImage(canvas,x,y,u,v)}
        draw({at:[0,1,0],half:world.place.radius*.95,yaw:.72,pitch:.54},0,0,w*4.28,h*4)
        spots.forEach((s,i)=>{const film={at:[s.x,s.y+.65,s.z],half:i%2?2.2:1.25,yaw,pitch:.5};if(i%2){scene.film=film;scene.draw(world,1200,1120);world.relics.wake(world,s);for(let k=0;k<50;k++)world.advance(33)}draw(film,i%COLS*w,(4+(i/COLS|0))*h,w,h);ctx.font='bold 13px system-ui';ctx.fillStyle='#fff';ctx.fillText(s.relic.name,i%COLS*w+5,(4+(i/COLS|0))*h+15)})
        report.push(world.place.region.id+' '+spots.length+' relics gl='+gl.getError());continue
      }
      if(mode==='summon'){
        // <pet>:<map>: the sleeping altar, the circles while they wait, and then the arrival at the given moments.
        const [name,map]=line.split(':'),world=new World(Math.random,false,[kind(name)],Number(map??10)),[pet]=world.creatures,at=world.place.temple;scene=new Scene(gl,world)
        const r=await fetch('/'+slots.indexOf(name)+'.glb');if(r.ok)scene.replace(name,await load(gl,name,new Uint8Array(await r.arrayBuffer()),lighting))
        const half=(at.peak.high*1.05+3.5*at.size)*size,film={at:[at.x,at.top+2.6*at.size,at.z],half,yaw,pitch:.4},shoot=i=>{for(let k=0;k<2;k++){scene.film=film;scene.draw(world,W*2,H*2)}ctx.drawImage(canvas,i*W,row*H,W,H);ctx.font='bold 14px system-ui';ctx.fillStyle='#fff';ctx.fillText(name+' '+moments[i],4,16)}
        for(let k=0;k<90;k++)world.advance(33);shoot(0)
        world.magic.tell(world,'done');for(let k=0;k<44;k++)world.advance(33);shoot(1)
        for(let i=2,k=0;i<moments.length&&k<900;k++){world.advance(33);if(k%6===0){scene.film=film;scene.draw(world,W*2,H*2)}const p=pet.passage;while(i<moments.length&&(p&&!p.out&&p.t>=moments[i]||!p&&k>300))shoot(i++)}
        report.push(name+' strokes='+world.bell.strokes+' most='+JSON.stringify(world.magic.vfx.count)+' gl='+gl.getError());continue
      }
      const [name,move,foeName]=line.split(':'),party=mode==='move'?[kind(name),kind(foeName||'Groudon')]:[kind(name)]
      const world=new World(()=>.5,false,party,0),[user,foe]=world.creatures;scene??=new Scene(gl,world)
      for(const s of party){models[s.name]=await load(gl,s.name,new Uint8Array(await (await fetch('/'+slots.indexOf(s.name)+'.glb')).arrayBuffer()),lighting)}
      for(const s of party)scene.replace(s.name,models[s.name])
      const shoot=(i,at,half)=>{scene.film={at,half,yaw,pitch:.22};scene.draw(world,W*2,H*2);ctx.drawImage(canvas,i*W,row*H,W,H);ctx.font='bold 14px system-ui';ctx.lineWidth=3;ctx.strokeStyle='#000';ctx.fillStyle='#fff';const text=(i?'':name+(move?' · '+move:'')+' ')+moments[i];ctx.strokeText(text,i*W+6,row*H+18);ctx.fillText(text,i*W+6,row*H+18)}
      let i=0
      if(mode==='move'){
        const far=user.radius+foe.radius+4.5
        user.put(-far/2,3);foe.put(far/2,3);user.yaw=Math.PI/2;foe.yaw=-Math.PI/2
        for(const c of world.creatures)world.social.touch
        const still=()=>{for(const a of world.social.actors.values()){a.state='roam';a.next=world.social.clock+1e6}user.put(-far/2,3);foe.put(far/2,3)}
        for(let k=0;k<30;k++){world.advance(33);still()}
        const index=user.species.moves.indexOf(move),ms=MOVES[move].ms,sim=p=>({x:p[0]*10,y:p[2]*10,z:p[1]*10})
        const from=sim(user.muzzle),to=sim(foe.center);if(index<0)throw Error(name+' has no '+move)
        const actor=world.social.actors.get(user.id)
        for(let k=0;k<24;k++){Object.assign(actor,{state:'charge',target:foe.id,until:1e12});user.focus=foe.center;world.advance(33)}
        actor.state='roam';actor.next=world.social.clock+1e6;actor.casts=(actor.casts??0)+1
        world.social.spells=[{...from,id:7,owner:user.id,aim:foe.id,staged:true,moveIndex:index,caster:user.species.name,kind:'light',pattern:'wave',from,to,age:0,duration:ms,radius:9,power:1,strength:1}]
        const mid=[0,1,2].map(q=>(user.center[q]+foe.center[q])/2),half=(far*.5+Math.max(user.length,user.height)*.55)*size
        for(let t=0;i<moments.length&&t<ms*2.2;t+=33){
          world.advance(33);const p=t<ms?t/ms:1+(t-ms)/1150
          if(p>=moments[i])shoot(i++,mid,half);else if(!(Math.round(t/33)%6)){scene.film={at:mid,half,yaw,pitch:.22};scene.draw(world,W*2,H*2)}
        }
      }else{
        const [x,z]=[user.position[0],user.position[2]];user.yaw=yaw+.5;world.time=1;world.appear(user,x,z,true)
        const k=Math.max(user.height,user.length*.55,user.width*.5)
        for(let t=0;i<moments.length;t+=1/30){world.advance(33.4);const at=[user.position[0],user.position[1]+(user.centered?0:user.height*.5)+k*.25,user.position[2]],half=(k*1.35+1.4)*size;if(t>=moments[i])shoot(i++,at,half);else if(!(Math.round(t*30)%6)){scene.film={at,half,yaw,pitch:.22};scene.draw(world,W*2,H*2)}}
      }
      report.push(line+' gl='+gl.getError()+' b='+user.length.toFixed(1)+' cards='+world.effects.stage.vfx.count.card+' pipes='+world.effects.stage.vfx.count.pipe)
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
  for(const line of await page.evaluate(([a,b,c,d,e])=>window.sheet(a,b,c,d,e),[mode,list.split(';'),moments.split(',').map(Number),Number(yaw),Number(size)]))console.log(line)
  await page.locator('canvas').screenshot({path:output})
}finally{await browser.close()}
