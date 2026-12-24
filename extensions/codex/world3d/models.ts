import {Builder,hex,type Color} from './geometry'
import type {Vec3} from './gl'

const ink=hex('#262136'),ivory=hex('#fff9e9'),gold=hex('#ffe281'),ice=hex('#96e8ff')
const sides=[-1,1]
function stripe(b:Builder,points:Vec3[],color:Color,r=.046){
  for(let i=1;i<points.length;i++)b.tube(points[i-1],points[i],r,r,color,7,.87)
}

// Join transverse sections into a closed hull. Each section gives z, centre
// height, half-width and half-height. Power below 1 produces flatter plates.
type Section=[number,number,number,number]
export function hull(b:Builder,rows:Section[],top:Color,bottom=top,power=1,side=0,glow=.14){
  const n=24,curve=(v:number)=>Math.sign(v)*Math.pow(Math.abs(v),power)
  const at=([z,y,w,h]:Section,j:number):Vec3=>{
    const a=j*2*Math.PI/n,x=w*curve(Math.sin(a)),v=y+h*curve(Math.cos(a))
    return side?[side*z,v,x]:[x,v,z]
  }
  const mid=([z,y]:Section):Vec3=>side?[side*z,y,0]:[0,y,z]
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],c=rows[i]
    for(let j=0;j<n;j++){
      const color=j>=n/4&&j<n*3/4?bottom:top
      b.quad(at(a,j),at(a,j+1),at(c,j+1),at(c,j),color,mid(a),glow)
      if(i===1)b.triangle(at(a,j),at(a,j+1),mid(a),color,mid(c),glow)
      if(i===rows.length-1)b.triangle(at(c,j),at(c,j+1),mid(c),color,mid(a),glow)
    }
  }
}

// A tapered solid blade along an arbitrary path, with independent horizontal and vertical widths.
type Knot=[number,number,number,number,number]
export function blade(b:Builder,s:number,path:Knot[],color:Color,glow=.14){
  const rings=path.map(([x,y,z,w,h],i)=>{
    const a=path[Math.max(0,i-1)],c=path[Math.min(path.length-1,i+1)]
    const dx=c[0]-a[0],dz=c[2]-a[2],length=Math.hypot(dx,dz)||1
    return Array.from({length:8},(_,j):Vec3=>{
      const t=j*Math.PI/4,r=Math.sin(t)*w/length
      return [s*(x+dz*r),y+h*Math.cos(t),z-dx*r]
    })
  })
  for(let i=1;i<rings.length;i++){
    const a=rings[i-1],c=rings[i],[x,y,z]=path[i-1]
    for(let j=0;j<8;j++){
      const k=(j+1)%8
      b.quad(a[j],a[k],c[k],c[j],color,[s*x,y,z],glow)
      const [u,v,w]=path[i]
      if(i===1)b.triangle(a[j],a[k],[s*x,y,z],color,[s*u,v,w],glow)
      if(i===rings.length-1)b.triangle(c[j],c[k],[s*u,v,w],color,[s*x,y,z],glow)
    }
  }
}


export const views=[{yaw:-1.08,pitch:.16},{yaw:.88,pitch:.715}]

// Sections normal to the limb's vertical axis. Sweep a single continuous
// surface from shoulder to palm or hip to heel, leaving room for the claws.
type Limb=[number,number,number,number,number]
function limb(b:Builder,s:number,rows:Limb[],outer:Color,inner:Color){
  const n=20
  const at=([x,y,z,w,h]:Limb,i:number):Vec3=>[s*(x+w*Math.cos(i*2*Math.PI/n)),y,z+h*Math.sin(i*2*Math.PI/n)]
  const center=([x,y,z]:Limb):Vec3=>[s*x,y,z]
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],d=rows[i]
    for(let j=0;j<n;j++){
      const color=j>=6&&j<15?inner:outer
      b.quad(at(a,j),at(a,j+1),at(d,j+1),at(d,j),color,center(a))
      if(i===1)b.triangle(at(a,j),at(a,j+1),center(a),color,center(d))
      if(i===rows.length-1)b.triangle(at(d,j),at(d,j+1),center(d),color,center(a))
    }
  }
}

