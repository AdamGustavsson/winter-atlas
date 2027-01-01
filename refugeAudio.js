import {arrival,climbProgress} from './refugeClimb.js'
import {muletsStairs} from './muletsStairs.js'

// Crossing n = i - 1/2 is the moment stepAt puts this foot on point i.
// Only count contacts in the frame that actually played, never a seek.
export function refugeContacts(start,time,play){
 if(!(time>=34&&time<52&&time>start&&time-start<.28))return
 const rock=time<40
 for(const partner of [false,true]){
  const n=climbProgress(time,partner),i=Math.floor(n+.5)
  if(i===Math.floor(climbProgress(Math.max(start,rock?34:40),partner)+.5))continue
  play(partner,i,i%2?-1:1,rock?'rock':i<=muletsStairs.count?'tread':'deck')
 }
}

// A rubber-edged boot striking stone, an open steel tread, or the
// heavier landing. Make short mono impulses once, independent of RAF.
export function bootStrike(ctx,material,variant){
 const rate=ctx.sampleRate
 const buffer=ctx.createBuffer(1,Math.ceil(rate*.46),rate),out=buffer.getChannelData(0)
 let seed=731+103*variant
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function grit(start,attack,decay,gain,low,high){
  let a=0,b=0
  const p=1-Math.exp(-low*6.28/rate),q=1-Math.exp(-high*6.28/rate)
  for(let i=Math.ceil(start*rate);i<Math.min(out.length,(start+6*decay)*rate);i++){
   const t=i/rate-start,noise=2*random()-1
   a+=p*(noise-a);b+=q*(noise-b)
   out[i]+=gain*(b-a)*Math.min(1,t/attack)*Math.exp(-t/decay)
  }
 }
 function ring(start,hz,decay,level){
  const r=Math.exp(-1/(rate*decay)),phase=2*Math.PI*hz/rate
  const a=2*r*Math.cos(phase),b=r*r
  let prev=0,x=level*Math.sin(phase)
  for(let i=Math.round(start*rate);i<Math.min(out.length,(start+7*decay)*rate);i++){
   out[i]+=x
   const next=a*x-b*prev;prev=x;x=next
  }
 }
 const rock=material==='rock',deck=material==='deck'
 const heel=.013+.016*random()
 grit(0,.0007,.021,.78,83,rock?5100:8300)
 grit(heel,.0011,.024,.48,64,2700)
 ring(.001,146+random()*54,.019,.24)
 ring(heel,89+random()*33,.026,.13)
 if(rock){
  // A short sole scuff followed by a few grains breaking free.
  grit(.002,.003,.052,.39,630,5900)
  grit(.028,.016,.045,.36,179,1740)
  for(let i=0;i<9;i++){
   const t=.019+random()**2*.112
   grit(t,.0003,.007,.21,1300,9100)
   ring(t,620+random()*2300,.004,.111)
  }
 }else{
  // Fast attack through the grating, followed by a lower load on the
  // stringers. The landing damps the grating and carries more bass.
  const body=deck?.71:1,tail=deck?.43:1
  for(const [hz,decay,gain] of [[109,.069,.17],[243,.083,.15],[539,.093,.092],[857,.067,.105],[1376,.051,.098],[2232,.039,.08],[3532,.029,.068]]){
   const f=hz*(.988+.024*random())*(deck?.82:1)
   ring(.001,f,decay*tail,gain*body)
   ring(heel,f,decay*tail,.56*gain*body)
  }
  for(const t of [.011,.034,.064+random()*.018]){
   grit(t,.0003,.012,.34*body,1660,11800)
   ring(t,2700+random()*1700,.017,.041*body)
  }
 }
 // Limit the individual strike before attenuation and the master bus.
 let peak=0
 for(const x of out)peak=Math.max(peak,Math.abs(x))
 for(let i=0;i<out.length;i++)out[i]*=.9/peak*Math.min(1,(out.length-1-i)/(.012*rate))
 return {buffer}
}

export function refugeSteps(ctx,voice){
 const cache=new Map(),active=new Set()
 let previous
 return (time,rate,start,camera,height)=>{
  const live=time>=34&&time<52
  const continuous=live&&previous===start&&time>start&&time-start<.28
  previous=live?time:undefined
  if(!continuous){
   for(const node of active){
    node.gain.setTargetAtTime(0,ctx.currentTime,.009)
    node.src.stop(ctx.currentTime+.05)
   }
   active.clear()
   return
  }
  refugeContacts(start,time,(partner,index,side,material)=>{
   const foot=arrival(time,partner,height).feet[side],eye=camera.position
   const x=foot.x-eye.x,z=foot.z-eye.z,d=Math.hypot(x,z,foot.y-eye.y)
   const variant=(index+Number(partner))%3,key=material+variant
   if(!cache.has(key))cache.set(key,bootStrike(ctx,material,variant))
   const node=voice(cache.get(key)),basis=camera.matrixWorld.elements
   if(node.pan)node.pan.value=.86*(x*basis[0]+z*basis[2])/Math.max(1,d)
   node.gain.value=(partner?.26:.355)*(material==='deck'?.72:1)*Math.min(1,6/d)*(.92+.08*Math.sin(5.1*index))
   node.tone.value=Math.max(3100,12800-355*d)
   node.src.playbackRate.value=(partner?.93:1.04)+.024*Math.sin(2.4*index)
   active.add(node)
   node.src.addEventListener('ended',()=>active.delete(node),{once:true})
   node.src.start(ctx.currentTime+Math.max(0,d/340-.5*(time-start)/rate))
  })
 }
}
