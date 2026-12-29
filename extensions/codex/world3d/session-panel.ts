import {states,readEffort,type LightState,type SessionLight} from '../session-state'

const labels:Record<LightState,string>={
  working:'Working',testing:'Testing',approval:'Needs approval',completed:'Completed',failed:'Failed',idle:'Idle'
}
const marks:Record<LightState,string>={working:'●',testing:'◉',approval:'◆',completed:'✓',failed:'!',idle:'☾'}
const clean=(v:unknown)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,32):''
const validKey=(s:unknown):s is string=>typeof s==='string'&&/^[0-9a-f]{24}$/.test(s)

export function sessionRows(raw:unknown):SessionLight[]{
  if(!Array.isArray(raw))return []
  const rows:SessionLight[]=[]
  for(const item of raw.slice(0,12)){
    if(!item||typeof item!=='object')continue
    const {kind,state,number,pulse,key,model,since,ended}=item
    if(kind!=='claude'&&kind!=='codex'||!states.includes(state)||!Number.isSafeInteger(number)||number<1||number>12||
      !Number.isSafeInteger(pulse)||pulse<0||rows.some(r=>r.kind===kind&&r.number===number||validKey(key)&&r.key===key))continue
    const row:SessionLight={kind,state,number,pulse}
    if(validKey(key))row.key=key
    if(typeof model==='string'&&/^[a-z0-9][a-z0-9. -]{0,63}$/i.test(model))row.model=model
    const effort=readEffort(item.effort)
    if(effort)row.effort=effort
    if(Number.isSafeInteger(since)&&since>0){
      row.since=since
      if(Number.isSafeInteger(ended)&&ended>=since)row.ended=ended
    }
    rows.push(row)
  }
  return rows
}

export function duration(row:SessionLight,now=Date.now()){
  if(!row.since||((row.state==='failed'||row.state==='completed')&&!row.ended))return '—'
  const seconds=Math.max(0,Math.floor(((row.ended??now)-row.since)/1000))
  if(seconds<60)return seconds+'s'
  const minutes=Math.floor(seconds/60)
  return minutes<60?minutes+'m':Math.floor(minutes/60)+'h '+minutes%60+'m'
}

