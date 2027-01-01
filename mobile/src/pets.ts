import {active,slots,type Slot} from '../../extensions/codex/spark-glb'
import {LINEUPS,formsOf} from '../../extensions/codex/world3d/evolution'
import {TYPE_COLOR,WEIGHTS,cardOf,catalogId,type Card} from '../../extensions/codex/world3d/lore'
import {relations} from '../../extensions/codex/world3d/bond-book'
import type {BondBook} from '../../extensions/codex/world3d/bond-book'
import {PET_CATALOG} from '../../extensions/codex/hidden-pets'
import type {Preferences} from './settings'
import {FORMS,HOMES,STORIES,TYPES,WEATHER} from './viet'
import {button,el,icon} from './dom'

export type Entry={id:string;name:string;gen:number;forms:Slot[]}
const catalog=new Map(PET_CATALOG.map(pet=>[pet.id,pet.name]))
/** Everybody this collection can show. Without models the drawn bodies stand in. */
export const everybody=(models:readonly Slot[]):Entry[]=>LINEUPS.flatMap(line=>line.members.map(member=>({
  id:member.id,gen:line.gen,forms:formsOf(member,form=>models.length?models.includes(form):active.includes(form)),
  name:member.name??catalog.get(catalogId(member.id))??member.forms[0],
}))).filter(entry=>entry.forms.length).sort((a,b)=>a.gen-b.gen)

export function portrait(form:Slot,name:string){
  const frame=el('span','portrait')
  const picture=new Image()
  picture.loading='lazy'
  picture.decoding='async'
  picture.alt=''
  picture.src='portraits/'+slots.indexOf(form)+'.webp'
  // A build without models has no pictures.
  picture.onerror=()=>{picture.remove();frame.append(el('b','',name[0]))}
  frame.append(picture)
  return frame
}
export function typeChips(types:Card['types']){
  const row=el('span','types')
  for(const type of types){
    const chip=el('span','',TYPES[type])
    chip.style.background=TYPE_COLOR[type]
    row.append(chip)
  }
  return row
}
const SIZE=(text:string)=>text.replace(/(\d)\.(\d)/g,'$1,$2').replace(' tall',' · chiều cao').replace(' long',' · chiều dài').replace('drawn at','trên đảo vẽ')

type Options={
  prefs:Preferences;models:readonly Slot[];bonds:()=>BondBook
  present:()=>{id:string;form:Slot}[]
  /** Closes the book and shows this pet from close up. */
  visit:(id:string)=>void
}
const FILTERS=['Tất cả','Đang trên đảo','Ở lại đảo','Đang ẩn'] as const

