import { bolt, disc, orb, ring, sparks, stroke } from './free-skills'

/** Compose a cast frame over the supplied native body. See docs/ARENA-MOVE-SOURCES.md.
 * Work in local sprite coordinates so mirrors, zoom, desktop snapshots and the hit mask agree.
 * Restrict body lighting to opaque pixels. Emit detached particles on the effect layer. */
const lights:Record<string,string>={
  'Dragon Ascent':'#37ffb1','Precipice Blades':'#ff6226','Origin Pulse':'#398afa',
  'Psycho Boost':'#e99aff',Judgment:'#ffdd85','Spacial Rend':'#ff8ac9','Roar of Time':'#51a6ff',
  'Shadow Force':'#160827','Moongeist Beam':'#629dff','Sunsteel Strike':'#ffbf32',
  'Light That Burns the Sky':'#fff7bc','Blue Flare':'#3eafff','Bolt Strike':'#7edfff',
  Glaciate:'#b3f3ff',Moonblast:'#ffbde0','Oblivion Wing':'#cc72ff','Core Enforcer':'#77ff69',
  'Behemoth Blade':'#4ca8ff','Behemoth Bash':'#ff3c52',Eternabeam:'#b65cff',
  'Sacred Fire':'#ffb638',Aeroblast:'#55bcff',Psystrike:'#ee95ff','Glacial Lance':'#9ae9ff',
  'Astral Barrage':'#9856db','Magma Storm':'#ff6225','Tera Starstorm':'#e9ffff',
  'Hyperspace Fury':'#ffcd61','Mist Ball':'#e9ddfa','Luster Purge':'#ff9ce6',
  'Collision Course':'#ff4231','Electro Drift':'#65dcff','Aura Sphere':'#5de4ff',
}
export function lightCastFrame(c:CanvasRenderingContext2D,move:string,power:number){
  const color=lights[move]
  if(!color||power<=0)return
  c.save()
  c.globalCompositeOperation='source-atop'
  c.globalAlpha=Math.min(1,power)*(move==='Shadow Force'?.9:.42)
  c.fillStyle=color
  c.fillRect(0,0,c.canvas.width,c.canvas.height)
  c.restore()
}

export function drawWindup(c:CanvasRenderingContext2D,move:string,q:number,ms:number){
  const center={x:0,y:0}
  switch(move){
    case 'Origin Pulse':
      for(let i=0;i<5;i++)orb(c,{x:Math.cos(i*1.257)*32,y:Math.sin(i*1.257)*26},5*q,'#449cff','#13449a')
      break
    case 'Psycho Boost':
      orb(c,{x:0,y:-36*(1-q)},10*q,'#ec89fc','#74faff')
      break
    case 'Judgment':
      orb(c,{x:0,y:-20-55*q},7*q,'#ff9839')
      break
    case 'Moongeist Beam':
      for(let i=0;i<5;i++)ring(c,center,28*q,'#86dcff',.5,1,ms*.004+i*.63)
      break
    case 'Sunsteel Strike':
      ring(c,center,36*q,'#ffd44a',1,4)
      sparks(c,center,36*q,'#ff9b2c',14,ms)
      break
    case 'Bolt Strike':case 'Electro Drift':case 'Oblivion Wing':
      for(let i=0;i<5;i++){
        const angle=i*1.257+ms*.003
        bolt(c,center,{x:Math.cos(angle)*34*q,y:Math.sin(angle)*28*q},'#87dcff',ms,i,1)
      }
      break
    case 'Core Enforcer':
      orb(c,center,9*q,'#79dfff','#67ff99')
      for(let i=0;i<6;i++){
        const point=(t:number)=>({x:Math.cos(t*Math.PI/3)*q*20,y:Math.sin(t*Math.PI/3)*q*20})
        stroke(c,point(i),point(i+1),2,'#6dff94')
      }
      break
    case 'Magma Storm':
      for(let i=0;i<24;i++){
        const t=i*.5+ms*.012
        disc(c,{x:Math.cos(t)*q*24,y:Math.sin(t)*6+22-i*2},2,i%2?'#ffb335':'#ff5126')
      }
      break
    case 'Tera Starstorm':case 'Luster Purge':
      sparks(c,center,40-31*q,'#ffffff',12,ms)
      break
  }
}
