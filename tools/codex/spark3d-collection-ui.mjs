import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {buildSync} from 'esbuild'
import {launch,open} from './spark3d-browser.mjs'

const code=buildSync({entryPoints:['extensions/codex/spark-review.ts'],bundle:true,platform:'node',external:['vscode'],write:false}).outputFiles[0].text
const require=createRequire(import.meta.url),mod={exports:{}}
new Function('require','module',code)(id=>id==='vscode'?{}:require(id),mod)
const browser=await launch()
try{
  const {page,errors}=await open(browser,'','open',true)
  await page.locator('#tab-pets').press('ArrowRight')
  assert.ok(await page.locator('#panel-world').isVisible())
  await page.keyboard.press('End')
  assert.ok(await page.locator('#panel-system').isVisible())
  for(const width of [320,375,900,496]){
    await page.setViewportSize({width,height:800})
    for(const name of ['pets','world','spirits','audio','activity','system']){
      await page.locator('#tab-'+name).click()
      assert.equal(await page.locator('[role=tabpanel]:visible').count(),1)
      assert.ok(await page.locator('#panel-'+name).isVisible())
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' at '+width)
      if(name==='pets'){
        await page.waitForSelector('#arena-skills')
        const rows=await page.locator('.pets-head button').evaluateAll(items=>items.map(item=>item.offsetTop))
        assert.equal(new Set(rows).size,1)
      }
      if(width===496){
        if(name==='audio')await page.locator('#spark-sound-mode').selectOption('zen')
        await page.screenshot({path:'dist/settings-'+name+'.png',fullPage:name!=='pets'})
      }
    }
  }
  const last=()=>page.evaluate(()=>window.sent.at(-1))
  const graphics=page.locator('#spark-graphics-option')
  assert.equal(await graphics.inputValue(),'high')
  for(const mode of ['eco','balanced','cinematic','adaptive','high']){
    await graphics.selectOption(mode)
    assert.deepEqual(await last(),{type:'spark-graphics-set',mode})
  }
  for(const action of ['export','restore']){
    await page.locator('#spark-'+action).click()
    assert.deepEqual(await last(),{type:'spark-collection',action})
  }
  for(const width of [320,760]){
    await page.setViewportSize({width,height:780})
    for(const id of ['spark-graphics-option','spark-export','spark-restore']){
      const box=await page.locator('#'+id).boundingBox()
      assert.ok(box.x>=0&&box.x+box.width<=width)
    }
  }
  await page.screenshot({path:'dist/spark-collection.png'})
  const clip=await readFile('extensions/codex/world3d/audio/bird.wav')
  const review=async bytes=>{
    await page.route('https://review.test/',route=>route.fulfill({contentType:'text/html',body:mod.exports.reviewHtml('review')}))
    await page.goto('https://review.test/')
    assert.equal(await last(),'next')
    await page.evaluate(bytes=>{
      const start=AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start=function(...args){window.played=true;return start.apply(this,args)}
      window.postMessage({slot:'Test',bytes:Uint8Array.from(atob(bytes),c=>c.charCodeAt(0)).buffer},'*')
    },bytes.toString('base64'))
  }
  await review(clip)
  await page.waitForFunction(()=>window.sent.length===2)
  assert.equal(await page.locator('#save').isDisabled(),true)
  await page.evaluate(()=>window.postMessage({done:true,count:1,summary:'Test recording',action:'Replace cry'},'*'))
  await page.getByRole('button',{name:'Play Test'}).click()
  await page.waitForFunction(()=>window.played)
  await page.locator('#save').click()
  assert.equal(await last(),'save')
  await review(clip.subarray(0,16))
  await page.getByText(/Cannot play/).waitFor()
  assert.equal(await page.locator('#save').isDisabled(),true)
  await page.locator('#cancel').click()
  assert.equal(await last(),'cancel')
  assert.deepEqual(errors,[])
  console.log('Spark settings, audio preview, corrupt recording and cancellation passed')
}finally{await browser.close()}
