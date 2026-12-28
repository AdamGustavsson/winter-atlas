// The renderer supplies only moving vehicles in earshot. Keep the vehicle
// itself as the key so two simultaneous passes never trade stereo positions.
const {min,max,sin,cos,hypot}=Math
function smooth(x){
 const t=max(0,min(1,x))
 return t*t*(3-2*t)
}
export function trafficMix(traffic,eye,rx,rz,enclosure,velocity){
 const passes=[]
 let power=0
 for(const car of traffic){
  const {pose:p,k}=car,truck=k>=7
  const dx=p.x-eye.x,dy=p.y+(truck?1.5:.65)-eye.y,dz=p.z-eye.z
  const d=hypot(dx,dy,dz,4)
  // Fade through the portal in either direction. A car under the
  // mountain must not be heard from the snow directly overhead.
  const inside=smooth((p.depth||0)/55)
  const throughMouth=enclosure*(1-smooth(d/84))
  const transmission=p.t<0?.075:(1-Math.abs(inside-enclosure)*(1-throughMouth))
  const range=240+120*enclosure
  if(d>=range||transmission<=0)continue
  const speed=p.speed
  const radial=((velocity.x-speed*cos(p.a))*dx+velocity.y*dy+(velocity.z-speed*sin(p.a))*dz)/d
  const doppler=338/(338-max(-66,min(60,radial)))
  const pace=speed/23,load=max(-1,min(1,p.slope*12))
  const level=(truck?.88:.69)*(.71+.29*pace+.09*load)
  const reach=39+18*max(pace,enclosure)
  const gain=level*transmission*(1-smooth((d/range-.48)/.52))/(1+(d/reach)**1.55)
  if(gain<.004)continue
  const pan=.88*(dx*rx+dz*rz)/hypot(dx,dz,5+Math.abs(dy)*.58)
  const cutoff=(p.t<0?640:13500/(1+(d/73)**1.7))*(.64+.36*pace)
  const pitch=(truck?1.25:.81)+.25*pace+.085*load+.024*((k*7)%5-2)
  passes.push({id:car,engine:truck?'truck':'car',gain,pan,cutoff,speed:pitch*doppler,
   tread:gain*pace**1.3*(truck?.92:1.09),roll:(.59+.47*pace)*doppler})
 }
 passes.sort((a,b)=>b.gain-a.gain)
 if(passes.length>6)passes.length=6
 for(const p of passes)power+=p.gain**2+p.tread**2*.46
 const strength=Math.sqrt(power),trim=1/max(1,strength/1.03)
 for(const p of passes){p.gain*=trim;p.tread*=trim}
 return {gain:min(1,strength),passes,enclosure}
}

// Tyre texture rolls independently of engine RPM. Two bands of filtered
// noise model coarse tread and the brighter swish of air over the asphalt.
export function treadNoise(hz){
 const pcm=new Float32Array(hz*3)
 const pole=f=>1-Math.exp(-2*Math.PI*f/hz)
 const a=pole(310),b=pole(1650),c=pole(6400)
 let seed=17641,lo=0,mid=0,hi=0
 for(let i=0;i<pcm.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  const x=seed/2147483648-1
  lo+=a*(x-lo);mid+=b*(x-mid);hi+=c*(x-hi)
  const t=i/hz
  const texture=1+.064*sin(2*Math.PI*11*t)+.052*sin(2*Math.PI*2.7*t)
  pcm[i]=(.44*(mid-lo)+.089*(hi-mid))*texture
 }
 return pcm
}

// Feed only road sounds to a pair of damped reflections. Feedback paths
// have different lengths so successive returns spread across the tunnel.
function roadBus(ctx,bus){
 const dry=ctx.createGain(),send=ctx.createGain()
 send.gain.value=0
 dry.connect(bus)
 dry.connect(send)
 for(const side of [-1,1]){
  const delay=ctx.createDelay(.2),tone=ctx.createBiquadFilter(),feedback=ctx.createGain()
  delay.delayTime.value=side<0?.069:.113
  tone.frequency.value=side<0?2650:1900
  tone.Q.value=-4
  feedback.gain.value=.58
  send.connect(delay).connect(tone).connect(feedback).connect(delay)
  if(ctx.createStereoPanner){
   const pan=ctx.createStereoPanner()
   pan.pan.value=side*.82
   tone.connect(pan).connect(bus)
  }else tone.connect(bus)
 }
 return {dry,send:send.gain}
}

export function trafficPlayer(ctx,bus,voice,asset,joinLoop){
 const active=new Map(),samples={}
 let road
 function start(sound,p){
  const node=voice(sound,road.dry)
  const {src,pan,tone}=node
  Object.assign(src,sound.region)
  src.loop=true
  tone.value=p.cutoff
  if(pan)pan.value=p.pan
  src.start(0,src.loopStart+Math.random()*(src.loopEnd-src.loopStart))
  return node
 }
 function update({passes=[],enclosure=0}={}){
  const now=ctx.currentTime
  if(!road&&passes.length){
   road=roadBus(ctx,bus)
   const pcm=treadNoise(ctx.sampleRate),buffer=ctx.createBuffer(1,pcm.length,ctx.sampleRate)
   buffer.copyToChannel(pcm,0)
   samples.tyres={buffer,region:joinLoop(buffer,.22)}
  }
  if(!road)return
  road.send.setTargetAtTime(enclosure*.32,now,.095)
  for(const [id,pair] of active)if(!passes.some(p=>p.id===id)){
   for(const node of pair){
    node.gain.setTargetAtTime(0,now,.026)
    node.src.stop(now+.15)
   }
   active.delete(id)
  }
  for(const p of passes){
   let pair=active.get(p.id)
   if(!pair){
    const type=p.engine
    if(!samples[type]){
     samples[type]='pending'
     asset(type).then(sound=>{
      if(sound)samples[type]=sound
      else setTimeout(()=>delete samples[type],15000)
     })
    }
    if(!samples[type].buffer)continue
    pair=[start(samples[type],p),start(samples.tyres,p)]
    pair[0].src.playbackRate.value=p.speed
    pair[1].src.playbackRate.value=p.roll
    active.set(p.id,pair)
   }
   for(const [i,node] of pair.entries()){
    node.gain.setTargetAtTime(i?p.tread:p.gain,now,.043)
    node.pan?.setTargetAtTime(p.pan,now,.038)
    node.tone.setTargetAtTime(p.cutoff,now,.07)
    node.src.playbackRate.setTargetAtTime(i?p.roll:p.speed,now,.056)
   }
  }
 }
 return {update,active}
}
