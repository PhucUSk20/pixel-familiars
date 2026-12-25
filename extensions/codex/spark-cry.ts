import {slots} from './spark-glb'

/** The longest cry in the games lasts about four seconds. */
export const maxCryBytes=2*1024*1024
/** Throws unless the page can play the file. Its name is no proof, so look at how it begins. */
export function checkCry(bytes:Uint8Array){
  if(bytes.length>maxCryBytes)throw Error('Choose a sound up to 2 MiB.')
  const head=String.fromCharCode(...bytes.subarray(0,12))
  if(!(/^(OggS|fLaC|ID3)/.test(head)||/^RIFF....WAVE/s.test(head)||head.slice(4,8)==='ftyp'||bytes[0]===0xff&&(bytes[1]&0xe0)===0xe0))
    throw Error('Choose an OGG, MP3, WAV, FLAC or M4A file.')
}
/** The file of a form in the folder `spark-cries`, named like its model. */
export const cryFile=(slot:typeof slots[number])=>slots.indexOf(slot)+'.sound'
