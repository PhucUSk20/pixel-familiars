import type {CallBank} from './calls'
import call from './audio/ancient-call.wav'
import roar from './audio/ancient-roar.wav'
import cliff from './audio/ancient-cliff.wav'
import beam from './audio/ancient-beam.wav'
import glass from './audio/ancient-glass.wav'
import iron from './audio/ancient-iron.wav'
import halo from './audio/ancient-halo.wav'
import fault from './audio/ancient-fault.wav'

export const ancientEffects=['rumble','palm','grind','halo','lock','shine','awaken','challenge','throw','rock','charge','gaze','fall','ward','shatter','repel','chain','strain','seal','sink','peace'] as const
export type AncientSound=typeof ancientEffects[number]

// Offsets are in the source recording. Lengths and envelopes follow the action in world seconds.
export function ancientSound(effect:AncientSound,v:number,at:number,bank:CallBank,to:AudioNode){
  const ctx=to.context
  let end=at
  function layer(bytes:Uint8Array,level:number,rate=1,offset=0,length=9,delay=0,attack=.009,release=.24){
    const buffer=bank.read(bytes),source=ctx.createBufferSource(),amp=ctx.createGain()
    const start=at+delay,duration=Math.min(length,(buffer.duration-offset)/rate),stop=start+duration
    source.buffer=buffer
    source.playbackRate.value=rate
    amp.gain.setValueAtTime(0,start)
    amp.gain.linearRampToValueAtTime(level,start+Math.min(attack,duration*.45))
    amp.gain.setValueAtTime(level,stop-Math.min(release,duration*.5))
    amp.gain.linearRampToValueAtTime(0,stop)
    source.connect(amp).connect(to)
    source.start(start,offset)
    source.stop(stop)
    end=Math.max(end,stop)
  }
  switch(effect){
    case 'rumble':
      layer(fault,.69,.8)
      layer(call,.39,.68,0,6,1.1)
      break
    case 'grind':
      layer(fault,.81,.91+v*.08,.28*v,5.6,0,.35,.9)
      layer(cliff,.55,.64+.07*v,.84,3.9,.56+.34*v)
      break
    case 'palm':
      layer(cliff,1.14,v?.74:.91)
      layer(iron,.32,.56+.11*v,.4,2,.1)
      break
    case 'halo':
      layer(halo,.62,.76,0,5,0,.5)
      layer(call,.5,1.14)
      break
    case 'lock':
      layer(iron,.71,.64+.074*v,.41,1.6)
      layer(cliff,.58,.82+.09*v,0,.89)
      break
    case 'shine':
      layer(halo,.83,1.19)
      layer(glass,.45,.8,1.15)
      break
    case 'awaken':
      layer(beam,.68,.81,.94,2.8,0,.01,1.7)
      layer(call,1,.77)
      layer(roar,.81,.69,0,8,.48)
      break
    case 'challenge':
      layer(cliff,.62,.68)
      layer(roar,.69,.81,1.88,4,.08,.17)
      break
    case 'throw':
      layer(beam,.94,.68+v*.12,.42,1.49,0,.16,.61)
      layer(cliff,.6,1.19,.78,1.56)
      break
    case 'rock':
      layer(cliff,.79,.95+Math.random()*.56,0,1.1)
      break
    case 'charge':
      layer(beam,1.32,v?.41:.55,0,v?2.29:1.69,0,.04,.045)
      layer(call,.51,v?.8:1,0,v?2.29:1.69)
      break
    case 'gaze':
      layer(beam,1.1,1,.94)
      layer(roar,.36,.83,.57,4,.21,.35,1)
      break
    case 'fall':
      layer(beam,1.08,.66,.62,1.35,0,.12,.78)
      break
    case 'ward':
      layer(cliff,.97,.91-.063*v,0,v===4?3:1.3)
      layer(halo,.49,.74+.11*v,0,2)
      break
    case 'shatter':
      layer(glass,.72,.82+.1*v)
      break
    case 'repel':
      layer(beam,.91,1.21,.94,3,0,.01,1.6)
      layer(halo,.7,.9)
      layer(roar,.59,.86,.12,4,.19)
      break
    case 'chain':
      layer(iron,.88,.76+.09*(v%4),.22)
      layer(cliff,.46,.94+.04*v,0,1,.33)
      break
    case 'strain':
      layer(roar,.96,.71,0,4.39,0,.04,.16)
      layer(iron,.59,.48,0,4.31,.8)
      layer(fault,.48,1.12,0,4.36)
      break
    case 'seal':
      layer(cliff,1,.65)
      layer(iron,.82,.62,.43)
      layer(call,.72,.72,0,6,.25)
      layer(halo,.7,.94,0,5,.39)
      break
    case 'sink':
      layer(fault,.8,.74)
      layer(call,.46,.62,1.32,6,0,.8)
      break
    case 'peace':
      layer(halo,.53,.86,.41,5,0,.41)
      layer(glass,.32,.92,1.19,2,.83)
      break
  }
  return end
}
