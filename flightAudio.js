import {steps,S} from './flightPath.js'

// Drive the existing meadow, ridge and snow recordings from animation
// time. A missed fourth stride is deliberately silent until touchdown.
export function flightMix(mix,t,live){
 if(live){
  // Prime the boot sample on approach. Match the count before the
  // first strike so the mixer also plays the touchdown itself.
  if(live.touchdown){
   flightMix(mix,live.landingTime)
   if(mix.contacts?.kind==='boot')mix.contacts.elapsed=live.elapsed
   return
  }
  if(live.gap<3){
   const phase=steps.filter(([k])=>k<168).length
   mix.contacts={kind:'boot',phase,elapsed:live.elapsed,width:.125,gain:.65}
  }
  const wind=S(live.speed,4,16)
  mix.wind={gain:.2+.27*wind,pan:.22*live.bank,cutoff:9000+4200*wind,speed:.78+.38*wind}
  mix.ice.gain=mix.bell.gain=0
  mix.valley.gain*=.68
  return
 }
 const wind=S(t,10,19)-S(t,140,142)
 const cloth=S(t,5,7)-S(t,11,12)+S(t,171,173)-S(t,175,177)
 const fade=1-S(t,179,180)
 mix.wind={gain:fade*(.085+.24*wind+.047*Math.sin(t*.92)*wind+.21*cloth),
  pan:.27*Math.sin(t*.36)*wind,cutoff:12700,speed:.83+.14*wind+.24*cloth}
 mix.ice.gain=0
 mix.bell.gain=t>119&&t<125?.19:0
 mix.valley.gain*=.68*fade
 mix.spruce.gain*=fade
 const phase=steps.filter(([k])=>k<=t).length
 const run=t>9&&t<16.1,landing=t>165&&t<170.3
 if(run||landing)mix.contacts={kind:'boot',phase,elapsed:t,width:.125,gain:t<14.4?.28:.65}
}

// Time, bird, call in the two-take sheet, pitch and level. The replies
// follow the moving birds and never fire for skipped portions of a seek.
export const choughCalls=[
 [48.51,0,0,.85,.25],[49.39,1,1,1.13,.14],
 [53.53,0,1,.82,.29],[54.48,2,0,.98,.21],[55.19,1,1,1.14,.135],
 [58.84,0,0,.87,.23],[60.12,1,1,1.08,.145]
]
export function choughMix(time,points,camera){
 if(!points||time<44||time>=64)return
 const right=camera.matrixWorld.elements
 const birds=points.map(point=>{
  const delta=point.clone().sub(camera.position)
  const distance=Math.max(1,delta.length())
  const pan=(delta.x*right[0]+delta.y*right[1]+delta.z*right[2])/distance
  return {gain:Math.min(1,15/distance),pan:Math.max(-1,Math.min(1,pan*1.9))}
 })
 return {time,birds}
}
export function callCrossed(previous,time){
 if(previous==null||time<=previous||time-previous>.35)return
 return choughCalls.find(([at])=>previous<at&&time>=at)
}
