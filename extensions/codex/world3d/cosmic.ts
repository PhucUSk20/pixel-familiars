import {footOffset,palkiaSkin} from './palkia-skin'
import {dialgaSkin,legProfile} from './dialga-skin'
import {Builder,hex,type Color} from './geometry'
import {blade,hull} from './models'
import type {Vec3} from './gl'

const navy=hex('#243e60'),blue=hex('#375579'),ice=hex('#7ce1fc'),steel=hex('#b7d2ef')
const pearl=hex('#fff6fc'),silver=hex('#c7c1d3'),rose=hex('#b45399'),plum=hex('#69255e')
const black=hex('#211e2c'),coal=hex('#393441'),red=hex('#d4474b'),gold=hex('#ffd258'),gray=hex('#b6b3be')
const sides=[-1,1]
type Path=[number,number,number,number][]
function chain(b:Builder,s:number,path:Path,c:Color,shine=.1){
  for(let i=1;i<path.length;i++){
    const [x,y,z,r]=path[i-1],[u,v,w,t]=path[i]
    b.tube([s*x,y,z],[s*u,v,w],r,t,c,10,shine)
    if(i<path.length-1)b.ellipsoid([s*u,v,w],[t,t,t],c,1,shine)
  }
}
function eye(b:Builder,s:number,x:number,y:number,z:number){
  b.slot=1
  // A recessed tapered socket and a sloping upper lid frame the iris.
  blade(b,s,[[x-.059,y-.061,z+.177,.033,.021],[x+.01,y-.016,z+.061,.077,.094],
    [x+.046,y+.036,z-.091,.067,.087],[x+.04,y+.124,z-.235,.018,.011]],black)
  b.slot=12
  b.ellipsoid([s*(x+.046),y,z+.008],[.066,.064,.101],red,1,.95)
  b.ellipsoid([s*(x+.085),y+.023,z+.046],[.026,.028,.032],pearl,1,1)
  b.slot=1
}
// Horizontal sections of a single continuous surface, from crown to sole.
// [height, lateral offset, forward offset, half width, half depth]
type Section=[number,number,number,number,number]
function sculpt(b:Builder,s:number,rows:Section[],base:Color,power=.86,
  pigment?:(row:number,angle:number)=>Color,glow=.17,twist:number[]=[]){
  const n=24,curve=(x:number)=>Math.sign(x)*Math.pow(Math.abs(x),power)
  const ring=rows.map(([y,x,z,w,d],i)=>Array.from({length:n},(_,j):Vec3=>{
    const a=(j+(twist[i]??0)*Math.abs(Math.sin(j*Math.PI/12)))*Math.PI*2/n
    return [s*(x+w*curve(Math.sin(a))),y,z+d*curve(Math.cos(a))]
  }))
  const axis=(i:number):Vec3=>[s*rows[i][1],rows[i][0],rows[i][2]]
  for(let i=1;i<rows.length;i++)for(let j=0;j<n;j++){
    const k=(j+1)%n,a=ring[i-1],c=ring[i]
    const dye=pigment?.(i-1,j<12?j:j-24)??base
    b.quad(a[j],a[k],c[k],c[j],dye,axis(i-1),dye===ice?.74:glow)
    if(i===1)b.triangle(a[j],a[k],axis(0),base,axis(1),glow)
    if(i===rows.length-1)b.triangle(c[k],c[j],axis(i),dye,axis(i-1),glow)
  }
}

// A single swept fan with five radial ribs. The skirt joins neighboring ribs
// partway up the fin, leaving a notch between each pair of tips.
function timeFin(b:Builder){
  const steelShadow=hex('#92accb')
  const ray=(angle:number,r:number,depth:number):Vec3=>[
    Math.sin(angle)*r,2.57+Math.cos(angle)*r*.887+depth*.39,
    -.368-r*(.55+.143*Math.abs(Math.sin(angle)))+depth*.92]
  const half=.305
  for(let i=-2;i<=2;i++){
    const a=i*half*2
    const bands=[[.23,.265,.162],[.86,.238,.168],[1.43,.16,.135],[2.28,.057,.066],[2.37,.024,.024]]
    const rings=bands.map(([r,w,d])=>{
      const mid=ray(a,r,0)
      const ring=[[1,0],[.88,.64],[0,1],[-.88,.64],[-1,0],[-.84,-.57],[0,-1],[.84,-.57]]
        .map(([u,v])=>ray(a+u*w,r,d*v))
      return {mid,ring}
    })
    for(let j=0;j<8;j++){
      const k=(j+1)%8
      for(let n=1;n<rings.length;n++){
        const lo=rings[n-1],hi=rings[n]
        b.quad(lo.ring[j],lo.ring[k],hi.ring[k],hi.ring[j],j===4||j===7?steelShadow:steel,lo.mid,.49)
        if(n===1)b.triangle(lo.ring[j],lo.ring[k],lo.mid,steel,hi.mid)
        if(n===rings.length-1)b.triangle(hi.ring[j],hi.ring[k],hi.mid,steel,lo.mid)
      }
    }
    if(i===2)continue
    for(let j=0;j<6;j++){
      const edge=(k:number,d:number):Vec3=>ray(a+k*half/3,1.53-.11*Math.sin(Math.PI*k/6),d)
      const center=ray(a+(j+.5)*half/3,.86,0)
      for(const d of [-.065,.065]){
        b.quad(ray(a+j*half/3,.19,d),ray(a+(j+1)*half/3,.19,d),edge(j+1,d),edge(j,d),steel,center,.36)
      }
      b.quad(edge(j,-.065),edge(j,.065),edge(j+1,.065),edge(j+1,-.065),steelShadow,center,.3)
    }
  }
}

