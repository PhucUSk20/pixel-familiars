type Pen=CanvasRenderingContext2D
// A shallow bend upstream, followed by a wider pool at the cliff.
function flow(u:number){
  return {x:-140+32*Math.sin(u*5.9-.8)-12*u,y:151+165*u,w:9+13*u+6*Math.sin(u*10)**2}
}
function dab(c:Pen,x:number,y:number,w:number,h:number,color:string){
  c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h)
}
export function banks(c:Pen){
  for(const margin of [9,6,3,0]){
    for(let i=0;i<=165;i++){
      const {x,y,w}=flow(i/165)
      const r=Math.round(w+margin+Math.sin(i*.49)*1.7)
      dab(c,x-r,y,r*2,2,margin===9?'#344d33':margin===6?'#172c24':margin===3?'#27514d':i<78?'#163944':'#245863')
    }
  }
  for(let i=0;i<116;i++){
    const {x,y,w}=flow(i/116)
    const u=x+(i%2?1:-1)*(w+6+4*Math.sin(i*41))
    dab(c,u-2,y-2,5,4,i%4?'#456140':'#59625a')
    dab(c,u-2,y-2,4,1,'#8b9b69')
    if(i%5===0)dab(c,u,y-4,2,2,'#efaeb4')
  }
}
export function water(c:Pen,t:number){
  for(let i=0;i<138;i++){
    const u=(i*.618+t*(.075+i%4*.013))%1
    const {x,y,w}=flow(u)
    const v=Math.sin(i*31.79)
    dab(c,x+v*(w-3),y,i%4+1,1,i%13===0?'#ffbec9':i%3?'#8ecac852':'#09283465')
  }
  const bridge=flow(.49)
  c.save();c.translate(bridge.x,bridge.y);c.rotate(-.18)
  dab(c,-38,-6,77,23,'#122422aa')
  for(let i=-9;i<=9;i++){
    const y=Math.round(i*i*.055)
    dab(c,i*4,y-9,4,19,'#402f28')
    dab(c,i*4,y-9,3,17,i%3?'#966545':'#ac8155')
  }
  for(const side of [-1,1]){
    dab(c,-37,side*9-6,77,3,'#632e23')
    dab(c,-37,side*9-7,77,1,'#d78855')
    for(let j=-2;j<=2;j++){
      dab(c,j*17,side*9-11,4,14,'#4d2b23')
      dab(c,j*17,side*9-12,4,2,'#d19e5d')
    }
  }
  c.restore()
  const lip=flow(1)
  for(let i=-21;i<=21;i++){
    const top=lip.y+Math.round(Math.sin(i*.23)*2)
    const x=lip.x+i
    dab(c,x,top,2,54,i%4?'#48929aba':'#a0d7cfba')
    dab(c,x,top,2,3,'#d7ffefbd')
    const u=(t*(1.13+.17*Math.cos(i))+i*.634+25)%1
    dab(c,x,top+u*u*45,1,3+Math.floor(u*11),'#ddfff7bc')
    const phase=(t*1.8+i*.37+12)%1
    dab(c,x+i*phase*.55,370-28*phase*(1-phase),2,2,'#dafffaac')
  }
  for(let i=0;i<5;i++){
    const f=(t*.54+i/5)%1
    c.strokeStyle='#bbebe4';c.globalAlpha=.58*(1-f)
    c.beginPath();c.ellipse(lip.x,370,18+f*33,2+f*8,0,0,Math.PI*2);c.stroke()
  }
  c.globalAlpha=1
}

// Rooted tufts share travelling gusts, with smaller motions at the base.
export function meadow(c:Pen,t:number){
  for(let i=0;i<435;i++){
    const u=(i*.61803)%1,side=i%2?1:-1
    let x:number,y:number
    if(i<150){
      const bank=flow(u)
      if(Math.abs(u-.49)<.085)continue
      x=bank.x+side*(bank.w+8+Math.sin(i*61)*5);y=bank.y
    }else{
      x=side*(40+224*u);y=207+Math.sqrt(1-(x/309)**2)*(100+Math.sin(i*47)*27)
      if((x<115&&x>28)||(x<-68&&x>-202))continue
    }
    const h=4+3*Math.cos(i*8)+3*u
    const sway=Math.sin(t*1.72+x*.031+y*.042)+.55*Math.sin(t*3.2+i*2)
    for(let j=-1;j<=1;j++){
      const tip=x+j*3+sway*h*.23,top=y-h+Math.abs(j)*2
      c.beginPath();c.moveTo(x+j-1,y);c.lineTo(x+j+1,y)
      c.quadraticCurveTo(x+j+1,y-h*.45,tip,top)
      c.fillStyle=j===0?'#8da545':j<0?'#396038':'#607f38';c.fill()
      if(j===0&&i%6===0){
        dab(c,tip-2,top,5,1,i%4?'#efadc2':'#ffefcf')
        dab(c,tip,top-1,1,3,'#ffde88')
      }
    }
  }
  for(let i=0;i<28;i++){
    const f=(t*.069+i*.618)%1
    const x=-141+Math.sin(32*i)*51+16*Math.sin(f*5+i)
    const y=95+f*192
    dab(c,x,y,Math.cos(t*3+i)>0?3:1,1,i%3?'#ffc7dd':'#fff4cb')
  }
}
