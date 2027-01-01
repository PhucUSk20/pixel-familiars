import {FEASTS,DISASTERS,RUINS,SEASON_CHOICES,SIGNS,SIGN_NAMES,SOUL_STYLES} from '../../extensions/codex/world3d/choices'
import {modes as qualities} from '../../extensions/codex/world3d/graphics'
import {bells,channelKeys,modes} from '../../extensions/codex/spark-mix'
import {FRIEND,FOE} from '../../extensions/codex/world3d/bond-book'
import type {Journal} from '../../extensions/codex/spark-journal'
import type {World3D} from '../../extensions/codex/world3d'
import {RANGES,type Preferences,type Settings} from './settings'
import {BELL,CHANNEL,DISASTER,FEAST,GRAPHICS,MODE,MODE_NOTE,RARE,RUIN,SEASON,SIGN,SOUL} from './viet'
import type {petBook} from './pets'
import {button,el,icon,type Icon} from './dom'

const TABS=[['pets','Pet'],['world','Thế giới'],['spirits','Linh hồn'],['audio','Âm thanh'],['activity','Hoạt động'],['system','Hệ thống']] as const
export type Tab=typeof TABS[number][0]
type Switch={[K in keyof Settings]:Settings[K] extends boolean?K:never}[keyof Settings]
type Options={
  prefs:Preferences;book:Journal;pets:ReturnType<typeof petBook>
  /** Runs something on the Lantern Valley, after going there. */
  valley:(act:(world:World3D)=>void)=>void
  names:Map<string,string>
  graphics:()=>string
  forget:()=>void
  /** Rings the gold bell once, as for a finished task. */
  ring:()=>void
  /** Asks the phone for the watch in the background. Says why when it cannot. */
  background?:(on:boolean)=>Promise<string|undefined>
  /** Opens the page of the phone that lets Spark run in the background. */
  unfreeze:()=>void
  usage:{open():void;pair():void}
}

