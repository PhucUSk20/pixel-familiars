import {build} from 'esbuild'
import {copyFile, mkdir,readFile,writeFile} from 'node:fs/promises'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {active,slots,checkGLB,OWN_MODELS} from '../extensions/codex/spark-glb.ts'

await mkdir('www',{recursive:true})
const collection=join(homedir(),'Library/Application Support/Code/User/globalStorage/pixel-pet-local.pixel-pet-codex/spark-models')
const models=[]
if(process.argv.includes('--personal')){
  await mkdir('www/models',{recursive:true})
  for(const name of active){
    const id=slots.indexOf(name)
    const file=join(collection,id+'.glb')
    let bytes=await readFile(file).catch(error=>{
      if(error.code!=='ENOENT')throw error
    })
    if(!bytes&&OWN_MODELS[name])bytes=await readFile('../extensions/codex/models/'+OWN_MODELS[name])
    if(!bytes)continue
    checkGLB(bytes)
    // An unchanged file keeps its date, so its portrait stays valid.
    const old=await readFile('www/models/'+id+'.glb').catch(()=>undefined)
    if(!old||!old.equals(bytes))await writeFile('www/models/'+id+'.glb',bytes)
    models.push(name)
  }
  if(!models.some(name=>!OWN_MODELS[name]))throw Error('No imported Spark models found')
  await writeFile('www/models/list.json',JSON.stringify(models))
  console.log('Personal collection:',models.length,'models')
}
const decoder=await readFile('../node_modules/three/examples/jsm/libs/draco/gltf/draco_decoder.js','utf8')
await build({
  entryPoints:['src/game.ts'],
  bundle:true, minify:true, platform:'browser', target:'es2022',
  loader:{'.wav':'binary'}, outfile:'www/game.js',
  define:{DRACO_SOURCE:JSON.stringify(decoder),SPARK_MODELS:JSON.stringify(models)},
  tsconfig:'../tsconfig.codex.json'
})
for(const file of ['index.html','game.css']) await copyFile('src/'+file,'www/'+file)
await copyFile('../LICENSE','www/LICENSE.txt')
