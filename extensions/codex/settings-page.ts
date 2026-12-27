const tabs=[
  ['pets','Pets','M6 17c0-2 4-6 6-6s6 4 6 6c0 5-4 2-6 2s-6 3-6-2Z M4 9a1.5 2 0 1 0 .1 0 M9 4a1.5 2 0 1 0 .1 0 M15 4a1.5 2 0 1 0 .1 0 M20 9a1.5 2 0 1 0 .1 0'],
  ['world','World','M2 19 10 5l8 14H2Zm12-7 3-5 6 12h-5M7 11l3 2 3-2'],
  ['spirits','Spirits','M5 20V10a7 7 0 0 1 14 0v10l-4-3-3 3-3-3-4 3ZM10 10v2m4-2v2'],
  ['audio','Audio','M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4'],
  ['activity','Activity','M2 12h5l3-9 4 18 3-9h5'],
  ['system','System','M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z']
] as const

function landscape(){
  const pines=[0,8,13,29,40,146,155,164,172,179,187].map((x,i)=>
    `<path transform="translate(${x} 48) scale(${1+(i*3%5)*.25})" d="M-1 0v-3h-4l3-4h-2l3-4h-2l3-6 3 6H1l3 4H2l3 4H1v3Z"/>`).join('')
  return `<svg aria-hidden="true" viewBox="0 0 192 64" shape-rendering="crispEdges">
    <circle cx="116" cy="19" r="10" fill="#ffdb93"/>
    <path fill="#aad6cc" d="M28 12h2v2h-2zM61 5h1v1h-1zM78 15h2v2h-2zM144 10h2v2h-2zM166 6h1v1h-1z"/>
    <path fill="#417e83" d="M0 49V33l34-15 16 10 17-7 8 5 14-10 24 19 26-11 12 7 41-19v37Z"/>
    <path fill="#28535e" d="M0 47V17l46 20 25-7 30 13 33-7 58-12v23Z"/>
    <path fill="#142a32" d="M0 43h39v2h26v2h13v2H0zM115 48v-3h15v-2h62v6h-77zM122 45V34h-6l13-6 13 6h-6v11zM120 29l9-6 9 6zM128 26v-7h2v7Z"/><g fill="#142a32">${pines}</g>
    <path fill="#ffdb93" d="M125 36h3v4h-3zM130 36h3v4h-3zM108 49h16v1h-16zM112 52h8v1h-8zM115 55h8v1h-8z"/>
    <path fill="#417e83" d="M50 50h24v1H50zM91 55h13v1H91zM139 52h20v1h-20zM65 54h16v1H65zM126 58h13v1h-13z"/>
  </svg>`
}

export function settingsPage(contents:Record<typeof tabs[number][0],string>){
  return `<header><h1>Spark Settings</h1><div>Changes apply automatically</div>${landscape()}</header>
    <nav role="tablist" aria-label="Settings">${tabs.map(([key,name,path],i)=>
      `<button role="tab" id="tab-${key}" aria-selected="${!i}" tabindex="${i?-1:0}" aria-controls="panel-${key}"><svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>${name}</button>`).join('')}</nav>
    ${tabs.map(([key],i)=>`<div role="tabpanel" id="panel-${key}" aria-labelledby="tab-${key}" ${i?'hidden':''}>${contents[key]}</div>`).join('')}`
}

