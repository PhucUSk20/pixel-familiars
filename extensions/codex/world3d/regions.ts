import {raise} from './bell'
import {enshrine} from './relics'
import type {Vec3} from './gl'
import {hex,type Color} from './geometry'
import {LEVEL,Place,mix,smooth,type Region} from './place'
import * as prop from './scenery'
import {grand} from './grand'
import {lantern} from './lantern'

const {sin,cos,hypot,abs,min,max,atan2,PI}=Math
/** Distance towards the far side, seen from the opening camera angle. */
const far=(x:number,z:number)=>-(x+z)*.7071
const roll=(x:number,z:number,a=.24)=>a*(sin(x*.31+1)*cos(z*.27)+.5*sin(x*.63-z*.4))
const speck=(x:number,z:number)=>.5+.5*sin(x*.7+1)*cos(z*.6)
const rgb=(...c:string[])=>c.map(hex)
const FACING=.76

type Paint={a:string;b:string;cliff:string;shore:string;patch?:(x:number,z:number,y:number)=>[string,number]|undefined}
const painter=({a,b,cliff,shore,patch}:Paint):Region['paint']=>{
  const [low,high,rock,sand]=rgb(a,b,cliff,shore),cache=new Map<string,Color>()
  return (x,z,y,slope,d)=>{
    let color=mix(low,high,speck(x,z))
    const p=patch?.(x,z,y)
    if(p){
      if(!cache.has(p[0]))cache.set(p[0],hex(p[0]))
      color=mix(color,cache.get(p[0])!,p[1])
    }
    if(d<.9)color=mix(sand,color,smooth(.35,.9,d))
    return mix(color,rock,smooth(.75,1.25,slope))
  }
}

/** Mewtwo hid in the depths of Cerulean Cave after escaping the laboratory that made it. */
const kanto:Region={
  id:'kanto',name:'Cerulean Cave',gen:1,radius:22,seed:31,home:[0,2],
  base:(x,z)=>.55+roll(x,z)+6*smooth(9.6,11.6,far(x,z)+.9*sin(x*.6-z*.5))+3.4*smooth(14,16,far(x,z)+.8*sin(x*.4)),
  water:(x,z)=>min(hypot((x-10)/1.3,z+1)-4.4,hypot(x+7,(z-12)/.8)-3.4),
  paint:painter({a:'#4a566f',b:'#66738d',cliff:'#39425c',shore:'#8793a6',patch:(x,z)=>['#3f7c78',.6*smooth(.45,.8,sin(x*.33+2)*cos(z*.29+1))]}),
  rock:rgb('#4d5a72','#3f4a63','#353e57','#2c344b','#232a3e'),
  sea:{deep:hex('#0d4b78'),shallow:hex('#2f9ec6'),foam:hex('#9fe3f2')},
  sky:{low:hex('#1c2c47'),high:hex('#0c1424'),cloud:hex('#24405e'),stars:0,shade:[.27,.31,.46],air:[.47,.6,.82],sun:[.44,.46,.52]},
  weather:'spark',
  decorate(s){
    s.lawn(0,2,6.5)
    // The cave mouth in the cliff.
    s.put(-6.6,-6.6,3,7.4,(b,x,y,z,random)=>{
      b.ellipsoid([x-.5,y+1.7,z-.5],[1.75,2.1,1.75],hex('#0b1020'),2)
      for(let i=0;i<13;i++){
        const a=i/12*PI,u=cos(a)*2.35,h=sin(a)*3.5
        prop.rock(b,x+u*.71+.35,y+h-.1,z-u*.71+.35,.72+random()*.3,mix(hex('#5b6884'),hex('#3c4662'),random()),random)
      }
    })
    // What is left of the laboratory: a tiled floor, consoles and the broken tank.
    s.put(-12.5,4.5,2.3,4,(b,x,y,z)=>{
      const steel=hex('#8b95a8'),dark=hex('#474f63'),glass=hex('#8ff0d2')
      b.box([x,y+.05,z],[5.4,.3,4.6],hex('#79839a'),.3)
      b.tube([x,y+.1,z],[x,y+.75,z],1.15,1.05,dark,14)
      b.tube([x,y+.75,z],[x,y+.95,z],1.12,1.12,steel,14)
      for(let i=0;i<11;i++){
        const a=i/14*PI*2,h=.5+abs(sin(i*2.3))*1.7
        b.quad([x+cos(a)*.98,y+.95,z+sin(a)*.98],[x+cos(a+.4)*.98,y+.95,z+sin(a+.4)*.98],[x+cos(a+.4)*.98,y+.95+h*.7,z+sin(a+.4)*.98],[x+cos(a)*.98,y+.95+h,z+sin(a)*.98],glass,[x,y+1,z],.55)
      }
      b.tube([x,y+.96,z],[x,y+1.02,z],.95,.95,hex('#5fe0b4'),14,.8)
      for(const [u,v,w] of [[-2,.9,.6],[2,1.2,-.5],[1.9,-1.4,.3]]){
        b.box([x+u,y+.6,z+v],[1,1,.6],steel,w)
        b.box([x+u,y+.85,z+v],[.78,.3,.64],hex('#58d7ff'),w,.8)
      }
    })
    s.lamp(-12.5,4.5,1.6,[.3,1,.75],5)
    for(const [x,z,size] of [[6.5,-8,1.7],[-13.5,-2.2,1.5],[3.8,11.5,1.1],[15,7.5,1.1]] as const){
      s.put(x,z,size*.7,size*2,(b,px,y,pz,random)=>prop.cluster(b,px,y,pz,size,['#58c8f0','#7fe1ff','#3b9fdc'],random,.5))
      s.lamp(x,z,size,[.28,.75,1.1],4.6)
    }
    s.lamps.splice(4)
    s.scatter(20,8.5,20,1.6,.6,2.4,size=>(b,x,y,z,random)=>{
      const c=mix(hex('#5c6985'),hex('#434e69'),random())
      b.tube([x,y-.3,z],[x+(random()-.5)*.4,y+2.3*size,z],.62*size,0,c,7)
      b.tube([x+.6*size,y-.3,z+.2],[x+.6*size,y+1.1*size,z+.2],.35*size,0,c,6)
    })
    s.scatter(26,7,20,1.7,.75,1.2,size=>(b,x,y,z,random)=>prop.rock(b,x,y,z,.85*size,mix(hex('#6b7791'),hex('#4b566f'),random()),random))
    s.scatter(64,2,20,.8,0,.5,size=>(b,x,y,z)=>{ // glowing cave mushrooms
      b.tube([x,y-.05,z],[x,y+.3*size,z],.05,.04,hex('#c9d8dc'),4)
      b.ellipsoid([x,y+.33*size,z],[.17*size,.09*size,.17*size],hex('#6fe3d6'),0,.6)
    })
  }
}

