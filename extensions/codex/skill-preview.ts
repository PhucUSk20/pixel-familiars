import {drawTrail} from './strike-art'
import {pose,comboKick,path} from './strike-motion'
import {reaction,flinch} from './impact-reactions'
import {withPlate} from './judgment'
import {drawHeldBlade} from './combat-art'
import {spriteScaleX} from './skill-stage'
import {returnPose,stellarOrbit} from './combat-art'
import {flightTime} from './legend-art'
import {castPose} from './skill-stage'
﻿import {impact} from './island-skills'
import {islandOriginFrame,type OriginPet} from './origin-trio'
import {titanPose} from './regigigas-skills'
import {lerp,ring,stroke} from './free-skills'
import {film,markTag,describeMove,playable,skillTags} from './skill-choices'
import type {RandomWorld} from './random-world'

const aliases:Record<string,string>={'mega-rayquaza':'ray','primal-groudon':'groudon','primal-kyogre':'kyogre'}
export function previewSkill(panel:HTMLElement,world:RandomWorld,form:string,label:string,index:number){
  const moves=playable(form)
  const dialog=document.createElement('dialog')
  dialog.className='skill-preview'
  dialog.setAttribute('aria-label','Skill preview')
  const title=document.createElement('strong'),info=document.createElement('div')
  const notes=document.createElement('div'),bar=document.createElement('div')
  const screen=document.createElement('canvas')
  screen.width=480;screen.height=224
  const c=screen.getContext('2d')!
  const base=form.replace(/-origin$/,'')
  const sprite=document.getElementById('arena-'+(aliases[base]??base)) as HTMLImageElement
  const tile=document.createElement('canvas')
  tile.width=tile.height=128
  const pen=tile.getContext('2d')!
  let start=performance.now(),elapsed=0,paused=false,frame=0
  function paint(ms:number){
    const move=withPlate(moves[index],world.skills?.plate)
    const {name,art,data,rush}=move
    const flight=flightTime(move)||850,end=700+flight
    const charge=Math.min(1,ms/700),q=Math.min(1,Math.max(0,(ms-700)/flight))
    const f=(ms-end)/1000,support=data?.category===1
    const self=support&&[4,5,7,12,13,14,15].includes(data.target)
    const body={x:82,y:125},from={x:106,y:124},to={x:362,y:125}
    const cue={source:from,body,target:to,ground:167}
    const bg=c.createLinearGradient(0,0,0,224)
    bg.addColorStop(0,'#0d1728');bg.addColorStop(1,'#214749')
    c.fillStyle=bg;c.fillRect(0,0,480,224)
    for(let i=-6;i<14;i++){
      for(const d of [-1,1])stroke(c,{x:i*56,y:104},{x:i*56+d*240,y:224},1,'#88dfdc14')
    }
    for(const p of [to,body])ring(c,{x:p.x,y:169},56,'#96f4eb59',.29,1.5)
    const combo=art.strike?comboKick(name,q):0
    if(art.strike&&ms>=700&&ms<end+340){
      const p=path(art.strike,body,to,q)
      const shadow=lerp(p.foot,body,Math.max(0,(ms-end)/340))
      c.save();c.fillStyle='#06131e80';c.beginPath()
      c.ellipse(shadow.x,shadow.y+42,28-p.lift*.13,6,0,0,Math.PI*2);c.fill();c.restore()
    }
    const kick=!support&&f>=0&&f<.5?Math.sin(2*Math.PI*f):0
    const hit=support?1:f/.51
    const offset=flinch(data?.type,hit>=0&&hit<1?hit:0)
    c.save();c.translate(to.x+offset.x+7*Math.abs(combo)+kick*(data?.type==='water'?32:20),169+offset.y);c.rotate(kick*.26+combo*.16)
    c.fillStyle='#90634a';c.fillRect(-5,-42,10,43);c.fillRect(-20,-4,40,6)
    for(const [r,color] of [[27,'#543e39'],[24,'#eac898'],[18,'#ba5440'],[12,'#ffe7bc'],[6,'#cc5439']] as const){
      c.fillStyle=kick>.8?'#fff':color;c.beginPath();c.arc(0,-44,r,0,Math.PI*2);c.fill()
    }
    c.translate(0,-44);reaction(c,data?.type,hit,1)
    c.restore()
    const origin=form.endsWith('-origin')?world.origins?.[base as OriginPet]:undefined
    const special=origin&&ms<end&&['Roar of Time','Spacial Rend','Shadow Force'].includes(name)
    const image=special?origin.skill:origin?.idle??sprite
    const cols=Math.floor(image.naturalWidth/128)
    const n=special?islandOriginFrame(base as OriginPet,charge,ms<700?undefined:q):
      Math.floor(ms/50)%(cols*Math.floor(image.naturalHeight/128))
    const sx=n%cols*128,sy=Math.floor(n/cols)*128
    pen.clearRect(0,0,128,128)
    if(form==='terapagos-stellar')stellarOrbit(pen,ms,false)
    if(form==='regigigas'&&ms<1100)titanPose(pen,image,sx,sy,charge,ms<700?undefined:ms-700)
    else pen.drawImage(image,sx,sy,128,128,0,0,128,128)
    if(form==='terapagos-stellar')stellarOrbit(pen,ms,true)
    if(art.strike&&ms>=700&&ms<end)drawTrail(c,tile,spriteScaleX(form,1),art.strike,body,to,q,1)
    c.save();c.translate(body.x,body.y)
    if(ms>=end&&art.strike)pose(c,art.strike,body,to,1,1,ms-end)
    else if(ms>=end)returnPose(c,name,body,to,ms-end)
    if(ms<end&&form!=='regigigas')castPose(c,moves[index],body,to,charge,ms<700?undefined:q)
    c.scale(spriteScaleX(form,1),1);c.drawImage(tile,-64,-64)
    if(name==='Behemoth Blade'&&ms<end)drawHeldBlade(c,charge,ms<700?undefined:q,1)
    c.restore()
    c.save()
    if(ms<700)art.charge(c,from,charge,ms,cue)
    else if(!support&&ms<end){
      const head=lerp(from,to,q)
      if(rush&&!flightTime(move)&&name!=='Dragon Ascent'){
        art.rush?.(c,head,1,ms,cue)
        stroke(c,lerp(from,head,.76),head,4,art.palette[0])
        stroke(c,lerp(from,head,.85),head,2,art.palette[2])
      }
      if(art.area)art.area(c,cue,q,0,ms,q*4100)
      else art.travel({ctx:c,from,head,to,q,ms,cue})
    }else{
      const age=support?(ms-700)/1000:f
      if(age<1){
        const at=self?body:to
        if(!support&&!art.strike)impact(c,at,age,art.palette[0])
        else if(support)c.globalAlpha=1-age
        art.impact?.(c,at,age,ms,cue)
        if(support&&!art.impact)ring(c,at,18+age*45,art.palette[0])
      }
    }
    c.restore()
  }
  function loop(now:number){
    if(!dialog.open||!dialog.isConnected||!panel.isConnected)return
    if(!paused&&now-start-elapsed>=33){
      elapsed=now-start
      paint(elapsed%(moves[index].data?.category===1?2050:flightTime(moves[index])?3300:2900))
    }
    frame=requestAnimationFrame(loop)
  }
  function show(step:number){
    index=(index+step+moves.length)%moves.length
    const move=withPlate(moves[index],world.skills?.plate),tags=skillTags(form,move)
    title.textContent=label+' · '+move.name
    info.textContent=[describeMove(move),...tags.map(markTag)].filter(Boolean).join(' · ')
    const reasons:Record<string,string>={
      Ultimate:'Featured finisher for this form.',
      Signature:'A hallmark move.',
      Exclusive:'Only this species learns it in the reviewed games.',
      Anime:film[move.name]?'Inspired by '+film[move.name]+'.':'Screen-inspired animation.',
      Game:'Appears in a game learnset.',
      Shared:'Several species can use this move.'
    }
    const mechanics:Record<string,string>={
      'Behemoth Blade':'Replaces Iron Head in Crowned Sword form.',
      'Behemoth Bash':'Replaces Iron Head in Crowned Shield form.',
      'Light That Burns the Sky':'An Ultra Z-Move powered by Photon Geyser.',
      'Wide Guard':'In Spark, block one incoming attack for 4.5 seconds and counter if enabled.',
      'Hyperspace Fury':'In Spark, the ring returns one shot within 3.8 seconds.',
      'Sacred Fire':'Entei also learns Sacred Fire.',
      Judgment:'Choose a Plate in Skills to change the type and color.'
    }
    const variant=move.name.endsWith(' (Anime)')?'Alternate animation with the original move stats. ':''
    notes.textContent=variant+[mechanics[move.name],...tags.map(t=>reasons[t])].filter(Boolean).join(' ')
    paused=false;pause.textContent='Pause';start=performance.now();elapsed=0;paint(0)
  }
  function control(text:string,fn:()=>void){
    const b=document.createElement('button');b.textContent=text;b.onclick=fn;bar.append(b);return b
  }
  control('‹ Prev',()=>show(-1))
  const pause=control('Pause',()=>{
    paused=!paused;pause.textContent=paused?'Play':'Pause'
    if(!paused)start=performance.now()-elapsed
  })
  control('Replay',()=>show(0))
  control('Next ›',()=>show(1))
  control('Close',()=>dialog.close())
  dialog.append(title,info,screen,notes,bar)
  dialog.onkeydown=e=>e.stopPropagation()
  dialog.onclose=()=>{cancelAnimationFrame(frame);dialog.remove()}
  panel.append(dialog);dialog.showModal();show(0);frame=requestAnimationFrame(loop)
}