function breastplate(b:Builder){
  const bright=hex('#deedff')
  // The shoulder horns and the short lateral points grow out of the same
  // folded plate. Each row runs from the breastbone around to the flank.
  const rows:Vec3[][]=[
    [[0,2.889,1.914],[.311,2.931,1.833],[.508,3.014,1.61],[1.17,3.594,.718],[.59,2.863,1.15],[.329,2.806,.993]],
    [[0,2.704,1.955],[.319,2.694,1.919],[.612,2.845,1.656],[1.209,3.577,.721],[.676,2.782,1.219],[.44,2.703,.978]],
    [[0,2.453,2.026],[.283,2.454,1.989],[.525,2.473,1.794],[.657,2.488,1.622],[.72,2.508,1.353],[.475,2.523,1.05]],
    [[0,2.284,2.051],[.288,2.292,1.986],[.589,2.319,1.861],[1.047,2.321,1.263],[.758,2.342,1.358],[.478,2.352,1.078]],
    [[0,2.19,2.026],[.29,2.191,1.963],[.577,2.193,1.82],[1.076,2.246,1.259],[.742,2.206,1.311],[.491,2.143,1.066]],
    [[0,1.87,1.803],[.211,1.868,1.77],[.451,1.85,1.659],[.576,1.853,1.506],[.61,1.864,1.23],[.479,1.903,1.064]],
    [[0,1.424,1.214],[.119,1.44,1.176],[.187,1.469,1.12],[.247,1.501,1.066],[.269,1.55,1.026],[.21,1.596,.981]]
  ]
  for(const s of sides){
    const ribs=rows.map(row=>row.map(([x,y,z]):Vec3=>[x*s,y,z]))
    const inside:Vec3=[0,2.266,1.244]
    for(let i=1;i<ribs.length;i++){
      const a=ribs[i-1],c=ribs[i]
      for(let j=0;j<5;j++){
        b.quad(a[j],a[j+1],c[j+1],c[j],i<=4&&j<3?bright:steel,inside,.43)
      }
      b.quad(a[5],c[5],[0,c[5][1],c[5][2]],[0,a[5][1],a[5][2]],steel,inside)
    }
    for(const row of [ribs[0],ribs[6]]){
      const anchor:Vec3=[0,row[5][1],row[5][2]]
      for(let j=0;j<5;j++)b.triangle(row[j],row[j+1],anchor,steel,inside,.36)
    }
  }
  // A shallow, cut stone seated directly in the plate.
  const facet=(k:number,r:number,z:number):Vec3=>{
    const a=k*Math.PI/3
    return [Math.sin(a)*r,2.318+Math.cos(a)*r*.79,z]
  }
  const inner:Vec3=[0,2.318,1.9]
  for(let i=0;i<6;i++){
    const a=facet(i,.254,1.952),c=facet(i+1,.254,1.952)
    const u=facet(i,.178,2.102),v=facet(i+1,.178,2.102)
    b.quad(a,c,v,u,hex(['#8ae5ff','#44aeef','#2773c5','#2865ae','#489bdb','#b4f5ff'][i]),inner,.76)
    b.triangle(u,v,[0,2.318,2.134],hex(i<2?'#77daff':'#5dbdfd'),inner,.73)
  }
}