/** Two towers in Ecruteak: Ho-Oh above the maples, Lugia from the burned one to the Whirl Islands. */
const johto:Region={
  id:'johto',name:'Ecruteak & Whirl Islands',gen:2,radius:28,seed:47,home:[-3,2],
  base:(x,z)=>.6+roll(x,z)+1.5*smooth(8.5,11,far(x,z))+1.2*smooth(19,21,far(x,z)),
  water:(x,z)=>max(8.2+1.7*sin(z*.24)+.7*sin(z*.62)-x-.1*z,3-hypot(x-18,z+10),2.4-hypot(x-14,z-15),2-hypot(x-24,z-1)),
  paint:painter({a:'#7f8f4c',b:'#a9a257',cliff:'#8a7463',shore:'#dccb9c',patch:(x,z)=>{
    // The path to the tower, and fallen maple leaves.
    const t=max(0,min(1,(far(x,z)+4)/20)),across=abs((x-z)*.7071+(1-t)*2.6)
    return across<.95&&far(x,z)>-4&&far(x,z)<13?['#cdbd97',1]:['#c96b3a',.5*smooth(.3,.8,sin(x*.45)*cos(z*.38+2))]
  }}),
  rock:rgb('#8a8a4c','#8d6b52','#76594c','#5d4a4a','#463c45'),
  sea:{deep:hex('#17618f'),shallow:hex('#43aac4'),foam:hex('#e9fbff')},whirl:[16.5,4,4.4],
  sky:{low:hex('#e7a06f'),high:hex('#5b6ca6'),cloud:hex('#f3c79c'),stars:.15,shade:[.36,.3,.38],air:[.6,.55,.66],sun:[.72,.5,.3]},
  weather:'leaf',
  decorate(s){
    s.lawn(-3,2,7.5)
    s.put(-12.6,-12.6,3.4,22,(b,x,y,z)=>{prop.pagoda(b,x,y,z,9,5.2,1.75,hex('#e6d6b4'),hex('#4b6178'),hex('#b8442f'))})
    s.put(-17,5,2.7,6,(b,x,y,z,random)=>{
      prop.pagoda(b,x,y,z,2,4.4,1.7,hex('#4a4040'),hex('#38333a'),hex('#2c282c'),true)
      for(let i=0;i<7;i++){const a=i*1.1;b.tube([x+cos(a)*2.6,y,z+sin(a)*2.6],[x+cos(a)*3.1,y+.35+random()*.8,z+sin(a)*2.9],.13,.09,hex('#2f2a2c'),5)}
    })
    s.put(-6.6,-7.4,0,0,(b,x,y,z)=>prop.gate(b,x,y,z,1.55,FACING))
    for(const [x,z] of [[-7.6,-3.4],[-3.1,-7.8]]){
      s.put(x,z,.4,2,(b,px,y,pz)=>prop.lantern(b,px,y,pz,1.25))
      s.lamp(x,z,1.2,[1,.62,.26],5)
    }
    s.lamp(-10.4,-10.4,2.2,[1,.7,.32],6)
    // The Whirl Islands keep Lugia's cave.
    for(const [x,z,size] of [[18,-10,2.1],[14,15,1.5],[24,1,1.3]] as const)s.put(x,z,size*1.05,size*2.2,(b,px,y,pz,random)=>{
      for(let i=0;i<5;i++)prop.rock(b,px+cos(i*2.4)*size*.45,y+i*.12,pz+sin(i*2.4)*size*.45,size*(.7-i*.05),mix(hex('#7f8791'),hex('#5e6672'),random()),random,1.5)
      b.ellipsoid([px+size*.55,y+size*.35,pz+size*.55],[size*.42,size*.5,size*.42],hex('#121a2a'),1)
      prop.tree(b,px-size*.2,y+size*1.25,pz-size*.2,size*.6,['#4e8a51','#6ea65c'],random)
    })
    const maples:[string,string][]=[['#b8432f','#d8693a'],['#cf6a2f','#e59a43'],['#d99a38','#ecc05a'],['#a83a36','#c9573f']]
    s.scatter(96,9.5,27,1.75,.7,5,size=>(b,x,y,z,random)=>prop.tree(b,x,y,z,2.1*size,maples[Math.floor(random()*4)],random),
      (x,z)=>hypot(x+3,z-2)>9.5&&!(abs((x-z)*.7071)<2.4&&far(x,z)>0&&far(x,z)<15))
    s.scatter(170,2,27,.6,0,.3,()=>(b,x,y,z,random)=>prop.tuft(b,x,y,z,'#a8a04e',random,random()<.35?'#f2d2a0':undefined))
    s.scatter(16,6,26,1.6,.5,.6,size=>(b,x,y,z,random)=>prop.rock(b,x,y,z,.55*size,hex('#8b8782'),random))
  }
}

