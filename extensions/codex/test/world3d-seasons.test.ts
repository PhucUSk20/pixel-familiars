import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {seeded} from '../world3d/geometry'
import {World} from '../world3d/world'
import {VALLEY,placeOf} from '../world3d/regions'
import {LINEUPS} from '../world3d/evolution'
import {Ground,Seasons,SPELL,seasonOf} from '../world3d/seasons'
import {SEASONS,SEASON_CHOICES,SEASON_NAMES,SOUL_NAMES,SOUL_STYLES,LOOKS} from '../world3d/choices'
import {ACTS,JOB,actsOf} from '../world3d/trades'
import {soulOf,faceOf,lightOf} from '../world3d/souls'

const member=LINEUPS[1].members
const island=(seed:number,season:string,gen=VALLEY)=>{const world=new World(seeded(seed),false,member,gen);world.seasons.choose(season);return world}
const run=(world:World,seconds:number,each?:()=>void)=>{for(let t=0;t<seconds;t+=.05){world.advance(50);each?.()}}

test('the calendar, the year on the island and the choices of the settings agree',()=>{
  assert.deepEqual([0,2,3,5,8,10,11].map(seasonOf),['winter','spring','spring','summer','autumn','autumn','winter'])
  const year=new Seasons(()=>11);assert.equal(year.season,undefined);year.choose('calendar');assert.equal(year.season,'winter')
  year.choose('nonsense');assert.equal(year.choice,'calendar')
  year.choose('cycle');assert.deepEqual([0,1,2,3,4].map(i=>{year.clock=i*SPELL+1;return year.season}),['spring','summer','autumn','winter','spring'])
  const {properties}=JSON.parse(readFileSync(new URL('../../../package.json',import.meta.url),'utf8')).contributes.configuration
  assert.deepEqual([...properties['pixelPet.spark3dSeason'].enum].sort(),[...SEASON_CHOICES].sort());assert.deepEqual(properties['pixelPet.spark3dSpiritStyle'].enum,SOUL_STYLES)
  for(const s of SEASON_CHOICES)assert.ok(SEASON_NAMES[s]);for(const s of SOUL_STYLES)assert.ok(SOUL_NAMES[s])
})

test('in winter snow settles, a part of the water freezes and the rest stays open',()=>{
  const world=island(5,'winter');run(world,6)
  const {seasons,place}=world,{ground}=seasons
  assert.ok(seasons.snow>.8&&seasons.ice>.9&&ground!.known)
  let wet=0,iced=0
  for(let x=-place.radius;x<place.radius;x+=.7)for(let z=-place.radius;z<place.radius;z+=.7)if(place.wet(x,z)){wet++;if(seasons.iced(x,z))iced++}
  assert.ok(iced/wet>.08&&iced/wet<.8,'frozen: '+(iced/wet).toFixed(2))
  // Where the water falls it never freezes over.
  for(const m of place.mist)assert.ok(!seasons.iced(m[0],m[2]))
  // Spring melts it all.
  seasons.choose('spring');run(world,75);assert.ok(seasons.snow<.02&&seasons.ice<.05,seasons.snow+' '+seasons.ice)
})

test('feet and fires press the snow, and new snow fills the tracks',()=>{
  const ground=new Ground(placeOf(5));while(!ground.known)ground.survey(64)
  const sum=()=>{let n=0;for(let i=0;i<ground.data.length;i+=4)n+=ground.data[i];return n}
  const {version}=ground;ground.press(2,2,1.4);const full=sum();assert.ok(full>0)
  for(let i=0;i<20;i++)ground.heal(1);assert.ok(sum()<full&&sum()>0&&ground.version>version)
  for(let i=0;i<200;i++)ground.heal(1);assert.equal(sum(),0)
})

test('without a season everything is as it was painted',()=>{
  const world=island(5,'off');run(world,3)
  assert.equal(world.seasons.ground,undefined);assert.ok(SEASONS.every(s=>world.seasons.now[s]===0));assert.equal(world.seasons.flakes,0)
  for(const kind of Object.keys(ACTS) as (keyof typeof ACTS)[])assert.deepEqual(actsOf(kind),ACTS[kind])
})

test('each season gives the spirits something of its own to do, and winter has the most fires',()=>{
  const own={spring:['hanami'],summer:['sparkler','catch'],autumn:['rake','moon'],winter:['snowman','snowball','skate']} as const
  for(const season of SEASONS){
    const world=island(5,season),seen=new Set<string>(),words=new Set<string>(),{wilds}=world,{trades}=wilds;let fires=0,skating=0
    run(world,season==='winter'?150:100,()=>{
      fires=Math.max(fires,trades.fires.filter(f=>f.heat>.5).length)
      for(const t of wilds.troops){if(t.act){seen.add(t.act);words.add(wilds.say(world,t.spirits[0]))}for(const s of t.spirits){assert.ok([s.x,s.y,s.z].every(Number.isFinite));if(s.glide>.6)skating++}}
      assert.ok(trades.piles.length<60&&trades.balls.length<=24)
    })
    for(const act of own[season])assert.ok(seen.has(act),season+': nobody does '+act+' · '+[...seen])
    if(season==='winter'){assert.ok(fires>=5,'fires: '+fires);assert.ok(skating>20);assert.ok(!seen.has('farm')&&!seen.has('pick'));assert.ok(trades.piles.some(p=>p.kind==='snow'&&p.n>=1),'no snowman is ready')}
    if(season==='autumn')assert.ok(trades.piles.some(p=>p.kind==='leaves'))
    for(const w of words)assert.ok(!w.includes('undefined'),w)
  }
  for(const s of SEASONS)for(const kind of Object.keys(ACTS) as (keyof typeof ACTS)[])for(const a of actsOf(kind,s))assert.ok(JOB[a].says)
  assert.ok(!actsOf('open','winter',0).includes('snowman'))
})

test('a spirit has a light body in every style, and the viewer chooses the style',()=>{
  for(const look of LOOKS)for(let coat=0;coat<5;coat++){
    const {near,mid,far}=soulOf(look,coat,coat%4),shape=(b:typeof near)=>{for(let i=0;i<b.count*3;i++)assert.ok(Number.isFinite(b.position[i]));return b.count}
    assert.ok(shape(near)>shape(mid)&&shape(mid)>shape(far)&&far.count>0,look)
    // Light shines through a good part of it.
    let clear=0;for(let i=3;i<near.count*4;i+=4)if(near.color[i]<200)clear++
    assert.ok(clear>near.count*.4,look+' is solid');assert.ok(lightOf(look,coat).every(v=>v>=0&&v<=1));assert.ok(faceOf(look)[0].count>0)
  }
  const {wilds}=island(3,'off');wilds.dress('fox');assert.equal(wilds.lookOf({look:3}),'fox');wilds.dress('robot');assert.equal(wilds.style,'fox')
  wilds.dress('mixed');assert.equal(new Set(LOOKS.map((_,look)=>wilds.lookOf({look}))).size,LOOKS.length)
})
