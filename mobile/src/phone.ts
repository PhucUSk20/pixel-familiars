import {Capacitor,registerPlugin} from '@capacitor/core'
import jsQR from 'jsqr'
import {findMac,localAddress,requestForget,requestUsage,sessionKey,type PhoneSnapshot} from '../../extensions/codex/phone-wire'
import {quietMood,type WorkMood} from '../../extensions/codex/work-mood'
import {usageCharts} from './usage'
import {News,type Notice} from './news'
import type {Preferences} from './settings'

type Mac={host:string;port:number;secret:string}
const link=registerPlugin<{
  exchange(options:{host:string;port:number;frame:string}):Promise<{frame:string}>
  find(options:{port:number;frame:string}):Promise<{replies:{host:string;frame:string}[]}>
  save(options:{value:string}):Promise<void>
  load():Promise<{value?:string}>
  forget():Promise<void>
  /** Whether Android keeps watching the Mac while Spark is in the background. */
  watch(options:{on:boolean}):Promise<{on:boolean}>
  frozen():Promise<{frozen:boolean}>
  unfreeze():Promise<void>
  /** What the phone has announced already, so that the watch does not say it again. */
  heard(options:{finished:number;asks:boolean;done:boolean}):Promise<void>
}>('SparkLink')
const mac=document.querySelector<HTMLButtonElement>('#mac')!
const panel=document.querySelector<HTMLDialogElement>('#phone')!
const status=panel.querySelector<HTMLElement>('[role=status]')!
const scan=panel.querySelector<HTMLButtonElement>('#scan')!
const again=panel.querySelector<HTMLButtonElement>('#again')!
const stop=panel.querySelector<HTMLButtonElement>('#unlink')!
const video=panel.querySelector<HTMLVideoElement>('video')!
const config=document.querySelector<HTMLDialogElement>('#usage-config')!
const forgetButtons=document.querySelectorAll<HTMLButtonElement>('.forget-mac')

const POLL=2000
/** After this many failures the numbers are too old to show. */
const LOST=4
/** A Mac that is switched off is looked for less often. */
const SEARCH=15000

function readMac(value:string|undefined):Mac|undefined{
  const match=/^spark:\/\/([0-9.]+):(\d{1,5})\/([A-Za-z0-9+/]{43}=)$/.exec(value??'')
  const port=Number(match?.[2])
  if(match&&localAddress(match[1])&&port>0&&port<65536)return {host:match[1],port,secret:match[3]}
}
const code=({host,port,secret}:Mac)=>'spark://'+host+':'+port+'/'+secret

/** Turns the watch in the background on or off. Says what is missing. */
export const backgroundWatch=Capacitor.isPluginAvailable('SparkLink')?async(on:boolean)=>{
  const answer=await link.watch({on})
  if(on&&!answer.on)return 'Hãy cho phép Spark gửi thông báo trong Cài đặt của Android, rồi bật lại.'
}:undefined

/** Opens the page of the phone that lets Spark run in the background. */
export const unfreeze=()=>void link.unfreeze().catch(()=>{})

