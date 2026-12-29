import {test} from 'node:test'
import assert from 'node:assert/strict'
import {World,type Creature} from '../world3d/world'
import {VALLEY} from '../world3d/regions'
import {seeded} from '../world3d/geometry'
import {ARENA} from '../world3d/gathering'
import {FOE,FRIEND,KEEPERS,Memory,TIES,bondBook,keyOf,noBonds,relations,tieOf} from '../world3d/bond-book'
import {landOf,nameOf} from '../world3d/bonds'
import {blank,journal} from '../spark-journal'

const all=ARENA.members,of=(...ids:string[])=>ids.map(id=>{const m=all.find(m=>m.id===id);assert.ok(m,id);return m})
const setup=(ids:string[],seed=12)=>{const w=new World(seeded(seed),false,of(...ids),VALLEY);run(w,12);return w}
const run=(w:World,seconds:number,each?:()=>void)=>{for(let i=0;i<seconds*20;i++){w.advance(50);each?.()}}
const by=(w:World,id:string)=>w.find(id) as Creature
/** Two pets stand on dry land, so far from each other. */
const place=(w:World,a:string,b:string,d=14)=>{by(w,a).position[0]=6;by(w,a).position[2]=16;by(w,b).position[0]=6+d;by(w,b).position[2]=16}

