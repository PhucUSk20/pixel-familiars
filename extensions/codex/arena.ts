import * as vscode from 'vscode'
import { randomBytes } from 'node:crypto'
import { arenaHudState, type ArenaUsage } from './arena-hud'
import {DesktopHost} from './desktop-host'

export function arenaHtml(script: string, ray: string, groudon: string, csp: string, nonce: string, kyogre: string, deoxys: string[] = [], arceus: string = `${csp}/arceus.png`, creation: string[] = [`${csp}/palkia.png`,`${csp}/dialga.png`,`${csp}/giratina.png`], celestial: string[] = [`${csp}/lunala.png`,`${csp}/solgaleo.png`], necrozma: string[]=['normal','dawn','dusk','ultra'].map(form=>`${csp}/necrozma-${form}.png`),unova:string[]=['reshiram','zekrom','kyurem','kyurem-white','kyurem-black'].map(form=>`${csp}/${form}.png`),kalos:string[]=['xerneas','yveltal','zygarde-complete','mega-zygarde-complete'].map(form=>`${csp}/${form}.png`),galar:string[]=['zacian-crowned','zamazenta-crowned','eternatus','eternatus-eternamax'].map(form=>`${csp}/${form}.png`),avian:string[]=['ho-oh','lugia','mega-mewtwo-x','mega-mewtwo-y'].map(form=>`${csp}/${form}.png`),riders:string[]=['calyrex-ice-rider','calyrex-shadow-rider','mega-heatran','terapagos-stellar'].map(form=>`${csp}/${form}.png`),portal:string[]=['hoopa-unbound','mega-latias','mega-latios','koraidon','miraidon'].map(form=>`${csp}/${form}.png`)): string {
  // OpenAI Blossom and Claude starburst identify each provider. The marks belong to OpenAI and Anthropic.
  const providerIcons = {
    codex: '<svg class="quota-provider-icon" viewBox="1.68 1.75 16.65 16.5" aria-hidden="true" focusable="false"><path fill="currentColor" d="M11.248 18.25q-.825 0-1.568-.314a4.3 4.3 0 0 1-1.32-.874 4 4 0 0 1-1.304.214 4 4 0 0 1-2.046-.544 4.27 4.27 0 0 1-1.518-1.485 4 4 0 0 1-.56-2.095q0-.48.131-1.04A4.4 4.4 0 0 1 2.04 10.71a4.07 4.07 0 0 1 .017-3.4 4.2 4.2 0 0 1 1.056-1.418 3.8 3.8 0 0 1 1.6-.842 3.9 3.9 0 0 1 .76-1.683q.593-.759 1.451-1.188a4.04 4.04 0 0 1 1.832-.429q.825 0 1.567.313.742.314 1.32.875a4 4 0 0 1 1.304-.215q1.106 0 2.046.545a4.14 4.14 0 0 1 1.501 1.485q.578.941.578 2.095 0 .48-.132 1.04.66.61 1.023 1.419.363.792.363 1.666 0 .892-.38 1.717a4.3 4.3 0 0 1-1.072 1.435 3.8 3.8 0 0 1-1.584.825 3.8 3.8 0 0 1-.775 1.683 4.06 4.06 0 0 1-1.436 1.188 4.04 4.04 0 0 1-1.832.429m-4.076-2.062q.825 0 1.435-.347l3.103-1.782a.36.36 0 0 0 .164-.313v-1.42L7.881 14.62a.67.67 0 0 1-.726 0l-3.118-1.798a.5.5 0 0 1-.017.115v.198q0 .841.396 1.551.413.693 1.139 1.089a3.2 3.2 0 0 0 1.617.412m.165-2.69a.4.4 0 0 0 .181.05q.083 0 .165-.05l1.238-.71-3.977-2.31a.7.7 0 0 1-.363-.643v-3.58q-.825.362-1.32 1.122a2.9 2.9 0 0 0-.495 1.65q0 .809.413 1.55.412.743 1.072 1.123zm3.91 3.663q.875 0 1.585-.396a2.96 2.96 0 0 0 1.534-2.64v-3.564a.32.32 0 0 0-.165-.297l-1.254-.726v4.604a.7.7 0 0 1-.363.643l-3.119 1.799a3 3 0 0 0 1.783.577m.627-6.039V8.878L10.01 7.822 8.129 8.878v2.244l1.881 1.056zM7.057 5.859a.7.7 0 0 1 .363-.644l3.119-1.798a3 3 0 0 0-1.782-.578q-.874 0-1.584.396A2.96 2.96 0 0 0 6.05 4.324a3.07 3.07 0 0 0-.396 1.551v3.547q0 .199.165.314l1.237.726zm8.383 7.887q.825-.364 1.303-1.123.495-.758.495-1.65a3.15 3.15 0 0 0-.412-1.55q-.413-.743-1.073-1.123l-3.086-1.782q-.099-.065-.181-.049a.3.3 0 0 0-.165.05l-1.238.692 3.993 2.327a.6.6 0 0 1 .264.264.64.64 0 0 1 .1.363zm-3.317-8.382a.63.63 0 0 1 .726 0l3.135 1.831v-.297q0-.792-.396-1.501a2.86 2.86 0 0 0-1.105-1.155q-.71-.43-1.65-.43-.825 0-1.436.347L8.294 5.941a.36.36 0 0 0-.165.314v1.418z"/></svg>',
    claude: '<svg class="quota-provider-icon" viewBox="0 0 248 248" aria-hidden="true" focusable="false"><path fill="#D97757" d="M52.4285 162.873L98.7844 136.879L99.5485 134.602L98.7844 133.334H96.4921L88.7237 132.862L62.2346 132.153L39.3113 131.207L17.0249 130.026L11.4214 128.844L6.2 121.873L6.7094 118.447L11.4214 115.257L18.171 115.847L33.0711 116.911L55.485 118.447L71.6586 119.392L95.728 121.873H99.5485L100.058 120.337L98.7844 119.392L97.7656 118.447L74.5877 102.732L49.4995 86.1905L36.3823 76.62L29.3779 71.7757L25.8121 67.2858L24.2839 57.3608L30.6515 50.2716L39.3113 50.8623L41.4763 51.4531L50.2636 58.1879L68.9842 72.7209L93.4357 90.6804L97.0015 93.6343L98.4374 92.6652L98.6571 91.9801L97.0015 89.2625L83.757 65.2772L69.621 40.8192L63.2534 30.6579L61.5978 24.632C60.9565 22.1032 60.579 20.0111 60.579 17.4246L67.8381 7.49965L71.9133 6.19995L81.7193 7.49965L85.7946 11.0443L91.9074 24.9865L101.714 46.8451L116.996 76.62L121.453 85.4816L123.873 93.6343L124.764 96.1155H126.292V94.6976L127.566 77.9197L129.858 57.3608L132.15 30.8942L132.915 23.4505L136.608 14.4708L143.994 9.62643L149.725 12.344L154.437 19.0788L153.8 23.4505L150.998 41.6463L145.522 70.1215L141.957 89.2625H143.994L146.414 86.7813L156.093 74.0206L172.266 53.698L179.398 45.6635L187.803 36.802L193.152 32.5484H203.34L210.726 43.6549L207.415 55.1159L196.972 68.3492L188.312 79.5739L175.896 96.2095L168.191 109.585L168.882 110.689L170.738 110.53L198.755 104.504L213.91 101.787L231.994 98.7149L240.144 102.496L241.036 106.395L237.852 114.311L218.495 119.037L195.826 123.645L162.07 131.592L161.696 131.893L162.137 132.547L177.36 133.925L183.855 134.279H199.774L229.447 136.524L237.215 141.605L241.8 147.867L241.036 152.711L229.065 158.737L213.019 154.956L175.45 145.977L162.587 142.787H160.805V143.85L171.502 154.366L191.242 172.089L215.82 195.011L217.094 200.682L213.91 205.172L210.599 204.699L188.949 188.394L180.544 181.069L161.696 165.118H160.422V166.772L164.752 173.152L187.803 207.771L188.949 218.405L187.294 221.832L181.308 223.959L174.813 222.777L161.187 203.754L147.305 182.486L136.098 163.345L134.745 164.2L128.075 235.42L125.019 239.082L117.887 241.8L111.902 237.31L108.718 229.984L111.902 215.452L115.722 196.547L118.779 181.541L121.58 162.873L123.291 156.636L123.14 156.219L121.773 156.449L107.699 175.752L86.304 204.699L69.3663 222.777L65.291 224.431L58.2867 220.768L58.9235 214.27L62.8713 208.48L86.304 178.705L100.44 160.155L109.551 149.507L109.462 147.967L108.959 147.924L46.6977 188.512L35.6182 189.93L30.7788 185.44L31.4156 178.115L33.7079 175.752L52.4285 162.873Z"/></svg>',
  } as const
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${csp}; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'"><style>
  html,body{margin:0;height:100%;background:var(--vscode-editor-background,#111111);color:var(--vscode-foreground,#e5eef5);font:12px sans-serif}body{display:flex;flex-direction:column}footer{padding:8px 12px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}main{position:relative;background:#000;flex:1;min-height:80px;overflow:hidden}canvas{position:absolute;inset:0;width:100%;height:100%;display:block;image-rendering:pixelated}button{background:#263b4e;color:#eee;border:1px solid #405369;padding:5px 9px;border-radius:4px;cursor:pointer}button[aria-pressed=true]{border-color:#ffc978}button:disabled{opacity:.45;cursor:default}button:focus-visible{outline:2px solid #5aa9ff}#arena-status{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}

  #arena-hud{
    --usage-columns:minmax(63px,.55fr) repeat(2,minmax(0,1fr));
    display:grid;gap:5px;width:100%;padding:7px 12px 5px;box-sizing:border-box;flex-shrink:0;
    border-top:1px solid var(--vscode-widget-border,#2d303a);
    background:linear-gradient(110deg,#8b7cf60b,#61c7be08 65%,transparent),var(--vscode-sideBar-background,#17181c);
    font:11px/1.2 var(--vscode-font-family,sans-serif);font-variant-numeric:tabular-nums
  }
  .quota-head,.quota-provider{display:grid;grid-template-columns:var(--usage-columns);column-gap:10px;align-items:start}
  .quota-head{color:var(--vscode-descriptionForeground,#a5adb8);font-size:10px}
  .quota-provider{--quota-color:#ac9cff;--quota-start:#7162da}
  .quota-provider[data-provider=claude]{--quota-color:#efba91;--quota-start:#bf7653}
  .quota-provider+[data-provider]{border-top:1px solid var(--vscode-widget-border,#2d303a);padding-top:5px}
  .quota-provider-name{display:flex;align-items:center;gap:5px;font-weight:600;line-height:14px;white-space:nowrap}
  .quota-provider-icon{width:13px;height:13px;flex:none;color:#fff}
  .vscode-light .quota-provider-icon,.vscode-high-contrast-light .quota-provider-icon{color:#000}
  .quota{display:grid;gap:3px;min-width:0}
  .quota[data-low=true]{--quota-color:#f7949d;--quota-start:#c85366}
  .quota output{color:var(--vscode-foreground,#f0edf7);font-weight:650;font-size:14px;line-height:1}
  .quota[data-low=true] output{color:var(--quota-color)}
  .meter{height:4px;overflow:hidden;border-radius:3px;
    background:color-mix(in srgb,var(--vscode-foreground,#e5eef5) 15%,transparent)}
  .meter i{display:block;height:100%;width:0;border-radius:inherit;
    background:linear-gradient(90deg,var(--quota-start),var(--quota-color))}
  .reset{color:var(--vscode-descriptionForeground,#a5adb8);font-size:9px;white-space:nowrap}
  .reset:empty{display:none}
  #arena-controls{position:relative;padding:4px 12px 6px;flex-shrink:0;box-sizing:border-box;border-top:1px solid var(--vscode-widget-border,#30343b)}#arena-toolbar{display:flex;align-items:center;gap:10px;height:26px;min-width:0}#arena-controls button{font:11px sans-serif;white-space:nowrap;border:0;background:transparent;padding:5px 8px;border-radius:3px}#arena-controls button:hover:not(:disabled){background:var(--vscode-toolbar-hoverBackground,#ffffff16)}#arena-controls button:disabled{opacity:.35}.arena-modes{display:flex;gap:1px;padding:2px;border-radius:5px;background:var(--vscode-input-background,#202329)}#arena-controls button[aria-pressed=true]{background:var(--vscode-button-secondaryBackground,#354252);color:var(--vscode-button-secondaryForeground,#fff)}#arena-summon-menu{margin-left:auto;display:flex;align-items:center;gap:7px}#arena-summon-menu:after{content:'';width:5px;height:5px;border-right:1px solid currentColor;border-bottom:1px solid currentColor;transform:rotate(45deg);margin-top:-3px}#arena-zoom{display:flex;align-items:center;gap:1px;padding-left:8px;border-left:1px solid var(--vscode-widget-border,#39404a)}#arena-zoom span{font-size:10px;color:var(--vscode-descriptionForeground,#a1a7b0);margin-right:3px}#arena-controls #arena-zoom-reset{min-width:40px;padding:5px 3px;font-variant-numeric:tabular-nums}#arena-controls #arena-zoom-out,#arena-controls #arena-zoom-in{width:24px;padding:5px 0;font-size:13px}#arena-summons{position:absolute;z-index:10;right:12px;bottom:calc(100% + 5px);width:290px;max-width:calc(100vw - 24px);max-height:min(320px,calc(100vh - 100px));overflow-y:auto;scrollbar-width:thin;padding:6px;box-sizing:border-box;background:var(--vscode-menu-background,#202329);border:1px solid var(--vscode-menu-border,#42464e);border-radius:7px;box-shadow:0 6px 24px #0008}#arena-summons[hidden]{display:none}#arena-controls #arena-summons button{display:block;width:100%;text-align:left;white-space:normal;line-height:1.35;padding:7px 10px}#arena-summons button:first-child{color:var(--vscode-textLink-foreground,#83bdff);border-bottom:1px solid var(--vscode-widget-border,#363b43);border-radius:0;margin-bottom:3px}
  #arena-controls[hidden]{display:none}
  #arena-controls #arena-summon-menu{margin-left:0}
  #arena-hud{grid-template-columns:1fr 26px;gap:4px 8px;align-items:center;padding:2px 9px;grid-template-rows:repeat(2,minmax(0,1fr));height:clamp(42px,15vh,66px);max-height:66px;min-height:0;overflow:hidden}
  .quota-head{display:none}
  #arena-hud .quota-provider{grid-template-columns:62px 1fr 1fr minmax(56px,.48fr);align-items:center;gap:14px;border:0;padding:0}
  #arena-hud .quota{display:grid;grid-template-columns:auto auto 1fr;align-items:center;gap:3px 6px;line-height:14px}
  #arena-hud .quota:before{content:attr(data-window-label);font-size:10px;color:var(--vscode-descriptionForeground,#bdc6d3)}
  #arena-hud output{font-size:12px;grid-row:1;grid-column:2;font-weight:600}
  #arena-hud .meter{grid-column:1/-1;grid-row:2;height:3px;opacity:1}
  #arena-hud .reset{font-variant-numeric:tabular-nums;grid-column:3;grid-row:1;text-align:right;font-size:11px;color:var(--vscode-foreground,#d0d8e5)}
  #arena-hud [data-key=hp]{grid-template-columns:auto auto;justify-content:stretch}
  #arena-hud [data-key=hp] output{font-size:10px;text-align:right;font-weight:500}
  #arena-hud [data-key=hp] .meter{height:2px;opacity:.8}
  #arena-options{grid-column:2;grid-row:1/3}
  #arena-options{background:transparent;color:inherit;border:0;padding:0;font-size:16px;height:28px;width:28px}
  #arena-options:hover,#arena-options[aria-expanded=true]{background:var(--vscode-toolbar-hoverBackground,#ffffff18)}
  #arena-controls{position:fixed;z-index:20;right:6px;bottom:calc(var(--hud-height,60px) + 4px);width:min(314px,calc(100vw - 12px));max-height:calc(100vh - var(--hud-height,60px) - 12px);overflow:auto;padding:9px;background:var(--vscode-menu-background,#1c2027);color:var(--vscode-menu-foreground,#e6e9f1);box-shadow:0 6px 24px #0008;border:1px solid var(--vscode-menu-border,#444855);border-radius:8px}
  #arena-toolbar{height:auto;display:grid;grid-template-columns:1fr auto;gap:7px}
  #arena-controls button{color:inherit;min-height:26px}
  .arena-modes{grid-column:1/-1;flex-wrap:wrap}
  .arena-modes button{flex:1;padding:4px!important}
  #arena-zoom{grid-column:1/-1;justify-content:flex-end;padding:5px 0 0;border:0;border-top:1px solid #8884}
  #arena-zoom span{margin-right:auto}
  #arena-summons{position:static;width:100%;max-width:none;margin-top:6px;box-shadow:none;max-height:38vh}
  #arena-details{font:10px/1.6 var(--vscode-font-family,sans-serif);padding:0 4px;white-space:pre-line}
  @media(max-width:490px){
    #arena-hud{padding-inline:5px;column-gap:3px}
    #arena-hud .quota-provider{grid-template-columns:14px 1fr 1fr 52px;gap:8px}
    .quota-provider-name span{display:none}
    #arena-hud .quota{column-gap:4px}
  }
  @media(max-width:345px){
    #arena-hud{grid-template-columns:1fr 21px;padding-inline:4px}
    #arena-hud .quota-provider{grid-template-columns:13px 1fr 1fr 42px;gap:5px}
    #arena-hud .quota{column-gap:3px}
    #arena-hud output,#arena-hud .reset{font-size:10px}
    #arena-hud .quota:before,#arena-hud [data-key=hp] output{font-size:9px}
    #arena-options{width:21px}
  }
  @media(max-height:350px){
    #arena-hud{padding-block:1px;row-gap:0}
    #arena-hud .quota{row-gap:1px;line-height:12px}
    #arena-hud .meter{height:2px}
  }
  @media(max-width:284px){
    #arena-hud{height:clamp(56px,15vh,66px);row-gap:0;padding-block:0}
    #arena-hud .quota-provider{grid-template-columns:13px 1fr 1fr 36px;gap:4px}
    #arena-hud .quota{grid-template-columns:auto 1fr;line-height:11px;row-gap:1px}
    #arena-hud output{text-align:right}
    #arena-hud .reset{grid-row:3;grid-column:1/-1;text-align:left;line-height:10px}
    #arena-hud .meter{height:2px}
    #arena-hud [data-key=hp]{display:flex;flex-direction:column;align-items:stretch;text-align:right}
    #arena-hud [data-key=hp] .meter{order:1}
  }
  img{display:none}</style></head><body>
  <main><canvas id="arena" tabindex="0" style="touch-action:none" aria-label="Interactive pet world. Touch or stroke a pet; drag it to an edge for Desktop; tap water or land. Press Enter to greet a pet."></canvas><div id="arena-interaction" aria-live="polite" style="position:absolute;bottom:8px;left:10px;right:10px;pointer-events:none;font-size:11px;color:#d1ddec;text-shadow:0 1px 3px #000"></div></main>
  <footer id="arena-hud" role="group" aria-label="Codex and Claude Code usage quotas">
    <div class="quota-head" aria-hidden="true"><span></span><span>5h</span><span>Week</span></div>
    ${(["codex","claude"] as const).map(id=>`
      <div class="quota-provider" data-provider="${id}" role="group" aria-label="${id === "claude" ? "Claude Code" : "Codex"} usage">
        <span class="quota-provider-name">${providerIcons[id]}<span>${id === "claude" ? "Claude" : "Codex"}</span></span>
        ${["mp","st","hp"].map(key=>`<div class="quota" data-key="${key}" data-window-label="${key === "mp" ? "5h" : key === "hp" ? "Ctx" : "Week"}"><output>&mdash;</output><div class="meter" role="progressbar"><i></i></div><span class="reset"></span></div>`).join("")}
      </div>`).join("")}
    <button id="arena-options" aria-label="Arena tools and usage details" title="Arena tools and usage details" aria-controls="arena-controls" aria-expanded="false">&#8943;</button>
  </footer>
  <div id="arena-controls" hidden role="group" aria-label="Arena actions"><div id="arena-toolbar"><div class="arena-modes" role="group" aria-label="Activity mode"><button data-mode="play" aria-pressed="false">Auto</button><button data-mode="duel" aria-pressed="false">Duel</button><button data-mode="random" aria-pressed="false" title="Independent random visitors and social encounters">Random</button><button data-mode="shrine" aria-pressed="true" title="Automatic free roaming on the shrine island">Shrine</button><button data-mode="rest" aria-pressed="false">Rest</button></div><button id="arena-desktop" aria-pressed="false" title="Open the desktop portal, then touch a pet">Desktop</button><button id="arena-summon-menu" aria-expanded="false" aria-controls="arena-summons" title="Choose a legendary encounter">Summon</button><div id="arena-zoom" role="group" aria-label="Pet size"><span>Pet size</span><button id="arena-zoom-out" aria-label="Smaller pets" title="Smaller pets (minimum 50%)">-</button><button id="arena-zoom-reset" aria-label="Reset pet size to 100%" title="Reset pet size to 100%">100%</button><button id="arena-zoom-in" aria-label="Larger pets" title="Larger pets (maximum 150%)">+</button></div></div><div id="arena-summons" role="group" aria-label="Legendary encounters" hidden><button id="arena-all" title="Summon every legendary group and both bosses for the full Arena battle">Summon All</button><button id="arena-summon" title="Summon Arceus at the center of the Arena">Summon Arceus</button><button id="arena-creation" title="Summon Palkia and Dialga for a rival duel or a joint battle against Giratina">Space / Time</button><button id="arena-origin" title="Watch Dialga, Palkia and Giratina change to their Origin Formes" disabled>Origin Trio (cinematic)</button><button id="arena-celestial" title="Summon Lunala and Solgaleo for two friendly rounds">Sun / Moon</button><button id="arena-necrozma" title="Summon Necrozma and restore its light with Lunala and Solgaleo">Necrozma</button><button id="arena-ultra" title="Summon Ultra Necrozma as a boss, or as an ally against Arceus">Summon Ultra</button><button id="arena-unova" title="Summon Reshiram, Zekrom and Kyurem for a duel and random White/Black fusion">Unova Dragons</button><button id="arena-kalos" title="Summon Xerneas, Yveltal and Zygarde for the guardian intervention">Kalos Guardians</button><button id="arena-avian" title="Summon the rainbow and sea birds for a duel">Ho-Oh / Lugia</button><button id="arena-rider" title="Mewtwo battles Terapagos while Calyrex battles Mega Heatran">Mega Mewtwo X/Y / Terapagos + Calyrex / Heatran</button><button id="arena-hoopa" title="Hoopa Unbound battles Mega Latias and Mega Latios">Hoopa / Eon Duo</button><button id="arena-paradox" title="Koraidon battles Miraidon">Koraidon / Miraidon</button><button id="arena-galar" title="Summon Zacian and Zamazenta against Eternatus and Eternamax">Galar Heroes</button></div><div id="arena-details"></div></div><div id="arena-status" role="status">Loading pets…</div>
  ${portal.map((url,i)=>`<img id="arena-${['hoopa-unbound','mega-latias','mega-latios','koraidon','miraidon'][i]}" src="${url}" alt="">`).join('')}${riders.map((url,i)=>`<img id="arena-${['calyrex-ice-rider','calyrex-shadow-rider','mega-heatran','terapagos-stellar'][i]}" src="${url}" alt="">`).join('')}${avian.map((url,i)=>`<img id="arena-${['ho-oh','lugia','mega-mewtwo-x','mega-mewtwo-y'][i]}" src="${url}" alt="">`).join('')}${galar.map((url,i)=>`<img id="arena-${['zacian-crowned','zamazenta-crowned','eternatus','eternatus-eternamax'][i]}" src="${url}" alt="">`).join('')}${kalos.map((url,i)=>`<img id="arena-${['xerneas','yveltal','zygarde-complete','mega-zygarde-complete'][i]}" src="${url}" alt="">`).join('')}${unova.map((url,i)=>`<img id="arena-${['reshiram','zekrom','kyurem','kyurem-white','kyurem-black'][i]}" src="${url}" alt="">`).join('')}${necrozma.map((url,i)=>`<img id="arena-necrozma-${['normal','dawn','dusk','ultra'][i]}" src="${url}" alt="">`).join('')}${celestial.map((url,i)=>`<img id="arena-${['lunala','solgaleo'][i]}" src="${url}" alt="">`).join('')}${creation.map((url,i)=>`<img id="arena-${['palkia','dialga','giratina'][i]}" src="${url}" alt="">`).join('')}<img id="arena-arceus" src="${arceus}" alt=""><img id="arena-ray" src="${ray}" alt=""><img id="arena-groudon" src="${groudon}" alt=""><img id="arena-kyogre" src="${kyogre}" alt="">${deoxys.map((url,i)=>`<img id="arena-deoxys-${['normal','attack','defense','speed'][i]}" src="${url}" alt="">`).join('')}<script nonce="${nonce}" src="${script}"></script></body></html>`
}
export class Arena implements vscode.WebviewViewProvider {
  private desktop:DesktopHost
  constructor(private context: vscode.ExtensionContext,private observer?:{subscribe:(listener:(usage:ArenaUsage)=>void)=>vscode.Disposable;visible:(visible:boolean)=>void}) {
    const output=vscode.window.createOutputChannel('Pixel Familiars Desktop')
    this.desktop=new DesktopHost(context.extensionUri.fsPath,output);context.subscriptions.push(this.desktop,output)
  }
  resolveWebviewView(view: vscode.WebviewView): void {
    const root = this.context.extensionUri
    view.webview.options = { enableScripts: true, localResourceRoots: [vscode.Uri.joinPath(root, 'dist'), vscode.Uri.joinPath(root, 'extensions', 'codex')] }
    const asset = (folder: string, name: string) => view.webview.asWebviewUri(vscode.Uri.joinPath(root, folder, name)).toString()
    let usage=arenaHudState(undefined),ready=false
    const send=()=>{if(ready&&view.visible)void view.webview.postMessage({type:'arena-usage',usage})}
    const subscription=this.observer?.subscribe(value=>{usage=arenaHudState(value);send()})
    this.observer?.visible(view.visible)
    const desktopSubscription=this.desktop.subscribe(ids=>{if(ready)void view.webview.postMessage({type:'desktop-state',ids})})
    this.context.subscriptions.push(view.webview.onDidReceiveMessage((message:unknown)=>{
      if(message&&typeof message==='object'&&(message as {type?:unknown}).type==='arena-ready'){ready=true;send();void view.webview.postMessage({type:'desktop-state',ids:this.desktop.currentIds})}
      if(message&&typeof message==='object'){
        const m=message as {type?:unknown;pet?:unknown}
        if(m.type==='desktop-transfer')void this.desktop.transfer(m.pet).catch(error=>{void view.webview.postMessage({type:'desktop-error',message:error instanceof Error?error.message:'Desktop could not start'})})
        if(m.type==='desktop-return-all')this.desktop.returnAll()
      }
    }),view.onDidChangeVisibility(()=>{this.observer?.visible(view.visible);send()}),view.onDidDispose(()=>{subscription?.dispose();desktopSubscription.dispose();this.desktop.returnAll();this.observer?.visible(false)}))
    view.webview.html = arenaHtml(asset('dist', 'arena.js'), asset('extensions/codex', 'legendary-128px-atlas.png'), asset('extensions/codex', 'groudon-primal-128px-atlas.png'), view.webview.cspSource, randomBytes(16).toString('hex'), asset('extensions/codex','kyogre-primal-128px-atlas.png'), ['normal','attack','defense','speed'].map(form=>asset('extensions/codex',`deoxys-${form}-128px-atlas.png`)),asset('extensions/codex','arceus-128px-atlas.png'),['palkia','dialga','giratina'].map(name=>asset('extensions/codex',`${name}-128px-atlas.png`)),['lunala','solgaleo'].map(name=>asset('extensions/codex',`${name}-128px-atlas.png`)),['normal','dawn','dusk','ultra'].map(form=>asset('extensions/codex',`necrozma-${form}-128px-atlas.png`)),['reshiram','zekrom','kyurem','kyurem-white','kyurem-black'].map(form=>asset('extensions/codex',`${form}-128px-atlas.png`)),['xerneas','yveltal','zygarde-complete','mega-zygarde-complete'].map(form=>asset('extensions/codex',`${form}-128px-atlas.png`)),['zacian-crowned','zamazenta-crowned','eternatus','eternatus-eternamax'].map(form=>asset('extensions/codex',`${form}-128px-atlas.png`)),['ho-oh','lugia','mega-mewtwo-x','mega-mewtwo-y'].map(form=>asset('extensions/codex',`${form}-128px-atlas.png`)),['calyrex-ice-rider','calyrex-shadow-rider','mega-heatran','terapagos-stellar'].map(form=>asset('extensions/codex',`${form}-128px-atlas.png`)),['hoopa-unbound','mega-latias','mega-latios','koraidon','miraidon'].map(form=>asset('extensions/codex',`${form}-128px-atlas.png`)))
  }
}
