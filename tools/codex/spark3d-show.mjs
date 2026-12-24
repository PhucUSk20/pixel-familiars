// Film strips of moves and transformations with the local pets, to review their choreography.
// node tools/codex/spark3d-show.mjs <models dir> <output.jpg> moves <page> <pet id> [move names, comma separated | first | all]
// node tools/codex/spark3d-show.mjs <models dir> <output.jpg> forms <page> <pet id | all> [index of the option]
// It only reads the GLB files. Pages are the entries of LINEUPS in world3d/evolution.ts.
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const [dir,output,mode='moves',pageNumber='0',who='all',what='all',size='300x230']=process.argv.slice(2)
if(!output)throw Error('Give the models folder and an output file')
const [W,H]=size.split('x').map(Number)
const code=buildSync({stdin:{resolveDir:process.cwd(),contents:`
  import {Scene,lighting} from './extensions/codex/world3d/scene'
  import {World} from './extensions/codex/world3d/world'
  import {seeded} from './extensions/codex/world3d/geometry'
  import {builtIn} from './extensions/codex/world3d/creatures'
  import {LINEUPS} from './extensions/codex/world3d/evolution'
  import {slots} from './extensions/codex/spark-glb'
  import {load} from './extensions/codex/world3d/imported'
  window.show=async(mode,page,who,what,W,H)=>{
    const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H
    const gl=canvas.getContext('webgl2'),line=LINEUPS[page],rows=[],report=[]
    const make=()=>new World(seeded(5+page),false,line.members,line.gen)
    let world=make()
    const scene=new Scene(gl,world)
    for(const m of line.members)for(const f of m.forms){
      const r=await fetch('/'+slots.indexOf(f)+'.glb');if(!r.ok)continue
      const bytes=new Uint8Array(await r.arrayBuffer()),copies=line.members.filter(n=>n.forms[0]===f).length||1
      for(let i=0;i<copies;i++)scene.replace(f+(i?'#'+i:''),await load(gl,f,bytes,lighting))
    }
    // The camera of the page stands still. Here it frames the pets that matter.
    let stars=()=>[]
    const draw=scene.draw.bind(scene);scene.draw=(w,a,b)=>{
      const c=stars().filter(Boolean).map(p=>p.frame);if(c.length){const x=c.map(f=>f.center[0]),z=c.map(f=>f.center[2]),mid=v=>(Math.min(...v)+Math.max(...v))/2;scene.spot=[mid(x),mid(z)]
        scene.zoom=1;draw(w,a,b);scene.zoom=scene.goal/Math.max(10,Math.max(...x)-Math.min(...x)+4,Math.max(...z)-Math.min(...z)+4,...c.map(f=>Math.max(f.across,f.tall)));scene.world=undefined}
      draw(w,a,b)
    }
    const snap=()=>{scene.draw(world,W,H);return canvas.toDataURL('image/jpeg',.9)}
    const calm=()=>{for(const a of world.social.actors.values()){a.state='roam';a.next=1e9;a.until=0}}
    if(mode==='moves')for(const member of who==='all'?line.members:line.members.filter(m=>m.id===who)){
      world=make();scene.focus=-1;scene.zoom=1
      const pet=world.find(member.id),names=what==='all'?pet.species.moves:what==='first'?pet.species.moves.slice(0,1):what.split(',').filter(n=>pet.species.moves.includes(n))
      for(const name of names){
        const foe=world.creatures.filter(c=>c!==pet).sort((a,b)=>Math.hypot(a.position[0]-pet.position[0],a.position[2]-pet.position[2])-Math.hypot(b.position[0]-pet.position[0],b.position[2]-pet.position[2]))[0]
        for(let i=0;i<70;i++){calm();world.advance(33)}
        world.morph=undefined
        stars=()=>[world.find(pet.id),foe]
        const a=world.social.actors.get(pet.id);world.plans.set(pet.id,pet.species.moves.indexOf(name))
        a.state='charge';a.target=foe.id;a.until=world.social.clock+600;a.facing=0
        const shots=[];let t=0
        const until=async f=>{for(let i=0;i<200&&!f();i++){world.advance(25);for(const b of world.social.actors.values())if(b!==a)b.next=1e9;scene.draw(world,W,H)}}
        const spell=()=>world.social.spells[0]
        await until(()=>spell()||a.state!=='charge')
        for(const p of [.2,.42,.62,.8,.95]){const start=world.time;await until(()=>spell()?spell().age/spell().duration>=p:world.time-start>.4);shots.push(snap())}
        await until(()=>!spell());for(const wait of [.15,.45]){const start=world.time;await until(()=>world.time-start>=wait);shots.push(snap())}
        rows.push([pet.name+' · '+name,shots]);report.push(name+' err '+gl.getError())
        for(let i=0;i<60;i++){calm();world.advance(33)}
      }
    }else for(const member of line.members.filter(m=>who==='all'||m.id===who)){
      world=make();scene.focus=-1;scene.zoom=1
      stars=()=>[world.find(member.id)]
      const pet=world.find(member.id);let options=[]
      for(let k=0;k<400&&!options[Number(what)||0];k++){calm();world.advance(33);options=world.options(world.find(member.id))}
      if(!options.length){report.push(member.id+': no option');continue}
      for(let i=0;i<40;i++){calm();world.advance(33);scene.draw(world,W,H)}
      options=world.options(world.find(member.id));const go=options[Number(what)||0]??options[0]
      if(!go){report.push(member.id+': moved away');continue}
      go();const shots=[],morph=world.morph,label=morph?morph.change.from+' → '+morph.to:pet.name+' · '+pet.aura?.of.call
      const now=()=>world.morph?world.morph.t/(world.morph.change.ms/1000):morph?1:(world.find(member.id).aura?.t??15)/4
      for(const p of [.12,.3,.45,.56,.66,.76,.98]){for(let i=0;i<400&&now()<p;i++){calm();world.advance(25);if(i%2===0||now()>=p)scene.draw(world,W,H)}shots.push(snap())}
      rows.push([label,shots]);report.push(label+' err '+gl.getError())
    }
    return {rows,report}
  }`},bundle:true,write:false,define:{DRACO_SOURCE:JSON.stringify(await readFile(require.resolve('three/examples/jsm/libs/draco/gltf/draco_decoder.js'),'utf8'))}}).outputFiles[0].text
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=metal']})
try{
  const page=await browser.newPage({viewport:{width:1600,height:1200}})
  page.on('pageerror',e=>console.error('ERR',e.message));page.on('console',m=>m.type()==='error'&&!/404/.test(m.text())&&console.error(m.text()))
  await page.route('https://spark.test/**',async route=>{
    const name=new URL(route.request().url()).pathname.slice(1)
    if(!name)return route.fulfill({body:'<!doctype html><body style="margin:0">',contentType:'text/html'})
    try{await route.fulfill({body:await readFile(dir+'/'+name)})}catch{await route.fulfill({status:404})}
  })
  await page.goto('https://spark.test/');await page.evaluate(code)
  const {rows,report}=await page.evaluate(a=>window.show(...a),[mode,Number(pageNumber),who,what,W,H])
  console.log(report.join('\n'))
  await page.setContent('<body style="margin:0;background:#111;color:#fff;font:13px system-ui"><div id=g style="width:max-content">'+rows.map(([t,s])=>'<div>'+t+'</div><div style="display:flex;gap:3px">'+s.map(u=>'<img width='+W+' src="'+u+'">').join('')+'</div>').join('')+'</div>')
  await page.waitForFunction(()=>[...document.images].every(i=>i.complete))
  const area=await page.evaluate(()=>{const {width,height}=document.querySelector('#g').getBoundingClientRect();return {width:Math.ceil(width),height:Math.ceil(height)}})
  await page.setViewportSize(area)
  await page.screenshot({path:output,type:'jpeg',quality:85})
}finally{await browser.close()}
