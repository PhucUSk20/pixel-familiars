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
    // Every size of the letters fits below the island, and the usual one comes back.
    const sizes=[]
    for(const size of [80,120,160,100]){await page.evaluate(size=>window.postMessage({type:'spark-dock',dock:'bottom',usage:size,context:size},'*'),size);await page.waitForTimeout(80);const l=await look();assert.ok(l.cut<=small.cut,width+' at '+size+'%: '+l.cut);assert.ok(l.wide<=width&&l.low<=height+1&&l.over===0);assert.ok(l.island>=Math.min(small.island,height*.36),width+' at '+size+'% island '+l.island);sizes.push(l.island)}
    assert.equal(sizes[3],small.island);assert.ok(sizes[0]>=sizes[3]&&sizes[2]<=sizes[3]);if(width>=1100)assert.ok(sizes[2]<sizes[3]-30,'160% is larger')
    assert.deepEqual(errors,[]);for(const s of [small,mid,large])delete s.said;console.log(width+'x'+height,JSON.stringify({small,mid,large}));await page.close()
  }
  // On the right of the island: the edge follows the hand, the width is kept, and a narrow panel shows it below.
  for(const [width,height] of [[812,307],[1100,700],[582,466],[448,400],[1600,240]]){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:2}),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const start=async()=>{await page.waitForTimeout(300);await page.evaluate(()=>{
      const at=Date.now()/1000,context=(used,window,model)=>({used,window,model,cached:used-99,output:65924,turns:102,tools:2245,packed:31,packedAt:used,parts:[['cached',used-99],['fresh',99]]})
      window.postMessage({type:'arena-usage',usage:{codex:{mp:100,st:100,hp:84,mpReset:at+17940,stReset:at+590000},claude:{mp:100,st:100,hp:100,mpReset:at+17940,stReset:at+590000},claudeEnabled:true,detail:{claude:context(329223,1e6,'Opus 5.6'),codex:context(40129,258400)}}},'*')
      for(let i=0;i<30;i++)window.postMessage({type:'system',time:i+1,cpu:100,used:15.6*2**30,total:16*2**30,own:{cpu:12.4,bytes:3.3e9},graphics:{cpu:12.4,bytes:19e7}},'*')
    });await page.waitForTimeout(200)}
    const look=()=>page.evaluate(()=>{const q=s=>document.querySelector(s),box=q('#spark-dash')?.getBoundingClientRect(),own=q('#spark-context')?.getBoundingClientRect(),main=q('main').getBoundingClientRect(),shown=e=>e.checkVisibility()
      const parts=box?[...document.querySelectorAll(':is(#spark-dash,#spark-context) :is(.quota,.quota>*,#spark-meter span,#spark-meter small,.spark-head *,.quota-provider-name,.card *)')].filter(shown):[]
      // The letters themselves, not their boxes: two of one line may never touch.
      const words=[...document.querySelectorAll('#spark-dash #arena-hud :is(output,.reset),#spark-dash #spark-meter :is(strong,small)')].filter(e=>shown(e)&&e.textContent.trim()).map(e=>{const r=document.createRange();r.selectNodeContents(e);return r.getBoundingClientRect()})
      return {dock:document.body.dataset.dock,dash:box?.width,own:own?.width??0,ownEdge:own?[own.left,own.top+own.height*.5]:null,island:main.width,high:main.height,edge:box?[box.left,box.top+box.height*.5]:null,detail:!!q('#spark-detail')?.checkVisibility()||[...document.querySelectorAll('.spark-pane')].every(e=>e.checkVisibility()&&/tokens/.test(e.innerText))&&!!q('.spark-pane'),grip:q('#spark-grip').checkVisibility(),wide:document.documentElement.scrollWidth,
        out:parts.filter(e=>{const r=e.getBoundingClientRect(),b=(e.closest('.spark-pane')??e.closest('#spark-dash')).getBoundingClientRect();return r.width&&(r.right>b.right+1||r.left<b.left-1)}).map(e=>e.className||e.id||e.tagName),
        touch:words.filter((a,i)=>words.slice(i+1).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>-1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)).length,
        order:[...document.body.children].filter(e=>/MAIN|^spark-(grip|detail|meter|dash|context)$|^arena-hud$/.test(e.id||e.tagName)).map(e=>e.id||e.tagName).join(' ')}})
    const sound=(l,at)=>{assert.equal(l.dock,'right',at);assert.deepEqual(l.out,[],at+' sticks out');assert.equal(l.touch,0,at+' letters touch');assert.ok(l.island>=(l.own?239.5:299.5),at+' island '+l.island);assert.ok(Math.abs(l.island+l.dash+l.own-width)<1&&l.wide<=width,at);assert.ok(Math.abs(l.high-height)<1,at+' the island has the whole height');assert.equal(l.grip,false);assert.ok(l.detail,at+' the context is there')}
    await page.goto(fixture.url);await start();const below=await look();assert.equal(below.dock,undefined)
    await page.locator('#spark-dock-toggle').click();await page.waitForTimeout(80);const usual=await look();sound(usual,width+' usual')
    await page.screenshot({path:`dist/usage-side-${width}.png`})
    const drag=async by=>{const [x,y]=(await look()).edge;await page.mouse.move(x,y);await page.mouse.down();for(let i=1;i<=6;i++)await page.mouse.move(x-by*i/6,y);await page.mouse.up();await page.waitForTimeout(80);return look()}
    if(width>800){const more=await drag(40);assert.ok(Math.abs(more.dash-usual.dash-40)<2,'the edge follows the hand: '+(more.dash-usual.dash));sound(more,width+' +40')}
    // The context can be reached: scrolled to, it stands inside the column.
    assert.ok(await page.evaluate(()=>{const l=document.querySelector('#spark-dash-list'),p=l.querySelector('.parts li');p.scrollIntoView();const a=p.getBoundingClientRect(),b=l.getBoundingClientRect(),ok=a.top>=b.top-1&&a.bottom<=b.bottom+1&&a.height>8;l.scrollTop=0;return ok}))
    // Each part has a size of its own, at the usual, the smallest and the largest width.
    const letters=()=>page.evaluate(()=>['#arena-hud output','#spark-detail .parts li'].map(s=>{const r=document.createRange();r.selectNodeContents(document.querySelector(s));return r.getClientRects()[0].height}))
    await page.locator('#spark-edge').focus();const plain=await letters()
    for(const [usage,context] of [[80,80],[160,100],[100,160],[160,160],[100,100]]){
      await page.evaluate(([usage,context])=>window.postMessage({type:'spark-dock',dock:'right',usage,context},'*'),[usage,context]);await page.waitForTimeout(80)
      const now=await letters(),room=Math.min(Math.floor(width*.62),width-300)/148
      for(const [i,size] of [usage,context].entries())assert.ok(Math.abs(now[i]/plain[i]-Math.min(size/100,room))<.12,width+' '+[usage,context]+' '+now+' '+plain)
      for(const key of ['Home','End']){await page.keyboard.press(key);await page.waitForTimeout(40);sound(await look(),width+' at '+usage+'% '+context+'% '+key)}
      if(usage===160&&context===160)await page.screenshot({path:`dist/usage-side-${width}-160.png`})
      await page.locator('#spark-edge').dispatchEvent('dblclick')
    }
    const least=await drag(-3000);sound(least,width+' least');assert.ok(least.dash<=148.5)
    // Every width between the smallest and the largest.
    await page.locator('#spark-edge').focus();let last=least;for(let i=0;i<48;i++){await page.keyboard.press('ArrowLeft');const l=await look();sound(l,width+' at '+l.dash);if(l.dash===last.dash)break;last=l}
    const most=await drag(3000);sound(most,width+' most');await page.screenshot({path:`dist/usage-side-${width}-most.png`})
    await page.reload();await start();await page.evaluate(()=>window.postMessage({type:'spark-dock',dock:'right'},'*'));await page.waitForTimeout(100);assert.equal((await look()).dash,most.dash,'the width is kept')
    // The context in a panel of its own, to the right of the usage. The edge between them moves one against the other.
    const part=page.locator('#spark-context-toggle');let two=''
    if(width<536)assert.equal(await part.isVisible(),false)
    else{
      await page.locator('#spark-edge').focus();await page.keyboard.press('Home');await part.click();await page.waitForTimeout(80);const open=await look();sound(open,width+' two')
      assert.ok(open.own>=147.5);assert.ok(open.ownEdge[0]>open.edge[0]);
      const panes=()=>page.evaluate(()=>[...document.querySelectorAll('.spark-pane')].map(e=>{const r=e.getBoundingClientRect();return {who:e.dataset.provider,text:e.innerText,x:r.x,y:r.y,w:r.width,h:r.height}}))
      const [claude,codex]=await panes();assert.deepEqual([claude.who,codex.who],['claude','codex']);assert.match(claude.text,/Claude context[^]*329k of 1M/i);assert.doesNotMatch(claude.text,/Codex/);assert.match(codex.text,/Codex context[^]*40k of 258k/i);assert.doesNotMatch(codex.text,/Claude/)
      assert.match(await page.locator('#spark-dash .spark-cards').innerText(),/This computer/)
      // Side by side or one above the other, and the edge between them can be pulled.
      const row=claude.y===codex.y,at=await page.locator('#spark-share').boundingBox(),x=at.x+at.width/2,y=at.y+at.height/2,by=row?0:-40
      if(row)assert.ok(claude.w>=147&&codex.w>=147&&Math.abs(claude.x+claude.w-codex.x)<1);else assert.ok(claude.w>=147&&Math.abs(claude.y+claude.h-codex.y)<1)
      if(!row){await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y+by,{steps:4});await page.mouse.up();await page.waitForTimeout(100);const [a]=await panes();assert.ok(Math.abs(a.h-claude.h-by)<6,'the edge between Claude and Codex '+(a.h-claude.h));await page.locator('#spark-share').dispatchEvent('dblclick');assert.ok(Math.abs((await panes())[0].h-claude.h)<1)}
      // One of them hidden: the other takes the whole column.
      await page.evaluate(()=>window.postMessage({type:'preferences',hiddenRows:['codex']},'*'));await page.waitForTimeout(100);const alone=(await panes()).filter(p=>p.h);assert.equal(alone.length,1);assert.ok(Math.abs(alone[0].h-height)<1);await page.evaluate(()=>window.postMessage({type:'preferences',hiddenRows:[]},'*'));await page.waitForTimeout(100);assert.equal((await panes()).filter(p=>p.h).length,2)

      await page.screenshot({path:`dist/usage-two-${width}.png`})
      const pull=async(which,by)=>{const [x,y]=(await look())[which];await page.mouse.move(x,y);await page.mouse.down();for(let i=1;i<=6;i++)await page.mouse.move(x-by*i/6,y);await page.mouse.up();await page.waitForTimeout(80);const l=await look();sound(l,width+' '+which+' '+by);return l}
      await page.locator('#spark-split').focus();await page.keyboard.press('Home');await pull('edge',3000);const from=await look(),moved=await pull('ownEdge',30)
      assert.ok(Math.abs(moved.own-from.own-30)<2&&Math.abs(moved.dash-from.dash+30)<2,'one gives what the other takes '+[from.dash,from.own,moved.dash,moved.own])
      const large=await pull('ownEdge',3000);assert.ok(large.dash<=148.5&&large.own>=from.own);const small=await pull('ownEdge',-3000);assert.ok(small.own<=148.5)
      for(const [usage,context] of [[160,160],[80,160],[160,80],[100,100]]){await page.evaluate(([usage,context])=>window.postMessage({type:'spark-dock',dock:'right',usage,context},'*'),[usage,context]);await page.waitForTimeout(80);for(const e of ['#spark-edge','#spark-split'])for(const key of ['End','Home']){await page.locator(e).press(key);await page.waitForTimeout(40);sound(await look(),width+' two '+[usage,context,e,key])}}
      const kept=await pull('ownEdge',40)
      await page.reload();await start();await page.evaluate(()=>window.postMessage({type:'spark-dock',dock:'right',place:'beside'},'*'));await page.waitForTimeout(100);const again=await look();assert.ok(Math.abs(again.own-kept.own)<1&&Math.abs(again.dash-kept.dash)<1,'both widths are kept')
      // New figures do not move what is being read.
      const scroll=await page.evaluate(async()=>{const l=document.querySelector('#spark-context .spark-cards');l.scrollTop=40;const at=l.scrollTop;for(let i=40;i<44;i++)window.postMessage({type:'system',time:i,cpu:50+i,used:12*2**30,total:16*2**30},'*');await new Promise(r=>setTimeout(r,120));return [at,l.scrollTop]});assert.equal(scroll[0],scroll[1])
      // A busy computer needs a moment for a new size.
      const settle=async own=>{for(let i=0;i<40&&(await look()).own!==own;i++)await page.waitForTimeout(100);await page.waitForTimeout(150);return look()}
      await page.setViewportSize({width:530,height});const one=await settle(0);assert.equal(one.own,0);assert.equal(one.dock,'right');assert.deepEqual(one.out,[]);assert.ok(Math.abs(one.island+one.dash-530)<1&&one.island>=299.5,'one column again')
      await page.setViewportSize({width,height});assert.equal((await settle(again.own)).own,again.own)
      await part.click();await page.waitForTimeout(80);const single=await look();assert.equal(single.own,0);sound(single,width+' one');two=' two '+[open.dash,open.own].map(Math.round)+' to '+[large.dash,large.own].map(Math.round)
      await page.locator('#spark-edge').press('End');await page.waitForTimeout(60);assert.equal((await look()).dash,most.dash)
      // Straight from two panels to the place below.
      await part.click();await page.locator('#spark-dock-toggle').click();await page.waitForTimeout(80);assert.equal((await look()).order,below.order);await page.locator('#spark-dock-toggle').click();await page.waitForTimeout(80);assert.ok((await look()).own>0);await part.click()
      await page.locator('#spark-edge').press('End');await page.waitForTimeout(60)
    }
    // Too narrow for both: below, whole and in the old order. Wide again: on the right as before.
    await page.setViewportSize({width:440,height});await page.waitForTimeout(80);const narrow=await look();assert.equal(narrow.dock,undefined);assert.equal(narrow.order,below.order);assert.equal(await page.locator('#spark-dock-toggle').isVisible(),false)
    await page.setViewportSize({width,height});await page.waitForTimeout(80);assert.equal((await look()).dash,most.dash)
    await page.locator('#spark-dock-toggle').click();await page.waitForTimeout(80);const back=await look();assert.deepEqual([back.dock,back.order,back.high],[undefined,below.order,below.high],'below again as it was')
    await page.evaluate(()=>window.postMessage({type:'spark-dock',dock:'auto'},'*'));await page.waitForTimeout(80);assert.equal((await look()).dock,width>=height*1.7?'right':undefined)
    assert.deepEqual(errors,[]);console.log('right '+width+'x'+height,[least,usual,most].map(l=>Math.round(l.dash)).join(' ')+two);await page.close()
  }
}finally{await browser.close();await fixture.close()}
