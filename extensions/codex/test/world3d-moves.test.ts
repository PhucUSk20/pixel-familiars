import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {slots,type Slot} from '../spark-glb'
import {speciesOf} from '../world3d/creatures'
import {AWAKENINGS,CHANGES,LINEUPS,awaken,perform} from '../world3d/evolution'
import {MAX_SPARKS} from '../world3d/effects'
import {seeded} from '../world3d/geometry'
import {LEARNED,MOVES,TINT,type Cast} from '../world3d/moves'
import {VFX_LIMIT,Vfx} from '../world3d/vfx'
import {World} from '../world3d/world'

const lineup=(gen:number,label?:string)=>LINEUPS.find(l=>l.gen===gen&&(!label||l.label===label))!
/** Fails when a shape has a broken number or the pool overflowed, and tells how many shapes were drawn. */
function sound(vfx:Vfx,what:string){
  for(const [shape,n] of Object.entries(vfx.count)){
    assert.ok(n<VFX_LIMIT,what+' fills the pool of '+shape)
    if(!vfx.data[shape as 'ball'].subarray(0,n*20).every(Number.isFinite))assert.fail(what+' draws a broken '+shape)
  }
  return vfx.total
}
const stage=(vfx:Vfx)=>({vfx,random:seeded(4),spark:(at:number[],v:number[])=>assert.ok([...at,...v].every(Number.isFinite)),ground:()=>0})

test('the cast follows the story: two Mewtwo with their own Mega, four in creation, six in Hoenn',()=>{
  const [male,female]=lineup(1).members
  assert.deepEqual([male.name,...male.forms],['Mewtwo ♂','Mewtwo','Mega Mewtwo X'])
  assert.deepEqual([female.name,...female.forms],['Mewtwo ♀','Mewtwo','Mega Mewtwo Y'])
  assert.deepEqual(lineup(4,'Creation').members.map(m=>m.id),['dialga','palkia','giratina','arceus'])
  assert.deepEqual(lineup(3).members.map(m=>m.id),['groudon','kyogre','rayquaza','latias','latios','deoxys'])
  const world=new World(seeded(1),false,lineup(1).members,1)
  assert.deepEqual(world.creatures.map(c=>c.name),['Mewtwo ♂','Mewtwo ♀'])
  assert.notEqual(world.creatures[0].model,world.creatures[1].model,'each holds its own pose')
})

test('every pet either has another form to take or an awakening of its own',()=>{
  for(const {members} of LINEUPS)for(const m of members)for(const form of m.forms){
    const next=CHANGES.some(c=>c.from===form&&m.forms.includes(c.to)),back=form!==m.forms[0]
    assert.ok(next||back||AWAKENINGS[form],form+' never changes')
    if(back)assert.ok(CHANGES.some(c=>c.to===form),form+' cannot be reached')
  }
  for(const c of CHANGES)if(c.with)assert.ok(LINEUPS.some(l=>l.members.some(m=>m.forms.includes(c.from))&&l.members.some(m=>m.id===c.with)),c.with+' lives on the same map')
})

