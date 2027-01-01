import {impacts,moves} from './iceClimbMotion.js'

export function iceClimbMix(mix,time){
 const close=time<20||time>51&&time<66
 mix.wind={gain:close?.056:.094,cutoff:close?3200:5800,speed:.76,pan:.1*Math.sin(time*.49)}
 mix.ice.gain=0
 // Keep the clock out of the enumerable sound layers.
 Object.defineProperty(mix,'climbTime',{value:time,configurable:true})
}
const cues=[
 ...impacts,
 ...moves.flatMap(({start,stop,side},i)=>[
  {time:start+.042*(stop-start),type:'release',side},
  {time:start+.82*(stop-start),type:'rope',side:-1},
  {time:start+.9*(stop-start),type:i%2?'breath':'rack',side}
 ]),
 {time:65.2,type:'breath',side:1},
 {time:66.8,type:'rack',side:-1}
].sort((a,b)=>a.time-b.time)
export function iceCues(prev,t,play){
 if(!(t>prev&&t-prev<.48))return
 for(const cue of cues){
  if(cue.time>t)break
  if(cue.time>prev)play(cue)
 }
}
// Original, short non-musical foley. Excite the pick, the brittle crust
// and several falling fragments separately. A short filtered return
// suggests the opposite bank. The softer boot transient has no metal tail.
function contact(ctx,type){
 const rate=ctx.sampleRate
 const buffer=ctx.createBuffer(1,Math.ceil(rate*.69),rate),data=buffer.getChannelData(0)
 let seed=1209+type.charCodeAt(0)
 function strike(start,decay,level,attack,low,high,modes=[]){
  let bass=0,treble=0
  const filterA=1-Math.exp(-low*6.28/rate),filterB=1-Math.exp(-high*6.28/rate)
  for(let i=Math.floor(start*rate);i<data.length;i++){
   const age=i/rate-start
   const white=(seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1
   bass+=(white-bass)*filterA;treble+=(white-treble)*filterB
   let sound=treble-bass
   for(const [hz,gain,tail] of modes)sound+=Math.sin(age*hz*6.283)*gain*Math.exp(-age*tail)
   data[i]+=level*sound*Math.min(1,age/attack)*Math.exp(-age/decay)
  }
 }
 if(type==='axe'||type==='boot'){
  const axe=type==='axe'
  strike(0,.026,axe?.81:.59,.00096,104,axe?9100:3760,[[163,.43,37],[476,.25,28],[841,.18,4]])
  strike(.009,.049,.46,.007,1200,7710)
  if(axe)strike(.002,.146,.11,.0009,4720,8100,[[3384,.77,4],[4182,.39,8],[1823,.66,11]])
  for(let j=0;j<(axe?9:4);j++)strike(.019+j*j*.0054,.018,.29/(1+j*.21),.001,1720,9550)
  strike(.101,.12,.167,.019,84,1840)
 }else if(type==='rack'){
  for(let j=0;j<4;j++)strike(.026*j,.065,.09,.0007,3560,8420,[[2859+j*62,.56,6],[4751-j*87,.29,5]])
 }else if(type==='breath'){
  strike(0,.217,.34,.152,302,1765)
  strike(.14,.16,.28,.1,540,3130)
 }else if(type==='release'){
  strike(0,.036,.36,.006,382,3466,[[484,.21,14]])
  strike(.044,.075,.19,.021,1434,9680)
 }else{
  strike(0,.147,.26,.114,920,5440)
  strike(.095,.12,.28,.078,830,2811)
 }
 return buffer
}
export function iceClimbEffects(ctx,bus){
 let last
 const samples=new Map(),active=new Set()
 function stop(){
  for(const {source,gain} of active){
   gain.gain.setTargetAtTime(0,ctx.currentTime,.004)
   source.stop(ctx.currentTime+.033)
  }
  active.clear()
 }
 function play({type,time,side}){
  if(!samples.has(type))samples.set(type,contact(ctx,type))
  const source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner?.()
  const belay=time>=20&&time<27,distant=time>39&&time<51||time<6&&time>4
  source.buffer=samples.get(type)
  source.playbackRate.value=.965+.115*Math.sin(7.21*time)
  gain.gain.value=(belay?(type==='rope'?.91:.21):distant?.35:.64)*(.91+.086*Math.cos(3.12*time))
  source.connect(gain)
  if(pan){pan.pan.value=-side*.28;gain.connect(pan).connect(bus)}
  else gain.connect(bus)
  const item={source,gain};active.add(item)
  source.onended=()=>{active.delete(item);source.disconnect();gain.disconnect();pan?.disconnect()}
  source.start()
 }
 return t=>{
  if(t===undefined||t<last||t-last>=.48)stop()
  else iceCues(last,t,play)
  last=t
 }
}
