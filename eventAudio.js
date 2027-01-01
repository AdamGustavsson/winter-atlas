// A handful of spectators start as the rider enters the finish fencing.
// The second group responds near the line, even on a slow approach.
// Positions are relative to the two spectator rows in competitionSite.js.
function audience(){
 let seed=5013
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const people=Array.from({length:14},(_,i)=>({
  side:(i%2?1:-1)*(8.9+rand()),along:i<3?-3.65:3.3+rand()*12,
  tone:i%7,pace:.208+rand()*.188,weight:.79+.39*rand()
 }))
 function wave(first,last,early){
  const events=[]
  for(let i=first;i<last;i++){
   const p=people[i]
   let t=early?[0,.258,.715][i]:.67*rand()
   const count=early?3:i<5?7:3+Math.floor(rand()*3)
   for(let j=0;j<count;j++){
    const slow=j/(count-1)
    events.push({...p,t,pitch:.94+.11*rand(),level:p.weight*(.75+.32*rand())*(1-.38*slow*slow)})
    t+=p.pace*(.8+.42*rand()+.79*slow*slow)
   }
  }
  if(early)events.push({...people[1],t:1.456,pitch:.98,level:.71})
  else for(const event of events)event.t+=Math.max(0,event.t-2)*.94
  return events.sort((a,b)=>a.t-b.t)
 }
 return [wave(0,3,true),wave(3,14,false)]
}
const waves=audience()

// Cupped palms close in two or three irregular contacts. Each produces
// a short band of air, a lower pressure pulse and a soft snow reflection.
function clap(ctx,id){
 const hz=24000,buffer=ctx.createBuffer(1,Math.round(hz*.263),hz)
 const pcm=buffer.getChannelData(0)
 let seed=17237+id*1109
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const size=.81+.066*id
 function hit(at,level,decay,edge){
  let low=0,high=0,body=0,muffle=0
  const filter=f=>1-Math.exp(-6.283*f*size/hz)
  const l=filter(1110),h=filter(edge),b=filter(475),m=filter(2310)
  const start=Math.floor(at*hz)
  for(let i=start;i<pcm.length;i++){
   const age=(i-start)/hz,white=rand()*2-1
   low+=l*(white-low);high+=h*(white-high);body+=b*(low-body)
   muffle+=m*(low-muffle)
   const slap=high-low+(low-body)*.92+(low-muffle)*1.49
   pcm[i]+=level*slap*Math.min(1,age/.00065)*Math.exp(-age/decay)
  }
 }
 hit(0,.49,.011,6570)
 hit(.002+rand()*.004,.39,.015,5500)
 hit(.008+rand()*.004,.28,.019,4100)
 hit(.016+rand()*.01,.196,.04,3220)
 hit(.043+rand()*.026,.139,.048,2990)
 hit(.089+rand()*.013,.06,.042,2340)
 for(let i=0;i<384;i++)pcm[pcm.length-i-1]*=i/384
 return buffer
}

// Two distinct shouts, then an isolated cowbell, in one mono file. The
// two primary bells sit in the raised hands behind the left and right
// fences. Each hits at its own rate, independent of the playback speed.
const approach=[
 {side:-9.1,along:3.3,offset:0,length:6,pitch:1,level:.77,delay:0},
 {side:8.53,along:5.40,offset:12,length:4.5,pitch:.89,level:.78,delay:.14},
 {side:-8.95,along:-3.52,offset:13.12,length:3.38,pitch:1,level:.48,delay:.54}
]
const crossing=[
 {side:9.3,along:10,offset:6,length:6,pitch:1.04,level:.82,delay:0},
 {side:-8.57,along:8.39,offset:12,length:4.5,pitch:1.13,level:.62,delay:.25},
 {side:9.26,along:14.46,offset:13.12,length:3.38,pitch:.80,level:.49,delay:.88}
]

