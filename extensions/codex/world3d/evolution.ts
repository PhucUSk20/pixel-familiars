import type {Vec3} from './gl'
import type {Slot} from '../spark-glb'
import type {Stage} from './moves'
import {BALL,CARD,PIPE,add,around,mix,unit} from './vfx'

const {sin,cos,PI,min,max,floor}=Math
const clamp=(v:number)=>max(0,min(1,v))
export const ramp=(v:number,a:number,b:number)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const UP:Vec3=[0,1,0],WHITE:Vec3=[1,1,1]
const hue=(h:number):Vec3=>[0,.33,.67].map(o=>.55+.45*cos(PI*2*(h+o))) as Vec3

/** One pet of a map: its first available form is how it enters. */
export type Member={id:string;name?:string;forms:Slot[];
  /** Shown only by a collection that has none of the forms. */
  spare?:Slot}
/** The forms of a pet that a collection can show. */
export const formsOf=({forms,spare}:Member,has:(name:Slot)=>boolean):Slot[]=>{const own=forms.filter(has);return own.length||!spare||!has(spare)?own:[spare]}
export type Lineup={gen:number;label:string;members:Member[]}
const pet=(id:string,...forms:Slot[]):Member=>({id,forms})
/** Everybody of a generation shares its map. Only Sinnoh has a second party, kept apart from the creation legend. */
export const LINEUPS:Lineup[]=[
  {gen:4,label:'Creation',members:[pet('dialga','Dialga','Dialga Origin'),pet('palkia','Palkia','Palkia Origin'),pet('giratina','Giratina','Giratina Origin'),pet('arceus','Arceus')]},
  {gen:4,label:'Titans',members:[pet('regigigas','Regigigas'),pet('heatran','Heatran')]},
  // As in the films: the first Mewtwo is male and becomes X, the one that fought Genesect is female and becomes Y.
  {gen:1,label:'Mewtwo',members:[{id:'mewtwo-m',name:'Mewtwo ♂',forms:['Mewtwo','Mega Mewtwo X']},{id:'mewtwo-f',name:'Mewtwo ♀',forms:['Mewtwo','Mega Mewtwo Y']}]},
  {gen:2,label:'Towers',members:[pet('lugia','Lugia'),pet('ho-oh','Ho-Oh')]},
  {gen:3,label:'Delta',members:[pet('groudon','Groudon','Primal Groudon'),pet('kyogre','Kyogre','Primal Kyogre'),pet('rayquaza','Rayquaza','Mega Rayquaza'),
    pet('latias','Mega Latias'),pet('latios','Mega Latios'),pet('deoxys','Deoxys Normal','Deoxys Attack','Deoxys Defense','Deoxys Speed')]},
  {gen:5,label:'Dragons',members:[pet('reshiram','Reshiram'),pet('zekrom','Zekrom'),pet('kyurem','Kyurem','White Kyurem','Black Kyurem')]},
  {gen:6,label:'Order',members:[pet('xerneas','Xerneas'),pet('yveltal','Yveltal'),pet('zygarde','Zygarde Complete','Mega Zygarde'),pet('hoopa','Hoopa')]},
  {gen:7,label:'Light',members:[pet('solgaleo','Solgaleo'),pet('lunala','Lunala'),pet('necrozma','Necrozma','Necrozma Dusk Mane','Necrozma Dawn Wings','Ultra Necrozma')]},
  {gen:8,label:'Galar',members:[pet('zacian','Zacian'),pet('zamazenta','Zamazenta'),pet('eternatus','Eternatus','Eternamax Eternatus'),pet('calyrex-ice','Calyrex Ice Rider'),pet('calyrex-shadow','Calyrex Shadow Rider')]},
  {gen:9,label:'Paradox',members:[
    // They are here in the shape they fight in, and stay in it. Terapagos has only its strongest one.
    {id:'koraidon',name:'Koraidon',forms:['Koraidon Apex Build'],spare:'Koraidon'},{id:'miraidon',name:'Miraidon',forms:['Miraidon Ultimate Mode'],spare:'Miraidon'},{id:'terapagos',name:'Terapagos',forms:['Terapagos Stellar']}]},
]

export type Rite='mega'|'magma'|'tide'|'delta'|'time'|'space'|'shadow'|'gene'|'cells'|'splice'|'eclipse'|'burst'|'galar'|'ancient'|'future'
export type Change={from:Slot;to:Slot;rite:Rite;color:Vec3;ms:number;
  /** The one that is absorbed: it joins this pet and comes back when the fusion ends. */
  with?:string
  /** What the panel says. */
  call:string}
