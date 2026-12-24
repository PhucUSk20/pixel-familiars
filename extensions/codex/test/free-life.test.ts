import test from 'node:test'
import assert from 'node:assert/strict'
import {FREE_IDS,FREE_SKILLS,FreeLife,type FreeId,type FreeWorld} from '../free-life'

const seeded=(seed:number)=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2**32}
const world=(available:(id:FreeId)=>boolean=()=>true):FreeWorld=>({
 width:960,available,
 centers:{kyogre:{x:120,y:150},groudon:{x:520,y:110},ray:{x:330,y:-20},deoxys:{x:720,y:-20}},
})
function run(life:FreeLife,ms:number,step=50,w=world()):void {for(let t=0;t<ms;t+=step)life.advance(step,w)}

test('every resident starts its own fights against several partners with varied skills',()=>{
 const life=new FreeLife(seeded(11)),started:{caster:FreeId;target:FreeId;skill:string}[]=[]
 const w=world()
 for(let t=0;t<600000;t+=50){life.advance(50,w);for(const cast of life.drainStarted())started.push({caster:cast.caster,target:cast.target,skill:cast.skill.id})}
 for(const id of FREE_IDS){
  const own=started.filter(cast=>cast.caster===id)
  assert.ok(own.length>=4,`${id} decides to attack on its own (${own.length})`)
  assert.ok(new Set(own.map(cast=>cast.target)).size>=2,`${id} chooses different partners`)
  if(id!=='deoxys')assert.ok(new Set(own.map(cast=>cast.skill)).size>=2,`${id} uses more than one of its skills`)
  for(const cast of own)assert.ok(FREE_SKILLS.some(skill=>skill.id===cast.skill&&skill.caster===id),'pets only use their own skill set')
 }
 const order=started.slice(0,12).map(cast=>cast.caster).join()
 assert.notEqual(started.slice(12,24).map(cast=>cast.caster).join(),order,'there is no fixed rotation')
})

test('attacks provoke guards, dodges, counters that clash, hits and revenge',()=>{
 const life=new FreeLife(seeded(5))
 run(life,900000)
 assert.ok(life.stats.hits>0&&life.stats.guards>0&&life.stats.dodges>0&&life.stats.clashes>0,JSON.stringify(life.stats))
 assert.ok(life.stats.revenge>0,'a hit pet sometimes strikes back at its attacker')
})

test('ground skills only target grounded pets and two casts never overlap one caster',()=>{
 const life=new FreeLife(seeded(23)),w=world()
 for(let t=0;t<400000;t+=50){
  life.advance(50,w)
  for(const cast of life.drainStarted())if(cast.skill.kind==='ground')assert.ok(cast.target==='kyogre'||cast.target==='groudon')
  const casters=life.casts.map(cast=>cast.caster)
  assert.equal(new Set(casters).size,casters.length)
  assert.ok(life.casts.length<=life.maxCasts,'the stage stays readable')
 }
})

test('tired pets rest until recovered and resting pets can be woken by an attack',()=>{
 const life=new FreeLife(seeded(3)),w=world()
 life.agents.groudon.energy=.05
 run(life,8000,50,w)
 assert.equal(life.agents.groudon.intent,'rest')
 assert.equal(life.action('groudon'),'sleep')
 let peak=0,woke=false
 for(let t=0;t<60000;t+=50){life.advance(50,w);peak=Math.max(peak,life.agents.groudon.energy);woke||=life.agents.groudon.intent!=='rest'}
 assert.ok(life.stats.rests>0)
 assert.ok(peak>.85&&woke,'rest restores energy before the pet gets up again')
})

test('friendly play raises affinity and repeated hits lower it',()=>{
 const life=new FreeLife(seeded(9)),before=life.affinity('ray','kyogre')
 life.befriend('ray','kyogre',.3)
 assert.ok(life.affinity('ray','kyogre')>before)
 const rivalry=life.affinity('kyogre','groudon')
 life.befriend('kyogre','groudon',-.3)
 assert.ok(life.affinity('kyogre','groudon')<rivalry)
 assert.ok(life.affinity('kyogre','groudon')>=-1)
 run(life,600000)
 assert.ok(life.stats.greets+life.stats.plays>0,'pets also meet without fighting')
})

test('unavailable pets are left alone, invalid frames are ignored and reset clears the stage',()=>{
 const life=new FreeLife(seeded(4)),w=world(id=>id!=='deoxys')
 for(let t=0;t<200000;t+=50){life.advance(50,w);for(const cast of life.drainStarted())assert.notEqual(cast.caster,'deoxys')}
 const clock=life.clock;life.advance(Number.NaN,w);life.advance(-5,w);assert.equal(life.clock,clock)
 life.reset();assert.equal(life.casts.length,0);assert.equal(life.active,false)
})

