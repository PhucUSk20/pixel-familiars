const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('petDesktop',{
 init:()=>ipcRenderer.invoke('desktop:init'),
 onScene:callback=>{ipcRenderer.on('desktop:scene',(_event,data)=>callback(data))},
 onAsset:callback=>{ipcRenderer.on('desktop:asset',(_event,data)=>callback(data))},
 dragStart:id=>{if(typeof id==='string')ipcRenderer.send('desktop:drag-start',id)},
 touch:id=>{if(typeof id==='string')ipcRenderer.send('desktop:touch',id)},
 dragEnd:()=>ipcRenderer.send('desktop:drag-end'),
 returnAll:()=>ipcRenderer.send('desktop:return-all'),
 close:()=>ipcRenderer.send('desktop:close')
})
