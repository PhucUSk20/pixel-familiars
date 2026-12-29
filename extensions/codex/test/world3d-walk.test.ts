import {test} from 'node:test'
import assert from 'node:assert/strict'
import {seeded} from '../world3d/geometry'
import {ahead,orthographic,perspective,project,type Vec3} from '../world3d/gl'
import {ARENA,CROWD,shuffled} from '../world3d/gathering'
import {VALLEY} from '../world3d/regions'
import {World} from '../world3d/world'
import {EYES,Hero,REST,type Steer} from '../world3d/hero'
import {Solids} from '../world3d/solids'
import {round,stepAt,turnAt} from '../world3d/altar'
import {adventOf,herald} from '../world3d/advents'
import {HANDED,type Palm} from '../world3d/palm'
import {rideable} from '../world3d/ride'
import {speciesOf} from '../world3d/creatures'
import {RETIRED,slots,type Slot} from '../spark-glb'
import {FLAT,Stroll} from '../world3d/stroll'
import {LINEUPS} from '../world3d/evolution'
import type {Shot} from '../world3d/director'

const DT=1/30,start:Shot={at:[0,2,0],half:20,yaw:.72,pitch:.54},go=(more:Partial<Steer>={}):Steer=>({ahead:1,side:0,run:true,lift:false,...more})
const island=(seed:number,gen=VALLEY)=>{
  const random=seeded(seed),shared=gen===VALLEY||gen===0,world=new World(random,false,shared?shuffled(ARENA.members,random).slice(0,3):LINEUPS.find(l=>l.gen===gen)!.members,gen)
  if(shared)world.open(ARENA.members)
  return {world,random}
}

test('a very long lens shows what the still camera shows, and a short one makes far things small',()=>{
  const toward:Vec3=[.55,.5,.67],at:Vec3=[3,2,-4],flat=orthographic(toward,at,18,12,90),long=perspective(toward,at,18,12,FLAT,90),near=perspective([0,0,1],[0,0,0],6,4,1,90)
  for(const p of [[3,2,-4],[20,1,6],[-30,5,-20]] as Vec3[]){const a=project(flat.matrix,p),b=project(long.matrix,p);assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<.02,`${a} ${b}`)}
  assert.ok(Math.abs(project(near.matrix,[3,0,0])[0]-.5)<1e-6);assert.ok(Math.abs(project(near.matrix,[3,0,-6])[0]-.25)<1e-6)
  assert.ok(ahead(near.matrix,[0,0,9])<0);assert.ok(Math.abs(project(near.matrix,[0,0,9])[0])>1,'behind the lens is not in the picture')
})

for(const gen of [VALLEY,0,1,2,3,4,5,6,7,8,9])test('the traveller goes all over map '+gen+' and never falls off it, gets stuck or jerks',()=>{
  const {world,random}=island(5,gen),{hero,place}=world,cells=new Set<string>();let old=[hero.x,hero.y,hero.z],view=0,still=0
  assert.ok(!place.wet(hero.x,hero.z)&&place.footing(hero.x,hero.z,.4),'it begins on dry land')
  for(let t=0,n=0;t<300;t+=DT,n++){
    if(n%150===0)view=Math.atan2(hero.x,hero.z)+(random()-.5)*(Math.hypot(hero.x,hero.z)>place.radius*.6?1.6:6)
    // Mostly on foot; for some seconds of every half minute under the umbrella.
    hero.update(world,DT,go({lift:t%30>25}),view)
    const now=[hero.x,hero.y,hero.z],side=Math.hypot(now[0]-old[0],now[2]-old[2])
    assert.ok(now.every(Number.isFinite));assert.ok(side<.5&&Math.abs(now[1]-old[1])<.75,`${t.toFixed(1)} s: ${old} → ${now}`)
    assert.ok(Math.hypot(hero.x,hero.z)<place.radius*1.45&&hero.y>-3&&hero.y<34,`${t.toFixed(1)} s: ${now}`)
    still=side<.004&&hero.ground?still+DT:0;assert.ok(still<10.2,`stuck at ${now}`)
    if(hero.ground)cells.add(Math.round(hero.x/6)+','+Math.round(hero.z/6))
    old=now
  }
  assert.ok(cells.size>place.radius*.9,'only '+cells.size+' places')
  // Out over the edge the air carries it, and lets it come home.
  Object.assign(hero,{x:place.radius*1.05,z:0,y:6,ground:false})
  for(let t=0;t<40;t+=DT)hero.update(world,DT)
  assert.ok(hero.y>-1,'it does not fall');hero.update(world,DT)
})

