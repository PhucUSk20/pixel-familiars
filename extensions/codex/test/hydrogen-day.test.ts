import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'


test('Spark displays daily Hydrogen estimates and opens quota without exceeding 66px',async()=>{
  const code=buildSync({entryPoints:['extensions/codex/arena.ts'],platform:'node',bundle:true,external:['vscode'],write:false}).outputFiles[0].text
  const mod={exports:{} as any}
  new Function('require','module',code)((name:string)=>name==='vscode'?{}:require(name),mod)
  const html=mod.exports.arenaHtml('https://spark.test/arena.js','r','g','https://spark.test','test','k')
  const executablePath=process.env.PIXEL_PET_BROWSER || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
  const browser=await chromium.launch({executablePath})
  try{
    const page=await browser.newPage()
    await page.route('https://spark.test/**',route=>route.request().url().endsWith('arena.js')?route.fulfill({path:'dist/arena.js',contentType:'application/javascript'}):route.fulfill({body:html,contentType:'text/html'}))
    await page.addInitScript("window.acquireVsCodeApi=()=>({postMessage:m=>window.sent=m})")
    await page.goto('https://spark.test/')
    await page.evaluate(()=>{
      const limits={mp:100,st:100,hp:100,mpReset:Date.now()/1000+17400,stReset:Date.now()/1000+602000}
      window.postMessage({type:'arena-usage',usage:{codex:limits,claude:limits,claudeEnabled:true}})
    })
    const count=page.locator('#hydrogen-link strong')
    assert.equal(await count.innerText(),'20/20')
    for(const [used,left] of [[20,0],[45,0],[1,19],[0,20]]){
      await page.evaluate(n=>window.postMessage({type:'hydrogen',stats:{count:n,reset:Date.now()/1000+83000}}),used)
      await page.waitForFunction(n=>document.querySelector('#hydrogen-link strong')?.textContent===n+'/20',left)
      assert.equal(await page.locator('#hydrogen-day output').innerText(),left*5+'%')
    }
    await page.evaluate(()=>window.postMessage({type:'hydrogen',stats:{count:3,reset:Date.now()/1000+83000,context:78}}))
    await page.waitForFunction(()=>document.querySelector('#hydrogen-day output')?.textContent==='85%',undefined,{timeout:4000})
    assert.equal(await count.innerText(),'17/20')
    assert.match(await page.locator('#hydrogen-day .reset').innerText(),/^23h/)
    assert.equal(await page.locator('[data-provider=google] [data-key=hp] output').innerText(),'78%')
    for(const width of [260,320,346,380,430,491,510,960]){
      await page.setViewportSize({width,height:width})
      const hud=page.locator('#arena-hud')
      if(process.env.SPARK_CAPTURE) await hud.screenshot({path:join(tmpdir(),'spark'+width+'.png')})
      assert.ok(await hud.evaluate(e=>e.clientHeight<=66 && e.scrollHeight<=e.clientHeight+1 && e.scrollWidth<=e.clientWidth+1),'overflow '+width)
      assert.ok(await page.locator('[data-provider=google] svg').isVisible())
    }
    await page.locator('#hydrogen-link').click()
    assert.equal(await page.evaluate(()=>(window as any).sent.type),'hydrogen-limits')
  }finally{await browser.close()}
})
