import {settingsPage,settingsCSS} from './settings-page'
import {review} from './spark-review'
import {blank,journal,type Journal} from './spark-journal'
import {noBonds} from './world3d/bond-book'
import {rules,snapshot,writeBackup,restoreBackup,pathOf,defaultPrefs,type Snapshot} from './spark-backup'
import {bells,channels,channelKeys,isBell,isMode,modes,type Settings as SoundSettings} from './spark-mix'
import {modes as graphicsModes,graphics,labels} from './world3d/graphics'
import {active,checkGLB,maxModelBytes,OWN_MODELS,slots,type Slot} from './spark-glb'
import {checkCry,cryFile,maxCryBytes} from './spark-cry'
import {mkdir,readFile,rename,rm,writeFile} from 'node:fs/promises'
import { SparkOwner } from './spark-owner'
import { SparkTasks } from './spark-tasks'
import { OwnLoad, type OwnReading } from './own-load'
import { existsSync } from 'node:fs'
import {SystemMeter} from './system-meter'
import {DOCKS,DOCK_NAMES,dockCSS,PLACES,PLACE_NAMES,readDock,readPlace,readSize,SIZES} from './usage-dock'
import {SparkWindow} from './spark-window'
import { HydrogenMonitor, dailyWindow } from './hydrogen'
import { dirname, join } from 'node:path'
import * as vscode from 'vscode'
import { randomBytes } from 'node:crypto'
import { arenaHudState, type ArenaUsage } from './arena-hud'
import {readHiddenPets,type HiddenPetId,readResidents} from './hidden-pets'
import type {WorkMood} from './work-mood'
import {DISASTERS,DISASTER_NAMES,FEASTS,FEAST_NAMES,RUINS,RUIN_NAMES,SIGNS,SIGN_NAMES,SEASON_CHOICES,SEASON_NAMES,SOUL_NAMES,SOUL_STYLES,type SeasonChoice,type SoulStyle} from './world3d/choices'

const choices=<T extends string>(list:readonly T[],names:Record<T,string>)=>list.map(v=>'<option value="'+v+'">'+names[v]+'</option>').join('')
/** The controls over a narrow or low island. The island may be narrower than the window, see usage-dock.ts, so its width counts. */
const small=`
    main>*{--top:6px;--row:23px}
    body[data-native=true] main>*{--top:42px}
    #spark-party,#spark-group,#spark-form,#spark-duel,#spark-3d,#spark-fold{top:var(--top)!important;box-sizing:border-box;height:20px;padding:0!important;border-radius:6px;font-size:10px;line-height:18px;text-align:center;background:#0b1423a6}
    #spark-party{left:6px;width:62px;padding-left:4px!important;text-align:left}
    #spark-group{left:71px;width:38px}
    #spark-form,#spark-group[hidden]+#spark-form{left:71px;width:46px}
    #spark-duel{left:120px;width:34px}
    #spark-form[hidden]+#spark-duel{left:71px}
    #spark-group:not([hidden])+#spark-form{left:112px}
    #spark-group:not([hidden])+#spark-form:not([hidden])+#spark-duel{left:161px}
    #spark-group:not([hidden])+#spark-form[hidden]+#spark-duel{left:112px}
    #spark-fold{right:6px;width:22px}
    body[data-spark-tools] #spark-3d{right:31px;width:26px}
    #spark-side{top:calc(var(--top) + var(--row))!important;right:6px;gap:3px}
    #spark-side button{width:22px;height:20px;border-radius:6px;font-size:10px;background:#0b1423a6}
    #spark-side #spark-spin{font-size:14px}
    :is(#spark-side,#spark-fold) svg{width:13px;height:13px}
    #spark-camera{grid-template-columns:repeat(3,22px);gap:2px;padding:3px;border-radius:8px}
    #spark-extras{gap:3px}
    #spark-sessions{top:calc(var(--top) + var(--row));left:6px;max-width:calc(100% - 40px);border-radius:7px;font-size:11px;background:#0e1b2bd1}
    #spark-sessions summary{padding:0 7px;font-size:10px;line-height:18px}
    #spark-sessions summary:after{margin-left:6px}
    #spark-sessions summary b{margin-left:5px}
    #spark-sessions:not([open]) .words{display:none}
    #spark-sessions[open]{background:#0e1b2bf0}
    #spark-sessions ul{width:min(286px,calc(100cqw - 44px));padding:0 7px}
    #spark-sessions li{padding:4px 0}
    #spark-sessions li strong{font-size:11px}
    #spark-sessions li :is(span,time,small),#spark-sessions li>small{font-size:10px}
    #arena-3d~#arena-interaction:not(:empty){left:6px!important;bottom:6px!important;max-width:calc(100% - 12px);padding:0 7px;border-radius:6px;font-size:10px!important;line-height:18px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;background:#0b1423a6}
    main:has(#top-task:not([hidden])) #arena-3d~#arena-interaction{max-width:calc(100% - 40px)}
    #spark-trio{left:6px;bottom:27px;max-width:calc(100% - 40px);max-height:calc(100% - 34px);border-radius:7px;font-size:10px}
    #spark-trio:not([open]){background:#131c2cc7}
    #spark-trio:not([open]) summary{padding:0 7px;line-height:18px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
    #spark-seals{left:6px;bottom:27px;max-width:calc(100% - 40px);max-height:calc(100% - 34px);padding:6px 8px;font-size:10px}
    #spark-card{left:6px;bottom:28px;width:min(270px,calc(100% - 40px));padding:7px 9px 8px;font-size:11px}
    body[data-spark-camera=open] #spark-card{width:min(270px,calc(100% - 92px))}
    #spark-card header strong{font-size:12px}
    #spark-card button{min-width:22px;height:20px;padding:0 6px;font-size:10px}
    :is(#spark-watching,#spark-walking){bottom:28px;gap:3px;padding:3px;font-size:11px}
    :is(#spark-watching,#spark-walking) button{width:20px;height:20px;font-size:13px}
    #spark-walking button.wide{padding:0 8px;font-size:10px}
`