/** Groudon holds the land, Kyogre the sea, and Rayquaza is worshipped at the Sky Pillar. */
const hoenn:Region={
  id:'hoenn',name:'Sky Pillar, Land & Sea',gen:3,radius:32,seed:59,home:[-7,3],
  base:(x,z)=>{
    const cone=hypot(x+18,z+13)
    return .7+roll(x,z,.3)+10*max(0,1-cone/9.5)**1.25*smooth(0,1.6,cone)+1.6*smooth(6,1,cone)+1.5*smooth(17,20,far(x,z))*smooth(4,8,cone-6)
  },
  water:(x,z)=>max(2.2+2*sin(z*.2)+.9*sin(z*.5)-x+.06*z,4.6-hypot(x-14,z+20),3-hypot(x-23,z-13),3.6-hypot(x-9,z-23)),
  lava:(x,z)=>min(hypot((x+20)/1.1,z-9)-3.6,max(abs(x+19.5+sin(z*.6))-.85,abs(z-1)-6)),
  paint:painter({a:'#8c6b4d',b:'#a98458',cliff:'#6b4a40',shore:'#e0cc9b',patch:(x,z)=>{
    const red=smooth(-9,-17,x)
    return red>.02?['#6a4038',red*.85]:hypot(x-9,z-23)<4?['#5f9a55',.9]:x>-6?['#8a9a58',.65*smooth(-6,0,x)]:undefined
  }}),
  rock:rgb('#8a6a4c','#7d5644','#66463f','#50393b','#3b2e36'),
  sea:{deep:hex('#0d4a86'),shallow:hex('#2b93c6'),foam:hex('#e4f8ff')},
  sky:{low:hex('#e08b5a'),high:hex('#28427c'),cloud:hex('#f0b083'),stars:.3,shade:[.36,.29,.36],air:[.54,.56,.7],sun:[.7,.5,.34]},
  weather:'ember',shoreWidth:3,
  decorate(s){
    s.lawn(-7,3,9)
    // Mount Chimney's glowing crater.
    s.put(-18,-13,7,7,(b,x,y,z)=>{
      const top=s.height(-18+1.8,-13)-.4
      b.tube([x,top-.6,z],[x,top,z],1.7,1.7,hex('#ff7a2c'),14,.95)
      for(let i=0;i<4;i++){
        const a=.2+i*.55
        for(let k=0;k<5;k++){
          const p=(t:number):Vec3=>{const r=1.6+t*1.25,u=a+sin(t*1.7+i)*.09,px=x+cos(u)*r,pz=z+sin(u)*r;return [px,s.height(px,pz)+.05,pz]}
          if(k<3+i%3)b.tube(p(k),p(k+1),.24-k*.03,.2-k*.03,hex('#ff8a35'),5,.9)
        }
      }
    })
    s.lamp(-18,-13,9,[1.2,.45,.16],8)
    s.lamp(-19,9,1.2,[1.1,.42,.14],8)
    // The Sky Pillar rises from the open sea.
    s.put(14,-20,3.6,30,(b,x,y,z,random)=>{
      for(let i=0;i<9;i++)prop.rock(b,x+cos(i*.7)*3.4,y-.2,z+sin(i*.7)*3.4,1+random()*.5,mix(hex('#8b8074'),hex('#66605e'),random()),random)
      const stone=hex('#c9b48c'),dark=hex('#8d7a5f'),green=hex('#4f9d73')
      for(let i=0;i<9;i++){
        const w=2.5-i*.17,h=2.35
        b.tube([x,y+i*h,z],[x,y+(i+1)*h,z],w,w*.96,i%3===2?mix(stone,green,.35):stone,8)
        b.tube([x,y+(i+1)*h-.24,z],[x,y+(i+1)*h+.05,z],w*1.13,w*1.13,dark,8)
        for(let k=0;k<4;k++){const a=k/4*PI*2+PI/4;b.box([x+cos(a)*w*.95,y+(i+.45)*h,z+sin(a)*w*.95],[.55,1,.55],hex('#3a3230'),-a)}
      }
      for(let i=0;i<5;i++){const a=i/5*PI*2;b.tube([x+cos(a)*1.05,y+21,z+sin(a)*1.05],[x+cos(a)*1.35,y+22.7+i%2*.6,z+sin(a)*1.35],.24,.1,green,5)}
    })
    // The Cave of Origin below Sootopolis' white crater wall.
    s.put(-5,-21,4.2,8,(b,x,y,z,random)=>{
      for(let i=0;i<9;i++){
        const a=PI*.95+i/8*PI*1.1
        prop.rock(b,x+cos(a)*4.4,y+.6,z+sin(a)*3.4,1.9+random()*.8,mix(hex('#e8e2d4'),hex('#c4bdb2'),random()),random,1.7)
      }
      b.ellipsoid([x+.5,y+1.3,z+.6],[1.6,1.9,1.4],hex('#141726'),1)
      for(const k of [-1,1])prop.column(b,x+.9+k*1.8,y,z+1.6-k*.9,2.6,.3,hex('#d8d0c0'))
    })
    // Birth Island's red triangle.
    s.put(23,13,1.3,2.6,(b,x,y,z)=>{
      const p:Vec3[]=[[x-1.1,y+.1,z+.6],[x+1.1,y+.1,z+.6],[x,y+.1,z-1.2]],top:Vec3=[x,y+2.5,z]
      for(let i=0;i<3;i++)b.triangle(p[i],p[(i+1)%3],top,hex(['#d1453f','#a72f3c','#e8685a'][i]),[x,y+.5,z],.25)
    })
    // Southern Island, where Latias and Latios rest.
    s.put(9,23,.7,1.4,(b,x,y,z)=>{b.ellipsoid([x,y+.5,z],[.75,.62,.6],hex('#8d99a8'),1);b.ellipsoid([x+.2,y+.95,z+.2],[.2,.2,.2],hex('#a9d8ff'),1,.8)})
    for(const [x,z] of [[7,24.6],[10.8,24.8],[7.2,21.4],[11.3,21.8]])s.put(x,z,.5,4,(b,px,y,pz,random)=>prop.tree(b,px,y,pz,1.35,['#3c8a55','#62b068'],random))
    s.scatter(20,10,30,2,.8,3.4,size=>(b,x,y,z,random)=>prop.rock(b,x,y,z,1.05*size,mix(hex('#7c5546'),hex('#5d413c'),random()),random,1.5),x=>x<-10)
    s.scatter(46,10,31,1.8,.65,5,size=>(b,x,y,z,random)=>prop.tree(b,x,y,z,2*size,random()<.5?['#4d8447','#79a653']:['#5c8f4b','#93b45c'],random),(x,z)=>x>-12&&hypot(x+7,z-3)>10&&hypot(x-14,z+20)>6&&hypot(x-23,z-13)>4&&hypot(x-9,z-23)>4)
    s.scatter(16,9,30,1.9,.45,4,size=>(b,x,y,z,random)=>prop.palm(b,x,y,z,1.45*size,random),(x,z)=>s.water(x,z)<3.2&&hypot(x-14,z+20)>6&&hypot(x-23,z-13)>4&&hypot(x-9,z-23)>4)
    s.scatter(150,2,30,.7,0,.3,()=>(b,x,y,z,random)=>prop.tuft(b,x,y,z,x<-10?'#b0854d':'#8fa552',random))
  }
}

