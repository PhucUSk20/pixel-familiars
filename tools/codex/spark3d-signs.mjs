import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {open,launch} from './spark3d-browser.mjs'
const browser=await launch()
await mkdir('dist',{recursive:true})
const ready=async({reduced=false,size,prepare='',settings=false}={})=>{
  const {page,errors}=await open(browser,"localStorage.setItem('spark-stone-bell-revealed','1');"+prepare)
  page.on('console',m=>{if(m.type()==='warning'&&/WebGL|GL_/.test(m.text()))errors.push(m.text().slice(0,300))})
  if(size)await page.setViewportSize(size)
  if(reduced)await page.emulateMedia({reducedMotion:'reduce'})
  await page.clock.setFixedTime(new Date(2026,5,12,19,0))
  if(!settings){
    await page.waitForFunction(()=>document.querySelector('#arena-3d')?.dataset.map==='valley'&&document.querySelector('#spark-loading')?.dataset.state==='done',null,{timeout:75000})
    await page.waitForTimeout(1000)
  }
  const data=(...keys)=>page.evaluate(keys=>keys.map(k=>document.querySelector('#arena-3d').dataset[k]),keys)
  const tell=message=>page.evaluate(m=>window.postMessage(m,'*'),message)
  const act=(name,timeout=150000)=>page.waitForFunction(name=>document.querySelector('#arena-3d').dataset.sign===name,name,{timeout,polling:50})
  // A fight, a ruin or the Ancient may have come by itself meanwhile. The call waits, or is made again.
  const begin=async kind=>{
    for(const end=Date.now()+240000;Date.now()<end;){
      if(!(await data('sign'))[0])await tell({type:'spark-sign',kind})
      if(await act(kind+' omen',4000).then(()=>true,()=>false))return
    }
    assert.fail(kind+' did not begin')
  }
  const allow=change=>tell({type:'spark-spirits',count:100,size:100,aura:100,...change})
  const glitch=()=>page.evaluate(()=>document.querySelector('#arena-3d').getContext('webgl2').getError())
  return {page,errors,data,tell,act,begin,allow,glitch}
}
/** One sign after the other: its story up to its height, a picture, and the same view afterwards. */
async function stories(list,options){
  const {page,errors,data,act,begin,allow,glitch}=await ready(options),view=()=>data('yaw','pitch','zoom','spot').then(String),before=await view()
  // Only what is played here may come.
  await allow({ancients:false,disasters:false,ruins:false})
  for(const [kind,height,wait] of list){
    await begin(kind);await act(kind+' '+height);await page.waitForTimeout(wait)
    await page.screenshot({path:'dist/sign-'+kind+'.png'})
    assert.equal(await view(),before,kind+' leaves the angle and the zoom alone');assert.equal(await glitch(),0,kind)
    await allow({signs:false});await act('');await allow({signs:true})
    assert.equal(await view(),before,'After '+kind)
  }
  assert.equal(await page.evaluate(()=>window.sent.some(m=>m.type==='spark-journal'&&Object.keys(m.book.signs).length>0)),false,'What was sent away has not been seen')
  assert.deepEqual(errors,[]);await page.close()
}
/** Seen to its end, a sign is written down and calls what follows. */
async function sequel(){
  const {page,errors,data,act,begin}=await ready()
  await begin('souls');await act('souls fade');await act('')
  await page.waitForFunction(()=>window.sent.some(m=>m.type==='spark-journal'&&m.book.signs.souls?.times===1),null,{timeout:8000})
  await page.waitForFunction(()=>/^tree /.test(document.querySelector('#arena-3d').dataset.ruin??''),null,{timeout:60000})
  assert.equal((await data('sign'))[0],'');assert.deepEqual(errors,[]);await page.close()
}
/** With reduced motion nothing of it happens, and unknown names are ignored. */
async function still(){
  const {page,errors,data,tell}=await ready({reduced:true})
  for(const kind of ['souls','lastday','unknown']){await tell({type:'spark-sign',kind});await page.waitForTimeout(700);assert.equal((await data('sign'))[0],'')}
  assert.deepEqual(errors,[]);await page.close()
}
/** What the legends feel is read from the last visit, stands on their card, and can be forgotten. In a low panel the picture can be moved to the sky. */
async function bonds(){
  const pairs={'dialga+giratina':{heart:-.8,wins:[3,1],last:0,aid:0},'dialga+palkia':{heart:-.9,wins:[4,7],last:1,aid:0},'giratina+palkia':{heart:-.7,wins:[2,2],last:1,aid:0},'groudon+kyogre':{heart:-.9,wins:[5,6],last:1,aid:0}}
  const {page,errors,data,tell,allow}=await ready({size:{width:1000,height:420},prepare:"localStorage.setItem('spark-3d-bonds',"+JSON.stringify(JSON.stringify({pairs,lands:{}}))+");"})
  await allow({ancients:false,disasters:false,ruins:false,signs:false})
  const [x,y]=await page.evaluate(()=>{const r=document.querySelector('#arena-3d').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})
  await page.mouse.move(x,y);await page.keyboard.down('Control');for(let i=0;i<2;i++)await page.mouse.wheel(0,-60);await page.keyboard.up('Control');await page.waitForTimeout(700)
  const lift=async()=>Number((await data('beyond'))[0].split(',')[1])
  assert.ok(Number((await data('zoom'))[0])>1.5,'zoomed in: '+await data('zoom'));for(let i=0;i<60;i++){await page.mouse.wheel(0,-90);await page.waitForTimeout(16)}await page.waitForTimeout(500)
  assert.ok(await lift()>8,'The picture goes up beyond the island: '+await lift());await page.screenshot({path:'dist/spark-sky.png'})
  await page.locator('#arena-3d').focus();await page.keyboard.press('0');await page.waitForTimeout(900);assert.equal(await lift(),0)
  let text='';for(let i=1;i<6&&!/Against/.test(text);i++){await page.keyboard.press(String(i));await page.waitForTimeout(500);text=await page.evaluate(()=>document.querySelector('#spark-card')?.textContent??'')}
  assert.match(text,/Against.*\d\u2013\d/,'The card names the score: '+text);await page.screenshot({path:'dist/spark-bonds.png'})
  await tell({type:'spark-bonds-forget'});await page.waitForFunction(()=>!/Will not forget|\d\u2013\d/.test(document.querySelector('#spark-card')?.textContent??''),null,{timeout:15000})
  await allow({wills:false});await page.waitForTimeout(700);assert.doesNotMatch(await page.evaluate(()=>document.querySelector('#spark-card')?.textContent??''),/Against|Stands by/)
  assert.deepEqual(errors,[]);await page.close()
}
/** The options and the buttons in the settings speak to the extension. */
async function settings(){
  const {page,errors}=await ready({size:{width:420,height:760}})
  const sent=await page.evaluate(()=>{const q=s=>document.querySelector(s),k=q('#spark-sign-kind'),names=[...k.options].map(o=>o.textContent);for(const id of ['signs','wills']){const o=q('#spark-'+id+'-option');o.checked=false;o.onchange()}k.value='nine';k.onchange();q('#spark-call-sign').click();q('#spark-bonds-forget').click();return {names,note:q('#spark-sign-note').textContent,last:window.sent.filter(m=>/^spark-(spirits-set|sign-call|bonds-forget)$/.test(m.type)).slice(-4)}})
  assert.equal(sent.names.length,7);assert.match(sent.names.join(),/Rain of soul stars · Rare.*last day of the Valley · Mythic/);assert.match(sent.note,/Arceus/)
  assert.deepEqual(sent.last,[{type:'spark-spirits-set',signs:false},{type:'spark-spirits-set',wills:false},{type:'spark-sign-call',kind:'nine'},{type:'spark-bonds-forget'}])
  assert.deepEqual(errors,[]);await page.close()
}
// `signs`, `rest` or nothing for both
const part=process.argv[2]
try{
  // [kind, act, wait]
  if(part!=='rest')await Promise.all([
    stories([['souls','rain',9000],['totality','total',2500]]),
    stories([['bloodmoon','hunt',2500],['rent','open',6000]],{size:{width:1300,height:520}}),
    stories([['twins','tide',4000],['nine','ray',3000]],{size:{width:420,height:760}}),
  ])
  if(part!=='signs'){
    await Promise.all([stories([['lastday','stand',11000]],{size:{width:1000,height:640}}),sequel(),bonds()])
    await Promise.all([still(),settings()])
  }
  console.log('PASS seven signs come over the sky, bring what follows them, and the legends remember')
}finally{await browser.close()}