const gold:Vec3=[1,.84,.36]
const change=(from:Slot,to:Slot,rite:Rite,color:Vec3,call:string,ms=4400,host?:string):Change=>({from,to,rite,color,call,ms,with:host})
const genes:Slot[]=['Deoxys Normal','Deoxys Attack','Deoxys Defense','Deoxys Speed']
export const CHANGES:Change[]=[
  change('Mewtwo','Mega Mewtwo X','mega',[.55,.5,1],'Mega Evolution'),
  change('Mewtwo','Mega Mewtwo Y','mega',[1,.5,.85],'Mega Evolution'),
  change('Groudon','Primal Groudon','magma',[1,.3,.08],'Primal Reversion',5200),
  change('Kyogre','Primal Kyogre','tide',[.2,.55,1],'Primal Reversion',5200),
  change('Rayquaza','Mega Rayquaza','delta',[.2,1,.5],'Mega Evolution',5200),
  ...genes.flatMap(a=>genes.filter(b=>b!==a).map(b=>change(a,b,'gene',b.endsWith('Attack')?[1,.4,.25]:b.endsWith('Defense')?[.35,1,.6]:b.endsWith('Speed')?[.35,.75,1]:[.8,.55,1],'Forme change',2400))),
  change('Dialga','Dialga Origin','time',[.35,.75,1],'Origin Forme',5000),
  change('Palkia','Palkia Origin','space',[1,.45,.85],'Origin Forme',5000),
  change('Giratina','Giratina Origin','shadow',[.75,.12,.32],'Origin Forme',5000),
  change('Kyurem','White Kyurem','splice',[1,.62,.3],'Absofusion with Reshiram',6000,'reshiram'),
  change('Kyurem','Black Kyurem','splice',[.3,.65,1],'Absofusion with Zekrom',6000,'zekrom'),
  change('Zygarde Complete','Mega Zygarde','cells',[.4,1,.25],'Mega Evolution',5200),
  change('Necrozma','Necrozma Dusk Mane','eclipse',[1,.62,.2],'Fusion with Solgaleo',6000,'solgaleo'),
  change('Necrozma','Necrozma Dawn Wings','eclipse',[.5,.5,1],'Fusion with Lunala',6000,'lunala'),
  change('Necrozma Dusk Mane','Ultra Necrozma','burst',gold,'Ultra Burst',5600),
  change('Necrozma Dawn Wings','Ultra Necrozma','burst',gold,'Ultra Burst',5600),
  change('Eternatus','Eternamax Eternatus','galar',[1,.15,.45],'Eternamax',6400),
]
/** Pets whose other form is not in the collection show their strongest state instead of changing body. The two fused Kyurem have both. */
export type Awakening={color:Vec3;accent:Vec3;style:'mega'|'wind'|'rainbow'|'plates'|'seal'|'magma'|'flame'|'bolt'|'life'|'ruin'|'rings'|'sun'|'moon'|'crown'|'steed'|'pulse';call:string}
const awake=(style:Awakening['style'],color:Vec3,accent:Vec3,call:string):Awakening=>({style,color,accent,call})
export const AWAKENINGS:Partial<Record<Slot,Awakening>>={
  'Lugia':awake('wind',[.65,.9,1],[.4,.65,1],'Guardian of the Sea'),
  'Ho-Oh':awake('rainbow',[1,.7,.25],[1,.35,.2],'Rainbow Wing'),
  'Mega Latias':awake('mega',[1,.5,.6],WHITE,'Mega power'),
  'Mega Latios':awake('mega',[.45,.65,1],WHITE,'Mega power'),
  'Arceus':awake('plates',gold,WHITE,'Multitype'),
  'Regigigas':awake('seal',[1,.85,.45],[.4,1,.55],'Slow Start ends'),
  'Heatran':awake('magma',[1,.4,.1],gold,'Molten core'),
  'Reshiram':awake('flame',[1,.5,.2],[.35,.68,1],'Overdrive'),
  'Zekrom':awake('bolt',[.3,.7,1],[.7,.95,1],'Overdrive'),
  'White Kyurem':awake('flame',[1,.42,.16],[.7,.92,1],'Overdrive'),
  'Black Kyurem':awake('bolt',[.2,.6,1],[.8,.95,1],'Overdrive'),
  'Xerneas':awake('life',[.65,1,.8],[1,.7,.9],'Active Mode'),
  'Yveltal':awake('ruin',[1,.12,.25],[.25,.02,.1],'Dark Aura'),
  'Hoopa':awake('rings',gold,[.9,.4,.8],'Power of the rings'),
  'Solgaleo':awake('sun',[1,.7,.25],WHITE,'Radiant Sun phase'),
  'Lunala':awake('moon',[.6,.5,1],[.9,.85,1],'Full Moon phase'),
  'Zacian':awake('crown',[.4,.8,1],gold,'Intrepid Sword'),
  'Zamazenta':awake('crown',[1,.4,.35],gold,'Dauntless Shield'),
  'Calyrex Ice Rider':awake('steed',[.6,.92,1],WHITE,'As One with Glastrier'),
  'Calyrex Shadow Rider':awake('steed',[.6,.3,1],[.85,.65,1],'As One with Spectrier'),
  'Koraidon':awake('pulse',[1,.4,.2],gold,'Orichalcum Pulse'),
  'Miraidon':awake('pulse',[.6,.4,1],[1,.9,.4],'Hadron Engine'),
  'Koraidon Apex Build':awake('pulse',[1,.4,.2],gold,'Orichalcum Pulse'),
  'Terapagos Terastal':awake('mega',[.6,.95,1],WHITE,'Tera Shell'),
  'Terapagos Stellar':awake('plates',[.7,.95,1],gold,'Teraform Zero'),
  'Miraidon Ultimate Mode':awake('pulse',[.6,.4,1],[1,.9,.4],'Hadron Engine'),
}
export const SWAP=.52
/** How strongly the body turns into light: full while the new form takes the place of the old one. */
export const glowAt=(p:number)=>ramp(p,.12,.36)*(1-ramp(p,.62,.8))

