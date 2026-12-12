type Pen=CanvasRenderingContext2D
type Vertex=[number,number,number]

// Local axes run along the facade, towards the gate, and vertically upwards.
export function timberHall(c:Pen){
  const project=([u,v,h]:Vertex)=>[u+v-13,171+(v-u)*.44-h] as const
  const face=(paint:string,...points:Vertex[])=>{
    c.fillStyle=paint;c.beginPath()
    for(const p of points)c.lineTo(...project(p))
    c.closePath();c.fill()
  }
  const line=(paint:string,w:number,a:Vertex,b:Vertex)=>{
    c.strokeStyle=paint;c.lineWidth=w;c.beginPath();c.moveTo(...project(a));c.lineTo(...project(b));c.stroke()
  }
  const block=(u:number,v:number,z:number,w:number,d:number,h:number,side:string,front:string,top:string)=>{
    const x=u+w,y=v+d,k=z+h
    face(side,[u,v,z],[u,y,z],[u,y,k],[u,v,k])
    face(front,[u,y,z],[x,y,z],[x,y,k],[u,y,k])
    face(top,[u,v,k],[x,v,k],[x,y,k],[u,y,k])
  }
  const wood=(u:number,v:number,z:number,w:number,d:number,h:number)=>block(u,v,z,w,d,h,'#21191a','#503127','#946345')
  const shadow=(u:number,v:number,w:number,d:number,height:number)=>{
    for(const margin of [6,3,0]){
      const a=u-margin,b=v-margin,x=u+w+margin,y=v+d+margin
      face('#0d191e37',[a,b,0],[x,b,0],[x,y,0],[a,y,0],[a-height*.63,y-height*.12,0],[a-height*.63,b-height*.12,0])
    }
  }
  function roof(u:number,v:number,z:number,w:number,d:number,h:number){
    const x0=u-w,x1=u+w
    const eave=(x:number,k:number):Vertex=>[x,v+d*k,z+h*(1-k)**1.35+2.3*((x-u)/w)**6]
    face('#15161a',[x0,v-d,z],[x0,v,z+h],[x0,v+d,z])
    face('#ad9876',[x0,v-d+5,z],[x0,v,z+h-4],[x0,v+d-5,z])
    line('#342122',2,[x0,v,z],[x0,v,z+h])
    for(const s of [-1,1]){
      line('#15151a',4,[x0,v,z+h+2],[x0,v+s*d,z+1])
      line('#9a8b72',1,[x0,v,z+h+4],[x0,v+s*d,z+3])
    }
    line('#1c191a',6,[x0,v+d,z-1],[x1,v+d,z-1])
    for(let i=0;i<8;i++){
      const a=i/8,b=(i+1)/8
      face(['#34323a','#453f40','#554b46','#605449','#65584c','#6b5b4e','#68574a','#56483e'][i],
        eave(x0,a),eave(x1,a),eave(x1,b),eave(x0,b))
      line('#251f2180',.85,eave(x0,b),eave(x1,b))
      for(let x=x0;x<x1;x+=4){
        line('#302c2c',1.6,eave(x,a),eave(x,b))
        line(i%2?'#9b8870':'#827566',.92,eave(x+1,a),eave(x+1,b))
      }
    }
    for(let x=x0;x<x1;x+=4){
      const [a,b]=project(eave(x,1))
      c.fillStyle='#b5a283';c.fillRect(a,b,1.6,1.6)
    }
    line('#242225',4,[x0-2,v,z+h+2],[x1+2,v,z+h+2])
    line('#c3b496',1.2,[x0-2,v,z+h+4],[x1+2,v,z+h+4])
  }
  function hall(v:number,w:number,d:number,height:number){
    const base=24,top=base+height
    wood(-w,v-d,base,w*2,d,height)
    for(let i=-w+3;i<w-4;i+=10){
      const tint=i>0&&i<12?'#ffe1a1':'#e2bc82'
      face(tint,[i,v,base+6],[i+8,v,base+6],[i+8,v,top-5],[i,v,top-5])
      for(let k=2;k<8;k+=3)line('#58362a',.85,[i+k,v,base+6],[i+k,v,top-5])
    }
    for(let j=3;j<d-7;j+=9){
      const a=v-j
      face('#ac906d',[-w,a,base+9],[-w,a-7,base+9],[-w,a-7,top-5],[-w,a,top-5])
      for(let k=1;k<7;k+=2)line('#3d2925',.85,[-w,a-k,base+9],[-w,a-k,top-5])
    }
    for(const h of [base+4,base+12,top-5,top]){
      line('#2a1b1b',2,[-w,v-d,h],[-w,v,h])
      line('#43261f',2,[-w,v,h],[w,v,h])
    }
    for(const x of [-w,-10,9,w-3])wood(x,v,base,3,3,height)
    for(const x of [-w+6,w-8]){
      block(x,v+3,top-17,4,3,9,'#ba6932','#ffda85','#332323')
      wood(x-1,v+3,top-8,6,3,1)
    }
    face('#17141870',[-w,v,top],[w,v,top],[w,v,top-9],[-w,v,top-6])
    roof(0,v-d/2,top+2,w+8,d/2+8,height*.68)
  }
  c.save()
  shadow(-44,-81,88,105,72)
  block(-43,-78,0,86,101,20,'#343231','#514b3d','#988974')
  for(let i=-43;i<43;i+=8){
    block(i,21,1,7.7,2,17,'#443e36','#766852','#908570')
    line('#40382f',1,[i,23,8],[i+8,23,8])
  }
  block(-45,-78,20,90,103,4,'#594d40','#87745d','#c3aa80')
  for(let j=2;j<25;j+=3)line('#726044',.7,[-44,j,24],[44,j,24])
  for(let row=0;row<3;row++){
    for(let j=0;j<10;j++){
      const a=-78+j*10+(row%2)*4,b=Math.min(23,a+9.6)
      const z=1+row*6
      face(['#42423a','#555343','#373d38','#494740'][(j+row*3)%4],
        [-43,a,z],[-43,b,z],[-43,b,z+5.6],[-43,a,z+5.6])
      line('#6c6853',.6,[-43,a,z+5.6],[-43,b,z+5.6])
    }
  }
  for(let j=0;j<68;j++){
    const v=-78+j*1.48,h=1+4*(1+Math.sin(j*3.24))
    line(j%3?'#455432':'#728449',1.7,[-44,v,0],[-44,v,h])
  }
  for(const v of [-70,-53,-36,-19,-2,15])wood(-44,v,24,2,2,9)
  wood(-44,-70,31,2,87,2)
  hall(-45,25,30,31)
  hall(0,35,38,30)
  for(const s of [-1,1]){
    const x=s<0?-44:18
    for(const h of [29,35])wood(x,21,h,26,2,2)
    for(let k=0;k<=24;k+=8)wood(x+k,20,24,2,3,13)
    wood(s*31,10,24,3,3,28)
    const [x0,y0]=project([s*27,13,42])
    const g=c.createRadialGradient(x0,y0,0,x0,y0,20)
    g.addColorStop(0,'#ffbd507d');g.addColorStop(1,'#ff9d3300')
    c.fillStyle=g;c.fillRect(x0-20,y0-20,40,40)
  }
  for(const x of [-21,18])wood(x,5,24,2,17,2)
  for(let j=0;j<8;j++){
    const h=24-j*3,v=25+j*4
    block(-16,v,0,32,4,h,'#5b5146','#82725c','#ddc093')
    for(const u of [-20,16])block(u,v,0,4,4,h+3,'#4d473f','#746956','#b6a489')
  }
  block(-24,57,0,48,21,1,'#604f41','#7b6956','#bea275')
  for(const x of [-22,19]){
    block(x-2,67,1,7,7,4,'#3e3b36','#665b4c','#aa9c83')
    block(x,69,5,4,4,33,'#682a20','#b04a29','#ec8b47')
  }
  block(-27,69,31,54,3,3,'#572222','#b14f29','#d88048')
  block(-30,68,38,60,5,4,'#492221','#a44022','#dc7041')
  for(const s of [-1,1]){
    line('#241e20',4,[0,70,44],[s*26,70,44])
    line('#241e20',4,[s*26,70,44],[s*35,70,47])
  }
  block(-3,72,32,6,2,9,'#57371f','#e7b66a','#ffdc91')
  c.restore()
}
