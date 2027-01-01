import * as vscode from 'vscode'
import {toDataURL} from 'qrcode'
import {addresses,pairingCode} from './phone-server'
import {PhoneHome} from './phone-home'
import {phoneSnapshot,type PhoneMachine,type PhoneGemini} from './phone-wire'
import {SystemMeter} from './system-meter'
import {HydrogenMonitor} from './hydrogen'
import {dirname,join} from 'node:path'
import type {OwnReading} from './own-load'
import type {ArenaUsage} from './arena-hud'
import type {WorkMood} from './work-mood'

const SECRETS='spark.phones'
const MINUTES=2

export class PhonePanel implements vscode.Disposable {
  private panel?:vscode.WebviewPanel
  private status?:vscode.StatusBarItem
  private connection=0
  private disposed=false
  private machine?:PhoneMachine
  private gemini?:PhoneGemini
  private monitor?:ReturnType<typeof setInterval>
  private clock?:ReturnType<typeof setInterval>
  private home?:PhoneHome
  private meter=new SystemMeter(({cpu,used,total})=>{this.machine={cpu,used,total,...this.observer.load()}})
  constructor(context:vscode.ExtensionContext,private observer:{usage:()=>ArenaUsage;busy:()=>boolean;work:()=>WorkMood;connected:(on:boolean)=>void;load:()=>OwnReading|undefined}){
    const storage=context.storageUri
    // Only a local, trusted window with a folder has sessions to show.
    if(!storage||storage.scheme!=='file'||!vscode.workspace.isTrusted||vscode.env.remoteName||!vscode.workspace.workspaceFolders?.length)return
    this.home=new PhoneHome({
      root:context.globalStorageUri.fsPath,
      window:storage.toString(),
      store:{
        get:()=>context.secrets.get(SECRETS),
        set:value=>value===undefined?context.secrets.delete(SECRETS):context.secrets.store(SECRETS,value),
      },
      read:work=>phoneSnapshot(this.observer.usage(),this.observer.busy(),this.machine,this.gemini,work?this.observer.work():undefined),
      connected:on=>this.connected(on,join(dirname(storage.fsPath),'chatSessions')),
      paired:()=>{
        this.panel?.dispose()
        void vscode.window.showInformationMessage('Đã ghép điện thoại. Lần sau, mở Spark trong VS Code là điện thoại tự kết nối.')
      },
    })
    const tick=()=>void this.home?.tick().catch(()=>{})
    this.clock=setInterval(tick,2000)
    tick()
  }
  private connected(on:boolean,chats:string){
    const connection=++this.connection
    clearInterval(this.monitor)
    this.meter.visible(on)
    if(!on){this.machine=undefined;this.gemini=undefined}
    if(this.disposed)return
    this.observer.connected(on)
    if(!on){this.status?.hide();return}
    const hydrogen=new HydrogenMonitor(chats)
    const refresh=async()=>{
      const data=await hydrogen.sample().catch(()=>undefined)
      if(connection===this.connection)this.gemini=data
    }
    this.monitor=setInterval(refresh,15000)
    void refresh()
    if(!this.status){
      this.status=vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right)
      this.status.command='pixelPet.mobileUsage'
      this.status.text='$(device-mobile) Spark'
      this.status.tooltip='Điện thoại đang nhận usage và chuông báo từ cửa sổ này'
    }
    this.status.show()
  }
  async pair(){
    const home=this.home
    if(!home){
      void vscode.window.showWarningMessage('Mở một thư mục tin cậy trên máy này để kết nối Spark.')
      return
    }
    await home.tick().catch(()=>{})
    if(home.phones){
      const choice=await vscode.window.showQuickPick([
        {label:'Ghép thêm điện thoại',id:'pair'},
        ...home.here?[]:[{label:'Gửi usage của cửa sổ này',detail:'Điện thoại đã ghép sẽ nhận dữ liệu từ cửa sổ này.',id:'move'}],
        {label:'Quên điện thoại đã ghép',detail:'Muốn kết nối lại phải quét mã mới.',id:'forget'},
      ],{placeHolder:'Đã ghép '+home.phones+' điện thoại'})
      if(choice?.id==='move')await home.move().catch(()=>this.failed())
      if(choice?.id==='forget')await this.forget()
      if(choice?.id!=='pair')return
    }
    const choices=addresses()
    if(!choices.length){void vscode.window.showWarningMessage('Kết nối Wi-Fi để ghép đôi với Spark.');return}
    const selected=choices.length===1?choices[0]:await vscode.window.showQuickPick(
      choices.map(item=>({...item,label:item.name+' · '+item.host})),{placeHolder:'Chọn mạng dùng chung với điện thoại'})
    if(!selected)return
    try{
      this.panel?.dispose()
      const {port,secret}=await home.pair()
      const qr=await toDataURL(pairingCode(selected.host,port,secret),{width:360,margin:4})
      if(this.disposed)return
      const panel=this.panel=vscode.window.createWebviewPanel('sparkPhone','Spark · Kết nối điện thoại',vscode.ViewColumn.One,{})
      panel.webview.html=`<!doctype html><html lang="vi"><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"></head>
      <body style="text-align:center;padding:32px;font-family:system-ui"><h2>Quét mã bằng Spark trên điện thoại</h2><p>Chọn Mac → Quét mã. Hai thiết bị cần dùng cùng mạng Wi-Fi.</p><img width="360" alt="Mã ghép đôi Spark" src="${qr}"><p>Mã có hiệu lực trong ${MINUTES} phút. Chỉ cần quét một lần. Lần sau, mở Spark trong VS Code là điện thoại tự kết nối.</p></body></html>`
      const expires=setTimeout(()=>panel.dispose(),MINUTES*60000)
      panel.onDidDispose(()=>{
        clearTimeout(expires)
        if(this.panel===panel)this.panel=undefined
        void home.cancel().catch(()=>{})
      })
    }catch{
      await home.cancel().catch(()=>{})
      this.failed()
    }
  }
  private failed(){void vscode.window.showErrorMessage('Spark không mở được kết nối trên mạng này.')}
  async forget(){
    const home=this.home
    await home?.tick().catch(()=>{})
    if(!home?.phones){void vscode.window.showInformationMessage('Chưa có điện thoại nào được ghép.');return}
    const yes='Quên'
    if(await vscode.window.showWarningMessage('Quên mọi điện thoại đã ghép? Chúng sẽ không nhận được usage nữa.',{modal:true},yes)!==yes)return
    try{
      await home.forget()
      void vscode.window.showInformationMessage('Đã quên điện thoại. Muốn kết nối lại, hãy quét mã mới.')
    }catch{void vscode.window.showErrorMessage('Spark không xóa được khóa ghép đôi. Hãy thử lại.')}
  }
  dispose(){
    this.disposed=true
    clearInterval(this.clock)
    clearInterval(this.monitor)
    this.home?.dispose()
    this.meter.dispose()
    this.panel?.dispose()
    this.status?.dispose()
  }
}
