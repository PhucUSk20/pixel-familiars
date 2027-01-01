import {arenaHudState,arenaUsageRows} from '../../extensions/codex/arena-hud'
import {PARTS,type Part} from '../../extensions/codex/context-detail'
import {share,tokens,memory} from '../../extensions/codex/usage-detail'
import type {PhoneMachine,PhoneSnapshot} from '../../extensions/codex/phone-wire'
import type {SessionLight} from '../../extensions/codex/session-state'
import {duration} from '../../extensions/codex/world3d/session-panel'
import type {Preferences} from './settings'
import {STATE,sessionName} from './viet'

const labels:Record<Part,string>={
  system:'Hệ thống và bộ nhớ',summary:'Tóm tắt trước đó',prompts:'Tin nhắn của bạn',replies:'Trả lời và suy luận',
  files:'Đọc và sửa tệp',shell:'Lệnh',web:'Web',agents:'Tác nhân',mcp:'Công cụ kết nối',other:'Công cụ khác',
  images:'Hình ảnh',cached:'Đã lưu trong bộ nhớ đệm',fresh:'Đầu vào mới',reasoning:'Suy luận',answer:'Trả lời'
}
const el=(tag:string,text='',name='')=>{
  const item=document.createElement(tag)
  item.textContent=text
  item.className=name
  return item
}
function bar(parts:[number,string][],label:string){
  const line=el('div','','usage-bar')
  line.setAttribute('role','img')
  line.setAttribute('aria-label',label)
  for(const [portion,color] of parts){
    const segment=el('i')
    segment.style.background=color
    segment.style.width=Math.max(0,Math.min(100,portion))+'%'
    line.append(segment)
  }
  return line
}
function provider(data:PhoneSnapshot,id:'codex'|'claude'){
  const name=id==='codex'?'Codex':'Claude'
  const section=el('section','','usage-card')
  const context=data.detail?.[id]
  if(!context)return section
  section.append(el('h3',name+(context.model?' · '+context.model:'')))
  const {used,window,parts}=context
  const pct=(value:number)=>100*value/window
  section.append(el('h4',tokens(used)+' / '+tokens(window)+' token · '+share(pct(used))+' đã dùng'))
  const stack=bar(parts.map(([key,n])=>[pct(n),PARTS[key][1]]),name+' · '+share(pct(used))+' đã dùng')
  if(context.packedAt&&context.packedAt<window){
    const mark=el('b')
    mark.style.left=pct(context.packedAt)+'%'
    stack.append(mark)
  }
  section.append(stack)
  const lines=el('div','','usage-parts')
  function part(label:string,n:number,color:string){
    const dot=el('i')
    dot.style.background=color
    lines.append(dot,el('span',label),el('strong',tokens(n)),el('small',share(pct(n))))
  }
  for(const [key,n] of parts)part(labels[key],n,PARTS[key][1])
  part('Còn trống',Math.max(0,window-used),'#485872')
  section.append(lines)
  const facts=[]
  if(context.cached&&used&&!parts.some(([key])=>key==='cached'))facts.push('Đệm '+share(100*context.cached/used))
  if(context.output&&!parts.some(([key])=>key==='answer'))facts.push(tokens(context.output)+' token đầu ra')
  if(context.turns)facts.push(context.turns+' lượt')
  if(context.tools)facts.push(context.tools+' lần gọi công cụ')
  if(context.packed)facts.push('Nén '+context.packed+' lần'+(context.packedAt?' · lần cuối ở '+tokens(context.packedAt):''))
  if(facts.length)section.append(el('small',facts.join(' · ')))
  if(context.estimated)section.append(el('small','Tỷ lệ từng nhóm được ước tính theo độ dài nội dung.'))
  return section
}