export function dialga(){
  const b=new Builder(undefined,.012),rimSteel=hex('#8096b1')
  b.slot=11
  b.skin=dialgaSkin()
  breastplate(b)
  b.slot=13
  hull(b,[[-1.348,2.548,.299,.121],[-1.08,2.652,.652,.193],[-.687,2.712,.689,.232],
    [-.297,2.694,.621,.191],[.201,2.64,.479,.096],[.331,2.615,.143,.052]],steel,rimSteel,.76)
  timeFin(b)
  b.slot=11
  for(let i=0;i<3;i++){
    const z=.926+i*.139,y=3.08+i*.321
    hull(b,[[z-.621,y+.157,.058,.027],[z-.481,y+.098,.169,.108],
      [z-.117,y,.234,.144],[z+.438,y-.088,.192,.109]],steel,rimSteel,.68)
  }
  for(const s of sides){
    for(const front of [true,false]){
      const leg=legProfile(s,front),end=leg[9][2]
      b.slot=(front?3:6)+(s>0?1:0)
      // Raised ankle guard with a bevel at each rim.
      sculpt(b,s,[4,5,6,7].map((k):Section=>{
        const [y,x,z,w,d]=leg[k]
        return [y+(k===4?.034:0),x,z,w+.015,d+.017]
      }),steel,.85,(i)=>i===2?rimSteel:steel,.42)
      for(let i=-1;i<=1;i++){
        const x=leg[9][1]+i*.198
        sculpt(b,s,[[.864,x,leg[4][2]+.183,.016,.033],[.578,x,leg[6][2]+.23,.069,.107],
          [.234,x+i*.038,end+.29,.104,.157],[.098,x+i*.076,end+.417,.104,.155],
          [.019,x+i*.107,end+.539,.029,.053]],steel,.65)
      }
    }
  }
  dialgaHead(b)
  return b.smooth()
}

// The side rails are solid, uninterrupted sections from the tips of the
// crest to below the chin. The mobile mandible sits between them.
function dialgaHead(b:Builder){
  const light=hex('#e1eeff'),rim=hex('#9ab5d6'),dark=hex('#13263e')
  b.slot=1
  sculpt(b,1,[
    [5.733,0,.615,.094,.026],[5.521,0,.824,.267,.193],
    [5.196,0,1.109,.413,.313],[4.867,0,1.439,.436,.41],
    [4.58,0,1.718,.413,.432],[4.373,0,1.898,.388,.484],
    [4.19,0,2.033,.362,.496],[4.018,0,2.105,.336,.426],
    [3.927,0,2.187,.264,.324]],navy,.57,
    (i,a)=>Math.abs(a+.5)<5?blue:navy,.26)
  blade(b,1,[[0,4.198,2.526,.023,.019],[0,4.38,2.377,.036,.051],[0,4.58,2.151,.043,.047],
    [0,4.866,1.855,.049,.045],[0,5.194,1.428,.051,.052],[0,5.519,1.02,.039,.046],[0,5.683,.684,.023,.031]],ice,.78)
  // Square nasal bridge with a recessed mouth.
  hull(b,[[2.02,4.062,.279,.175],[2.354,4.022,.274,.153],
    [2.534,4.015,.19,.11],[2.589,4.01,.151,.074]],navy,dark,.52)
  for(const s of sides){
    // A broad navy fin behind each silver edge with an inset cyan blaze.
    sculpt(b,s,[
      [5.686,.321,.581,.036,.034],[5.48,.357,.801,.106,.246],
      [5.127,.393,1.07,.153,.339],[4.907,.391,1.273,.168,.421],
      [4.771,.381,1.445,.165,.423],[4.558,.378,1.713,.134,.356],
      [4.397,.369,1.884,.126,.241],[4.217,.341,1.929,.102,.214]
    ],navy,.63,(i,a)=>a>=3&&a<(i<4?7:5)?ice:a>=0&&a<8?blue:navy,.23)
    sculpt(b,s,[
      [5.896,.413,.362,.021,.021],[5.719,.44,.613,.044,.063],
      [5.338,.47,1.084,.064,.099],[4.891,.49,1.595,.089,.137],
      [4.728,.473,1.776,.102,.147],[4.47,.432,1.836,.139,.197],
      [4.328,.404,1.898,.16,.239],[4.192,.401,1.922,.146,.208],
      [4.067,.395,1.997,.142,.249],[3.967,.385,2.121,.126,.291],
      [3.858,.353,2.221,.104,.184],[3.691,.317,2.29,.048,.083],
      [3.529,.299,2.364,.009,.01]
    ],light,.62,(i,a)=>a>7||a< -6?rim:a>=6?steel:light,.56)
    // Continue the side blaze around the back edge of the cheek.
    blade(b,s,[[.337,3.821,1.779,.023,.046],[.398,4.008,1.824,.069,.109],
      [.469,4.241,1.738,.082,.128],[.492,4.517,1.654,.068,.103],
      [.511,4.816,1.36,.052,.081],[.526,5.015,1.148,.029,.049]],ice,.69)
    // The short brow spur projects out and forward, separate from the tall rails.
    blade(b,s,[[.372,4.272,1.909,.158,.162],[.495,4.427,2.027,.135,.138],
      [.863,4.647,2.191,.021,.016]],light,.45)
    // Dark triangular orbit beneath the diagonal visor.
    blade(b,s,[[.145,4.038,2.507,.044,.027],[.317,4.087,2.306,.094,.093],
      [.384,4.149,2.181,.067,.126],[.439,4.258,2.058,.017,.015]],dark,.11)
    b.slot=12
    blade(b,s,[[.204,4.045,2.485,.018,.015],[.294,4.084,2.397,.059,.049],
      [.371,4.116,2.297,.056,.068],[.427,4.191,2.155,.018,.017]],red,.92)
    b.ellipsoid([s*.365,4.099,2.379],[.026,.052,.034],dark,1)
    b.ellipsoid([s*.372,4.128,2.389],[.018,.019,.023],light,1,1)
    b.slot=1
    blade(b,s,[[0,4.121,2.569,.054,.057],[.201,4.149,2.476,.084,.077],
      [.35,4.231,2.254,.084,.075],[.434,4.349,2.013,.107,.096]],steel,.44)
    blade(b,s,[[.172,3.972,2.499,.022,.041],[.299,3.968,2.373,.071,.081],
      [.397,4.006,2.197,.09,.079],[.46,4.064,2.039,.067,.081]],light,.56)
    b.ellipsoid([s*.108,4.028,2.576],[.032,.021,.021],dark)
  }
  b.slot=2
  hull(b,[[1.904,3.89,.216,.128],[2.178,3.848,.261,.126],
    [2.403,3.844,.212,.102],[2.559,3.878,.178,.078]],dark,navy,.6)
  b.ellipsoid([0,3.945,2.324],[.215,.064,.198],hex('#cf5959'),1,.37)
}

