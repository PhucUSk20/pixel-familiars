import {test} from 'node:test'
import assert from 'node:assert/strict'
import {News} from '../../../mobile/src/news'
import {RANGES,readSettings} from '../../../mobile/src/settings'
import {BELL,CHANNEL,DISASTER,FEAST,FORMS,GRAPHICS,HOMES,MODE,RUIN,SEASON,SIGN,SOUL,STORIES,TYPES} from '../../../mobile/src/viet'
import {LINEUPS} from '../world3d/evolution'
import {SEASON_CHOICES,SOUL_STYLES} from '../world3d/choices'
import {channelKeys} from '../spark-mix'
import {typesOf} from '../world3d/lore'
import {modes} from '../world3d/graphics'
import {quietMood} from '../work-mood'
import type {SessionLight} from '../session-state'

const row=(kind:'codex'|'claude',number:number,state:SessionLight['state'],pulse=0)=>({kind,number,state,pulse,key:kind+number}) as SessionLight
const work=(finished:number,...sessions:SessionLight[])=>({...quietMood(),finished,rung:true,sessions})

test('the phone tells once which session is done, waits or failed',()=>{
  const news=new News(),say=(mood:ReturnType<typeof work>)=>news.hear(mood).map(n=>n.kind+':'+n.text)
  assert.deepEqual(say(work(4,row('claude',1,'approval'))),[])
  assert.deepEqual(say(work(5,row('claude',1,'completed',1),row('codex',2,'working'))),['done:Claude 1 đã xong task'])
  assert.deepEqual(say(work(5,row('claude',1,'completed',1),row('codex',2,'working'))),[])
  assert.deepEqual(say(work(5,row('codex',2,'approval'))),['approval:Codex 2 đang chờ bạn duyệt'])
  assert.deepEqual(say(work(6)),['done:AI đã xong task'])
  // VS Code was restarted.
  assert.deepEqual(say(work(0)),[])
  news.forget()
  assert.deepEqual(say(work(9)),[])
})

test('saved settings are checked before they are used',()=>{
  const usual=readSettings(undefined)
  assert.deepEqual(readSettings('broken'),usual)
  assert.equal(usual.background,false)
  const read=readSettings({size:9999,aura:50,season:'lava',style:'<b>',glitter:'yes',mix:{volume:30,water:-4},hidden:['rayquaza',7],residents:['rayquaza','mewtwo']})
  assert.deepEqual([read.size,read.aura,read.season,read.style,read.glitter,read.mix.volume,read.mix.water],
    [usual.size,50,usual.season,usual.style,usual.glitter,30,usual.mix.water])
  assert.ok(!read.residents.some(id=>read.hidden.includes(id)))
  assert.deepEqual(readSettings(JSON.parse(JSON.stringify(read))),read)
  for(const [least,most,step] of Object.values(RANGES))assert.equal((most-least)%step,0)
})

test('every pet, form and choice has its Vietnamese words',()=>{
  const has=(table:object,keys:readonly string[])=>assert.deepEqual(keys.filter(key=>!(key in table)||!(table as Record<string,unknown>)[key]),[])
  const members=LINEUPS.flatMap(line=>line.members),forms=members.flatMap(m=>[...m.forms,...(m.spare?[m.spare]:[])])
  has(TYPES,[...new Set(forms.flatMap(form=>typesOf(form)))])
  has(STORIES,members.map(m=>m.id))
  has(SEASON,SEASON_CHOICES)
  has(SOUL,SOUL_STYLES)
  has(CHANNEL,channelKeys)
  has(GRAPHICS,modes)
  for(const table of [BELL,DISASTER,FEAST,FORMS,HOMES,MODE,RUIN,SIGN])assert.ok(Object.values(table).every(Boolean))
})
