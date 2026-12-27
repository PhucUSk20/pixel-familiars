// Drags the upper edge of the usage bar in Chromium, at several panel sizes.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {startArenaFixture} from './arena-test-server.mjs'
const fixture=await startArenaFixture(),browser=await chromium.launch({executablePath:process.env.PIXEL_PET_BROWSER||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined)})
try{
  for(const [width,height] of [[760,520],[494,460],[388,520],[320,560],[250,360],[1100,900],[640,190]]){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:2}),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(fixture.url);await page.waitForTimeout(300)
    const fill=()=>page.evaluate(()=>{
      const at=Date.now()/1000,claude={used:329223,window:1e6,estimated:true,model:'Opus 5.6',cached:316494,output:2943594,turns:102,tools:2245,packed:31,packedAt:367260,parts:[['shell',195256],['replies',68459],['system',50427],['summary',10060],['images',4454],['prompts',520],['files',47]]}
      const codex={used:40129,window:258400,cached:39759,output:65924,parts:[['cached',39759],['fresh',280],['reasoning',20],['answer',70]]}
      window.postMessage({type:'arena-usage',usage:{codex:{mp:100,st:24,hp:84,stReset:at+176400},claude:{mp:36,st:57,hp:75,mpReset:at+1140,stReset:at+7140},claudeEnabled:true,detail:{claude,codex}}},'*')
      for(let i=0;i<30;i++)window.postMessage({type:'system',time:i+1,cpu:20+Math.round(18*Math.abs(Math.sin(i))),used:15.6*2**30,total:16*2**30,own:{cpu:9+3*Math.sin(i),bytes:433e6},graphics:{cpu:12.4,bytes:19e7}},'*')
    });await fill();await page.waitForTimeout(200)
    const meter=page.locator('#spark-meter')
    assert.doesNotMatch(await meter.innerText(),/Spark|✦/)
    assert.match(await meter.innerText(),/FPS/)
    assert.match(await meter.locator('#cpu-own').innerText(),/7.0%/)
    assert.match(await meter.locator('#cpu-value').innerText(),/32%/)
    assert.match(await meter.locator('span').first().getAttribute('title'),/Spark.*7.0%.*Computer.*32%/)
    const look=()=>page.evaluate(()=>{const h=q=>document.querySelector(q).offsetHeight,cut=e=>e.offsetParent&&(e.scrollWidth>e.clientWidth+1)
      return {bar:h('#spark-meter')+h('#arena-hud')+h('#spark-detail'),drawer:h('#spark-detail'),said:document.querySelector('#spark-detail').innerText,over:[...document.querySelectorAll('#spark-detail *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>innerWidth+1}).length,island:h('main'),low:document.querySelector('#arena-hud').getBoundingClientRect().bottom,wide:document.documentElement.scrollWidth,cut:[...document.querySelectorAll('#arena-hud .quota,#spark-meter span')].filter(cut).length,type:document.querySelector('#spark-detail').style.getPropertyValue('--type')}})
    const drag=async by=>{const b=await page.evaluate(()=>{const r=document.querySelector('#spark-grip').getBoundingClientRect();return [r.left+r.width/2,r.top]});await page.mouse.move(...b);await page.mouse.down();await page.mouse.move(b[0],b[1]-by/2,{steps:4});await page.mouse.move(b[0],b[1]-by,{steps:4});await page.mouse.up()}
    const small=await look();await drag(60);const mid=await look()
    if(height>300){assert.ok(Math.abs(mid.bar-small.bar-60)<3,'the edge follows the hand: '+(mid.bar-small.bar));assert.equal(small.drawer,0);assert.ok(mid.drawer>50);assert.match(mid.said,/Claude · Opus 5.6/)}
    await page.screenshot({path:`dist/usage-bar-${width}.png`})
    await drag(2000);const large=await look()
    assert.ok(large.island>=Math.min(118,small.island-1),'the island stays: '+large.island);assert.ok(large.low<=height+1);assert.ok(large.wide<=width);assert.ok(large.cut<=small.cut,'nothing is cut off: '+large.cut+' '+small.cut)
    await page.screenshot({path:`dist/usage-bar-${width}-most.png`})
    if(large.drawer>100){assert.match(large.said,/329k of 1M tokens/);assert.match(large.said,/Commands\s*195k\s*20%/);assert.match(large.said,/Compacted 31×, last at 367k/);assert.match(large.said,/Spark\s*[\d.]+%/);assert.match(large.said,/VS Code graphics/)}
    assert.equal(large.over,0,'nothing sticks out of the drawer')
    // The size is kept, and a double click brings the usual one back.
    await page.reload();await page.waitForTimeout(300);await fill();await page.waitForTimeout(200);const kept=await look();assert.ok(Math.abs(kept.bar-large.bar)<3,'kept '+[kept.bar,kept.drawer,large.bar,large.drawer])
    await page.locator('#spark-grip').dispatchEvent('dblclick');assert.equal((await look()).bar,small.bar)
    await page.locator('#spark-grip').focus();await page.keyboard.press('ArrowUp');if(height>300)assert.ok((await look()).bar>small.bar);await page.keyboard.press('Home');assert.equal((await look()).bar,small.bar)
    assert.deepEqual(errors,[]);for(const s of [small,mid,large])delete s.said;console.log(width+'x'+height,JSON.stringify({small,mid,large}));await page.close()
  }
}finally{await browser.close();await fixture.close()}