test('the 3D pets know every skill of the 2D list',()=>{
  const other:Record<string,Slot>={'Ho Oh':'Ho-Oh','Mega Heatran':'Heatran','Kyurem White':'White Kyurem','Kyurem Black':'Black Kyurem','Hoopa Unbound':'Hoopa',
    'Mega Zygarde Complete':'Mega Zygarde','Necrozma Normal':'Necrozma','Necrozma Dawn':'Necrozma Dawn Wings','Necrozma Dusk':'Necrozma Dusk Mane','Necrozma Ultra':'Ultra Necrozma',
    'Eternatus Eternamax':'Eternamax Eternatus','Zacian Crowned':'Zacian','Zamazenta Crowned':'Zamazenta'}
  const text=readFileSync('docs/SPARK-SKILLS.md','utf8').split(/^### /m).slice(1)
  let checked=0
  for(const part of text){
    const title=part.match(/^(.*) \(\d+\)/)![1],slot=other[title]??title as Slot
    if(title==='Terapagos Stellar')continue // There is no model of it.
    assert.ok(slots.includes(slot),title)
    const skills=part.split('\n')[2].split(' · ').map(s=>s.split(' [')[0].trim().replace("'",'’'))
    assert.deepEqual([...LEARNED[slot]].map(s=>s.replace("'",'’')).sort(),skills.sort(),title)
    checked+=skills.length
  }
  assert.ok(checked>180,'checked '+checked)
  for(const slot of slots)for(const name of LEARNED[slot])assert.ok(MOVES[name],slot+' has no choreography for '+name)
})

test('every move draws sound shapes from start to finish for the smallest and the largest user',()=>{
  for(const [name,move] of Object.entries(MOVES)){
    assert.ok(TINT[move.kind]&&move.ms>=600&&move.ms<=4200,name+' '+move.ms)
    for(const [k,foe] of [[.62,2.8],[2.8,.62]]){
      const vfx=new Vfx()
      let shapes=0
      for(let i=0;i<=40;i++){
        const p=i/40,age=p*move.ms/1000
        const cast:Cast={...stage(vfx) as unknown as Cast,from:[0,2,.6],body:[0,2,0],to:move.self?[0,2,0]:[7,1.5,3],k,foe,p,t:0,age,seed:3}
        vfx.begin(5+age);move.fly(cast);shapes+=sound(vfx,name)
        if(move.hit){vfx.begin(9+age);move.hit({...cast,p:1,t:p});shapes+=sound(vfx,name+' (hit)')}
      }
      assert.ok(shapes>40,name+' shows next to nothing: '+shapes)
    }
  }
})

test('every transformation and awakening draws sound shapes',()=>{
  for(const size of [.55,5.5]){
    const vfx=new Vfx(),base={...stage(vfx) as unknown as Cast,at:[1,3,1] as [number,number,number],foot:[1,0,1] as [number,number,number],size,seed:7}
    for(const c of CHANGES)for(const back of [false,true]){
      let shapes=0
      for(let i=0;i<=40;i++){vfx.begin(i/9);perform({...base,p:i/40,age:i/9,back,host:c.with?[6,2,2]:undefined,hostSize:c.with?2:undefined},c);shapes+=sound(vfx,c.to)}
      assert.ok(shapes>40,c.to+' '+shapes)
    }
    for(const [name,a] of Object.entries(AWAKENINGS)){
      let shapes=0
      for(let i=0;i<=40;i++){vfx.begin(i/3);awaken({...base,p:i/40,age:i/2.7,back:false},a);shapes+=sound(vfx,name)}
      assert.ok(shapes>40,name+' '+shapes)
    }
  }
})

test('forms change by themselves on every map, partners come back and the show stays bounded',()=>{
  for(const [i,l] of LINEUPS.entries()){
    const world=new World(seeded(i+20),false,l.members,l.gen),seen=new Set<string>(),awake=new Set<string>(),order=l.members.map(m=>m.id).sort()
    world.evolves=true
    let last='',absorbed=0,returned=0,crowd=order.length
    const forms=l.members.flatMap(m=>m.forms),still=l.members.filter(m=>m.forms.length===1).map(m=>m.forms[0])
    const complete=()=>forms.every(f=>seen.has(f))&&still.every(f=>awake.has(f))&&(!absorbed||returned>0)
    // At least five minutes, then until everything was seen.
    for(let k=0;k<20*60*45&&(k<20*60*5||k%200||!complete());k++){
      world.advance(50)
      const {effects,creatures}=world
      if(creatures.length<crowd)absorbed++
      if(creatures.length>crowd)returned++
      crowd=creatures.length
      if(effects.size>MAX_SPARKS||effects.sparkCount>MAX_SPARKS)assert.fail('sparks grew without bound')
      if(k%7===0)sound(effects.vfx,l.label)
      for(const c of creatures){
        seen.add(c.species.name);if(c.aura)awake.add(c.species.name)
        if(![...c.origin,...c.center,c.shown].every(Number.isFinite))assert.fail(c.name+' is nowhere')
        if(!c.hold&&!c.leaping&&!c.canStand(c.position[0],c.position[2]))assert.fail(c.name+' stands at '+c.position)
        // A strike may carry it off, but it always comes home.
        if(Math.hypot(...c.lunge)>40)assert.fail(c.name+' flew away')
        assert.ok(c.forms.includes(c.species.name as Slot))
      }
      if(new Set(creatures.map(c=>c.id)).size!==creatures.length)assert.fail('a pet appears twice')
      if(world.morph)last=world.morph.to
    }
    for(const m of l.members)for(const f of m.forms)assert.ok(seen.has(f),l.label+' never showed '+f+' ('+[...seen]+', last '+last+')')
    for(const m of l.members)if(m.forms.length===1)assert.ok(awake.has(m.forms[0]),m.forms[0]+' never awoke')
    if(CHANGES.some(c=>c.with&&order.includes(c.with))){
      assert.ok(absorbed>0&&returned>0&&absorbed-returned<=1,'partners return: '+absorbed+' '+returned)
      assert.equal(crowd,order.length-(absorbed-returned))
    }else assert.deepEqual(world.creatures.map(c=>c.id).sort(),order)
  }
})

test('a form whose model is missing or still loading is never taken',()=>{
  const world=new World(seeded(5),false,lineup(1).members,1)
  world.evolves=true;world.ready=form=>form!=='Mega Mewtwo X'
  const seen=new Set<string>()
  for(let k=0;k<20*60*6;k++){world.advance(50);for(const c of world.creatures)seen.add(c.species.name)}
  assert.deepEqual([...seen].sort(),['Mega Mewtwo Y','Mewtwo'])
})

test('strikes reach the target and every pet returns to where it stood',()=>{
  const world=new World(seeded(12),false,lineup(8).members,8),near=new Map<string,number>()
  for(let k=0;k<30*60*8;k++){
    world.advance(1000/30)
    for(const s of world.social.spells){
      const user=world.find(s.owner),foe=world.find(s.aim),name=user?.species.moves[s.moveIndex??0]
      if(!user||!foe||!name||!MOVES[name].touch||MOVES[name].touch==='back'||s.age/s.duration<.9)continue
      const gap=Math.hypot(user.center[0]-foe.center[0],user.center[2]-foe.center[2])/(user.radius+foe.radius)
      near.set(name,Math.min(near.get(name)??9,gap))
    }
  }
  assert.ok(near.size>=4,[...near.keys()].join())
  for(const [name,gap] of near)assert.ok(gap<1.5,name+' stops short: '+gap)
  assert.ok(speciesOf('Zacian').moves[0]==='Behemoth Blade')
})