/** Spear Pillar on Mount Coronet, with the Distortion World breaking through beside it. */
const sinnoh:Region={
  id:'sinnoh',name:'Spear Pillar',gen:4,radius:30,seed:73,home:[1,1],
  base:(x,z)=>{
    const f=far(x,z)
    return .6+roll(x,z,.2)*smooth(8,13,hypot(x-1,z-1))+1.4*smooth(12.5,14.5,f)+7.5*smooth(20,26,f+1.6*sin((x-z)*.35))*(1-.45*sin((x-z)*.21)**2)
  },
  lava:(x,z)=>hypot((x-19)/1.15,z-9)-3.3,
  paint:painter({a:'#cfdcec',b:'#eef4fb',cliff:'#77809a',shore:'#54434a',patch:(x,z,y)=>{
    const rift=smooth(10,6.5,hypot(x+18,z-9)),hot=smooth(8.5,5,hypot(x-19,z-9))
    return rift>.02?['#5b4a86',rift]:hot>.02?['#6a5254',hot]:hypot(x-1,z-1)<11?['#aab3c8',.75]:y>5?['#ffffff',.6]:undefined
  }}),
  rock:rgb('#aebace','#7e88a4','#656e8d','#4d5474','#383c5a'),
  sea:{deep:hex('#24507e'),shallow:hex('#5fa8d4'),foam:hex('#ffffff')},
  sky:{low:hex('#5c5a94'),high:hex('#141735'),cloud:hex('#7a72b0'),stars:1,shade:[.34,.34,.5],air:[.45,.5,.72],sun:[.5,.45,.42]},
  weather:'snow',
  decorate(s){
    s.lawn(1,1,12)
    const stone=hex('#c6c9d8'),line=hex('#7ad7f0')
    s.put(1,1,0,0,(b,x,y,z)=>prop.plaza(b,x,y+.09,z,9.6,[hex('#9aa3bb'),line,hex('#b3bbcf')],.35))
    // Whole columns on the far side, stumps where they would hide the pets.
    for(let i=0;i<14;i++){
      const a=i/14*PI*2+.1,x=1+cos(a)*12.4,z=1+sin(a)*12.4,whole=far(x,z)>1&&i%5!==2
      if(s.lava(x,z)<1.4)continue
      s.put(x,z,.8,whole?7:2.2,(b,px,y,pz)=>prop.column(b,px,y,pz,whole?6.6:1.1+i%3*.6,.52,stone,whole))
    }
    // The ruined temple and the stair of light to the Hall of Origin.
    s.put(-14.6,-14.6,4,12,(b,x,y,z)=>{
      const top=prop.terraces(b,x,y,z,7.6,3,.75,hex('#b7bccd'),hex('#e6e2d2'),PI/4)
      for(const k of [-1,1]){prop.column(b,x+k*2,top,z-k*2,4.4,.4,stone);prop.column(b,x+k*1.05-.9,top,z-k*1.05-.9,4.4,.34,stone)}
      b.box([x,top+4.9,z],[6.6,.5,1.2],hex('#dcd8c8'),PI/4)
      for(let i=0;i<13;i++)b.box([x-.5-i*.42,top+1+i*.78,z-.5-i*.42],[1.9-i*.05,.16,.62],hex('#ffeaa0'),PI/4,.95)
    })
    s.lamp(-14,-14,6,[1,.86,.5],7)
    // Torn space: islands that ignore gravity and a dark ring.
    s.put(-18,9,2.6,6,(b,x,y,z,random)=>{
      prop.hoop(b,x,y+3,z,2.6,.2,hex('#8a5cf0'),FACING,.8)
      prop.hoop(b,x,y+3,z,1.9,.1,hex('#ff5a7a'),FACING,.8)
      b.ellipsoid([x,y+3,z],[1.35,1.75,1.35],hex('#130d27'),2)
      for(let i=0;i<6;i++)prop.islet(b,x+cos(i*1.05)*(3.4+i%2),y+1.4+i*.9,z+sin(i*1.05)*(3.4+i%2),.55+random()*.5,'#8f7fc4','#5c4f8c','#3b3264')
    })
    s.lamp(-18,9,2.4,[.72,.32,1.1],7)
    // Snowpoint Temple, sealed by ice.
    s.put(14.5,-15,3.8,6,(b,x,y,z,random)=>{
      const top=prop.terraces(b,x,y,z,6.8,4,.85,hex('#a9bfd8'),hex('#e8f3fb'),.76)
      b.box([x,top+.7,z],[1.9,1.5,1.9],hex('#8ea8c6'),.76);b.box([x+.68,top+.6,z+.7],[.8,1,.12],hex('#20304a'),.76)
      for(let i=0;i<6;i++)prop.crystal(b,x+cos(i)*3.9,y,z+sin(i)*3.9,1.2+random()*1.1,.24,hex('#a9e4ff'),.4,.25,i)
    })
    s.lamp(19,9,1.4,[1.1,.42,.14],8)
    for(let i=0;i<9;i++){
      const a=i/9*PI*2
      s.put(19+cos(a)*5.1,9+sin(a)*4.6,.7,1.2,(b,x,y,z,random)=>prop.rock(b,x,y,z,.7,hex('#57444a'),random))
    }
    s.scatter(34,14,29,1.9,.7,5,size=>(b,x,y,z)=>prop.pine(b,x,y,z,1.9*size,['#3a6a63','#4c8072'],1),(x,z)=>hypot(x+18,z-9)>7&&hypot(x-19,z-9)>7&&far(x,z)<20)
    s.scatter(24,12,29,1.7,.6,1.4,size=>(b,x,y,z,random)=>{prop.rock(b,x,y,z,.8*size,hex('#8c95ad'),random);b.ellipsoid([x,y+.62*size,z],[.75*size,.2*size,.65*size],hex('#f6faff'),1)})
  }
}

/** Kyurem's frozen crater and Dragonspiral Tower, the oldest tower in Unova. */
const unova:Region={
  id:'unova',name:'Giant Chasm & Dragonspiral',gen:5,radius:29,seed:89,home:[4,4],
  base:(x,z)=>.6+roll(x,z)*smooth(5.5,8.5,hypot((x-5)/1.15,z-3.4))+(5.5+1.5*sin(atan2(z,x)*9))*smooth(20.5,24.5,hypot(x,z)+.8*sin(atan2(z,x)*5))*smooth(-10,6,far(x,z)),
  water:(x,z)=>abs(hypot(x+12,z+9.5)-6.3)-1.5,
  paint:painter({a:'#dbe7f2',b:'#f6fafd',cliff:'#6d7c97',shore:'#a9bccf',patch:(x,z)=>hypot(x+12,z+9.5)<5?['#8d97a5',.8]:['#b9d3ea',.6*smooth(.35,.8,sin(x*.4+z*.2)*cos(z*.35))]}),
  rock:rgb('#c4d4e4','#8799b4','#69799a','#505d80','#3a4365'),
  sea:{deep:hex('#1f5c8a'),shallow:hex('#64b4d8'),foam:hex('#ffffff')},
  sky:{low:hex('#a9c6e2'),high:hex('#4d6da4'),cloud:hex('#dcebf7'),stars:0,shade:[.36,.4,.54],air:[.47,.54,.72],sun:[.44,.4,.35]},
  weather:'snow',
  decorate(s){
    s.lawn(4,4,8.5)
    s.put(-12,-9.5,3.6,22,(b,x,y,z)=>prop.spiral(b,x,y,z,17,3,hex('#a89f90'),hex('#7d7468')))
    // The bridge over the moat, then the Light Stone and the Dark Stone.
    s.put(-7.6,-6,0,0,(b,x,_y,z)=>{for(let i=0;i<7;i++)b.box([x-2.2+i*.72,LEVEL+.55+.16*sin(i/6*PI),z-1.75+i*.58],[.86,.2,1.7],hex(i&1?'#8d8173':'#9d9182'),-.68)})
    for(const [x,z,c,glow] of [[-9,1.8,'#f7f7ff',.7],[-1.5,-8.6,'#23252f',.05]] as const)s.put(x,z,.8,2.4,(b,px,y,pz)=>{
      b.tube([px,y-.1,pz],[px,y+.9,pz],.75,.5,hex('#9a93a0'),8)
      b.ellipsoid([px,y+1.45,pz],[.56,.56,.56],hex(c),2,glow)
      prop.hoop(b,px,y+1.45,pz,.74,.05,hex(glow>.5?'#ff9a4a':'#4ac8ff'),FACING,.9)
    })
    // A frozen pond. It carries weight, so walkers may cross it.
    s.put(5,3.4,0,0,(b,x,y,z)=>{
      const n=30,edge=(i:number):Vec3=>{const a=i%n/n*PI*2,r=5.4*(1+.09*sin(a*3)+.05*sin(a*7)),px=x+cos(a)*r*1.15,pz=z+sin(a)*r;return [px,y+.07,pz]}
      for(let i=0;i<n;i++)b.triangle([x,y+.07,z],edge(i),edge(i+1),hex(i%5?'#a4dbf3':'#aee1f6'),[x,y-9,z],.12)
    })
    // The meteorite that opened the chasm.
    s.put(15,-13,3.3,6,(b,x,y,z,random)=>{
      prop.rock(b,x,y+.9,z,2.4,hex('#4a4a63'),random,1.3)
      for(let i=0;i<9;i++)prop.crystal(b,x+cos(i*.7)*2.7,y,z+sin(i*.7)*2.7,1.6+random()*2.3,.36,hex(i&1?'#8fdcff':'#c0ecff'),.45,.42,i*.7)
      b.ellipsoid([x+1.3,y+.95,z+1.5],[.9,1,.7],hex('#0f1730'),1)
    })
    s.lamp(15,-12,2,[.4,.85,1.2],8)
    s.lamp(-9,1.8,1.5,[1,.85,.7],4)
    s.lamp(-1.5,-8.6,1.5,[.3,.7,1.1],4)
    s.scatter(15,11,27,2.4,.7,3,size=>(b,x,y,z,random)=>prop.cluster(b,x,y,z,1.2*size,['#a5e2ff','#d1f2ff','#7cc8f2'],random,.35),(x,z)=>hypot(x+12,z+9.5)>9)
    s.scatter(78,12,27.5,1.75,.65,5.4,size=>(b,x,y,z)=>prop.pine(b,x,y,z,2*size,['#35615f','#477a70'],1),(x,z)=>hypot(x+12,z+9.5)>9&&hypot(x-15,z+13)>5)
    s.scatter(18,8,27,1.8,.55,1,size=>(b,x,y,z,random)=>{prop.rock(b,x,y,z,.7*size,hex('#7f8ba3'),random);b.ellipsoid([x,y+.55*size,z],[.66*size,.18*size,.6*size],hex('#ffffff'),1)})
  }
}