test('it swims, jumps, and flies up to a floating island',()=>{
  const {world}=island(3),{hero,place}=world,[x,z]=place.settle(0,0,(u,v)=>place.water(u,v)<-3)
  Object.assign(hero,{x,z,y:place.surface(x,z)+2,ground:false})
  for(let t=0;t<3;t+=DT)hero.update(world,DT)
  assert.ok(hero.swims);assert.ok(hero.y<place.surface(x,z)-.5&&hero.eyes[1]>place.surface(x,z)+.2,'the eyes stay above the water')
  const isle=place.isles[0],angle=Math.atan2(isle.x,isle.z);assert.ok(isle)
  hero.settle(0,0);const dry=hero.y;hero.update(world,DT,go({ahead:0,lift:true}));let top=0;for(let t=0;t<.5;t+=DT){hero.update(world,DT);top=Math.max(top,hero.y-dry)}
  assert.ok(top>.5&&top<2,'a jump of '+top)
  Object.assign(hero,{x:isle.x-Math.sin(angle)*(isle.r+5),z:isle.z-Math.cos(angle)*(isle.r+5),ground:false,y:isle.y+3})
  for(let t=0;t<30&&!(hero.ground&&place.isleAt(hero.x,hero.z));t+=DT){const to=Math.atan2(isle.x-hero.x,isle.z-hero.z),there=Math.hypot(isle.x-hero.x,isle.z-hero.z)<3;hero.update(world,DT,go({ahead:there?0:1,run:false,lift:!there&&hero.y<isle.y+3}),to+Math.PI)}
  assert.ok(hero.ground&&place.isleAt(hero.x,hero.z)===isle&&hero.y>isle.y-1,'it stands on the island')
})

test('the camera glides into the eyes of the traveller and back without a jerk',()=>{
  const {world}=island(8),stroll=new Stroll(start,world.hero)
  let old:Vec3|undefined,speed=0
  const eye=(s:Shot):Vec3=>{const d=s.half/s.lens!;return [s.at[0]+Math.sin(s.yaw)*Math.cos(s.pitch)*d,s.at[1]+Math.sin(s.pitch)*d,s.at[2]+Math.cos(s.yaw)*Math.cos(s.pitch)*d]}
  for(let t=0;t<9;t+=DT){
    if(t>3)stroll.steer={ahead:1,side:0,run:false,lift:false}
    if(t>6)stroll.back=4
    const s=stroll.update(world,DT,1.4),now=s.at
    if(old){const v=Math.hypot(...now.map((n,i)=>n-old![i]))/DT/s.half;assert.ok(Math.abs(v-speed)<(t>6?1.3:.45),`${t.toFixed(2)} s: ${speed} → ${v}`);speed=v}
    old=[...now]
    if(t>2.6&&t<3)assert.ok(Math.hypot(...eye(s).map((n,i)=>n-world.hero.eyes[i]))<.1&&stroll.inside,'it looks through the eyes')
  }
  assert.ok(!stroll.inside);stroll.release(start)
  for(let t=0;t<3;t+=DT)stroll.update(world,DT,1.4)
  assert.ok(stroll.done);for(const [i,v] of start.at.entries())assert.ok(Math.abs(stroll.shot.at[i]-v)<1e-6)
})

test('the pets leave the picture and spread over the whole map while the viewer walks',()=>{
  const {world}=island(11),view=orthographic([.5,.5,.6],world.place.region.home.length?[world.place.region.home[0],0,world.place.region.home[1]]:[0,0,0],9,9,90)
  world.frame={at:p=>project(view.matrix,p),half:9,tall:9,yaw:.72,rise:.6}
  for(let t=0;t<30;t+=DT)world.advance(DT*1000)
  const near=()=>Math.min(...world.creatures.filter(c=>!c.passage).map(c=>Math.hypot(c.position[0]-world.hero.x,c.position[2]-world.hero.z)))
  const spread=()=>{const c=world.creatures.map(c=>c.position),n=c.length;let sum=0,k=0;for(let i=0;i<n;i++)for(let j=0;j<i;j++){sum+=Math.hypot(c[i][0]-c[j][0],c[i][2]-c[j][2]);k++}return sum/k}
  const close=spread();world.frame=undefined;world.roam(true)
  let wide=0,n=0,met=0;for(let t=0;t<60;t+=DT){world.advance(DT*1000);if(t>25){wide+=spread();n++;if(near()<28)met++}}
  assert.ok(met/n>.6,'somebody is near '+(met/n).toFixed(2)+' of the time')
  assert.ok(wide/n>close*1.5&&wide/n>20,`from ${close.toFixed(1)} to ${(wide/n).toFixed(1)}`)
})

