import {smoothSkin,type Cage} from './skin'
import type {Vec3} from './gl'

// Cross sections run from the tip of the curled tail up to the skull.
// Height, depth, width, dorsal and ventral radii, pitch, tail/head weight,
// and chest weight. Separate radii leave room inside the bend at the pelvis.
const spine=[
  [3.146,-3.328,.013,.014,.014,-1.82,1,0],
  [2.91,-3.455,.087,.118,.116,-1.84,1,0],
  [2.536,-3.53,.194,.197,.216,-1.58,1,0],
  [2.057,-3.481,.281,.261,.284,-1.28,1,0],
  [1.619,-3.309,.372,.362,.379,-.99,1,0],
  [1.258,-2.991,.466,.412,.461,-.636,1,0],
  [1.034,-2.567,.547,.472,.519,-.287,1,0],
  [.988,-2.061,.617,.521,.591,0,1,0],
  [1.091,-1.519,.718,.582,.675,.227,.9,0],
  [1.292,-.974,.86,.626,.767,.418,.49,0],
  [1.49,-.526,1.034,.63,1.046,.748,.06,0],
  [1.774,-.184,1.02,.602,1.139,1.142,0,.082],
  [2.059,.048,.872,.591,.918,1.396,0,.319],
  [2.316,.12,.729,.604,.64,1.326,0,.632],
  [2.507,.226,.766,.668,.658,1.274,0,.914],
  [2.796,.397,.948,.757,.802,1.153,0,1],
  [3.109,.598,1.005,.791,.851,.982,0,1],
  [3.36,.824,.828,.713,.758,.823,0,1],
  [3.578,1.054,.657,.583,.634,.707,0,1],
  [3.809,1.349,.583,.497,.537,.497,.08,1],
  [3.995,1.719,.522,.431,.463,.283,.366,1],
  [4.086,2.032,.468,.347,.359,.144,.819,1],
  [4.085,2.273,.314,.234,.201,.067,1,1],
]
export const footOffset=(s:number)=>s<0?.86:-.257
export function palkiaSkin(){
  const cage:Cage={points:[],faces:[]}
  const {points,faces}=cage
  const ring=(at:(j:number)=>number)=>Array.from({length:12},(_,j)=>at(j))
  const hips=9
  const body=spine.map(([y,z,w,back,belly,pitch,influence,chest],i)=>ring(j=>{
    if(i>hips&&i<hips+3&&[3,4,8,9].includes(j))return -1
    const a=j*Math.PI/6,d=Math.cos(a)*(Math.cos(a)>0?back:belly)
    return points.push([w*Math.sin(a),y+d*Math.cos(pitch),z-d*Math.sin(pitch),
      chest,i<hips+2?influence:0,i>=hips+2?influence:0,0,i,Math.min(j,12-j),0])-1
  }))
  faces.push(body[0].slice(),body.at(-1)!.slice().reverse())
  for(let i=0;i<body.length-1;i++)for(let j=0;j<12;j++){
    if(i>=hips&&i<hips+3&&(j>=2&&j<5||j>=7&&j<10))continue
    const k=(j+1)%12
    faces.push([body[i][j],body[i+1][j],body[i+1][k],body[i][k]])
  }
  for(const s of [-1,1]){
    const at=(i:number,j:number)=>body[hips+i][s>0?j:12-j]
    let prev=[at(3,2),at(2,2),at(1,2),at(0,2),at(0,3),at(0,4),
      at(0,5),at(1,5),at(2,5),at(3,5),at(3,4),at(3,3)]
    // The upper rings tilt out from the pelvis. Around the hock they turn
    // back under the knee and spread again to form the sole.
    const rows=[
      [1.596,.883,.034,.427,.638,.456,.089],
      [1.511,1.071,.166,.561,.728,.274,.243],
      [1.423,1.166,.278,.603,.765,.178,.464],
      [1.274,1.208,.306,.576,.702,.097,.754],
      [1.121,1.203,.296,.498,.606,.065,.933],
      [1.015,1.176,.134,.398,.505,0,1],
      [.845,1.147,-.111,.346,.475,0,1],
      [.713,1.132,-.21,.355,.435,0,1],
      [.593,1.149,-.189,.398,.481,0,1],
      [.464,1.163,-.071,.452,.595,0,1],
      [.291,1.186,.105,.521,.657,0,1],
      [.128,1.204,.182,.583,.663,0,1],
      [.048,1.214,.217,.612,.604,0,1],
      [.025,1.215,.222,.532,.532,0,1],
    ]
    for(const [y,x,z,w,d,tilt,weight] of rows){
      const next=ring(j=>{
        const a=Math.PI/4+j*Math.PI/6,u=Math.sin(a)
        const inside=Math.max(0,-u)
        const round=Math.max(0,1-Math.abs(y-1.396)/.457)
        const innerX=.164*inside*round
        const drop=.135*inside*round
        const shift=footOffset(s)*weight
        return points.push([s*(x+w*u+innerX),y+tilt*u-drop,z+d*Math.cos(a)+shift,
          0,0,0,weight,11,3,1])-1
      })
      for(let j=0;j<12;j++){
        const k=(j+1)%12,f=[prev[j],next[j],next[k],prev[k]]
        faces.push(s>0?f:f.reverse())
      }
      prev=next
    }
    faces.push(s>0?prev.reverse():prev)
  }
  return smoothSkin(cage,p=>{
    const [x,,,chest,tail,head,leg,section,arc,hip]=p
    // Ramp down to zero where the dominant joint changes at the hip.
    // Both sides then approach the same torso transform.
    const joint=leg>tail?(x<0?6:7):head?1:tail?5:11
    const pattern:Vec3=[section/24,arc/6,hip]
    return {joint,chest,weight:Math.max(Math.abs(leg-tail),head),pattern}
  })
}