// Parallel sections turn with the tail, keeping each pigment band continuous.
function sweepTail(b:Builder,curve:Section[],color:(segment:number,arc:number)=>Color){
  const section=curve.map(([y,,z,w,h],i)=>{
    const a=curve[Math.max(0,i-1)],c=curve[Math.min(i+1,curve.length-1)]
    const dy=c[0]-a[0],dz=c[2]-a[2],length=Math.hypot(dy,dz)
    return Array.from({length:24},(_,j):Vec3=>{
      const t=j*Math.PI/12,r=h*Math.cos(t)/length
      return [w*Math.sin(t),y-dz*r,z+dy*r]
    })
  })
  for(let i=1;i<curve.length;i++)for(let j=0;j<24;j++){
    const a=section[i-1],c=section[i],k=(j+1)%24,[y,,z]=curve[i-1]
    const dye=color(i,Math.abs(j-11.5))
    b.quad(a[j],a[k],c[k],c[j],dye,[0,y,z],.41)
    if(i===curve.length-1)b.triangle(c[j],c[k],[0,curve[i][0],curve[i][2]],dye,[0,y,z])
    if(i===1)b.triangle(a[j],a[k],[0,y,z],dye,[0,curve[i][0],curve[i][2]])
  }
}

// Three broad, stepped plates on each side. Ridges along the shared edges
// carry all the way around the back, so the fins retain thickness edge-on.
function spatialWing(b:Builder,s:number){
  for(let i=0;i<3;i++){
    const root:Vec3=[s*.812,3.816-i*.364,.288]
    const at=(t:number,v:number,depth:number):Vec3=>{
      const h=i+v
      return [s*(.769+t*(1.161-.146*h)+depth),
        3.963-.425*h+t*(.378+.062*h)+.048*Math.sin(t*Math.PI),
        .327-t*(2.691-.329*h)+depth*.49]
    }
    const sections=[[0,.172],[.29,.161],[.69,.114],[.956,.059],[1,.021]]
    const rings=sections.map(([t,r])=>[[0,0],[.075,.68],[.46,1],[.935,.72],[1.024,0],[.93,-.78],[.45,-.91],[.06,-.66]]
      .map(([v,d])=>at(t,v,r*d)))
    for(let j=0;j<8;j++){
      const k=(j+1)%8
      for(let n=1;n<rings.length;n++){
        const a=rings[n-1],c=rings[n]
        const center=at((sections[n-1][0]+sections[n][0])*.5,.5,0)
        b.quad(a[j],a[k],c[k],c[j],j===3||j===4?silver:pearl,center,.43)
        if(n===1)b.triangle(a[j],a[k],root,pearl,center)
        if(n===rings.length-1)b.triangle(c[j],c[k],at(1,.5,0),pearl,center)
      }
    }
  }
}