// ---- With the shapes that are drawn: walls, roofs, bridges and the mountain of the altar ----
/** A map with everything solid that the scene makes from the drawn triangles. */
const built=(seed:number,gen:number,party?:Slot[])=>{
  const world=new World(seeded(seed),false,party?.map(speciesOf),gen),{place}=world,{land,props}=place.build()
  const raw=(b:typeof land)=>b.attributes().attributes.map(a=>a.data),[p,n,,s]=raw(land),[q,m,,t]=raw(props)
  place.solids=new Solids(q as Float32Array,m as Int8Array,t as Uint8Array,place);place.earth=new Solids(p as Float32Array,n as Int8Array,s as Uint8Array,place)
  return world
}
const upTo=(world:World)=>{
  const {hero,place}=world,at=place.temple!,k=at.peak,way:[number,number][]=[]
  const on=(a:number,r:number)=>way.push([at.x+Math.cos(at.door+a)*r,at.z+Math.sin(at.door+a)*r])
  on(-.12,k.wide+1.9);on(-.12,k.wide+.7)
  for(let i=0;i<round(k);i++){const s=stepAt(k,i);on(turnAt(i+.5),(s.in+s.out)/2)}
  on(turnAt(round(k)+1),k.flat*.72)
  ;[hero.x,hero.z]=way[0];hero.y=hero.floor(hero.x,hero.z,99)
  let i=1,t=0
  for(;i<way.length&&t<60;t+=DT){const u=way[i][0]-hero.x,w=way[i][1]-hero.z;if(Math.hypot(u,w)<.22){i++;continue}hero.update(world,DT,go({run:false}),Math.atan2(-u,-w))}
  for(let j=0;j<20;j++)hero.update(world,DT)
  return i>=way.length
}

for(const gen of [VALLEY,0,1,2,3,4,5,6,7,8,9])test('map '+gen+' has no hole under the land, and a stair up to its altar',()=>{
  const world=built(3,gen),{place,hero}=world,ground=place.earth!,pets=world.creatures.splice(0),random=seeded(gen+1);let view=0,old:Vec3|undefined,cell='',stay=0
  for(let i=0;i<9000;i++){
    if(i%60===0)view=random()*6.3
    if(i%900===0){const a=random()*6.3,r=Math.sqrt(random())*place.radius;hero.settle(Math.cos(a)*r,Math.sin(a)*r);old=undefined}
    hero.update(world,DT,go({run:random()<.7,lift:i%900>760}),view)
    const now:Vec3=[hero.x,hero.y,hero.z],isle=place.isleAt(hero.x,hero.z),text=now.map(v=>v.toFixed(1)).join()
    assert.ok(ground.under(hero.x,hero.z,99)<=hero.y+EYES*.9||isle&&hero.y<isle.y-3,'below the land at '+text)
    if(old)assert.ok(Math.hypot(...now.map((v,j)=>v-old![j]))<=.6,'a jerk at '+text)
    old=now
    const here=Math.round(hero.x/2)+','+Math.round(hero.z/2);stay=here===cell?stay+1:0;cell=here;assert.ok(stay<400,'stuck at '+text)
  }
  assert.ok(place.temple,'it has an altar');assert.ok(upTo(world),'the stair leads to the top')
  assert.ok(Math.abs(hero.y-place.temple!.top)<.12);assert.ok(world.prayer.near(world))
  assert.ok(place.temple!.y-place.temple!.top>1,'the bell floats above the altar');world.creatures.push(...pets)
})

test('it stands on bridges, gates and roofs, and walks along them',()=>{
  const world=built(3,VALLEY),{place,hero}=world;world.creatures.length=0
  const drop=(x:number,z:number,y:number)=>{hero.settle(x,z);Object.assign(hero,{x,z,y,ground:false});for(let t=0;t<6;t+=DT)hero.update(world,DT);return hero.y}
  for(const {from,to,hump} of place.bridges){
    const x=(from[0]+to[0])/2,z=(from[2]+to[2])/2,deck=(from[1]+to[1])/2+hump
    assert.ok(Math.abs(drop(x,z,deck+3)-deck)<.5,'on the bridge: '+[hero.y,deck]);assert.ok(!hero.swims)
  }
  // Everything wide enough that is well above the land: roofs and beams.
  const {solids}=place;let high=0,held=0,walked=0;const random=seeded(4)
  for(let i=0;i<4000&&high<60;i++){
    const a=random()*6.3,r=Math.sqrt(random())*place.radius*.8,x=Math.cos(a)*r,z=Math.sin(a)*r,top=solids!.under(x,z,99),land=place.surface(x,z)
    if(top<land+1.6||top>land+9||place.isleAt(x,z)||[[.3,0],[-.3,0],[0,.3],[0,-.3]].some(([u,w])=>Math.abs(solids!.under(x+u,z+w,99)-top)>.25))continue
    high++;if(Math.abs(drop(x,z,top+1)-top)<.3)held++
    const from=[hero.x,hero.z];for(let t=0;t<.25;t+=DT)hero.update(world,DT,go({run:false}),a);if(Math.hypot(hero.x-from[0],hero.z-from[1])>.2)walked++
  }
  assert.ok(high>=40,'only '+high+' roofs');assert.ok(held>=high*.95,`${held} of ${high} carry it`);assert.ok(walked>high*.8,`${walked} of ${high} can be walked on`)
})

