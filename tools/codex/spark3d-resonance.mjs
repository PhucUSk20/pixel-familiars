import assert from 'node:assert/strict'
import {open,launch} from './spark3d-browser.mjs'
import {owl} from './spark3d-fixture.mjs'

const browser=await launch()
try{
  for(const [song,available] of Object.entries({
    rift:[],tempest:['Primal Groudon','Primal Kyogre','Mega Rayquaza'],spring:['Ho-Oh','Lugia','Xerneas']
  })){
    const {page,errors}=await open(browser,"window.hold=true;localStorage.setItem('spark-stone-bell-revealed','1')")
    await page.clock.setFixedTime(new Date(2026,5,12,19,0))
    const view=page.locator('#arena-3d')
    await page.waitForFunction(()=>window.sent.some(m=>m.type==='spark-models-ready'))
    const send=m=>page.evaluate(m=>window.postMessage(m,'*'),m)
    if(song==='rift'){
      await send({type:'hidden-pets',ids:['groudon','kyogre']})
      await page.evaluate(()=>{window.hold=false})
    }else{
      // Use the project's small GLB fixture for imported slots.
      const texture=await page.evaluate(()=>document.createElement('canvas').toDataURL('image/webp').split(',')[1])
      const data=owl(Buffer.from(texture,'base64')).toString('base64')
      await page.evaluate(data=>{
        const push=window.sent.push.bind(window.sent)
        window.sent.push=m=>{
          if(m.type==='spark-load')window.postMessage({type:'spark-model',slot:m.slot,data},'*')
          return push(m)
        }
      },data)
      await send({type:'spark-roster',available})
    }
    await page.waitForFunction(()=>document.querySelector('#arena-3d')?.dataset.map==='valley'&&document.querySelector('#spark-loading')?.dataset.state==='done',null,{timeout:75000})
    await send({type:'spark-temple-preview',gen:12})
    await page.waitForFunction(()=>document.querySelector('#arena-3d').dataset.assembly==='lit')
    if(song==='rift'){
      await page.locator('#spark-trio summary').click()
      const pick=page.locator('#spark-trio [data-pet="giratina"]')
      await pick.click()
      assert.equal(await pick.getAttribute('data-order'),'1')
      await page.screenshot({path:'dist/trio-select.png'})
      await page.locator('#spark-trio').getByText('Done',{exact:true}).click()
    }
    const frame=await view.boundingBox()
    for(let i=1;i<=3;i++){
      await page.waitForFunction(()=>document.querySelector('#arena-3d').dataset.chime==='true')
      await page.mouse.click(frame.x+frame.width*.5,frame.y+frame.height*.47)
      assert.equal(await view.getAttribute('data-seals'),String(i))
      assert.equal(await view.getAttribute('data-resonance'),song)
      await page.waitForFunction(()=>document.querySelector('#arena-3d').dataset.chime==='false')
    }
    await page.waitForTimeout(4100)
    await page.screenshot({path:'dist/trio-'+song+'.png'})
    if(song==='tempest'){
      await page.waitForTimeout(11500)
      await page.screenshot({path:'dist/trio-rainbow.png'})
    }
    assert.deepEqual(errors,[])
    console.log('PASS',song)
    await page.close()
  }
}finally{await browser.close()}