export function groudon(){
  const b=new Builder(undefined,0),red=hex('#ce364a'),edge=hex('#ea4b58'),rock=hex('#383443'),claw=hex('#c5bcc0')
  b.slot=11
  // Raised arch with a continuous belly and overlapping armour over the spine.
  hull(b,[[-1.25,1.09,.57,.52],[-.87,1.17,.86,.77],[-.42,1.35,.98,1.02],
    [0,1.56,1,1.24],[.45,1.83,.98,1.37],[.86,2.13,.92,1.26],
    [1.23,2.47,.84,1.01],[1.6,2.74,.72,.76],[1.95,2.87,.51,.52]],red,rock,.88)
  for(const s of sides){
    for(const [z,y,w] of [[-1,1.54,.75],[-.56,1.94,.83],[-.14,2.33,.85],[.32,2.68,.8],[.84,2.87,.8],[1.32,2.96,.75]]){
      b.tube([s*w*.88,y,z],[s*(w+.43),y+.04,z-.48],.157,.006,ink,9)
    }
  }
  b.slot=1
  hull(b,[[1.21,2.96,.55,.49],[1.64,3,.76,.55],[2,2.98,.74,.5],[2.46,2.91,.57,.34],[2.82,2.76,.27,.115],[2.94,2.68,.05,.025]],red,ink,.72)
  hull(b,[[1.56,2.67,.54,.21],[2.09,2.62,.62,.18],[2.52,2.58,.43,.09],[2.82,2.62,.14,.05]],ink,ink,.7)
  for(const s of sides){
    // Four swept crests, a separate brow and an inset iris under each brow.
    for(let i=0;i<2;i++){
      const x=.155+i*.31
      blade(b,s,[[x+.04,3.88-i*.09,1.5-i*.17,.009,.01],
        [x+.03,3.53-i*.085,1.7-i*.09,.174,.205],[x,3.35-i*.08,2.14,.175,.163],
        [x*.75,3.12-i*.05,2.55,.122,.094],[x*.15,2.69,2.94,.017,.021]],i?red:edge)
    }
    blade(b,s,[[.35,2.88,2.69,.016,.02],[.57,3.08,2.4,.123,.082],[.68,3.23,1.96,.147,.118],[.81,3.44,1.28,.01,.01]],red)
    stripe(b,[[s*.087,2.78,2.873],[s*.211,3.14,2.525],[s*.286,3.426,2.14],[s*.33,3.615,1.698]],hex('#ffae44'),.031)
    b.ellipsoid([s*.614,2.953,2.282],[.137,.153,.234],ink,2)
    b.slot=12
    b.ellipsoid([s*.685,2.955,2.34],[.105,.098,.154],gold,2,.9)
    b.ellipsoid([s*.771,2.961,2.388],[.044,.076,.048],hex('#842337'),1,.67)
    b.ellipsoid([s*.807,2.99,2.412],[.022,.027,.025],ivory,1,1)
    b.slot=1
    b.tube([s*.71,2.93,1.89],[s*1.15,2.99,1.22],.156,.005,ink,9)
    limb(b,s,[[.66,3.06,1.87,.09,.2],[.7,2.79,1.83,.108,.188],[.66,2.12,1.87,.071,.11]],red,red)
    for(let i=0;i<4;i++)b.tube([s*(.55-i*.104),2.63,2.13+i*.178],[s*(.56-i*.104),2.46+i*.021,2.18+i*.178],.081,0,claw,6)
  }
  b.slot=2
  b.ellipsoid([0,2.51,2.06],[.424,.108,.42],hex('#a53c54'))
  hull(b,[[1.61,2.5,.45,.14],[1.96,2.385,.54,.21],[2.28,2.369,.41,.19],[2.5,2.43,.23,.105]],rock,red,.74)
  for(const s of sides){
    b.slot=s<0?3:4
    limb(b,s,[[.91,2.75,.93,.165,.15],[.975,2.61,.95,.365,.384],[1.035,2.37,1,.421,.46],
      [1.173,2.12,1.04,.417,.411],[1.261,1.9,1.12,.469,.486],[1.29,1.62,1.25,.486,.544],
      [1.31,1.32,1.365,.43,.465],[1.31,1.19,1.405,.31,.31]],red,rock)
    b.tube([s*1.52,1.84,.97],[s*1.92,1.92,.58],.146,.006,ink,8)
    for(let j=-1;j<=1;j++){
      const x=1.3+j*.258
      limb(b,s,[[x,1.427,1.596,.097,.143],[x,1.28,1.677,.15,.184],
        [x,1.073,1.74,.14,.144],[x,.866,1.843,.091,.093],
        [x-.023,.66+.066*Math.abs(j),2.039,.008,.008]],claw,claw)
    }
    b.tube([s*.976,1.58,1.47],[s*.823,1.04,1.95],.152,.008,claw,9)
    b.slot=s<0?6:7
    limb(b,s,[[.67,1.675,-.21,.272,.32],[.772,1.53,-.17,.453,.537],[.843,1.29,-.12,.535,.64],
      [.87,1,-.09,.562,.671],[.877,.69,-.067,.494,.584],[.86,.38,.034,.445,.542],[.86,.14,.114,.44,.543],[.86,.045,.093,.39,.452]],red,hex('#91273e'))
    for(let j=-1;j<=1;j++){
      const x=.86+j*.282
      blade(b,s,[[x,.254,.386,.169,.167],[x,.216,.565,.173,.19],[x+j*.039,.146,.708,.13,.125],[x+j*.08,.035,.898-Math.abs(j)*.093,.004,.008]],claw)
    }
  }
  b.slot=5
  hull(b,[[-.65,1.15,.83,.753],[-1.26,1.02,.845,.616],[-1.9,1,.855,.527],[-2.43,1.12,.894,.48],
    [-2.94,1.37,.922,.376],[-3.29,1.544,.91,.289],[-3.54,1.66,.874,.156]],red,rock,.76)
  for(const s of sides){
    for(const [z,y] of [[-1.57,1.02],[-2.31,1.17],[-3.05,1.44]]){
      b.tube([s*.78,y,z+.2],[s*1.24,y+.24,z-.51],.168,.008,ink,9)
    }
    for(const x of [.225,.667]){
      blade(b,s,[[x,1.57,-3.09,.246,.195],[x*1.08,1.76,-3.47,.222,.215],[x*1.22,2.01,-3.71,.136,.223],[x*1.29,2.484,-3.815,.013,.016]],red)
    }
  }
  return b.smooth()
}
export function kyogre(){
  const b=new Builder(undefined,.012),blue=hex('#253f9b'),navy=hex('#172962'),sky=hex('#49c2f6')
  hull(b,[[-1.96,.15,.17,.18],[-1.5,.09,.49,.43],[-.92,.02,.79,.59],[-.16,0,1,.72],[.52,0,1.05,.74],[.84,0,.97,.64]],blue,ivory)
  blade(b,1,[[0,.46,-.36,.145,.12],[0,.8,-.75,.13,.32],[0,1.12,-1.08,.04,.12],[0,1.3,-1.11,.004,.004]],navy)
  for(const s of sides){
    b.slot=0
    stripe(b,[[s*.65,.54,.55],[s*.59,.59,-.16],[s*.39,.53,-.96],[s*.2,.48,-1.5],[0,.32,-1.99]],ice,.043)
    stripe(b,[[s*.98,.14,-.04],[s*.77,.16,-.88],[s*.5,.23,-1.4]],sky,.055)
    for(let i=0;i<3;i++)b.ellipsoid([s*(.92-i*.092),-.03,-.42-i*.27],[.057,.205,.089],ice,1,.77)
  }
  b.slot=1
  hull(b,[[.19,0,1,.71],[.79,.01,1.06,.76],[1.35,.01,.99,.67],[1.87,-.04,.8,.49],[2.19,-.08,.55,.3],[2.35,-.13,.24,.14],[2.39,-.15,.05,.09]],blue,navy)
  b.slot=2
  hull(b,[[.55,-.24,.87,.4],[1.22,-.29,.93,.39],[1.85,-.31,.77,.28],[2.2,-.28,.49,.16],[2.36,-.22,.16,.072]],ivory,ivory)
  b.slot=0
  stripe(b,[[0,.6,-.89],[0,.72,-.16],[0,.74,.32]],ice,.052)
  b.slot=1
  stripe(b,[[0,.74,.32],[0,.77,.84],[0,.68,1.36],[0,.46,1.85]],ice,.052)
  for(const s of sides){
    b.slot=1
    stripe(b,[[s*.65,.54,.55],[s*.68,.58,.83],[s*.64,.54,1.29],[s*.52,.43,1.76],[s*.46,.37,1.89]],gold,.048)
    b.ellipsoid([s*.8,.06,1.84],[.125,.117,.222],navy)
    b.slot=12
    b.ellipsoid([s*.849,.078,1.868],[.09,.075,.145],gold,1,1)
    b.ellipsoid([s*.91,.083,1.91],[.036,.051,.047],hex('#ed8245'),1,.75)
    b.slot=1
    stripe(b,[[0,-.076,2.38],[s*.52,-.054,2.22],[s*.823,-.03,1.885],[s*.994,.034,1.35],[s*1.06,.038,.78]],sky,.039)
    b.ellipsoid([s*.963,.24,.94],[.076,.072,.153],gold,1,.95)
    b.slot=s<0?3:4
    // Swept fans narrow near the shoulder and widen at the four white tips.
    hull(b,[[.79,0,.43,.14],[1.1,-.02,.47,.159],[1.54,-.06,.73,.206],[2.04,-.12,.989,.211],[2.44,-.14,1.095,.169],[2.73,-.105,1.017,.121],[2.87,-.104,.743,.075]],blue,navy,.82,s)
    for(const k of sides){
      for(const j of [0,1]){
        const z=k*(.245+j*.466),x=2.72-.17*j
        blade(b,s,[[x,-.14,z,.216,.079],[x+.41,-.084,z*1.105,.224,.102],[x+.51,-.058,z*1.14,.167,.08],[x+.558,-.036,z*1.152,.178,.06]],ivory,.48)
      }
    }
    b.slot=5
    blade(b,s,[[.08,.12,-1.49,.23,.27],[.31,.12,-1.96,.31,.156],[.75,.18,-2.14,.353,.116],[1.1,.23,-2.24,.19,.09],[1.26,.29,-2.42,.007,.007]],blue)
    for(const j of [0,1]){
      const x=.49+j*.64
      for(const d of sides){
        const u=x+d*.124
        blade(b,s,[[u,.18,-2.05,.17,.092],[u+.029,.28,-2.54,.112,.082],[u+.14,.38,-3.04,.102,.054],[u+.35,.54,-3.58,.099,.051],[u+.37,.57,-3.71,.065,.029]],blue)
      }
      stripe(b,[[s*x,.24,-2.14],[s*(x+.029),.367,-2.54],[s*(x+.14),.438,-3.04]],gold,.038)
      stripe(b,[[s*(x+.14),.438,-3.04],[s*(x+.35),.59,-3.58]],ice,.035)
    }
  }
  return b.smooth()
}