export function arenaHtml(script: string, ray: string, groudon: string, csp: string, nonce: string, kyogre: string, deoxys: string[] = [], arceus: string = `${csp}/arceus.png`, creation: string[] = [`${csp}/palkia.png`,`${csp}/dialga.png`,`${csp}/giratina.png`], celestial: string[] = [`${csp}/lunala.png`,`${csp}/solgaleo.png`], necrozma: string[]=['normal','dawn','dusk','ultra'].map(form=>`${csp}/necrozma-${form}.png`),unova:string[]=['reshiram','zekrom','kyurem','kyurem-white','kyurem-black'].map(form=>`${csp}/${form}.png`),kalos:string[]=['xerneas','yveltal','zygarde-complete','mega-zygarde-complete'].map(form=>`${csp}/${form}.png`),galar:string[]=['zacian-crowned','zamazenta-crowned','eternatus','eternatus-eternamax'].map(form=>`${csp}/${form}.png`),avian:string[]=['ho-oh','lugia','mega-mewtwo-x','mega-mewtwo-y'].map(form=>`${csp}/${form}.png`),riders:string[]=['calyrex-ice-rider','calyrex-shadow-rider','mega-heatran','terapagos-stellar'].map(form=>`${csp}/${form}.png`),portal:string[]=['hoopa-unbound','mega-latias','mega-latios','koraidon','miraidon'].map(form=>`${csp}/${form}.png`), valleyImage:string=csp+'/valley.png',isles:string=csp+'/valley-isles.png',gardens:string=csp+'/valley-gardens.png',hidden:readonly HiddenPetId[]=[],regigigas:string=csp+"/regigigas.png"): string {
  // OpenAI Blossom and Claude starburst identify each provider. The marks belong to OpenAI and Anthropic.
  const providerIcons = {
    // https://www.gstatic.com/lamda/images/gemini_sparkle_v002_d4735304ff6292a690345.svg
    google: "<svg class=\"quota-provider-icon\" aria-hidden=\"true\" viewBox=\"0 0 28 28\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n<path d=\"M14 28C14 26.0633 13.6267 24.2433 12.88 22.54C12.1567 20.8367 11.165 19.355 9.905 18.095C8.645 16.835 7.16333 15.8433 5.46 15.12C3.75667 14.3733 1.93667 14 0 14C1.93667 14 3.75667 13.6383 5.46 12.915C7.16333 12.1683 8.645 11.165 9.905 9.905C11.165 8.645 12.1567 7.16333 12.88 5.46C13.6267 3.75667 14 1.93667 14 0C14 1.93667 14.3617 3.75667 15.085 5.46C15.8317 7.16333 16.835 8.645 18.095 9.905C19.355 11.165 20.8367 12.1683 22.54 12.915C24.2433 13.6383 26.0633 14 28 14C26.0633 14 24.2433 14.3733 22.54 15.12C20.8367 15.8433 19.355 16.835 18.095 18.095C16.835 19.355 15.8317 20.8367 15.085 22.54C14.3617 24.2433 14 26.0633 14 28Z\" fill=\"url(#paint0_radial_16771_53212)\"/>\n<defs>\n<radialGradient id=\"paint0_radial_16771_53212\" cx=\"0\" cy=\"0\" r=\"1\" gradientUnits=\"userSpaceOnUse\" gradientTransform=\"translate(2.77876 11.3795) rotate(18.6832) scale(29.8025 238.737)\">\n<stop offset=\"0.0671246\" stop-color=\"#9168C0\"/>\n<stop offset=\"0.342551\" stop-color=\"#5684D1\"/>\n<stop offset=\"0.672076\" stop-color=\"#1BA1E3\"/>\n</radialGradient>\n</defs>\n</svg>\n",
    codex: '<svg class="quota-provider-icon" viewBox="1.68 1.75 16.65 16.5" aria-hidden="true" focusable="false"><path fill="currentColor" d="M11.248 18.25q-.825 0-1.568-.314a4.3 4.3 0 0 1-1.32-.874 4 4 0 0 1-1.304.214 4 4 0 0 1-2.046-.544 4.27 4.27 0 0 1-1.518-1.485 4 4 0 0 1-.56-2.095q0-.48.131-1.04A4.4 4.4 0 0 1 2.04 10.71a4.07 4.07 0 0 1 .017-3.4 4.2 4.2 0 0 1 1.056-1.418 3.8 3.8 0 0 1 1.6-.842 3.9 3.9 0 0 1 .76-1.683q.593-.759 1.451-1.188a4.04 4.04 0 0 1 1.832-.429q.825 0 1.567.313.742.314 1.32.875a4 4 0 0 1 1.304-.215q1.106 0 2.046.545a4.14 4.14 0 0 1 1.501 1.485q.578.941.578 2.095 0 .48-.132 1.04.66.61 1.023 1.419.363.792.363 1.666 0 .892-.38 1.717a4.3 4.3 0 0 1-1.072 1.435 3.8 3.8 0 0 1-1.584.825 3.8 3.8 0 0 1-.775 1.683 4.06 4.06 0 0 1-1.436 1.188 4.04 4.04 0 0 1-1.832.429m-4.076-2.062q.825 0 1.435-.347l3.103-1.782a.36.36 0 0 0 .164-.313v-1.42L7.881 14.62a.67.67 0 0 1-.726 0l-3.118-1.798a.5.5 0 0 1-.017.115v.198q0 .841.396 1.551.413.693 1.139 1.089a3.2 3.2 0 0 0 1.617.412m.165-2.69a.4.4 0 0 0 .181.05q.083 0 .165-.05l1.238-.71-3.977-2.31a.7.7 0 0 1-.363-.643v-3.58q-.825.362-1.32 1.122a2.9 2.9 0 0 0-.495 1.65q0 .809.413 1.55.412.743 1.072 1.123zm3.91 3.663q.875 0 1.585-.396a2.96 2.96 0 0 0 1.534-2.64v-3.564a.32.32 0 0 0-.165-.297l-1.254-.726v4.604a.7.7 0 0 1-.363.643l-3.119 1.799a3 3 0 0 0 1.783.577m.627-6.039V8.878L10.01 7.822 8.129 8.878v2.244l1.881 1.056zM7.057 5.859a.7.7 0 0 1 .363-.644l3.119-1.798a3 3 0 0 0-1.782-.578q-.874 0-1.584.396A2.96 2.96 0 0 0 6.05 4.324a3.07 3.07 0 0 0-.396 1.551v3.547q0 .199.165.314l1.237.726zm8.383 7.887q.825-.364 1.303-1.123.495-.758.495-1.65a3.15 3.15 0 0 0-.412-1.55q-.413-.743-1.073-1.123l-3.086-1.782q-.099-.065-.181-.049a.3.3 0 0 0-.165.05l-1.238.692 3.993 2.327a.6.6 0 0 1 .264.264.64.64 0 0 1 .1.363zm-3.317-8.382a.63.63 0 0 1 .726 0l3.135 1.831v-.297q0-.792-.396-1.501a2.86 2.86 0 0 0-1.105-1.155q-.71-.43-1.65-.43-.825 0-1.436.347L8.294 5.941a.36.36 0 0 0-.165.314v1.418z"/></svg>',
    claude: '<svg class="quota-provider-icon" viewBox="0 0 248 248" aria-hidden="true" focusable="false"><path fill="#D97757" d="M52.4285 162.873L98.7844 136.879L99.5485 134.602L98.7844 133.334H96.4921L88.7237 132.862L62.2346 132.153L39.3113 131.207L17.0249 130.026L11.4214 128.844L6.2 121.873L6.7094 118.447L11.4214 115.257L18.171 115.847L33.0711 116.911L55.485 118.447L71.6586 119.392L95.728 121.873H99.5485L100.058 120.337L98.7844 119.392L97.7656 118.447L74.5877 102.732L49.4995 86.1905L36.3823 76.62L29.3779 71.7757L25.8121 67.2858L24.2839 57.3608L30.6515 50.2716L39.3113 50.8623L41.4763 51.4531L50.2636 58.1879L68.9842 72.7209L93.4357 90.6804L97.0015 93.6343L98.4374 92.6652L98.6571 91.9801L97.0015 89.2625L83.757 65.2772L69.621 40.8192L63.2534 30.6579L61.5978 24.632C60.9565 22.1032 60.579 20.0111 60.579 17.4246L67.8381 7.49965L71.9133 6.19995L81.7193 7.49965L85.7946 11.0443L91.9074 24.9865L101.714 46.8451L116.996 76.62L121.453 85.4816L123.873 93.6343L124.764 96.1155H126.292V94.6976L127.566 77.9197L129.858 57.3608L132.15 30.8942L132.915 23.4505L136.608 14.4708L143.994 9.62643L149.725 12.344L154.437 19.0788L153.8 23.4505L150.998 41.6463L145.522 70.1215L141.957 89.2625H143.994L146.414 86.7813L156.093 74.0206L172.266 53.698L179.398 45.6635L187.803 36.802L193.152 32.5484H203.34L210.726 43.6549L207.415 55.1159L196.972 68.3492L188.312 79.5739L175.896 96.2095L168.191 109.585L168.882 110.689L170.738 110.53L198.755 104.504L213.91 101.787L231.994 98.7149L240.144 102.496L241.036 106.395L237.852 114.311L218.495 119.037L195.826 123.645L162.07 131.592L161.696 131.893L162.137 132.547L177.36 133.925L183.855 134.279H199.774L229.447 136.524L237.215 141.605L241.8 147.867L241.036 152.711L229.065 158.737L213.019 154.956L175.45 145.977L162.587 142.787H160.805V143.85L171.502 154.366L191.242 172.089L215.82 195.011L217.094 200.682L213.91 205.172L210.599 204.699L188.949 188.394L180.544 181.069L161.696 165.118H160.422V166.772L164.752 173.152L187.803 207.771L188.949 218.405L187.294 221.832L181.308 223.959L174.813 222.777L161.187 203.754L147.305 182.486L136.098 163.345L134.745 164.2L128.075 235.42L125.019 239.082L117.887 241.8L111.902 237.31L108.718 229.984L111.902 215.452L115.722 196.547L118.779 181.541L121.58 162.873L123.291 156.636L123.14 156.219L121.773 156.449L107.699 175.752L86.304 204.699L69.3663 222.777L65.291 224.431L58.2867 220.768L58.9235 214.27L62.8713 208.48L86.304 178.705L100.44 160.155L109.551 149.507L109.462 147.967L108.959 147.924L46.6977 188.512L35.6182 189.93L30.7788 185.44L31.4156 178.115L33.7079 175.752L52.4285 162.873Z"/></svg>',
  } as const
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; worker-src blob:; img-src ${csp} data:; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'"><style>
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
  #arena-pets .skills-tools{display:grid;grid-template-columns:auto 1fr auto;gap:5px;align-items:center;padding:3px}
  #arena-pets .skills-tools select,#arena-pets .skills-tools input{grid-column:span 2;min-width:0;width:100%;box-sizing:border-box;background:var(--vscode-input-background,#282e38);color:inherit;font:inherit;border:1px solid var(--vscode-widget-border,#505563);border-radius:4px;padding:5px}
  #arena-pets .skills-tools output{grid-column:span 2}
  #arena-pets .skills-tools button[aria-pressed=true]{background:var(--vscode-button-background,#21659e);color:var(--vscode-button-foreground,white)}
  #arena-pets .skills-list{max-height:max(76px,calc(42vh - 118px));overflow-y:auto;scrollbar-width:thin}
  #arena-pets .skill-row:not([hidden]),#arena-pets .skill-row label{display:flex;align-items:center;gap:6px}
  #arena-pets .skill-row{border-top:1px solid var(--vscode-widget-border,#373d46);padding:4px}
  #arena-pets .skill-row label{flex:1;cursor:pointer}
  #arena-pets .skill-row input{accent-color:var(--vscode-focusBorder,#81b5ff)}
  #arena-pets .skill-row small{display:block;font-size:10px;text-transform:capitalize;color:var(--vscode-descriptionForeground,#aab6c6)}
  #arena-pets .skill-row .skill-tags[data-tier=ultimate]{color:var(--vscode-charts-yellow,#ffd17b)}
  #arena-pets .skill-row .skill-tags[data-tier=signature]{color:var(--vscode-charts-purple,#cfadff)}
  #arena-pets .skill-row .skill-tags{color:var(--vscode-textLink-foreground,#87c7ff);font-weight:600}
  #arena-controls #arena-pets .skill-row button{padding:3px 5px;font-size:11px}
  #arena-pets .skill-preview{width:min(480px,88vw);max-height:84vh;padding:12px;color:inherit;background:var(--vscode-menu-background,#1c2027);border:1px solid var(--vscode-menu-border,#48515b);border-radius:9px;font-size:12px;line-height:1.6}
  .skill-preview::backdrop{background:#040811ac}
  .skill-preview strong{font-size:14px}
  .skill-preview canvas{position:static;width:100%;height:auto;margin:8px 0;border-radius:5px}
  .skill-preview div:last-child{display:flex;gap:5px;flex-wrap:wrap;margin-top:8px}
  .skill-preview div:last-child button:last-child{margin-left:auto}
  #arena-hud{grid-template-columns:1fr 26px;gap:4px 8px;align-items:center;padding:2px 9px;grid-template-rows:repeat(3,minmax(0,1fr));height:clamp(54px,15vh,66px);max-height:66px;min-height:0;overflow:hidden}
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
  #spark-tools{grid-column:2;grid-row:1/-1;display:flex;flex-direction:column;align-items:center;justify-content:center}
  #spark-tools button{padding:0;width:23px;height:23px;display:grid;place-items:center;background:transparent;color:inherit;border:none}
  #spark-tools button:hover{background:var(--vscode-toolbar-hoverBackground,#ffffff18)}
  #spark-pin[aria-pressed=true]{color:var(--vscode-textLink-foreground,#82e8cc)}
  #spark-pin svg{width:17px;height:17px}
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

  #arena-hud{padding-block:0;row-gap:1px}
  #arena-hud .quota{line-height:13px;row-gap:1px}
  #arena-hud .meter{height:2px}
  #arena-hud [data-provider=google]{--quota-start:#5684d1;--quota-color:#70ceff}
  #hydrogen-link{display:flex;align-items:center;justify-content:space-between;color:inherit;border:0;background:none;font:600 12px/1.25 var(--vscode-font-family,sans-serif);padding:0;cursor:pointer}
  #hydrogen-link:hover{text-decoration:underline}
  #hydrogen-link span{color:var(--vscode-textLink-foreground,#80bdff);font-size:10px;font-weight:400}
  @media(max-width:420px){#arena-hud .quota-provider{gap:4px}}
  @media(max-width:345px){#hydrogen-link{font-size:10px}}
  @media(max-width:284px){#hydrogen-link span{display:none}}
  @media(max-width:310px){#arena-hud .quota .reset{display:none}#arena-hud [data-key=hp]{display:grid}#arena-hud .quota{grid-template-columns:auto auto}}

  body[data-settings=true]{display:block;font:14px/1.55 var(--vscode-font-family,system-ui)}
  #mini-tools{display:none}
  body[data-native=true] #mini-tools{display:flex;position:absolute;z-index:2;top:0;left:0;right:0;gap:5px;padding:6px;opacity:0;transition:opacity .16s;background:linear-gradient(#08111d99,transparent)}
  body[data-native=true]:hover #mini-tools,#mini-tools:focus-within{opacity:1}
  @media(max-height:190px){main{min-height:56px}}
  body[data-native=true] main{min-height:0}
  #mini-tools button{background:#0a111dcc;color:#fff;border:1px solid #ffffff2e;border-radius:8px;padding:0;width:29px;height:27px;font:18px system-ui}
  #mini-tools button:hover{background:#28435e}
  #mini-tools #mini-grip{flex:1;cursor:move;border:none;background:transparent;display:grid;place-content:center}
  #mini-grip:after{content:'';width:38px;height:4px;border-radius:3px;background:#ffffffb5;box-shadow:0 1px 4px #0007}
  body[data-native=true] #spark-pin,body[data-clean=true] #spark-meter,body[data-clean=true] #arena-hud{display:none}
  #spark-meter{display:grid;grid-template-columns:repeat(2,minmax(0,1fr)) auto auto;align-items:center;gap:clamp(7px,2vw,20px);padding:3px 10px;background:var(--vscode-sideBar-background,#17181c);font:11px/1.2 var(--vscode-font-family,sans-serif);font-variant-numeric:tabular-nums;border-top:1px solid #8883;flex:none}
  #spark-meter span{display:flex;gap:5px;align-items:center;min-width:0}
  #spark-meter strong{font-weight:600;white-space:nowrap}
  #spark-meter canvas{position:static;image-rendering:auto;width:0;flex:1;min-width:0;height:16px}
  #spark-meter small{font-size:10px;color:var(--vscode-descriptionForeground,#adb5c0);white-space:nowrap}
  #spark-meter b{grid-column:1/-1;font-size:10px;line-height:1;margin-bottom:-5px}
  @media(max-width:460px){#spark-meter{padding-inline:5px;column-gap:7px}}
  @media(max-width:300px){#spark-meter{column-gap:4px}#spark-meter small{font-size:9px;word-spacing:-1px}}
  @media(max-width:219px){#spark-meter small{display:none}#spark-meter{grid-template-columns:repeat(2,minmax(0,1fr))}}
  @media(max-width:345px),(max-height:280px){#spark-meter{font-size:10px;padding:2px 4px}#spark-meter span{gap:3px}#spark-meter canvas{height:12px}}
  @media(max-width:188px){#spark-meter canvas{display:none}#spark-meter span{justify-content:center}}
  body[data-settings=true] #spark-meter,body[data-settings=true] main,body[data-settings=true] #arena-hud{display:none}
  #arena-controls{max-width:940px;margin:auto;padding:clamp(14px,5vw,54px) 5% 60px;--edge:color-mix(in srgb,currentColor 16%,transparent);--accent:var(--vscode-textLink-foreground,#83d9c7)}
  #arena-controls header small,#arena-pets h3{text-transform:uppercase;letter-spacing:.14em;font-weight:650;font-size:11px;color:var(--accent)}
  #arena-hud .quota-provider[hidden],#spark-meter[hidden]{display:none}
  #arena-hud[data-rows="2"]{grid-template-rows:repeat(2,1fr);height:44px}
  #arena-hud[data-rows="2"] #spark-tools button{height:21px}
  #arena-hud:is([data-rows="1"],[data-rows="0"]){grid-template-rows:1fr;grid-template-columns:minmax(0,1fr) auto;height:26px}
  #arena-hud:is([data-rows="1"],[data-rows="0"]) #spark-tools{flex-direction:row}
  /* The upper edge of the usage bar. The area that can be grabbed is larger than the line. */
  #spark-grip{position:relative;z-index:3;flex:none;height:0;touch-action:none;cursor:ns-resize;outline:none}
  #spark-grip[hidden],body[data-clean=true] #spark-grip{display:none}
  #spark-grip:before{content:'';position:absolute;inset:-6px 0 -4px}
  #spark-grip:after{content:'';position:absolute;left:50%;top:-1px;width:34px;height:3px;margin-left:-17px;border-radius:3px;background:var(--vscode-descriptionForeground,#adb5c0);opacity:.55;transition:width .15s,margin .15s,opacity .15s,background .15s}
  #spark-grip:is(:hover,:focus-visible,[data-held]):after{width:72px;margin-left:-36px;opacity:1;background:var(--vscode-sash-hoverBorder,var(--vscode-focusBorder,#83d9c7))}
  #spark-detail{--type:1;flex:none;box-sizing:border-box;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;background:var(--vscode-sideBar-background,#17181c);border-top:1px solid #8883;font:calc(11px*var(--type))/1.35 var(--vscode-font-family,sans-serif);font-variant-numeric:tabular-nums;outline:none}
  #spark-detail[hidden],body[data-clean=true] #spark-detail,body[data-settings=true] #spark-detail{display:none}
  #spark-detail:focus-visible{box-shadow:inset 0 0 0 1px var(--vscode-focusBorder,#83d9c7)}
  .spark-cards{--type:1;font:calc(11px*var(--type))/1.35 var(--vscode-font-family,sans-serif)}
  :is(#spark-detail,.spark-cards) .cards{columns:calc(236px*var(--type));column-gap:1px;column-rule:1px solid #8883}
  :is(#spark-detail,.spark-cards) .card{padding:.65em .9em .75em;min-width:0;display:flex;flex-direction:column;gap:.5em;break-inside:avoid;box-shadow:0 1px 0 #8883}
  :is(#spark-detail,.spark-cards) header{display:flex;flex-wrap:wrap;align-items:center;gap:.1em .5em}
  :is(#spark-detail,.spark-cards) header .quota-provider-icon{width:1.2em;height:1.2em;flex:none}
  :is(#spark-detail,.spark-cards) header strong{font-weight:650;overflow-wrap:anywhere}
  :is(#spark-detail,.spark-cards) header span{margin-left:auto}
  :is(#spark-detail,.spark-cards) :is(header span,p,small){color:var(--vscode-descriptionForeground,#adb5c0);margin-block:0}
  :is(#spark-detail,.spark-cards) p{font-size:.94em}
  :is(#spark-detail,.spark-cards) .stack{position:relative;display:flex;height:.72em;border-radius:.2em;background:#8883;overflow:hidden}
  :is(#spark-detail,.spark-cards) .stack i{flex:none;height:100%;box-shadow:inset -1px 0 0 #0003}
  :is(#spark-detail,.spark-cards) .stack b{position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;background:var(--vscode-foreground,#fff)}
  :is(#spark-detail,.spark-cards) .parts{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(calc(178px*var(--type)),100%),1fr));gap:.15em 1.4em}
  :is(#spark-detail,.spark-cards) li{display:grid;grid-template-columns:.65em minmax(0,1fr) auto 3.3em;align-items:center;gap:.5em}
  :is(#spark-detail,.spark-cards) li i{width:.65em;height:.65em;border-radius:.15em;box-sizing:border-box;border:1px solid #8888}
  :is(#spark-detail,.spark-cards) li span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  :is(#spark-detail,.spark-cards) li :is(b,small){text-align:right;font-weight:600;font-size:1em}
  :is(#spark-detail,.spark-cards) li small{font-weight:400}
  :is(#spark-detail,.spark-cards) .limit{display:grid;grid-template-columns:3.4em minmax(20px,1fr) auto;align-items:center;gap:.1em .6em}
  :is(#spark-detail,.spark-cards) .limit b{font-weight:600}
  :is(#spark-detail,.spark-cards) .limit small{grid-column:2/-1;font-size:.94em}
  :is(#spark-detail,.spark-cards) .loads{display:grid;grid-template-columns:auto minmax(0,.6fr) minmax(0,1.4fr);gap:.35em .8em;align-items:center}
  :is(#spark-detail,.spark-cards) .loads div:not(.stack){min-width:0;display:grid;gap:.15em}
  :is(#spark-detail,.spark-cards) .loads b{font-weight:600}
  :is(#spark-detail,.spark-cards) .loads .stack{height:.4em}
  #spark-meter .own{font-style:normal;font-weight:600;white-space:nowrap}
  #spark-meter .own:after{content:" /";font-weight:400;opacity:.65}
  #spark-meter #fps{justify-self:end;white-space:nowrap}
  @media(max-width:420px){#spark-meter{grid-template-columns:repeat(2,minmax(0,1fr));row-gap:3px}#spark-meter #ram-size{display:block}}
  @media(max-width:219px){#spark-meter{grid-template-columns:1fr}#spark-meter #ram-size{display:none}}
  #spark-display{display:flex;flex-wrap:wrap;align-items:center;gap:8px 18px;padding:12px 0;border-bottom:1px solid var(--edge)}
  #spark-display span{margin-right:auto}
  #spark-display label{display:flex;gap:5px;align-items:center;cursor:pointer}
  #spark-collection{padding:14px 0;border-bottom:1px solid var(--edge);display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  #spark-collection b{margin-right:auto}
  #spark-collection details{width:100%;line-height:1.6}
  #spark-collection summary{color:var(--accent);cursor:pointer}
  #spark-collection ul{max-height:12rem;overflow:auto;padding-left:18px}
  #spark-graphics-note{flex:1 1 230px}
  #spark-mix{box-sizing:border-box;width:100%;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,266px),1fr));gap:9px 22px;padding:14px 0 6px;border-top:1px solid var(--edge);margin-top:12px}
  #spark-mix .mix-title,#spark-mix small{grid-column:1/-1;display:flex;justify-content:space-between;align-items:center;gap:8px}
  #spark-mix label{justify-content:space-between;min-width:0;margin:0}
  #spark-mix label:has(>input[type=checkbox]){justify-content:flex-start;gap:7px}
  #spark-mix .mix-title b{font-weight:600;letter-spacing:.015em}
  #spark-mix select{min-width:0;max-width:64%}
  #spark-mix input[type=range]{min-width:36px;flex:1;width:60px}
  #spark-mix output{text-align:right;font-variant-numeric:tabular-nums}
  #spark-mix .spark-level span{min-width:95px}
  #spark-mix small{line-height:1.45}
  #spark-display input{accent-color:var(--accent);margin:0}
  body:not([data-tasks=true]) #task-option{display:none}
  #top-task:not([hidden]){
    position:absolute;bottom:6px;right:6px;display:grid;place-items:center;width:22px;height:22px;
    border-radius:7px;background:#0b1423b8;box-shadow:0 1px 4px #0004,inset 0 0 0 1px #ffffff26;
    font:11px/1.3 var(--vscode-font-family,system-ui);font-variant-numeric:tabular-nums;cursor:help
  }
  body[data-clean=true] #top-task{display:none}
  main:has(#top-task:not([hidden])) #arena-interaction{right:32px}
  #arena-3d~#arena-interaction:not(:empty){width:fit-content;max-width:calc(100% - 20px);box-sizing:border-box;padding:3px 9px;border-radius:7px;background:#0b1423b8}
  #top-task img:not([hidden]){display:block;width:15px;height:15px;image-rendering:auto}
  #top-task i{font:600 10px/16px system-ui;color:#fff}
  #top-task:is(:hover,:focus){background:#101b2bec;outline:1px solid #ffffff70}
  #task-details{
    display:none;position:absolute;right:100%;bottom:0;padding:7px 9px;box-sizing:border-box;
    border:1px solid #ffffff25;border-radius:7px;background:#121923f7;box-shadow:0 4px 18px #0005;
    color:#eef5ff;white-space:nowrap;width:min(232px,100cqw - 34px);cursor:default
  }
  #top-task:is(:hover,:focus) #task-details{display:block}
  #task-details div{display:flex;gap:6px;justify-content:space-between;line-height:18px}
  #task-details label{overflow:hidden;text-overflow:ellipsis}
  #task-details header{font-size:10px;color:#a8bcd4;margin-bottom:3px}
  @media(max-height:190px){#task-details{padding-block:3px}#task-details div{line-height:14px}#task-details header{display:none}}
  #arena-controls h1{font-weight:600;letter-spacing:-.04em;font-size:32px;margin:0}
  #arena-controls p{margin:0 0 20px;opacity:.8}
  #arena-controls button,#arena-controls input,#arena-controls select{font:inherit;color:inherit;border-radius:6px;background:var(--vscode-input-background,#22272f);border:1px solid var(--edge);padding:6px 10px;min-width:0}
  #arena-controls button:hover{border-color:var(--accent)}
  #arena-controls :focus-visible{outline:2px solid var(--vscode-focusBorder,#81b5ff);outline-offset:2px}
  #arena-zoom,.pets-head{display:flex;align-items:center;gap:7px;flex-wrap:wrap;padding:14px 0;border-block:1px solid var(--edge)}
  #arena-zoom input{flex:1;accent-color:var(--accent);max-width:310px;padding:0}
  #arena-zoom span,.pets-head output{margin-right:auto}
  #arena-zoom-reset{min-width:64px!important}
  .pets-head{border-top:0}
  #arena-controls #arena-skills{background:var(--vscode-button-background,#206656);color:var(--vscode-button-foreground,white);padding-inline:20px}
  #arena-pets section{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(192px,100%),1fr));gap:8px}
  #arena-pets h3{grid-column:1/-1;margin:24px 0 2px}
  #arena-pets .pet-cell{position:relative;display:grid}
  #arena-pets .pet-cell [data-pet]{padding-right:46px}
  #arena-pets .pet-cell [data-pet]:after{flex:none}
  #arena-pets .pet-cell .name{min-width:0;overflow:hidden;text-overflow:ellipsis}
  #arena-pets .stay{position:absolute;right:8px;top:50%;transform:translateY(-50%);width:30px;height:30px;padding:0!important;display:grid;place-items:center;border-color:transparent!important;background:transparent!important;opacity:.45}
  #arena-pets .stay:hover:enabled{opacity:1}
  #arena-pets .stay[aria-pressed=true]{opacity:1;color:var(--accent)!important}
  #arena-pets .stay[aria-pressed=true] path{fill:color-mix(in srgb,currentColor 35%,transparent)}
  #arena-pets .stay:disabled{opacity:.18;cursor:default}
  #arena-controls [data-pet]{display:flex;align-items:center;text-align:left;gap:9px;background:transparent;min-height:58px}
  #arena-controls [data-pet][aria-pressed=true]{background:color-mix(in srgb,var(--accent) 7%,transparent)}
  #arena-controls [data-pet][aria-pressed=false]{opacity:.6}
  #arena-controls [data-pet]:after{content:'';width:8px;height:8px;border:1px solid currentColor;border-radius:50%;margin-left:auto}
  #arena-controls [data-pet][aria-pressed=true]:after{background:var(--accent);border-color:var(--accent)}
  #arena-controls [data-pet] canvas{position:static;width:42px;height:42px}
  #arena-pets .skills-tools{padding:18px 0;gap:10px;grid-template-columns:auto minmax(0,1fr) auto}
  #arena-pets .skills-list{max-height:none;overflow:visible}
  #arena-pets .skill-row{padding:10px 0;flex-wrap:wrap}
  #arena-pets .skill-row small{font-size:12px}
  @media(max-width:520px){.pets-head input{width:100%}#arena-pets .skill-row label{flex-basis:100%}}

  #spark-party{left:6px;right:auto!important;width:70px;padding:3px 4px!important;text-overflow:ellipsis}
  #spark-side #spark-seal{color:#ffe3a4;border-color:#e2c989a6;background:#163832e8}
  #spark-side #spark-seal[aria-pressed=true]{background:#317666}
  #spark-side #spark-seal[hidden],#spark-seals[hidden],body[data-clean=true] #spark-seals,body:has(#spark-loading[data-state=busy]) #spark-seals{display:none}
  #spark-seals{position:absolute;left:8px;bottom:30px;z-index:3;box-sizing:border-box;width:234px;max-width:calc(100% - 58px);max-height:calc(100% - 56px);overflow:auto;padding:8px 10px;background:linear-gradient(120deg,#122f32f5,#0d1726f5);border:1px solid #dbbd7899;border-radius:9px;color:#c4e1dc;font:500 11px/1.4 var(--vscode-font-family,system-ui)}
  #spark-seals strong{color:#f9d995;font-size:12px}
  #spark-seals p{margin:2px 0 6px}
  #spark-seals div{max-height:144px;overflow:auto}
  #spark-seals article{display:flex;align-items:center;gap:6px;border-top:1px solid #ffffff24;padding:4px 0;margin-top:5px;white-space:pre-line;overflow-wrap:anywhere}
  #spark-seals canvas{position:static;width:46px;height:46px;flex:none}
  #spark-seals button{border:1px solid #a9d4cf4d;background:#203c42;color:#ddf6ec;font:inherit;cursor:pointer;padding:4px 6px;border-radius:5px;margin:1px 4px 1px 0}
  #spark-seals button[aria-pressed=true]{color:#8bf0c6}
  #spark-seals button:hover{background:#386061}
  #spark-trio{position:absolute;left:8px;bottom:32px;z-index:3;box-sizing:border-box;max-width:calc(100% - 58px);max-height:calc(100% - 44px);overflow:auto;border:1px solid #edce9380;border-radius:9px;color:#ffdfa1;background:#131c2cf2;font:600 11px/1.4 var(--vscode-font-family,system-ui)}
  #spark-trio[hidden],body[data-clean=true] #spark-trio,body:has(#spark-loading[data-state=busy]) #spark-trio{display:none}
  #spark-trio summary{cursor:pointer;padding:5px 9px}
  #spark-trio[open]{width:288px;padding:3px 8px 8px}
  #spark-trio div{display:flex;gap:4px;flex-wrap:wrap}
  #spark-trio button{font:inherit;color:#dce9f6;background:#26364a;border:1px solid transparent;border-radius:6px;padding:4px 7px;cursor:pointer}
  #spark-trio button[data-order]:before{content:attr(data-order) '  ';color:#ffcf7c}
  #spark-trio button[aria-pressed=true]{border-color:#f0bc67;background:#53412d}
  #spark-trio button:last-child:not([data-pet]){float:right;color:#10232c;background:#8ed9c7}
  #spark-trio button:hover{border-color:#aed9ed}
  #spark-trio p{margin:7px 0;color:#cbd8e8;font-weight:400}
  #spark-trio span{display:block;font-size:10px;margin-top:4px}
  #spark-trio .chosen{color:#86ebc8}
  #spark-party option{background:#152239;color:#fff}
  #spark-group{left:80px;right:auto!important;width:48px;padding-inline:0!important}
  #spark-form{left:132px;right:auto!important}
  #spark-group[hidden]+#spark-form{left:80px}
  #spark-duel{left:146px;right:auto!important}
  #spark-group[hidden],#spark-form[hidden],#spark-duel[hidden]{display:none}
  #spark-form[hidden]+#spark-duel{left:80px}
  #spark-group:not([hidden])+#spark-form:not([hidden])+#spark-duel{left:198px}
  #spark-group:not([hidden])+#spark-form[hidden]+#spark-duel{left:132px}
  #spark-party,#spark-form,#spark-duel,#spark-group,#spark-3d{position:absolute;top:8px;right:8px;z-index:1;padding:3px 9px;border-radius:7px;font:700 11px/1.4 var(--vscode-font-family,system-ui);background:#0b1423b8;color:#eef5ff;border:1px solid #ffffff38}
  #spark-loading{position:absolute;inset:0;z-index:0;display:grid;place-content:center;justify-items:center;gap:7px;padding:20px;box-sizing:border-box;text-align:center;overflow:hidden;color:#eef5ff;font:12px/1.5 var(--vscode-font-family,system-ui);background:linear-gradient(#5f7288,#93a5b8 46%,#2f7c80 46.3%,#143f4b);transition:opacity .45s,visibility .45s}
  #spark-party:empty,#spark-group:empty,body:has(#spark-loading[data-state=busy]) :is(#spark-form,#spark-duel,#spark-side,#spark-card,#spark-watching,#spark-walking){visibility:hidden;transition:none!important}
  #spark-sessions{position:absolute;z-index:2;top:40px;left:7px;max-width:calc(100% - 52px);color:#f0f6ff;background:rgba(14,27,43,.92);border:1px solid #bce7ff36;border-radius:10px;font:500 12px/1.45 var(--vscode-font-family,system-ui);box-shadow:0 3px 14px #07152728}
  #spark-sessions summary{cursor:pointer;list-style:none;padding:5px 9px;font-weight:650;color:#ffedbc;white-space:nowrap}
  #spark-sessions summary::-webkit-details-marker{display:none}
  #spark-sessions summary:after{content:'⌄';float:right;margin-left:9px;color:#c0cfdf}
  #spark-sessions[open] summary:after{content:'⌃'}
  #spark-sessions summary:focus-visible{outline:2px solid #8ff0db;border-radius:9px}
  #spark-sessions summary b{margin-left:8px;color:#ffdc77}
  #spark-sessions ul{margin:0;padding:0 9px;box-sizing:border-box;width:min(296px,calc(100cqw - 58px));max-height:min(48vh,298px);overflow:auto;overscroll-behavior:contain}
  #spark-sessions li{display:grid;grid-template-columns:12px auto minmax(0,1fr) auto 18px;align-items:center;gap:1px 6px;padding:6px 0;border-top:1px solid #cfeeff20;--light:#b6c9e3}
  #spark-sessions i{font:700 12px/1 system-ui;color:var(--light);text-align:center}
  #spark-sessions li span{grid-column:2/3;color:var(--light);font-size:11px}
  #spark-sessions li strong{font:600 12px/1.4 system-ui}
  #spark-sessions li time{font-variant-numeric:tabular-nums;color:#d3e1ec;font-size:11px}
  #spark-sessions li small{grid-column:3/-1;color:#b2c2d7;font-size:11px;text-align:right}
  #spark-sessions li small,#spark-sessions .nickname{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  #spark-sessions li button,#spark-sessions li input{font:inherit;background:none;min-width:0;border:0;padding:1px;color:#cfdeee;cursor:pointer}
  #spark-sessions li input{background:#0e1c2a;cursor:text}
  #spark-sessions li .nickname{text-align:left}
  #spark-sessions li .pin{font:16px/1 system-ui;color:#a2b4c6}
  #spark-sessions li .pin[aria-pressed=true]{color:#ffe09b}
  #spark-sessions li button:hover{background:#ffffff1a;border-radius:4px}
  #spark-sessions li :focus-visible{outline:1px solid #81edbb}
  main{container:island/inline-size}
  @container island (min-width:740px){
    #spark-sessions ul{width:498px}
    #spark-sessions li{grid-template-columns:12px 64px minmax(0,1fr) 90px 40px 122px 18px;gap:4px}
    #spark-sessions li span{grid-area:1/4}
    #spark-sessions li time{grid-area:1/5;text-align:right}
    #spark-sessions li small{grid-area:1/6}
    #spark-sessions li .pin{grid-area:1/7}
  }
  /* Low and just wide enough for a row of buttons: the list ends before the row. */
  @media(max-height:420px){@container island (min-width:431px) and (max-width:500px){#spark-sessions ul{width:calc(100cqw - 204px)}}}
  @container island (max-width:315px){#spark-sessions li span{grid-column:2/-1}#spark-sessions li small{grid-column:2/-1;text-align:left}}
  #spark-sessions [data-state=working]{--light:#81edbb}
  #spark-sessions [data-state=approval]{--light:#ffdc77}
  #spark-sessions [data-state=testing]{--light:#91caff}
  #spark-sessions [data-state=completed]{--light:#c4efdb}
  #spark-sessions [data-state=failed]{--light:#ffb47e}
  body[data-native=true] #spark-sessions,body[data-clean=true] #spark-sessions,body:has(#spark-loading[data-state=busy]) #spark-sessions{display:none}
  @media(max-height:165px){#spark-sessions{display:none}}
  @container island (max-width:204px){#spark-sessions{display:none}}
  #spark-side{position:absolute;top:36px;right:8px;z-index:1;display:flex;flex-direction:column;align-items:flex-end;gap:4px;pointer-events:none}
  #spark-side>*{pointer-events:auto}
  #spark-camera{display:grid;grid-template-columns:repeat(3,28px);gap:3px;padding:4px;border-radius:10px;background:#0b142380;border:1px solid #ffffff24;transition:opacity .2s,transform .2s;transform-origin:top right}
  body[data-spark-camera=folded] #spark-camera{display:none}
  #spark-extras{display:flex;flex-direction:column;gap:4px}
  #spark-side button{width:28px;height:24px;padding:0;display:grid;place-items:center;border-radius:7px;font:700 11px/1 var(--vscode-font-family,system-ui);background:#0b1423b8;color:#eef5ff;border:1px solid #ffffff38;cursor:pointer;touch-action:none;user-select:none}
  #spark-side button:hover{background:#1c3049}
  #spark-side button:focus-visible{outline:2px solid #8ff0db;outline-offset:1px}
  #spark-side #spark-spin{font-size:17px}
  #spark-side button:active,#spark-side button[aria-pressed=true]{background:#238b7a;border-color:#7fe3cf}
  #spark-lens[aria-expanded=true] .more,#spark-lens[aria-expanded=false] .less{display:none}
  body[data-spark-camera=open] #spark-card{width:min(286px,calc(100% - 122px))}
  :is(#spark-form,#spark-duel)[aria-busy=true]{background:#7a5a1e!important;border-color:#ffd98a!important;animation:spark-wait 1.3s ease-in-out infinite}
  @keyframes spark-wait{50%{box-shadow:0 0 0 3px #ffd98a55}}
  #spark-sound[aria-pressed=true] .off,#spark-sound[aria-pressed=false] .on{display:none}
  @media(max-height:420px){#spark-extras{flex-direction:row}}
  @media(max-height:320px){body[data-spark-camera=open] #spark-extras{display:none}}
  @media(max-height:290px){#spark-side button{height:19px}#spark-side,#spark-camera{gap:2px}}
  @media(max-height:245px){#spark-side{transform:scale(.82);transform-origin:top right}#spark-camera>:nth-child(n+10){display:none}}
  @media(max-height:210px){#spark-side{display:none}}
  :is(#spark-watching,#spark-walking){position:absolute;left:50%;bottom:36px;z-index:1;transform:translateX(-50%);display:flex;align-items:center;gap:4px;max-width:calc(100% - 20px);box-sizing:border-box;padding:4px;border-radius:16px;background:#0b1423d9;color:#eef5ff;border:1px solid #ffffff38;font:600 12px/1.3 var(--vscode-font-family,system-ui)}
  :is(#spark-watching,#spark-walking)[hidden]{display:none}
  :is(#spark-watching,#spark-walking) span{min-width:0;padding:0 4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  :is(#spark-watching,#spark-walking) button{flex:none;width:24px;height:24px;padding:0;border-radius:50%;font:700 15px/1 var(--vscode-font-family,system-ui);background:#1c2c45;color:#eef5ff;border:1px solid #ffffff30;cursor:pointer}
  #spark-walking button[aria-pressed=true]{background:#238b7a;border-color:#7fe3cf}
  body[data-spark-walk=on] :is(#spark-form,#spark-duel){visibility:hidden}
  #spark-walking button.wide{width:auto;padding:0 10px;border-radius:12px;font-size:12px;background:#1f6d60;border-color:#8ff0db66}#spark-walking button.wide:hover{background:#2a8a79}#spark-walking button[hidden]{display:none}
  :is(#spark-watching,#spark-walking) button:hover{background:#2a4166}
  :is(#spark-watching,#spark-walking) button:focus-visible{outline:2px solid #8ff0db;outline-offset:1px}
  #spark-volume,.spark-slider{display:flex;align-items:center;gap:8px;margin-top:6px}
  #spark-volume input,.spark-slider input{width:140px}
  .spark-level{white-space:nowrap}.spark-level span{min-width:84px}.spark-level output{min-width:3.2em}label:has(>input:disabled){opacity:.5}
  .spark-choice{display:flex;align-items:center;gap:8px;margin-top:6px}.spark-choice span{min-width:74px}
  .spark-choice select{font:inherit;padding:3px 6px;border-radius:4px;color:var(--vscode-dropdown-foreground,inherit);background:var(--vscode-dropdown-background,#222);border:1px solid var(--vscode-dropdown-border,var(--edge))}
  .spark-slider span{min-width:74px}
  #spark-card{position:absolute;left:8px;bottom:34px;z-index:1;width:min(286px,calc(100% - 52px));max-height:46%;box-sizing:border-box;overflow:auto;overscroll-behavior:contain;padding:9px 11px 10px;border-radius:10px;background:#0b1423e6;color:#eef5ff;border:1px solid #ffffff38;font:12px/1.45 var(--vscode-font-family,system-ui);scrollbar-width:thin}
  #spark-card[hidden]{display:none}
  #spark-card header{display:flex;align-items:start;justify-content:space-between;gap:8px;margin-bottom:5px}
  #spark-card header strong{display:block;font-size:14px;line-height:1.25}
  #spark-card .gen{color:#b9c8dc;font-size:11px}
  #spark-card .tools{display:flex;gap:3px;flex:none}
  #spark-card button{min-width:24px;height:22px;padding:0 7px;border-radius:6px;font:700 11px/1 var(--vscode-font-family,system-ui);background:#1c2c45;color:#eef5ff;border:1px solid #ffffff30;cursor:pointer}
  #spark-card button:hover{background:#2a4166}
  #spark-card button:focus-visible{outline:2px solid #8ff0db;outline-offset:1px}
  #spark-card .types{display:flex;gap:4px;margin-bottom:6px}
  #spark-card .types span{padding:1px 8px;border-radius:9px;font-size:11px;font-weight:600;color:#fff}
  #spark-card p{margin:0 0 7px}
  #spark-card .acts{display:flex;gap:5px;margin-bottom:8px}
  #spark-card button[aria-pressed=true]{background:#238b7a;border-color:#7fe3cf}
  #spark-card dl{display:grid;grid-template-columns:auto 1fr;gap:3px 9px;margin:0}
  #spark-card dt{color:#b9c8dc}
  #spark-card dd{margin:0}
  #spark-loading[data-state=done]{opacity:0;visibility:hidden;pointer-events:none}
  #spark-loading .title{font-size:17px;letter-spacing:.02em;text-shadow:0 1px 5px #0b1423b0}
  #spark-loading .line{text-shadow:0 1px 4px #0b1423c0}
  #spark-loading .bar{width:min(210px,62vw);height:6px;padding:2px;background:#0b1423a8;border:1px solid #ffffff40}
  #spark-loading .fill{display:block;height:100%;width:6%;background:#ffcf7a;transition:width .3s}
  #spark-loading[data-state=stopped] .bar{display:none}
  #spark-loading .gate{position:relative;width:132px;height:112px;margin-bottom:6px}
  #spark-loading .gate i{position:absolute;display:block}
  #spark-loading .halo{left:26px;top:4px;width:80px;height:80px;border-radius:50%;background:radial-gradient(#ffe2a0b8,#ffcf7a00 70%);animation:spark-breathe 2.4s ease-in-out infinite}
  #spark-loading .moon{left:52px;top:30px;width:28px;height:28px;border-radius:50%;background:#ffe9b8}
  #spark-loading .roof{left:8px;top:14px;width:116px;height:11px;background:#2b2a33;box-shadow:0 6px 0 -1px #a63a2b;clip-path:polygon(0 -20%,100% -20%,95% 200%,5% 200%)}
  #spark-loading .beam{left:20px;top:38px;width:92px;height:7px;background:#a63a2b}
  #spark-loading :is(.left,.right){top:24px;width:9px;height:72px;background:linear-gradient(90deg,#c14a34,#8f2f26)}
  #spark-loading .left{left:29px}
  #spark-loading .right{right:29px}
  #spark-loading .water{left:0;bottom:0;width:132px;height:16px;background:repeating-linear-gradient(90deg,#c9fff400 0 9px,#c9fff4a0 9px 22px,#c9fff400 22px 31px);animation:spark-drift 2.2s linear infinite;clip-path:polygon(0 0,100% 0,100% 2px,0 2px,0 7px,100% 7px,100% 9px,0 9px,0 14px,100% 14px,100% 100%,0 100%)}
  @keyframes spark-breathe{50%{opacity:.45;transform:scale(.9)}}
  @keyframes spark-drift{to{background-position:31px 0}}
  @media(max-height:230px){#spark-loading .gate{display:none}}
  @media(prefers-reduced-motion:reduce){#spark-loading *,#spark-form,#spark-duel{animation:none!important}}
  #spark-fold{position:absolute;top:8px;right:8px;z-index:1;width:28px;height:24px;padding:0;display:grid;place-items:center;border-radius:7px;background:#0b1423b8;color:#eef5ff;border:1px solid #ffffff38;cursor:pointer}
  #spark-fold:hover{background:#1c3049}
  #spark-fold:focus-visible{outline:2px solid #8ff0db;outline-offset:1px}
  #spark-fold[aria-expanded=true] .more,#spark-fold[aria-expanded=false] .less{display:none}
  body[data-spark-tools] #spark-3d{right:42px}
  body[data-spark-tools] :is(#spark-party,#spark-group,#spark-form,#spark-duel,#spark-extras,#spark-3d){transition:opacity .22s,transform .22s,visibility .22s}
  body[data-spark-tools=folded] :is(#spark-party,#spark-group,#spark-form,#spark-duel,#spark-extras,#spark-3d){visibility:hidden;opacity:0;transform:translateY(-6px);pointer-events:none}
  /* The bar of the miniplayer lies over the top edge. */
  body[data-native=true] :is(#spark-fold,#spark-party,#spark-group,#spark-form,#spark-duel){top:42px!important}
  body[data-native=true] #spark-side{top:70px}
  @media(prefers-reduced-motion:reduce){body[data-spark-tools] :is(#spark-party,#spark-group,#spark-form,#spark-duel,#spark-extras,#spark-3d){transition:none}}
  #spark-3d:hover{background:#1c3049}
  #spark-3d[aria-pressed=true]{background:#2f8f7d;border-color:#8ff0db}
  #spark-3d:disabled{opacity:.6}
  body[data-native=true] #spark-3d,body[data-clean=true] #spark-3d{display:none}
  /* A side bar or a low panel: everything over the island gets smaller, so that the island keeps the view.
     The widths are fixed, so the row fits with the letters of every system. --row is the height of one line of buttons. */
  @media(max-height:330px){${small}}
  @container island (max-width:430px){${small}}
  @media(min-height:301px){@container island (max-width:430px){#spark-extras{flex-direction:column}}}
  @media(max-height:410px){@container island (max-width:430px){body[data-spark-camera=open] #spark-extras{flex-direction:row}}}
  @media(max-height:290px){#spark-side button{height:19px}#spark-side,#spark-camera{gap:2px}}
  /* The open list of sessions needs the width: what would lie under it waits until it closes. */
  @container island (max-width:430px){body[data-spark-camera=open]:has(#spark-sessions[open]) #spark-camera{visibility:hidden}}
  @media(max-height:410px){@container island (max-width:430px){body[data-spark-camera=open]:has(#spark-sessions[open]) #spark-extras{visibility:hidden}}}
  @media(max-height:300px){@container island (max-width:430px){body:has(#spark-sessions[open]) #spark-extras{visibility:hidden}}}
  /* Several groups of pets, or a very narrow view: Evolve and Duel take a second line. */
  @container island (max-width:258px){
    #spark-group:not([hidden])~#spark-form{left:6px!important}
    #spark-group:not([hidden])~#spark-duel{left:55px!important}
    #spark-group:not([hidden])~#spark-form[hidden]+#spark-duel{left:6px!important}
    body[data-spark-tools] #spark-group:not([hidden])~:is(#spark-form,#spark-duel){top:calc(var(--top) + var(--row))!important}
    body[data-spark-tools=open]:has(#spark-group:not([hidden])) #spark-sessions{top:calc(var(--top) + 2*var(--row))}
  }
  @container island (max-width:216px){
    #spark-party~#spark-form{left:6px!important}
    #spark-form:not([hidden])+#spark-duel{left:55px!important}
    #spark-form[hidden]+#spark-duel{left:6px!important}
    body[data-spark-tools] :is(#spark-form,#spark-duel){top:calc(var(--top) + var(--row))!important}
    body[data-spark-tools=open] #spark-sessions{top:calc(var(--top) + 2*var(--row))}
  }

  img{display:none}
  ${dockCSS}${settingsCSS}</style></head><body data-hidden-pets="${hidden.join(',')}">
  <svg width="0" height="0" style="position:absolute" aria-hidden="true">
    <filter id="terrain-detail" color-interpolation-filters="sRGB">
      <feConvolveMatrix order="3" kernelMatrix="0 -0.18 0 -0.18 1.72 -0.18 0 -0.18 0" preserveAlpha="true"/>
    </filter>
  </svg>
  <div id="mini-tools">
    <button id="mini-grip" aria-label="Drag window" title="Drag to move" tabindex="-1"></button>
    <button id="mini-clean" aria-label="Toggle stats" title="Toggle stats" aria-pressed="false"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 14V8M8 14V2M13 14V5"/></svg></button>
    <button id="mini-restore" aria-label="Return to Spark" title="Return to Spark">&#8598;</button>
    <button id="mini-close" aria-label="Close" title="Close (Esc)">&times;</button>
  </div>
  <main><canvas id="arena" tabindex="0" style="touch-action:none" aria-label="Interactive pet world. Touch or stroke a pet, or tap water or land. Press Enter to greet a pet."></canvas><div id="arena-interaction" aria-live="polite" style="position:absolute;bottom:8px;left:10px;right:10px;pointer-events:none;font-size:11px;color:#d1ddec;text-shadow:0 1px 3px #000"></div>
    <button id="spark-3d" aria-pressed="false" aria-label="3D island" title="Switch to the 3D island">3D</button>
    <div id="top-task" tabindex="0" role="group" hidden>
      <img alt="" hidden><i></i><div id="task-details"></div>
    </div>
  </main>
  <div id="spark-meter" role="group" aria-label="System usage">
    <span>CPU <em class="own" id="cpu-own">&mdash;</em><strong id="cpu-value">&mdash;</strong><canvas id="cpu-plot" width="240" height="32" aria-hidden="true"></canvas></span>
    <span>RAM <em class="own" id="ram-own">&mdash;</em><strong id="ram-value">&mdash;</strong><canvas id="ram-plot" width="240" height="32" aria-hidden="true"></canvas></span><small id="ram-size"></small><span id="fps" title="Frames per second · measured / target">FPS <strong id="fps-value">&mdash;</strong></span>
  </div>
  <footer id="arena-hud" role="group" aria-label="Usage and settings">
    <div class="quota-head" aria-hidden="true"><span></span><span>5h</span><span>Week</span></div>
    ${(["codex","claude"] as const).map(id=>`
      <div class="quota-provider" data-provider="${id}" role="group" aria-label="${id === "claude" ? "Claude Code" : "Codex"} usage">
        <span class="quota-provider-name">${providerIcons[id]}<span>${id === "claude" ? "Claude" : "Codex"}</span></span>
        ${["mp","st","hp"].map(key=>`<div class="quota" data-key="${key}" data-window-label="${key === "mp" ? "5h" : key === "hp" ? "Ctx" : "Week"}"><output>&mdash;</output><div class="meter" role="progressbar"><i></i></div><span class="reset"></span></div>`).join("")}
      </div>`).join("")}
    <div class="quota-provider" data-provider="google" role="group" aria-label="Gemini 4 Hydrogen via Google">
      <span class="quota-provider-name" title="Gemini 4 Hydrogen via Copilot">${providerIcons.google}<span>Gemini</span></span>
      <div id="hydrogen-day" class="quota" data-key="day" data-window-label="Day"><output>100%</output><div class="meter" role="progressbar"><i></i></div><span class="reset"></span></div>
      <button id="hydrogen-link"><strong>20/20</strong><span>Quota &#8599;</span></button>
      <div class="quota" data-key="hp" data-window-label="Ctx" title="Remaining context from latest reported Hydrogen prompt tokens (1M)."><output>&mdash;</output><div class="meter"><i style="background:#72baff"></i></div></div>
    </div>
    <div id="spark-tools">
    <button id="spark-pin" title="Pin Spark miniplayer" aria-label="Pin Spark miniplayer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><rect x="11" y="11" width="8" height="6" rx="1" fill="currentColor" stroke="none"/><path d="M5 7l4 4M5 11h4V7"/></svg></button>
    <button id="arena-options" aria-label="Pet settings" title="Open Spark settings in a new tab"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><ellipse cx="4" cy="10" rx="2.4" ry="3"/><ellipse cx="9" cy="5.5" rx="2.4" ry="3.3"/><ellipse cx="15" cy="5.5" rx="2.4" ry="3.3"/><ellipse cx="20" cy="10" rx="2.4" ry="3"/><path d="M5 18Q5 16 9 12Q12 9 15 12Q19 16 19 18Q19 22 15 21Q12 20 9 21Q5 22 5 18"/></svg></button>
    </div>
  </footer>
  <div id="arena-controls" hidden>
${settingsPage({
      pets:`<h2>Pet appearance</h2>
      <div id="arena-zoom" role="group" aria-label="Pet size"><span>Pet size</span><input id="arena-pet-scale" aria-label="Pet size in percent" type="range" min="25" max="250" step="5" value="100"><button id="arena-zoom-out" aria-label="Smaller pets" title="Smaller pets (minimum 25%)">-</button><button id="arena-zoom-reset" aria-label="Reset pet size to 100%" title="Reset pet size to 100%">100%</button><button id="arena-zoom-in" aria-label="Larger pets" title="Larger pets (maximum 250%)">+</button></div>
      <label class="spark-slider"><span>Pet aura</span><input id="spark-aura-option" type="range" min="0" max="150" step="10" value="100"><output>100%</output></label>
      <h2>Island visitors</h2>
      <p>Choose pets for both islands. Select the house to keep a pet on the 3D island.</p>
      <div id="arena-pets"></div>`,
      world:`<h2>Island &amp; seasons</h2>
      <label><input id="spark-3d-option" type="checkbox">3D island (preview)</label>
      <label class="spark-choice"><span>Season</span><select id="spark-season-option">${choices(SEASON_CHOICES,SEASON_NAMES)}</select></label>
      <label><input id="spark-glitter-option" type="checkbox" checked>Snow &amp; ice sparkles</label>
      <label><input id="spark-festivals-option" type="checkbox" checked>Festivals and rare nights</label>
      <p>Special events follow your calendar. Use “Preview a Spark 3D Festival” to see one now.</p>
      <h2>Ancients · Lantern Valley</h2>
      <label><input id="spark-ancients-option" type="checkbox" checked>Let an Ancient wake by itself</label>
      <p>The mountains behind the Valley are a god of the Age of Stone, held by a seal. From time to time the seal breaks and they stand up. The camera steps back, all pets seal it again together, and after about two minutes the Valley is as it was.</p>
      <div><button id="spark-wake-ancient">Wake the Stone Ancient now</button></div>
      <h2>Disasters of the legends · Lantern Valley</h2>
      <label><input id="spark-disasters-option" type="checkbox" checked>Let a legend change the Valley by itself</label>
      <p>About every half hour one of the seven legends below may change the whole Valley for less than a minute, if it is there. Afterwards everything is as it was. If you call a legend that is not there, the altar brings it first.</p>
      <label class="spark-choice"><span>Disaster</span><select id="spark-disaster-kind">${DISASTERS.map(k=>'<option value="'+k+'">'+DISASTER_NAMES[k].legend+' · '+DISASTER_NAMES[k].title+'</option>').join('')}</select></label>
      <div><button id="spark-call-disaster">Call it now</button></div>
      <h2>Ruins of the lost age · Lantern Valley</h2>
      <label><input id="spark-ruins-option" type="checkbox" checked>Let ruins appear by themselves</label>
      <p>About every twenty minutes one of five buildings of a forgotten civilisation appears over the Valley for about a minute, each time at another place. Every one of them does something else with your pets, and then it is gone.</p>
      <label class="spark-choice"><span>Ruin</span><select id="spark-ruin-kind">${RUINS.map(k=>'<option value="'+k+'">'+RUIN_NAMES[k].name+' · '+RUIN_NAMES[k].title+'</option>').join('')}</select></label>
      <div><button id="spark-raise-ruin">Raise it now</button></div>
      <h2>Rare signs in the sky · Lantern Valley</h2>
      <label><input id="spark-signs-option" type="checkbox" checked>Let signs come by themselves</label>
      <p>Seven signs that you may not see for days. The rarer one is, the more it changes, and each may bring something else with it: a ruin, a disaster, or the Ancient. What you have seen is kept in the sky almanac under System.</p>
      <label class="spark-choice"><span>Sign</span><select id="spark-sign-kind">${SIGNS.map(k=>'<option value="'+k+'">'+SIGN_NAMES[k].name+' · '+SIGN_NAMES[k].rarity+'</option>').join('')}</select></label>
      <p id="spark-sign-note"></p>
      <div><button id="spark-call-sign">Show it now</button></div>
      <h2>Will of the legends</h2>
      <label><input id="spark-wills-option" type="checkbox" checked>Legends remember and choose for themselves</label>
      <p>They remember who has beaten them and come back for it, stand by their friends and shield them, hold ground of their own, and keep away from what is stronger. How they begin follows their stories; the rest happens on your island and is kept when you close VS Code. A close-up of a pet shows whom it stands by.</p>
      <h2>Three seals · Lantern Valley</h2>
      <p>Stones gather over the lake at 05:30–05:50 and 21:30–21:50 local time. Tap the floating lights to summon the shrine for three minutes. Choose a trio before the first seal, or leave it on Auto. Tap the bell on three golden flashes to reveal their resonance.</p>
      <div><button id="spark-sunwake">Preview Sunwake</button> <button id="spark-moonwell">Preview Moonwell</button></div>
      <h2>Exploration</h2>
      <label><input id="spark-roam-option" type="checkbox">Pets roam the whole map</label>
      <label><input id="spark-through-option" type="checkbox">See through scenery</label>
      <details><summary>Camera &amp; island shortcuts</summary>
        <p>Drag to turn, swipe with two fingers to move and pinch to zoom. W and S move forward and back. Press R to rotate or 0 to reset.</p>
        <p>T toggles tools. K opens camera controls. C starts or stops a tour. F switches roaming. Double-click a pet for details.</p>
      </details>`,
      spirits:`<h2>Island spirits</h2>
      <p>Set the number of spirits in the 3D world to 0% to hide them.</p>
      <label class="spark-choice"><span>Spirit style</span><select id="spark-spirit-style-option">${choices(SOUL_STYLES,SOUL_NAMES)}</select></label>
      <label class="spark-slider"><span>Population</span><input id="spark-spirits-option" type="range" min="0" max="200" step="25" value="100"><output>100%</output></label>
      <label class="spark-slider"><span>Spirit size</span><input id="spark-spirit-size-option" type="range" min="60" max="200" step="10" value="100"><output>100%</output></label>`,
      audio:`<section id="spark-mix" aria-label="Sound mixer">
      <div class="mix-title"><b>Island audio</b><label><input id="spark-sound-option" type="checkbox">Sound</label></div>
      <label class="spark-choice"><span>Mode</span><select id="spark-sound-mode">${choices(Object.keys(modes) as (keyof typeof modes)[],modes)}<option value="silent">Silent</option></select></label>
      <label class="spark-choice"><span>Bell</span><select id="spark-bell-events">${choices(Object.keys(bells) as (keyof typeof bells)[],bells)}</select></label>
      <small id="spark-mix-note" aria-live="polite"></small>
      ${channelKeys.map(k=>{const [,label,value]=channels[k],id=k==='volume'?'volume-option':k==='petVolume'?'pet-volume':k+'-volume'
        return '<label class="spark-slider spark-level"><span>'+label+'</span><input id="spark-'+id+'" data-channel="'+k+'" type="range" min="0" max="100" step="1" value="'+value+'"><output>'+value+'%</output></label>'
      }).join('')}
      <label><input id="spark-pet-sound-option" type="checkbox" checked>Pet voices &amp; steps</label>
      <small>Walk closer to hear the landscape. Click the island to start audio. M mutes everything, including the bell.</small>
    </section>`,
      activity:`<h2>Activity monitor</h2>
      <div id="spark-display" role="group" aria-label="Show in Spark">
      <span>Show in Spark</span>
      <label><input type="checkbox" value="system" checked>CPU &amp; RAM</label>
      <label id="task-option"><input type="checkbox" value="tasks" checked>Top RAM app</label>
      <label><input type="checkbox" value="codex" checked>Codex</label>
      <label><input type="checkbox" value="claude" checked>Claude</label>
      <label><input type="checkbox" value="google" checked>Gemini</label>
    </div>
      <label class="spark-choice"><span>Position</span><select id="spark-dock-option">${choices(DOCKS,DOCK_NAMES)}</select></label>
      <label class="spark-choice"><span>Context</span><select id="spark-place-option">${choices(PLACES,PLACE_NAMES)}</select></label>
      ${['Usage','Context'].map(name=>`<label class="spark-slider"><span>${name} size</span><input id="spark-${name.toLowerCase()}-size-option" type="range" min="${SIZES[0]}" max="${SIZES[1]}" step="5" value="100"><output>100%</output></label>`).join('')}
      <p>Large sizes need a wider panel, so they stop where the island needs the room. On the right, pull the edge of the panel to change its width: the wider it is, the more it tells. A panel that is too narrow for both shows it below. Automatic takes the right side while the panel is wide and low. Own panels for the context of Claude and Codex are possible on the right, from a width of 536 pixels: side by side where there is room, otherwise one above the other.</p>
      <h2>Island reactions</h2>
      <label><input id="spark-reactions-option" type="checkbox" checked>React to my work</label>
      <p>The 3D island responds to Claude and Codex activity and test results. Adjust the completion bell in Audio.</p>`,
      system:`<h2>3D performance</h2>
      <label class="spark-choice"><span>Graphics</span><select id="spark-graphics-option">${choices(graphicsModes,labels)}</select></label>
      <small id="spark-graphics-note"></small>
      <section id="spark-collection" aria-label="Spark collection">
      <b>My collection</b>
      <button id="spark-export">Export backup</button>
      <button id="spark-restore">Restore backup…</button>
      <details><summary>Relic memories</summary><ul id="spark-history"></ul></details>
      <details><summary>Sky almanac</summary><ul id="spark-almanac"></ul></details>
      <details><summary>Bonds of the legends</summary><ul id="spark-bonds"></ul><button id="spark-bonds-forget">Let them forget everything</button></details>
    </section>`
    })}
  </div><div id="arena-details" hidden></div><div id="arena-status" role="status">Loading pets...</div>
  <img id="arena-regigigas" src="${regigigas}" alt="">${portal.map((url,i)=>`<img id="arena-${['hoopa-unbound','mega-latias','mega-latios','koraidon','miraidon'][i]}" src="${url}" alt="">`).join('')}${riders.map((url,i)=>`<img id="arena-${['calyrex-ice-rider','calyrex-shadow-rider','mega-heatran','terapagos-stellar'][i]}" src="${url}" alt="">`).join('')}${avian.map((url,i)=>`<img id="arena-${['ho-oh','lugia','mega-mewtwo-x','mega-mewtwo-y'][i]}" src="${url}" alt="">`).join('')}${galar.map((url,i)=>`<img id="arena-${['zacian-crowned','zamazenta-crowned','eternatus','eternatus-eternamax'][i]}" src="${url}" alt="">`).join('')}${kalos.map((url,i)=>`<img id="arena-${['xerneas','yveltal','zygarde-complete','mega-zygarde-complete'][i]}" src="${url}" alt="">`).join('')}${unova.map((url,i)=>`<img id="arena-${['reshiram','zekrom','kyurem','kyurem-white','kyurem-black'][i]}" src="${url}" alt="">`).join('')}${necrozma.map((url,i)=>`<img id="arena-necrozma-${['normal','dawn','dusk','ultra'][i]}" src="${url}" alt="">`).join('')}${celestial.map((url,i)=>`<img id="arena-${['lunala','solgaleo'][i]}" src="${url}" alt="">`).join('')}${creation.map((url,i)=>`<img id="arena-${['palkia','dialga','giratina'][i]}" src="${url}" alt="">`).join('')}<img id="arena-arceus" src="${arceus}" alt=""><img id="valley-gardens" src="${gardens}" alt=""><img id="valley-isles" src="${isles}" alt=""><img id="valley-image" src="${valleyImage}" alt=""><img id="arena-ray" src="${ray}" alt=""><img id="arena-groudon" src="${groudon}" alt=""><img id="arena-kyogre" src="${kyogre}" alt="">${deoxys.map((url,i)=>`<img id="arena-deoxys-${['normal','attack','defense','speed'][i]}" src="${url}" alt="">`).join('')}<script nonce="${nonce}" src="${script}"></script></body></html>`
}

/** Defer sprite sheets until the 2D fallback starts. Keep their addresses for a computer that has to fall back to 2D. */
export function with3D(markup:string,script:string){
  return markup.replace("default-src 'none';", "default-src 'none'; connect-src blob:;").replace(/(<img [^>]*?)\bsrc="/g,'$1data-src="').replace('<body ',()=>'<body data-world3d="'+script+'" ')
}

const miniType='pixelPet.sparkMini'
type Surface=vscode.WebviewView|vscode.WebviewPanel|SparkWindow

export class Arena implements vscode.WebviewViewProvider, vscode.Disposable {
  private selection?:SparkOwner
  private ownerUpdate:Thenable<unknown>=Promise.resolve()
  private tasks?:SparkTasks
  private meter=new SystemMeter(data=>{
    this.broadcast({type:'system',remote:vscode.env.remoteName,...data,...this.reading})
    // What Spark itself takes. On another host its page cannot be seen from here.
    if(!vscode.env.remoteName)void this.measured?.load.sample().then(reading=>{this.reading=reading})
  })
  private reading?:OwnReading
  phoneLoad(){
    return this.measured?.view.visible&&this.views.has(this.measured.view)?this.reading:undefined
  }
  /** The page whose process is measured. */
  private measured?:{view:Surface;load:OwnLoad;reply?:(n:unknown)=>void}
  private panel?:vscode.WebviewPanel
  private mini?:vscode.WebviewPanel|SparkWindow
  private density?:number
  private opening=false
  private sidebarUpdate:Thenable<unknown>=Promise.resolve()
  private readonly views=new Set<Surface>()
  private readonly journalKey='spark.journal.v1'
  private collecting=false
  private restoring=false
  private readonly prefsKey='spark.preferences.v1'
  private readonly options:vscode.WebviewOptions

  constructor(private context:vscode.ExtensionContext,private observer?:{subscribe:(listener:(usage:ArenaUsage)=>void)=>vscode.Disposable;visible:(visible:boolean)=>void;work?:(listener:(mood:WorkMood)=>void)=>vscode.Disposable}){
    const executable=join(context.extensionUri.fsPath,'dist','mini','SparkMini.exe')
    if(process.platform==='win32'&&process.arch==='x64'&&!vscode.env.remoteName&&existsSync(executable)){
      this.tasks=new SparkTasks(executable,data=>this.broadcast(data))
    }
    this.options={enableScripts:true,localResourceRoots:['dist','extensions/codex'].map(path=>vscode.Uri.joinPath(context.extensionUri,path))}
  }

  // Activate through the view or a Spark command, never on general editor startup.
  private get owner(){
    if(this.selection)return this.selection
    const context=this.context
    const changed=(active:boolean)=>{
      this.ownerUpdate=vscode.commands.executeCommand('setContext','pixelPet.sparkElsewhere',!active)
      if(!active){
        this.mini?.dispose()
        this.panel?.dispose()
        this.sync()
      }
    }
    this.selection=new SparkOwner(context.globalStorageUri.fsPath,context.storageUri?.toString(),vscode.window.state.focused,changed)
    if(!this.selection.active)changed(false)
    context.subscriptions.push(vscode.window.onDidChangeWindowState(state=>{
      if(state.focused)this.owner.initialize()
    }))
    return this.selection
  }

  /** Pets that never leave the 3D island. */
  private residents(){
    return readResidents(vscode.workspace.getConfiguration('pixelPet').get<unknown>('residentPets',[]),this.hiddenPets())
  }
  private async setResidents(ids:unknown){
    const config=vscode.workspace.getConfiguration('pixelPet'),inWorkspace=config.inspect('residentPets')?.workspaceValue!==undefined
    await config.update('residentPets',readResidents(ids,this.hiddenPets()),inWorkspace?vscode.ConfigurationTarget.Workspace:vscode.ConfigurationTarget.Global)
  }
  private hiddenPets(){
    return readHiddenPets(vscode.workspace.getConfiguration('pixelPet').get<unknown>('hiddenPets',[]))
  }

  private modelFile(slot:Slot){
    return join(this.context.globalStorageUri.fsPath,'spark-models',slots.indexOf(slot)+'.glb')
  }

  /** The file for a pet: the viewer's own, or the one that comes with Spark. */
  private modelSource(slot:Slot){
    const own=this.modelFile(slot),ours=OWN_MODELS[slot]
    return existsSync(own)?own:ours&&join(this.context.extensionUri.fsPath,'extensions','codex','models',ours)
  }

  async chooseModel(reset=false){
    const slot=await vscode.window.showQuickPick(active.map(label=>({label,
      description:existsSync(this.modelFile(label))?'Local GLB':OWN_MODELS[label]?'Comes with Spark':'Built-in'})),{
      title:reset?'Spark 3D · Restore built-in model':'Spark 3D · Import a local GLB',placeHolder:'Select a pet or form'})
    if(!slot)return
    const name=slot.label,file=this.modelFile(name)
    try{
      if(reset){
        await rm(file,{force:true})
      }else{
        const [uri]=await vscode.window.showOpenDialog({title:'Choose a self-contained GLB for '+name,
          filters:{'glTF binary':['glb']},canSelectMany:false})??[]
        if(!uri)return
        if((await vscode.workspace.fs.stat(uri)).size>maxModelBytes)throw Error('Choose a file up to 20 MiB.')
        const bytes=await vscode.workspace.fs.readFile(uri)
        checkGLB(bytes)
        await mkdir(dirname(file),{recursive:true})
        const temp=file+'.'+randomBytes(6).toString('hex')
        try{await writeFile(temp,bytes,{flag:'wx'});await rename(temp,file)}
        finally{await rm(temp,{force:true})}
      }
      if(!reset&&!this.spark3D())await this.setSpark3D(true)
      else if(this.spark3D())for(const view of this.views){
        await this.sendRoster(view)
      }
      void vscode.window.showInformationMessage('Spark 3D · '+name+(reset?' restored.':' saved locally.'))
    }catch(e){void vscode.window.showErrorMessage('Spark 3D · '+String(e))}
  }

  private async sendRoster(view:Surface){
    const own=active.filter(name=>existsSync(this.modelFile(name)))
    // Our own sculptures join a collection. They do not make one by themselves.
    const available=own.length?active.filter(name=>own.includes(name)||existsSync(this.modelSource(name)??'')):own
    await view.webview.postMessage({type:'spark-roster',available})
  }

  private crySource(slot:Slot){
    return join(this.context.globalStorageUri.fsPath,'spark-cries',cryFile(slot))
  }

  /** A cry is a small file, so the page gets them all at once. They stay on this computer, like the models. */
  private async sendCries(view:Surface,always=false){
    const files:Record<string,string|ArrayBuffer>={}
    for(const slot of slots){
      const bytes=await readFile(this.crySource(slot)).catch(()=>undefined)
      if(!bytes)continue
      try{checkCry(bytes)}catch{continue}
      files[slot]=view instanceof SparkWindow?bytes.toString('base64'):bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length) as ArrayBuffer
    }
    if((always||Object.keys(files).length)&&this.views.has(view))await view.webview.postMessage({type:'spark-cries',files})
  }

  /** Shows a festival or a rare night on the island, for two and a half minutes. */
  async previewFeast(){
    if(!this.spark3D()){void vscode.window.showInformationMessage('Turn on the 3D island in the settings of Spark first.');return}
    const pick=await vscode.window.showQuickPick(FEASTS.map(id=>({label:FEAST_NAMES[id],id})),{title:'Spark 3D · Preview a festival',placeHolder:'It lasts about two and a half minutes'})
    if(pick)this.broadcast({type:'spark-feast',feast:pick.id})
  }

  async chooseCry(){
    const slot=await vscode.window.showQuickPick(active.map(label=>({label,description:existsSync(this.crySource(label))?'Own cry':'Silent'})),
      {title:'Spark 3D · Import the cry of a pet',placeHolder:'Select a pet or form'})
    if(!slot)return
    const name=slot.label,file=this.crySource(name)
    try{
      const [uri]=await vscode.window.showOpenDialog({title:'Choose a recording for '+name,filters:{Sound:['ogg','mp3','wav','flac','m4a']},canSelectMany:false})??[]
      if(!uri)return
      if((await vscode.workspace.fs.stat(uri)).size>maxCryBytes)throw Error('Choose a sound up to 2 MiB.')
      const bytes=await vscode.workspace.fs.readFile(uri)
      checkCry(bytes)
      const action=existsSync(file)?'Replace cry':'Save cry'
      if(!await review(action+' for '+name+'?',[{slot:name,read:async()=>bytes}],action))return
      await mkdir(dirname(file),{recursive:true})
      const temp=file+'.'+randomBytes(6).toString('hex')
      try{await writeFile(temp,bytes,{flag:'wx'});await rename(temp,file)}
      finally{await rm(temp,{force:true})}
      if(this.spark3D())for(const view of this.views)await this.sendCries(view,true)
      void vscode.window.showInformationMessage('Spark 3D · The cry of '+name+' is saved locally.')
    }catch(e){void vscode.window.showErrorMessage('Spark 3D · '+String(e))}
  }

  private async applyCollection(state:Snapshot){
    const undo:(()=>Thenable<void>)[]=[]
    this.restoring=true
    try{
      for(const [key,value] of Object.entries(state.config)){
        const config=vscode.workspace.getConfiguration('pixelPet')
        if(JSON.stringify(config.get(key))===JSON.stringify(value))continue
        const original=config.inspect(key),workspace=original?.workspaceValue!==undefined
        const target=workspace?vscode.ConfigurationTarget.Workspace:vscode.ConfigurationTarget.Global
        const before=workspace?original.workspaceValue:original?.globalValue
        await config.update(key,value,target)
        undo.push(()=>config.update(key,before,target))
      }
      for(const [key,value] of [[this.prefsKey,state.prefs],[this.journalKey,state.journal]] as const){
        const before=this.context.globalState.get(key)
        await this.context.globalState.update(key,value)
        undo.push(()=>this.context.globalState.update(key,before))
      }
    }catch(error){
      const failures=[]
      for(const reverse of undo.reverse())try{await reverse()}catch(e){failures.push(e)}
      if(failures.length)throw Error('Restore failed. Some Spark settings could not be rolled back.')
      throw error
    }finally{this.restoring=false}
  }

  async collection(action:'export'|'restore'){
    if(this.collecting)return
    this.collecting=true
    try{
      const root=this.context.globalStorageUri.fsPath,pkg=this.context.extension.packageJSON
      const schema=rules(pkg.contributes.configuration.properties)
      const filters={'Spark collection':['spark']}
      if(action==='export'){
        const uri=await vscode.window.showSaveDialog({title:'Export Spark collection',filters})
        if(!uri)return
        const config=vscode.workspace.getConfiguration('pixelPet')
        const state=snapshot({
          config:Object.fromEntries(Object.entries(schema).map(([key,rule])=>[key,config.get(key,rule.default)])),
          prefs:this.context.globalState.get(this.prefsKey,defaultPrefs),
          journal:this.context.globalState.get(this.journalKey,blank())
        },schema)
        const files=await writeBackup(root,uri.fsPath,state,pkg.version)
        void vscode.window.showInformationMessage('Spark backup saved · '+files.length+' files · '+state.journal.relics.length+' relics.')
        return
      }
      const [uri]=await vscode.window.showOpenDialog({title:'Restore Spark collection',filters,canSelectMany:false})??[]
      if(!uri)return
      const restored=await restoreBackup(root,uri.fsPath,schema,async({files,state,dir,version})=>{
        const clips=files.filter(a=>a.kind==='cry').map(a=>({slot:a.slot,read:()=>readFile(pathOf(dir,a))}))
        const changes=files.filter(a=>existsSync(pathOf(root,a))).length
        return review('Spark '+version+' · '+(files.length-clips.length)+' models · '+clips.length+' recordings · '+
          state.journal.relics.length+' relics · '+state.journal.memories.length+' memories. Restore replaces your Spark settings, progress and '+
          changes+' matching files. Other files stay on this device.',clips,'Restore collection')
      },state=>this.applyCollection(state))
      if(!restored)return
      this.mini?.dispose()
      const prefs=this.context.globalState.get(this.prefsKey)
      if(this.panel)this.panel.webview.html=this.html(this.panel.webview,prefs,'settings')
      for(const view of this.views)if(view!==this.mini&&!(view instanceof SparkWindow))view.webview.html=this.html(view.webview,prefs,'spark')
      void vscode.window.showInformationMessage('Spark collection restored.')
    }catch(e){void vscode.window.showErrorMessage('Spark · '+String(e))}
    finally{this.collecting=false}
  }

  private async sendModel(view:Surface,slot:Slot){
    const file=this.modelSource(slot)
    try{
      const bytes=file&&existsSync(file)?await readFile(file):null
      // VS Code hands a buffer over as it is. The native miniplayer speaks JSON, so it gets text.
      const data=bytes&&(view instanceof SparkWindow?bytes.toString('base64'):bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length))
      if(this.views.has(view))await view.webview.postMessage({type:'spark-model',slot,data})
    }catch{
      void view.webview.postMessage({type:'spark-model',slot,data:null})
      void vscode.window.showWarningMessage('Spark could not load the local model for '+slot+'.')
    }
  }

  private spark3D(){
    return vscode.workspace.getConfiguration('pixelPet').get<boolean>('spark3d',false)
  }
  private roams(){
    return vscode.workspace.getConfiguration('pixelPet').get<boolean>('spark3dRoam',false)===true
  }
  private seeThrough(){
    return vscode.workspace.getConfiguration('pixelPet').get<boolean>('spark3dSeeThrough',false)
  }
  private spirits(){
    const config=vscode.workspace.getConfiguration('pixelPet'),read=(key:string,low:number,high:number)=>{const v=Number(config.get(key,100));return Number.isFinite(v)?Math.max(low,Math.min(high,v)):100}
    const pick=<T extends string>(key:string,list:readonly T[],usual:T)=>{const v=config.get<string>(key,usual) as T;return list.includes(v)?v:usual}
    return {count:read('spark3dSpirits',0,200),size:read('spark3dSpiritSize',60,200),aura:read('spark3dAura',0,150),
      glitter:config.get<boolean>('spark3dGlitter',true)!==false,festivals:config.get<boolean>('spark3dFestivals',true)!==false,ancients:config.get<boolean>('spark3dAncients',true)!==false,disasters:config.get<boolean>('spark3dDisasters',true)!==false,ruins:config.get<boolean>('spark3dRuins',true)!==false,signs:config.get<boolean>('spark3dSigns',true)!==false,wills:config.get<boolean>('spark3dWills',true)!==false,season:pick('spark3dSeason',SEASON_CHOICES,'calendar'),style:pick('spark3dSpiritStyle',SOUL_STYLES,'mixed')}
  }
  private async setSpirits(m:{count?:unknown;size?:unknown;aura?:unknown;season?:unknown;style?:unknown;festivals?:unknown;ancients?:unknown;disasters?:unknown;ruins?:unknown;signs?:unknown;wills?:unknown;glitter?:unknown}){
    if(typeof m.glitter==='boolean')await this.setSpark3D(m.glitter,'spark3dGlitter')
    if(typeof m.ancients==='boolean')await this.setSpark3D(m.ancients,'spark3dAncients')
    if(typeof m.disasters==='boolean')await this.setSpark3D(m.disasters,'spark3dDisasters')
    if(typeof m.ruins==='boolean')await this.setSpark3D(m.ruins,'spark3dRuins')
    if(typeof m.signs==='boolean')await this.setSpark3D(m.signs,'spark3dSigns')
    if(typeof m.wills==='boolean')await this.setSpark3D(m.wills,'spark3dWills')
    if(typeof m.festivals==='boolean')await this.setSpark3D(m.festivals,'spark3dFestivals')
    if(SEASON_CHOICES.includes(m.season as SeasonChoice))await this.setSpark3D(m.season as SeasonChoice,'spark3dSeason')
    if(SOUL_STYLES.includes(m.style as SoulStyle))await this.setSpark3D(m.style as SoulStyle,'spark3dSpiritStyle')
    if(typeof m.aura==='number'&&m.aura>=0&&m.aura<=150)await this.setSpark3D(Math.round(m.aura),'spark3dAura')
    if(typeof m.count==='number'&&m.count>=0&&m.count<=200)await this.setSpark3D(Math.round(m.count),'spark3dSpirits')
    if(typeof m.size==='number'&&m.size>=60&&m.size<=200)await this.setSpark3D(Math.round(m.size),'spark3dSpiritSize')
  }
  private reactions(){
    return vscode.workspace.getConfiguration('pixelPet').get<boolean>('spark3dReactions',true)
  }
  private sound():SoundSettings{
    const config=vscode.workspace.getConfiguration('pixelPet')
    const mode=config.get('spark3dSoundMode'),events=config.get('spark3dBellEvents')
    const values={} as Record<keyof typeof channels,number>
    for(const key of channelKeys){
      const [setting,,usual]=channels[key],v=config.get<number>('spark3d'+setting,usual)
      values[key]=Number.isFinite(v)?Math.max(0,Math.min(100,v)):usual
    }
    return {...values,on:config.get<boolean>('spark3dSound',false)===true,pets:config.get<boolean>('spark3dPetSound',true)!==false,
      mode:isMode(mode)?mode:'living',events:isBell(events)?events:'all'}
  }
  private soundChanged(e:vscode.ConfigurationChangeEvent){
    return ['Sound','SoundMode','BellEvents','PetSound',...channelKeys.map(k=>channels[k][0])].some(k=>e.affectsConfiguration('pixelPet.spark3d'+k))
  }
  private async setSound(m:Record<string,unknown>){
    if(isMode(m.mode))await this.setSpark3D(m.mode,'spark3dSoundMode')
    if(isBell(m.events))await this.setSpark3D(m.events,'spark3dBellEvents')
    if(typeof m.pets==='boolean')await this.setSpark3D(m.pets,'spark3dPetSound')
    if(typeof m.on==='boolean')await this.setSpark3D(m.on,'spark3dSound')
    for(const key of channelKeys){
      const value=m[key]
      if(typeof value==='number'&&value>=0&&value<=100)await this.setSpark3D(Math.round(value),'spark3d'+channels[key][0])
    }
  }
  /** Saves the choice where it already has a value for this workspace, else for the user. Open panels follow the setting. */
  private async setSpark3D(on:boolean|number|string,key='spark3d'){
    const config=vscode.workspace.getConfiguration('pixelPet'),inWorkspace=config.inspect(key)?.workspaceValue!==undefined
    await config.update(key,on,inWorkspace?vscode.ConfigurationTarget.Workspace:vscode.ConfigurationTarget.Global)
  }

  private html(webview:vscode.Webview|SparkWindow,preferences:unknown,mode:'spark'|'settings'|'mini'){
    const root=this.context.extensionUri
    const hiddenPets=()=>this.hiddenPets()
    const asset=(folder:string,name:string)=>webview.asWebviewUri(vscode.Uri.joinPath(root,folder,name)).toString()
    const markup=arenaHtml(asset('dist', 'arena.js'), asset('extensions/codex', 'legendary-128px-atlas.png'), asset('extensions/codex', 'groudon-primal-128px-atlas.png'), webview.cspSource, randomBytes(16).toString('hex'), asset('extensions/codex','kyogre-primal-128px-atlas.png'), ['normal','attack','defense','speed'].map(form=>asset('extensions/codex',`deoxys-${form}-128px-atlas.png`)),asset('extensions/codex','arceus-128px-atlas.png'),['palkia','dialga','giratina'].map(name=>asset('extensions/codex',`${name}-128px-atlas.png`)),['lunala','solgaleo'].map(name=>asset('extensions/codex',`${name}-128px-atlas.png`)),['normal','dawn','dusk','ultra'].map(form=>asset('extensions/codex',`necrozma-${form}-128px-atlas.png`)),['reshiram','zekrom','kyurem','kyurem-white','kyurem-black'].map(form=>asset('extensions/codex',`${form}-128px-atlas.png`)),['xerneas','yveltal','zygarde-complete','mega-zygarde-complete'].map(form=>asset('extensions/codex',`${form}-128px-atlas.png`)),['zacian-crowned','zamazenta-crowned','eternatus','eternatus-eternamax'].map(form=>asset('extensions/codex',`${form}-128px-atlas.png`)),['ho-oh','lugia','mega-mewtwo-x','mega-mewtwo-y'].map(form=>asset('extensions/codex',`${form}-128px-atlas.png`)),['calyrex-ice-rider','calyrex-shadow-rider','mega-heatran','terapagos-stellar'].map(form=>asset('extensions/codex',`${form}-128px-atlas.png`)),['hoopa-unbound','mega-latias','mega-latios','koraidon','miraidon'].map(form=>asset('extensions/codex',`${form}-128px-atlas.png`)),asset('extensions/codex','valley.png'),asset('extensions/codex','valley-isles.png'),asset('extensions/codex','valley-gardens.png'),hiddenPets(),asset('extensions/codex','regigigas-128px-atlas.png'))
    const mix=this.sound()
    const chosen=this.spark3D(),world3d=mode!=='settings'&&chosen
    const page=world3d?with3D(markup,asset('dist','spark3d.js')):markup
    const book=this.context.globalState.get<Journal>(this.journalKey)
    const focus=webview instanceof SparkWindow?'':' data-focused="'+vscode.window.state.focused+'"'
    return page.replace('<body ', '<body'+focus+' data-journal="'+(book?encodeURIComponent(JSON.stringify(book)):'')+'" data-resident-pets="'+this.residents().join(',')+'" data-spark3d="'+chosen+'" data-spark-through="'+this.seeThrough()+'" data-spark-graphics="'+graphics(vscode.workspace.getConfiguration('pixelPet').get('spark3dGraphics'))+'" data-spark-dock="'+this.dock().dock+'" data-spark-context-place="'+this.dock().place+'" data-spark-usage-size="'+this.dock().usage+'" data-spark-context-size="'+this.dock().context+'" data-spark-roam="'+this.roams()+'" data-spark-spirits="'+this.spirits().count+'" data-spark-spirit-size="'+this.spirits().size+'" data-spark-aura="'+this.spirits().aura+'" data-spark-glitter="'+this.spirits().glitter+'" data-spark-festivals="'+this.spirits().festivals+'" data-spark-ancients="'+this.spirits().ancients+'" data-spark-disasters="'+this.spirits().disasters+'" data-spark-ruins="'+this.spirits().ruins+'" data-spark-signs="'+this.spirits().signs+'" data-spark-wills="'+this.spirits().wills+'" data-spark-season="'+this.spirits().season+'" data-spark-spirit-style="'+this.spirits().style+'" data-spark-pet-sound="'+mix.pets+'" data-spark-pet-volume="'+mix.petVolume+'" data-spark-reactions="'+this.reactions()+'" data-spark-sound="'+mix.on+'" data-spark-bell="'+mix.bell+'" data-spark-volume="'+mix.volume+'" data-spark-mix="'+encodeURIComponent(JSON.stringify(mix))+'" data-tasks="'+!!this.tasks+'" data-native="'+(webview instanceof SparkWindow)+'" data-mini="'+(mode==='mini')+'" data-settings="'+(mode==='settings')+'" data-preferences="'+encodeURIComponent(JSON.stringify(preferences??null))+'" ')
  }

  private previewTemple(gen:unknown){
    if(gen!==11&&gen!==12)return
    if(!this.spark3D()||![...this.views].some(view=>view.visible)){
      void vscode.window.showInformationMessage('Open Lantern Valley in Spark 3D to see the shrine.')
      return
    }
    this.broadcast({type:'spark-temple-preview',gen})
  }
  private wakeAncient(){
    if(!this.spark3D()||![...this.views].some(view=>view.visible)){
      void vscode.window.showInformationMessage('Open Lantern Valley in Spark 3D to see the Ancient.')
      return
    }
    this.broadcast({type:'spark-ancient-wake'})
  }
  /** From the settings with a name, or by command, which asks for one. */
  async callDisaster(kind?:unknown){
    if(!this.spark3D()||![...this.views].some(view=>view.visible)){
      void vscode.window.showInformationMessage('Open Lantern Valley in Spark 3D to see a disaster of the legends.')
      return
    }
    const chosen=kind===undefined?(await vscode.window.showQuickPick(DISASTERS.map(k=>({label:DISASTER_NAMES[k].legend,description:DISASTER_NAMES[k].title,id:k})),{placeHolder:'Which legend changes the Valley?'}))?.id:DISASTERS.find(k=>k===kind)
    if(chosen)this.broadcast({type:'spark-disaster',kind:chosen})
  }
  /** The same for a ruin of the lost age. */
  async raiseRuin(kind?:unknown){
    if(!this.spark3D()||![...this.views].some(view=>view.visible)){
      void vscode.window.showInformationMessage('Open Lantern Valley in Spark 3D to see a ruin of the lost age.')
      return
    }
    const chosen=kind===undefined?(await vscode.window.showQuickPick(RUINS.map(k=>({label:RUIN_NAMES[k].name,description:RUIN_NAMES[k].title,id:k})),{placeHolder:'Which ruin appears?'}))?.id:RUINS.find(k=>k===kind)
    if(chosen)this.broadcast({type:'spark-ruin',kind:chosen})
  }
  /** The same for a rare sign in the sky. */
  async callSign(kind?:unknown){
    if(!this.spark3D()||![...this.views].some(view=>view.visible)){
      void vscode.window.showInformationMessage('Open Lantern Valley in Spark 3D to see a sign in the sky.')
      return
    }
    const chosen=kind===undefined?(await vscode.window.showQuickPick(SIGNS.map(k=>({label:SIGN_NAMES[k].name,description:SIGN_NAMES[k].rarity,detail:SIGN_NAMES[k].title,id:k})),{placeHolder:'Which sign comes over the sky?'}))?.id:SIGNS.find(k=>k===kind)
    if(chosen)this.broadcast({type:'spark-sign',kind:chosen})
  }
  /** The legends forget what has happened between them. Their stories stay. */
  private async forgetBonds(){
    if(await vscode.window.showWarningMessage('Let the legends forget their fights, friends and ground?',{modal:true},'Forget')!=='Forget')return
    const book={...this.context.globalState.get<Journal>(this.journalKey,blank()),bonds:noBonds()}
    await this.context.globalState.update(this.journalKey,book)
    for(const view of this.views)void view.webview.postMessage({type:'spark-bonds-forget'})
    void this.panel?.webview.postMessage({type:'spark-journal',book})
  }
  private broadcast(message:unknown){
    for(const view of this.views)if(view.visible)void view.webview.postMessage(message)
  }

  private openPets(initial:unknown){
      if(this.panel){this.panel.reveal();return}
      const panel=this.panel=vscode.window.createWebviewPanel('pixelPet.sparkPets','Spark · Settings',vscode.ViewColumn.Active,
        {enableScripts:true,localResourceRoots:this.options.localResourceRoots,retainContextWhenHidden:true})
      const configListener=vscode.workspace.onDidChangeConfiguration(e=>{
        if(e.affectsConfiguration('pixelPet.hiddenPets'))void panel.webview.postMessage({type:'hidden-pets',ids:this.hiddenPets()})
        if(e.affectsConfiguration('pixelPet.residentPets'))void panel.webview.postMessage({type:'resident-pets',ids:this.residents()})
        if(e.affectsConfiguration('pixelPet.spark3d'))void panel.webview.postMessage({type:'spark-3d',on:this.spark3D()})
        if(e.affectsConfiguration('pixelPet.spark3dSpirits')||e.affectsConfiguration('pixelPet.spark3dSigns')||e.affectsConfiguration('pixelPet.spark3dWills')||e.affectsConfiguration('pixelPet.spark3dAncients')||e.affectsConfiguration('pixelPet.spark3dDisasters')||e.affectsConfiguration('pixelPet.spark3dRuins')||e.affectsConfiguration('pixelPet.spark3dSpiritSize')||e.affectsConfiguration('pixelPet.spark3dAura')||e.affectsConfiguration('pixelPet.spark3dSeason')||e.affectsConfiguration('pixelPet.spark3dFestivals')||e.affectsConfiguration('pixelPet.spark3dGlitter')||e.affectsConfiguration('pixelPet.spark3dSpiritStyle'))void panel.webview.postMessage({type:'spark-spirits',...this.spirits()})
        if(e.affectsConfiguration('pixelPet.spark3dGraphics'))void panel.webview.postMessage({type:'spark-graphics',mode:graphics(vscode.workspace.getConfiguration('pixelPet').get('spark3dGraphics'))})
        if(['StatsPosition','ContextPlace','UsageSize','ContextSize'].some(k=>e.affectsConfiguration('pixelPet.spark3d'+k)))void panel.webview.postMessage({type:'spark-dock',...this.dock()})
        if(e.affectsConfiguration('pixelPet.spark3dRoam'))void panel.webview.postMessage({type:'spark-roam',on:this.roams()})
        if(e.affectsConfiguration('pixelPet.spark3dSeeThrough'))void panel.webview.postMessage({type:'spark-through',on:this.seeThrough()})
        if(e.affectsConfiguration('pixelPet.spark3dReactions'))void panel.webview.postMessage({type:'spark-reactions',on:this.reactions()})
        if(this.soundChanged(e))void panel.webview.postMessage({type:'spark-sound',...this.sound()})
      })
      panel.onDidDispose(()=>{this.panel=undefined;configListener.dispose()})
      panel.webview.onDidReceiveMessage(async m=>{
        if(m?.type==='spark-collection'&&(m.action==='export'||m.action==='restore'))await this.collection(m.action)
        if(m?.type==='spark-3d-set'&&typeof m.on==='boolean')await this.setSpark3D(m.on)
        if(m?.type==='spark-temple-preview')this.previewTemple(m.gen)
        if(m?.type==='spark-ancient-wake')this.wakeAncient()
        if(m?.type==='spark-disaster-call')this.callDisaster(m.kind)
        if(m?.type==='spark-ruin-call')this.raiseRuin(m.kind)
        if(m?.type==='spark-sign-call')void this.callSign(m.kind)
        if(m?.type==='spark-bonds-forget')void this.forgetBonds()
        if(m?.type==='spark-spirits-set')await this.setSpirits(m)
        if(m?.type==='spark-graphics-set'&&graphics(m.mode)===m.mode)void this.setSpark3D(m.mode,'spark3dGraphics')
        if(m?.type==='spark-dock-set')await this.setDock(m)
        if(m?.type==='spark-roam-set'&&typeof m.on==='boolean')await this.setSpark3D(m.on,'spark3dRoam')
        if(m?.type==='spark-through-set'&&typeof m.on==='boolean')await this.setSpark3D(m.on,'spark3dSeeThrough')
        if(m?.type==='spark-reactions-set'&&typeof m.on==='boolean')await this.setSpark3D(m.on,'spark3dReactions')
        if(m?.type==='spark-sound-set')await this.setSound(m)
        if(m?.type==='resident-pets-set')await this.setResidents(m.ids)
        if(m?.type==='hidden-pets-set'){
          const config=vscode.workspace.getConfiguration('pixelPet'),inWorkspace=config.inspect('hiddenPets')?.workspaceValue!==undefined
          await config.update('hiddenPets',readHiddenPets(m.ids),inWorkspace?vscode.ConfigurationTarget.Workspace:vscode.ConfigurationTarget.Global)
        }
        if(m?.type==='preferences'&&typeof m.skills==='string'&&m.skills.length<100000&&Number.isFinite(m.zoom)&&m.zoom>=25&&m.zoom<=250){
          const hiddenRows=['codex','claude','google','system','tasks'].filter(id=>Array.isArray(m.hiddenRows)&&m.hiddenRows.includes(id))
          const prefs={skills:m.skills,zoom:m.zoom,hiddenRows}
          this.broadcast({type:'preferences',...prefs})
          await this.context.globalState.update(this.prefsKey,prefs)
          this.sync()
        }
      })
      panel.webview.html=this.html(panel.webview,initial,'settings')
    }

  resolveWebviewView(view:vscode.WebviewView){
    if(!this.owner.active)return
    // Next to the title: the version that runs now, which is the old one until the window is reloaded after an update.
    view.description='v'+this.context.extension.packageJSON.version
    view.webview.options=this.options
    this.attach(view,'spark')
  }

  /** Where the usage bar stands. */
  private dock(){
    const config=vscode.workspace.getConfiguration('pixelPet')
    return {dock:readDock(config.get('spark3dStatsPosition')),place:readPlace(config.get('spark3dContextPlace')),usage:readSize(config.get('spark3dUsageSize')),context:readSize(config.get('spark3dContextSize'))}
  }
  private async setDock(m:{dock?:unknown;place?:unknown;usage?:unknown;context?:unknown}){
    if(m.dock!==undefined&&readDock(m.dock)===m.dock)await this.setSpark3D(m.dock as string,'spark3dStatsPosition')
    if(m.place!==undefined&&readPlace(m.place)===m.place)await this.setSpark3D(m.place as string,'spark3dContextPlace')
    if(typeof m.usage==='number')await this.setSpark3D(readSize(m.usage),'spark3dUsageSize')
    if(typeof m.context==='number')await this.setSpark3D(readSize(m.context),'spark3dContextSize')
  }

  private hiddenRows(){
    return this.context.globalState.get<{hiddenRows?:string[]}>(this.prefsKey)?.hiddenRows??[]
  }

  private sync(){
    const visible=!!this.selection?.active&&[...this.views].some(view=>view.visible)
    this.observer?.visible(visible)
    const active=visible&&!this.hiddenRows().includes('system')
    this.meter.visible(active||visible&&this.spark3D()&&vscode.workspace.getConfiguration('pixelPet').get('spark3dGraphics')==='adaptive')
    this.tasks?.visible(active&&!this.hiddenRows().includes('tasks'))
  }

  /** Ask the page to hold some idle workers, by which its process can be told from the others. */
  private measure(view:Surface){
    if(this.measured?.view===view){this.measured.load.reset();this.reading=undefined;return}
    const measured:NonNullable<Arena['measured']>={view,load:new OwnLoad(n=>new Promise(done=>{
      const late=setTimeout(()=>{measured.reply=undefined;done(false)},4000)
      measured.reply=got=>{if(got!==n)return;clearTimeout(late);measured.reply=undefined;done(true)}
      if(view.visible&&this.views.has(view))void view.webview.postMessage({type:'spark-workers',n});else{clearTimeout(late);done(false)}
    }))}
    measured.load.reset();this.measured=measured;this.reading=undefined
  }

  private attach(view:Surface,mode:'spark'|'mini',initial?:unknown){
    this.views.add(view)
    let ready=false,disposed=false,busy=false,usage=arenaHudState(undefined)
    const storage=this.context.storageUri
    const monitor=storage?.scheme==='file'?new HydrogenMonitor(join(dirname(storage.fsPath),'chatSessions')):undefined
    const send=()=>{if(ready&&view.visible)void view.webview.postMessage({type:'arena-usage',usage})}
    let mood:WorkMood|undefined
    const tell=()=>{if(mood&&ready&&view.visible&&this.spark3D())void view.webview.postMessage({type:'spark-work',work:mood})}
    const refresh=async()=>{
      if(!this.owner.active||disposed||busy||!ready||!view.visible||this.hiddenRows().includes('google'))return
      busy=true
      try{
        const stats=await monitor?.sample().catch(()=>undefined)
        if(!disposed&&view.visible)void view.webview.postMessage({type:'hydrogen',stats:stats??{reset:dailyWindow(Date.now()).reset}})
      }finally{busy=false}
    }
    let lastEdit=0
    const activity=()=>{
      if(ready&&view.visible)void view.webview.postMessage({type:'spark-activity',edited:lastEdit,building:vscode.tasks.taskExecutions.some(e=>e.task.group?.id==='build')})
    }
    const restore=()=>{
      this.sync()
      activity()
      if(!ready||!view.visible)return
      const prefs=this.context.globalState.get<object>(this.prefsKey)
      if(prefs)void view.webview.postMessage({type:'preferences',...prefs})
      void view.webview.postMessage({type:'hidden-pets',ids:this.hiddenPets()})
      send();tell();void refresh()
    }
    const timer=setInterval(()=>void refresh(),15000)
    const subscription=this.observer?.subscribe(value=>{usage=arenaHudState(value);send()})
    const labour=this.observer?.work?.(value=>{mood=value;tell()})
    const listeners=vscode.Disposable.from(
      {dispose:()=>{clearInterval(timer);subscription?.dispose();labour?.dispose()}},
      vscode.workspace.onDidChangeTextDocument(e=>{
        if(!e.contentChanges.length||e.document!==vscode.window.activeTextEditor?.document||Date.now()-lastEdit<1000)return
        lastEdit=Date.now()
        activity()
      }),
      vscode.tasks.onDidStartTask(activity),
      vscode.tasks.onDidEndTask(activity),
      vscode.window.onDidChangeWindowState(state=>{
        if(!(view instanceof SparkWindow))void view.webview.postMessage({type:'spark-focus',on:state.focused})
      }),
      vscode.workspace.onDidChangeConfiguration(event=>{
        if(ready&&view.visible&&event.affectsConfiguration('pixelPet.hiddenPets'))void view.webview.postMessage({type:'hidden-pets',ids:this.hiddenPets()})
        if(event.affectsConfiguration('pixelPet.residentPets'))void view.webview.postMessage({type:'resident-pets',ids:this.residents()})
        if(event.affectsConfiguration('pixelPet.spark3dSpirits')||event.affectsConfiguration('pixelPet.spark3dAncients')||event.affectsConfiguration('pixelPet.spark3dDisasters')||event.affectsConfiguration('pixelPet.spark3dRuins')||event.affectsConfiguration('pixelPet.spark3dSigns')||event.affectsConfiguration('pixelPet.spark3dWills')||event.affectsConfiguration('pixelPet.spark3dSpiritSize')||event.affectsConfiguration('pixelPet.spark3dAura')||event.affectsConfiguration('pixelPet.spark3dSeason')||event.affectsConfiguration('pixelPet.spark3dFestivals')||event.affectsConfiguration('pixelPet.spark3dGlitter')||event.affectsConfiguration('pixelPet.spark3dSpiritStyle'))void view.webview.postMessage({type:'spark-spirits',...this.spirits()})
        if(event.affectsConfiguration('pixelPet.spark3dGraphics')||event.affectsConfiguration('pixelPet.spark3d'))this.sync()
        if(event.affectsConfiguration('pixelPet.spark3dGraphics'))void view.webview.postMessage({type:'spark-graphics',mode:graphics(vscode.workspace.getConfiguration('pixelPet').get('spark3dGraphics'))})
        if(['StatsPosition','ContextPlace','UsageSize','ContextSize'].some(k=>event.affectsConfiguration('pixelPet.spark3d'+k)))void view.webview.postMessage({type:'spark-dock',...this.dock()})
        if(event.affectsConfiguration('pixelPet.spark3dRoam'))void view.webview.postMessage({type:'spark-roam',on:this.roams()})
        if(event.affectsConfiguration('pixelPet.spark3dSeeThrough'))void view.webview.postMessage({type:'spark-through',on:this.seeThrough()})
        if(event.affectsConfiguration('pixelPet.spark3dReactions'))void view.webview.postMessage({type:'spark-reactions',on:this.reactions()})
        if(this.soundChanged(event))void view.webview.postMessage({type:'spark-sound',...this.sound()})
        // The native miniplayer reads the setting the next time it opens.
        if(!this.restoring&&event.affectsConfiguration('pixelPet.spark3d')&&!(view instanceof SparkWindow)){
          ready=false
          view.webview.html=this.html(view.webview,this.context.globalState.get(this.prefsKey),mode)
        }
      }),
      view.webview.onDidReceiveMessage(m=>{
        if(!this.owner.active)return
        if(mode==='spark'&&(m?.type==='arena-ready'||m?.type==='spark-density')&&Number.isFinite(m.density)&&m.density>0){
          this.density=m.density
          if(this.mini instanceof SparkWindow)this.mini.setDensity(m.density)
        }
        if(m?.type==='arena-ready'){
          ready=true
          if(!(view instanceof SparkWindow))this.measure(view)
          restore()
          if(view===this.mini)this.setMiniActive(true)
        }
        if(m?.type==='spark-models-ready'&&this.spark3D()){
          tell()
          void this.sendRoster(view).then(()=>this.sendCries(view))
        }
        if(m?.type==='spark-load'&&this.spark3D()&&slots.includes(m.slot))void this.sendModel(view,m.slot)
        if(m?.type==='mini-failed'&&view===this.mini){
          this.mini.dispose()
          void vscode.window.showErrorMessage('Spark Mini could not load the island. Reinstall the extension.')
        }
        if(m?.type==='spark-journal'&&!this.restoring){
          try{
            const book=journal(m.book)
            void this.context.globalState.update(this.journalKey,book)
            void this.panel?.webview.postMessage({type:'spark-journal',book})
          }catch{/* Ignore malformed page state. */}
        }
        if(m?.type==='open-pets')this.openPets(m)
        if(m?.type==='spark-3d-set'&&typeof m.on==='boolean')void this.setSpark3D(m.on)
        if(m?.type==='spark-temple-preview')this.previewTemple(m.gen)
        if(m?.type==='spark-ancient-wake')this.wakeAncient()
        if(m?.type==='spark-disaster-call')this.callDisaster(m.kind)
        if(m?.type==='spark-ruin-call')this.raiseRuin(m.kind)
        if(m?.type==='spark-sign-call')void this.callSign(m.kind)
        if(m?.type==='spark-bonds-forget')void this.forgetBonds()
        if(m?.type==='spark-spirits-set')void this.setSpirits(m)
        if(m?.type==='spark-graphics-set'&&graphics(m.mode)===m.mode)void this.setSpark3D(m.mode,'spark3dGraphics')
        if(m?.type==='spark-dock-set')void this.setDock(m)
        if(m?.type==='spark-roam-set'&&typeof m.on==='boolean')void this.setSpark3D(m.on,'spark3dRoam')
        if(m?.type==='spark-workers'&&view===this.measured?.view)this.measured?.reply?.(m.n)
        if(m?.type==='spark-through-set'&&typeof m.on==='boolean')void this.setSpark3D(m.on,'spark3dSeeThrough')
        if(m?.type==='spark-reactions-set'&&typeof m.on==='boolean')void this.setSpark3D(m.on,'spark3dReactions')
        if(m?.type==='spark-sound-set')void this.setSound(m)
        if(m?.type==='resident-pets-set')void this.setResidents(m.ids)
        if(m?.type==='pin-spark'&&mode==='spark')void this.pin(m)
        if(m?.type==='return-spark'&&view===this.mini)void this.open()
        if(m?.type==='hydrogen-limits')void vscode.env.openExternal(vscode.Uri.parse('https://aistudio.google.com/rate-limit'))
      }),
      'onDidChangeVisibility' in view?view.onDidChangeVisibility(restore):view.onDidChangeViewState(restore)
    )
    view.onDidDispose(()=>{
      disposed=true
      this.views.delete(view)
      if(view===this.measured?.view)this.measured=this.reading=undefined
      if(view===this.mini){
        this.mini=undefined
        this.setMiniActive(false)
      }
      listeners.dispose()
      this.sync()
    })
    view.webview.html=this.html(view.webview,initial??this.context.globalState.get(this.prefsKey),mode)
  }

  // Hide only the contributed view, even if the user has moved it into Source Control.
  private setMiniActive(active:boolean){
    this.sidebarUpdate=vscode.commands.executeCommand('setContext','pixelPet.sparkMiniActive',active)
  }

  hide(){this.owner.select(false)}

  private async claim(){
    this.owner.select()
    await this.ownerUpdate
    return this.owner.active
  }

  async open(){
    if(!await this.claim())return
    this.mini?.dispose()
    await this.sidebarUpdate
    await vscode.commands.executeCommand('pixelPet.arena.focus')
  }

  async pin(initial?:unknown){
    if(!await this.claim()||this.opening)return
    if(this.mini){this.mini.reveal();return}
    this.opening=true
    try{
      if(this.tasks){
        const player=this.mini=new SparkWindow(this.context.extensionUri.fsPath,this.density)
        this.attach(player,'mini',initial)
        return
      }
      const commands=await vscode.commands.getCommands(true)
      const move='workbench.action.moveEditorToNewWindow'
      if(!this.owner.active)return
      if(!commands.includes(move))throw Error('Floating windows require VS Code desktop.')
      const panel=this.mini=vscode.window.createWebviewPanel(miniType,'Spark Mini',vscode.ViewColumn.Active,{...this.options,retainContextWhenHidden:true})
      this.attach(panel,'mini',initial)
      const focused=()=>{
        const tab=vscode.window.tabGroups.activeTabGroup.activeTab
        return this.mini===panel&&panel.active&&tab?.input instanceof vscode.TabInputWebview&&tab.input.viewType.endsWith(miniType)
      }
      // Moving an editor is focus-sensitive. Never move the user's previous tab.
      for(let i=0;i<30&&!focused();i++)await new Promise(resolve=>setTimeout(resolve,50))
      if(!focused())throw Error('Spark Mini did not receive focus.')
      const before=vscode.window.tabGroups.all.length
      await vscode.commands.executeCommand(move)
      for(let i=0;i<30&&(!focused()||vscode.window.tabGroups.all.length<=before);i++)await new Promise(resolve=>setTimeout(resolve,50))
      if(!focused()||vscode.window.tabGroups.all.length<=before)throw Error('Use the pin in the floating window title bar to keep Spark on top.')
      const compact='workbench.action.enableCompactAuxiliaryWindow'
      if(commands.includes(compact))await vscode.commands.executeCommand(compact)
      // Always-on-top commands address the focused OS window, which may already
      // be the main editor. Only the native player owns a handle we can safely pin.
      void vscode.window.showInformationMessage('Use the floating window title bar to pin Spark Mini.')
    }catch(error){
      void vscode.window.showWarningMessage('Spark Mini: '+(error instanceof Error?error.message:String(error)))
    }finally{this.opening=false}
  }
  dispose(){this.selection?.dispose();this.mini?.dispose();this.panel?.dispose();this.meter.dispose();this.tasks?.dispose()}
}