/** What the stage has to know about a pet that changes. `p` runs 0..1 and the body is swapped at SWAP. */
export type Scene=Stage&{at:Vec3;foot:Vec3;size:number;p:number;age:number;seed:number;host?:Vec3;hostSize?:number;back:boolean}

const orbit=(o:Vec3,r:number,a:number,h=0,tilt=0):Vec3=>[o[0]+cos(a)*r,o[1]+h+sin(a)*r*tilt,o[2]+sin(a)*r]
/** Streams of light that wind in from all around. */
function inflow(s:Scene,color:(i:number)=>Vec3,count:number,q:number,far=3.2){
  if(q<=0)return
  for(let i=0;i<count;i++){const t=(s.age*.75+i/count)%1,a=i*2.4+t*2.6,r=(1-t)*far*s.size+.2,o=orbit(s.at,r,a,(1-t)*sin(i*3.7)*1.7*s.size),n=orbit(s.at,r*.76,a+.34,(1-t)*sin(i*3.7)*1.5*s.size);s.vfx.pipe(o,n,.075*s.size,color(i),q*sin(t*PI),PIPE.streak);if(i%3===0)s.vfx.ball(n,.09*s.size,color(i),q*sin(t*PI))}
}
/** The cocoon breaks: flat panes of glass fly outwards, turning, and fall out of the air. */
function shatter(s:Scene,color:(i:number)=>Vec3,q:number,count=16,glow=.7){
  if(q<=0||q>=1)return
  const n=Math.ceil(count*1.6)
  for(let i=0;i<n;i++){
    const y=1-2*(i+.5)/n,h=Math.sqrt(1-y*y),a=i*2.4+s.seed,r=s.size*(1.2+(2.6+1.3*sin(i*5.3))*(1-(1-q)**2.6)),big=.75+.5*sin(i*3.7)**2
    s.vfx.gem(add(s.at,[cos(a)*h*r,y*r*.85-q*q*1.7*s.size,sin(a)*h*r]),[cos(a+q*4),sin(i+q*5),sin(a+q*3.4)],.62*big*s.size*(1-q*q),.3*big*s.size*(1-q*q),i%3?color(i):WHITE,glow,1-q*q,.12)
  }
}
/**
 * Space around the body gives way. It cracks like a pane of glass while the power builds up; when the new form comes the pane bursts,
 * another sky stands open behind the body with gashes running off it, and then it all mends.
 */
