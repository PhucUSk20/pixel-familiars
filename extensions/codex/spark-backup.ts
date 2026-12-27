import {createHash,randomUUID} from 'node:crypto'
import {mkdir,mkdtemp,open,readFile,rename,rm,stat,writeFile,type FileHandle} from 'node:fs/promises'
import {dirname,join} from 'node:path'
import {checkGLB,maxModelBytes,slots,type Slot} from './spark-glb'
import {checkCry,cryFile,maxCryBytes} from './spark-cry'
import {journal,type Journal} from './spark-journal'

export type Schema=Record<string,{type:string;minimum?:number;maximum?:number;enum?:string[];items?:{enum:string[]};default:unknown}>
export const rules=(properties:Schema):Schema=>Object.fromEntries(Object.entries(properties)
  .filter(([key])=>/^pixelPet\.(spark3d\w*|hiddenPets|residentPets)$/.test(key)).map(([key,value])=>[key.slice(9),value]))
export type Snapshot={
  config:Record<string,unknown>
  prefs:{skills:string;zoom:number;hiddenRows:string[]}
  journal:Journal
}
export const defaultPrefs={skills:'{}',zoom:100,hiddenRows:[]}
type Asset={slot:Slot;kind:'model'|'cry'}
type Entry=Asset&{size:number;sha256:string}
const assets=slots.flatMap(slot=>[{slot,kind:'model'},{slot,kind:'cry'}] as Asset[])
export const pathOf=(root:string,a:Asset)=>a.kind==='model'?join(root,'spark-models',slots.indexOf(a.slot)+'.glb'):join(root,'spark-cries',cryFile(a.slot))
const limit=(a:Asset)=>a.kind==='model'?maxModelBytes:maxCryBytes
const digest=(data:Buffer)=>createHash('sha256').update(data).digest()
const maxIndex=512*1024
const signature=Buffer.from('SPARK3D!')
const footerSize=44

export function snapshot(value:Snapshot,schema:Schema):Snapshot{
  if(!value?.config||typeof value.config!=='object'||Array.isArray(value.config))throw Error('Missing Spark settings.')
  const config:Record<string,unknown>={}
  for(const [key,v] of Object.entries(value.config)){
    if(!Object.hasOwn(schema,key))throw Error('Unsupported Spark setting.')
    const rule=schema[key]
    // Earlier mixer versions let the bell go up to 300%.
    const n=key==='spark3dBellVolume'&&typeof v==='number'&&v<=300?Math.min(v,rule.maximum??300):v
    const ok=rule.type==='array'?Array.isArray(n)&&n.length<=128&&n.every(id=>rule.items?.enum.includes(id)):
      typeof n===rule.type&&(typeof n==='boolean'||typeof n==='string'&&rule.enum?.includes(n)||
      typeof n==='number'&&Number.isFinite(n)&&n>=(rule.minimum??0)&&n<=(rule.maximum??100))
    if(!ok)throw Error('Incompatible setting: '+key)
    config[key]=n
  }
  const {skills,zoom,hiddenRows}=value.prefs??{}
  if(typeof skills!=='string'||skills.length>=100000||!Number.isFinite(zoom)||zoom<25||zoom>250||
    !Array.isArray(hiddenRows)||!hiddenRows.every(id=>['codex','claude','google','system','tasks'].includes(id)))throw Error('Invalid Spark preferences.')
  const choices=JSON.parse(skills)
  if(!choices||typeof choices!=='object'||Array.isArray(choices)||!Object.entries(choices).every(([k,v])=>
    k==='plate'?typeof v==='string':Array.isArray(v)&&v.every(s=>typeof s==='string')))throw Error('Invalid Spark skills.')
  return {config,prefs:{skills,zoom,hiddenRows},journal:journal(value.journal)}
}

async function optionalSize(path:string){
  try{return (await stat(path)).size}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e}
}
function check(a:Asset,data:Buffer){
  try{if(a.kind==='model')checkGLB(data);else checkCry(data)}
  catch{throw Error('Invalid '+a.kind+' for '+a.slot)}
}

/** Binary payloads followed by a bounded manifest, its hash, length and magic.
 * At most one GLB is read at a time, even with every slot populated. */
export async function writeBackup(root:string,path:string,state:Snapshot,version:string){
  const tmp=path+'.'+randomUUID()
  const file=await open(tmp,'wx',0o600)
  const files:Entry[]=[]
  try{
    try{
      for(const a of assets){
        const source=pathOf(root,a),size=await optionalSize(source)
        if(size===undefined)continue
        if(size>limit(a))throw Error('Oversized '+a.kind+' for '+a.slot)
        const bytes=await readFile(source)
        check(a,bytes)
        files.push({...a,size:bytes.length,sha256:digest(bytes).toString('hex')})
        await file.writeFile(bytes)
      }
      const manifest=Buffer.from(JSON.stringify({format:2,version,created:Date.now(),state,files}))
      if(manifest.length>maxIndex)throw Error('Spark settings are too large.')
      const size=Buffer.alloc(4)
      size.writeUInt32LE(manifest.length)
      await file.writeFile(Buffer.concat([manifest,digest(manifest),size,signature]))
      await file.sync()
    }finally{await file.close()}
    await rename(tmp,path)
    return files
  }finally{await rm(tmp,{force:true})}
}

