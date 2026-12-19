import type {ArenaMove} from './arena-repertoire'
import {legendArt} from './legend-art'
import {plateFor} from './plates'

const judgments=new Map<string,ArenaMove>()
export function withPlate(move:ArenaMove,type?:string){
  if(move.name!=='Judgment'||!move.data)return move
  const [,kind,color]=plateFor(type)
  let result=judgments.get(kind)
  if(!result){
    result={...move,data:{...move.data,type:kind},art:legendArt(move.name,move.art,color)!}
    judgments.set(kind,result)
  }
  return result
}