function fracture(s:Scene,color:Vec3,{power=1,gashes=2}:{power?:number;gashes?:number}={}){
  const {vfx,p,at,foot,size}=s,{eye}=vfx,crack=ramp(p,.05,.44),mend=1-ramp(p,.76,.96),open=ramp(p,.4,.55)*(1-ramp(p,.72,.9)),r=size*power
  if(crack<=0||mend<=0)return
  const behind=add(add(at,eye,-1.35*size),UP,.85*size),floor:[number,number]=[foot[1]-.1*size,1.3*size],pale=mix(color,WHITE,.55)
  vfx.card(behind,3.5*r,pale,.95*crack*mend,CARD.shatter,{t:.15+.95*crack,seed:s.seed,floor})
  vfx.card(add(foot,UP,.04),2.7*r,pale,.7*crack*mend,CARD.shatter,{flat:true,t:.1+crack,seed:s.seed+7})
  if(open>0){
    vfx.card(behind,(1.2+1.75*open)*r,color,Math.min(1,open*3),CARD.hole,{seed:s.seed+3,floor})
    for(let i=0;i<gashes;i++)vfx.card(add(behind,eye,.1*size*(i+1)),3.7*r,i&1?pale:color,Math.min(1,open*3),CARD.rent,{spin:.72-i*1.35+.4*sin(s.seed),t:(.85-.2*i)*open,seed:s.seed+i*5,floor})
  }
  // The last pane is the one before the body. It breaks when the new form steps through.
  const front=ramp(p,.2,.46)*(1-ramp(p,.52,.57));if(front>0)vfx.card(add(at,eye,1.25*size),2.1*r,WHITE,.6*front,CARD.shatter,{t:.2+.8*front,seed:s.seed+11})
  const snap=1-Math.abs(p-SWAP)/.05;if(snap>0)vfx.card(add(at,eye,.6*size),3.4*r,WHITE,snap*.9,CARD.star,{spin:s.seed})
}
/** The mark that lights up above the new form. */
function mark(s:Scene,style:number,color:Vec3,size=1){
  const q=ramp(s.p,.6,.68)*(1-ramp(s.p,.9,1)),at=add(s.at,UP,(1.75+.12*sin(s.age*3))*s.size)
  s.vfx.card(at,.95*s.size*size*(1.6-.6*ramp(s.p,.6,.68)),color,q,style);s.vfx.card(at,1.7*s.size*size,color,q*.5,CARD.glow)
}
function boom(s:Scene,color:Vec3){
  const q=clamp((s.p-.6)/.28)
  if(q<=0||q>=1)return
  s.vfx.ball(s.at,s.size*(1.2+3.2*q),color,1-q,BALL.dome);s.vfx.card(s.at,s.size*(2+2.6*q),color,(1-q)**2,CARD.star,{spin:s.seed})
  for(let i=0;i<2;i++)s.vfx.card(add(s.foot,UP,.05),s.size*(.8+(3.4+i)*q),i?WHITE:color,1-q,CARD.ring,{flat:true})
  if(q<.4)for(let i=0;i<4;i++){const a=s.random()*PI*2,u=s.random()*2-.6;s.spark(s.at,[cos(a)*5*s.size,u*4*s.size,sin(a)*5*s.size],i&1?WHITE:color,.2*s.size,.8,-3)}
}
const quake=(s:Scene,color:Vec3,q:number,r=2.6)=>s.vfx.card(s.foot,r*s.size,color,q,CARD.crack,{flat:true,t:ramp(s.p,.05,.35),seed:s.seed})

