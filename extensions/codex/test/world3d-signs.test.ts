import {test} from 'node:test'
import assert from 'node:assert/strict'
import {World} from '../world3d/world'
import {VALLEY} from '../world3d/regions'
import {seeded} from '../world3d/geometry'
import {ARENA} from '../world3d/gathering'
import {ODDS,SIGNS,SIGN_NAMES,type SignKind} from '../world3d/choices'
import {Sign,type Sequel} from '../world3d/sign'
import {FIRST,LOOK,PATIENCE,chance,signs} from '../world3d/signs'
import {VFX_LIMIT} from '../world3d/vfx'

const all=ARENA.members,of=(...ids:string[])=>ids.map(id=>{const m=all.find(m=>m.id===id);assert.ok(m,id);return m})
const setup=(party=all.slice(0,5),seed=12)=>new World(seeded(seed),false,party,VALLEY)
const run=(w:World,seconds:number,each?:()=>void)=>{for(let i=0;i<seconds*10;i++){w.advance(100);each?.()}}
const begin=(w:World,kind:SignKind)=>w.sign=new Sign(kind)
/** Every number that goes to the graphics card is a number, and nothing exceeds its room there. */
const sound=(s:Sign,w:World)=>[...s.sky(w),...s.place].every(Number.isFinite)&&[s.vfx,s.back].every(v=>(Object.keys(v.count) as (keyof typeof v.count)[]).every(k=>{for(let i=0;i<v.count[k]*20;i++)if(!Number.isFinite(v.data[k][i]))return false;return v.count[k]<VFX_LIMIT}))

