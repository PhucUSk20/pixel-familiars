import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {createRequire} from 'node:module'
import {build} from 'esbuild'
export async function startArenaFixture(){
 const root=resolve('.'),require=createRequire(import.meta.url),page={exports:{}}
 // The whole module as the extension bundles it, so what the page takes from other files is there too.
 const code=await build({entryPoints:['extensions/codex/arena.ts'],bundle:true,write:false,platform:'node',format:'cjs',external:['vscode']})
 new Function('require','module',code.outputFiles[0].text)(name=>name==='vscode'?{}:require(name),page)
 const {arenaHtml}=page.exports
 const probe=`globalThis.touchProbe=()=>touch.bodies.map(b=>{const data=b.image.getContext('2d').getImageData(0,0,b.image.width,b.image.height).data;let point;for(let y=0;y<b.image.height&&!point;y++)for(let x=0;x<b.image.width;x++)if(data[(y*b.image.width+x)*4+3]>200){point=new DOMPoint(x+.5,y+.5).matrixTransform(b.matrix);break}const r=canvas.getBoundingClientRect();return{id:b.id,name:b.name,width:Math.hypot(b.matrix.a,b.matrix.b)*b.image.width,centerX:b.cx,centerY:b.cy,x:r.left+point.x,y:r.top+point.y}});globalThis.touchEffects=()=>touch.reactions.map(r=>r.kind);globalThis.sparkBuffer=()=>[randomWorld.valley.frame.width,randomWorld.valley.frame.height];`
 const bundle=await build({stdin:{contents:await readFile('extensions/codex/arena-webview.ts','utf8')+'\n'+probe,resolveDir:join(root,'extensions/codex'),loader:'ts'},bundle:true,write:false,platform:'browser',target:'es2022'})
 let origin
 const server=createServer(async(req,res)=>{
  try{
   if(req.url==='/arena.js'){res.setHeader('Content-Type','text/javascript');res.end(bundle.outputFiles[0].text);return}
   if(req.url==='/valley-isles.png'){res.setHeader('Content-Type','image/png');res.end(await readFile(join(root,'extensions/codex/valley-isles.png')));return}
   if(req.url==='/valley-gardens.png'){res.setHeader('Content-Type','image/png');res.end(await readFile(join(root,'extensions/codex/valley-gardens.png')));return}
   if(req.url==='/valley.png'){res.setHeader('Content-Type','image/png');res.end(await readFile(join(root,'extensions/codex/valley.png')));return}
   if(/^\/[a-z0-9-]+\.png$/.test(req.url)){
    let name=req.url.slice(1,-4);name=name==='legendary'?'legendary':name==='groudon'?'groudon-primal':name==='kyogre'?'kyogre-primal':name
    const bytes=await readFile(join(root,'extensions/codex',name+'-128px-atlas.png'));res.setHeader('Content-Type','image/png');res.end(bytes);return
   }
   if(req.url!=='/'){res.writeHead(404);res.end();return}
   const d=['normal','attack','defense','speed'].map(f=>`${origin}/deoxys-${f}.png`)
   res.setHeader('Content-Type','text/html');res.end(arenaHtml(origin+'/arena.js',origin+'/legendary.png',origin+'/groudon.png',origin,'touch-test',origin+'/kyogre.png',d))
  }catch(error){res.writeHead(500);res.end(error.message)}
 })
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));origin=`http://127.0.0.1:${server.address().port}`
 return {url:origin,close:()=>new Promise(resolve=>server.close(resolve))}
}
