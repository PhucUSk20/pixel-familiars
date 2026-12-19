import {plates} from './plates'
import {previewSkill} from './skill-preview'
import {playable,skillGroups,markTag,skillTags,describeMove} from './skill-choices'
import type {RandomWorld} from './random-world'

function button(label:string,action:()=>void){
  const b=document.createElement('button')
  b.textContent=label
  b.addEventListener('click',action)
  return b
}
let lastForm='mega-rayquaza'
export function showSkills(panel:HTMLElement,world:RandomWorld,back:()=>void){
  const toolbar=document.createElement('div')
  toolbar.className='skills-tools'
  const picker=document.createElement('select')
  picker.setAttribute('aria-label','Pet form')
  for(const {generation,forms} of skillGroups){
    const group=document.createElement('optgroup')
    group.label='Gen '+generation
    for(const {form,label} of forms)group.append(new Option(label,form))
    picker.append(group)
  }
  picker.value=lastForm
  const search=document.createElement('input')
  search.type='search'
  search.placeholder='Move, type or tag'
  search.setAttribute('aria-label',search.placeholder)
  const count=document.createElement('output')
  const list=document.createElement('div')
  list.className='skills-list'
  const reset=button('Enable all',()=>save(new Set(playable(picker.value).map(m=>m.name))))
  const selected=button('Enabled',()=>{
    selected.setAttribute('aria-pressed',String(selected.getAttribute('aria-pressed')!=='true'))
    filter()
  })
  selected.setAttribute('aria-pressed','false')
  toolbar.append(button('‹ Pets',back),picker,search,selected,count,reset)
  const plate=document.createElement('select')
  plate.setAttribute('aria-label','Arceus Plate')
  plate.style.gridColumn='1 / -1'
  for(const [name,type] of plates)plate.add(new Option((type==='normal'?name:name+' Plate')+' / '+type,type))
  plate.onchange=()=>{world.skills.setPlate(plate.value);render()}
  toolbar.append(plate)
  panel.replaceChildren(toolbar,list)
  panel.scrollTop=0
  function filter(){
    const q=search.value.trim().toLowerCase()
    const enabled=selected.getAttribute('aria-pressed')==='true'
    let visible=0
    for(const row of Array.from(list.querySelectorAll<HTMLElement>('.skill-row'))){
      row.hidden=!row.textContent?.toLowerCase().includes(q)||enabled&&!row.querySelector('input')?.checked
      if(!row.hidden)visible++
    }
    empty.hidden=visible>0
  }
  const empty=document.createElement('p')
  empty.textContent='No matching moves'
  function refresh(){
    const bank=world.skills.get(picker.value)
    const names=new Set(bank.map(m=>m.name))
    count.textContent=bank.length+' / '+playable(picker.value).length+' enabled'
    reset.disabled=bank.length===playable(picker.value).length
    for(const box of Array.from(list.querySelectorAll<HTMLInputElement>('input'))){
      box.checked=names.has(box.value)
      box.disabled=box.checked&&bank.length===1
      box.title=box.disabled?'Keep at least one move enabled':''
    }
    filter()
  }
  function save(names:Set<string>){
    const ok=world.setSkills(picker.value,names)
    refresh()
    if(names.size===1)list.scrollTop=0
    if(!ok)count.textContent='Session only · save failed'
  }
  function render(){
    lastForm=picker.value
    plate.hidden=lastForm!=='arceus'
    plate.value=world.skills.plate
    list.replaceChildren()
    search.value=''
    selected.setAttribute('aria-pressed','false')
    const moves=playable(lastForm)
    for(const [index,move] of moves.entries()){
      const {name}=move
      const row=document.createElement('div')
      row.className='skill-row'
      const label=document.createElement('label')
      const box=document.createElement('input')
      box.type='checkbox';box.value=name;box.setAttribute('aria-label',name)
      box.addEventListener('change',()=>{
        const names=new Set(world.skills.get(picker.value).map(m=>m.name))
        if(box.checked)names.add(name)
        else names.delete(name)
        save(names)
      })
      const detail=document.createElement('small')
      detail.textContent=describeMove(move).replace(/^normal/,name==='Judgment'?world.skills.plate:'normal')
      const title=document.createElement('span')
      title.append(name,detail)
      const tags=skillTags(lastForm,move)
      if(tags.length){
        const badge=document.createElement('small')
        badge.className='skill-tags'
        badge.dataset.tier=tags.includes('Ultimate')?'ultimate':tags.includes('Signature')?'signature':'other'
        badge.textContent=tags.map(markTag).join(' · ')
        title.append(badge)
      }
      label.append(box,title)
      const preview=button('Preview',()=>previewSkill(panel,world,picker.value,picker.selectedOptions[0].text,index))
      preview.setAttribute('aria-label','Preview '+name)
      const only=button('Only',()=>save(new Set([name])))
      only.setAttribute('aria-label','Use only '+name)
      row.append(label,preview,only)
      list.append(row)
    }
    list.append(empty)
    refresh()
    list.scrollTop=0
  }
  picker.onchange=render
  search.oninput=()=>{filter();list.scrollTop=0}
  render()
  picker.focus()
}
