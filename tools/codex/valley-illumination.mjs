import {build} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
import {startArenaFixture} from './arena-test-server.mjs'

const app=await startArenaFixture()
const executablePath=process.env.PIXEL_PET_BROWSER || ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
const browser=await chromium.launch({executablePath})
try{
  const page=await browser.newPage({viewport:{width:958,height:660}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(app.url)
  await page.waitForSelector('canvas[data-mode=shrine]')
  await page.click('#arena-options')
  await page.click('[data-mode=valley]')
  await page.waitForSelector('canvas[data-mode=valley]')
  const bundle=await build({stdin:{contents:`
    import {LanternValley} from './extensions/codex/lantern-valley'
    window.scene=new LanternValley(document.querySelector('#valley-image'))
  `,resolveDir:process.cwd()},bundle:true,write:false})
  await page.evaluate(bundle.outputFiles[0].text)
  const {png,ratios}=await page.evaluate(async()=>{
    await document.querySelector('#valley-image').decode()
    const canvas=document.createElement('canvas')
    canvas.width=1586;canvas.height=992
    const c=canvas.getContext('2d',{willReadFrequently:true})
    function measure(t){
      window.scene.draw(c,t)
      return [[612,301],[668,281],[905,379],[1210,766],[1370,426]].map(([x,y])=>{
        const data=c.getImageData(x,y,16,12).data
        return data.reduce((sum,v,i)=>sum+(i%4===3?0:v),0)
      })
    }
    const day=measure(79000),night=measure(33000)
    canvas.width=958;canvas.height=600
    window.scene.draw(c,33000)
    return {png:canvas.toDataURL().split(',')[1],ratios:night.map((n,i)=>n/day[i])}
  })
  console.log(ratios)
  await writeFile(join(tmpdir(),'valley-lit.png'),Buffer.from(png,'base64'))
  assert.ok(ratios.slice(0,4).every(r=>r>.8))
  assert.ok(ratios[4]<.7)
  await page.waitForFunction(()=>+document.querySelector('canvas').dataset.randomCount>0)
  await page.click('#arena-options')
  const slider=page.locator('#arena-pet-scale')
  const zoom=()=>page.locator('canvas').first().getAttribute('data-pet-zoom')
  assert.equal(await zoom(),'100')
  const size=()=>page.evaluate(()=>window.touchProbe()[0]?.width/Math.min(innerWidth/480,+document.querySelector('canvas').height/+document.querySelector('canvas').dataset.worldHeight))
  assert.ok(Math.abs(await size()-128*.7*.975)<.1)
  await slider.press('Home')
  assert.equal(await zoom(),'25')
  assert.ok(await page.isDisabled('#arena-zoom-out'))
  await slider.press('End')
  assert.equal(await zoom(),'250')
  assert.ok(await page.isDisabled('#arena-zoom-in'))
  await page.click('#arena-zoom-out')
  assert.equal(await zoom(),'245')
  await page.reload()
  await page.waitForSelector('canvas[data-mode=valley]')
  assert.equal(await zoom(),'245')
  await page.setViewportSize({width:300,height:510})
  await page.click('#arena-options')
  await page.click('#arena-zoom-reset')
  assert.equal(await zoom(),'100')
  assert.ok((await slider.boundingBox()).width>40)
  assert.deepEqual(errors,[])
}finally{await browser.close();await app.close()}
