import type {Vec3} from './gl'
import type {Skin} from './geometry'

// The first three components are positions. Other channels (joint weights,
// local pattern coordinates) use exactly the same subdivision stencil.
export type Cage={points:number[][];faces:number[][]}
const edgeKey=(i:number,j:number)=>Math.min(i,j)+':'+Math.max(i,j)
function subdivide({points,faces}:Cage):Cage{
  const result:Cage={points:[],faces:[]}
  const edgeFaces=new Map<string,number[]>()
  const around=points.map(()=>({faces:[] as number[],neighbors:new Set<number>()}))
  const centers=faces.map((face,f)=>{
    face.forEach((a,j)=>{
      const b=face[(j+1)%face.length],key=edgeKey(a,b)
      if(!edgeFaces.has(key))edgeFaces.set(key,[])
      edgeFaces.get(key)!.push(f)
      around[a].faces.push(f)
      around[a].neighbors.add(b)
      around[b].neighbors.add(a)
    })
    return points[face[0]].map((_,k)=>face.reduce((sum,i)=>sum+points[i][k],0)/face.length)
  })
  // Catmull-Clark vertex rule, including the four corners of each leg opening.
  result.points=points.map((p,i)=>{
    const {faces,neighbors}=around[i],n=faces.length
    if(!n)return p
    return p.map((v,k)=>{
      let sum=0
      for(const f of faces)sum+=centers[f][k]
      for(const j of neighbors)sum+=points[j][k]
      return ((n-2)*v+sum/n)/n
    })
  })
  const base=result.points.length
  result.points.push(...centers)
  const midpoints=new Map<string,number>()
  function midpoint(a:number,b:number){
    const key=edgeKey(a,b),known=midpoints.get(key)
    if(known!==undefined)return known
    const adjacent=edgeFaces.get(key)!
    if(adjacent.length!==2)throw Error('Open or non-manifold edge')
    const [f,g]=adjacent
    const index=result.points.push(points[a].map((x,k)=>(x+points[b][k]+centers[f][k]+centers[g][k])*.25))-1
    midpoints.set(key,index)
    return index
  }
  faces.forEach((face,f)=>face.forEach((a,i)=>{
    const n=face.length
    result.faces.push([a,midpoint(a,face[(i+1)%n]),base+f,midpoint(a,face[(i+n-1)%n])])
  }))
  return result
}

export function smoothSkin(control:Cage,bind:(p:number[])=>Omit<Skin['vertices'][number],'position'|'normal'>):Skin{
  const {points,faces}=subdivide(subdivide(control))
  const normals:Vec3[]=points.map(()=>[0,0,0]),indices:number[]=[]
  for(const [a,b,c,d] of faces){
    indices.push(a,b,c,a,c,d)
    const u=points[c].map((v,i)=>v-points[a][i]),v=points[d].map((v,i)=>v-points[b][i])
    for(const i of [a,b,c,d]){
      normals[i][0]+=u[1]*v[2]-u[2]*v[1]
      normals[i][1]+=u[2]*v[0]-u[0]*v[2]
      normals[i][2]+=u[0]*v[1]-u[1]*v[0]
    }
  }
  const vertices=points.map((p,i)=>{
    const len=Math.hypot(...normals[i])
    return {...bind(p),position:p.slice(0,3) as Vec3,normal:normals[i].map(v=>v/len) as Vec3}
  })
  return {vertices,indices}
}
