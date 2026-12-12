/** Run with node --import tsx tools/codex/arena-catalog.mjs after importing the data. */
import {writeFile} from 'node:fs/promises'
import {FORM_DATA} from '../../extensions/codex/arena-move-data.ts'
import {islandMoves} from '../../extensions/codex/island-skills.ts'
import {recordedArt} from '../../extensions/codex/arena-repertoire.ts'

const safe=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const pretty=s=>safe(s.replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase()))
const forms=Object.keys(FORM_DATA).sort()
const rows=forms.map(form=>{
  const {id,abilities,moves}=FORM_DATA[form]
  const bank=islandMoves(form)
  const effects=new Set(moves.map(m=>recordedArt(m).art))
  const list=bank.map(m=>{
    const sprite=form.endsWith('-origin')&&['Spacial Rend','Roar of Time','Shadow Force'].includes(m.name)
    const kind=sprite?'sprite':!effects.has(m.art)||['Ice Burn','Freeze Shock','Fusion Bolt','Fusion Flare','Nihil Light','Thousand Arrows','Thousand Waves','Prismatic Laser','Photon Geyser','Swift','Ice Beam','Thunderbolt','Flamethrower','Hyper Beam','Shadow Claw','Protect','Blizzard','Uproar','Confusion','Luster Purge','Hydro Pump','Aura Sphere','Shadow Ball','Flash Cannon'].includes(m.name)?'art':'shared'
    return '<li class="'+kind+'">'+safe(m.name)+'</li>'
  }).join('')
  return '<section><h2>'+pretty(form)+' <small>'+bank.length+' chiêu</small></h2><p><a href="https://pokeapi.co/api/v2/pokemon/'+id+'/">PokéAPI #'+id+'</a> · '+(abilities.map(pretty).join(' / ')||'Chưa có dữ liệu nội tại')+'</p><ul>'+list+'</ul></section>'
}).join('')
await writeFile('dist/arena-catalog.html',`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Spark Arena · Danh sách chiêu</title>
<style>body{margin:auto;max-width:1050px;background:#10212a;color:#e4eee9;font:16px/1.55 system-ui;padding:3vw}section{border-top:1px solid #385260;padding:16px 0}h2{margin-bottom:0}small,p{color:#afc5ca}small{font-size:14px}a{color:#8ccbf5}input{position:sticky;top:8px;width:100%;box-sizing:border-box;padding:14px;background:#203c47;color:white;font:inherit;border:1px solid #729ea6;border-radius:8px}ul{display:flex;flex-wrap:wrap;gap:6px;padding:0;list-style:none}li,span{padding:3px 8px;border-radius:5px;background:#263d49}li[hidden],section[hidden]{display:none}.art{color:#72e9d2;background:#16433e}.sprite{color:#ffdf88;background:#564326}</style>
<h1>Spark Arena · ${forms.length} dạng</h1>
<p>Danh sách cho Shrine và Random gộp nhiều phiên bản game. Các nội tại ghi theo dữ liệu nguồn, một số mới chỉ có tên. Mỗi dạng có liên kết đến dữ liệu gốc.</p>
<p><span class="sprite">Khung tung chiêu riêng</span> <span class="art">Hiệu ứng dựng theo chiêu</span> <span>Hiệu ứng dùng chung</span></p>
<input type="search" aria-label="Tìm theo pet hoặc chiêu" placeholder="Tìm pet hoặc chiêu, ví dụ Kyurem hoặc Shadow Ball">
${rows}
<script>document.querySelector('input').oninput=e=>{const q=e.target.value.trim().toLowerCase();for(const s of document.querySelectorAll('section')){const all=s.querySelector('h2').textContent.toLowerCase().includes(q);let any=false;for(const item of s.querySelectorAll('li')){item.hidden=!all&&!item.textContent.toLowerCase().includes(q);any=any||!item.hidden}s.hidden=!any}}</script></html>`)
