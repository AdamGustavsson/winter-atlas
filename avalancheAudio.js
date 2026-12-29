import {stroke,bite,toss,probeLock,shovelLock} from './avalancheGear.js'

export const firstBreath=56.84

// Synchronize the receiver and tool contacts to film time, including slow
// motion and chapter jumps. All sources go through the atlas volume bus.
export function avalancheMix(mix,t){
 const step=(a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a)))
 const flow=step(3.35,5.86)-step(6.26,6.63)
 const buried=step(6.21,6.59)-step(9.4,11.38)
 const listen=step(34.85,35.6)-step(36.46,37.28)
 const hush=step(firstBreath-.88,firstBreath-.11)-step(firstBreath+2.12,firstBreath+3.82)
 mix.wind={gain:.145+.41*flow-.122*buried-.113*hush-.096*listen+.093*step(62.5,65.48)-.11*step(66.16,67),
  cutoff:10000-flow*5800-9200*buried-6800*hush-6300*listen,speed:.88-.34*flow-.29*buried,
  pan:.36*Math.sin(1.9*t)*flow}
 mix.ice.gain=0
 mix.fracture={gain:.21*(step(3,3.18)-step(4,6.1)),cutoff:7500}
 mix.edges={gain:.31*(1-step(4.4,6.1)+step(14,15)-step(19,22)),
  speed:.92,pan:.34*Math.sin(2.2*t)}
 mix.snowSlide={gain:.56*flow,speed:.4+.25*flow,cutoff:660}
}
// Six separate, faded 600 ms clips. Trigger crossings in continuous
// stroke time so a slow frame over a cycle boundary still gets its cue.
export function shovelCues(prev,t,play){
 if(!(t>prev&&t-prev<.48)||t<41||prev>56.1)return
 for(const i of [0,1]){
  const before=stroke(prev,i).k,now=stroke(t,i).k
  for(const landing of [false,true]){
   const phase=landing?toss+.215:bite
   const n=Math.floor(now-phase)
   if(n<0||n>=10||before>=n+phase)continue
   const variant=(n+Math.floor(n/3)+2*i+(landing?1:0))%3
   const rate=(i?.84:.975)+.072*Math.sin(7.5*n+2*i+Number(landing))
   // The camera moves from the pair to each shoveller in turn.
   // Preserve the sides of the trench as the distant blade falls away.
   const close=t>=45.12&&t<49.6?0:t>=51.12&&t<53.24?1:null
   const near=close===i
   const pan=(i?1:-1)*(near?.09:close===null?.29:.56)*(landing?1.48:1)
   const level=(near?1.14:close===null?(i?.83:1):.49)*(landing?.29:.77)*(.95+.09*Math.sin(4.6*n+i))
   play(variant+(landing?3:0),rate,pan,level)
  }
 }
}
// One stereo recording carries the timed avalanche, pulse, footsteps
// and equipment. Rejoin it at film time after loading, pausing or seeking.
// The beacon, shovel strokes and breathing stay at natural pitch.
export function rescueTrack(ctx,bus,asset){
 let buffer,loading,current
 function stop(){
  if(!current)return
  const {src,amp}=current,now=ctx.currentTime
  amp.gain.setTargetAtTime(0,now,.004)
  src.stop(now+.025)
  current=null
 }
 return (t,rate=1)=>{
  if(t===undefined){stop();return}
  if(!buffer){
   if(!loading)loading=asset('rescue').then(sound=>{buffer=sound?.buffer;loading=null})
   return
  }
  const now=ctx.currentTime
  if(current){
   const elapsed=(now-current.time)*current.rate
   if(current.rate===rate&&Math.abs(t-current.offset-elapsed)<.115)return
   stop()
  }
  if(t>=buffer.duration)return
  const src=ctx.createBufferSource(),amp=ctx.createGain()
  src.buffer=buffer
  src.playbackRate.value=rate
  amp.gain.setValueAtTime(0,now)
  amp.gain.linearRampToValueAtTime(1,now+.017)
  src.connect(amp).connect(bus)
  src.onended=()=>{src.disconnect();amp.disconnect()}
  src.start(now,t)
  current={src,amp,rate,time:now,offset:t}
 }
}
export function avalancheEffects(ctx,bus,asset){
 const track=rescueTrack(ctx,bus,asset)
 let last,noise,shovels,loading,breath,breathLoad
 const live=new Set()
 function playShovel(clip,rate,pan,level){
  if(!shovels)return
  const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),amp=ctx.createGain(),p=ctx.createStereoPanner?.()
  src.buffer=shovels
  src.playbackRate.value=rate
  filter.type='lowpass'
  filter.frequency.value=clip>=3?2350:Math.abs(pan)>.5?2300:Math.abs(pan)<.15?11400:pan>0?5900:8600
  filter.Q.value=-3
  const now=ctx.currentTime
  amp.gain.setValueAtTime(0,now)
  amp.gain.linearRampToValueAtTime(level,now+(clip>=3?.039:.009))
  amp.gain.setValueAtTime(level,now+.39/rate)
  amp.gain.linearRampToValueAtTime(0,now+.59/rate)
  src.connect(filter).connect(amp)
  if(p){p.pan.value=pan;amp.connect(p).connect(bus)}else amp.connect(bus)
  live.add(src)
  src.onended=()=>{live.delete(src);src.disconnect();filter.disconnect();amp.disconnect();p?.disconnect()}
  src.start(now,clip*.6,.6)
 }
 function noiseSource(cutoff){
  if(!noise){
   noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
   const pcm=noise.getChannelData(0)
   for(let i=0;i<pcm.length;i++)pcm[i]=Math.random()*2-1
  }
  const node=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
  node.buffer=noise;filter.type='lowpass';filter.frequency.value=cutoff
  node.connect(filter)
  return [node,filter]
 }
 function effect(hz,level,length,pan,crunch=false){
  const now=ctx.currentTime,amp=ctx.createGain(),p=ctx.createStereoPanner?.()
  const tone=crunch?null:ctx.createOscillator()
  const [src,out]=crunch?noiseSource(hz):[tone,tone]
  if(tone)tone.frequency.value=hz
  const gain=amp.gain
  gain.setValueAtTime(0,now)
  gain.linearRampToValueAtTime(level,now+.006)
  gain.linearRampToValueAtTime(level*.8,now+length*(crunch?.12:.74))
  gain.exponentialRampToValueAtTime(.0001,now+length)
  out.connect(amp)
  if(p){p.pan.value=pan;amp.connect(p).connect(bus)}else amp.connect(bus)
  live.add(src)
  src.onended=()=>{live.delete(src);src.disconnect();out.disconnect();amp.disconnect();p?.disconnect()}
  src.start(now);src.stop(now+length)
 }
 return (t,rate)=>{
  track(t,rate)
  if(t>=28&&t<56&&!loading&&!shovels){
   loading=asset('shovel').then(sound=>{shovels=sound?.buffer;loading=null})
  }
  if(t>=41&&t<firstBreath&&!breathLoad&&!breath){
   breathLoad=asset('breath').then(sound=>{breath=sound?.buffer;breathLoad=null})
  }
  const prev=last
  last=t
  if(t===undefined||prev===undefined||t<prev||t-prev>.48){
   for(const node of live)node.stop()
   if(t===undefined)return
  }
  if(!(t>prev&&t-prev<.48))return
  if(t>=14&&t<30.7){
   const pulses=t=>Math.floor((t-14)*1.13+.095*(t-14)**2)
   if(pulses(t)!==pulses(prev)){
    const near=Math.min(1,(t-14)/9)
    effect(1910,.022+.015*near,.105-.029*near,-.32+.28*near)
    effect(3820,.004,.046,-.25)
   }
  }
  for(const click of [probeLock,shovelLock])if(prev<click&&t>=click)effect(7500,.054,.069,-.12,true)
  if(prev<35.12&&t>=35.12)effect(1250,.11,.3,-.08,true)
  if(prev<firstBreath&&t>=firstBreath&&breath){
   const src=ctx.createBufferSource(),amp=ctx.createGain()
   src.buffer=breath
   amp.gain.value=.84
   src.connect(amp).connect(bus)
   live.add(src)
   src.onended=()=>{live.delete(src);src.disconnect();amp.disconnect()}
   src.start(ctx.currentTime)
  }
  shovelCues(prev,t,playShovel)
 }
}
