import { build } from 'esbuild'
import {copyFile} from 'node:fs/promises'
await build({ tsconfig: 'tsconfig.codex.json', entryPoints: ['extensions/codex/extension.ts'], outfile: 'dist/extension.cjs', bundle: true, platform: 'node', format: 'cjs', target: 'node20', external: ['vscode'] })
await build({ tsconfig: 'tsconfig.codex.json', entryPoints: ['extensions/codex/webview.ts'], outfile: 'dist/webview.js', bundle: true, platform: 'browser', target: 'es2022' })
await build({ tsconfig: 'tsconfig.codex.json', entryPoints: ['extensions/codex/legendary-webview.ts'], outfile: 'dist/legendary.js', bundle: true, platform: 'browser', target: 'es2022' })
await build({ tsconfig: 'tsconfig.codex.json', entryPoints: ['extensions/codex/groudon-webview.ts'], outfile: 'dist/groudon.js', bundle: true, platform: 'browser', target: 'es2022' })
await build({ tsconfig: 'tsconfig.codex.json', entryPoints: ['extensions/codex/hook-entry.ts'], outfile: 'dist/hook.cjs', bundle: true, platform: 'node', format: 'cjs', target: 'node20' })
await build({ tsconfig: 'tsconfig.codex.json', entryPoints: ['extensions/codex/mcp-entry.ts'], outfile: 'dist/mcp.mjs', bundle: true, platform: 'node', format: 'esm', target: 'node20', banner: { js: "import { createRequire as pixelPetRequire } from 'node:module'; const require = pixelPetRequire(import.meta.url);" } })

await build({ tsconfig: 'tsconfig.codex.json', entryPoints: ['extensions/codex/arena-webview.ts'], outfile: 'dist/arena.js', bundle: true, platform: 'browser', target: 'es2022' })

await build({ tsconfig: 'tsconfig.codex.json', entryPoints: ['extensions/codex/kyogre-webview.ts'], outfile: 'dist/kyogre.js', bundle: true, platform: 'browser', target: 'es2022' })

await build({ tsconfig: 'tsconfig.codex.json', entryPoints: ['extensions/codex/deoxys-webview.ts'], outfile: 'dist/deoxys.js', bundle: true, platform: 'browser', target: 'es2022' })
await build({entryPoints:['desktop/main.mjs'],outfile:'dist/desktop-main.mjs',bundle:true,platform:'node',format:'esm',target:'node22',external:['electron']})
await build({entryPoints:['desktop/renderer.js'],outfile:'dist/desktop-renderer.js',bundle:true,platform:'browser',target:'es2022'})
await Promise.all([['preload.cjs','desktop-preload.cjs'],['desktop.html','desktop.html'],['desktop.css','desktop.css']].map(([source,target])=>copyFile(`desktop/${source}`,`dist/${target}`)))
