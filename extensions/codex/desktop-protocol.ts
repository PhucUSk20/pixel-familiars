export const DESKTOP_LIMIT = 30
export type DesktopPet = {id:string;name:string;motion:'fly'|'walk'|'swim';frames:string[];mask:string;width:number;height:number;flip:boolean}
export type DesktopEvent = {type:'ready'}|{type:'state';ids:string[]}|{type:'error';message:string}
/** Only bounded sprite pixels and presentation metadata cross the desktop bridge. */
export function desktopPet(value:unknown):DesktopPet|undefined {
 if(!value||typeof value!=='object')return
 const v=value as Record<string,unknown>
 if(typeof v.id!=='string'||!/^[-a-z0-9]{1,64}$/.test(v.id)||typeof v.name!=='string'||v.name.length>80)return
 if(v.motion!=='fly'&&v.motion!=='walk'&&v.motion!=='swim')return
 if(typeof v.width!=='number'||typeof v.height!=='number'||!Number.isFinite(v.width)||!Number.isFinite(v.height)||v.width<16||v.height<16||v.width>192||v.height>192)return
 if(typeof v.flip!=='boolean'||typeof v.mask!=='string'||!/^[01]{1024}$/.test(v.mask))return
 if(!Array.isArray(v.frames)||v.frames.length<1||v.frames.length>8||!v.frames.every(f=>typeof f==='string'&&f.length<350000&&/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(f)))return
 return {id:v.id,name:v.name,motion:v.motion,width:v.width,height:v.height,flip:v.flip,mask:v.mask,frames:[...v.frames]}
}
export function desktopIds(value:unknown):string[]|undefined {
 return Array.isArray(value)&&value.length<=DESKTOP_LIMIT&&value.every(id=>typeof id==='string'&&/^[-a-z0-9]{1,64}$/.test(id))?[...new Set(value)]:undefined
}