/** Draws one moment of a transformation. */
export function perform(s:Scene,change:Change){
  const {vfx,p,size,at,foot,age}=s,{color}=change,build=ramp(p,.02,.24)*(1-ramp(p,.52,.66)),wrap=ramp(p,.2,.4)*(1-ramp(p,.6,.64)),out=clamp((p-.6)/.32)
  if(s.back)return calm(s,color)
  if(change.rite==='gene')fracture(s,color,{power:.62,gashes:1})
  else fracture(s,color,change.rite==='space'?{power:1.1,gashes:2}:{gashes:change.rite==='shadow'||change.rite==='burst'||change.rite==='galar'?3:2})
  boom(s,color)
  switch(change.rite){
    case 'mega':case 'cells':
      // Rays of every colour meet, close into a sphere of light, and the sphere breaks open.
      if(change.rite==='cells'){
        for(let i=0;i<16;i++){const t=clamp(p*2.2-i*.03),a=i*2.4+s.seed,o=orbit(foot,(1-t)*3.6*size+.3,a),y=t*1.4*size*(i%3)/2;if(p<.55)vfx.ball([o[0],s.ground(o[0],o[2])+.15+y,o[2]],.15*size,i%5?color:[1,.35,.3],ramp(p,0,.08),BALL.orb)}
        vfx.card(foot,2.4*size,color,build,CARD.seal,{flat:true})
      }
      inflow(s,change.rite==='mega'?i=>hue(i/12):i=>i%4?color:WHITE,14,build)
      vfx.ball(at,1.5*size,color,wrap,BALL.cells,1,change.rite==='mega'?1:.15);vfx.ball(at,1.62*size,WHITE,wrap*.8,BALL.dome)
      shatter(s,change.rite==='mega'?i=>hue(i/16):()=>color,out);mark(s,CARD.mega,WHITE);break
    case 'magma':
      // The land splits, magma climbs, and the sign of the earth burns.
      quake(s,color,build+.6*(1-ramp(p,.75,1))*ramp(p,.4,.5));inflow(s,i=>i&1?gold:color,10,build)
      for(let i=0;i<7;i++){const o=orbit(foot,1.5*size,i*.9+age*.7);vfx.pipe([o[0],s.ground(o[0],o[2]),o[2]],add(o,UP,(1.7+1.5*wrap+.3*sin(age*9+i))*size),.42*size,color,build,PIPE.fire,i)}
      vfx.pipe(add(foot,UP,-.2),add(foot,UP,4.4*size*wrap+.05),1.75*size,color,wrap,PIPE.funnel,s.seed);vfx.ball(at,1.45*size,[1,.45,.1],wrap,BALL.shell,1,s.seed)
      shatter(s,i=>i&1?[.35,.12,.08]:color,out,18,.45);mark(s,CARD.omega,[1,.45,.12]);break
    case 'tide':
      for(let i=0;i<4;i++){const q=(age*.55+i/4)%1;vfx.card(add(foot,UP,.12),(3.4-2.4*q)*size,[.6,.9,1],build*q,CARD.ring,{flat:true})}
      inflow(s,i=>i&1?[.6,.9,1]:color,12,build)
      vfx.pipe(add(foot,UP,-.2),add(foot,UP,4.2*size*wrap+.05),1.8*size,color,wrap,PIPE.funnel,s.seed);vfx.ball(at,1.45*size,[.2,.6,1],wrap,BALL.shell,1,s.seed)
      if(out>0)for(let i=0;i<3;i++){const a=s.random()*PI*2;s.spark(at,[cos(a)*4*size,(2+s.random()*3)*size*(1-out),sin(a)*4*size],[.7,.93,1],.24*size,.9,-7)}
      mark(s,CARD.alpha,[.3,.7,1]);break
    case 'delta':
      // Meteor light falls into the serpent and a strong wind answers.
      for(let i=0;i<9;i++){const t=(age*.8+i/9)%1,a=i*2.4,o=add(at,[cos(a)*(1-t)*3*size,(1-t)*5*size,sin(a)*(1-t)*3*size]);vfx.gem(o,add(at,o,-1),.4*size,.13*size,i%3?[1,.6,.85]:hue(i/9),.8,build);vfx.pipe(add(o,unit(add(o,at,-1)),1.1*size),o,.05*size,[.7,1,.8],build*.8)}
      for(let i=0;i<4;i++)vfx.card(add(at,UP,(i-1.5)*.7*size),(1.9+.3*sin(age*4+i))*size,i&1?WHITE:color,max(build,wrap)*.9,CARD.ring,{flat:true,spin:age*5})
      vfx.ball(at,1.5*size,color,wrap,BALL.shell,1,s.seed);shatter(s,i=>i&1?gold:color,out,18);mark(s,CARD.delta,[.4,1,.6]);break
    case 'time':
      // Time turns back around the Adamant Crystal.
      vfx.card(foot,2.8*size,color,max(build,wrap),CARD.clock,{flat:true});vfx.card(at,2*size,color,max(build,wrap)*.8,CARD.clock)
      for(let i=0;i<8;i++){const a=i*.785-age*2.2,o=orbit(at,(2.2-1*wrap)*size,a,.5*sin(i*2)*size);vfx.gem(o,UP,.7*size,.2*size,[.45,.85,1],.7,max(build,wrap))}
      vfx.ball(at,1.45*size,color,wrap,BALL.shell,1,s.seed);shatter(s,()=>[.5,.85,1],out,18);break
    case 'space':
      // Space tears open around the Lustrous Globe.
      for(let i=0;i<2;i++)vfx.wound(orbit(at,2.3*size,i*PI+s.seed,(.7+.4*sin(i*2.1))*size),.95*size,color,ramp(p,.04+.05*i,.3+.05*i)*(1-ramp(p,.7,.86)),{spin:.6+i*.9,seed:i*4,floor:[foot[1],.8*size]})
      for(let i=0;i<8;i++)vfx.ball(orbit(at,(2.1-.9*wrap)*size,i*.785+age*2.4,.5*sin(i+age*2)*size),.18*size,[1,.8,.93],max(build,wrap))
      vfx.ball(at,1.45*size,color,wrap,BALL.shell,1,s.seed);shatter(s,i=>i&1?WHITE:[1,.6,.9],out,18);break
    case 'shadow':
      // The Distortion World opens below and swallows Giratina, which rises again without legs.
      vfx.card(add(foot,UP,.03),(2.7-.7*ramp(p,.7,1))*size,color,ramp(p,.02,.2)*(1-ramp(p,.8,1)),CARD.portal,{flat:true})
      for(let i=0;i<9;i++){const a=i*.7+age*.9,o=orbit(foot,2*size,a),h=(1.1+1.1*wrap+.3*sin(age*5+i*2))*size;vfx.tendril(o,add(mix(o,at,.35),UP,h),.17*size,i%3?[.42,.06,.24]:color,max(build,wrap),PIPE.dark,i)}
      vfx.ball(at,1.5*size,color,wrap,BALL.dark,1,s.seed);for(let i=0;i<6;i++)vfx.gem(orbit(at,1.9*size,i*1.05-age*1.8,.3*sin(i)*size),UP,.5*size,.16*size,gold,.6,max(build,wrap))
      shatter(s,i=>i%3?[.3,.05,.16]:gold,out,18,.3);break
    case 'gene':
      // Living matter flows from one shape into the next under an aurora.
      for(let i=0;i<9;i++){const a=i*.7+s.seed,o=orbit(foot,(1.5+.3*sin(age*3+i))*size,a);vfx.pipe(o,add(o,UP,3.6*size),.32*size,i%3?color:hue(i/9+age*.3),max(build,wrap)*.8,PIPE.column,i)}
      vfx.ball(at,(.9+.25*sin(age*17))*size,color,max(build,wrap)*.9,BALL.shell,1+.25*sin(age*13),s.seed);for(let i=0;i<4;i++)vfx.ball(orbit(at,(.7+.3*sin(age*9+i))*size,i*1.57+age*5,0,.7),.24*size,i&1?[1,.5,.3]:[.3,.85,.8],max(build,wrap));break
    case 'splice':case 'eclipse':{
      // Beams take hold of the partner, turn it into light and pull it in.
      const dark=change.rite==='eclipse',host=s.host,hold=ramp(p,.02,.12)*(1-ramp(p,.44,.5))
      if(host){
        const pull=ramp(p,.24,.5),h=s.hostSize??size
        for(let i=0;i<5;i++){const [u,v]=around(unit(add(host,at,-1))),a=i*1.26+age*3,b=add(add(host,u,cos(a)*.8*h*(1-pull)),v,sin(a)*.8*h*(1-pull));vfx.pipe(at,mix(at,b,ramp(p,.02,.14)),.09*size,dark?[.12,.05,.2]:[.7,.92,1],hold,dark?PIPE.dark:PIPE.coil,i)}
        vfx.ball(host,(1.35-1*pull)*h,color,hold,dark?BALL.dark:BALL.shell,1,s.seed);vfx.ball(host,.45*h,WHITE,ramp(p,.2,.3)*hold);vfx.card(host,2.2*h*(1-.6*pull),color,hold*.7,CARD.star,{spin:age})
      }
      const q=ramp(p,.34,.46)*(1-ramp(p,.6,.64));vfx.ball(at,1.5*size,color,q,dark?BALL.dark:BALL.shell,1,s.seed);if(!dark)vfx.ball(at,1.62*size,[.75,.95,1],q,BALL.prism)
      for(let i=0;i<12;i++){const a=i*.524+s.seed,o=orbit(foot,1.4*size,a);vfx.gem(o,[-cos(a)*.35,1,-sin(a)*.35],2.4*size*q+.001,.3*size,dark?[.1,.07,.16]:[.7,.94,1],dark?.08:.4,q)}
      shatter(s,i=>dark?(i&1?[.12,.08,.18]:color):i&1?[.75,.95,1]:color,out,20,dark?.2:.6);if(!dark)mark(s,CARD.flake,color);break
    }
    case 'burst':{
      // The black prism cracks and the light it had stolen pours out.
      const q=ramp(p,.05,.3)*(1-ramp(p,.6,.64));vfx.ball(at,1.5*size,gold,q,BALL.dark,1,s.seed);for(let i=0;i<10;i++){const a=i*2.4,y=sin(i*1.9),d:Vec3=[cos(a),y,sin(a)];vfx.pipe(at,add(at,unit(d),(1+3.6*ramp(p,.2+.025*i,.5))*size),.13*size*ramp(p,.2+.025*i,.3+.025*i),i%3?gold:hue(i/10),(1-ramp(p,.62,.75))*ramp(p,.18,.26))}
      vfx.card(at,(1.6+3*ramp(p,.4,.62))*size,gold,ramp(p,.2,.5)*(1-ramp(p,.8,1)),CARD.star,{spin:age*.6});shatter(s,i=>i%3?[.12,.1,.16]:gold,out,22,.35)
      for(let i=0;i<8;i++){const a=i*.785+age;vfx.gem(orbit(at,(2+out)*size,a,.4*sin(i*2)*size),UP,.6*size,.16*size,hue(i/8),.8,ramp(p,.62,.72)*(1-ramp(p,.85,1)))}
      break
    }
    case 'ancient':
      // The sun of an ancient age beats in the ground, and feathers of light gather into a crest.
      for(let i=0;i<4;i++){const q=(age*.6+i/4)%1;vfx.card(add(foot,UP,.05),(.5+2.9*q)*size,i&1?gold:color,max(build,wrap)*(1-q),CARD.ring,{flat:true})}
      quake(s,color,build*.7,2.1);vfx.card(at,(1.7+1.1*wrap)*size,gold,max(build,wrap)*.8,CARD.star,{spin:age*.4})
      for(let i=0;i<14;i++){const t=(age*.5+i/14)%1,o=orbit(at,((1-t)*2.6+.5)*size,i*2.4+t*2.4,(t*1.6-1)*size);vfx.card(o,.3*size,i%3?color:[.5,.45,1],max(build,wrap)*sin(t*PI),CARD.feather,{spin:i+age})}
      vfx.pipe(foot,add(foot,UP,4.6*size*wrap+.05),1.2*size,gold,wrap*.8,PIPE.column);vfx.ball(at,1.45*size,color,wrap,BALL.shell,1,s.seed)
      shatter(s,i=>i%3?color:gold,out,18);break
    case 'future':
      // A machine of the future starts: a net of light closes around it, line by line, and current runs through.
      vfx.card(foot,2.4*size,color,max(build,wrap),CARD.hex,{flat:true,spin:age*.3})
      for(let i=0;i<16;i++){const t=(age*.55+i/16)%1,o=orbit(at,(1.9-.5*wrap)*size,i*2.4+age*.5,(t*3-1.5)*size);vfx.card(o,.16*size,i%4?color:[1,.92,.4],max(build,wrap)*sin(t*PI),i&1?CARD.plate:CARD.hex)}
      vfx.ball(at,1.5*size,color,wrap,BALL.cells,1,.35);vfx.ball(at,1.62*size,[.75,.85,1],wrap*.8,BALL.dome)
      for(let i=0;i<3;i++)if(floor(age*7+i)%3===0)vfx.bolt(at,orbit(at,2.2*size,i*2.1+age,.8*sin(i*3)*size),.05*size,i&1?[1,.92,.45]:[.7,.6,1],i,max(build,wrap))
      shatter(s,i=>i%3?color:[1,.92,.45],out,18,.8);break
    case 'galar':{
      // Galar particles from the whole region feed the core; the storm carries it into the sky.
      quake(s,color,max(build,wrap),2.2);inflow(s,i=>i&1?color:[.7,.2,1],18,max(build,wrap),4)
      vfx.pipe(add(foot,UP,-.2),add(foot,UP,(1+4.6*ramp(p,.1,.5))*size),2*size,color,max(build,wrap),PIPE.funnel,s.seed);vfx.ball(at,1.5*size,color,wrap,BALL.dark,1,s.seed)
      for(let i=0;i<5;i++)if(floor(age*8+i)%2)vfx.bolt(at,orbit(at,2.6*size,i*1.26+age,.8*sin(i*3)*size),.07*size,i&1?[1,.35,.6]:[.8,.4,1],i,max(build,wrap))
      shatter(s,i=>i&1?color:[.2,.05,.25],out,20,.4)
    }
  }
}
/** The way back is quiet: the power leaves as drifting lights. */
function calm(s:Scene,color:Vec3){
  const {vfx,p,size,at,age}=s,q=ramp(p,.1,.4)*(1-ramp(p,.65,.95))
  vfx.card(add(at,vfx.eye,-1.2*size),2.6*size,mix(color,WHITE,.5),q*.8,CARD.shatter,{t:.2+.8*q,seed:s.seed})
  vfx.ball(at,1.4*size,color,q*.9,BALL.shell,1,s.seed);vfx.card(at,2.6*size,color,q*.7,CARD.glow)
  for(let i=0;i<14;i++){const t=(age*.45+i/14)%1,a=i*2.4;vfx.ball(orbit(at,(.6+1.6*t)*size,a,(t*2.4-.4)*size),.1*size*(1-t),i%3?color:WHITE,q)}
}
/** An awakening: a short ceremony, then an aura that stays for a while. `p` covers both; the ceremony ends at .22. */
export function awaken(s:Scene,a:Awakening){
  const {vfx,p,size,at,foot,age}=s,{color,accent,style}=a,rise=ramp(p,.01,.08)*(1-ramp(p,.17,.24)),aura=ramp(p,.12,.2)*(1-ramp(p,.9,1)),both=max(rise,aura*.75),flash=clamp((p-.13)/.09)
  if(flash>0&&flash<1){vfx.ball(at,size*(1+3*flash),color,1-flash,BALL.dome);vfx.card(foot,size*(1+3.4*flash),accent,1-flash,CARD.ring,{flat:true});vfx.card(at,size*3,color,(1-flash)**2,CARD.star)}
  inflow(s,i=>i&1?color:accent,10,rise,2.6)
  vfx.ball(at,1.3*size,color,aura*.38,BALL.dome)
  if(aura>.2&&s.random()<.5){const w=s.random()*PI*2;s.spark(orbit(at,size*(.4+.6*s.random()),w,(s.random()-.6)*size),[0,.9+s.random(),0],s.random()<.5?color:accent,.13*size,.9)}
  const ring=(n:number,r:number,draw:(o:Vec3,i:number)=>void,speed=1.2,h=0)=>{for(let i=0;i<n;i++)draw(orbit(at,r*size,i/n*PI*2+age*speed,h*size,.18),i)}
  switch(style){
    case 'mega':vfx.ball(at,1.4*size,color,rise,BALL.cells,1,1);vfx.card(add(at,UP,1.4*size),.75*size,WHITE,rise,CARD.mega);break
    case 'wind':for(let i=0;i<4;i++)vfx.card(add(at,UP,(i-1.5)*.55*size),(1.5+.2*sin(age*3+i))*size,i&1?accent:color,both*.75,CARD.ring,{flat:true,spin:age*4});vfx.pipe(foot,add(foot,UP,4*size),1.6*size,color,rise,PIPE.funnel,s.seed);break
    case 'rainbow':for(let i=0;i<7;i++)vfx.pipe(orbit(at,1.5*size,i*.45+age,.2*size),orbit(at,1.5*size,i*.45+.42+age,.5*size),.09*size,hue(i/7),both);for(let i=0;i<6;i++){const o=orbit(foot,1.3*size,i*1.05);vfx.pipe(o,add(o,UP,2.4*size),.3*size,hue(i/6),rise,PIPE.fire,i)}break
    // One plate for every type circles the first of them all.
    case 'plates':ring(17,1.75,(o,i)=>vfx.gem(o,UP,.42*size,.15*size,hue(i/17),.75,both,.4),.8);vfx.card(at,1.9*size,color,rise,CARD.seal);vfx.pipe(foot,add(foot,UP,6*size),.9*size,color,rise,PIPE.column);break
    case 'seal':ring(7,1.5,(o,i)=>vfx.gem(o,UP,.34*size,.16*size,i<3?[1,.4,.35]:i<5?[.4,.7,1]:[.6,.65,.7],.9,both),.9);vfx.card(foot,2.3*size,color,rise,CARD.crack,{flat:true,t:1,seed:s.seed});break
    case 'magma':vfx.card(foot,1.9*size,color,both,CARD.crack,{flat:true,t:1,seed:s.seed});ring(6,1.3,(o,i)=>vfx.pipe([o[0],foot[1],o[2]],[o[0],foot[1]+(.7+1.3*rise)*size,o[2]],.24*size,color,both,PIPE.fire,i),.4);break
    case 'flame':ring(8,1.25,(o,i)=>vfx.pipe(o,add(o,UP,(.8+1.1*rise)*size),.3*size,i&1?accent:color,both*.9,PIPE.fire,i),1.5,-.5);break
    case 'bolt':for(let i=0;i<4;i++)if(floor(age*9+i)%3)vfx.bolt(orbit(at,.35*size,i*1.6+age),orbit(at,1.6*size,i*1.6+age+.7,.5*sin(i*4)*size),.05*size,i&1?accent:color,i,both);break
    case 'life':ring(8,1.2,(o,i)=>vfx.ball(o,.13*size,hue(i/8),both),1,.9);vfx.card(foot,2.2*size,color,rise,CARD.seal,{flat:true});vfx.card(add(at,UP,1*size),1.8*size,accent,both*.5,CARD.star,{spin:age*.5});break
    case 'ruin':vfx.ball(at,1.4*size,color,rise*.8,BALL.dark,1,s.seed);ring(6,1.5,(o,i)=>vfx.tendril(o,add(mix(o,at,.5),UP,.8*size),.1*size,color,both,PIPE.dark,i),1.6);break
    case 'rings':for(let i=0;i<3;i++)vfx.card(orbit(at,1.6*size,i*2.1+age*.9,.4*size),.6*size,color,both,CARD.portal),vfx.card(orbit(at,1.6*size,i*2.1+age*.9,.4*size),.68*size,color,both,CARD.ring);break
    case 'sun':vfx.card(at,(2+.15*sin(age*4))*size,color,both*.75,CARD.star,{spin:age*.5});ring(8,1.5,(o,i)=>vfx.pipe(o,add(o,add(o,at,-1),.35),.07*size,color,both,PIPE.beam,i),.6);break
    case 'moon':vfx.ball(add(at,UP,1.5*size),.5*size,accent,both);vfx.card(add(at,UP,1.5*size),1.2*size,color,both*.7,CARD.glow);ring(9,1.6,(o,i)=>vfx.ball(o,.07*size,i&1?color:accent,both*(.5+.5*sin(age*5+i))),.5);break
    case 'crown':vfx.pipe(foot,add(foot,UP,5*size),.8*size,accent,rise,PIPE.column);vfx.card(add(at,UP,1.4*size),.7*size,color,rise,color[0]>.8?CARD.shield:CARD.blade,{spin:PI/2});ring(6,1.35,(o,i)=>vfx.gem(o,UP,.5*size,.1*size,i&1?color:accent,.8,both),1.4);break
    case 'steed':vfx.card(foot,2.1*size,color,both*.8,color[0]>.58&&color[1]>.8?CARD.flake:CARD.portal,{flat:true,spin:age*.4});ring(7,1.3,(o,i)=>vfx.ball(o,.11*size,i&1?color:accent,both),1.8);break
    case 'pulse':for(let i=0;i<3;i++){const q=(age*.7+i/3)%1;vfx.card(foot,(.5+2.6*q)*size,i&1?accent:color,both*(1-q),CARD.ring,{flat:true})}vfx.card(foot,1.7*size,color,both*.7,CARD.seal,{flat:true})
  }
}