export const settingsCSS=`
#arena-controls{
  --accent:#78d9bc;--edge:color-mix(in srgb,currentColor 13%,transparent);
  box-sizing:border-box;max-width:830px;padding:clamp(12px,4vw,32px) clamp(12px,4vw,32px) 56px;
  font-size:13px;line-height:1.5
}
.vscode-light #arena-controls,.vscode-high-contrast-light #arena-controls{--accent:#006958}
#arena-controls header{position:relative;overflow:hidden;padding:16px;background:#142a32;color:#aad6cc;border-radius:10px;font-size:12px}
#arena-controls header svg{position:absolute;height:100%;right:0;top:0;mask-image:linear-gradient(to right,transparent,#000 32%)}
#arena-controls header :is(h1,div){position:relative;z-index:1}
#arena-controls h1{font-size:21px;line-height:1.35;color:#edfffa;letter-spacing:-.035em;margin-bottom:3px}
#arena-controls nav{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;padding:12px 0;border-bottom:1px solid var(--edge)}
#arena-controls [role=tab]{display:flex;align-items:center;justify-content:center;gap:6px;padding:9px 0;cursor:pointer;border-color:transparent;background:none}
#arena-controls [role=tab]:hover{background:var(--edge)}
#arena-controls [role=tab][aria-selected=true]{color:var(--accent);background:color-mix(in srgb,var(--accent) 11%,transparent);border-color:color-mix(in srgb,var(--accent) 35%,transparent);font-weight:600}
#arena-controls h2,#spark-collection b,#spark-mix .mix-title b{font-size:16px;font-weight:600;letter-spacing:-.02em;margin:20px 0 6px}
#arena-controls p,#arena-controls [role=tabpanel] small{display:block;font-size:12px;opacity:.76;line-height:1.55;margin:5px 0 12px}
#arena-controls [role=tabpanel]>label,#spark-display label,#spark-mix>label,#arena-zoom{
  display:flex;align-items:center;justify-content:space-between;gap:9px;min-height:34px;margin:0;padding:9px 0;border:0;border-bottom:1px solid var(--edge)
}
#arena-controls label:has(>input[type=checkbox]){flex-direction:row-reverse;cursor:pointer}
#arena-controls input[type=checkbox]{appearance:none;flex:none;border-radius:12px;width:32px;height:18px;padding:2px;margin:0;cursor:pointer;background:var(--edge)}
#arena-controls input[type=checkbox]:before{content:'';display:block;width:12px;height:12px;background:currentColor;border-radius:50%}
#arena-controls input[type=checkbox]:checked{background:var(--accent);color:var(--vscode-editor-background,#111)}
#arena-controls input[type=checkbox]:checked:before{transform:translateX(14px)}
#arena-controls input[type=range]{flex:1;min-width:32px;max-width:none;accent-color:var(--accent);cursor:pointer;padding:0;margin:0}
#arena-controls :disabled{opacity:.5;cursor:default}
#arena-controls select{width:55%;max-width:230px;text-overflow:ellipsis;cursor:pointer}
#arena-controls .spark-slider span{min-width:96px}
#arena-controls .spark-slider output{min-width:42px;text-align:right;color:var(--accent);font-variant-numeric:tabular-nums}
#arena-controls summary{color:var(--accent);cursor:pointer;padding:12px 0}
#spark-display{display:block;padding:0;border:0}
#spark-display span{opacity:.76;font-size:12px}
#spark-collection{padding:0;border:0}
#spark-collection b{width:100%}
#spark-collection button{flex:1;white-space:nowrap}
#spark-collection details{border-top:1px solid var(--edge);margin-top:8px}
#spark-mix{border:0;margin:0;padding:0;gap:0 28px}
#spark-mix .mix-title{margin:20px 0 6px}
#spark-mix .mix-title b{margin:0}
#spark-mix .mix-title label{display:flex;align-items:center}
#arena-controls #spark-mix-note{margin:12px 0;padding:10px 12px;background:color-mix(in srgb,var(--accent) 8%,transparent);border-radius:6px;opacity:1}
#arena-controls #spark-mix-note:empty{display:none}
#arena-controls .pets-head{padding-top:2px}
#arena-controls .pets-head input{box-sizing:border-box;flex:1;min-width:150px}
#arena-controls #arena-skills{padding-inline:10px}
@media(max-width:660px){
  #arena-controls nav{grid-template-columns:repeat(3,1fr)}
  #arena-controls header svg{right:-26px;mask-image:linear-gradient(to right,transparent 15%,#000 55%)}
  #spark-mix{grid-template-columns:1fr}
}
@media(max-width:600px){
  #arena-controls .pets-head{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}
  #arena-controls .pets-head input{grid-column:1/-1;width:100%;min-width:0}
  #arena-controls .pets-head output{font-size:12px;grid-column:1/-1;opacity:.8;margin:0}
  #arena-controls .pets-head button{padding-inline:4px}
}
@media(max-width:415px){
  #arena-controls header svg{right:-44px;mask-image:linear-gradient(to right,transparent 32%,#000 64%)}

  #arena-controls #arena-zoom{gap:5px}
  #arena-controls #arena-zoom button,#arena-controls #spark-collection button{padding-inline:7px}
  #arena-controls [role=tab]{font-size:12px;gap:4px}
}
@media(max-width:345px){
  #arena-controls [role=tab]{flex-direction:column}
  #arena-controls header svg{opacity:.55}
  #arena-controls #arena-zoom span{width:100%}
}
@media(forced-colors:active){
  #arena-controls input[type=checkbox]{appearance:auto}
  #arena-controls input[type=checkbox]:before{display:none}
  #arena-controls [role=tab][aria-selected=true]{outline:2px solid Highlight}
}`
