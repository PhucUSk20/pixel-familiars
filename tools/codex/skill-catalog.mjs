import {build} from 'esbuild'
import {writeFile} from 'node:fs/promises'
const bundle=await build({stdin:{contents:`
 import {skillGroups,playable,skillTags,film} from './extensions/codex/skill-choices'
 export default skillGroups.map(({generation,forms})=>({generation,forms:forms.map(({form,label})=>({
   label,moves:playable(form).map(m=>[m.name,...skillTags(form,m).map(t=>'['+(t==='Film'?'Film - '+film[m.name]:t)+']')].join(' '))
 }))}))
`,resolveDir:process.cwd()},platform:'node',bundle:true,format:'esm',write:false})
const {default:groups}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const forms=groups.flatMap(g=>g.forms)
const names=moves=>moves.map(m=>m.split(' [')[0])
const total=new Set(forms.flatMap(f=>names(f.moves))).size
const lines=['# Spark skills','','Open **Spark** and click the paw, then choose **Skills**. Choose a form and click **Preview** to watch its moves. **Only** keeps a single move. **Enable all** restores the selected form.','',
'**Ultimate** marks the featured finisher. **Signature** marks a hallmark move. **Unique** counts species in Spark, grouping alternate forms. **Top power** compares listed base power within this selection. **Film** identifies a screen appearance. Some moves share effects.','',
'See [game learnsets](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv), [signature moves](https://bulbapedia.bulbagarden.net/wiki/Signature_move) and [Regigigas game data](https://pokemondb.net/pokedex/regigigas/moves/8).','']
const readme=['# Spark','','A living pixel-art island in VS Code, included with **Pixel Familiars**. Watch pets roam, meet and battle while the usage bar keeps your coding limits in view.','',
'![Spark with the shrine, floating gardens and quota bar](docs/images/spark-valley.png)','',
'## Open Spark','',
'1. Install the Pixel Familiars VSIX using **Extensions > Install from VSIX...** in VS Code.',
'2. Run **Pixel Familiars: Open Spark** from the Command Palette. Spark opens directly on the island.',
'3. Click the **paw** beside the usage bar to open **Spark \u00b7 Pets** in an editor tab.','',
'## Pin Spark above your work','',
'Click the miniplayer icon beside the usage bar or run **Pixel Familiars: Pin Spark Miniplayer**. Spark opens in a floating VS Code editor. Drag its title bar to move it and resize from the edges. Use **Bring back** or close the floating editor to resume the original island. Pet settings are shared. The floating view starts a fresh encounter.','',
'On Windows, a local PowerShell helper sizes the pinned window to 480 by 358 pixels when available. Other hosts use the VS Code window size. If automatic pinning is unavailable, choose **Set Always on Top** from the floating window title bar.','',
'**CPU** and **RAM** show system-wide usage on the extension host, sampled every two seconds while Spark is visible. Each graph covers up to one minute. In a remote workspace these readings describe the remote host. Hover for memory details.','',
'## Choose your pets','',
'Search by name or browse by generation. Click a pet to toggle all its forms. A filled dot means it can visit. **Show all** restores the roster. Set pet size from **25% to 250%** in 5% steps, or click the percentage to reset.','',
'![Pet settings with size, search and generation groups](docs/images/spark-pets.png)','',
'Open **Skills**, select a form and search by move, type or tag. Use **Preview** to see the attack, **Only** to keep a single move or **Enable all** to restore that form. Changes save automatically.','',
'## Pet directory','',
forms.length+' forms across '+groups.length+' generations with '+total+' distinct selectable moves. Each row lists the featured finisher first. **Bold** marks signature moves in the remaining list. See the [full skill catalog](docs/SPARK-SKILLS.md) for exclusivity, power and film notes.','',
groups.map(g=>'[Gen '+g.generation+'](#gen-'+g.generation+')').join(' \u00b7 '),'']
for(const {generation,forms} of groups){
 lines.push('## Gen '+generation,'')
 readme.push('### Gen '+generation,'','| Pet or form | Ultimate | Other skills |','| --- | --- | --- |')
 for(const {label,moves} of forms){
   if(!moves.length||new Set(names(moves)).size!==moves.length)throw Error(label)
   lines.push('### '+label+' ('+moves.length+')','',moves.join(' \u00b7 '),'')
   const [first,...rest]=names(moves)
   readme.push('| '+label+' | '+first+' | '+(rest.map((name,i)=>moves[i+1].includes('[Signature]')?'**'+name+'**':name).join(' \u00b7 ')||'\u2014')+' |')
 }
 readme.push('')
}
readme.push('## Build locally','','~~~sh','npm ci','npm run package','~~~','','Install `dist/pixel-pet-codex.vsix` in VS Code. Run `node tools/codex/skill-catalog.mjs` after changing moves to regenerate this guide and the catalog.','','## Credits','','[MIT](LICENSE). Pixel Familiars is maintained by [PhucUSk20](https://github.com/PhucUSk20). Original Pixel Pet by halluqinate at [Namenomeaning/pixel-pet](https://github.com/Namenomeaning/pixel-pet).','')
await writeFile('README.md',readme.join('\n'))
await writeFile('docs/SPARK-SKILLS.md',lines.join('\n'))