/** Pets, settings and memories in one book, with the same chapters as in VS Code. */
export function library({prefs,book,pets,valley,names,graphics,forget,ring,background,unfreeze,usage}:Options){
  const dialog=document.querySelector<HTMLDialogElement>('#library')!
  const body=el('div','sheet-body'),nav=el('nav'),syncs:(()=>void)[]=[]
  const panels=new Map<Tab,HTMLElement>(),tabs=new Map<Tab,HTMLButtonElement>()
  nav.setAttribute('role','tablist')
  nav.setAttribute('aria-label','Các phần')

  const title=(text:string)=>el('h3','',text)
  const note=(text:string)=>el('p','note',text)
  function toggle(key:Switch,text:string,about=''){
    const input=el('input')
    input.type='checkbox'
    input.name=key
    input.onchange=()=>prefs.set({[key]:input.checked})
    syncs.push(()=>{input.checked=prefs.now[key]})
    return el('label','switch',el('span','',text,about?el('small','',about):undefined),input)
  }
  function choice<T extends string>(name:string,text:string,options:readonly T[],labels:Record<T,string>,key?:keyof Settings){
    const input=el('select')
    input.name=name
    for(const value of options)input.append(new Option(labels[value],value))
    if(key){
      input.onchange=()=>prefs.set({[key]:input.value})
      syncs.push(()=>{input.value=String(prefs.now[key])})
    }
    return {row:el('label','choice',el('span','',text),input),input}
  }
  function slider(name:string,text:string,[least,most,step]:readonly [number,number,number],read:()=>number,write:(value:number)=>void){
    const input=el('input'),out=el('output')
    input.type='range'
    input.name=name
    input.min=String(least);input.max=String(most);input.step=String(step)
    const tell=()=>{out.textContent=input.value+'%'}
    input.oninput=()=>{tell();write(Number(input.value))}
    syncs.push(()=>{input.value=String(read());tell()})
    return el('label','slider',el('span','',text),input,out)
  }
  const size=(key:keyof typeof RANGES,text:string)=>slider(key,text,RANGES[key],()=>prefs.now[key],value=>prefs.set({[key]:value}))
  const leave=(act:(world:World3D)=>void)=>()=>{dialog.close();valley(act)}
  function event<T extends string>(name:string,text:string,options:readonly T[],labels:Record<T,string>,label:string,act:(world:World3D,kind:T)=>void){
    const {row,input}=choice(name,text,options,labels)
    return {row,input,go:button(label,leave(world=>act(world,input.value as T)))}
  }

  // ---- The chapters ----
  const looks=el('details','',el('summary','','Kích thước và hào quang'),size('size','Kích thước pet'),size('aura','Hào quang'),note('100% là tỷ lệ thật giữa các pet.'))
  const feast=event('feast','Đêm lễ hội',FEASTS,FEAST,'Xem ngay',(world,kind)=>world.celebrate(kind))
  const disaster=event('disaster','Thiên tai',DISASTERS,DISASTER,'Gọi ngay',(world,kind)=>world.callDisaster(kind))
  const ruin=event('ruin','Tàn tích',RUINS,RUIN,'Dựng ngay',(world,kind)=>world.raiseRuin(kind))
  const signLabels=Object.fromEntries(SIGNS.map(kind=>[kind,SIGN[kind].name+' · '+RARE[SIGN_NAMES[kind].rarity]])) as Record<typeof SIGNS[number],string>
  const sign=event('sign','Điềm trời',SIGNS,signLabels,'Hiện ngay',(world,kind)=>world.callSign(kind)),signNote=note('')
  const tellSign=()=>{signNote.textContent=SIGN[sign.input.value as typeof SIGNS[number]].title}
  sign.input.onchange=tellSign
  tellSign()
  const mood=note(''),soundMode=choice('mode','Chế độ nghe',Object.keys(modes) as (keyof typeof modes)[],MODE,'mode')
  syncs.push(()=>{mood.textContent=prefs.now.sound?MODE_NOTE[prefs.now.mode]:'Âm thanh đang tắt, kể cả chuông báo xong task.'})
  const calm=toggle('background','Báo cả khi tắt màn hình','Android giữ một thông báo thường trực khi bạn rời Spark. Tốn thêm pin.')
  const calmInput=calm.querySelector('input')!,calmNote=note('')
  const thaw=el('div','thaw',note('Xiaomi và một số máy khác dừng Spark sau vài giây. Mở trang pin của Spark rồi chọn Không hạn chế (No restrictions).'),button('Cho phép chạy nền',unfreeze))
  if(!background)calm.hidden=calmNote.hidden=true
  syncs.push(()=>{thaw.hidden=!background||!prefs.now.background})
  calmInput.onchange=async()=>{
    const on=calmInput.checked
    calmInput.disabled=true
    const problem=await background!(on).catch(()=>'Điện thoại chưa bật được chế độ này.')
    calmInput.disabled=false
    calmNote.textContent=problem??''
    prefs.set({background:on&&!problem})
    thaw.hidden=!prefs.now.background
  }
  const memories=el('div','memories'),screen=note('')
  const wipe=button('Xóa ký ức giữa các pet',()=>{
    if(!wipe.dataset.sure){wipe.dataset.sure='true';wipe.textContent='Chạm lần nữa để xóa';return}
    forget()
    remember()
  })
  const reset=button('Đưa cài đặt về mặc định',()=>{
    if(!reset.dataset.sure){reset.dataset.sure='true';reset.textContent='Chạm lần nữa để đặt lại';return}
    prefs.reset()
    calm_()
    remember()
  })
  // The watch belongs to the phone, so switching it off needs more than the setting.
  const calm_=()=>{if(background)void background(false).catch(()=>{})}

  const contents:Record<Tab,(Node|string)[]>={
    pets:[looks,pets.root],
    world:[
      title('Đảo và bốn mùa'),choice('season','Mùa',SEASON_CHOICES,SEASON,'season').row,
      toggle('glitter','Tuyết và băng lấp lánh'),toggle('festivals','Lễ hội và đêm hiếm','Đến theo lịch thật trên điện thoại.'),feast.row,feast.go,
      title('Cổ Thần'),toggle('ancients','Cổ Thần tự thức giấc','Dãy núi sau thung lũng là một vị thần thời đồ đá. Khi phong ấn vỡ, mọi pet cùng nhau phong ấn lại.'),
      button('Đánh thức Cổ Thần',leave(world=>world.wakeAncient())),
      title('Thiên tai của các huyền thoại'),toggle('disasters','Tự xảy ra','Khoảng nửa giờ một lần, kéo dài chưa tới một phút.'),disaster.row,disaster.go,
      title('Tàn tích của thời đại đã mất'),toggle('ruins','Tự xuất hiện','Khoảng hai mươi phút một lần, mỗi lần một nơi.'),ruin.row,ruin.go,
      title('Điềm trời hiếm'),toggle('signs','Tự xuất hiện','Có thể nhiều ngày mới gặp một lần.'),sign.row,signNote,sign.go,
      title('Ý chí của các huyền thoại'),toggle('wills','Pet có ký ức và tự chọn','Chúng nhớ ai đã thắng mình, kề vai bạn bè và tránh kẻ mạnh hơn.'),
      title('Khám phá'),toggle('roam','Pet đi khắp bản đồ'),toggle('through','Nhìn xuyên cây và nhà che pet'),
    ],
    spirits:[title('Linh hồn trên đảo'),choice('style','Hình dáng',SOUL_STYLES,SOUL,'style').row,size('spirits','Số lượng'),size('spiritSize','Kích thước'),note('Đặt số lượng 0% để ẩn hết.')],
    audio:[
      title('Âm thanh của đảo'),toggle('sound','Bật âm thanh'),soundMode.row,mood,
      choice('bells','Chuông đền kêu',Object.keys(bells) as (keyof typeof bells)[],BELL,'bells').row,
      button('Nghe thử chuông',leave(()=>{if(!prefs.now.sound)prefs.set({sound:true});ring()})),
      title('Âm lượng'),...channelKeys.map(key=>slider('mix-'+key,CHANNEL[key],[0,100,1],()=>prefs.now.mix[key],value=>prefs.set({mix:{...prefs.now.mix,[key]:value}}))),
      toggle('petSound','Tiếng kêu và bước chân của pet'),
    ],
    activity:[
      title('Khi AI làm việc'),toggle('notices','Báo khi AI xong task','Hiện tên phiên vừa xong và rung chuông vàng trên đảo.'),
      toggle('asks','Báo khi AI chờ duyệt hoặc gặp lỗi'),toggle('vibrate','Rung điện thoại khi có báo'),calm,calmNote,thaw,
      toggle('reactions','Đảo phản ứng theo công việc','Ánh sáng tụ lại khi AI làm việc, mây kéo đến khi kiểm tra bị lỗi.'),
      title('Bảng dữ liệu từ Mac'),toggle('system','CPU và RAM'),toggle('codex','Codex'),toggle('claude','Claude'),toggle('gemini','Gemini'),
      el('div','row',button('Cỡ chữ và diện tích bảng',()=>{dialog.close();usage.open()}),button('Kết nối Mac',()=>{dialog.close();usage.pair()})),
    ],
    system:[title('Đồ họa 3D'),choice('graphics','Chất lượng',qualities,GRAPHICS,'graphics').row,screen,title('Ký ức'),memories,el('div','row',wipe,reset)],
  }
  function remember(){
    delete wipe.dataset.sure
    wipe.textContent='Xóa ký ức giữa các pet'
    delete reset.dataset.sure
    reset.textContent='Đưa cài đặt về mặc định'
    const day=(at:number)=>new Date(at).toLocaleDateString('vi-VN')
    const line=(list:HTMLElement,text:string,off=false)=>list.append(el('li',off?'off':'',text))
    const signs=el('ul'),relics=el('ul'),bonds=el('ul')
    for(const kind of SIGNS){
      const seen=book.signs[kind]
      line(signs,SIGN[kind].name+(seen?' · '+day(seen.first)+(seen.times>1?' · '+seen.times+' lần':''):' · chưa gặp'),!seen)
    }
    for(const memory of [...book.memories].reverse())line(relics,(names.get('relic:'+memory.relic)??memory.relic)+' · '+day(memory.at))
    if(!book.memories.length)line(relics,'Chưa đánh thức di vật nào. Hãy khám phá đảo hoặc chạm vào vật phát sáng.',true)
    const pairs=Object.entries(book.bonds.pairs).map(([key,bond])=>{
      const [a,b]=key.split('+')
      return {text:(names.get(a)??a)+' và '+(names.get(b)??b),heart:bond.heart,wins:bond.wins}
    }).filter(pair=>pair.heart>=FRIEND||pair.heart<=FOE||pair.wins[0]+pair.wins[1]).sort((x,y)=>Math.abs(y.heart)-Math.abs(x.heart))
    for(const {text,heart,wins} of pairs.slice(0,40))line(bonds,text+' · '+(heart>=FRIEND?'kề vai':heart<=FOE?'đối đầu':'dè chừng')+(wins[0]+wins[1]?' · '+wins[0]+'–'+wins[1]:''))
    if(!pairs.length)line(bonds,'Chưa có kỷ niệm nào. Các pet cần thời gian bên nhau.',true)
    memories.replaceChildren(...([['Nhật ký trời · '+Object.keys(book.signs).length+'/'+SIGNS.length,signs],['Di vật · '+book.relics.length,relics],['Quan hệ giữa các pet',bonds]] as const)
      .map(([name,list])=>el('details','',el('summary','',name),list)))
  }
  let last:Tab='pets'
  function open(tab:Tab){
    last=tab
    for(const [name,panel] of panels){
      panel.hidden=name!==tab
      tabs.get(name)!.setAttribute('aria-selected',String(name===tab))
      tabs.get(name)!.tabIndex=name===tab?0:-1
    }
    body.scrollTop=0
    if(tab==='pets')pets.refresh()
    if(tab==='system'){remember();screen.textContent=graphics()}
  }
  for(const [name,text] of TABS){
    const tab=button('',()=>open(name)),panel=el('section','',...contents[name])
    tab.append(icon(name as Icon),el('span','',text))
    tab.setAttribute('role','tab')
    tab.id='tab-'+name
    panel.id='panel-'+name
    panel.setAttribute('role','tabpanel')
    panel.setAttribute('aria-labelledby',tab.id)
    tab.setAttribute('aria-controls',panel.id)
    tabs.set(name,tab)
    panels.set(name,panel)
    nav.append(tab)
    body.append(panel)
  }
  nav.onkeydown=event=>{
    const list=[...tabs.keys()],at=list.findIndex(name=>tabs.get(name)===document.activeElement)
    const way=({ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1} as Record<string,number>)[event.key]
    if(at<0||!way)return
    event.preventDefault()
    const next=list[(at+way+list.length)%list.length]
    open(next)
    tabs.get(next)!.focus()
  }
  const close=button('',()=>dialog.close(),'icon')
  close.id='library-close'
  close.append(icon('close'))
  close.setAttribute('aria-label','Đóng')
  dialog.replaceChildren(el('header','',el('h2','','Spark'),close),nav,body)
  const sync=()=>syncs.forEach(run=>run())
  prefs.onChange(sync)
  sync()
  // The back gesture of Android closes a page of the book first.
  dialog.addEventListener('cancel',event=>{if(!panels.get('pets')!.hidden&&pets.back())event.preventDefault()})
  return {
    dialog,
    open(tab:Tab=last,pet?:string){
      if(!dialog.open)dialog.showModal()
      open(tab)
      if(pet)pets.show(pet)
    },
  }
}
