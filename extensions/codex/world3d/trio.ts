import {choose,match,trios,type Voice} from './resonance'
import type {Sanctuary} from './mystery'
import type {World} from './world'

/** Local to one apparition. Only the first successful strike commits the selection. */
export function trioPicker(){
  const panel=document.createElement('details'),title=document.createElement('summary')
  panel.id='spark-trio';panel.hidden=true
  const list=document.createElement('div'),note=document.createElement('p')
  const reset=document.createElement('button')
  reset.textContent='Auto'
  const close=document.createElement('button')
  close.textContent='Done'
  close.onclick=()=>{panel.open=false}
  panel.append(title,list,note,reset,close)
  let site:Sanctuary|undefined,preferred:string[]=[],stamp='',pets:Voice[]=[]
  const team=()=>site?.seals?site.chorus.voices:choose(pets,preferred)
  function render(){
    const selected=team(),ids=selected.map(v=>v.id),song=match(ids)
    title.textContent='✦ '+song.name+' · '+(site?.seals?site.seals+'/3':preferred.length?'Trio':'Auto')
    title.title=selected.map(v=>v.name).join(' · ')
    list.replaceChildren()
    reset.hidden=!!site?.seals
    for(const pet of site?.seals?selected:pets){
      const button=document.createElement('button')
      button.textContent=pet.name
      button.dataset.pet=pet.id
      button.setAttribute('aria-pressed',String(preferred.includes(pet.id)))
      const n=ids.indexOf(pet.id)
      if(n>=0)button.dataset.order=String(n+1)
      button.disabled=!!site?.seals||preferred.length>=3&&!preferred.includes(pet.id)
      button.onclick=()=>{
        if(site?.seals)return
        preferred=preferred.includes(pet.id)?preferred.filter(id=>id!==pet.id):[...preferred,pet.id]
        render()
      }
      list.append(button)
    }
    note.textContent=!site?.seals&&pets.length<3?'Wait for a third pet or ring now for Lantern Night.':site?.seals?'Voices chosen on the first seal.':"Pick up to three. The first seal locks the numbered trio."
    if(!site?.seals)for(const trio of trios){
      const line=document.createElement('span')
      line.textContent=trio.name+' · '+trio.ids.map(id=>id==='ho-oh'?'Ho-Oh':id[0].toUpperCase()+id.slice(1)).join(' / ')
      if(trio.key===song.key)line.className='chosen'
      note.append(line)
    }
  }
  reset.onclick=()=>{preferred=[];render()}
  const update=(world:World,hidden:boolean)=>{
    const current=world.sanctuary
    if(site!==current){site=current;preferred=[];stamp='';panel.open=false}
    const hide=hidden||!site||site.fading
    if(panel.hidden!==hide)panel.hidden=hide
    if(!site||site.fading)return
    const eligible=(c:World['creatures'][number])=>!world.tower?.cells.some(cell=>!world.tower?.end&&cell.pet===c)&&!c.passage?.out&&world.gathering?.invited(c.id)!==false
    const key=site.seals?String(site.seals):world.creatures.filter(eligible).map(c=>c.id+c.name).join('|')
    if(key===stamp)return
    stamp=key
    pets=world.creatures.filter(eligible)
    preferred=preferred.filter(id=>pets.some(p=>p.id===id))
    render()
  }
  return {panel,team,update}
}