/** The collection: pictures to browse, and a page for each pet. */
export function petBook({prefs,models,bonds,present,visit}:Options){
  const all=everybody(models),root=el('div','pet-book'),list=el('div','pet-list'),page=el('article','pet-page')
  const names=new Map(all.map(entry=>[entry.id,entry.name]))
  const search=el('input'),filters=el('div','chips'),grid=el('div'),count=el('output')
  let filter:typeof FILTERS[number]='Tất cả',gen=0,open:Entry|undefined,form:Slot|undefined,place=0
  search.type='search'
  search.placeholder='Tìm pet'
  search.setAttribute('aria-label','Tìm pet')
  page.hidden=true

  const keep=button('',()=>{
    const guests=all.map(entry=>catalogId(entry.id)).filter(id=>!prefs.now.hidden.includes(id)&&!prefs.now.residents.includes(id))
    prefs.set({residents:guests.length?[...prefs.now.residents,...guests]:[]})
  })
  const showAll=button('Hiện tất cả',()=>prefs.set({hidden:[]}))
  list.append(search,filters,el('div','pet-head',count,keep,showAll),grid)
  root.append(list,page)

  function chips(){
    const gens=[...new Set(all.map(entry=>entry.gen))]
    filters.replaceChildren(
      ...FILTERS.map(name=>{
        const chip=button(name,()=>{filter=name;draw()})
        chip.setAttribute('aria-pressed',String(filter===name))
        return chip
      }),
      ...gens.map(number=>{
        const chip=button('Gen '+number,()=>{gen=gen===number?0:number;draw()})
        chip.setAttribute('aria-pressed',String(gen===number))
        return chip
      }))
  }
  function draw(){
    const left=filters.scrollLeft
    chips()
    filters.scrollLeft=left
    const {hidden,residents}=prefs.now,here=new Map(present().map(pet=>[pet.id,pet.form]))
    const term=search.value.trim().toLowerCase()
    const shown=all.filter(entry=>{
      const id=catalogId(entry.id)
      return (!gen||entry.gen===gen)&&(!term||entry.name.toLowerCase().includes(term)||entry.forms.some(name=>name.toLowerCase().includes(term)))&&
        (filter==='Tất cả'||filter==='Đang trên đảo'&&here.has(entry.id)||filter==='Ở lại đảo'&&residents.includes(id)||filter==='Đang ẩn'&&hidden.includes(id))
    })
    const away=all.filter(entry=>hidden.includes(catalogId(entry.id))).length
    count.textContent=(all.length-away)+'/'+all.length+' được hiện · '+all.filter(entry=>residents.includes(catalogId(entry.id))).length+' ở lại đảo'
    const guests=all.some(entry=>!hidden.includes(catalogId(entry.id))&&!residents.includes(catalogId(entry.id)))
    keep.textContent=guests?'Cho ở lại hết':'Cho đi lại hết'
    showAll.disabled=!hidden.length
    grid.className='pet-grid'
    grid.replaceChildren(...shown.map(entry=>{
      // Two pets that begin in the same form show what they become.
      const twin=all.some(other=>other!==entry&&other.forms[0]===entry.forms[0])
      const id=catalogId(entry.id),form=here.get(entry.id)??entry.forms[twin?entry.forms.length-1:0],card=button('',()=>show(entry),'pet-card')
      const marks=el('span','marks')
      if(here.has(entry.id))marks.append(el('i','here'))
      if(residents.includes(id))marks.append(icon('home'))
      card.append(portrait(form,entry.name),marks,el('strong','',entry.name),el('small','','Gen '+entry.gen+(entry.forms.length>1?' · '+entry.forms.length+' dạng':'')))
      card.dataset.pet=entry.id
      card.classList.toggle('away',hidden.includes(id))
      card.setAttribute('aria-label',entry.name+(hidden.includes(id)?', đang ẩn':'')+(here.has(entry.id)?', đang trên đảo':'')+(residents.includes(id)?', ở lại đảo':''))
      return card
    }))
    if(!shown.length)grid.replaceChildren(el('p','','Không có pet nào phù hợp.'))
  }
  function detail(){
    if(!open)return
    const entry=open,id=catalogId(entry.id),{hidden,residents}=prefs.now
    const here=present().find(pet=>pet.id===entry.id)
    const look=form??here?.form??entry.forms[0]
    const card=cardOf({id:entry.id,name:entry.name,forms:entry.forms,species:{name:look}})
    const facts=el('dl'),fact=(name:string,value?:string)=>{if(value)facts.append(el('dt','',name),el('dd','',value))}
    const bond=relations(bonds(),entry.id,other=>names.get(other))
    const call=(card.sky??'').replace(/^./,letter=>letter.toLowerCase())
    fact('Kích thước',SIZE(card.size))
    fact('Di chuyển',HOMES[card.home]??card.home)
    fact('Tổng chỉ số',String(WEIGHTS[look]))
    fact('Thời tiết',WEATHER[call])
    fact('Sức mạnh riêng',card.power)
    fact('Chiêu thức',card.moves.join(', '))
    fact('Kề vai',bond.near)
    fact('Đối đầu',bond.against)
    fact('Muốn phục thù',bond.avenge)
    const forms=el('div','pet-forms')
    if(entry.forms.length>1)for(const name of entry.forms){
      const chip=button('',()=>{form=name;detail()})
      chip.append(portrait(name,name),el('span','',name))
      chip.setAttribute('aria-pressed',String(name===look))
      forms.append(chip)
    }
    const away=hidden.includes(id),lives=residents.includes(id)
    const go=button('Xem trên đảo',()=>visit(entry.id),'primary')
    go.disabled=away
    const stay=button(lives?'Đang ở lại đảo':'Cho ở lại đảo',()=>prefs.set({residents:lives?residents.filter(other=>other!==id):[...residents,id]}))
    stay.prepend(icon('home'))
    stay.setAttribute('aria-pressed',String(lives))
    stay.disabled=away
    const seen=button(away?'Đang ẩn':'Được hiện',()=>prefs.set({hidden:away?hidden.filter(other=>other!==id):[...hidden,id]}))
    seen.prepend(icon('eye'))
    seen.setAttribute('aria-pressed',String(!away))
    const back=button('Bộ sưu tập',close,'back'),step=(way:number)=>()=>{open=all[(all.indexOf(entry)+way+all.length)%all.length];form=undefined;detail();top()}
    back.prepend(icon('back'))
    const before=button('',step(-1)),after=button('',step(1))
    before.append(icon('back'));before.setAttribute('aria-label','Pet trước')
    after.append(icon('next'));after.setAttribute('aria-label','Pet sau')
    const twin=all.some(other=>other!==entry&&catalogId(other.id)===id)
    page.replaceChildren(
      el('div','pet-nav',back,before,after),
      el('div','pet-hero',portrait(look,entry.name),el('div','',el('h3','',entry.name),el('small','','Gen '+entry.gen+' · '+look),typeChips(card.types),el('small','',here?'Đang có mặt trên đảo':away?'Đang ẩn khỏi đảo':'Chưa có mặt trên đảo'))),
      el('div','pet-acts',go,stay,seen),
      forms,
      el('p','',look!==entry.forms[0]&&FORMS[look]||STORIES[entry.id]),
      facts)
    if(twin)page.append(el('p','note','Hai '+(catalog.get(id)??'pet')+' dùng chung lựa chọn ẩn và ở lại.'))
  }
  const top=()=>{const body=root.closest('.sheet-body');if(body)body.scrollTop=0}
  function show(entry:Entry){
    place=root.closest('.sheet-body')?.scrollTop??0
    open=entry
    form=undefined
    list.hidden=true
    page.hidden=false
    detail()
    top()
  }
  function close(){
    open=undefined
    page.hidden=true
    list.hidden=false
    draw()
    const body=root.closest('.sheet-body')
    if(body)body.scrollTop=place
  }
  search.oninput=draw
  prefs.onChange(keys=>{
    if(!keys.some(key=>key==='hidden'||key==='residents')||!root.closest('dialog')?.open)return
    if(open)detail()
    else draw()
  })
  return {
    root,
    /** Brings the book up to date when it opens. */
    refresh(){if(open)detail();else draw()},
    /** Opens the page of one pet. */
    show(id:string){const entry=all.find(other=>other.id===id);if(entry)show(entry)},
    /** True when a page was open, so that going back closes only that. */
    back(){if(!open)return false;close();return true},
  }
}
