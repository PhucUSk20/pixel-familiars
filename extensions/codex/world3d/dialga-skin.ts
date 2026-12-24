import {smoothSkin,type Cage} from './skin'
import type {Skin} from './geometry'

// A single closed control cage. Each vertex carries its rest position followed
// by weights for the neck, tail, forelegs and hindlegs. The remainder follows
// the ribcage. Subdivision applies exactly the same stencil to both.
const joints=[1,5,3,4,6,7]
const ring=(at:(j:number)=>number)=>Array.from({length:12},(_,j)=>at(j))
// Height, distance from center, forward position, radii and leg influence.
export function legProfile(s:number,front:boolean){
  const z=front?.97:-1.07
  const bend=front?(s<0?.612:.117):(s<0?.641:-.361)
  const profile=[
    [1.625,.826,z+(front?.105:-.037),.407,.444,.33],
    [1.366,.887,z+(front?.31:-.394),.347,.355,.74],
    [1.087,.913,z+(front?.309:-.597),.277,.305,.964],
    [.902,.919,z+(front?.243:-.611),.262,.29,1],
    [.79,.919,z+(front?.25:-.589),.274,.312,1],
    [.723,.921,z+(front?.259:-.581),.324,.331,1],
    [.634,.931,z+(front?.268:-.562),.327,.335,1],
    [.554,.94,z+(front?.272:-.542),.302,.311,1],
    [.196,.947,z+(front?.29:-.526),.311,.37,1],
    [.049,.949,z+(front?.337:-.51),.348,.421,1],
    [.022,.949,z+(front?.337:-.51),.314,.38,1],
  ]
  for(const row of profile){
    const spread=Math.max(0,1-row[0]/1.98)
    row[2]+=bend*Math.max(0,1-row[0]/2)
    row[1]+=spread*(front?(s<0?.254:.265):.102)
    if(front&&s<0)row[2]+=.303*Math.sin(Math.PI*spread)
    if(!front){
      row[1]-=.067*(1-spread)
      row[3]+=.077*Math.sin(Math.PI*spread)
      row[4]+=.022
    }
    if(row[0]<.8){row[3]*=.91;row[4]*=.94}
  }
  return profile
}

function cage():Cage{
  const points:number[][]=[],faces:number[][]=[]
  function add(x:number,y:number,z:number,joint=11,weight=0){
    return points.push([x,y,z,...joints.map(id=>joint===id?weight:0)])-1
  }
  // z, height, width, depth, pitch, weight towards the tail or head.
  const spine=[
    [-4.091,2.445,.022,.02,-.65,1],[-3.746,2.169,.201,.181,-.46,1],
    [-3.256,1.944,.308,.275,-.27,1],[-2.662,1.886,.398,.338,0,1],
    [-2.107,1.891,.462,.38,.09,.95],[-1.853,1.909,.481,.434,0,.51],
    [-1.698,1.996,.652,.584],[-1.379,2.01,.839,.76],[-.886,2.044,.84,.773],
    [-.497,2.056,.713,.686],[-.082,2.078,.686,.684],
    [.292,2.111,.784,.761],[.656,2.135,.891,.868],[1.106,2.166,.857,.879],
    [1.49,2.181,.601,.566,.19],[1.512,2.503,.534,.432,.674],
    [1.402,2.814,.534,.442,1.14],[1.368,3.064,.506,.508,1.28],
    [1.502,3.542,.402,.459,1.28,.07],[1.675,3.934,.352,.389,1.26,.53],
    [1.812,4.181,.307,.333,1.29,.96],[1.884,4.283,.193,.196,1.34,1],
  ]
  const openings=[6,11]
  const body=spine.map(([z,y,w,h,pitch=0,influence=0],i)=>ring(j=>{
    // Omit the interior vertices of the two 3x3 openings on either flank.
    if(openings.some(k=>i>k&&i<k+3)&&[3,4,8,9].includes(j))return -1
    const t=j*Math.PI/6,v=h*Math.cos(t)
    return add(w*Math.sin(t),y+v*Math.cos(pitch),z-v*Math.sin(pitch),i<6?5:1,influence)
  }))
  faces.push([...body[0]],body[body.length-1].slice().reverse())
  for(let i=0;i<body.length-1;i++)for(let j=0;j<12;j++){
    if(openings.some(k=>i>=k&&i<k+3)&&((j>=2&&j<5)||(j>=7&&j<10)))continue
    const k=(j+1)%12
    faces.push([body[i][j],body[i+1][j],body[i+1][k],body[i][k]])
  }
  for(const start of openings)for(const s of [-1,1]){
    const front=start===openings[1],joint=(front?3:6)+(s>0?1:0)
    // Reuse the twelve boundary indices themselves. There is no cap or second
    // layer between the thigh and flank, even at full stride.
    const at=(i:number,j:number)=>body[start+i][s>0?j:12-j]
    let prev=[at(3,2),at(2,2),at(1,2),at(0,2),at(0,3),at(0,4),
      at(0,5),at(1,5),at(2,5),at(3,5),at(3,4),at(3,3)]
    for(const [row,[y,x,z,w,d,weight]] of legProfile(s,front).entries()){
      const next=ring(j=>{
        const angle=Math.PI/4+j*Math.PI/6,outer=Math.sin(angle)
        const offset=row===0?.431:row===1?.207:row===2?.067:0
        return add(s*(x+w*outer),y+offset*outer,z+d*Math.cos(angle),joint,weight)
      })
      for(let j=0;j<12;j++){
        const k=(j+1)%12,face=[prev[j],next[j],next[k],prev[k]]
        faces.push(s>0?face:face.reverse())
      }
      prev=next
    }
    faces.push(s>0?prev.reverse():prev)
  }
  return {points,faces}
}

export function dialgaSkin():Skin{
  return smoothSkin(cage(),p=>{
    const weights=p.slice(3),peak=Math.max(...weights)
    const joint=peak?joints[weights.indexOf(peak)]:11
    const weight=joint===1||joint===5?peak:joint===11?0:Math.min(1,peak*1.06)
    // Rear feet and the tail pivot around the pelvis. Transfer the chest
    // motion to the shoulders gradually so attack recoil cannot pinch the groin.
    const rise=Math.min(1,Math.max(0,(p[1]-1.42)/1.17))
    const chest=rise*rise*(3-2*rise)*Math.min(1,Math.max(0,(p[2]+1.71)/2.01))
    return {joint,weight,chest}
  })
}
