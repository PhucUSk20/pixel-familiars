import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ArenaLife } from '../arena-life'

test('autonomous pets roam, start unscripted fights on their own and resume life without manual tasks', () => {
  let seed = 42
  const life = new ArenaLife(() => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 })
  life.sunMoon.nextVisit=life.creation.nextVisit=life.arceus.nextVisit=life.avian.nextVisit=life.unova.nextVisit=life.kalos.nextVisit=life.galar.nextVisit=life.necrozma.nextVisit=Infinity
  const rayActions = new Set(), groundActions = new Set(), states = new Set(), pairs = new Set<string>()
  let movedRay = false, movedGround = false, previous = life.state, returns = 0, fights = 0
  for (let time = 0; time < 600000; time += 50) {
    life.advance(50)
    states.add(life.state); rayActions.add(life.ray.action); groundActions.add(life.groudon.action)
    for (const cast of life.free.casts) pairs.add(`${cast.caster}>${cast.target}`)
    movedRay ||= Math.abs(life.ray.x - 16) > 20; movedGround ||= Math.abs(life.groudon.x - 224) > 20
    assert.ok(life.ray.x >= 4 && life.ray.x <= life.width - 196)
    assert.ok(life.groudon.x >= life.groundMin && life.groudon.x <= life.groundMax)
    assert.ok(life.kyogre.x >= -40 && life.kyogre.x <= life.swimMax)
    if (previous !== 'skirmish' && life.state === 'skirmish') fights++
    if (previous === 'skirmish' && life.state === 'roam') returns++
    previous = life.state
  }
  assert.ok(movedRay && movedGround)
  assert.ok(!states.has('approach') && !states.has('duel'), 'Auto no longer stages scripted duels')
  assert.ok(fights >= 5 && returns >= 5)
  assert.ok(pairs.size >= 5, `many different pairs interact (${[...pairs].join(' ')})`)
  assert.ok(rayActions.has('fly') && rayActions.has('pulse'))
  assert.ok(!rayActions.has('dash'), 'Auto keeps to ranged moves')
  assert.ok(groundActions.has('walk') && ['burst','blades','eruption'].filter(action => groundActions.has(action)).length >= 2)
  assert.ok(life.free.stats.rests > 0 && life.free.stats.greets + life.free.stats.plays > 0)
})

test('rest stops travel; manual battle stages from current positions and free mode cancels it', () => {
  const life = new ArenaLife(() => .4)
  life.advance(4000)
  life.select('rest')
  const x = [life.ray.x, life.groudon.x]
  life.advance(20000)
  assert.deepEqual([life.ray.x, life.groudon.x], x)
  assert.equal(life.ray.action, 'sleep'); assert.equal(life.groudon.action, 'sleep')
  life.select('duel')
  assert.deepEqual([life.ray.x, life.groudon.x], x, 'no teleport when changing modes')
  for (let i = 0; i < 1200 && life.state !== 'duel'; i++) life.advance(50)
  assert.equal(life.state, 'duel')
  life.select('play'); assert.equal(life.state, 'roam')
  const clock = life.clock; life.advance(NaN); life.advance(-1); assert.equal(life.clock, clock)
})


test('wide arena expands flight and keeps Groudon on land across resizes', () => {
  let seed = 17
  const life = new ArenaLife(() => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 })
  // Resident range only: no visitor takes their attention.
  for (const visit of [life.sunMoon, life.creation, life.arceus, life.unova, life.kalos, life.galar, life.avian]) visit.nextVisit = Infinity
  life.resize(1600)
  let maxRayX = 0, maxGroundX = 0, minY = Infinity, maxY = -Infinity
  for (let i = 0; i < 24000; i++) {
    life.advance(50)
    maxRayX = Math.max(maxRayX, life.ray.x); maxGroundX = Math.max(maxGroundX, life.groudon.x)
    minY = Math.min(minY, life.ray.y); maxY = Math.max(maxY, life.ray.y)
    assert.ok(life.groudon.x >= life.groundMin && life.groudon.x <= (life.state==='divine'?life.width-212:life.groundMax))
    assert.ok(Math.abs(life.groudon.y - 44) <= 6, 'Groudon stays in its narrow ground lane')
  }
  assert.ok(maxRayX > 480 && maxGroundX > 800)
  assert.ok(maxY - minY > 40, 'flight changes altitude substantially')
  for (const width of [480, 1000, 480]) {
    life.resize(width)
    assert.ok(life.groudon.x >= life.groundMin && life.groudon.x <= (life.state==='divine'?life.width-212:life.groundMax))
    assert.ok(life.ray.x >= (life.state==='divine'?-24:4) && life.ray.x <= width - 196)
  }
})

test('Kyogre stays in the sea, moves independently and fights different partners in free mode', () => {
  let seed = 7
  const life = new ArenaLife(() => { seed = (seed*1664525+1013904223) >>> 0; return seed/2**32 })
  life.sunMoon.nextVisit=life.avian.nextVisit=life.creation.nextVisit=life.arceus.nextVisit=life.unova.nextVisit=life.kalos.nextVisit=life.galar.nextVisit=life.necrozma.nextVisit=Infinity
  const actions = new Set(), partners = new Set()
  let moved = false
  for (let i = 0; i < 18000; i++) {
    if (i === 7000) life.resize(1000)
    if (i === 13000) life.resize(480)
    life.advance(50)
    assert.ok(life.kyogre.x >= -40 && life.kyogre.x <= life.swimMax)
    actions.add(life.kyogre.action)
    moved ||= Math.abs(life.kyogre.x+15)>15
    for (const cast of life.free.casts) if (cast.caster === 'kyogre') partners.add(cast.target)
  }
  assert.ok(moved && actions.has('swim') && actions.has('pulse'))
  assert.ok(partners.size >= 2, 'Kyogre picks its own opponents')
  life.select('rest'); const x = life.kyogre.x; life.advance(15000)
  assert.equal(life.kyogre.action,'sleep'); assert.equal(life.kyogre.x,x)
})

test('enlarged panorama pets are no more crowded on screen than the authored stage', () => {
  // Share of pet pairs that overlap deeply on screen, measured in drawn sizes.
  const crowding = (spread: number, width: number): number => {
    let seed = 7, crowded = 0, pairs = 0
    const life = new ArenaLife(() => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 })
    for (const visit of [life.sunMoon, life.creation, life.arceus, life.unova, life.kalos, life.galar, life.avian, life.necrozma]) visit.nextVisit = Infinity
    life.resize(width); life.spread = spread; life.select('play')
    for (let i = 0; i < 100; i++) life.advance(50)
    life.summonRider(); life.summonKalos(); life.summonGalar()
    for (let i = 0; i < 2400; i++) {
      life.advance(50)
      if (i < 600 || i % 20) continue
      const xs = Object.values((life as unknown as { freeWorld(): { centers: Record<string, { x: number }> } }).freeWorld().centers).map(at => at.x)
      for (let a = 0; a < xs.length; a++) for (let b = a + 1; b < xs.length; b++) { pairs++; if (Math.abs(xs[a] - xs[b]) / spread < 45) crowded++ }
    }
    return crowded / pairs
  }
  const authored = crowding(1, 1719), enlarged = crowding(4, 8000)
  assert.ok(enlarged <= authored + .01, `pets drawn four times larger keep their room (${(authored * 100).toFixed(1)}% -> ${(enlarged * 100).toFixed(1)}%)`)
})