test('cast progress compresses the charge of a counter so both projectiles can meet',()=>{
 const life=new FreeLife(seeded(1)),w=world(()=>false)
 const first=life.startCast('groudon','ray','energy-burst')!
 run(life,1800,50,w)
 const counter=life.startCast('ray','groudon','dragon-pulse',true)!
 assert.ok(counter.clashAt!==undefined&&first.clashAt===counter.clashAt,'counter projectiles meet in flight')
 assert.ok(first.clash&&counter.clash,'the collision result is decided up front')
 assert.ok(Math.abs(first.clashRatio!+counter.clashRatio!-1)<1e-9,'both skills meet at the same point between the casters')
 run(life,3500,50,w)
 if(first.clash==='draw'){assert.equal(first.outcome,'clash');assert.equal(counter.outcome,'clash')}
 else{const [winner,loser]=first.clash==='win'?[first,counter]:[counter,first];assert.equal(loser.outcome,'clash');assert.equal(winner.outcome,'hit','the winning skill breaks through into the other caster')}
 assert.ok(life.progress(counter)<=1&&life.progress(counter)>=0)
})

test('collisions end in stalemates and in either skill breaking through, at random',()=>{
 const results={draw:0,win:0,lose:0},points=new Set<string>()
 for(let seed=1;seed<=60;seed++){
  const life=new FreeLife(seeded(seed)),w=world(()=>false)
  const first=life.startCast('groudon','ray','energy-burst')!
  run(life,1200+seed%5*150,50,w)
  const counter=life.startCast('ray','groudon',seed%2?'dragon-pulse':'dragon-breath',true)!
  if(!first.clash)continue
  results[first.clash]++;points.add(first.clashRatio!.toFixed(2))
  run(life,5000,50,w)
  if(first.clash==='draw')assert.ok(life.agents.ray.hitAt>-Infinity&&life.agents.groudon.hitAt>-Infinity&&life.agents.ray.hitPower<1,'a stalemate jolts both casters')
  else assert.equal((first.clash==='win'?counter:first).outcome,'clash')
 }
 assert.ok(results.draw>0&&results.win>0&&results.lose>0,JSON.stringify(results))
 assert.ok(points.size>3,'skills meet at different points along the line')
})

test('a rush caught by a skill is struck on the spot',()=>{
 let checked=0
 for(let seed=1;seed<=80&&checked<3;seed++){
  const life=new FreeLife(seeded(seed)),w=world(()=>false)
  const rush=life.startCast('ray','groudon','extreme-speed')!
  run(life,900,50,w)
  const shot=life.startCast('groudon','ray','energy-burst',true)
  if(!shot||rush.clash!=='lose')continue
  run(life,Math.max(50,rush.clashAt!-life.clock+100),50,w)
  assert.equal(rush.outcome,'clash');assert.ok(shot.hitAt!==undefined);assert.equal(shot.outcome,'hit')
  assert.equal(life.agents.ray.hitBy,'groudon');checked++
 }
 assert.ok(checked>0,'some rushes lose their collision')
})

const visitorWorld=(ids:readonly FreeId[],available:(id:FreeId)=>boolean=()=>true):FreeWorld=>{
 const centers:Record<FreeId,{x:number;y:number}>={...world().centers}
 ids.forEach((id,index)=>{centers[id]={x:80+index*150,y:-200+(index%3)*60}})
 return {width:960,available,centers}
}

test('visiting legendaries join free life, use only their own skills and mix with the residents',()=>{
 const ids=['reshiram','zekrom','kyurem','zacian','zamazenta','eternatus'],life=new FreeLife(seeded(31)),w=visitorWorld(ids)
 life.join(ids)
 assert.deepEqual(life.roster,['ray','deoxys','kyogre','groudon',...ids])
 const started:{caster:FreeId;target:FreeId;skill:string;kind:string}[]=[]
 for(let t=0;t<600000;t+=50){life.advance(50,w);for(const cast of life.drainStarted())started.push({caster:cast.caster,target:cast.target,skill:cast.skill.id,kind:cast.skill.kind})}
 for(const id of ids){
  const own=started.filter(cast=>cast.caster===id)
  assert.ok(own.length>=3,`${id} attacks on its own (${own.length})`)
  for(const cast of own)assert.ok(FREE_SKILLS.some(skill=>skill.id===cast.skill&&skill.caster===id),`${id} only uses its own skills`)
 }
 const residents=new Set(FREE_IDS)
 assert.ok(started.some(cast=>!residents.has(cast.caster)&&residents.has(cast.target)),'visitors challenge residents')
 assert.ok(started.some(cast=>residents.has(cast.caster)&&!residents.has(cast.target)),'residents challenge visitors')
 assert.ok(started.every(cast=>cast.kind!=='ground'||cast.target==='kyogre'||cast.target==='groudon'),'ground skills never reach flying visitors')
 const rivals=started.filter(cast=>cast.caster==='eternatus'&&(cast.target==='zacian'||cast.target==='zamazenta')).length
 const heroes=started.filter(cast=>(cast.caster==='zacian'&&cast.target==='zamazenta')||(cast.caster==='zamazenta'&&cast.target==='zacian')).length
 assert.ok(rivals>heroes,`old rivalries run deeper than sparring between partners (${rivals} vs ${heroes})`)
 assert.ok(life.stats.greets+life.stats.plays>0&&life.stats.hits>0&&life.stats.guards>0,JSON.stringify(life.stats))
})