// The fluted gauntlet belongs to the forearm. The cuff, palm and claws swing
// around the same elbow rather than staying behind on the waist.
function spatialGlove(b:Builder,s:number){
  const slate=hex('#6b6679')
  sculpt(b,s,[[2.64,1.329,1.087,.209,.261],[2.472,1.342,1.053,.321,.357],
    [2.357,1.369,1.322,.334,.549],[2.165,1.407,1.618,.288,.475],
    [1.986,1.434,1.931,.304,.304],[1.872,1.43,2.018,.242,.232]],slate,.78,undefined,.39)
  const center:Vec3=[s*1.43,1.984,2.021]
  for(let i=-2;i<=2;i++){
    const y=1.99+i*.106
    blade(b,s,[[1.556,y,2.017,.103,.084],[1.697,2.17+i*.134,1.686,.121,.089],
      [1.721,2.37+i*.177,1.073,.104,.114],[1.685,2.384+i*.211,.574+Math.abs(i)*.084,.038,.109]],i%2?hex('#e4d9e8'):pearl,.52)
  }
  b.tube([s*1.433,2.058,1.875],center,.349,.344,rose,24,.4)
  b.ellipsoid([s*1.43,1.942,2.083],[.306,.281,.173],slate,2,.39)
  for(let i=-1;i<=1;i++){
    const x=1.56-.041*Math.abs(i)
    blade(b,s,[[x,1.928+.171*i,2.083,.076,.077],[x+.027,1.927+.209*i,2.233,.068,.069],
      [x-.034,1.96+.273*i,2.453-.029*Math.abs(i),.009,.009]],hex('#eaf6ff'),.54)
  }
  blade(b,s,[[1.266,1.913,2.132,.083,.089],[1.184,2.031,2.284,.071,.082],[1.208,2.161,2.356,.006,.008]],steel,.41)
}

function spatialHead(b:Builder){
  const white=hex('#f4f8ff'),chin=hex('#bdb5cb'),mauve=hex('#993f78')
  b.slot=1
  hull(b,[[.93,4.057,.171,.139],[1.379,4.076,.451,.331],[1.749,4.082,.516,.384],
    [2.023,4.066,.459,.321],[2.36,4.037,.353,.208],[2.598,3.996,.235,.134],
    [2.696,3.94,.124,.068]],pearl,chin,.79,0,.41)
  // One white blade widens into the crown and sweeps down the nape.
  hull(b,[[-.104,3.492,.079,.051],[.531,3.88,.167,.141],[1.128,4.127,.218,.221],
    [1.709,4.339,.261,.166],[2.116,4.378,.229,.137],[2.482,4.399,.148,.129],
    [2.738,4.526,.016,.015]],white,hex('#ccdaeb'),.69,0,.53)
  for(const s of sides){
    blade(b,s,[[.073,4.061,2.674,.051,.029],[.331,4.145,2.379,.111,.069],
      [.461,4.248,2.027,.128,.103],[.417,4.272,1.648,.121,.127],
      [.288,4.207,1.28,.085,.087],[.117,4.009,.829,.007,.01]],white,.55)
    blade(b,s,[[.133,3.955,2.668,.051,.026],[.301,4.01,2.443,.091,.061],
      [.401,4.062,2.249,.096,.056],[.447,4.137,2.048,.057,.018]],mauve,.35)
    // A swept, upward-pointing jaw tusk on either cheek.
    blade(b,s,[[.196,3.793,2.497,.073,.055],[.303,3.823,2.362,.123,.114],
      [.453,3.92,2.143,.142,.109],[.545,4.045,1.953,.064,.063],
      [.596,4.158,1.854,.007,.007]],white,.49)
    blade(b,s,[[.162,3.833,2.508,.064,.059],[.27,3.764,2.625,.078,.056],
      [.359,3.887,2.721,.009,.009]],white,.54)
    eye(b,s,.384,4.044,2.277)
    b.ellipsoid([s*.158,3.992,2.622],[.027,.022,.043],plum,1)
    b.tube([s*.173,3.902,2.542],[s*.177,3.823,2.57],.039,.005,white)
  }
  b.slot=2
  hull(b,[[1.834,3.805,.221,.089],[2.14,3.742,.32,.135],[2.391,3.741,.258,.121],
    [2.532,3.794,.159,.063]],black,pearl,.74,0,.42)
  b.ellipsoid([0,3.862,2.316],[.204,.059,.184],hex('#e47b88'),2,.38)
}
export function palkia(){
  const b=new Builder(undefined,.009)
  b.skin=palkiaSkin()
  for(const s of sides){
    b.slot=11
    spatialWing(b,s)
    b.slot=s<0?6:7
    const shift=footOffset(s)
    for(let i=-1;i<=1;i++){
      const x=1.207+i*.345,z=.815+shift-.135*Math.abs(i)
      sculpt(b,s,[[.389,x,z-.285,.086,.137],[.292,x,z-.091,.173,.219],
        [.143,x+i*.048,z+.079,.207,.255],[.049,x+i*.078,z+.239,.189,.214],
        [.022,x+i*.092,z+.381,.088,.112]],hex('#e4efff'),.76,undefined,.5)
    }
    b.tube([s*1.181,.275,shift-.279],[s*1.19,.025,shift-.435],.136,.023,steel,9,.39)
    b.slot=11
    // Build a single shell with six inlaid radial bars and a raised pearl.
    const shoulder=(a:number,t:number):Vec3=>[s*(1.086+.746*Math.cos(t)),
      3.518+.771*Math.sin(t)*Math.cos(a),.298+.781*Math.sin(t)*Math.sin(a)]
    const middle:Vec3=[s*1.086,3.518,.298]
    for(let j=0;j<48;j++){
      const a=(j-1.5)*Math.PI/24,c=a+Math.PI/24
      for(let i=0;i<16;i++){
        const t=i*Math.PI/16,u=t+Math.PI/16
        const dye=i>=3&&i<=9&&j%8<3?rose:i===10?plum:pearl
        b.quad(shoulder(a,t),shoulder(c,t),shoulder(c,u),shoulder(a,u),dye,middle,.36)
      }
    }
    for(const [x,r,c] of [[1.688,.378,gray],[1.738,.345,hex('#e7e5ed')],[1.784,.283,hex('#ff9c94')]] as const)
      b.ellipsoid([s*x,3.518,.298],[.148,r,r],c,2,.5)
    b.ellipsoid([s*1.876,3.534,.322],[.071,.198,.188],hex('#ffc6b0'),2,.86)
    b.ellipsoid([s*1.93,3.622,.397],[.038,.071,.068],pearl,1,.99)
    b.slot=s<0?3:4
    b.ellipsoid([s*1.05,3.06,.53],[.423,.492,.44],hex('#857d91'),2,.26)
    sculpt(b,s,[[3.354,1.088,.449,.247,.289],[3.124,1.12,.564,.387,.422],[2.917,1.23,.819,.382,.44],
      [2.654,1.286,.944,.344,.405],[2.472,1.342,1.053,.306,.365]],hex('#80798d'),.77)
    b.ellipsoid([s*1.342,2.472,1.053],[.333,.326,.356],hex('#777286'),2,.32)
    b.slot=s<0?13:14
    spatialGlove(b,s)
  }
  spatialHead(b)
  return b.smooth()
}

