// Export the same preview canvas the user sees in Spark > Pets > Skills.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {existsSync} from 'node:fs'
import {mkdir,rename} from 'node:fs/promises'
import {resolve} from 'node:path'
import {startArenaFixture} from './arena-test-server.mjs'

const bundle=await build({stdin:{contents:`
  import {previewSkill} from './skill-preview'
  import {skillGroups,playable} from './skill-choices'
  import {ORIGIN_PETS,loadOriginAtlases} from './origin-trio'
  import {flightTime} from './legend-art'
  window.catalog=skillGroups.flatMap(g=>g.forms.flatMap(({form,label})=>playable(form).map((move,index)=>({
    form,label,index,strike:move.art.strike,name:move.name,duration:move.data?.category===1?2050:flightTime(move)?3300:2900
  }))))
  window.prepare=async()=>{
    const base=Object.fromEntries(ORIGIN_PETS.map(p=>[p,document.getElementById('arena-'+p)]))
    const origins=await loadOriginAtlases(base)
    let callback
    window.requestAnimationFrame=cb=>{callback=cb;return 1}
    performance.now=()=>0
    window.frames=({form,label,index,duration})=>{
      const panel=document.createElement('div')
      document.body.append(panel)
      previewSkill(panel,{origins},form,label,index)
      const canvas=panel.querySelector('canvas')
      const frames=[]
      for(let t=0;t<duration;t+=1000/15){
        if(t)callback(t)
        frames.push(canvas.toDataURL().split(',')[1])
      }
      panel.remove()
      return frames
    }
  }
`,resolveDir:resolve('extensions/codex'),loader:'ts'},bundle:true,write:false,platform:'browser'})

async function encode(frames,file){
  const temp=file+'.tmp.webp'
  const proc=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','15','-i','pipe:0','-vf','scale=330:154:flags=lanczos','-c:v','libwebp_anim','-quality','78','-compression_level','2','-loop','0',temp],{stdio:['pipe','ignore','inherit'],windowsHide:true})
  const closed=once(proc,'close')
  proc.stdin.end(Buffer.concat(frames.map(data=>Buffer.from(data,'base64'))))
  const [code]=await closed
  if(code)throw Error('Encoding failed for '+file)
  await rename(temp,file)
}

const browser=await chromium.launch({executablePath:process.env.PIXEL_PET_BROWSER||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)})
const server=await startArenaFixture()
try{
  const page=await browser.newPage()
  page.on('pageerror',e=>console.error(e))
  await page.route('**/arena.js',route=>route.fulfill({contentType:'application/javascript',body:bundle.outputFiles[0].text}))
  await page.goto(server.url)
  await page.evaluate(()=>window.prepare())
  const catalog=await page.evaluate(()=>window.catalog)
  const queue=catalog.sort((a,b)=>a.index-b.index)
  let encoding=Promise.resolve()
  for(const move of queue){
    if(process.argv.includes('--strikes')&&!move.strike)continue
    const path='docs/skills/'+move.form
    const file=path+'/'+move.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'')+'.webp'
    if(process.argv.includes('--resume')&&existsSync(file))continue
    await mkdir(path,{recursive:true})
    const frames=await page.evaluate(move=>window.frames(move),move)
    await encoding
    encoding=encode(frames,file)
    console.log(file)
  }
  await encoding
}finally{await browser.close();await server.close()}
