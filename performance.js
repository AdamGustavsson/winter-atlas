// Hardware hints set the initial budget and texture allocation. Actual
// frame pacing decides how much detail to draw while moving.
export function appleMobileDevice({userAgent='',platform='',maxTouchPoints=0}={}){
 return /iPhone|iPad|iPod/i.test(userAgent)||platform==='MacIntel'&&maxTouchPoints>1
}

export function deviceProfile({cores=0,memory=0,coarse=false,saveData=false,maxTexture=0,handheld=false}={}){
 // iOS doesn't expose deviceMemory, and even a fast phone shares memory
 // between decoded rasters, WebGL textures and the rest of the scene.
 const small=handheld||(cores>0&&cores<=4)||(memory>0&&memory<=4)||saveData||(maxTexture>0&&maxTexture<=4096)
 const portable=small||coarse||(cores>0&&cores<=6)
 return {
  initial:small?2:portable?3:4,
  // Keep the survey lattice independent of the frame clock. A change in
  // rendering load must never shift the landscape under a stationary eye.
  terrain:small?.56:portable?.65:.77,
  branches:small?.30:portable?.41:.54,
  pixels:small?1100000:portable?1650000:2350000,
  shadow:small?768:portable?1024:1536,
  decoding:small?2:portable?3:6,
  filtering:small?1:portable?2:4,
  msaa:!portable,
  compact:small,
  mobileTextures:handheld
 }
}

// Resolution and milliseconds between shadow updates. Distance controls
// mesh and branch detail at every tier, including idle and paused frames.
const levels=[[.43,290],[.50,240],[.59,190],[.69,160],[.78,135],[.89,110],[1,92]]
export function adaptive(profile){
 let level=profile.initial,last=0,kind='',cooldown=0
 let sample=[],good=0,stalls=0,patience=4,lastRise=-Infinity
 function reset(){
  sample=[];last=0;good=0;stalls=0;kind=''
 }
 // Continuous camera motion and paced idle animations have different clocks.
 // Ignore event gaps, background time and one-off shader compilation stalls.
 function sampleFrame(now,phase){
  const dt=now-last
  last=now
  if(phase!==kind||phase==='still'){
   sample=[];stalls=0;good=0;kind=phase;return
  }
  if(dt<=0||now<cooldown)return
  if(dt>200){
   sample=[];good=0
   // Three consecutive long frames can be a real overload.
   if(++stalls===3){level=0;good=stalls=0;cooldown=now+380}
   return
  }
  stalls=0
  const idle=phase==='idle'
  // Reserve the lowest tier for sustained misses of the 30 Hz budget.
  const budget=idle||level<=1?33.34:16.67
  sample.push(dt)
  if(sample.length<6||sample.length<24&&sample.reduce((s,d)=>s+d,0)<365)return
  const sorted=sample.sort((a,b)=>a-b)
  const late=sorted.filter(v=>v>budget*1.35).length
  const median=sorted[Math.floor(sorted.length/2)]
  sample=[]
  // Some devices cap rAF at 30 Hz. A stable 30 with no variance should
  // not trigger endless reductions in resolution.
  const capped=!idle&&median>31&&median<35&&sorted[0]>30&&sorted.at(-2)<36
  const slow=late>=Math.max(3,sorted.length*.22)&&(!capped||level>2)
  let next=level
  if(slow){
   good=0
   next=Math.max(0,level-(median>budget*2.35?2:1))
   if(now-lastRise<1800)patience=Math.min(24,patience*2)
  }else if(!idle&&late<2&&median<(level===0?23:18.9)){
   if(++good>=patience&&level<levels.length-1){
    good=0;next++;lastRise=now
   }
  }else good=0
  if(next!==level){
   level=next
   // Exclude the cost of the resize from the next measurement.
   cooldown=now+380
  }
 }
 function frame(now,phase,w,h,dpr){
  sampleFrame(now,phase)
  const moving=phase==='motion',still=phase==='still'
  const [scale,shadowMs]=levels[level]
  const maxRatio=Math.min(dpr,1.5,Math.sqrt(profile.pixels/Math.max(1,w*h)))
  // Sharpen once on release, without a second, timed geometry change.
  const factor=still?1:moving?scale:Math.min(1,scale+.22)
  const floor=Math.min(maxRatio,.86,Math.sqrt((level?510000:350000)/Math.max(1,w*h)))
  return {level,ratio:Math.max(floor,maxRatio*factor),shadowMs}
 }
 return {frame,reset,get level(){return level}}
}