type Options={prefs:Preferences;work:(mood:WorkMood)=>void;news:(list:Notice[])=>void}
export function connectPhone({prefs,work,news:announce}:Options){
  const charts=usageCharts(prefs)
  const news=new News()
  let stream:MediaStream|undefined
  let generation=0
  let timer:ReturnType<typeof setTimeout>|undefined
  let latest:PhoneSnapshot|undefined
  let scanning=false
  /** The Mac that this phone remembers. */
  let known:Mac|undefined
  let resume:(()=>void)|undefined
  let unsaved=false
  let sequence=0
  const next=()=>sequence=Math.max(sequence+1,Date.now())
  const sendTo=(target:Mac)=>async(frame:string)=>(await link.exchange({host:target.host,port:target.port,frame})).frame

  function buttons(){
    scan.hidden=scanning
    scan.textContent=known?'Quét mã khác':'Quét mã'
    again.hidden=scanning||!known
    stop.hidden=!scanning
    for(const button of forgetButtons){
      button.hidden=scanning||!known
      button.textContent='Quên Mac này'
      delete button.dataset.sure
    }
  }
  function closeCamera(){
    stream?.getTracks().forEach(track=>track.stop())
    stream=undefined
    video.hidden=true
    video.srcObject=null
  }
  function clear(){
    latest=undefined
    charts.clear()
    mac.removeAttribute('aria-pressed')
    news.forget()
    work(quietMood())
  }
  /** Ends what is going on. A remembered Mac stays remembered. */
  function halt(reason:string){
    generation++
    clearTimeout(timer)
    resume=undefined
    scanning=false
    closeCamera()
    clear()
    status.textContent=reason
    buttons()
  }
  function show(data:PhoneSnapshot){
    const first=!latest
    latest=data
    status.textContent=unsaved?'Đã kết nối, nhưng điện thoại không lưu được khóa. Lần sau cần quét lại mã.':data.busy?'AI đang làm việc':'Đã kết nối'
    mac.setAttribute('aria-pressed','true')
    charts.show(data)
    if(first&&panel.open&&!unsaved)panel.close()
    // A Mac with an older Spark says only whether somebody works.
    const mood=data.work??{...quietMood(),busy:data.busy}
    work(mood)
    if(data.work){
      const list=news.hear(data.work)
      if(list.length)announce(list)
      if(prefs.now.background)void link.heard({finished:data.work.finished,asks:prefs.now.asks,done:prefs.now.notices}).catch(()=>{})
    }
  }
  async function remember(target:Mac){
    known=target
    buttons()
    try{await link.save({value:code(target)})}
    catch{unsaved=true;return}
    unsaved=false
  }
  async function follow(target:Mac,fresh:boolean){
    halt('Đang kết nối…')
    const token=generation
    const key=await sessionKey(target.secret)
    let failures=0,working=false
    /** True when the Mac has moved, so that asking again at once makes sense. */
    async function locate(){
      const found=await findMac(key,async frame=>(await link.find({port:target.port,frame})).replies).catch(()=>undefined)
      if(!found||token!==generation)return
      if(found.host===target.host&&found.port===target.port)return
      target={...target,...found}
      if(!fresh)await remember(target)
      return true
    }
    async function poll(){
      // One request at a time, and none while the game is in the background.
      if(working||token!==generation||document.hidden)return
      working=true
      clearTimeout(timer)
      let wait=POLL
      try{
        const data=await requestUsage(key,next(),sendTo(target))
        if(token!==generation)return
        failures=0
        if(fresh){
          fresh=false
          // The phone keeps one key. The Mac should not keep the other.
          const old=known
          if(old)void sessionKey(old.secret).then(key=>requestForget(key,next(),sendTo(old))).catch(()=>{})
          await remember(target)
          if(token!==generation)return
          charts.reveal()
        }
        if(!document.hidden)show(data)
      }catch{
        if(token!==generation)return
        failures++
        if(fresh&&failures>=LOST){halt('Không kết nối được. Hãy kiểm tra Wi-Fi rồi mở mã mới trong VS Code.');return}
        if(latest&&failures<LOST){charts.waiting('Đang nối lại…');status.textContent='Đang kết nối lại…'}
        else if(!fresh){
          if(latest)clear()
          status.textContent='Đang tìm Mac. Hãy mở Spark trong VS Code và dùng chung Wi-Fi.'
        }
        if(failures>1)wait=await locate()?300:failures<LOST?POLL:SEARCH
        if(token!==generation)return
      }finally{
        working=false
      }
      timer=setTimeout(poll,wait)
    }
    if(token!==generation)return
    resume=()=>{failures=0;void poll()}
    void poll()
  }
  function reconnect(){
    if(known)void follow(known,false).catch(()=>halt('Không đọc được khóa đã lưu. Hãy quét lại mã.'))
  }
  async function forget(){
    const target=known
    if(!target)return
    known=undefined
    halt('Đang quên Mac…')
    const [removed,told]=await Promise.all([
      link.forget().then(()=>true,()=>false),
      sessionKey(target.secret).then(key=>requestForget(key,next(),sendTo(target))).catch(()=>false),
    ])
    if(known||scanning)return
    status.textContent=!removed?'Điện thoại chưa xóa được khóa. Hãy thử lại.'
      :told?'Đã quên Mac. Quét mã mới để kết nối lại.'
      :'Đã quên trên điện thoại. Trên Mac, chạy lệnh Spark: Quên điện thoại đã ghép.'
    if(!removed){known=target;buttons()}
    if(!panel.open)panel.showModal()
  }
  scan.onclick=async()=>{
    if(!Capacitor.isPluginAvailable('SparkLink')){
      status.textContent='Kết nối Mac hiện có trên bản Android.'
      return
    }
    halt('Hướng camera vào mã QR trên Mac.')
    scanning=true
    buttons()
    const token=generation
    try{
      const camera=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false})
      if(token!==generation){camera.getTracks().forEach(track=>track.stop());return}
      stream=camera
      video.srcObject=stream
      video.hidden=false
      await video.play()
      const canvas=document.createElement('canvas')
      canvas.width=640
      canvas.height=480
      const ctx=canvas.getContext('2d',{willReadFrequently:true})!
      function read(){
        if(token!==generation)return
        ctx.drawImage(video,0,0,canvas.width,canvas.height)
        const result=jsQR(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height)
        if(!result){timer=setTimeout(read,200);return}
        const target=readMac(result.data)
        if(target)void follow(target,true).catch(()=>halt('Không đọc được mã. Hãy quét lại.'))
        else halt('Mã không hợp lệ. Hãy quét mã từ Spark trong VS Code.')
      }
      read()
    }catch{
      if(token===generation)halt('Hãy cho phép Spark dùng camera để quét mã.')
    }
  }
  mac.onclick=()=>{if(latest)charts.toggle();else panel.showModal()}
  again.onclick=reconnect
  stop.onclick=()=>halt('Đã dừng quét mã.')
  document.querySelector<HTMLButtonElement>('#usage-unlink')!.onclick=()=>halt('Đã ngắt kết nối. Spark vẫn nhớ Mac này.')
  for(const button of forgetButtons)button.onclick=()=>{
    if(!button.dataset.sure){
      button.dataset.sure='true'
      button.textContent='Chạm lần nữa để quên'
      return
    }
    config.close()
    void forget()
  }
  config.addEventListener('close',buttons)
  panel.onclose=()=>{if(scanning)halt('Đã dừng quét mã.');else buttons()}
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden){
      // The watch in the background has told everything until now.
      if(prefs.now.background){
        news.forget()
        void thawed()
      }
      resume?.()
      return
    }
    if(scanning)halt('Đã dừng quét mã.')
    else if(resume)clearTimeout(timer)
  })
  async function thawed(){
    const {frozen}=await link.frozen().catch(()=>({frozen:false}))
    if(frozen)announce([{kind:'phone',text:'Điện thoại đã chặn Spark khi tắt màn hình. Mở Cài đặt → Hoạt động → Cho phép chạy nền, chọn Không hạn chế.'}])
  }
  buttons()
  if(Capacitor.isPluginAvailable('SparkLink'))void link.load().then(({value})=>{
    if(generation)return
    known=readMac(value)
    buttons()
    reconnect()
  },()=>{})
}