// ---- Riding ----
const mounted=(name:Slot,gen=0)=>{
  const world=new World(seeded(6),false,[speciesOf(name)],gen),[pet]=world.creatures,{hero}=world
  for(let t=0;t<2;t+=DT)world.advance(DT*1000)
  Object.assign(hero,{x:pet.center[0]+pet.radius*.8+1,z:pet.center[2],y:pet.position[1]});assert.equal(hero.steed(world),pet)
  assert.equal(hero.mount(world,pet),undefined)
  const run=(seconds:number,steer:Steer,view:number,check?:()=>void)=>{for(let t=0;t<seconds;t+=DT){world.advance(DT*1000);hero.update(world,DT,steer,view);check?.()}}
  return {world,pet,hero,run}
}
for(const name of ['Kyurem','Primal Groudon','Reshiram','Mega Rayquaza','Lugia','Primal Kyogre'] as Slot[])test(name+' carries its rider where the view goes, without a jerk',()=>{
  const {world,pet,hero,run}=mounted(name,name==='Primal Kyogre'?3:0),{habitat}=pet.stature
  run(2,{...REST},0);assert.ok(hero.sits>.9,'it sits')
  const from=[pet.position[0],pet.position[2]],view=Math.atan2(from[0],from[1]);let old=[...pet.position],most=0
  run(5,go(),view,()=>{
    const now=[...pet.position],step=Math.hypot(...now.map((v,i)=>v-old[i]));most=Math.max(most,step);old=now
    const {at}=pet.saddle();assert.ok(Math.hypot(hero.x-at[0],hero.z-at[2])<.05,'it stays in its seat')
  })
  assert.ok(most<.9,'a step of '+most);assert.ok(Math.hypot(pet.position[0]-from[0],pet.position[2]-from[1])>3,'it moves')
  if(habitat==='both'||habitat==='air'||habitat==='sky'){const low=pet.center[1];run(3,{...REST,lift:true},view);assert.ok(pet.center[1]>low+1.5,'it climbs from '+low+' to '+pet.center[1]);const top=pet.center[1];run(3,{...REST,sink:true},view);assert.ok(pet.center[1]<top-1,'and comes down')}
  if(habitat==='sea')assert.ok(world.place.water(pet.position[0],pet.position[2])<0,'it stays in the water')
  hero.dismount();for(let t=0;t<14;t+=DT)hero.update(world,DT);assert.ok(!hero.ride&&hero.ground&&hero.sits<.05,'it is back on its feet')
  assert.ok(world.place.within?.(hero.x,hero.z)!==undefined&&hero.y>-1)
})
test('a large pet finds its way out of tight corners under its rider',()=>{
  for(const gen of [VALLEY,0]){
    const {pet,run}=mounted('Regigigas',gen),random=seeded(9);let went=0;run(2,{...REST},0)
    for(let i=0;i<20;i++){const [x,,z]=pet.position;run(4,go({run:false}),random()*6.3);if(Math.hypot(pet.position[0]-x,pet.position[2]-z)>1.5)went++;assert.ok(pet.leaping||pet.canStand(pet.position[0],pet.position[2]),'it stands on firm ground')}
    assert.ok(went>=17,`map ${gen}: it went on ${went} of 20 times`)
  }
})
test('those who carry nobody say why, and nobody rides from afar',()=>{
  for(const name of ['Mewtwo','Calyrex Ice Rider','Eternamax Eternatus'] as Slot[]){
    const world=new World(seeded(2),false,[speciesOf(name)],0),[pet]=world.creatures
    assert.ok(world.hero.mount(world,pet)?.startsWith(pet.name));assert.ok(!world.hero.ride);assert.ok(!rideable(name))
  }
  const world=new World(seeded(2),false,[speciesOf('Dialga')],0),[pet]=world.creatures
  world.hero.x=pet.position[0]+40;assert.equal(world.hero.steed(world),undefined);assert.ok(rideable('Dialga'))
})

