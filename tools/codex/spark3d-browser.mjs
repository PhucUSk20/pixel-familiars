import {existsSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'

const require=createRequire(import.meta.url),origin='https://spark.test'
const host=buildSync({entryPoints:['extensions/codex/arena.ts'],platform:'node',bundle:true,external:['vscode'],write:false}).outputFiles[0].text
const mod={exports:{}}
new Function('require','module',host)(name=>name==='vscode'?{}:require(name),mod)
const names={'legendary':'legendary','groudon':'groudon-primal','kyogre':'kyogre-primal'}
const deoxys=['normal','attack','defense','speed'].map(form=>`${origin}/deoxys-${form}.png`)
const flat=mod.exports.arenaHtml(origin+'/arena.js',origin+'/legendary.png',origin+'/groudon.png',origin,'smoke',origin+'/kyogre.png',deoxys)
const html=mod.exports.with3D(flat,origin+'/spark3d.js').replace('<body ','<body data-spark3d="true" ')
const executablePath=process.env.PIXEL_PET_BROWSER??(process.env.CI||process.env.SPARK_SOFTWARE==='1'?undefined:['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync))
// Hosted runners may have no GPU. Use a real software WebGL2 context there.
// Only the harness opts in. Installed Spark still falls back to 2D.
export const software=process.env.SPARK_SOFTWARE==='1'
const gpu=software?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:process.platform==='darwin'?['--use-angle=metal']:[]

export async function open(browser,prepare='',tools='open',settings=false){
  const page=await browser.newPage({viewport:{width:388,height:520},deviceScaleFactor:software?1:2}),errors=[],sprites=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
  if(software){
    page.setDefaultTimeout(90000)
    await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(type,options){
        return get.call(this,type,type==='webgl2'?{...options,failIfMajorPerformanceCaveat:false}:options)
      }
    })
  }
  const markup=settings?flat.replace('<body ','<body data-settings="true" '):
    software?html.replace('<body ','<body data-spark-graphics="eco" '):html
  await page.route(origin+'/**',async route=>{
    const name=new URL(route.request().url()).pathname.slice(1)
    if(!name)return route.fulfill({body:markup,contentType:'text/html'})
    if(name.endsWith('.js'))return route.fulfill({path:'dist/'+name,contentType:'application/javascript'})
    if(!name.endsWith('.png'))return route.fulfill({status:404})
    sprites.push(name)
    const base=name.slice(0,-4)
    route.fulfill({contentType:'image/png',body:await readFile('extensions/codex/'+(base.startsWith('valley')?base:(names[base]??base)+'-128px-atlas')+'.png')})
  })
  // The host answers with the list of models. Without any, the drawn bodies stand in.
  await page.addInitScript('window.sent=[];window.acquireVsCodeApi=()=>({postMessage:m=>{window.sent.push(m);if(m.type==="spark-models-ready"){const answer=()=>window.hold?setTimeout(answer,50):window.postMessage({type:"spark-roster",available:[]},"*");setTimeout(answer,300)}}});'+prepare)
  if(tools)await page.addInitScript(tools=>{if(!localStorage.getItem('spark-3d-tools'))localStorage.setItem('spark-3d-tools',tools)},tools)
  await page.goto(origin+'/')
  return {page,errors,sprites}
}
export const launch=()=>chromium.launch({executablePath,args:software?gpu:[...gpu,'--enable-gpu','--ignore-gpu-blocklist']})
