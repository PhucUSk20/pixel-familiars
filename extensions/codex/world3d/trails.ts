import type {Place} from './place'

const {abs,hypot,min,max,floor,ceil,round,sqrt}=Math
/** Distance between two points of the net. */
const STEP=1.2
const AROUND=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]]
type Link={to:number;cost:number;leap:boolean}
/** The next point of a way. `leap` ones are reached with a jump from the point before. */
export type Step={x:number;z:number;leap?:boolean}

/** Ways across a whole map for walkers of one size: over land and water, up stairs, and with leaps between terraces. Built bit by bit, as pets explore. */
export class Trails{
  private readonly wide:number
  private readonly links:(Link[]|undefined)[]=[]
  constructor(private readonly place:Place,readonly radius:number,private readonly climb:number){
    this.wide=2*ceil(place.radius*1.2/STEP)+1
  }
  private at(n:number):[number,number]{const h=(this.wide-1)/2;return [(n%this.wide-h)*STEP,(floor(n/this.wide)-h)*STEP]}
  private index(i:number,k:number){return i<0||k<0||i>=this.wide||k>=this.wide?-1:k*this.wide+i}
  stands(x:number,z:number){return this.place.footing(x,z,this.radius)}
  private next=0
  /** Look at a few more points ahead of time, so a long way does not cost a visible pause. Answers no when all are known. */
  warm(count:number){
    const all=this.wide*this.wide
    for(let i=0;i<count&&this.next<all;this.next++)if(!this.links[this.next]&&this.from(this.next).length)i++
    return this.next<all
  }
  /** Whether the straight way is free, without a leap. */
  clear(x:number,z:number,u:number,v:number){
    const n=ceil(hypot(u-x,v-z)/.3)
    for(let i=1;i<=n;i++)if(!this.stands(x+(u-x)*i/n,z+(v-z)*i/n))return false
    return true
  }
  /** Whether a jump lands within reach and passes no tree or wall. */
  private jumps(x:number,z:number,u:number,v:number){
    if(abs(this.place.surface(u,v)-this.place.surface(x,z))>this.climb)return false
    return this.place.free(x,z,u,v,this.radius*.35)
  }
  private from(n:number){
    let list=this.links[n]
    if(list)return list
    list=this.links[n]=[]
    const [x,z]=this.at(n),i=n%this.wide,k=floor(n/this.wide)
    if(!this.stands(x,z))return list
    const reach=ceil((this.radius*2+4.2)/STEP)
    for(const [a,b] of AROUND){
      const near=this.index(i+a,k+b),l=hypot(a,b)*STEP
      if(near<0)continue
      const [u,v]=this.at(near)
      if(this.clear(x,z,u,v)){list.push({to:near,cost:l,leap:false});continue}
      for(let s=1;s<=reach;s++){
        const far=this.index(i+a*s,k+b*s)
        if(far<0)break
        const [p,q]=this.at(far)
        if(!this.stands(p,q))continue
        const rise=abs(this.place.surface(p,q)-this.place.surface(x,z))
        // Jumps are for ledges. Around a tree on level ground a pet walks.
        if(rise>.35&&this.jumps(x,z,p,q))list.push({to:far,cost:l*s*1.3+rise*1.4+3.5,leap:true})
        break
      }
    }
    return list
  }
  private nearest(x:number,z:number){
    const h=(this.wide-1)/2,i=round(x/STEP)+h,k=round(z/STEP)+h;let best=-1,far=1e9
    for(let r=0;r<=3&&best<0;r++)for(let b=-r;b<=r;b++)for(let a=-r;a<=r;a++){
      if(max(abs(a),abs(b))!==r)continue
      const n=this.index(i+a,k+b)
      if(n<0)continue
      const [u,v]=this.at(n),d=hypot(u-x,v-z)
      if(d<far&&this.from(n).length&&this.clear(x,z,u,v)){best=n;far=d}
    }
    return best
  }
  /** Whether a pet that stands here could go anywhere, and is not shut in between trees. */
  roomy(x:number,z:number,enough=90){
    const start=this.nearest(x,z)
    if(start<0)return false
    const seen=new Set([start]),queue=[start]
    for(const n of queue){
      for(const l of this.from(n))if(!seen.has(l.to)){seen.add(l.to);queue.push(l.to)}
      if(seen.size>=enough)return true
    }
    return false
  }
  /** A way from here to there, or nothing when there is none within `limit` points. */
  route(x:number,z:number,u:number,v:number,limit=this.next<this.wide*this.wide?160:1500):Step[]|undefined{
    const start=this.nearest(x,z),end=this.nearest(u,v)
    if(start<0||end<0)return
    const [gx,gz]=this.at(end),ahead=(n:number)=>{const [a,b]=this.at(n);return hypot(a-gx,b-gz)}
    const cost=new Map([[start,0]]),back=new Map<number,{n:number;leap:boolean}>(),heap:[number,number][]=[[ahead(start),start]],done=new Set<number>()
    const push=(e:[number,number])=>{let i=heap.push(e)-1;while(i){const p=(i-1)>>1;if(heap[p][0]<=e[0])break;heap[i]=heap[p];i=p}heap[i]=e}
    const pop=()=>{
      const top=heap[0],e=heap.pop()!
      if(heap.length){let i=0;for(;;){let c=2*i+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[c][0]>=e[0])break;heap[i]=heap[c];i=c}heap[i]=e}
      return top[1]
    }
    while(heap.length&&done.size<limit){
      const n=pop()
      if(n===end){
        const way:Step[]=[]
        for(let m=n;;){const [a,b]=this.at(m),from=back.get(m);way.push({x:a,z:b,leap:from?.leap});if(!from)break;m=from.n}
        return this.straighten(x,z,way.reverse())
      }
      if(done.has(n))continue
      done.add(n)
      for(const l of this.from(n)){
        const c=cost.get(n)!+l.cost
        if(c<(cost.get(l.to)??1e9)){cost.set(l.to,c);back.set(l.to,{n,leap:l.leap});push([c+ahead(l.to),l.to])}
      }
    }
  }
  /** Leave out points in between where the pet can walk straight on. */
  private straighten(x:number,z:number,way:Step[]){
    const out:Step[]=[]
    for(let i=0;i<way.length;){
      let j=i
      if(!way[i].leap)while(j+1<way.length&&!way[j+1].leap&&j-i<12&&this.clear(x,z,way[j+1].x,way[j+1].z))j++
      out.push(way[j]);({x,z}=way[j]);i=j+1
    }
    return out
  }
  /** Some place of this map where a walker can stand and move about. */
  somewhere(random:()=>number):[number,number]|undefined{
    for(let i=0;i<80;i++){
      const a=random()*Math.PI*2,r=sqrt(random())*this.place.radius,x=Math.cos(a)*r,z=Math.sin(a)*r
      if(this.stands(x,z)&&this.roomy(x,z))return [x,z]
    }
  }
}
/** Sizes are rounded up, so pets of about the same size share a net. */
export const tread=(radius:number)=>min(6,ceil(radius*2)/2)