// The two forms share a striped throat and golden mask. Origin's neck sits
// lower in model space because its root is already above the island.
function mask(b:Builder,origin:boolean){
  const y=origin?.68:3.99,z=origin?1.84:1.17
  b.slot=11
  const rows:Section[]=origin?[
    [.558,0,1.832,.402,.394],[.311,0,1.77,.449,.446],[.074,0,1.705,.484,.499],
    [-.23,0,1.594,.517,.549],[-.499,0,1.449,.558,.62],[-.772,0,1.315,.604,.69],
    [-1.076,0,1.147,.681,.782],[-1.348,0,.927,.722,.862],[-1.559,0,.731,.687,.857],
    [-1.811,0,.559,.578,.799],[-1.998,0,.393,.403,.621],[-2.097,0,.282,.239,.468]
  ]:[
    [3.883,0,1.151,.378,.419],[3.639,0,1.127,.441,.485],[3.403,0,1.073,.48,.511],
    [3.121,0,1.032,.558,.601],[2.899,0,.951,.62,.686],[2.608,0,.803,.722,.848],
    [2.337,0,.626,.858,1.031],[2.073,0,.47,.954,1.207],[1.811,0,.347,1.023,1.31],
    [1.567,0,.209,1.082,1.367],[1.284,0,.098,1.069,1.368],[.928,0,-.046,.918,1.296],
    [.674,0,-.177,.652,1.095],[.558,0,-.315,.403,.746]]
  sculpt(b,1,rows,gray,.86,(i,a)=>{
    const edge=origin?3.56:Math.max(1.85,4.93-i*.33)
    if(Math.abs(a+.5)>edge)return i<2?coal:gray
    return i%2===1&&i<10?red:coal
  },.29)
  for(const s of sides)for(let i=0;i<3;i++){
    const [h,,depth,r,d]=rows[i*2+2]
    blade(b,s,[[.22,h-.086,depth+d*.969,.039,.046],[r-.071,h-.019,depth+d*.851,.19,.124],
      [r+.154,h+.065,depth+d*.551,.245,.17],[r+.302,h+.181,depth+.119,.252,.207],
      [r+.234,h+.263,depth-.311,.152,.147],[r+.079,h+.308,depth-.611,.017,.024]],gold,.47)
  }
  b.slot=1
  sculpt(b,1,[[y+.522,0,z-.08,.237,.244],[y+.373,0,z-.043,.425,.402],[y+.063,0,z,.476,.511],[y-.137,0,z+.031,.401,.47],[y-.328,0,z+.074,.276,.335]],coal,.62)
  for(const s of sides){
    blade(b,s,[[.228,y+.137,z+.243,.184,.166],[.582,y+.219,z-.018,.265,.286],
      [.791,y+.232,z-.367,.184,.172],[.976,y+.164,z-.711,.025,.021]],gold,.45)
    blade(b,s,[[.027,y-.076,z+.577,.044,.073],[.208,y+.113,z+.483,.11,.153],[.416,y+.266,z+.217,.139,.228],[.53,y+.351,z-.171,.178,.289],[.407,y+.312,z-.688,.117,.168],[.309,y+.232,z-1.126,.011,.022]],gold,.4)
    blade(b,s,[[.105,y+.051,z+.534,.039,.063],[.314,y+.286,z+.399,.077,.117],[.415,y+.519,z+.254,.07,.113],[.362,y+.731,z+.281,.009,.012]],gold,.51)
    blade(b,s,[[.198,y-.339,z+.363,.042,.049],[.439,y-.223,z+.177,.122,.123],[.533,y-.008,z-.108,.146,.142],[.511,y+.197,z-.368,.069,.106]],gold,.38)
    blade(b,s,[[.103,y-.133,z+.557,.036,.058],[.269,y+.039,z+.464,.094,.156],
      [.466,y+.238,z+.244,.11,.199],[.601,y+.318,z-.117,.119,.181],[.653,y+.248,z-.646,.024,.022]],gold,.49)
    blade(b,s,[[.032,y-.21,z+.554,.051,.082],[.227,y-.326,z+.426,.073,.11],
      [.452,y-.299,z+.171,.144,.186],[.569,y+.021,z-.193,.058,.08]],gold,.46)
    eye(b,s,.316,y-.03,z+.369)
  }
  b.ellipsoid([0,y+.394,z+.166],[.311,.199,.316],gray,2,.34)
  b.tube([0,y-.087,z+.539],[0,y+.263,z+.473],.084,.028,gold,6)
  b.slot=2
  b.ellipsoid([0,y-.235,z+.253],[.341,.156,.29],black)
  b.ellipsoid([0,y-.169,z+.424],[.222,.024,.129],red,1,.33)
}

