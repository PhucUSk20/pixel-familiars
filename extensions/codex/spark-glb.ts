// Append only. Each model keeps its storage key when the maps change.
export const extraPets=[
  {name:'Mega Mewtwo X',flies:false},
  {name:'Mega Mewtwo Y',flies:true},
  {name:'Ho-Oh',flies:true},
  {name:'Mega Latias',flies:true},
  {name:'Mega Latios',flies:true},
  {name:'Groudon',flies:false},
  {name:'Kyogre',flies:true},
  {name:'Rayquaza',flies:true},
  {name:'Deoxys Normal',flies:true},
  {name:'Deoxys Attack',flies:true},
  {name:'Deoxys Defense',flies:true},
  {name:'Deoxys Speed',flies:true},
  {name:'Arceus',flies:false},
  {name:'Dialga Origin',flies:false},
  {name:'Palkia Origin',flies:false},
  {name:'Regigigas',flies:false},
  {name:'Heatran',flies:false},
  {name:'Hoopa',flies:true},
  {name:'Reshiram',flies:false},
  {name:'Zekrom',flies:false},
  {name:'Kyurem',flies:false},
  {name:'Xerneas',flies:false},
  {name:'Yveltal',flies:true},
  {name:'Mega Zygarde',flies:false},
  {name:'Solgaleo',flies:false},
  {name:'Lunala',flies:true},
  {name:'Necrozma',flies:true},
  {name:'Necrozma Dawn Wings',flies:true},
  {name:'Necrozma Dusk Mane',flies:false},
  {name:'Ultra Necrozma',flies:true},
  {name:'Zacian',flies:false},
  {name:'Zamazenta',flies:false},
  {name:'Eternatus',flies:true},
  {name:'Calyrex Ice Rider',flies:false},
  {name:'Calyrex Shadow Rider',flies:false},
  {name:'Eternamax Eternatus',flies:true},
  {name:'Koraidon',flies:false},
  {name:'Miraidon',flies:false},
  {name:'Koraidon Apex Build',flies:false},
  {name:'Miraidon Ultimate Mode',flies:true},
  {name:'Terapagos',flies:false},
  {name:'Terapagos Terastal',flies:false},
  {name:'Terapagos Stellar',flies:true},
] as const

// Fixed slot names also determine the storage keys. Never accept a file path
// or URL from a webview or from a workspace configuration.
export const slots=['Dialga','Palkia','Giratina','Giratina Origin','Primal Groudon','Primal Kyogre',
  'Mega Rayquaza','Mewtwo','Lugia','Zygarde Complete','White Kyurem','Black Kyurem',...extraPets.map(p=>p.name)] as const
export type Slot=typeof slots[number]
/** Sculpted for Spark, so it may travel with the extension. */
export const OWN_MODELS:Partial<Record<Slot,string>>={'Terapagos Stellar':'terapagos-stellar.glb'}
/** Forms that no longer appear. They keep their places, because files are stored by slot number. */
export const RETIRED:readonly Slot[]=['Terapagos','Terapagos Terastal']
export const active=slots.filter(name=>!RETIRED.includes(name))
export const maxModelBytes=20*1024*1024
/** Throws unless Spark can use the file. Returns its description and where its binary data starts. */
export function checkGLB(bytes:Uint8Array){
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
  if(bytes.length<28||bytes.length>maxModelBytes||v.getUint32(0,true)!==0x46546c67||
    v.getUint32(4,true)!==2||v.getUint32(8,true)!==bytes.length||v.getUint32(16,true)!==0x4e4f534a)
    throw Error('Choose a GLB 2.0 file up to 20 MiB.')
  const end=20+v.getUint32(12,true)
  if(end+8>bytes.length||v.getUint32(end+4,true)!==0x004e4942||end+8+v.getUint32(end,true)!==bytes.length)
    throw Error('Missing embedded binary data.')
  const json=JSON.parse(new TextDecoder().decode(bytes.subarray(20,end)))
  if(!json.meshes?.length||json.buffers?.length!==1||json.buffers[0].uri!==undefined||
    json.images?.some((img:{uri?:string;bufferView?:number})=>img.uri!==undefined||!Number.isInteger(img.bufferView)))
    throw Error('Embed all meshes and textures in one GLB file.')
  if(json.nodes?.length>2048||json.images?.length>64||json.meshes.length>512||
    json.accessors?.some((a:{count:number})=>!Number.isSafeInteger(a.count)||a.count<0||a.count>1500000))
    throw Error('This model exceeds Spark’s geometry limits.')
  for(const ext of json.extensionsRequired??[]){
    if(!['KHR_draco_mesh_compression','EXT_texture_webp','KHR_materials_unlit','KHR_mesh_quantization','KHR_texture_transform'].includes(ext))
      throw Error('Unsupported GLB extension: '+ext)
  }
  return {json,data:end+8}
}
