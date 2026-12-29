import {test} from 'node:test'
import assert from 'node:assert/strict'
import {World} from '../world3d/world'
import {VALLEY} from '../world3d/regions'
import {seeded} from '../world3d/geometry'
import {ARENA} from '../world3d/gathering'
import {RUINS,type RuinKind} from '../world3d/choices'
import {type Ruin} from '../world3d/ruin'
import {EVERY,FIRST,PATIENCE,raise,ruins} from '../world3d/ruins'
import {Court} from '../world3d/ruin-court'
import {WEIGHTS,weightOf} from '../world3d/lore'
import {CHAINS,Tomb} from '../world3d/ruin-tomb'
import {Observatory,RINGS,figure,joined} from '../world3d/ruin-stars'
import {Tree} from '../world3d/ruin-tree'

const setup=(count=5,seed=12)=>new World(seeded(seed),false,ARENA.members.slice(0,count),VALLEY)
const run=(w:World,seconds:number,each?:()=>void)=>{for(let i=0;i<seconds*10;i++){w.advance(100);each?.()}}
const begin=<T extends Ruin=Ruin>(w:World,kind:RuinKind)=>w.ruin=raise(w,kind) as T

test('the court weighs true base stats and leans to the heavier side',()=>{
  assert.ok(Object.values(WEIGHTS).every(v=>v>=450&&v<=1125));assert.equal(WEIGHTS['Eternamax Eternatus'],1125)
  const few=setup(3);run(few,2);assert.equal(new Court(few).pairs.length,3,'Three pets meet each other')
  for(const seed of [3,8,21]){
    const w=setup(6,seed);run(w,4);const c=begin<Court>(w,'court'),said:string[]=[];assert.equal(c.pairs.length,3);assert.equal(new Set(c.pairs.flat()).size,6);let lifted=0,last=-1
    while(w.ruin){
      w.advance(100);if(said.at(-1)!==c.line)said.push(c.line);const {round}=c
      lifted=Math.max(lifted,...w.creatures.filter(p=>c.pairs.flat().includes(p.id)).map(p=>p.lunge[1]))
      if(round&&round.s>8&&round.s<9.6&&round.i!==last){
        const [a,b]=c.pairs[round.i].map(id=>weightOf(w.find(id)!));last=round.i
        if(a!==b)assert.equal(Math.sign(c.lean),Math.sign(b-a),a+' against '+b+': '+c.lean);else assert.ok(Math.abs(c.lean)<.06,'level: '+c.lean)
      }
    }
    assert.equal(last,2);c.verdicts.forEach((v,i)=>{const [a,b]=v.weights;assert.equal(v.heavier,a===b?undefined:c.pairs[i][a>b?0:1])})
    assert.ok(lifted>3,'They stand on the pans: '+lifted);assert.ok(said.some(s=>/weighs more|level/.test(s)));assert.ok(said.some(s=>/carries the most weight/.test(s)))
  }
})
test('five to eight chains of the tomb break, never the ninth, and all hold again before it goes',()=>{
  for(const seed of [1,2,5,9]){
    const w=setup(4,seed);run(w,3);const r=begin<Tomb>(w,'tomb');let most=0,open=0;assert.ok(r.breaks.length>=5&&r.breaks.length<=8);assert.equal(new Set(r.breaks.map(b=>b.chain)).size,r.breaks.length)
    while(w.ruin){
      w.advance(50);most=Math.max(most,r.broken);open=Math.max(open,r.gape);if(r.t<36)assert.ok(r.gape<.3,'The lid only trembles: '+r.gape)
      for(const c of r.chains)for(let i=0;i+1<c.points.length;i++)if(i!==c.cut)assert.ok(Math.hypot(...c.points[i].map((v,k)=>v-c.points[i+1][k]))<3.2,'A chain does not stretch')
      if(r.t>52&&r.t<53){assert.equal(r.broken,0);assert.ok(r.gape<.05)}
    }
    assert.equal(r.chains.length,CHAINS);assert.equal(most,r.breaks.length);assert.ok(open>.95)
  }
})
test('the observatory knows five figures, and its rings run through the stars of the pets',()=>{
  const names=(points:[number,number][])=>figure(points).name,ring=(n:number,r:number):[number,number][]=>Array.from({length:n},(_,i)=>[r*Math.cos(i/n*Math.PI*2),r*Math.sin(i/n*Math.PI*2)])
  assert.equal(names([[1,1]]),'The Lone Star');assert.equal(names([[1,1],[9,3]]),'The Twin Stars');assert.equal(names(ring(5,4)),'The Hearth');assert.equal(names(ring(6,20)),'The Crown')
  assert.equal(names([[-30,1],[-12,-1],[3,1],[16,0],[31,-1]]),'The Serpent');assert.equal(names([[-24,8],[-21,3],[-26,2],[22,-4],[25,-9]]),'The Twin Camps');assert.equal(names([[0,0],[25,4],[-12,20],[9,-27],[-22,-9],[14,24]]),'The Wide Sky')
  assert.equal(joined(ring(7,9)).length,6);assert.equal(figure(ring(6,20)).lines.length,6)
  for(const seed of [12,4,30,7,19]){
    const w=setup(5,seed);run(w,4);const r=begin<Observatory>(w,'stars');while(r.t<20)w.advance(50)
    const stars=[...r.stars.values()];assert.equal(stars.length,w.creatures.length);assert.equal(r.normals.length,RINGS.length)
    r.normals.forEach((n,i)=>{const near=stars.filter(s=>Math.abs(s[0]*n[0]+s[1]*n[1]+s[2]*n[2])<.12).length;assert.ok(near>=2,'ring '+i+' passes '+near)})
    while(r.t<47)w.advance(50);assert.ok(r.reading&&r.normals.every(n=>Math.abs(n[1]*.46+n[2]*.89)>.97),'In the end they stand in one line')
  }
})
test('roots of the World Tree stay on the land and go around what stands there',()=>{
  for(const seed of [2,4,7]){
    const w=setup(5,seed);run(w,3);const r=begin<Tree>(w,'tree');assert.ok(r.roots.filter(p=>p.length>8).length>=9,'long roots: '+r.roots.map(p=>p.length))
    for(const path of r.roots)for(const [x,y,z] of path.slice(3)){
      assert.ok(Math.hypot(x,z)<w.place.rim(Math.atan2(z,x)));assert.equal(y,w.place.surface(x,z));assert.ok(w.place.obstacles.every(o=>o.aloft||o.isle||Math.hypot(o.x-x,o.z-z)>o.r+.5))
    }
  }
})
test('ruins stand all over the picture in a narrow panel and in a wide one, never twice in a row at one place',()=>{
  for(const [half,tall] of [[20.8,32.5],[43,48],[72,40]]){
    const w=setup(3,31);run(w,2);w.frame={...w.frame,half,tall,yaw:.72} as never
    const seen=(r:Ruin):[number,number]=>{const [x,y,z]=r.at,s=Math.sin(.72),c=Math.cos(.72);return [x*c-z*s,y*.866-(x*s+z*c)*.5]},room=Math.min(51,33*half/tall),spots=new Map<RuinKind,Set<string>>();let last:[number,number]|undefined
    for(let i=0;i<100;i++){
      const kind=RUINS[(i*2)%5],p=seen(raise(w,kind)),d=last?Math.hypot(p[0]-last[0],p[1]-last[1]):99;assert.ok(d>8,kind+' is '+d.toFixed(1)+' from the last one at '+half)
      assert.ok(Math.abs(p[0])<room-5,kind+' is in the picture: '+p[0]+' of '+room);last=p;spots.set(kind,(spots.get(kind)??new Set()).add(p.map(v=>v.toFixed(0)).join()))
    }
    for(const [kind,set] of spots)assert.ok(set.size>=(kind==='tree'?2:4),kind+' has '+set.size+' places at '+half)
  }
})
test('ruins come by themselves, one after the other, and wait for a quiet Valley',()=>{
  const w=setup(4),said:string[]=[],lost=ruins(()=>w,s=>said.push(s)),kinds:string[]=[],now=():Ruin|undefined=>w.ruin
  /** The clock may jump: the stories themselves are played in the other file. */
  const at=(time:number,busy=false)=>{for(const a of w.social.actors.values())if(a.state==='roam')a.next=w.social.clock+9000;w.time=time;w.advance(50);lost.update(w,busy)}
  run(w,2);for(let t=10;t<FIRST-1;t+=30){at(t);assert.equal(now(),undefined)}
  at(FIRST+1,true);assert.equal(now(),undefined,'Not while the viewer does something else')
  const quiet=(from:number)=>{for(let t=from;t<from+120&&!now();t+=1)at(t);assert.ok(now(),'after '+from);return now()!}
  kinds.push(quiet(FIRST+2).kind);assert.equal(lost.call('gate'),'busy')
  while(kinds.length<5){const was=w.time;now()!.finish(w);w.ruin=undefined;at(was+EVERY-90);assert.equal(now(),undefined);kinds.push(quiet(was+EVERY).kind)}
  assert.deepEqual([...kinds].sort(),[...RUINS].sort(),'All five before one comes again')
  w.ruin!.finish(w);w.ruin=undefined;at(w.time+1)
  for(const c of w.creatures)c.hold=false
  assert.equal(lost.call('tree'),'begins');at(w.time);assert.ok(said.length);lost.allow(false);run(w,24);assert.equal(now(),undefined,'Switched off, it leaves')
  at(w.time+EVERY*2);at(w.time+30);assert.equal(now(),undefined,'Switched off, none comes')
  w.creatures[0].hold=true;assert.equal(lost.call('stars'),'coming');assert.equal(lost.call('gate'),'busy');at(w.time+PATIENCE+2);w.creatures[0].hold=true;at(w.time+1)
  assert.equal(now(),undefined);assert.equal(lost.waiting,undefined);assert.match(said.at(-1)!,/did not come/)
})