export function giratina(){
  const b=new Builder(undefined,.018)
  hull(b,[[-2.136,1.338,.171,.236],[-1.826,1.463,.736,.69],[-1.34,1.498,.989,.907],[-.685,1.54,1.113,.971],[.172,1.604,1.052,.966],[.716,1.493,.822,.853]],silver,gray,.94)
  mask(b,false)
  for(const s of sides){
    for(let i=0;i<3;i++){
      const z=.722-i*1.081,x=.976+(i===1?.163:0)
      b.slot=6+(s>0?1:0)+(i===1?7:i===2?9:0)
      const step=(1-i)*.274
      sculpt(b,s,[[1.963,x*.747,z,.148,.243],[1.777,x*.798,z,.374,.434],[1.594,x*.847,z,.43,.482],
        [1.324,x*.954,z+step*.38,.477,.515],[1.091,x,z+step*.72,.468,.474],[.774,x+.08,z+step,.425,.431],
        [.561,x+.105,z+step,.394,.409],[.351,x+.127,z+step,.388,.467],[.073,x+.145,z+step+.049,.471,.478]],gray,.759,
        (j,a)=>j>=6?hex('#89838c'):j===5?gold:gray,.31)
      chain(b,s,[[x+.16,1.952,z-.063,.027],[x+.401,1.651,z-.125,.041],
        [x+.453,1.348,z+step*.38-.122,.043],[x+.456,1.089,z+step*.72-.116,.035],[x+.485,.758,z+step-.079,.014]],coal)
      for(const d of sides){
        blade(b,s,[[x+.091,.623,z+step+d*.459,.039,.062],[x+.383,.683,z+step+d*.361,.124,.113],
          [x+.594,.746,z+step+d*.126,.121,.124],[x+.731,.777,z+step-d*.076,.018,.021]],gold,.43)
      }
      for(let j=-1;j<=1;j++){
        const u=x+.122+j*.316,w=z+step+.387-.117*Math.abs(j)
        sculpt(b,s,[[.44,u,w-.029,.042,.062],[.159,u,w+.068,.139,.144],[.039,u+j*.091,w+.223,.089,.125]],gold,.7)
      }
    }
    b.slot=s<0?3:4
    // Fill the web between the outer spar and the fingers; claws emerge forwards.
    blade(b,s,[[.508,2.654,-.494,.184,.31],[1.317,3.419,-.519,.222,.548],
      [1.969,3.781,-.692,.253,.696],[2.692,3.849,-.862,.24,.508],[3.292,3.431,-1.058,.094,.251]],coal)
    blade(b,s,[[.319,2.435,-.58,.204,.319],[1.04,3.127,-.453,.341,.509],[1.516,3.634,-.557,.274,.595],[1.926,4.049,-.651,.234,.639],[2.123,4.507,-.702,.186,.392],[1.666,4.911,-.725,.022,.031]],coal)
    blade(b,s,[[1.342,3.341,-.714,.223,.381],[2.079,3.782,-.868,.25,.551],[2.641,3.874,-1.017,.203,.43],[3.17,3.576,-1.151,.161,.376],[3.513,3.178,-1.189,.127,.302],[3.842,2.48,-1.296,.012,.023]],coal)
    for(let i=0;i<3;i++){
      const x=1.352+i*.68,h=2.97+i*.252,z=-.503-i*.141
      blade(b,s,[[x-.28,h+.5,z,.274,.337],[x+.043,h+.08,z,.256,.358],[x+.392,h-.321,z-.133,.142,.24],[x+.537,h-.784,z-.156,.021,.023]],coal)
      b.ellipsoid([s*x,h,z+.026],[.222,.227,.284],red,1,.43)
      b.tube([s*x,h,z+.111],[s*(x-.083),h-.307,z+.523],.213,.016,red,6,.39)
    }
  }
  b.slot=5
  hull(b,[[-3.572,.476,.024,.031],[-3.135,.531,.221,.122],[-2.75,.643,.337,.215],[-2.36,.89,.446,.359],[-1.934,1.226,.606,.546],[-1.399,1.413,.749,.762]],gray,gray)
  return b.smooth()
}

