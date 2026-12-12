type Pen=CanvasRenderingContext2D
const greens=[
  ['#132825','#1a352c','#254633','#355a3c','#587744','#86a05c'],
  ['#172a2c','#203b32','#36543a','#527039','#799346','#aac664'],
  ['#13252a','#193335','#254636','#335940','#4a7551','#769757'],
  ['#292732','#453e47','#6e5960','#a48079','#d3b6a0','#f6debc']
]
function random(seed:number){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
// Small leaf clusters sit on a larger shaded envelope. Tops facing the clearing catch light.
function pad(c:Pen,x:number,y:number,w:number,h:number,palette:string[],rand:()=>number){
  for(let j=0;j<33;j++){
    const a=j*2.4,r=Math.sqrt(rand()),u=Math.cos(a)*w*r,v=Math.sin(a)*h*r
    const size=.22+rand()*.28
    const value=1.9-1.9*v/h+.55*u/w
    for(let i=0;i<58;i++){
      const t=rand()*6.28,q=Math.sqrt(rand()),dx=Math.cos(t)*q,dy=Math.sin(t)*q
      const k=Math.min(5,Math.max(0,Math.floor(value-dy*1.3+rand()*1.5)))
      c.fillStyle=palette[k]
      c.fillRect(Math.round(x+u+dx*w*size),Math.round(y+v+dy*h*size),i%4?2:3,i%3?2:1)
    }
  }
}
function branch(c:Pen,points:number[][],width:number){
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],[u,v]=points[i],w=width*(1-i/(points.length+1))
    for(const [d,k,tint] of [[0,1,'#211f20'],[.1,.65,'#48332b'],[.29,.18,'#835c3f']] as const){
      c.strokeStyle=tint;c.lineCap='round';c.lineWidth=Math.max(1,w*k)
      c.beginPath();c.moveTo(x+w*d,y);c.lineTo(u+w*d,v);c.stroke()
    }
  }
}
export function forest(c:Pen){
  const rand=random(793)
  // Distant trees are shorter, cooler and partly veiled in mist.
  const trees=[
    [-208,105,83,2],[-135,91,67,0],[-82,66,51,3],[-24,61,44,3],[51,68,52,2],[104,78,70,0],
    [206,109,92,2],[261,133,73,3],[-275,151,85,0],[-237,128,51,1],[-170,114,80,0],
    [165,134,92,2],[243,161,65,1],[281,189,58,2],[-289,204,64,2]
  ]
  for(const [x,y,h,tint] of trees){
    const shadow=c.createRadialGradient(x-12,y,2,x-12,y,58)
    shadow.addColorStop(0,'#0c2121ac');shadow.addColorStop(1,'#0a222300')
    c.fillStyle=shadow;c.fillRect(x-71,y-58,118,116)
    const bend=(rand()-.5)*33
    branch(c,[[x,y],[x+bend,y-h*.38],[x-bend*.3,y-h*.74],[x+bend*.4,y-h]],10+rand()*6)
    for(let i=0;i<6;i++){
      const dx=(i%2?1:-1)*(12+rand()*23)*(1-i*.11),dy=h*(.52+i*.103)
      branch(c,[[x+bend*(1-i*.26),y-dy+17],[x+dx*.68,y-dy+9],[x+dx,y-dy]],5)
      pad(c,x+dx,y-dy,17+rand()*16,10+rand()*9,greens[tint],rand)
    }
    if(y<105){
      const veil=c.createRadialGradient(x,y-h,0,x,y-h,64)
      veil.addColorStop(0,'#17253060');veil.addColorStop(1,'#17253000')
      c.fillStyle=veil;c.fillRect(x-64,y-h-64,128,128)
    }
  }
  for(let i=0;i<34;i++){
    const x=(i%2?1:-1)*(90+rand()*201)
    const y=58+Math.abs(x)*.39+rand()*22
    pad(c,x,y,7+rand()*12,5+rand()*4,greens[i%3],rand)
  }
}

function cluster(index:number){
  const tile=document.createElement('canvas')
  tile.width=96;tile.height=58
  const c=tile.getContext('2d')!,rand=random(741+index*43)
  pad(c,45,32,29,12,greens[index%3],rand)
  pad(c,51,23,21,9,greens[index%3],rand)
  return tile
}
export class Pines{
  private pads?:HTMLCanvasElement[]
  draw(c:Pen,t:number){
    this.pads??=Array.from({length:9},(_,i)=>cluster(i))
    for(const [x,y,s,dir,seed] of [[-237,166,1.28,1,1],[233,188,.98,-1,4],[-147,167,.82,1,2],[136,154,1.08,-1,6]]){
      c.save();c.translate(x,y);c.scale(s*dir,s)
      const gust=Math.sin(t*1.21+x*.03)+.45*Math.sin(t*2.4+seed)
      const a=gust*.8
      c.fillStyle='#101e1a72';c.beginPath();c.ellipse(-12,0,27,6,-.09,0,Math.PI*2);c.fill()
      const trunk=seed===2?[[-8,0],[0,-5],[9,-20],[-10,-38],[-6,-51],[4+a,-71],[a,-83]]:
        seed===1?[[0,0],[-3,-13],[-2,-31],[4,-43],[7,-65],[6+a,-85]]:
        seed===4?[[0,0],[3,-13],[0,-28],[-9,-46],[-7,-63],[-18+a,-80]]:
        [[0,0],[0,-18],[5,-34],[3,-53],[-5,-61],[-11+a,-87]]
      branch(c,trunk,seed===2?14:10)
      for(const sign of [-1,1])branch(c,[[sign*11,2],[sign*4,-3],[0,-11]],6)
      const limbs=seed===1?[[-29,-43,-2,-31],[24,-56,4,-43],[-15,-67,4,-43],[40,-78,7,-65],[6,-91,6,-74]]:
        seed===4?[[26,-38,0,-28],[-24,-45,0,-28],[12,-59,-9,-46],[-39,-63,-9,-46],[-18,-80,-7,-63]]:
        seed===6?[[31,-54,3,-53],[-22,-45,5,-34],[-42,-64,3,-53],[19,-74,-5,-61],[-10,-92,-11,-75]]:
        [[-33,-45,-10,-36],[31,-46,-7,-39],[-24,-65,-5,-49],[22,-67,1,-60],[2,-86,5,-70]]
      for(const [i,[u,v,bx,by]] of limbs.entries()){
        const sway=gust*(.8+i*.19)+.65*Math.sin(t*1.7+seed+i)
        const tip=u+sway
        branch(c,[[bx,by],[u*.65,v+8],[tip,v]],6)
        c.save();c.translate(tip,v-2+Math.sin(t+i)*.6);c.rotate(sway*.013)
        c.scale((i===4?.91:.72)+Math.sin(seed+i)*.12,seed===1?.98:seed===4?.88:.62)
        c.drawImage(this.pads[(seed+i)%9],-48,-29);c.restore()
      }
      if(x===-137){
        branch(c,[[2,-17],[12,-21]],5)
        c.strokeStyle='#d7b463';c.lineWidth=3;c.beginPath();c.moveTo(1,-18);c.lineTo(14,-22);c.stroke()
      }
      c.restore()
    }
  }
}
