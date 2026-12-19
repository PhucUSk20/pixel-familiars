import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {unzipSync} from 'fflate'

export const miniFiles=['SparkMini.exe','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll','LICENSE.txt','NOTICE.txt']
export async function buildMini(){
  if(process.platform!=='win32')return
  const version='1.0.4402.50'
  const digest='ce932a5fc2e49a050839434eec3d31f8ff0b7cb8e2ffcc79cb541b256f4b1f2b'
  const output='dist/mini',cache='dist/webview2.nupkg'
  await mkdir(output,{recursive:true})
  const valid=data=>createHash('sha256').update(data).digest('hex')===digest
  let bundle=await readFile(cache).catch(()=>null)
  if(!bundle||!valid(bundle)){
    const response=await fetch('https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/'+version+'/microsoft.web.webview2.'+version+'.nupkg')
    if(!response.ok)throw Error('WebView2 SDK download failed '+response.status)
    bundle=Buffer.from(await response.arrayBuffer())
    if(!valid(bundle))throw Error('WebView2 SDK checksum mismatch')
    await writeFile(cache,bundle)
  }
  const sdk=unzipSync(bundle)
  for(const name of miniFiles.slice(1)){
    const folder=name.startsWith('Microsoft.')?'lib/net462/':name==='WebView2Loader.dll'?'build/native/x64/':''
    await writeFile(join(output,name),sdk[folder+name])
  }
  execFileSync(join(process.env.SystemRoot,'Microsoft.NET','Framework64','v4.0.30319','csc.exe'),[
    '/nologo','/target:winexe','/platform:x64','/out:'+join(output,'SparkMini.exe'),
    ...miniFiles.slice(1,3).map(name=>'/reference:'+join(output,name)),
    '/reference:System.Web.Extensions.dll',join('extensions','codex','SparkMini.cs'),join('extensions','codex','SparkMemory.cs')
  ],{stdio:'inherit',windowsHide:true})
}