type Sample={time:number;value:PhoneMachine}
function plot(samples:Sample[],kind:'cpu'|'ram'){
  const canvas=document.createElement('canvas')
  canvas.className='usage-plot'
  canvas.width=560
  canvas.height=100
  const ctx=canvas.getContext('2d')!
  const last=samples.at(-1)!.time
  const color=kind==='cpu'?'#77b9ff':'#58d8b4'
  ctx.strokeStyle='#ffffff18'
  for(const y of [1,50,99]){
    ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(560,y);ctx.stroke()
  }
  function line(own:boolean){
    let start=true
    ctx.beginPath()
    for(const {time,value:m} of samples){
      const amount=kind==='cpu'?(own?m.own?.cpu:m.cpu):100*(own?m.own?.bytes??NaN:m.used)/m.total
      if(amount==null||!Number.isFinite(amount)){start=true;continue}
      const x=559-(last-time)*560/60000,y=98-Math.min(100,amount)*.96
      if(start)ctx.moveTo(x,y)
      else ctx.lineTo(x,y)
      start=false
    }
    ctx.lineWidth=3
    ctx.strokeStyle=own?'#ffb86b':color
    ctx.stroke()
  }
  line(false);line(true)
  return canvas
}
function system(samples:Sample[]){
  const box=el('section','','usage-card')
  const machine=samples.at(-1)?.value
  box.setAttribute('aria-label','Tài nguyên Mac trong 60 giây gần nhất')
  if(!machine){box.append(el('small','Đang chờ dữ liệu CPU và RAM từ Mac.'));return box}
  const ram=machine.used*100/machine.total
  const graphs=el('div','','usage-graphs')
  for(const kind of ['cpu','ram'] as const){
    const graph=el('div')
    const readout=kind==='cpu'?'CPU '+share(machine.cpu):'RAM '+share(ram)
    graph.append(el('strong',readout),plot(samples,kind))
    graphs.append(graph)
  }
  box.append(graphs)
  return box
}

function resizeControls(dock:HTMLElement){
  const grip=document.querySelector<HTMLElement>('#usage-grip')!
  const config=document.querySelector<HTMLDialogElement>('#usage-config')!
  const scale=document.querySelector<HTMLInputElement>('#usage-scale')!
  const size=document.querySelector<HTMLInputElement>('#usage-size')!
  const scaleValue=document.querySelector<HTMLElement>('#scale-value')!
  const sizeValue=document.querySelector<HTMLElement>('#size-value')!
  const key=()=>document.body.classList.contains('usage-right')?'right':innerWidth>innerHeight?'bottom':'portrait'
  const read=(name:string)=>{
    try{return localStorage.getItem('spark-data-'+name)}catch{return null}
  }
  const save=(name:string,value:string)=>{
    try{localStorage.setItem('spark-data-'+name,value)}catch{/* Storage is optional. */}
  }
  function sync(){
    const right=key()==='right'
    grip.setAttribute('aria-orientation',right?'vertical':'horizontal')
    size.min=right?'21':'12'
    size.max=right?'48':'55'
    const saved=read(key())
    size.value=saved||(right?'26':dock.classList.contains('expanded')?'48':key()==='portrait'?'19':'14')
    dock.style.setProperty('--panel-size',saved?size.value+'%':'')
    sizeValue.textContent=saved?size.value+'%':'Tự động'
  }
  function applyScale(){
    dock.style.setProperty('--data-scale',String(Number(scale.value)/100))
    scaleValue.textContent=scale.value+'%'
  }
  scale.value=read('scale')||'100'
  applyScale()
  scale.oninput=()=>{save('scale',scale.value);applyScale()}
  function resize(value:number){
    size.value=String(Math.min(Number(size.max),Math.max(Number(size.min),Math.round(value))))
    save(key(),size.value)
    sync()
  }
  size.oninput=()=>resize(Number(size.value))
  document.querySelector<HTMLButtonElement>('#usage-settings')!.onclick=()=>{sync();config.showModal()}
  document.querySelector<HTMLButtonElement>('#usage-reset')!.onclick=()=>{
    save(key(),'')
    scale.value='100'
    save('scale',scale.value)
    applyScale()
    sync()
  }
  let start=0,extent=0
  grip.onpointerdown=event=>{
    grip.setPointerCapture(event.pointerId)
    const right=key()==='right'
    start=right?event.clientX:event.clientY
    extent=right?dock.offsetWidth:dock.offsetHeight
  }
  grip.onpointermove=event=>{
    if(!grip.hasPointerCapture(event.pointerId))return
    const right=key()==='right'
    resize(100*(extent+start-(right?event.clientX:event.clientY))/(right?innerWidth:innerHeight))
  }
  grip.onkeydown=event=>{
    const steps:Record<string,number>={ArrowUp:1,ArrowLeft:1,ArrowDown:-1,ArrowRight:-1}
    if(steps[event.key]){event.preventDefault();resize(Number(size.value)+steps[event.key])}
  }
  return sync
}

