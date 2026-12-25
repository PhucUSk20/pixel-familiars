import {readFile} from 'node:fs/promises'
import {buildMini} from './build-mini.mjs'
import { build } from 'esbuild'
await build({ tsconfig: 'tsconfig.codex.json', entryPoints: ['extensions/codex/extension.ts'], outfile: 'dist/extension.cjs', bundle: true, platform: 'node', format: 'cjs', target: 'node20', external: ['vscode'] })
await build({ tsconfig: 'tsconfig.codex.json', entryPoints: ['extensions/codex/webview.ts'], outfile: 'dist/webview.js', bundle: true, platform: 'browser', target: 'es2022' })
await build({ tsconfig: 'tsconfig.codex.json', entryPoints: ['extensions/codex/legendary-webview.ts'], outfile: 'dist/legendary.js', bundle: true, platform: 'browser', target: 'es2022' })
await build({ tsconfig: 'tsconfig.codex.json', entryPoints: ['extensions/codex/groudon-webview.ts'], outfile: 'dist/groudon.js', bundle: true, platform: 'browser', target: 'es2022' })
await build({ tsconfig: 'tsconfig.codex.json', entryPoints: ['extensions/codex/hook-entry.ts'], outfile: 'dist/hook.cjs', bundle: true, platform: 'node', format: 'cjs', target: 'node20' })
await build({ tsconfig: 'tsconfig.codex.json', entryPoints: ['extensions/codex/mcp-entry.ts'], outfile: 'dist/mcp.mjs', bundle: true, platform: 'node', format: 'esm', target: 'node20', banner: { js: "import { createRequire as pixelPetRequire } from 'node:module'; const require = pixelPetRequire(import.meta.url);" } })

await build({ tsconfig: 'tsconfig.codex.json', entryPoints: ['extensions/codex/arena-webview.ts'], outfile: 'dist/arena.js', bundle: true, platform: 'browser', target: 'es2022' })

await build({ tsconfig: 'tsconfig.codex.json', entryPoints: ['extensions/codex/kyogre-webview.ts'], outfile: 'dist/kyogre.js', bundle: true, platform: 'browser', target: 'es2022' })

await build({ tsconfig: 'tsconfig.codex.json', entryPoints: ['extensions/codex/deoxys-webview.ts'], outfile: 'dist/deoxys.js', bundle: true, platform: 'browser', target: 'es2022' })

await build({ tsconfig: 'tsconfig.codex.json', entryPoints: ['extensions/codex/world3d/index.ts'], loader:{'.wav':'binary'}, outfile: 'dist/spark3d.js',  bundle: true, minify: true, platform: 'browser', target: 'es2022', globalName: 'Spark3D' })

const decoder=await readFile('node_modules/three/examples/jsm/libs/draco/gltf/draco_decoder.js','utf8')
await build({tsconfig:'tsconfig.codex.json',entryPoints:['extensions/codex/world3d/imported.ts'],
  outfile:'dist/spark-glb.js',bundle:true,minify:true,platform:'browser',target:'es2022',
  define:{DRACO_SOURCE:JSON.stringify(decoder)},globalName:'SparkGLB'})

await buildMini()