/** Xerneas gives life on one side, Yveltal takes it on the other, around the ultimate weapon. */
const kalos:Region={
  id:'kalos',name:'Geosenge, Life & Ruin',gen:6,radius:29,seed:97,home:[2,2],
  base:(x,z)=>.6+roll(x,z)+1.3*smooth(15,18,far(x,z)),
  water:(x,z)=>abs(hypot(x+13,z+13)-5.2)-1.2,
  paint:painter({a:'#5d9a50',b:'#85b95c',cliff:'#6d6458',shore:'#bcae86',patch:(x,z)=>['#6f5a58',smooth(-3.5,4.5,(x-z)*.7071+1.4*sin(far(x,z)*.35))]}),
  rock:rgb('#6f7f4e','#74604f','#5e5049','#4b4145','#38323d'),
  sea:{deep:hex('#2c5f8e'),shallow:hex('#7ab8d8'),foam:hex('#f2fbff')},
  sky:{low:hex('#c78fa6'),high:hex('#3c4a86'),cloud:hex('#e6b7c0'),stars:.35,shade:[.35,.31,.42],air:[.54,.56,.74],sun:[.64,.5,.4]},
  weather:'petal',
  decorate(s){
    s.lawn(2,2,9)
    // The ultimate weapon opens like a crystal flower.
    s.put(-13,-13,3,11,(b,x,y,z)=>{
      b.tube([x,y-.3,z],[x,y+4.6,z],.8,.42,hex('#7d8aa8'),8)
      for(let ring=0;ring<3;ring++)for(let i=0;i<8;i++){
        const a=i/8*PI*2+ring*.39,out=[3.3,2.4,1.4][ring],h=[2,3.6,4.9][ring],w=.75-ring*.14
        const tip:Vec3=[x+cos(a)*out,y+4+h,z+sin(a)*out],base:Vec3=[x,y+4.2+ring*.2,z]
        const side=(k:number):Vec3=>[x+cos(a)*out*.62-sin(a)*w*k,y+4.4+h*.42,z+sin(a)*out*.62+cos(a)*w*k]
        b.sheet([base,side(1),tip,side(-1)],hex(['#d889c8','#eeb0dc','#fbe0f2'][ring]),.05,.4)
      }
      b.ellipsoid([x,y+5.3,z],[.55,.8,.55],hex('#fff2b8'),1,.95)
    })
    s.lamp(-13,-13,6,[1,.62,.92],8)
    // Xerneas slept for a thousand years as a tree.
    s.put(-18,5.5,1.9,13,(b,x,y,z,random)=>{
      const bark=hex('#4a5f8f'),tips=['#ffd76a','#ff8f8f','#8fd4ff','#b99bff']
      b.tube([x,y-.4,z],[x+.3,y+5.2,z],1.25,.72,bark,9)
      for(let i=0;i<6;i++){const a=i/6*PI*2;b.tube([x+cos(a)*2.1,y-.2,z+sin(a)*2.1],[x,y+1.7,z],.3,.5,bark,5)}
      for(let i=0;i<9;i++){
        const a=i/9*PI*2,l=3+random()*1.6,mid:Vec3=[x+cos(a)*l*.55,y+7+random(),z+sin(a)*l*.55],end:Vec3=[x+cos(a)*l,y+9+random()*2.4,z+sin(a)*l]
        b.tube([x+.3,y+4.9,z],mid,.36,.2,hex('#e8c872'),5);b.tube(mid,end,.2,.06,hex(tips[i%4]),5,.4)
        b.slot=50;b.ellipsoid([mid[0],mid[1]+.4,mid[2]],[1.35,.8,1.35],hex(i&1?'#4fae83':'#76cf95'),1,.08,.12);b.slot=0
      }
    })
    s.lamp(-16.5,6.5,4,[.5,1,.75],8)
    // Yveltal's cocoon hangs over the withered side.
    s.put(5.5,-18,2.1,9,(b,x,y,z,random)=>{
      for(let i=0;i<7;i++){const a=i/7*PI*2;b.tube([x+cos(a)*2.8,y-.3,z+sin(a)*2.8],[x+cos(a)*.7,y+3.2,z+sin(a)*.7],.3,.14,hex('#3b2a33'),5)}
      b.ellipsoid([x,y+4.6,z],[1.75,2.9,1.75],hex('#7c1f33'),2,.08,.08)
      for(let i=0;i<9;i++){const a=i/9*PI*2;b.tube([x+cos(a)*1.72,y+3.4+random(),z+sin(a)*1.72],[x+cos(a+.5)*1.1,y+6.8,z+sin(a+.5)*1.1],.13,.07,hex('#1f1a24'),4)}
      b.tube([x,y+7.1,z],[x+.2,y+8.6,z],.7,0,hex('#26202b'),6)
    })
    s.lamp(6,-17,4,[1.05,.22,.3],7)
    // The standing stones of Route 10. Only the far half is tall.
    for(let i=0;i<13;i++){
      const a=PI*.62+i/12*PI*1.26,x=2+cos(a)*12,z=2+sin(a)*12,h=1.7+i*5%4*.45
      s.put(x,z,.7,h,(b,px,y,pz,random)=>{b.box([px,y+h/2-.2,pz],[1.05+random()*.3,h+.4,.62],mix(hex('#8f8b86'),hex('#6d6a6c'),random()),-a+random()*.3);b.box([px+cos(a)*-.33,y+h*.55,pz+sin(a)*-.33],[.1,h*.45,.12],hex('#c9a4e8'),-a,.5)})
    }
    // Hoopa's golden rings.
    for(const [x,z,r,yaw] of [[14,7.5,1.7,1.3],[4,15.5,1.35,.2]] as const)s.put(x,z,.8,3,(b,px,y,pz)=>{prop.hoop(b,px,y+r+.15,pz,r,.17,hex('#e7b73f'),yaw,.35);b.ellipsoid([px,y+r+.15,pz],[r*.86*abs(cos(yaw))+.05,r*.86,r*.86*abs(sin(yaw))+.05],hex('#2a1440'),2,.2)})
    const alive=(x:number,z:number)=>(x-z)*.7071+1.4*sin(far(x,z)*.35)<0
    const open=(x:number,z:number)=>hypot(x-2,z-2)>12.8&&hypot(x+13,z+13)>8&&hypot(x+18,z-5.5)>5&&hypot(x-5.5,z+18)>4
    s.scatter(56,12.5,28,1.8,.7,5,size=>(b,x,y,z,random)=>prop.tree(b,x,y,z,2.05*size,random()<.3?['#d994ad','#f0c1cf']:['#4a9355','#7cba62'],random),(x,z)=>alive(x,z)&&open(x,z))
    s.scatter(40,12.5,28,1.9,.5,4.4,size=>(b,x,y,z,random)=>prop.bare(b,x,y,z,1.7*size,random()<.5?'#51434a':'#6b4a4c',random),(x,z)=>!alive(x,z)&&open(x,z))
    s.scatter(150,2,27,.55,0,.3,()=>(b,x,y,z,random)=>prop.tuft(b,x,y,z,'#8cc25c',random,['#f7b5cd','#ffe27a','#b7a4ff','#ffffff'][Math.floor(random()*4)]),alive)
    // Zygarde cells watch over both sides.
    s.scatter(26,4,27,2,0,.4,size=>(b,x,y,z)=>b.tube([x,y,z],[x,y+.1,z],.24*size,.24*size,hex('#7be04a'),6,.8))
  }
}