/** Every AI session of the window in VS Code, those that wait for the user first. */
function sessions(rows:SessionLight[]){
  const card=el('section','','usage-card usage-sessions')
  card.append(el('h3','Phiên AI'))
  const first={approval:0,failed:1,working:2,testing:2,completed:3,idle:4}
  for(const row of rows.slice().sort((a,b)=>first[a.state]-first[b.state])){
    const line=el('p')
    line.dataset.state=row.state
    line.append(el('i'),el('strong',sessionName(row)),el('span',STATE[row.state]+(row.model?' · '+row.model:'')),el('small',duration(row)))
    card.append(line)
  }
  return card
}
/** One line for the head of the panel. */
function summaryOf(data:PhoneSnapshot){
  const rows=data.work?.sessions??[]
  const waiting=rows.filter(row=>row.state==='approval').length
  const running=rows.filter(row=>row.state==='working'||row.state==='testing').length
  if(waiting)return waiting+' chờ duyệt'+(running?' · '+running+' đang chạy':'')
  if(running>1)return running+' phiên đang chạy'
  return data.busy||running?'Đang chạy':'Đã nối'
}

export function usageCharts(prefs:Preferences){
  const area=document.querySelector<HTMLElement>('#usage-detail')!
  const mini=document.querySelector<HTMLElement>('#usage')!
  const dock=document.querySelector<HTMLElement>('#usage-dock')!
  const resize=resizeControls(dock)
  const toggle=document.querySelector<HTMLButtonElement>('#usage-toggle')!
  const position=document.querySelector<HTMLButtonElement>('#usage-position')!
  const state=document.querySelector<HTMLElement>('#usage-state')!
  const mac=document.querySelector<HTMLButtonElement>('#mac')!
  let history:Sample[]=[]
  let latest:PhoneSnapshot|undefined
  let expanded:boolean|undefined
  const positionKey='spark-usage-position',hiddenKey='spark-usage-hidden'
  let away=false
  try{away=localStorage.getItem(hiddenKey)==='true'}catch{/* Storage is optional. */}
  function hide(value:boolean){
    away=value
    try{localStorage.setItem(hiddenKey,String(value))}catch{/* Storage is optional. */}
  }
  let side=false
  try{side=localStorage.getItem(positionKey)==='right'}catch{/* Storage is optional. */}
  const wide=matchMedia('(min-width:650px) and (orientation:landscape)')
  function sync(){
    const right=wide.matches&&side
    document.body.classList.toggle('usage-right',right&&!dock.hidden)
    position.hidden=!wide.matches
    position.textContent=right?'Xuống dưới':'Sang phải'
    position.setAttribute('aria-label',right?'Chuyển bảng xuống dưới':'Chuyển bảng sang phải')
    const shown=expanded??right
    area.hidden=!shown
    toggle.textContent=shown?'Thu gọn':'Chi tiết'
    toggle.setAttribute('aria-expanded',String(shown))
    dock.classList.toggle('expanded',shown)
    resize()
    mac.setAttribute('aria-expanded',String(!dock.hidden))
    render()
  }
  function render(){
    if(!latest||dock.hidden||area.hidden)return
    const rows=latest.work?.sessions??[]
    const cards=(['codex','claude'] as const).filter(id=>prefs.now[id]&&latest?.detail?.[id]).map(id=>provider(latest!,id))
    if(rows.length)cards.unshift(sessions(rows))
    const machine=history.at(-1)?.value
    if(machine&&prefs.now.system){
      const hardware=el('section','','usage-card')
      hardware.append(el('h3','Tài nguyên trên Mac'),el('small',memory(machine.used)+' / '+memory(machine.total)+' RAM'))
      if(machine.own)hardware.append(el('small','Spark · '+share(machine.own.cpu)+' CPU · '+memory(machine.own.bytes)+' RAM'))
      if(!latest.claudeEnabled)hardware.append(el('small','Bật Claude Rate Limits trong VS Code để xem quota Claude.'))
      if(machine.graphics)hardware.append(el('small','Đồ họa VS Code · '+share(machine.graphics.cpu)+' CPU · '+memory(machine.graphics.bytes)+' RAM'))
      cards.push(hardware)
    }
    const scroll=dock.scrollTop
    area.replaceChildren(...cards)
    dock.scrollTop=scroll
  }
  toggle.onclick=()=>{expanded=area.hidden;sync();dock.scrollTop=0}
  position.onclick=()=>{
    side=!side
    expanded=undefined
    try{localStorage.setItem(positionKey,side?'right':'bottom')}catch{/* Storage is optional. */}
    sync()
    dock.scrollTop=0
  }
  wide.addEventListener('change',sync)
  const charts={
    toggle(){if(latest){dock.hidden=!dock.hidden;hide(dock.hidden);sync()}},
    /** A newly paired Mac always shows its numbers. */
    reveal(){hide(false)},
    /** The numbers on screen are old while the Mac does not answer. */
    waiting(text:string){state.textContent=text;dock.classList.add('stale')},
    clear(){latest=undefined;dock.classList.remove('stale');history=[];expanded=undefined;area.replaceChildren();mini.replaceChildren();dock.hidden=true;sync()},
    show(data:PhoneSnapshot){
      if(!latest)dock.hidden=away
      latest=data
      dock.classList.remove('stale')
      const message=summaryOf(data)
      if(state.textContent!==message)state.textContent=message
      const now=Date.now()
      if(data.machine)history.push({time:now,value:data.machine})
      history=history.filter(item=>now-item.time<=60000)
      const summary=el('span','','usage-summary')
      const google=data.gemini
      const showGoogle=prefs.now.gemini&&!!google&&google.reset*1000>now&&!!(google.count||google.context!==undefined)
      summary.classList.toggle('context-complete',!!data.detail?.codex&&!!data.detail?.claude&&!showGoogle)
      const heading=el('span','','usage-short labels')
      for(const title of ['','5 giờ','Tuần','Context'])heading.append(el('span',title))
      summary.append(heading)
      for(const id of (['codex','claude'] as const).filter(id=>prefs.now[id])){
        const row=el('span','','usage-short')
        row.append(el('span',id==='codex'?'Codex':'Claude'))
        const entries=arenaUsageRows(arenaHudState(data),now).filter(entry=>entry.provider===id)
        for(const entry of entries){
          const item=el('span',share(entry.value),entry.key==='hp'&&data.detail?.[id]?'usage-context':'')
          item.append(bar([[entry.value??0,entry.key==='hp'?'#bda7fd':'#62d2bc']],entry.label))
          const seconds=data[id][entry.key==='mp'?'mpReset':'stReset']
          if(entry.reset&&seconds){
            item.append(el('small','↻ '+entry.reset.replace('reset ',''),'usage-reset'))
            item.title='Đặt lại lúc '+new Date(seconds*1000).toLocaleString('vi-VN')
          }
          row.append(item)
        }
        summary.append(row)
      }
      if(google&&showGoogle){
        const row=el('span','','usage-short')
        const remaining=Math.max(0,20-google.count)
        const daily=el('span',remaining+'/20 hôm nay','usage-day')
        daily.append(el('small','↻ '+new Date(google.reset*1000).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'}),'usage-reset'))
        daily.title='Lượt còn lại hôm nay (ước tính)'
        daily.append(bar([[remaining*5,'#62d2bc']],'Gemini còn '+remaining+' lượt hôm nay'))
        const context=el('span',share(google.context))
        context.append(bar([[google.context??0,'#bda7fd']],'Gemini context'))
        row.append(el('span','Gemini'),daily,context)
        summary.append(row)
      }
      mini.replaceChildren(...prefs.now.system?[system(history)]:[],...prefs.now.codex||prefs.now.claude||showGoogle?[summary]:[])
      sync()
    }
  }
  prefs.onChange(keys=>{if(latest&&keys.some(key=>['system','codex','claude','gemini'].includes(key)))charts.show(latest)})
  return charts
}