async function read(file:FileHandle,offset:number,size:number){
  const data=Buffer.alloc(size)
  for(let i=0;i<size;){
    const {bytesRead}=await file.read(data,i,size-i,offset+i)
    if(!bytesRead)throw Error('Incomplete Spark backup.')
    i+=bytesRead
  }
  return data
}
export function parseIndex(manifest:Buffer,schema:Schema){
  const m=JSON.parse(manifest.toString())
  if(m?.format!==1&&m?.format!==2)throw Error('Unsupported backup version. Check for a Spark update.')
  if(!Array.isArray(m.files)||m.files.length>assets.length||typeof m.version!=='string'||!/^\d+\.\d+\.\d+$/.test(m.version))throw Error('Invalid Spark manifest.')
  if(m.format===1){
    m.state.journal.memories??=[]
    m.state.config.spark3dGraphics??='high'
  }
  const seen=new Set<string>()
  const files:Entry[]=m.files.map((e:Entry)=>{
    const slot=m.format===1&&Number.isInteger(e.slot)?slots[Number(e.slot)]:e.slot
    const a=assets.find(a=>a.slot===slot&&a.kind===e.kind)
    if(!a||seen.has(a.kind+slot)||!Number.isSafeInteger(e.size)||e.size<1||e.size>limit(a)||
      typeof e.sha256!=='string'||!/^[0-9a-f]{64}$/.test(e.sha256))throw Error('Invalid or duplicate Spark asset.')
    seen.add(a.kind+slot)
    return {...a,size:e.size,sha256:e.sha256}
  })
  return {files,state:snapshot(m.state,schema),version:String(m.version)}
}

async function extract(path:string,dir:string,schema:Schema){
  const file=await open(path,'r')
  try{
    const end=(await file.stat()).size-footerSize
    if(end<1)throw Error('Incomplete Spark backup.')
    const footer=await read(file,end,footerSize),length=footer.readUInt32LE(32)
    if(!footer.subarray(36).equals(signature)||length>maxIndex||length>end)throw Error('Invalid Spark backup.')
    const raw=await read(file,end-length,length)
    if(!digest(raw).equals(footer.subarray(0,32)))throw Error('Damaged Spark manifest.')
    const index=parseIndex(raw,schema)
    let offset=0
    for(const a of index.files){
      if(offset+a.size>end-length)throw Error('Missing '+a.kind+' for '+a.slot)
      const data=await read(file,offset,a.size)
      if(digest(data).toString('hex')!==a.sha256)throw Error('Damaged '+a.kind+' for '+a.slot)
      check(a,data)
      const target=pathOf(dir,a)
      await mkdir(dirname(target),{recursive:true})
      await writeFile(target,data,{flag:'wx',mode:0o600})
      offset+=a.size
    }
    if(offset!==end-length)throw Error('Unexpected data in Spark backup.')
    return index
  }finally{await file.close()}
}

export type Review=Awaited<ReturnType<typeof extract>>&{dir:string}
export async function restoreBackup(root:string,path:string,schema:Schema,review:(data:Review)=>Promise<boolean>,apply:(state:Snapshot)=>Promise<void>){
  await mkdir(root,{recursive:true})
  const dir=await mkdtemp(join(root,'restore-'))
  let cleanup=true
  try{
    const index=await extract(path,dir,schema)
    if(!await review({...index,dir}))return false
    // Only replace named assets. A pet added since the backup keeps its files.
    const undo:(()=>Promise<void>)[]=[]
    try{
      for(const a of index.files){
        const live=pathOf(root,a),incoming=pathOf(dir,a),old=incoming+'.old'
        await mkdir(dirname(live),{recursive:true})
        if(await optionalSize(live)!==undefined){
          await rename(live,old)
          undo.push(()=>rename(old,live))
        }else undo.push(()=>rm(live,{force:true}))
        await rename(incoming,live)
      }
      await apply(index.state)
      return true
    }catch(e){
      for(const reverse of undo.reverse())try{await reverse()}catch{cleanup=false}
      if(!cleanup)throw Error('Could not roll back all files. Recovery copies: '+dir)
      throw e
    }
  }finally{if(cleanup)await rm(dir,{force:true,recursive:true})}
}