for(const kind of SIGNS)test(SIGN_NAMES[kind].name+' tells its story and is gone without a trace',()=>{
  const w=setup();run(w,4)
  const stones=w.place.obstacles.length,ids=w.creatures.map(c=>c.id),sizes=w.creatures.map(c=>c.height),s=begin(w,kind),acts:string[]=[],lines=new Set<string>();let most=0,shown=0,go=0
  for(let i=0;i<1100&&w.sign;i++){
    w.advance(100);if(!w.sign)break
    if(acts.at(-1)!==s.act)acts.push(s.act)
    lines.add(s.line);const sky=s.sky(w)
    if(i%5===0)assert.ok(sound(s,w),'numbers at '+s.t);assert.ok(sky[1]>=0&&sky[1]<=1&&sky[2]>=0&&sky[2]<=1.001,'sky at '+s.t+': '+sky)
    most=Math.max(most,s.vfx.count.card+s.back.count.card+s.vfx.count.pipe+s.back.count.pipe);shown=Math.max(shown,sky[1]);go=Math.max(go,sky[2])
    assert.ok(w.creatures.every(p=>p.center.every(Number.isFinite)))
  }
  assert.ok(!w.sign,'It ends by itself');assert.ok(s.t>55&&s.t<90,'about a minute: '+s.t);assert.ok(shown>.99)
  assert.ok(acts.length>=4&&lines.size>=4&&most>15,acts+' '+lines.size+' '+most);if(kind!=='souls')assert.ok(go>.99);assert.ok(s.sounds.length<200)
  assert.equal(w.place.obstacles.length,stones);assert.deepEqual(w.creatures.map(c=>c.id),ids);assert.deepEqual(w.creatures.map(c=>c.height),sizes);assert.ok(w.creatures.every(c=>!w.social.suspended.has(c.id)))
})
for(const kind of SIGNS)test(SIGN_NAMES[kind].name+' ends well when it is sent away, with one pet, and with pets that leave',()=>{
  const well=(w:World,s:Sign,most:number)=>{let n=0;while(w.sign&&n++<most*10){w.advance(100);if(n%7===0)assert.ok(sound(s,w),kind+' at '+s.t)}assert.ok(!w.sign,kind+' after '+n/10+' s')}
  // The clock of a sign may be moved: what it has not told until then, it leaves out or tells at once.
  for(const at of [1,24,47]){const w=setup(all.slice(0,3));run(w,1);const s=begin(w,kind);if(at>1)run(w,1);s.t=at;run(w,1);s.leave();s.leave();assert.ok(s.left);well(w,s,20)}
  const one=setup(all.slice(0,1));run(one,1);well(one,begin(one,kind),90)
  const w=setup(all.slice(0,3));run(w,1);const b=begin(w,kind);b.t=30;run(w,3);w.creatures.splice(0,3);well(w,b,60)
})
test('the eclipse is complete in the middle, and the ninth world comes last',()=>{
  const w=setup(),s=begin(w,'totality'),off=()=>Math.abs(s.sky(w)[2]-.5);while(s.t<20)w.advance(50);assert.ok(off()>.01);while(s.t<31)w.advance(50);assert.ok(off()<.002);while(s.t<50)w.advance(50);assert.ok(off()>.1)
  const v=setup(),n=begin(v,'nine');let before=0;while(n.t<30){v.advance(50);const [, ,go]=n.sky(v);assert.ok(go>=before);before=go}assert.equal(before,1)
})
test('under the red moon they fight sooner, and nobody waits for it to end',()=>{
  const w=setup();run(w,2);const s=begin(w,'bloodmoon'),[a,b]=w.creatures,calm=w.bonds.eager(w,a,b);while(s.t<20)w.advance(100)
  assert.ok(s.wrath&&!s.active);assert.equal(w.bonds.eager(w,a,b)/calm>=2.9,true)
  assert.ok(begin(w,'nine').active)
})
test('what a sign brings with it follows who is here',()=>{
  const next=(kind:SignKind,...ids:string[])=>{const {kind:what,...rest}=new Sign(kind).sequel(setup(of(...ids)));return [what,...Object.values(rest)].join(' ')}
  assert.deepEqual([next('souls','groudon'),next('bloodmoon','groudon'),next('totality','groudon'),next('twins','groudon'),next('lastday','groudon')],['ruin tree','ruin tomb','ruin stars','ruin gate','ancient'])
  assert.deepEqual([next('nine','arceus'),next('nine','groudon'),next('rent','giratina','palkia'),next('rent','palkia'),next('rent','groudon')],['disaster genesis','ruin court','disaster mirror','disaster space','ruin gate'])
})
test('the rarer a sign, the longer one waits for it, and its own legends bring it closer',()=>{
  assert.ok(ODDS.Rare>ODDS['Very rare']&&ODDS['Very rare']>ODDS.Legendary&&ODDS.Legendary>ODDS.Mythic)
  const none=()=>false,sum=SIGNS.reduce((n,k)=>n+chance(k,()=>true),0);assert.ok(sum<.2,'Even with all legends here most looks find nothing: '+sum)
  for(const k of SIGNS)assert.equal(Math.round(chance(k,()=>true)/chance(k,none)),3)
  // An island watched for a thousand hours: how many hours lie between two signs of a kind?
  const random=seeded(5),seen:Record<string,number>={};for(let i=0;i<1000*3600/LOOK;i++){let luck=random();for(const k of SIGNS){luck-=chance(k,none);if(luck<0){seen[k]=(seen[k]??0)+1;break}}}
  assert.ok(seen.souls>130&&seen.souls<280,'souls '+seen.souls);assert.ok((seen.lastday??0)<20)
})
test('signs come by luck, wait for a quiet Valley, and call what follows',()=>{
  let w=setup(all.slice(0,4)),luck=1;const said:string[]=[],seen:string[]=[],follows:Sequel[]=[];let ready=false
  const sky=signs(()=>w,s=>said.push(s),{seen:k=>seen.push(k),follow:n=>{follows.push(n);return ready}})
  const update=(busy:boolean)=>{const own=w as {random:()=>number},{random}=w;own.random=()=>luck;sky.update(w,busy);own.random=random}
  const at=(time:number,busy=false)=>{for(const a of w.social.actors.values())if(a.state==='roam')a.next=w.social.clock+9000;w.time=time;w.advance(50);update(busy)}
  /** Its name only: a failed comparison would print a whole world. */
  const now=():string|undefined=>w.sign?.kind
  run(w,3);luck=0;at(FIRST-5);assert.equal(now(),undefined,'Not at once');luck=1;at(FIRST+1);assert.equal(now(),undefined,'No luck');luck=0;at(FIRST+LOOK-10);assert.equal(now(),undefined)
  at(FIRST+LOOK+3,true);assert.equal(now(),undefined,'Not while the viewer does something else')
  for(let t=1;t<200&&!now();t++)at(FIRST+LOOK+3+t);assert.equal(now(),'souls')
  assert.equal(sky.call('nine'),'busy');const s=w.sign!;luck=0;while(now()){w.advance(100);update(false)}
  assert.ok(s.over);assert.deepEqual(seen,['souls'],'It counts once');assert.ok(said.includes(s.kind==='souls'?'A rain of soul stars':''));assert.equal(sky.waiting,'ruin')
  luck=1;at(w.time+5);at(w.time+2);assert.equal(follows.length,2,'Asked again until it can begin');ready=true;at(w.time+2);at(w.time+2);assert.equal(follows.length,3);assert.equal(sky.waiting,undefined)
  // By hand, and sent away: it does not count and brings nothing.
  for(const c of w.creatures)c.hold=false
  for(let i=0;i<120&&w.creatures.some(c=>c.passage);i++)at(w.time+1)
  const answer=sky.call('lastday');assert.ok(['begins','coming'].includes(answer),answer);for(let i=0;i<50&&!now();i++)at(w.time+1);assert.equal(now(),'lastday')
  sky.allow(false);run(w,20);assert.equal(now(),undefined);sky.update(w,false);assert.deepEqual(seen,['souls']);assert.equal(sky.waiting,undefined)
  luck=0;at(w.time+LOOK*2);assert.equal(now(),undefined,'Switched off, none comes')
  w.creatures[0].hold=true;assert.equal(sky.call('twins'),'coming');w.creatures[0].hold=true;at(w.time+PATIENCE+2);assert.equal(now(),undefined);assert.match(said.at(-1)!,/did not come/)
  // Another map, and reduced motion.
  w=setup(all.slice(0,3));sky.allow(true);luck=0;at(5);assert.equal(now(),undefined);w.skies.still=true;assert.equal(sky.call('souls'),'still')
})
