export function habitat(name:string){
  if(name.includes('kyogre'))return 'water'
  return /regigigas|groudon|heatran|calyrex|zacian|zamazenta|zygarde|terapagos|koraidon|dialga|palkia|xerneas|solgaleo|necrozma-dusk|mewtwo-x|^kyurem$/.test(name)?'land':'sky'
}

type Point={x:number;y:number;z:number}
export function destination(name:string,random:()=>number,others:Point[]){
  const kind=habitat(name)
  let best={x:160,y:160,z:0},score=-1
  for(let i=0;i<14;i++){
    const u=(random()-.5)*(kind==='land'?448:540)
    const z=kind==='sky'?36+random()*95:0
    const v=kind==='water'?356+random()*18:
      kind==='sky'?92+random()*243+z:
      205+random()*(102-65*(u/224)**2)
    const sum=(v-100)/.38
    const point={x:(sum+u)/2,y:(sum-u)/2,z}
    let gap=140
    for(const other of others){
      gap=Math.min(gap,Math.hypot((u-other.x+other.y)*.78,v-z-100-(other.x+other.y)*.38+other.z))
    }
    if(gap>score){score=gap;best=point}
  }
  return best
}

// Shoulder pivots and wing silhouettes in the supplied 128px frames.
type Cut=[number,number,number[],number,number]
const cuts:Record<string,Cut>={
  lugia:[45,76,[0,0,57,0,49,61,48,77,24,79,0,64],.71,4.1],
  'ho-oh':[46,65,[0,0,56,0,56,55,45,67,15,65],.67,4.7],
  yveltal:[52,57,[0,0,56,0,47,42,51,56,25,50,0,46],.51,3.5],
  lunala:[49,62,[0,0,51,0,46,49,52,66,41,92,0,99],.31,3.8],
  'necrozma-dawn':[49,60,[0,0,44,0,41,46,48,64,37,80,0,75],.3,3.4],
  giratina:[48,53,[0,0,44,0,43,44,50,57,18,67,0,56],.28,4],
}
const cache=new WeakMap<HTMLImageElement,HTMLCanvasElement[]>()
export function beatWings(c:CanvasRenderingContext2D,image:HTMLImageElement,name:string,time:number){
  const cut=cuts[name]
  if(!cut)return false
  const [x,y,outline,angle,rate]=cut
  let layers=cache.get(image)
  if(!layers){
    layers=[0,1,2].map(i=>{
      const layer=document.createElement('canvas')
      layer.width=layer.height=128
      const pen=layer.getContext('2d')!
      pen.drawImage(image,0,0,128,128,0,0,128,128)
      pen.globalCompositeOperation=i?'destination-in':'destination-out'
      pen.beginPath()
      for(const side of i?[i]:[1,2]){
        for(let j=0;j<outline.length;j+=2){
          const u=side===1?outline[j]:128-outline[j]
          if(j)pen.lineTo(u,outline[j+1]);else pen.moveTo(u,outline[j+1])
        }
        pen.closePath()
      }
      pen.fill()
      return layer
    })
    cache.set(image,layers)
  }
  const phase=time*rate
  const sweep=angle*(.48+.55*Math.sin(phase)+.09*Math.sin(phase*2))
  for(const side of [-1,1]){
    const pivot=side<0?x:128-x
    c.save();c.translate(pivot,y);c.rotate(side*sweep)
    c.drawImage(layers[side<0?1:2],-pivot,-y);c.restore()
  }
  c.drawImage(layers[0],0,0)
  return true
}