test('a crowded stage allows more skills at once but never two per caster',()=>{
 const ids=['palkia','dialga','giratina','lunala','solgaleo','hooh','lugia','koraidon','miraidon'],life=new FreeLife(seeded(7)),w=visitorWorld(ids)
 assert.equal(life.maxCasts,4)
 life.join(ids)
 assert.equal(life.maxCasts,6)
 let peak=0
 for(let t=0;t<300000;t+=50){
  life.advance(50,w);peak=Math.max(peak,life.casts.length)
  const casters=life.casts.map(cast=>cast.caster)
  assert.equal(new Set(casters).size,casters.length)
  assert.ok(life.casts.length<=life.maxCasts)
 }
 assert.ok(peak>3,`more than three skills can overlap (${peak})`)
})

test('departing visitors take their skills with them and residents never leave',()=>{
 const ids=['hoopa','latias','latios'],life=new FreeLife(seeded(19)),w=visitorWorld(ids)
 life.join(ids);life.join(['hoopa','not-a-pet'])
 assert.deepEqual(life.roster,['ray','deoxys','kyogre','groudon',...ids])
 let involved=false
 for(let t=0;t<300000&&!involved;t+=50){life.advance(50,w);involved=life.casts.some(cast=>ids.includes(cast.caster)||ids.includes(cast.target))}
 assert.ok(involved,'a visitor takes part in a skill')
 life.leave([...ids,'ray'])
 assert.deepEqual(life.roster,['ray','deoxys','kyogre','groudon'])
 assert.ok(life.casts.every(cast=>!ids.includes(cast.caster)&&!ids.includes(cast.target)))
 assert.ok(Object.values(life.agents).every(agent=>!ids.includes(agent.partner??'')&&!ids.includes(agent.hitBy??'')))
 for(let t=0;t<120000;t+=50){life.advance(50,world());for(const cast of life.drainStarted())assert.ok(!ids.includes(cast.target))}
 assert.equal(life.hit('hoopa'),0);assert.equal(life.goal('hoopa'),undefined);assert.equal(life.action('hoopa'),'hover')
})

test('a boss interruption stops every skill and lets the pets settle',()=>{
 const life=new FreeLife(seeded(3)),w=world()
 for(let t=0;t<300000&&!life.active;t+=50)life.advance(50,w)
 assert.ok(life.active)
 life.interrupt()
 assert.equal(life.casts.length,0);assert.equal(life.clashes.length,0);assert.deepEqual(life.drainStarted(),[])
 for(let t=0;t<2000;t+=50){life.advance(50,w);assert.equal(life.casts.length,0)}
})

test('targets answer at random: counters, trades, guards, dodges and plain hits all happen',()=>{
 const ids=['palkia','dialga','zacian','heatran','terapagos','hooh'],life=new FreeLife(seeded(41)),w=visitorWorld(ids)
 life.join(ids)
 run(life,600000,50,w)
 const s=life.stats
 assert.ok(s.counters>0&&s.trades>0&&s.guards>0&&s.dodges>0&&s.hits>0&&s.overpowers>0&&s.stalemates>0,JSON.stringify(s))
})

test('wanderers head for open space instead of joining a crowd',()=>{
 const ids=['palkia','dialga','giratina'],life=new FreeLife(seeded(13))
 const centers:Record<FreeId,{x:number;y:number}>={...world().centers,palkia:{x:300,y:-60},dialga:{x:330,y:-60},giratina:{x:360,y:-60}}
 const w:FreeWorld={width:960,available:()=>true,centers}
 life.join(ids)
 const picks:number[]=[]
 for(let t=0;t<200000;t+=50){life.advance(50,w);const goal=life.agents.palkia.intent==='wander'?life.goal('palkia'):undefined;if(goal!==undefined)picks.push(goal)}
 const crowded=picks.filter(x=>Math.abs(x-330)<100).length
 assert.ok(picks.length>0&&crowded/picks.length<.25,`few destinations land in the crowd (${crowded}/${picks.length})`)
})
