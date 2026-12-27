export function setupSettings(){
  const tabs=Array.from(document.querySelectorAll<HTMLButtonElement>('#arena-controls [role=tab]'))
  function activate(next:HTMLButtonElement){
    for(const tab of tabs){
      const active=tab===next
      tab.setAttribute('aria-selected',String(active))
      tab.tabIndex=active?0:-1
      document.getElementById(tab.getAttribute('aria-controls')!)!.hidden=!active
    }
    next.focus()
  }
  tabs.forEach((tab,i)=>{
    tab.onclick=()=>activate(tab)
    tab.onkeydown=e=>{
      const columns=tabs.filter(t=>t.offsetTop===tabs[0].offsetTop).length
      const keys:Record<string,number>={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:tabs.length-1}
      if(columns<tabs.length){keys.ArrowDown=i+columns;keys.ArrowUp=i-columns}
      if(Object.prototype.hasOwnProperty.call(keys,e.key)){
        e.preventDefault()
        activate(tabs[(keys[e.key]+tabs.length)%tabs.length])
      }
    }
  })
}