/** The altars of the Sunne and the Moone under an Ultra Wormhole. */
const alola:Region={
  id:'alola',name:'Altar of the Sunne & Moone',gen:7,radius:29,seed:109,home:[3,3],
  base:(x,z)=>.9+roll(x,z)+2*smooth(10,13,far(x,z)+.8*sin(x*.4)),
  water:(x,z)=>{const a=atan2(z,x);return max(20+1.8*sin(a*3+.6)+1.1*sin(a*5)-hypot(x,z),2.3-hypot(x-24,z-3),2-hypot(x+4,z-24.5))},
  paint:painter({a:'#5aa356',b:'#86c25f',cliff:'#8b6f5c',shore:'#f3e0ae',patch:(x,z)=>hypot(x,z)>15&&far(x,z)<9?['#f0dca6',smooth(15,18,hypot(x,z))]:undefined}),
  rock:rgb('#c9b27c','#94745a','#775c50','#5a4748','#41363f'),
  sea:{deep:hex('#1277a4'),shallow:hex('#46cfd2'),foam:hex('#ffffff')},
  sky:{low:hex('#f29a78'),high:hex('#34306f'),cloud:hex('#f7bd94'),stars:.7,swirl:hex('#6fd8ff'),shade:[.36,.31,.44],air:[.56,.55,.76],sun:[.72,.52,.38]},
  weather:'firefly',shoreWidth:4,
  decorate(s){
    s.lawn(3,3,9)
    s.put(-11,-11,5.2,9,(b,x,y,z)=>{
      const top=prop.terraces(b,x,y,z,10,4,.85,hex('#a99f8c'),hex('#d8c48c'),PI/4),c=cos(PI/4)
      prop.plaza(b,x,top+.06,z,2.5,[hex('#b9ae98'),hex('#ffcf5a'),hex('#c7bda6')],.6)
      for(const k of [-1,1]){
        const px=x+k*c*1.9-.9,pz=z-k*c*1.9-.9,gold=k<0
        b.tube([px,top,pz],[px,top+1.4,pz],.3,.22,hex('#8f8674'),7)
        b.ellipsoid([px,top+2.7,pz],[.95,.95,.95],hex(gold?'#ffb536':'#a98bff'),2,.75)
        prop.hoop(b,px,top+2.7,pz,1.35,.11,hex(gold?'#ffe08a':'#e4dcff'),FACING,.8)
        if(gold)for(let i=0;i<8;i++){const a=i/8*PI*2,u=cos(a),v=sin(a);b.tube([px+c*u*1.45,top+2.7+v*1.45,pz-c*u*1.45],[px+c*u*2,top+2.7+v*2,pz-c*u*2],.16,0,hex('#ffc94a'),4,.7)}
      }
      for(const [u,v] of [[-1,-1],[1,-1],[-1,1]])prop.column(b,x+u*3.9,y+.2,z+v*3.9,3.6,.34,hex('#c5b99e'))
    })
    s.lamp(-12,-9.6,6,[1.1,.75,.3],7)
    s.lamp(-9.6,-12,6,[.6,.5,1.1],7)
    // Prisms that fell with Necrozma.
    s.put(13,-12,2.4,6,(b,x,y,z,random)=>{
      for(let i=0;i<7;i++)prop.crystal(b,x+cos(i*.9)*(i?1.7:0),y,z+sin(i*.9)*(i?1.7:0),(i?1.6:4)+random()*1.6,i?.38:.62,hex(i%3?'#232030':'#3b3558'),.05,i?.4:.08,i*.9)
      for(let i=0;i<5;i++)b.ellipsoid([x+cos(i*1.3)*2.3,y+.2,z+sin(i*1.3)*2.3],[.2,.2,.2],hex(['#ff7a7a','#ffe27a','#7affc4','#7ac8ff','#d68aff'][i]),0,.9)
    })
    s.lamp(13,-12,2,[.7,.7,1.05],5)
    for(const [x,z] of [[-3.4,-8.7],[-8.7,-3.4]])s.put(x,z,.4,2,(b,px,y,pz)=>{b.tube([px,y-.2,pz],[px,y+1.5,pz],.13,.1,hex('#6b4a34'),6);b.ellipsoid([px,y+1.75,pz],[.26,.42,.26],hex('#ffb347'),1,1)})
    s.lamp(-3.4,-8.7,1.7,[1.1,.6,.2],4.5)
    s.scatter(62,10.5,21,1.75,.45,4.8,size=>(b,x,y,z,random)=>prop.palm(b,x,y,z,1.65*size,random),(x,z)=>hypot(x+11,z+11)>7&&hypot(x-13,z+12)>4&&hypot(x-3,z-3)>10.5)
    s.scatter(24,10,20,1.7,.6,2,size=>(b,x,y,z,random)=>{for(let i=0;i<3;i++){b.slot=60;b.ellipsoid([x+cos(i*2.1)*.5*size,y+.45*size,z+sin(i*2.1)*.5*size],[.62*size,.5*size,.62*size],hex(i?'#3f9a55':'#66b85e'),1,0,.14)}b.slot=0;b.ellipsoid([x+.3,y+.95*size,z+.3],[.16,.13,.16],hex(random()<.5?'#ff6f91':'#ffd166'),0,.3)},(x,z)=>hypot(x+11,z+11)>7&&hypot(x-3,z-3)>10)
    s.scatter(90,2,19,.6,0,.3,()=>(b,x,y,z,random)=>prop.tuft(b,x,y,z,'#8fcf62',random,random()<.45?['#ff7fa3','#ffe07a','#ffffff'][Math.floor(random()*3)]:undefined))
    for(const [x,z] of [[24,3],[-4,24.5]])s.put(x,z,.6,4,(b,px,y,pz,random)=>{prop.palm(b,px,y,pz,1.4,random);prop.rock(b,px+.8,y,pz+.4,.5,hex('#8d7c6d'),random)})
  }
}