type Preference={name:string;pin:boolean}
const storageKey='spark-session-labels-v1'
function preferences(){
  const prefs=new Map<string,Preference>()
  try{
    const saved=JSON.parse(localStorage.getItem(storageKey)??'[]')
    if(Array.isArray(saved))for(const pair of saved.slice(-100)){
      if(Array.isArray(pair)&&validKey(pair[0]))prefs.set(pair[0],{name:clean(pair[1]?.name),pin:pair[1]?.pin===true})
    }
  }catch{ /* optional local storage */ }
  return prefs
}
export function sessionPanel(){
  const panel=document.createElement('details'),title=document.createElement('summary'),list=document.createElement('ul')
  const prefs=preferences(),clocks=new Map<HTMLElement,SessionLight>()
  panel.id='spark-sessions';panel.hidden=true
  panel.append(title,list)
  let last='',used=false,rows:SessionLight[]=[],editing='',tick=0
  title.addEventListener('click',()=>{used=true})
  const save=(key:string,pref:Preference)=>{
    prefs.delete(key)
    if(pref.name||pref.pin)prefs.set(key,pref)
    try{localStorage.setItem(storageKey,JSON.stringify([...prefs].slice(-100)))}catch{ /* in memory only */ }
  }
  const update=()=>{for(const [time,row] of clocks)time.textContent=duration(row)}
  panel.ontoggle=()=>{
    clearInterval(tick)
    if(panel.open){update();tick=window.setInterval(update,1000)}
  }
  const pinned=(r:SessionLight)=>!!(r.key&&prefs.get(r.key)?.pin)
  const render=()=>{
    const ordered=rows.slice().sort((a,b)=>Number(pinned(b))-Number(pinned(a)))
    const keep=editing?list.querySelector('li:has(input)'):null
    for(const old of Array.from(list.children))if(old!==keep)old.remove()
    clocks.clear()
    for(const [i,row] of ordered.entries()){
      const {kind,number,state,key,model,effort}=row
      const pref=key&&prefs.get(key)||{name:'',pin:false}
      const line=keep&&key===editing?keep as HTMLLIElement:document.createElement('li')
      const dot=document.createElement('i'),status=document.createElement('span'),time=document.createElement('time')
      const who=document.createElement('strong'),name=document.createElement('button'),pin=document.createElement('button'),meta=document.createElement('small')
      line.dataset.state=state;dot.textContent=marks[state];dot.setAttribute('aria-hidden','true')
      who.textContent=(kind==='claude'?'Claude ':'Codex ')+number
      status.textContent=labels[state]
      name.className='nickname';name.textContent=pref.name||'Set name';name.disabled=!key
      name.title='Rename '+who.textContent;name.setAttribute('aria-label',name.title)
      pin.textContent=pref.pin?'★':'☆';pin.className='pin';pin.disabled=!key
      pin.title=(pref.pin?'Unpin ':'Pin ')+who.textContent;pin.setAttribute('aria-label',pin.title)
      pin.setAttribute('aria-pressed',String(pref.pin))
      pin.onclick=()=>{if(key){save(key,{...pref,pin:!pref.pin});render()}}
      name.onclick=()=>{
        if(!key)return
        editing=key
        const field=document.createElement('input')
        field.value=pref.name;field.placeholder='Set name';field.maxLength=32;field.setAttribute('aria-label',name.title)
        const finish=(commit:boolean)=>{
          if(editing!==key)return
          editing=''
          if(commit)save(key,{...pref,name:clean(field.value)})
          name.textContent=prefs.get(key)?.name||'Set name'
          pref.name=prefs.get(key)?.name||''
          field.replaceWith(name)
        }
        field.onblur=()=>finish(true)
        field.onkeydown=e=>{if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();finish(e.key==='Enter');name.focus()}}
        name.replaceWith(field);field.select()
      }
      meta.textContent=[model,effort==='xhigh'?'Extra High':effort&&effort[0].toUpperCase()+effort.slice(1)].filter(Boolean).join(' ')||'—'
      meta.title=meta.textContent
      time.title=!row.since?'Start time unavailable':state==='approval'?'Waiting for approval':state==='idle'?'Idle time':row.ended?'Turn duration':'Time since turn started'
      if(line===keep){
        line.querySelector('i')!.replaceWith(dot);line.querySelector('span')!.replaceWith(status)
        line.querySelector('small')!.replaceWith(meta);line.querySelector('time')!.replaceWith(time)
      }else{
        line.append(dot,who,name,time,pin,status,meta)
        list.insertBefore(line,list.children[i]??null)
      }
      clocks.set(time,row)
    }
    if(keep&&!ordered.some(r=>r.key===editing)){editing='';keep.remove()}
    if(!keep?.isConnected)editing=''
    update()
  }
  return {panel,dispose(){panel.ontoggle=null;clearInterval(tick);panel.remove()},show(next:SessionLight[]){
    const signature=JSON.stringify(next)
    if(signature===last)return
    last=signature;rows=next
    panel.hidden=!rows.length
    if(!rows.length)panel.open=false
    else if(!used)panel.open=rows.length>1&&(panel.parentElement?.clientWidth??0)>=480&&innerHeight>=380
    const requests=rows.filter(r=>r.state==='approval').length
    // A small view shows only the star and the number.
    const words=document.createElement('span'),many=rows.length+' AI Session'+(rows.length===1?'':'s')
    words.className='words';words.textContent=' AI Session'+(rows.length===1?'':'s')
    title.replaceChildren('✦  '+rows.length,words)
    title.setAttribute('aria-label',many+(requests?', '+requests+(requests===1?' needs':' need')+' approval':''))
    title.title=many+' · Recent workspace activity · Select a name to edit it, or a star to pin it'
    if(requests){
      const badge=document.createElement('b')
      badge.textContent='◆ '+requests;badge.title='Needs approval';title.append(badge)
    }
    render()
  }}
}
