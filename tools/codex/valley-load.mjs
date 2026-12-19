import {build} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'

const png=await readFile('extensions/codex/valley.png')
const {outputFiles}=await build({stdin:{contents:`
  import {LanternValley} from './extensions/codex/lantern-valley'
  const image=new Image()
  image.src='/valley.png'
  const valley=new LanternValley(image)
  const canvas=document.createElement('canvas')
  canvas.width=856;canvas.height=410
  const c=canvas.getContext('2d',{willReadFrequently:true})
  window.image=image
  window.frame=t=>{
    c.clearRect(0,0,856,410)
    valley.draw(c,t)
    return Array.from(c.getImageData(0,0,1,1).data)
  }
`,resolveDir:process.cwd()},bundle:true,write:false})
let finish
const server=createServer((req,res)=>{
  if(req.url!=='/valley.png'){res.end('<body></body>');return}
  res.writeHead(200,{'Content-Type':'image/png','Content-Length':png.length})
  res.write(png.subarray(0,65536))
  finish=()=>res.end(png.subarray(65536))
})
const executablePath=process.env.PIXEL_PET_BROWSER || ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
const browser=await chromium.launch({executablePath})
try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const page=await browser.newPage()
  await page.goto('http://127.0.0.1:'+server.address().port)
  await page.evaluate(outputFiles[0].text)
  await page.waitForFunction(()=>image.naturalWidth>0&&!image.complete,null,{timeout:5000})
  await page.evaluate(()=>frame(0))
  finish()
  await page.evaluate(()=>image.decode())
  const frames=await page.evaluate(()=>[100,33000,96100,129000,192100].map(t=>frame(t)))
  console.log(frames)
  for(const pixel of frames)assert.equal(pixel[3],255)
  assert.ok(frames[0][0]>frames[1][0]*2)
  assert.deepEqual(frames[0],frames[2])
  assert.deepEqual(frames[0],frames[4])
}finally{await browser.close();server.close()}