/** The hero altar in the Slumbering Weald, the Crown Shrine above it and the sky of the Darkest Day. */
const galar:Region={
  id:'galar',name:'Slumbering Weald & Crown Shrine',gen:8,radius:36,seed:127,home:[4,4],
  base:(x,z)=>{const f=far(x,z);return .6+roll(x,z,.3)+2*smooth(12,17,f+.7*sin(x*.3))+2.3*smooth(20,25,f)},
  water:(x,z)=>abs(hypot(x+19,z-6)-5.6)-1.7,
  paint:painter({a:'#466f55',b:'#648a5c',cliff:'#6c7283',shore:'#8f9484',patch:(x,z)=>{const snow=smooth(12,17,far(x,z)+1.5*sin(x*.5)*cos(z*.4));return snow>.02?['#eaf1f8',snow]:undefined}}),
  rock:rgb('#5c7060','#5f5f6d','#4e4d60','#3e3c52','#2d2b41'),
  sea:{deep:hex('#24546f'),shallow:hex('#6fb0bd'),foam:hex('#eefcff')},
  sky:{low:hex('#7d3550'),high:hex('#1c1230'),cloud:hex('#a8405c'),stars:.25,swirl:hex('#ff4a6e'),shade:[.34,.3,.42],air:[.54,.52,.7],sun:[.6,.46,.44]},
  weather:'mist',
  decorate(s){
    s.lawn(4,4,12)
    // The altar where the heroes' sword and shield were left.
    s.put(-19,6,2.4,5,(b,x,y,z)=>{
      const stone=hex('#8f978f'),moss=hex('#5f7f5a')
      b.tube([x,y-.3,z],[x,y+.45,z],2.6,2.4,stone,12);b.tube([x,y+.45,z],[x,y+.8,z],1.8,1.65,mix(stone,moss,.3),12)
      for(let i=0;i<15;i++){const a=i/14*PI,u=cos(a)*1.7;b.box([x+u*.7-.4,y+.8+sin(a)*3,z-u*.7-.4],[.62,.62,.62],mix(stone,moss,i%3/4),.76)}
      b.box([x-.05,y+2,z+.5],[.16,1.9,.1],hex('#7bb6e8'),.76,.35);b.box([x-.05,y+1.35,z+.5],[.72,.14,.16],hex('#e3b64c'),.76,.2)
      b.ellipsoid([x+.75,y+1.55,z-.35],[.5,.72,.42],hex('#c84a55'),1,.15);b.ellipsoid([x+.95,y+1.55,z-.2],[.2,.42,.2],hex('#e9c25a'),1,.25)
    })
    s.lamp(-18.4,6.6,1.8,[.6,.85,1.1],6)
    s.put(-13.5,4.8,0,0,(b,x,_y,z)=>{for(let i=0;i<6;i++)b.box([x-2.2+i*.85,LEVEL+.6+.18*sin(i/5*PI),z+.45-i*.18],[.98,.22,1.8],hex(i&1?'#7c8480':'#8d9590'),.2)})
    // The Crown Shrine, Calyrex's old castle on the summit.
    s.put(-19,-17,5.6,14,(b,x,y,z)=>{
      const wall=hex('#c9d2e0'),roof=hex('#4d6f8f'),gold=hex('#d9b45a'),top=prop.terraces(b,x,y,z,10.4,2,.7,hex('#a9b4c6'),hex('#edf3fa'),PI/4)
      b.box([x-.8,top+1.7,z-.8],[5,3.4,3.6],wall,PI/4)
      for(const [u,v,h,r] of [[-3,.6,5.4,.85],[.6,-3,5.4,.85],[-2.2,-2.2,8.2,1.15]]){
        b.tube([x+u,top,z+v],[x+u,top+h,z+v],r,r*.92,wall,9)
        b.tube([x+u,top+h,z+v],[x+u,top+h+r*2.5,z+v],r*1.28,0,roof,9)
        b.ellipsoid([x+u,top+h+r*2.6,z+v],[.14,.14,.14],gold,0,.5)
      }
      b.box([x+.72,top+1.15,z+.72],[1.35,2.2,.3],hex('#24324c'),PI/4);b.box([x+.78,top+2.5,z+.78],[1.7,.25,.34],gold,PI/4,.2)
      for(const k of [-1,1])b.box([x+.75+k*1.15,top+1.9,z+.75-k*1.15],[.42,1.1,.2],hex('#9fe0ff'),PI/4,.7)
    })
    s.lamp(-16.5,-14.5,4,[.6,.85,1.1],7)
    // The Dyna Tree, swollen with Dynamax energy.
    s.put(12,-23,2.6,14,(b,x,y,z,random)=>{
      const bark=hex('#7a4c5c')
      b.tube([x,y-.5,z],[x-.4,y+6.4,z],2,1.05,bark,10)
      for(let i=0;i<7;i++){const a=i/7*PI*2;b.tube([x+cos(a)*3.3,y-.3,z+sin(a)*3.3],[x,y+2.4,z],.36,.8,bark,5)}
      for(let i=0;i<9;i++){
        const a=i/9*PI*2,r=i%3?3.3:1.2,h=7.4+i%4*.75
        b.tube([x-.4,y+5.6,z],[x+cos(a)*r,y+h,z+sin(a)*r],.6,.2,bark,5)
        b.slot=40;b.ellipsoid([x+cos(a)*r,y+h+.5,z+sin(a)*r],[2,1.15,2],hex(i&1?'#d0508a':'#e985ac'),1,.12,.12);b.slot=0
        b.ellipsoid([x+cos(a+.4)*r*1.1,y+h-.6,z+sin(a+.4)*r*1.1],[.24,.3,.24],hex('#ffd86b'),0,.7+random()*.2)
      }
    })
    s.lamp(12,-22,6,[1.1,.35,.62],8)
    // The Energy Plant that held Eternatus.
    s.put(25,-8,2.2,18,(b,x,y,z)=>{
      const steel=hex('#3e4256'),red=hex('#ff3d5e')
      b.tube([x,y-.3,z],[x,y+2,z],2.3,1.6,steel,10);b.tube([x,y+2,z],[x,y+12,z],1.25,.8,hex('#565b73'),10)
      for(let i=0;i<4;i++)prop.hoop(b,x,y+4+i*2.3,z,1.9-i*.18,.13,red,0,.95,PI/2)
      b.tube([x,y+12,z],[x,y+13,z],2.1,2.5,steel,10);b.ellipsoid([x,y+13.6,z],[1.1,1.1,1.1],red,2,.9)
    })
    const clear=(x:number,z:number)=>hypot(x+19,z-6)>8.4&&hypot(x+19,z+17)>8.4&&hypot(x-12,z+23)>5.6&&hypot(x-25,z+8)>4&&hypot(x-4,z-4)>13
    s.scatter(100,12.5,35,1.95,.75,5.6,size=>(b,x,y,z,random)=>random()<.35?prop.pine(b,x,y,z,2.3*size,['#2f5b50','#3f7160']):prop.tree(b,x,y,z,2.3*size,random()<.5?['#3c6f50','#5b9061']:['#4c7c58','#78a56a'],random,hex('#4b4347')),(x,z)=>clear(x,z)&&far(x,z)<13.5)
    s.scatter(48,14,35,1.9,.7,5.4,size=>(b,x,y,z)=>prop.pine(b,x,y,z,2.1*size,['#3b6a68','#4c8078'],1),(x,z)=>clear(x,z)&&far(x,z)>14.5)
    s.scatter(24,12,34,1.8,.6,1,size=>(b,x,y,z,random)=>prop.rock(b,x,y,z,.75*size,hex('#767d85'),random),clear)
    s.scatter(190,2,33,.6,0,.3,()=>(b,x,y,z,random)=>prop.tuft(b,x,y,z,'#6f9c62',random,random()<.22?'#cfd9ff':undefined),(x,z)=>far(x,z)<12)
  }
}