// ---- The prayer ----
test('a prayer rings the bell, and somebody who was away comes in glory, again and again',()=>{
  const {world}=island(4,VALLEY),{hero}=world,at=world.place.temple!,step=(n:number,check?:()=>boolean|void)=>{for(let t=0;t<n;t+=DT){world.advance(DT*1000);hero.update(world,DT);if(check?.())return true}return false}
  step(2);assert.match(world.prayer.begin(world)!,/Climb/)
  // Tests without drawn shapes have no mountain to stand on, so the top is held up here.
  const top=()=>{const a=at.door+1;Object.assign(hero,{x:at.x+Math.cos(a)*at.wide*.7,z:at.z+Math.sin(a)*at.wide*.7,y:at.top,ground:true})}
  top();const before=new Set(world.creatures.map(c=>c.id)),strokes=world.bell.strokes
  assert.equal(world.prayer.begin(world),undefined);assert.match(world.prayer.begin(world)!,/next prayer/);assert.match(world.prayer.begin(world)!,/still open/)
  let knelt=0,born:string|undefined,said=''
  step(60,()=>{top();knelt=Math.max(knelt,hero.kneels);const guest=world.creatures.find(c=>c.id===world.prayer.guest);if(guest){born??=guest.id;said=world.headline}return !!born&&!guest})
  assert.ok(knelt>.8,'it kneels');assert.equal(world.bell.strokes,strokes+1);assert.ok(born,'somebody came')
  assert.ok(!before.has(born!),'it was not here before')
  assert.ok(said.includes(adventOf(world.find(born!)!.species.name).says),said)
  // The prayer that was asked for meanwhile follows at once, and so does one after another, without a rest and without a limit.
  assert.ok(world.prayer.praying,'the next one has begun');const came=new Set([born!])
  for(let n=0;n<10;n++){let guest:string|undefined;assert.ok(step(70,()=>{top();const id=world.prayer.guest;if(id&&!came.has(id))guest=id;return !!guest&&!world.prayer.guest}),'answer '+n);came.add(guest!);world.prayer.begin(world)}
  assert.ok(world.creatures.length>CROWD+2,world.creatures.length+' are there');for(const id of came)assert.ok(world.knows(id),id+' stays')
})
test('every form has an arrival of its own story, and each can be drawn',()=>{
  const forms=slots.filter(s=>!RETIRED.includes(s)),plain=adventOf('nobody').says
  for(const form of forms)if(form!=='Terapagos Stellar')assert.notEqual(adventOf(form).says,plain,form)
  const world=new World(seeded(1),false,undefined,0)
  for(const form of forms)for(const t of [0,.7,2,3.4,3.6,4.4,5.8]){
    const {vfx,spark}=world.effects.stage;vfx.begin(t)
    herald({vfx,spark,random:()=>.5,at:[0,3,0],foot:[0,0,0],k:2,t,seed:1} as never,adventOf(form))
    if(t>.5&&t<5)assert.ok(vfx.total>0,form+' shows nothing at '+t)
    for(const [shape,n] of Object.entries(vfx.count))assert.ok(n<320,`${form}: ${n} of ${shape}`)
  }
})

// ---- Eternamax ----
test('Eternamax keeps its body level and fires from the palm of its hand',()=>{
  const world=new World(seeded(2),false,[speciesOf(HANDED),speciesOf('Primal Groudon')],0),[pet,foe]=world.creatures;let turned=0,least=1/0
  // It aims far down only at somebody who is near.
  foe.position[0]=pet.position[0]+9;foe.position[2]=pet.position[2]
  for(let t=0;t<40;t+=DT){
    pet.focus=t%8<5?foe.center:undefined
    const old:Palm={...pet.palm};world.advance(DT*1000)
    assert.ok(Math.abs(pet.look)<1e-6,'the body never bends');assert.ok(Math.abs(pet.palm.yaw-old.yaw)<.2&&Math.abs(pet.palm.pitch-old.pitch)<.2,'the hand turns softly')
    turned=Math.max(turned,Math.abs(pet.palm.pitch));least=Math.min(least,Math.hypot(...pet.muzzle.map((v,i)=>v-pet.tips!.reduce((sum,p)=>sum+p[i],0)/5)))
    assert.equal(pet.tips?.length,5)
  }
  assert.ok(turned>.3,'the hand aims');assert.ok(least<1e-6,'the light is in the palm');assert.equal(foe.tips,undefined)
})
