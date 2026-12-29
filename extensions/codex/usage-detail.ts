import {PARTS,type ContextDetail} from './context-detail'

/** What the drawer of the usage bar can tell. */
export type Limit={label:string;left?:number;text:string}
export type Provider={id:'claude'|'codex'|'google';name:string;context?:ContextDetail;left?:number;limits:Limit[]}
export type Machine={cpu:number|null;ram:number;used:number;total:number;own?:{cpu:number|null;bytes:number;rough?:boolean};graphics?:{cpu:number|null;bytes:number};remote?:string}

export const tokens=(n:number)=>n>=1e6?+(n/1e6).toFixed(n%1e6?2:0)+'M':n>=1e4?Math.round(n/1e3)+'k':n>=1e3?+(n/1e3).toFixed(1)+'k':String(Math.round(n))
export const memory=(bytes:number)=>bytes>=2**30?(bytes/2**30).toFixed(1)+' GB':Math.round(bytes/2**20)+' MB'
/** Small loads keep a decimal, so they never look like nothing. */
export const share=(n:number|null|undefined)=>n===null||n===undefined?'\u2014':n<9.95?n.toFixed(1)+'%':Math.round(n)+'%'

const make=<K extends keyof HTMLElementTagNameMap>(tag:K,name='',text='',into?:HTMLElement)=>{const e=document.createElement(tag);if(name)e.className=name;if(text)e.textContent=text;into?.append(e);return e}
const card=(into:HTMLElement,icon:Element|null,title:string,note:string)=>{
  const box=make('section','card','',into),head=make('header','','',box)
  if(icon)head.append(icon.cloneNode(true))
  make('strong','',title,head);make('span','',note,head)
  return box
}
const bar=(into:HTMLElement,parts:readonly (readonly [number,string,string])[],label:string,mark?:number)=>{
  const line=make('div','stack','',into);line.setAttribute('role','img');line.setAttribute('aria-label',label)
  for(const [part,color,title] of parts){const i=make('i','','',line);i.style.width=Math.max(0,Math.min(100,part))+'%';i.style.background=color;i.title=title}
  if(mark!==undefined&&mark>0&&mark<100){const m=make('b','','',line);m.style.left=mark+'%';m.title='It was compacted here the last time'}
  return line
}
function provider(into:HTMLElement,p:Provider,icon:Element|null){
  const {context:c}=p,used=c?c.used:p.left===undefined?undefined:100-p.left
  const box=card(into,icon,p.name+(c?.model?' \u00b7 '+c.model:''),c?tokens(c.used)+' of '+tokens(c.window)+' tokens \u00b7 '+share(c.used*100/c.window):used===undefined?'':share(used)+' of the context used')
  if(c){
    const of=(n:number)=>n*100/c.window
    bar(box,c.parts.map(([k,n])=>[of(n),PARTS[k][1],PARTS[k][0]+' \u00b7 '+tokens(n)] as const),p.name+' context: '+c.parts.map(([k,n])=>PARTS[k][0]+' '+tokens(n)).join(', '),c.packedAt?of(c.packedAt):undefined)
    const list=make('ul','parts','',box)
    for(const [name,n,color] of [...c.parts.map(([k,n])=>[PARTS[k][0],n,PARTS[k][1]] as const),['Free',Math.max(0,c.window-c.used),''] as const]){
      const row=make('li','','',list),dot=make('i','','',row);if(color)dot.style.background=color
      make('span','',name,row);make('b','',tokens(n),row);make('small','',share(of(n)),row)
    }
    const facts=[c.packedAt?'Compacted '+c.packed+'\u00d7, last at '+tokens(c.packedAt):'',c.cached&&c.used?share(Math.min(100,c.cached*100/c.used))+' from cache':'',c.output?tokens(c.output)+' tokens written':'',c.turns?c.turns+(c.turns===1?' turn':' turns'):'',c.tools?c.tools+(c.tools===1?' tool call':' tool calls'):''].filter(Boolean)
    if(facts.length)make('p','',facts.join(' \u00b7 '),box)
    if(c.estimated)list.title='The total is exact. The parts are measured by the length of the text.'
  }else if(used!==undefined)bar(box,[[used,'#72baff','Used']],p.name+' context used: '+share(used))
  else make('p','','No conversation in this folder yet',box)
  for(const l of p.limits){
    const row=make('div','limit','',box);make('span','',l.label,row)
    bar(row,l.left===undefined?[]:[[l.left,l.left<=20?'#ff8a80':'#54c4a5',l.label+' left']],l.label+' left: '+share(l.left))
    make('b','',l.left===undefined?'\u2014':Math.round(l.left)+'% left',row);make('small','',l.text,row)
  }
}
function machine(into:HTMLElement,m:Machine){
  const box=card(into,null,m.remote?'Remote host':'This computer',memory(m.used)+' of '+memory(m.total)),table=make('div','loads','',box)
  const row=(name:string,color:string,cpu:number|null,bytes:number,title:string,rough='')=>{
    const label=make('span','',name,table);label.title=title
    for(const [part,text] of [[cpu??0,rough+share(cpu)],[bytes*100/m.total,rough+share(bytes*100/m.total)+' \u00b7 '+memory(bytes).replace(' ','\u00a0')]] as const){const cell=make('div','','',table);cell.title=title;make('b','',text,cell);bar(cell,[[part,color,name]],name+' '+text)}
  }
  make('span','',' ',table);make('small','','CPU',table);make('small','','RAM',table)
  row('Everything','#6eafff',m.cpu,m.used,'All programs together')
  if(m.own)row('Spark','#ffb86b',m.own.cpu,m.own.bytes,m.own.rough?'What the page of Spark can measure of itself. The real load is a little higher':'The process that runs the island and its pets',m.own.rough?'\u2248':'')
  if(m.graphics)row('VS Code graphics','#b69cff',m.graphics.cpu,m.graphics.bytes,'Draws all of VS Code. The island is a part of it, and VS Code does not tell how large a part')
  if(!m.own&&!m.remote)make('p','','Measuring what Spark takes\u2026',box)
}
/** The drawer above the usage bar. It is filled again whenever something changes, and only while it is open. */
export function usageDetail(){
  const box=document.createElement('div');box.id='spark-detail';box.hidden=true;box.tabIndex=0
  box.setAttribute('role','region');box.setAttribute('aria-label','Details of the usage')
  let last=''
  // In a panel of its own each assistant has a box that stays, so it can be scrolled while the figures change. The rest goes under the usage.
  const cards=(label:string)=>{const e=make('div','spark-cards');e.setAttribute('role','region');e.setAttribute('aria-label',label);return e}
  const panes={claude:cards('Context of Claude'),codex:cards('Context of Codex')},rest=cards('Details of the usage')
  panes.claude.tabIndex=panes.codex.tabIndex=0
  const view={box,panes,rest,apart:false,
    show(providers:readonly Provider[],load:Machine|undefined,again=false){
      if(box.hidden&&!view.apart)return
      const key=JSON.stringify([providers,load,view.apart]);if(key===last&&!again)return
      last=key;const at=box.scrollTop,inner=make('div','cards')
      const icon=(p:Provider)=>document.querySelector(`.quota-provider[data-provider=${p.id}] .quota-provider-icon`)
      if(view.apart)for(const p of providers)if(p.id!=='google'){const own=make('div','cards');provider(own,p,icon(p));panes[p.id].replaceChildren(own)}
      for(const p of providers)if(!view.apart||p.id==='google'&&(p.context||p.left!==undefined))provider(inner,p,icon(p))
      if(load)machine(inner,load)
      if(view.apart){rest.replaceChildren(inner);return}
      box.replaceChildren(inner);box.scrollTop=at
    }}
  return view
}
