/** Makes an element with a text, a class and children. Text is never read as HTML. */
export function el<K extends keyof HTMLElementTagNameMap>(tag:K,name='',...inside:(string|Node|undefined)[]):HTMLElementTagNameMap[K]{
  const item=document.createElement(tag)
  if(name)item.className=name
  item.append(...inside.filter(part=>part!==undefined))
  return item
}
export function button(text:string,act:()=>void,name=''){
  const item=el('button',name,text)
  item.type='button'
  item.onclick=act
  return item
}
const shapes={
  home:'M4 11 12 4l8 7v9h-5.5v-6h-5v6H4z',eye:'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6',
  back:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',close:'M6 6l12 12M18 6L6 18',
  pets:'M6 17c0-2 4-6 6-6s6 4 6 6c0 5-4 2-6 2s-6 3-6-2ZM4 9a1.5 2 0 1 0 .1 0M9 4a1.5 2 0 1 0 .1 0M15 4a1.5 2 0 1 0 .1 0M20 9a1.5 2 0 1 0 .1 0',
  world:'M2 19 10 5l8 14H2Zm12-7 3-5 6 12h-5M7 11l3 2 3-2',spirits:'M5 20V10a7 7 0 0 1 14 0v10l-4-3-3 3-3-3-4 3ZM10 10v2m4-2v2',
  audio:'M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4',activity:'M2 12h5l3-9 4 18 3-9h5',system:'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z',
}
export type Icon=keyof typeof shapes
export function icon(name:Icon){
  const space='http://www.w3.org/2000/svg',svg=document.createElementNS(space,'svg'),path=document.createElementNS(space,'path')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  path.setAttribute('d',shapes[name])
  svg.append(path)
  return svg
}
