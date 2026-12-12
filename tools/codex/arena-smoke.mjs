import assert from 'node:assert/strict'

export async function checkArena(browser, url) {
  const page = await browser.newPage({ viewport: { width: 900, height: 420 } })
  const errors = []
  page.on('pageerror', error => errors.push(String(error)))
  await page.addInitScript(() => {
    let seed = 42
    Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 }
    window.arenaNow = 1000
    window.requestAnimationFrame = callback => { window.arenaTick = callback; return 1 }
    window.arenaMessages = []
    window.acquireVsCodeApi = () => ({ postMessage: message => window.arenaMessages.push(message) })
  })
  try {
    await page.goto(`${url}/arceus-demo`)
    await page.waitForFunction(() => document.querySelector('#arena')?.dataset.ready === 'true', undefined, { polling: 50 })
    const selectMode=async mode=>{console.log('Arena UI: selecting',mode);await page.locator(`button[data-mode="${mode}"]`).click();console.log('Arena UI: selected',mode)}

    const arenaData=()=>page.locator('#arena').evaluate(c=>({...c.dataset}))
    await page.setViewportSize({width:500,height:440})
    assert.ok(await page.locator('#arena-controls').evaluate(el=>el.getBoundingClientRect().height<=38),'single compact toolbar')
    const strip=page.locator('#arena-summons');assert.equal(await strip.isHidden(),true)
    const canvasHeight=await page.locator('#arena').evaluate(el=>el.height)
    await page.locator('#arena-summon-menu').click();assert.equal(await strip.isVisible(),true);assert.equal(await page.locator('#arena').evaluate(el=>el.height),canvasHeight)
    assert.ok(await strip.evaluate(el=>el.scrollHeight>el.clientHeight));await page.locator('#arena-galar').focus();assert.ok(await strip.evaluate(el=>el.scrollTop>0),'keyboard reaches the final summon')
    await page.keyboard.press('Escape');assert.equal(await strip.isHidden(),true);assert.equal(await page.locator('#arena-summon-menu').getAttribute('aria-expanded'),'false')
    await page.locator('#arena-summon-menu').click();await page.locator('#arena').click({position:{x:5,y:5}});assert.equal(await strip.isHidden(),true)
    const pixels=()=>page.locator('#arena').evaluate(c=>{const ctx=c.getContext('2d'),p=ctx.getImageData(0,0,c.width,c.height).data;let green=0;for(let i=0;i<p.length;i+=4)if(p[i+1]>70&&p[i+1]>p[i]*1.4&&p[i+1]>p[i+2]*1.2)green++;return{green,terrain:Array.from(ctx.getImageData(0,c.height-4,c.width,4).data)}})
    const originalPixels=await pixels()
    const initial=await arenaData(),baseScale=Number(initial.sceneScale)
    for(let i=0;i<5;i++)await page.locator('#arena-zoom-out').click()
    let zoomed=await arenaData();assert.equal(zoomed.petZoom,'50');assert.equal(zoomed.elapsed,initial.elapsed);assert.equal(Number(zoomed.sceneScale),baseScale);assert.equal(zoomed.worldWidth,initial.worldWidth);assert.equal(zoomed.rayX,initial.rayX);assert.equal(zoomed.groundX,initial.groundX);assert.deepEqual((await pixels()).terrain,originalPixels.terrain);assert.ok((await pixels()).green<originalPixels.green*.6);assert.equal(await page.locator('#arena-zoom-out').isDisabled(),true)
    await page.screenshot({path:'dist/arena-size-50.png'})
    for(let i=0;i<10;i++)await page.locator('#arena-zoom-in').click()
    zoomed=await arenaData();assert.equal(zoomed.petZoom,'150');assert.equal(zoomed.elapsed,initial.elapsed);assert.equal(Number(zoomed.sceneScale),baseScale);assert.equal(zoomed.worldWidth,initial.worldWidth);assert.equal(zoomed.rayX,initial.rayX);assert.deepEqual((await pixels()).terrain,originalPixels.terrain);assert.ok((await pixels()).green>originalPixels.green*1.5);assert.equal(await page.locator('#arena-zoom-in').isDisabled(),true)
    await page.locator('#arena-zoom-reset').click();assert.equal((await arenaData()).petZoom,'100');assert.equal(await page.locator('#arena-zoom-reset').textContent(),'100%')
    await page.screenshot({path:'dist/arena-compact-controls.png'});await page.locator('#arena-summon-menu').click();await page.screenshot({path:'dist/arena-summon-panel.png'});await page.keyboard.press('Escape')
    await page.setViewportSize({width:900,height:420})
    assert.equal(await page.locator('#arena-hud .quota').count(),5)
    assert.deepEqual(await page.locator('#arena-controls button').allTextContents(),['Auto','Duel','Random','Rest','Desktop','Summon','-','100%','+','Summon All','Summon Arceus','Space / Time','Origin Trio','Sun / Moon','Necrozma','Summon Ultra','Unova Dragons','Kalos Guardians','Ho-Oh / Lugia','Mewtwo / Terapagos + Calyrex / Heatran','Hoopa / Eon Duo','Koraidon / Miraidon','Galar Heroes']);assert.equal(await page.locator('#arena-pause').count(),0)
    assert.deepEqual(await page.locator('#arena-hud output').allTextContents(),Array(5).fill('\u2014'))
    const now=Math.floor(Date.now()/1000)
    await page.evaluate(usage=>window.dispatchEvent(new MessageEvent('message',{data:{type:'arena-usage',usage}})),{active:{hp:75,label:'Claude Code'},codex:{mp:80,st:63,mpReset:now+7200,stReset:now+3*86400},claude:{mp:19,st:93},claudeEnabled:true})
    assert.deepEqual(await page.locator('#arena-hud .quota-provider-name').allTextContents(),['Codex','Claude'])
    assert.equal(await page.locator('#arena-hud .quota-provider-icon[aria-hidden=true]').count(),2)
    assert.equal(await page.locator('#arena-interaction').textContent(),'')
    assert.deepEqual(await page.locator('#arena-hud output').allTextContents(),['80%','63%','19%','93%','75%'])
    assert.match(await page.locator('[data-provider=codex] .quota[data-key=mp] .reset').textContent(),/2h/)
    assert.match(await page.locator('[data-provider=codex] .quota[data-key=st] .reset').textContent(),/3d/)
    await page.screenshot({path:'dist/arena-usage.png'})
    const advance = ms => page.evaluate(ms => { for (let t = 0; t <= ms; t += 50) { window.arenaNow += 50; window.arenaTick(window.arenaNow) } }, ms)
    const initialGround=Number(await page.locator('#arena').getAttribute('data-ground-x'));await advance(1600)
    assert.deepEqual(await page.evaluate(() => [...document.querySelector('#arena').getContext('2d').getImageData(0, 0, 1, 1).data]), [0, 0, 0, 255], 'arena and letterboxing must be black')
    assert.equal(await page.locator('#arena').getAttribute('data-ray'), 'fly')
    assert.equal(await page.locator('#arena').getAttribute('data-groudon'), 'walk')
    assert.equal(await page.locator('#arena').getAttribute('data-kyogre'), 'swim')
    assert.ok(Number(await page.locator('#arena').getAttribute('data-kyogre-x')) > -15)
    assert.ok(Number(await page.locator('#arena').getAttribute('data-ray-x')) > 16)
    assert.ok(Number.isFinite(Number(await page.locator('#arena').getAttribute('data-ground-x'))))
    await selectMode('duel')
    // The independent ground and air pairs can reach their rendezvous on different ticks.
    for (let i = 0; i < 100; i++) {const d=await page.locator('#arena').evaluate(c=>({...c.dataset}));if(d.airStage==='fight'&&d.groundState==='fight')break;await advance(250)}
    const battleBefore=await arenaData();await page.locator('#arena-zoom-out').click();const battleAfter=await arenaData();assert.equal(battleAfter.airStage,battleBefore.airStage);assert.equal(battleAfter.elapsed,battleBefore.elapsed);await page.locator('#arena-zoom-reset').click()
    assert.equal(await page.locator('#arena').getAttribute('data-state'),'duel')
    assert.equal(await page.locator('#arena').getAttribute('data-opponent'),'deoxys')
    assert.equal(await page.locator('#arena').getAttribute('data-ground-state'),'fight')
    assert.notEqual(await page.locator('#arena').getAttribute('data-kyogre'),'sleep')
    assert.notEqual(await page.locator('#arena').getAttribute('data-groudon'),'sleep')
    const groundTurns=new Set([await page.locator('#arena').getAttribute('data-ground-turn')])
    for(let i=0;i<5;i++){await advance(7000);groundTurns.add(await page.locator('#arena').getAttribute('data-ground-turn'))}
    assert.equal(groundTurns.size,5,'ground pair cycles independently during meteorite interludes')
    // Capture the ground pair at its three corrected signature effects.
    for(const [turn,elapsed,effect] of [[1,5300,'impact'],[0,4200,'projectile'],[0,5800,'impact'],[2,2100,'charge'],[2,3700,'projectile'],[2,4500,'projectile'],[2,5800,'impact'],[3,2000,'meteor-rise'],[3,3500,'meteor-rain'],[3,4300,'meteor-rain'],[3,5300,'meteor-rain'],[4,4200,'clash']]) {
      for(let i=0;i<160;i++) {const d=await page.locator('#arena').evaluate(c=>({...c.dataset}));if(Number(d.groundTurn)===turn&&Number(d.groundElapsed)<elapsed)break;await advance(250)}
      const at=Number(await page.locator('#arena').getAttribute('data-ground-elapsed'))
      await advance(Math.max(0,elapsed-at))
      assert.equal(await page.locator('#arena').getAttribute('data-ground-turn'),String(turn))
      assert.equal(await page.locator('#arena').getAttribute('data-ground-effect'),effect)
      if(turn===1&&elapsed===5300)assert.ok(Number(await page.locator('#arena').getAttribute('data-fire-hit'))>0,'energy burst visibly recoils Kyogre')
      if(turn===3&&elapsed===5300)assert.ok(Number(await page.locator('#arena').getAttribute('data-fire-hit'))>0,'landed meteors visibly recoil Kyogre')
      if(turn===2&&elapsed===5800){assert.equal(await page.locator('#arena').getAttribute('data-vortex-hit'),'true');assert.equal(await page.locator('#arena').getAttribute('data-blades-hit'),'true')}
      if(turn===3&&elapsed===3500)assert.equal(await page.locator('#arena').getAttribute('data-thunder-hit'),'true')
      if(turn===0&&elapsed===5800)assert.equal(await page.locator('#arena').getAttribute('data-water-hit'),'true')
      await page.screenshot({path:`dist/arena-ground-${turn===2?'vortex-'+elapsed:turn===3&&elapsed===3500?'thunder':effect}.png`})
    }
    // Restart both pairs for the aerial phase assertions.
    await selectMode('duel')
    for(let i=0;i<120&&await page.locator('#arena').getAttribute('data-air-stage')!=='fight';i++)await advance(250)
    await advance(3300)
    assert.equal(await page.locator('#arena').getAttribute('data-phase'),'projectile')
    await page.screenshot({path:'dist/arena-duel.png'})
    await advance(1700)
    assert.equal(await page.locator('#arena').getAttribute('data-phase'),'shield')
    for(const [turn,form,phase] of [[1,'attack','impact'],[2,'speed','chase'],[3,'normal','impact']]) {
      for(let i=0;i<120;i++) {if(await page.locator('#arena').getAttribute('data-air-turn')===String(turn)&&await page.locator('#arena').getAttribute('data-air-stage')==='fight')break;await advance(250)}
      assert.equal(await page.locator('#arena').getAttribute('data-air-turn'),String(turn))
      assert.equal(await page.locator('#arena').getAttribute('data-deoxys'),form)
      await advance(turn===2?3500:5000)
      assert.equal(await page.locator('#arena').getAttribute('data-phase'),phase)
      await page.screenshot({path:`dist/arena-air-round-${turn}.png`})
    }
    await selectMode('play')
    for (let i = 0; i < 70 && await page.locator('#arena').getAttribute('data-state') !== 'skirmish'; i++) await advance(1000)
    assert.equal(await page.locator('#arena').getAttribute('data-state'), 'skirmish', 'free mode starts fights without user input')
    assert.match(await page.locator('#arena').getAttribute('data-free-headline'),/→/,'the status names who attacks whom')
    await page.screenshot({ path: 'dist/arena-free-skirmish.png' })
    console.log('Arena UI: autonomous battle reached');await advance(30000);console.log('Arena UI: advanced autonomous battle')
    for (let i = 0; i < 60 && await page.locator('#arena').getAttribute('data-state') !== 'roam'; i++) await advance(1000)
    console.log('Arena UI: return checked');assert.equal(await page.locator('#arena').getAttribute('data-state'), 'roam', 'unscripted fights end and pets return to their own lives')
    const freeStats=JSON.parse(await page.locator('#arena').getAttribute('data-free-stats'))
    assert.ok(freeStats.casts>=3,'several unscripted skills were used')
    await page.screenshot({ path: 'dist/arena-life.png' })
    let autoAim=false
    for(let i=0;i<200;i++) {
      await advance(500)
      const shot=await page.locator('#arena').evaluate(c=>({...c.dataset}))
      if(shot.shotTargetX&&['normal','attack'].includes(shot.deoxys)&&['skill','battle'].includes(shot.deoxysState)) {
        assert.ok(Number.isFinite(Number(shot.shotTargetX)))
        // In Auto, Deoxys aims at whichever pet it chose (or the clash point).
        if(shot.airTurn!=='1'||shot.airStage!=='fight')assert.ok(Math.abs(Number(shot.shotTargetX)-Number(shot.deoxysAimX))<35)
        if(shot.airTurn!=='1'||shot.airStage!=='fight')assert.ok(Math.abs(Number(shot.shotTargetY)-Number(shot.deoxysAimY))<35)
        await page.screenshot({path:'dist/arena-auto-aim.png'});autoAim=true;break
      }
    }
    assert.ok(autoAim,'autonomous Deoxys spells follow the target Deoxys chose')
    await selectMode('rest')
    await advance(1600)
    assert.equal(await page.locator('#arena').getAttribute('data-ray'), 'sleep')
    assert.equal(await page.locator('#arena').getAttribute('data-groudon'), 'sleep')
    assert.equal(await page.locator('#arena').getAttribute('data-kyogre'), 'sleep')
    assert.equal(await page.locator('#arena').getAttribute('data-deoxys-state'),'rest')
    for (const viewport of [{ width: 240, height: 350 }, { width: 1600, height: 180 }]) {
      await page.setViewportSize(viewport)
      await page.waitForTimeout(100)
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
      assert.ok(await page.locator('#arena-controls').evaluate(el=>el.getBoundingClientRect().height<=38))
      assert.ok(await page.evaluate(() => document.querySelector('#arena').width > 0))
      assert.ok(await page.locator('#arena-hud').evaluate(el=>{const r=el.getBoundingClientRect();return r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth}),'all usage bars fit inside the panel')
      assert.ok(await page.locator('#arena-hud').evaluate(el=>{
        const [codex,claude]=[...el.querySelectorAll('.quota-provider')].map(q=>q.getBoundingClientRect());
        const context=el.querySelector('.quota[data-key=hp]').getBoundingClientRect();
        const desktop=document.querySelector('#arena-desktop').getBoundingClientRect();
        const desktopOverlapsContext=desktop.left<context.right&&desktop.right>context.left&&desktop.top<context.bottom&&desktop.bottom>context.top;
        const inline=matchMedia('(min-width:720px) and (min-aspect-ratio:5/2)').matches;
        const fits=inline?codex.right<=claude.left&&claude.right<=context.left:claude.top>=codex.bottom&&context.top>=claude.bottom;
        return fits&&!desktopOverlapsContext;
      }),'Both providers and Context fit without overlapping Desktop')
      assert.ok(await page.locator('#arena-controls').evaluate(el=>{const r=el.getBoundingClientRect(),hud=document.querySelector('#arena-hud').getBoundingClientRect();return r.top>=hud.bottom&&r.bottom<=innerHeight}),'actions remain below the HUD and visible')
      if (viewport.width > 1000) {
        assert.ok(Number(await page.locator('#arena').getAttribute('data-world-width')) > 1000, 'wide panels add world space rather than letterboxing')
        const edges = await page.evaluate(() => {
          const c = document.querySelector('#arena'), ctx = c.getContext('2d')
          return [1, c.width - 2].map(x => [...ctx.getImageData(x, c.height - 2, 1, 1).data])
        })
        assert.ok(edges.every(rgba => rgba.slice(0, 3).some(channel => channel > 0)), 'sea and land cover both panel edges')
        await page.screenshot({ path: 'dist/arena-wide.png' })
      }
    }
    assert.deepEqual(errors, [])
    assert.deepEqual(await page.evaluate(() => window.arenaMessages), [{type:'arena-ready'}])
    console.log('PASS: shared legendary arena, four pets including ocean-bounded Kyogre and meteorite Deoxys, independent roaming, automatic battle and return, Rayquaza/Deoxys fire defense, orb collision, Speed slash pursuit and beam clash, rest, prioritized usage HUD, visible actions, responsive layout and no AI messages.')
  } finally { await page.close() }
}
