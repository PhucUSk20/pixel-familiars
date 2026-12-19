import {build} from 'esbuild'
import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const {outputFiles}=await build({stdin:{contents:`
import {recordedArt,MoveRotation} from './extensions/codex/arena-repertoire'
import {LanternValley} from './extensions/codex/lantern-valley'
import {islandMoves} from './extensions/codex/island-skills'
import {FORM_DATA} from './extensions/codex/arena-move-data'
window.run=async src=>{
  const image=new Image()
  image.src=src
  await image.decode()
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d',{willReadFrequently:true})
  canvas.width=canvas.height=900
  const v=new LanternValley(image)
  const tree=t=>{
    v.draw(c,t)
    return c.getImageData(402,260,70,52).data
  }
  const a=tree(0),b=tree(1400)
  const changed=a.filter((v,i)=>v!==b[i]).length
  canvas.width=650;canvas.height=380;document.body.append(canvas)
  c.fillStyle='#152636';c.fillRect(0,0,650,380)
  for(const [i,id] of [85,87,486,351].entries()){
    const x=i%2*325,y=Math.floor(i/2)*190
    const move=recordedArt(id)
    c.fillStyle='white';c.font='16px sans-serif';c.fillText(move.name,x+10,y+22)
    const from={x:x+12,y:y+60},to={x:x+260,y:y+152}
    c.save();c.beginPath();c.rect(x,y,325,190);c.clip()
    move.art.travel({ctx:c,from,to,head:to,q:.88,ms:300})
    c.restore()
  }
  const moves=[recordedArt(85),recordedArt(58)]
  const bag=new MoveRotation(()=>0)
  const picks=[bag.next('a',moves),bag.next('b',moves),bag.next('b',moves)]
  const forms=Object.keys(FORM_DATA).filter(f=>islandMoves(f).some(m=>m.name==='Thunderbolt')).length
  return {changed,picks,forms}
}`,resolveDir:process.cwd()},bundle:true,write:false})
const executablePath=process.env.PIXEL_PET_BROWSER || ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
const browser=await chromium.launch({executablePath})
try{
  const page=await browser.newPage()
  await page.addScriptTag({content:outputFiles[0].text})
  const src='data:image/png;base64,'+(await readFile('extensions/codex/valley.png')).toString('base64')
  const result=await page.evaluate(src=>window.run(src),src)
  console.log(result)
  assert.ok(result.changed>100)
  assert.deepEqual(result.picks,[0,1,0])
  if(process.env.SPARK_CAPTURE)await page.locator('canvas').screenshot({path:join(tmpdir(),'valley-fx.png')})
}finally{await browser.close()}