export function originForm(){
  const b=new Builder(undefined,.018)
  mask(b,true)
  b.slot=5
  // Match the stripe boundaries around the full circumference of the curling tail.
  sweepTail(b,[
    [-1.31,0,1.174,.48,.51],[-1.434,0,.682,.723,.756],[-1.379,0,.166,.793,.859],
    [-1.31,0,-.306,.819,.864],[-1.237,0,-.604,.782,.821],[-1.163,0,-.823,.757,.793],
    [-1.045,0,-1.213,.709,.733],[-.908,0,-1.623,.648,.681],[-.814,0,-1.848,.621,.646],
    [-.521,0,-2.267,.561,.581],[-.273,0,-2.541,.519,.53],[-.126,0,-2.673,.498,.484],
    [.062,0,-2.904,.441,.433],[.171,0,-3.188,.369,.363],[.157,0,-3.475,.302,.292],
    [.028,0,-3.706,.211,.201],[-.284,0,-3.861,.021,.024]
  ],(i,arc)=>i>=15?coal:[4,8,11].includes(i)?red:[5,7,12].includes(i)||arc<3.6?coal:gray)
  for(const s of sides){
    b.slot=5
    for(let j=0;j<3;j++){
      const z=-.24-j*1.125,y=[-1.374,-1.082,-.31][j]
      const x=1.227-j*.113
      chain(b,s,[[.304,y,z,.306],[x,y+.097,z-.043,.227]],gray)
      blade(b,s,[[x-.116,y+.102,z-.041,.251,.213],[x+.247,y+.156,z-.169,.185,.148],
        [x+1.061,y+.199,z-.497,.016,.021]],gold,.46)
    }
    for(let i=0;i<3;i++){
      b.slot=17+2*i+(s>0?1:0)
      const x=2.106+i*.386,y=3.015-i*1.436,z=-2.368-i*.174
      blade(b,s,[[.212,-.711-i*.255,.847-i*.32,.22,.26],[.56+i*.168,.338-i*.571,.142-i*.113,.179,.261],
        [x*.515,y*.621,-.594,.226,.235],[x*.594,y*.711,-.861,.239,.235],
        [x*.738,y*.756,-1.357,.204,.231],[x*.809,y*.83,-1.65,.242,.26],
        [x*.938,y-.133,-1.971,.257,.274],[x+.085,y+.036,z-.146,.259,.262],
        [x+.213,y+.017,z-.334,.246,.247],[x+.33,y-.1,z-.532,.162,.168]],coal)
      b.tube([s*(x+.33),y-.1,z-.532],[s*(x+.651),y-.318,z-.989],.176,.011,red,7,.52)
    }
  }
  return b.smooth()
}
