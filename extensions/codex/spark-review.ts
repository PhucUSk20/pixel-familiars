import * as vscode from 'vscode'
import {randomBytes} from 'node:crypto'
import type {Slot} from './spark-glb'

type Recording={slot:Slot;read:()=>Promise<Uint8Array>}
export function reviewHtml(nonce:string){
  return `<!doctype html><html lang="en"><head>
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'">
  <style nonce="${nonce}">
  body{max-width:38rem;margin:8vh auto;padding:0 20px;line-height:1.55}
  h1{font-weight:500;font-size:1.6rem}
  button{font:inherit;border:0;padding:6px 14px;color:var(--vscode-button-secondaryForeground,white);background:var(--vscode-button-secondaryBackground,#344554);cursor:pointer;border-radius:4px}
  button:focus-visible{outline:2px solid var(--vscode-focusBorder,#81b5ff);outline-offset:2px}
  button:disabled{opacity:.5;cursor:default}
  #save{background:var(--vscode-button-background,#206656);color:var(--vscode-button-foreground,white)}
  li{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid var(--vscode-panel-border,#405163)}
  ul{padding:0}footer{display:flex;flex-wrap:wrap;gap:10px;margin-top:24px}
  </style></head><body>
  <h1>Review your Spark collection</h1>
  <p id="summary"></p><p role="status" id="note">Checking recordings…</p><ul></ul>
  <footer><button id="save" disabled>Restore</button><button id="cancel">Cancel</button></footer>
  <script nonce="${nonce}">
  const api=acquireVsCodeApi(),note=document.getElementById('note'),save=document.getElementById('save')
  let playing,ctx
  const decoder=new OfflineAudioContext(1,1,44100)
  document.getElementById('cancel').onclick=()=>api.postMessage('cancel')
  save.onclick=()=>{save.disabled=true;api.postMessage('save')}
  window.addEventListener('message',async({data})=>{
    if(data.done){
      document.getElementById('summary').textContent=data.summary
      note.textContent=data.count?'Play a recording to check it before saving.':'No recordings in this backup.'
      save.textContent=data.action
      save.disabled=false
      return
    }
    try{
      const buffer=await decoder.decodeAudioData(data.bytes.slice(0))
      if(!(buffer.duration>0&&buffer.duration<=12))throw Error()
      const item=document.createElement('li'),button=document.createElement('button')
      item.textContent=data.slot+' · '+buffer.duration.toFixed(1)+' s'
      button.textContent='Play'
      button.setAttribute('aria-label','Play '+data.slot)
      button.onclick=async()=>{
        ctx??=new AudioContext()
        await ctx.resume()
        playing?.stop()
        playing=ctx.createBufferSource()
        playing.buffer=await ctx.decodeAudioData(data.bytes.slice(0))
        const gain=ctx.createGain()
        gain.gain.value=.5
        playing.connect(gain).connect(ctx.destination)
        playing.start()
      }
      item.append(button);document.querySelector('ul').append(item)
      api.postMessage('next')
    }catch{
      note.textContent='Cannot play '+data.slot+'. Choose a valid recording up to 12 seconds. Nothing was changed.'
    }
  })
  api.postMessage('next')
  </script></body></html>`
}

/** Only one recording in flight. The page cannot request a file by name. */
export function review(summary:string,clips:Recording[],action:string){
  const panel=vscode.window.createWebviewPanel('pixelPet.sparkReview','Spark · Review',vscode.ViewColumn.Active,
    {enableScripts:true,localResourceRoots:[],retainContextWhenHidden:true})
  return new Promise<boolean>((resolve,reject)=>{
    let index=0,ready=false,busy=false
    panel.onDidDispose(()=>resolve(false))
    panel.webview.onDidReceiveMessage(async message=>{
      if(message==='cancel'){panel.dispose();return}
      if(message==='save'&&ready){resolve(true);panel.dispose();return}
      if(message!=='next'||busy||ready)return
      busy=true
      try{
        const clip=clips[index++]
        if(clip){
          const data=await clip.read()
          const bytes=data.buffer.slice(data.byteOffset,data.byteOffset+data.length)
          await panel.webview.postMessage({slot:clip.slot,bytes})
        }else{
          ready=true
          await panel.webview.postMessage({done:true,count:clips.length,summary,action})
        }
      }catch(e){reject(e);panel.dispose()}
      finally{busy=false}
    })
    panel.webview.html=reviewHtml(randomBytes(16).toString('hex'))
  })
}