test('every story names two legends that exist, once',()=>{
  assert.equal(new Set(TIES.map(t=>keyOf(t[0],t[1]))).size,TIES.length)
  for(const id of [...TIES.flatMap(t=>[t[0],t[1]]),...KEEPERS.flat()])assert.ok(nameOf(id),id)
  const m=new Memory();assert.ok(m.heart('latias','latios')>=.9&&m.heart('groudon','kyogre')<=FOE&&m.heart('rayquaza','groudon')>0);assert.equal(m.heart('lugia','heatran'),0)
  assert.ok(m.harmed('zekrom','kyurem'));assert.ok(!m.harmed('kyurem','zekrom'))
})
test('memory counts fights, holds grudges, and never turns a story around',()=>{
  const m=new Memory();m.beat('kyogre','groudon');m.beat('groudon','kyogre');m.beat('kyogre','groudon')
  assert.deepEqual(m.score('kyogre','groudon'),[2,1]);assert.deepEqual(m.score('groudon','kyogre'),[1,2]);assert.equal(m.victor('groudon','kyogre'),'kyogre');assert.ok(m.grudge('groudon','kyogre')&&!m.grudge('kyogre','groudon'))
  for(let i=0;i<200;i++){m.feel('groudon','kyogre',.1);m.feel('latias','latios',-.1)}
  assert.ok(m.heart('groudon','kyogre')<0,'Land and sea stay rivals');assert.ok(m.heart('latias','latios')>=FRIEND,'Brother and sister stay together')
  let turns=0;for(let i=0;i<40;i++)if(m.feel('lugia','heatran',.04)==='allies')turns++;assert.equal(turns,1);m.beat('lugia','heatran');assert.ok(!m.grudge('heatran','lugia'),'Friends do not hold it against each other')
  m.feel('a','a',1);m.feel('../x','b',1);assert.ok(!Object.keys(m.book.pairs).some(k=>k.includes('/')))
})
test('bonds are kept, checked, and may be missing in an older journal',()=>{
  const m=new Memory();m.beat('kyogre','groudon');m.helped('latias','latios');m.hold('valley:garden:-12:7','xerneas');assert.ok(m.dirty)
  const kept=journal(JSON.parse(JSON.stringify({...blank(),bonds:m.book,signs:{nine:{times:2,first:1e12}}})));assert.deepEqual(kept.bonds,m.book);assert.equal(kept.signs.nine!.times,2)
  const {bonds,signs,...old}=blank();assert.deepEqual(journal(old).bonds,noBonds());assert.deepEqual(journal(old).signs,{});assert.ok(bonds&&signs)
  for(const bad of [{pairs:[],lands:{}},{pairs:{'b+a':{heart:0,wins:[0,0],aid:0}},lands:{}},{pairs:{'a+b':{heart:2,wins:[0,0],aid:0}},lands:{}},{pairs:{'a+b':{heart:0,wins:[0,-1],aid:0}},lands:{}},{pairs:{},lands:{'../x':'a'}},{pairs:{},lands:{'valley:tree:1:2':'A B'}},null])assert.throws(()=>bondBook(bad))
  for(const bad of [{other:{times:1,first:1}},{nine:{times:0,first:1}},{nine:{times:1,first:-1}},[]])assert.throws(()=>journal({...blank(),signs:bad}))
  m.forget();assert.deepEqual(m.book,noBonds())
})
test('the card tells friends, enemies with their score, and open scores',()=>{
  const m=new Memory();m.beat('kyogre','groudon');const {against,avenge}=relations(m.book,'groudon',nameOf);assert.match(against,/Kyogre.* 0\u20131/);assert.match(avenge,/Kyogre/);assert.match(relations(noBonds(),'latias',nameOf).near,/Latios/);assert.equal(relations(noBonds(),'latias',()=>undefined).near,'')
})
test('friends are no targets, the harmed and the often beaten keep away, and a friend gives courage',()=>{
  const w=setup(['latias','latios','kyurem','zekrom','lugia']),{bonds}=w;place(w,'latias','latios')
  assert.ok(bonds.friends(by(w,'latias'),by(w,'latios')));assert.ok(bonds.reluctance(w,by(w,'latias'),by(w,'latios'))>3);assert.ok(bonds.eager(w,by(w,'latias'),by(w,'latios'))<.1)
  assert.ok(bonds.fears(w,by(w,'zekrom'),by(w,'kyurem')));assert.ok(!bonds.fears(w,by(w,'kyurem'),by(w,'zekrom')))
  for(let i=0;i<4;i++)bonds.memory.beat('lugia','kyurem');assert.ok(bonds.fears(w,by(w,'kyurem'),by(w,'lugia')))
  for(let i=0;i<40;i++)bonds.memory.feel('latias','kyurem',.05);place(w,'latias','kyurem',6);assert.ok(!bonds.fears(w,by(w,'kyurem'),by(w,'lugia')))
  bonds.on=false;assert.equal(bonds.reluctance(w,by(w,'latias'),by(w,'latios')),0);assert.equal(bonds.eager(w,by(w,'latias'),by(w,'latios')),1);assert.ok(!bonds.fears(w,by(w,'zekrom'),by(w,'kyurem')))
})
test('a friend that is near shields the one who is about to be hit',()=>{
  const w=setup(['latias','latios','heatran']),{bonds}=w;for(const c of w.creatures)c.passage=undefined
  place(w,'latias','latios',9);w.clash=undefined;for(const a of w.social.actors.values())Object.assign(a,{state:'roam',next:w.social.clock+99999})
  if(!w.idle(by(w,'latias')))run(w,8,()=>place(w,'latias','latios',9))
  bonds.shield(w,by(w,'heatran'),by(w,'latios'),1.2);assert.equal(bonds.wards.length,1);assert.match(bonds.line(w)!,/Latias.* shields .*Latios/)
  assert.equal(bonds.softens('latias'),1);assert.equal(bonds.softens('latios'),.3);assert.equal(bonds.softens('latios'),1,'It holds once');const was=bonds.memory.bond('latias','latios').aid
  run(w,3);assert.equal(bonds.wards.length,0);assert.equal(bonds.memory.bond('latias','latios').aid,was+1)
  bonds.shield(w,by(w,'heatran'),by(w,'latios'),1.2);assert.equal(bonds.wards.length,0,'Not again so soon')
})
test('rayquaza calms land and sea, in most of their fights',()=>{
  let calmed=0,fights=0
  for(const seed of [1,2,3,4,5,6]){
    const w=setup(['groudon','kyogre','rayquaza'],seed);w.duels=true;for(const c of w.creatures)c.hold=false
    const ray=by(w,'rayquaza');for(let i=0;i<600&&!w.clash;i++){place(w,'groudon','kyogre',16);w.advance(50);if(!w.clash&&w.idle(by(w,'groudon'))&&w.idle(by(w,'kyogre')))w.meet(by(w,'groudon'),by(w,'kyogre'))}
    if(!w.clash)continue
    fights++;run(w,9,()=>{if(/comes between/.test(w.bonds.line(w)??''))calmed|=1<<seed});assert.ok(ray.center.every(Number.isFinite))
  }
  assert.ok(fights>=4,'fights '+fights);assert.ok(calmed,'At least one of '+fights+' ends in peace')
})
test('a long evening: they remember, claim ground of their own, and nothing gets stuck',()=>{
  const w=setup(['groudon','kyogre','xerneas','yveltal','latias','latios','zacian'],4);w.duels=true;const said=new Set<string>()
  run(w,320,()=>{const l=w.bonds.line(w);if(l)said.add(l)});const {pairs,lands}=w.bonds.memory.book
  assert.ok(said.size>=4,[...said].join(' | '));assert.ok(Object.values(pairs).some(b=>b.wins[0]+b.wins[1]>0));assert.ok(Object.keys(lands).length>0);assert.deepEqual(bondBook(JSON.parse(JSON.stringify(w.bonds.memory.book))),w.bonds.memory.book)
  const places=new Set(w.haunts.list.map(h=>landOf(w,h)));assert.ok(Object.keys(lands).every(k=>places.has(k)));assert.ok(w.bonds.lights.length<12&&w.bonds.wards.length<3)
  assert.equal(tieOf('latias','latios')?.[2],'kin');assert.ok(w.bonds.memory.heart('latias','latios')>=FRIEND)
})