/** Area Zero at the bottom of the Great Crater, where the first Tera crystals were studied. */
const paldea:Region={
  id:'paldea',name:'Area Zero',gen:9,radius:29,seed:139,home:[4,4],
  base:(x,z)=>{
    const f=far(x,z)+.9*sin((x-z)*.33)
    return .6+roll(x,z)+7.6*smooth(15.6,17.4,f)+2.4*smooth(20.5,22,f)
  },
  water:(x,z)=>min(hypot((x+9.5)/1.05,(z+9)/1.05)-4.3,max(abs((x-z)*.7071+7+1.6*sin(far(x,z)*.4))-1.15,far(x,z)-9)),
  paint:painter({a:'#4f9d63',b:'#8ccb6c',cliff:'#8a7f98',shore:'#d7d6b4',patch:(x,z)=>['#b6dd8a',.55*smooth(.3,.8,sin(x*.38+1)*cos(z*.33))]}),
  rock:rgb('#6d8f6a','#857a92','#6c6381','#534d6d','#3c3958'),
  sea:{deep:hex('#1f7fa8'),shallow:hex('#74dbe4'),foam:hex('#ffffff')},
  sky:{low:hex('#b9d9e6'),high:hex('#5b74c4'),cloud:hex('#f4f0ff'),stars:.2,shade:[.38,.38,.54],air:[.6,.66,.84],sun:[.6,.5,.36]},
  weather:'spark',
  decorate(s){
    s.lawn(4,4,9.5)
    for(const [u,w] of [[0,2.2],[-5.2,1.3],[5.4,1.1]]){
      // Walk from the lake to the foot of the cliff for each fall.
      let t=11
      while(t<20&&s.height(-t*.7071+u*.7071,-t*.7071-u*.7071)<4)t+=.1
      const x=-t*.7071+u*.7071,z=-t*.7071-u*.7071
      s.cascades.push({x:x+.35,z:z+.35,yaw:PI/4,width:w,top:s.height(x-1.1,z-1.1)+.1,bottom:LEVEL})
    }
    // The Zero Lab.
    s.put(15,-13,3.8,6,(b,x,y,z)=>{
      const white=hex('#e6e9f2'),steel=hex('#9aa3b8'),cyan=hex('#66e6ff')
      b.tube([x,y-.3,z],[x,y+1.9,z],3.6,3.3,white,6);b.tube([x,y+1.9,z],[x,y+2.2,z],3.55,3.55,steel,6);b.tube([x,y+2.2,z],[x,y+3.7,z],2.4,2,white,6)
      b.tube([x,y+2.75,z],[x,y+3,z],2.36,2.36,cyan,6,.95);b.ellipsoid([x,y+3.8,z],[1.7,.95,1.7],hex('#bfe9ff'),2,.3)
      b.tube([x,y+4.6,z],[x,y+6.4,z],.12,.05,steel,5);b.ellipsoid([x,y+6.4,z],[.16,.16,.16],hex('#ff8f6a'),0,1)
      b.box([x+1.9,y+.9,z+2.2],[1.4,1.6,1],steel,.7);b.box([x+2.25,y+.85,z+2.62],[.9,1.2,.2],cyan,.7,.85)
    })
    s.lamp(16.5,-11,2,[.35,.95,1.1],6)
    const hues=[['#ff8fb0','#ffc3a1','#ffe58a'],['#7fd8ff','#a8b6ff','#d6a5ff'],['#8dffcb','#b9ff9a','#fff3a0'],['#c59bff','#ff9fe0','#9fd0ff']]
    for(const [x,z,size,i] of [[-15.5,3.5,2.7,1],[2.5,-15,2.4,0],[-6,16.5,1.7,3],[17,8,1.5,2]] as const){
      s.put(x,z,size*.75,size*2,(b,px,y,pz,random)=>prop.cluster(b,px,y,pz,size,hues[i],random,.5))
      s.lamp(x,z,size,([[1.1,.6,.62],[.42,.82,1.15],[.55,1.05,.75],[.85,.55,1.1]] as Vec3[])[i],6)
    }
    s.lamps.splice(4)
    const clear=(x:number,z:number)=>hypot(x-4,z-4)>10.5&&hypot(x-15,z+13)>5.2&&far(x,z)<15
    s.scatter(20,11,28,2.2,.7,2.4,size=>(b,x,y,z,random)=>prop.cluster(b,x,y,z,.95*size,hues[Math.floor(random()*4)],random,.5),clear)
    s.scatter(52,11.5,28,1.85,.7,5,size=>(b,x,y,z,random)=>prop.tree(b,x,y,z,2*size,random()<.5?['#3f9164','#74c27a']:['#4da06c','#a2d97f'],random,hex('#7a6a78')),clear)
    s.scatter(16,16,27,2,.7,5,size=>(b,x,y,z)=>prop.pine(b,x,y,z,1.8*size,['#3a8166','#57a57f']),(x,z)=>far(x,z)>18.5)
    s.scatter(170,2,27,.55,0,.3,()=>(b,x,y,z,random)=>prop.tuft(b,x,y,z,'#a5df78',random,random()<.4?['#ffd3ea','#fff2a8','#bfe9ff'][Math.floor(random()*3)]:undefined),(x,z)=>far(x,z)<15)
    s.scatter(16,9,27,1.8,.6,1,size=>(b,x,y,z,random)=>prop.rock(b,x,y,z,.75*size,hex('#8f86a0'),random),clear)
  }
}

export const REGIONS=[kanto,johto,hoenn,sinnoh,unova,kalos,alola,galar,paldea]
/** The arena, assembled from all nine. */
const arena=grand(gen=>placeOf(gen))
/** The island of 2D Spark, where everybody may meet. */
export const VALLEY=10
let valley:Region|undefined
export const regionOf=(gen:number)=>gen===0?arena:gen===VALLEY?valley??=lantern():REGIONS[Math.max(1,Math.min(9,gen))-1]
const places=new Map<number,Place>()
/** Layouts are small and never change, so one of each is kept. */
export function placeOf(gen:number){
  let place=places.get(gen)
  if(!place){places.set(gen,place=new Place(regionOf(gen)));raise(place);enshrine(place)}
  return place
}
