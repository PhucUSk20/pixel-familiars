import {cp,copyFile,mkdir,writeFile,access} from 'node:fs/promises'
import {dirname,join,resolve} from 'node:path'
import {homedir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..'),runtime=join(root,'desktop/node_modules/electron/dist')
const npm=process.platform==='win32'?'npm.cmd':'npm'
// cmd.exe is needed only for the fixed npm command, never for filesystem operations.
try{await access(runtime)}catch{execFileSync(process.platform==='win32'?'cmd.exe':npm,process.platform==='win32'?['/d','/s','/c','npm.cmd ci --prefix desktop --no-audit --no-fund']:['ci','--prefix','desktop','--no-audit','--no-fund'],{cwd:root,stdio:'inherit',windowsHide:true})}
// Recent Electron packages download the native binary explicitly, not in postinstall.
execFileSync(process.execPath,[join(root,'desktop/node_modules/electron/install.js')],{cwd:root,stdio:'inherit',windowsHide:true})
execFileSync(process.execPath,[join(root,'tools/codex/build.mjs')],{cwd:root,stdio:'inherit',windowsHide:true})
const target=process.platform==='win32'?join(process.env.LOCALAPPDATA||join(homedir(),'AppData/Local'),'PixelFamiliarsDesktop'):join(homedir(),'.local/share/pixel-familiars-desktop')
await mkdir(target,{recursive:true});await cp(runtime,target,{recursive:true,verbatimSymlinks:true})
const app=process.platform==='darwin'?join(target,'Electron.app/Contents/Resources/app'):join(target,'resources/app')
await mkdir(app,{recursive:true})
for(const file of ['desktop-main.mjs','desktop-preload.cjs','desktop-renderer.js','desktop.html','desktop.css'])await copyFile(join(root,'dist',file),join(app,file))
await writeFile(join(app,'package.json'),JSON.stringify({name:'pixel-familiars-desktop',productName:'Pixel Familiars Desktop',version:'0.40.0',main:'desktop-main.mjs'}))
if(process.platform==='win32')await copyFile(join(target,'electron.exe'),join(target,'PixelFamiliars.exe'))
console.log(`Installed Pixel Familiars Desktop: ${target}\nIn VS Code: open Legendary Arena, choose Desktop, then touch a pet. Drag it into the desktop portal to return.`)
