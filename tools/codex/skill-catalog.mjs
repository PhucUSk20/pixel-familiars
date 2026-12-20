import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
const bundle=await build({stdin:{contents:`
 import {skillGroups,playable,skillTags,markTag} from './extensions/codex/skill-choices'
 export default skillGroups.map(({generation,forms})=>({generation,forms:forms.map(({form,label})=>({
   form,label,moves:playable(form).map(m=>[m.name,...skillTags(form,m).map(t=>'['+markTag(t).replace(/\\s/,' ')+']')].join(' '))
 }))}))
`,resolveDir:process.cwd()},platform:'node',bundle:true,format:'esm',write:false})
const {default:groups}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const forms=groups.flatMap(g=>g.forms)
const names=moves=>moves.map(m=>m.split(' [')[0])
const total=new Set(forms.flatMap(f=>names(f.moves))).size
const lines=['# Spark skills','','Open **Spark** and click the paw, then choose **Skills**. Choose a form and click **Preview** to watch its moves. **Only** keeps a single move. **Enable all** restores the selected form.','',
'\u{1f7e8} **Ultimate** is the featured finisher chosen by Spark. \u{1f7ea} **Signature** marks a hallmark move. \u{1f7e5} **Exclusive** is reserved for reviewed single-species moves. \u{1f7e6} **Anime** marks a screen-inspired animation. \u{1f7e9} **Game** marks a game learnset entry. \u2b1c **Shared** means multiple species can use it.','',
'The review covers ordinary learnsets and known event distributions across generations. Temporary copying and transformations are excluded. A missing badge means no claim. For example, [Sacred Fire](https://pokemondb.net/move/sacred-fire) is a Ho-Oh signature shared with Entei. [Event Darkrai](https://bulbapedia.bulbagarden.net/wiki/List_of_movie_event_Pok%C3%A9mon) also received Roar of Time and Spacial Rend.','',
'Form changes can also unlock moves. [Behemoth Blade](https://bulbapedia.bulbagarden.net/wiki/Zacian) and [Behemoth Bash](https://bulbapedia.bulbagarden.net/wiki/Behemoth_Bash) replace Iron Head in battle. The Game badge covers direct learnset entries.','',
'See [game learnsets](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv), [signature moves](https://bulbapedia.bulbagarden.net/wiki/Signature_move) and [Regigigas game data](https://pokemondb.net/pokedex/regigigas/moves/8).','']
const previewPath=(form,name)=>'docs/skills/'+form+'/'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'')+'.webp'
const checked=new Set()
function preview(form,label,name,width=330){
  const path=previewPath(form,name)
  checked.add(path)
  return '<img src="'+path+'" width="'+width+'" alt="'+label+' using '+name+'">'
}
const highlights=['mega-rayquaza','lugia','zacian-crowned'].map(id=>{
  const pet=forms.find(p=>p.form===id)
  return preview(id,pet.label,names(pet.moves)[0],'32%')
})
const readme=['# Spark','','A living pixel-art island in VS Code, included with **Pixel Familiars**. Watch pets roam, meet and battle while the usage bar keeps your coding limits in view.','',
highlights.join(' '),'',
'[Watch all moves](#pet-directory) \u00b7 [Open Spark](#open-spark) \u00b7 [Pin the miniplayer](#pin-spark-above-your-work)','',
'![Spark with the shrine, floating gardens and quota bar](docs/images/spark-valley.png)','',
'## Open Spark','',
'1. Install the Pixel Familiars VSIX using **Extensions > Install from VSIX...** in VS Code.',
'2. Run **Pixel Familiars: Open Spark** from the Command Palette. Spark opens directly on the island.',
'3. Click the **paw** beside the usage bar to open **Spark \u00b7 Pets** in an editor tab.','',
'Spark remembers a single workspace per VS Code profile and extension host storage location. Run **Pixel Familiars: Open Spark** or **Pin Spark Miniplayer** in another window to move it there. Closing the selected workspace leaves Spark off until you reopen it or choose another one. To hide Spark, run **Pixel Familiars: Hide Spark in This Window**. The standard VS Code view menu can change visibility across windows.','',
'## Pin Spark above your work','',
'Click the miniplayer icon beside the usage bar or run **Pixel Familiars: Pin Spark Miniplayer**. On local Windows x64 builds, Spark opens in a borderless WebView2 window above VS Code and other ordinary windows. The default size is 348 \u00d7 264 at 100% zoom. The player opens at the current Spark zoom, limited to 60% through 160%. Hover to reveal the drag handle, stats toggle, return arrow and close button. Drag the edges to resize. Mini stays out of Alt+Tab. Use the close button to dismiss it.','',
'The Spark sidebar view disappears when Mini is ready. Closing Mini restores the view. Use the return arrow or **Open Spark** to bring it back into focus. Pet settings carry over, but encounters restart. Other platforms and remote sessions use a floating VS Code editor. Pin it manually from its own title bar. Spark never pins the main editor.','',
'In **Spark \u00b7 Pets**, use **Show in Spark** to hide Gemini, Codex, Claude or the CPU and RAM graphs. These choices apply to both the sidebar and miniplayer.','',
'**CPU** and **RAM** show system-wide usage on the extension host, sampled every two seconds while Spark is visible. Each graph covers up to one minute. In a remote workspace these readings describe the remote host. Hover for memory details. On local Windows x64, **Top RAM app** places a small icon in the lower right corner of the island for the process with the largest working set. It refreshes every six seconds. Hover or focus the icon for the top three processes and their PIDs. Shared memory can count in more than one process, so these figures can differ from Task Manager. Disable **Top RAM app** in **Show in Spark** to stop this check.','',
'## Choose your pets','',
'Search by name or browse by generation. Click a pet to toggle all its forms. A filled dot means it can visit. **Show all** restores the roster. Set pet size from **25% to 250%** in 5% steps, or click the percentage to reset.','',
'![Pet settings with size, search and generation groups](docs/images/spark-pets.png)','',
'Open **Skills**, select a form and search by move, type or tag. Use **Preview** to see the attack, **Only** to keep a single move or **Enable all** to restore that form. Changes save automatically.','',
'## Battle details','',
'See [move references](docs/STRIKES.md) for the sources behind the attacks and the parts animated specifically for Spark.','',
'Choose **Arceus** under **Skills** to set its Plate. [Judgment](https://pokemondb.net/move/judgment) changes color and type. The default is Normal. The choice carries over to Mini.','',
'In Spark, [Slow Start](https://bulbapedia.bulbagarden.net/wiki/Slow_Start) lasts five three-second intervals per visit. Watch the five lights under Regigigas. It moves at half speed and its physical attacks have half strength until the last light fills.','',
'Wide Guard gives Zamazenta a brief chance to block one hit and counter with an enabled move. Hoopa can return an incoming shot through a ring after Hyperspace Fury. These are Spark battle effects. The preview dummy shows individual attacks.','',
'Watch the lake during Ice Beam and Origin Pulse. Sacred Fire lights the trees, Thunder flashes across the valley, Precipice Blades cracks the ground and Dragon Ascent stirs grass and petals.','',
'## Pet directory','',
forms.length+' forms across '+groups.length+' generations with '+total+' distinct selectable moves. Each preview shows the featured finisher in Spark. Expand **More moves** below any pet to watch its other skills. **Bold** names mark signature moves. See the [full skill catalog](docs/SPARK-SKILLS.md) for the six move labels and sources.','',
groups.map(g=>'[Gen '+g.generation+'](#gen-'+g.generation+')').join(' \u00b7 '),'']
for(const {generation,forms} of groups){
 lines.push('## Gen '+generation,'')
 readme.push('### Gen '+generation,'','<table>','<tr><th>Ultimate preview</th><th>Pet and moves</th></tr>')
 for(const {form,label,moves} of forms){
   if(!moves.length||new Set(names(moves)).size!==moves.length)throw Error(label)
   lines.push('### '+label+' ('+moves.length+')','',moves.join(' \u00b7 '),'')
   const [first,...rest]=names(moves)
   const tags=moves[0].slice(first.length).replaceAll(/[\[\]]/g,'')
   readme.push('<tr>','<td valign="top">'+preview(form,label,first)+'</td>',
     '<td valign="top"><strong>'+label+'</strong><br>'+first+(tags?' &middot; <em>'+tags+'</em>':''))
   if(rest.length){
     const title=(name,i)=>moves[i+1].includes('Signature]')?'<strong>'+name+'</strong>':name
     readme.push('<p>'+rest.map(title).join(' &middot; ')+'</p></td></tr>',
       '<tr><td colspan="2"><details><summary>More moves ('+rest.length+')</summary><table>')
     for(let i=0;i<rest.length;i+=2){
       const cells=rest.slice(i,i+2).map((name,j)=>'<td>'+title(name,i+j)+'<br>'+preview(form,label,name,310)+'</td>')
       readme.push('<tr>'+cells.join('')+'</tr>')
     }
     readme.push('</table></details>')
   }
   readme.push('</td></tr>')
 }
 readme.push('</table>','')
}
for(const file of checked){
  const bytes=await readFile(file)
  if(bytes.toString('ascii',8,12)!=='WEBP'||bytes.indexOf('ANIM')<0||bytes.indexOf('ANMF')===bytes.lastIndexOf('ANMF'))throw Error('Missing animation: '+file)
}
console.log('Verified '+checked.size+' animated previews')
readme.push('## Build locally','','On Windows the build uses the .NET Framework x64 compiler and downloads a checksum-verified Microsoft WebView2 SDK from NuGet on the first run. The player requires the Edge WebView2 Runtime.','','~~~sh','npm ci','npm run package','~~~','','Install `dist/pixel-pet-codex.vsix` in VS Code. After changing moves, run `node tools/codex/record-skills.mjs` with Chromium and FFmpeg installed, then `node tools/codex/skill-catalog.mjs` to verify the clips and rebuild the guide.','','## Credits','','[MIT](LICENSE). Pixel Familiars is maintained by [PhucUSk20](https://github.com/PhucUSk20). Original Pixel Pet by halluqinate at [Namenomeaning/pixel-pet](https://github.com/Namenomeaning/pixel-pet).','')
await writeFile('README.md',readme.join('\n'))
await writeFile('docs/SPARK-SKILLS.md',lines.join('\n'))
