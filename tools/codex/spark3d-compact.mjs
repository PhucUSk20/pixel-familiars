// The buttons and boxes over the island at every size of a side bar, a panel and the miniplayer: nothing may lie over
// something else, be cut off, or take the view away from the island. Demo data only.
import assert from 'node:assert/strict'
import {launch,open} from './spark3d-browser.mjs'
const browser=await launch(),bad=[]
try{
  const {page,errors}=await open(browser,'','open')
  await page.waitForFunction(()=>Number(document.querySelector('#arena-3d')?.dataset.frames)>2&&document.querySelector('#spark-loading')?.dataset.state!=='busy',null,{timeout:120000})
  await page.evaluate(()=>window.postMessage({type:'spark-work',work:{sessions:['working','approval','testing'].map((state,i)=>({
    kind:'claude',number:i+1,state,key:(i+1).toString().padStart(24,'0'),model:'Opus 5.6',effort:'high',since:Date.now()-9e5,pulse:0}))}},'*'))
  await page.locator('#spark-sessions').waitFor({state:'visible'})
  // Each layout is measured at once, not in the middle of a fade.
  await page.addStyleTag({content:'main *{transition:none!important}'})
  const measure=state=>page.evaluate(state=>{
    const body=document.body,q=s=>document.querySelector(s),was={lens:body.dataset.sparkCamera,native:body.dataset.native,group:q('#spark-group').hidden,form:q('#spark-form').hidden,duel:q('#spark-duel').hidden,label:q('#spark-group').textContent}
    body.dataset.sparkCamera=state.lens?'open':'folded'
    if(state.native)body.dataset.native='true'
    if(state.group){q('#spark-group').hidden=false;q('#spark-group').textContent='1/2 ⇄'}
    q('#spark-form').hidden=!!state.plain;q('#spark-duel').hidden=false
    q('#spark-sessions').open=!!state.list
    const view=q('#arena-3d').getBoundingClientRect(),parts=[]
    const add=(name,e)=>{if(!e?.checkVisibility({visibilityProperty:true}))return;const r=e.getBoundingClientRect();if(r.width&&r.height)parts.push({name,x:r.x,y:r.y,right:r.right,bottom:r.bottom,cut:/^spark-(form|duel|3d)$/.test(name)&&e.scrollWidth>e.clientWidth+1,small:parseFloat(getComputedStyle(e).fontSize)<10})}
    for(const id of ['spark-party','spark-group','spark-form','spark-duel','spark-3d','spark-fold','spark-sessions','spark-trio','arena-interaction'])add(id,q('#'+id))
    for(const e of document.querySelectorAll('#spark-side button'))add(e.id||e.title,e)
    const problems=[]
    for(const [i,a] of parts.entries()){
      if(a.x<view.x-.5||a.y<view.y-.5||a.right>view.right+.5||a.bottom>view.bottom+.5)problems.push(a.name+' leaves the island')
      if(a.cut)problems.push(a.name+' is cut off')
      if(a.small)problems.push(a.name+' has small letters')
      // The open list lies over what is under it on purpose, but never over the buttons beside it.
      for(const b of parts.slice(i+1))if(!(state.list&&/trio|interaction/.test(a.name+b.name))&&Math.min(a.right,b.right)-Math.max(a.x,b.x)>.5&&Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>.5)problems.push(a.name+' lies over '+b.name)
    }
    // The two lines of text below come and go with the events, so only the controls count.
    const share=parts.filter(p=>!/trio|interaction/.test(p.name)).reduce((n,p)=>n+(p.right-p.x)*(p.bottom-p.y),0)/(view.width*view.height)
    body.dataset.sparkCamera=was.lens
    if(was.native===undefined)delete body.dataset.native;else body.dataset.native=was.native
    q('#spark-group').hidden=was.group;q('#spark-form').hidden=was.form;q('#spark-duel').hidden=was.duel;q('#spark-group').textContent=was.label;q('#spark-sessions').open=false
    return {problems,share}
  },state)
  const shares={}
  for(const [width,height] of [[440,380],[494,400],[190,420],[216,400],[217,400],[240,360],[258,400],[259,400],[274,370],[290,520],[300,400],[300,300],[345,420],[346,420],[388,520],[430,600],[431,600],[494,460],[640,240],[900,600]]){
    await page.setViewportSize({width,height});await page.waitForTimeout(260)
    for(const state of [{},{group:true},{lens:true},{plain:true},{plain:true,group:true},{list:true},{lens:true,list:true},{group:true,list:true},{native:true},{native:true,group:true}]){
      const {problems,share}=await measure(state)
      if(!Object.keys(state).length)shares[width+'x'+height]=share
      if(problems.length)bad.push(width+'x'+height+' '+JSON.stringify(state)+': '+problems.join(', '))
    }
  }
  // With the usage on the right the island is narrower than the window.
  await page.evaluate(()=>window.postMessage({type:'spark-dock',dock:'right'},'*'))
  for(const place of ['under','beside'])for(const [width,height] of [[448,400],[582,466],[640,300],[812,307],[900,600]])for(const key of ['Home','End']){
    await page.setViewportSize({width,height});await page.evaluate(place=>window.postMessage({type:'spark-dock',dock:'right',place},'*'),place);await page.waitForTimeout(200);await page.locator('#spark-edge').press(key);await page.waitForTimeout(260)
    for(const state of [{},{group:true},{lens:true},{list:true},{lens:true,list:true},{group:true,list:true}]){
      const {problems}=await measure(state)
      if(problems.length)bad.push('right '+place+' '+width+'x'+height+' '+key+' '+JSON.stringify(state)+': '+problems.join(', '))
    }
    if(width===812&&key==='Home')await page.screenshot({path:'dist/spark3d-side-'+place+'.png'})
  }
  await page.evaluate(()=>window.postMessage({type:'spark-dock',dock:'bottom',place:'under'},'*'))
  console.log(Object.entries(shares).map(([k,v])=>k+' '+(v*100).toFixed(1)+'%').join(' | '))
  assert.deepEqual(bad,[])
  assert.ok(shares['300x400']<.1,'the island keeps the view of a side bar: '+shares['300x400'])
  // The short label says the rest to a screen reader and in the tooltip, and the list still opens.
  await page.setViewportSize({width:300,height:520})
  const title=page.locator('#spark-sessions summary')
  assert.match(await title.getAttribute('aria-label'),/^3 AI Sessions, 1 needs approval$/)
  assert.equal(await page.locator('#spark-sessions .words').isVisible(),false)
  await title.click();assert.equal(await page.locator('#spark-sessions .words').isVisible(),true)
  assert.equal(await page.locator('#spark-sessions li').count(),3)
  await page.screenshot({path:'dist/spark3d-compact-list.png'});await title.click()
  await page.locator('#spark-lens').click();await page.locator('#spark-camera').waitFor()
  await page.locator('#arena-3d').press('i');await page.locator('#spark-card').waitFor()
  await page.waitForTimeout(400);await page.screenshot({path:'dist/spark3d-compact-card.png'})
  const [card,side]=await Promise.all(['#spark-card','#spark-side'].map(s=>page.locator(s).boundingBox()))
  assert.ok(card.x+card.width<=side.x||card.y>=side.y+side.height,'the card covers the buttons')
  assert.deepEqual(errors,[])
  console.log('PASS: compact controls')
}finally{await browser.close()}