export function finishApplause(ctx,bus,asset){
 const voices=new Map(),active=new Set()
 let last,intro,swell,sheet,loading
 function stop(){
  for(const {source,gain} of active){
   gain.gain.setTargetAtTime(0,ctx.currentTime,.005)
   source.stop(ctx.currentTime+.029)
  }
  active.clear()
  last=intro=swell=undefined
 }
 function emit(p,buffer,level,stereo,delay,skip=0){
  const source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner?.()
  source.buffer=buffer
  source.playbackRate.value=p.pitch
  gain.gain.value=skip?0:level
  if(skip)gain.gain.setTargetAtTime(level,ctx.currentTime,.015)
  source.connect(gain)
  if(pan){pan.pan.value=stereo;gain.connect(pan).connect(bus)}
  else gain.connect(bus)
  const item={source,gain,pan};active.add(item)
  source.onended=()=>{active.delete(item);source.disconnect();gain.disconnect();pan?.disconnect()}
  if(p.length)source.start(ctx.currentTime+delay,p.offset+skip,p.length-skip)
  else source.start(ctx.currentTime+delay)
  return item
 }
 return (event,t,eye,rx,rz,rate=1)=>{
  if(!event?.rider){if(last!==undefined)stop();return}
  if(t<last||t-last>.55)stop()
  const [x,z,yaw]=event.finish,{rider}=event
  const dx=Math.sin(yaw),dz=Math.cos(yaw),u=rider.x-x,v=rider.z-z
  const along=u*dx+v*dz,side=u*dz-v*dx
  // Only load the crowd on a run with sound enabled, in time for the
  // approach. A late decode never starts a voice on a different run.
  if(asset&&!sheet&&!loading&&along> -145&&along<32&&Math.abs(side)<90){
   loading=asset('fence').then(sound=>{sheet=sound?.buffer;loading=null})
  }
  if(along< -36||along>32||Math.abs(side)>14||Math.hypot(x-eye.x,z-eye.z)>62){
   if(last!==undefined)stop()
   return
  }
  last=t
  if(intro===undefined){
   if(rider.speed<1.2||along>2||Math.abs(side)>10)return
   intro={start:t,next:0,voices:[]}
  }
  if(!swell&&along> -7&&Math.abs(side)<8)swell={start:t,next:0,voices:[]}
  function spatial(p){
   const a=x+dz*p.side+dx*p.along-eye.x,b=z-dx*p.side+dz*p.along-eye.z
   const distance=Math.hypot(a,b,2)
   // Let the last whistles recede before a guided run pauses itself.
   const tail=Math.min(1,(event.remaining??Infinity)/rate)
   return {distance,level:p.level*Math.max(0,1-distance/60)**1.5*tail,pan:.84*(rx*a+rz*b)/distance}
  }
  function cheer(group,list){
   if(!sheet)return
   for(const [i,p] of list.entries()){
    const node=group.voices[i],{distance,level,pan}=spatial(p)
    if(!node){
     const lag=p.delay-(t-group.start)/rate
     const skip=Math.max(0,-lag*p.pitch)
     if(skip<p.length-.2)group.voices[i]=emit(p,sheet,level,pan,Math.max(0,lag)+distance/343,skip)
    }else if(active.has(node)){
     // Follow each group past the camera as the skis slide to a stop.
     node.gain.gain.setTargetAtTime(level,ctx.currentTime,.065)
     node.pan?.pan.setTargetAtTime(pan,ctx.currentTime,.055)
    }
   }
  }
  cheer(intro,approach)
  if(swell)cheer(swell,crossing)
  function cue(group,list){
   // Look ahead through one mixer update. Keep staggered claps distinct
   // even on compact profiles, and avoid pitching them up on fast replay.
   while(group.next<list.length){
    const p=list[group.next],delay=(group.start+p.t-t)/rate
    if(delay>.09)return
    group.next++
    if(delay<-.06)continue
    const {distance,level,pan}=spatial(p)
    if(distance>=60)continue
    if(!voices.has(p.tone))voices.set(p.tone,clap(ctx,p.tone))
    emit(p,voices.get(p.tone),(sheet?.33:.52)*level,pan,Math.max(0,delay)+distance/343)
   }
  }
  if(!swell)cue(intro,waves[0])
  else cue(swell,waves[1])
 }
}
