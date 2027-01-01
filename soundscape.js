import {iceClimbEffects,iceClimbMix} from './iceClimbAudio.js'
import {refugeSteps} from './refugeAudio.js'
import {spindriftMix,spindriftNoise} from './snowAudio.js'
import {finishApplause} from './eventAudio.js'
import {climbTone} from './soaring.js'
import {flightMix,choughMix,callCrossed,sailNoise,sailMix} from './flightAudio.js'
import {avalancheMix,avalancheEffects} from './avalancheAudio.js'
import {rescueFoley} from './rescueFoley.js'
import {doorCloses,rescueCue,rescueMix} from './rescueAudio.js'
import {trafficMix,trafficPlayer} from './trafficAudio.js'
import {skiFoley,timberPCM,harnessPCM,inhaleCue} from './skiAudio.js'
import {landscape} from './acoustics.js'
import {buttonSample} from './buttons.js'
import {wheelTrain} from './sheaves.js'
import {put} from './i18n.js'

export const loops={winch:.76,rotor:1.75,slide:.34,car:.74,truck:.58,arve:1.55,wind:2.52,spruce:2.85,valley:1.04,drive:.62,rollers:.32,haul:.49,bullwheel:.46,edges:.83,steps:.38}
const names={snowSlide:'Avalanche rescue',fracture:'Glacier',foley:'Glacier',rotor:'Rescue helicopter',traffic:'Road traffic',arve:'Arve',contacts:'Ski touring',rack:'Railway',wind:'Ridge wind',spruce:'Fir forest',valley:'Valley',ice:'Glacier',drive:'Lift station',rollers:'Pylons',haul:'Chairlift',bullwheel:'Button lift',wire:'Cable',edges:'Ski descent',steps:'Ski touring',brake:'Ski descent'}
const approach=(p,value,now,seconds)=>p.setTargetAtTime(value,now,seconds)

// Make the join in decoded PCM. Exclude both MP3 edges so neither codec
// delay nor a different browser sample rate puts a gap in the loop.
export function joinLoop(buffer,overlap){
 const start=Math.round(buffer.sampleRate*.075),n=Math.round(overlap*buffer.sampleRate)
 const end=buffer.length-start-n
 if(end<=start+n)throw Error('Short audio buffer')
 for(let j=0;j<buffer.numberOfChannels;j++){
  const p=buffer.getChannelData(j)
  for(let i=0;i<n;i++){
   const angle=Math.PI*.5*i/n
   p[start+i]=p[end+i]*Math.cos(angle)+p[start+i]*Math.sin(angle)
  }
 }
 return {loopStart:start/buffer.sampleRate,loopEnd:end/buffer.sampleRate}
}

// A lane can have at most one chair over its six wheels. Start at the
// current grip position, including on a late decode or a mid-pass unmute.
// Subsequent frames steer the sound without retriggering each impact.
export function passPlayer(ctx,voice,aim,assemble=wheelTrain){
 const lanes=new Map()
 function end(id,node){
  const now=ctx.currentTime
  approach(node.gain,0,now,.014)
  node.src.stop(now+.065)
  lanes.delete(id)
 }
 function update(passes,sheet){
  const now=ctx.currentTime
  for(const [id,node] of lanes){
   const p=passes.find(v=>v.id===id)
   if(!p||p.number!==node.number||p.speed!==node.speed)end(id,node)
  }
  if(!sheet)return
  for(const p of passes){
   let node=lanes.get(p.id)
   if(node){
    // On slow devices the film clock can run slower than real time.
    // Follow that clock continuously. Only a seek should restart a pass.
    const delta=now-node.at,advance=p.offset-node.previous
    if(advance>=-.025&&advance<=delta*1.35+.14){
     node.offset+=delta*node.rate
     node.at=now;node.previous=p.offset
     if(delta>.01)node.pace+=.38*(Math.min(1.2,advance/delta)-node.pace)
     node.rate=Math.max(.15,Math.min(1.2,node.pace+(p.offset-node.offset)*3))
     node.src.playbackRate.setTargetAtTime(node.rate,now,.018)
     aim(node,p,.055,false)
     continue
    }
    end(p.id,node)
   }
   const hz=sheet.sampleRate
   const samples=assemble(sheet.getChannelData(0),hz,p.speed,p.seed,p.kind)
   const buffer=ctx.createBuffer(1,samples.length,hz)
   buffer.getChannelData(0).set(samples)
   node=voice({buffer})
   Object.assign(node,{at:now,offset:p.offset,previous:p.offset,pace:1,rate:1,kind:p.kind,number:p.number,speed:p.speed})
   if(node.pan)node.pan.value=p.pan
   node.tone.value=p.cutoff
   approach(node.gain,p.gain,now,.006)
   node.src.start(now,p.offset)
   lanes.set(p.id,node)
  }
 }
 return {update,lanes}
}

// A short original mechanical loop. Two axles strike each rail joint,
// followed by the other bogie. Filtered noise drives the tread rumble.
// Integer cycles and a short overlap keep the motor and rail bed continuous.
export function rackNoise(rate){
 const pcm=new Float32Array(Math.round(rate*6))
 let seed=5701,low=0,rough=0
 const wave=x=>Math.sin(2*Math.PI*x)
 for(let i=0;i<pcm.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  const n=seed/2147483648-1,t=i/rate
  low+=(n-low)*.043
  rough+=(n-rough)*.31
  const motor=61*t+.038*wave(1.5*t)
  const hum=.041*wave(motor)+.027*wave(3*motor)+.012*wave(7*motor)
  const rack=.83+.17*wave(71*t+.12*wave(2*t))
  const u=t%2.5
  const knock=(u%1.25)%.365
  const impact=(u%1.25<.73?1:0)*Math.exp(-knock*37)
  pcm[i]=rack*(hum+.31*low+.039*rough)+impact*(.12*wave(133*knock)+.092*wave(486*knock)+.14*rough)
 }
 return pcm
}

// Crossing a contact, rather than a timer, drives both legs at any
// playback speed. Do not replay missed steps after scrubbing the film.
export function contactSide(previous,current){
 const {kind,phase,elapsed,gain}=current
 if(!kind||!previous||kind!==previous.kind||gain<.015)return 0
 if(kind==='push'){
  const wrapped=previous.phase>phase&&previous.phase>.78
  return (previous.phase<.19||wrapped)&&phase>=.19&&phase<.6?1:0
 }
 const step=Math.floor(phase)
 if(step!==Math.floor(previous.phase)+1||phase-previous.phase>1||
    elapsed<previous.elapsed||elapsed-previous.elapsed>.65)return 0
 // Positive k is the left foot. The opposite arm plants its pole.
 return (step%2?1:-1)*(kind==='boot'?-1:1)
}

// The rack swings forward just before the hips come to rest. Avoid
// firing on direct chapter entry, a backwards seek or a camera cut.
export function gearContact(previous,current){
 return !!previous&&current.gain>.015&&current.member===previous.member&&previous.sit<.88&&current.sit>=.88&&
  current.wait>previous.wait&&current.wait-previous.wait<=.65
}

// Two close-ups on the summit. The decoded recording is shared with the
// skier, but its source and gain belong to this particular performance.
export function summitBreath(ctx,voice,asset){
 let sound,loading,previous,node
 return (time,rate,start)=>{
  const now=ctx.currentTime
  const live=rate===1&&time>=110&&time<128
  const continuous=live&&previous===start&&time>start&&time-start<.25
  previous=live?time:undefined
  if(node&&!continuous){
   approach(node.gain,0,now,.01)
   node.src.stop(now+.06)
   node=null
  }
  if(!live)return
  // Loading never starts a sound. A late decode or seek must not replay
  // a breath after the gesture has passed.
  if(!loading&&time<123.15){
   loading=asset('breath').then(clip=>{sound=clip})
  }
  if(!continuous||!sound)return
  const first=start<117.15&&time>=117.15
  if(!first&&!(start<123.15&&time>=123.15))return
  const pitch=first?.96:.9
  node=voice(sound)
  if(node.pan)node.pan.value=first?-.12:0
  node.tone.value=first?4200:3400
  node.src.playbackRate.value=pitch
  approach(node.gain,first?.24:.16,now,.005)
  node.src.start(now,(time-(first?117.15:123.15))*pitch)
 }
}

function mixer(ctx,warn,diagnostics){
 const bus=ctx.createGain(),buffers=new Map(),layers=new Map(),pending=new Set()
 const chimes=new Map(),playing=new Set(),repeatAfter={}
 const variometer=climbTone(ctx,bus)
 const climbing=iceClimbEffects(ctx,bus)
 const finish=finishApplause(ctx,bus,asset)
 const rescueEffects=avalancheEffects(ctx,bus,asset)
 const wheels=passPlayer(ctx,voice,aim),tows=passPlayer(ctx,voice,aim,buttonSample)
 const traffic=trafficPlayer(ctx,bus,voice,asset,joinLoop)
 let sheet,clips,contacts,timber,lastContact,bootIndex=0,poleIndex=0
 let mix={},on=false,lastTower=null,braking=false,volume=.72,stopTimer
 bus.gain.value=0
 bus.connect(ctx.destination)
 // Only the local ?stats view measures the output of the final gain.
 if(diagnostics){
  const meter=ctx.createAnalyser(),samples=new Float32Array(meter.fftSize)
  bus.connect(meter)
  diagnostics.read=()=>{
   meter.getFloatTimeDomainData(samples)
   let peak=0
   for(const v of samples)peak=Math.max(peak,Math.abs(v))
   const db=peak>1e-5?Math.round(20*Math.log10(peak))+' dBFS':'silent'
   return [ctx.state,db,...layers.keys(),...[...traffic.active.keys()].map(c=>c.k>=7?'truck':'car'),...[...playing].map(s=>s.key),...[...wheels.lanes.keys()].map(()=>'wheels'),...[...tows.lanes.values()].map(n=>n.kind)].join(' · ')
  }
 }
 function asset(name){
  if((name==='rack'||name==='sail'||name==='spindrift')&&!buffers.has(name)){
   const hz=name==='rack'?ctx.sampleRate:24000,samples=name==='rack'?rackNoise(hz):name==='sail'?sailNoise(hz):spindriftNoise(hz)
   const buffer=ctx.createBuffer(1,samples.length,hz)
   buffer.copyToChannel(samples,0)
   buffers.set(name,Promise.resolve({buffer,region:joinLoop(buffer,.85)}))
  }
  if(!buffers.has(name)){
   const result=fetch('sound/'+name+'.mp3').then(r=>{
    if(!r.ok)throw Error('Missing audio')
    return r.arrayBuffer()
   }).then(data=>ctx.decodeAudioData(data)).then(buffer=>{
    const region=loops[name]?joinLoop(buffer,loops[name]):null
    return {buffer,region}
   }).catch(()=>{
    // Leave the other layers running on a transient fetch failure. A
    // short backoff keeps the render loop from spamming a missing file.
    setTimeout(()=>buffers.delete(name),15000)
    warn(name)
    return null
   })
   buffers.set(name,result)
  }
  return buffers.get(name)
 }
 function voice(sound,destination=bus){
  const src=ctx.createBufferSource(),gain=ctx.createGain()
  const tone=ctx.createBiquadFilter(),pan=ctx.createStereoPanner?.()
  src.buffer=sound.buffer
  tone.type='lowpass';tone.Q.value=-3
  gain.gain.value=0
  src.connect(tone)
  const output=pan?tone.connect(pan):tone
  output.connect(gain).connect(destination)
  src.onended=()=>{
   src.disconnect();tone.disconnect();pan?.disconnect();gain.disconnect()
  }
  return {src,gain:gain.gain,pan:pan?.pan,tone:tone.frequency}
 }
 function aim(node,target,seconds=.14,retune=true){
  const now=ctx.currentTime
  approach(node.gain,target.gain,now,seconds)
  approach(node.tone,target.cutoff??15400,now,.14)
  if(node.pan)approach(node.pan,target.pan||0,now,.12)
  if(retune)approach(node.src.playbackRate,target.speed||1,now,.32)
 }
 function loop(name,target){
  const node=layers.get(name)
  if(node){
   if(target.gain>.002){
    clearTimeout(node.retire);node.retire=null
    aim(node,target,name==='snowSlide'?.041:name==='rollers'||name==='edges'||name==='sail'?.085:.19)
   }else if(!node.retire){
    approach(node.gain,0,ctx.currentTime,name==='snowSlide'?.03:.18)
    node.retire=setTimeout(()=>{
     node.src.stop();layers.delete(name)
    },1600)
   }
   return
  }
  if(target.gain<=.002||pending.has(name))return
  // A filtered version of the wheel train supplies the low cable hum.
  const key=name==='snowSlide'?'wind':name==='wire'?'rollers':name==='rotorReturn'?'rotor':name
  pending.add(name)
  asset(key).then(sound=>{
   if(!sound){setTimeout(()=>pending.delete(name),15000);return}
   pending.delete(name)
   const target=mix[name]
   if(!on||!target||target.gain<=.002)return
   const node=voice(sound)
   layers.set(name,node)
   const {src}=node
   Object.assign(src,sound.region)
   src.loop=true
   if(node.pan)node.pan.value=target.pan||0
   node.tone.value=target.cutoff??15400
   src.playbackRate.value=target.speed||1
   // Keep the distant rotor out of phase with the direct blades.
   const phase=name==='rotorReturn'?.68:name==='rotor'?.08:Math.random()
   src.start(0,src.loopStart+phase*(src.loopEnd-src.loopStart))
   aim(node,target,name==='snowSlide'?.05:.26)
  }).catch(()=>warn('context'))
 }
 function shot(key,target,sound,speed,{offset=0,duration,delay=0,adjust}={}){
  const node=voice(sound)
  node.key=key;node.variation=speed;node.adjust=adjust
  if(adjust)target=adjust(target)
  node.gain.value=target.gain
  if(node.pan)node.pan.value=target.pan||0
  node.tone.value=target.cutoff??13000;node.src.playbackRate.value=speed
  playing.add(node)
  node.src.addEventListener('ended',()=>playing.delete(node),{once:true})
  node.src.start(ctx.currentTime+delay,offset,duration)
 }
 function impact(pcm){
  const buffer=ctx.createBuffer(1,pcm.length,24000)
  buffer.copyToChannel(pcm,0)
  return {buffer}
 }
 let hardware,lastGear
 function harness(target){
  if(gearContact(lastGear,target)){
   hardware??=impact(harnessPCM(24000))
   shot('gear',target,hardware,[.93,1.06,1][target.member])
  }
  lastGear=target
 }
 function footwork(target){
  const wood=target.kind==='boot'&&target.wood
  if(wood)timber??=impact(timberPCM(24000))
  if(target.kind&&!contacts&&!pending.has('contacts')){
   pending.add('contacts')
   asset('contacts').then(sound=>{
    pending.delete('contacts')
    contacts=sound
   })
  }
  const side=contactSide(lastContact,target)
  lastContact=target
  const sound=wood?timber:contacts
  if(!side||!sound)return
  const boot=target.kind==='boot',both=target.kind==='push'
  function hit(sign,index,delay){
   const adjust=t=>({gain:t.kind===target.kind?t.gain*(both?.76:wood?.83:1):0,
    pan:Math.max(-1,Math.min(1,(t.pan??0)+sign*target.width)),cutoff:boot?9800:12500})
   shot('contacts',target,sound,.91+Math.random()*.16,{offset:index*.5,duration:.5,delay,adjust})
  }
  hit(side,boot?bootIndex++%5:5+poleIndex++%2,0)
  if(both)hit(-side,5+poleIndex++%2,.024)
 }
 let calls,lastCallTime
 function choughs(target){
  if(target&&!calls)calls=asset('chough')
  const cue=target&&callCrossed(lastCallTime,target.time)
  lastCallTime=target?.time
  if(!cue)return
  const [at,index,take,pitch,level]=cue
  const adjust=current=>{
   if(!current||current.time<at||current.time>at+1.5)return {gain:0}
   const {gain,pan}=current.birds[index]
   return {gain:gain*level,pan,cutoff:11000}
  }
  calls.then(sound=>{
   if(!sound){calls=null;return}
   if(on&&lastCallTime>=at&&lastCallTime-at<.35)
    shot('chough',target,sound,pitch,{offset:take*.6,duration:.6,adjust})
  })
 }
 function birds(target,sound){
  const {perches,locate}=target
  const first=perches[Math.floor(Math.random()*perches.length)]
  const index=Math.floor(Math.random()*4)
  function call(point,offset,delay,level){
   const adjust=t=>{
    const {gain,pan}=t.locate(point)
    return {gain:t.gain*gain*level,pan,cutoff:11200*level}
   }
   shot('finch',target,sound,.91+Math.random()*.17,{offset,duration:1,delay,adjust})
  }
  call(first,index,0,1)
  // Answer from trees on the other side of the listener, when present.
  const pan=locate(first).pan
  const other=perches.find(p=>locate(p).pan*pan<-.14)
  if(other&&Math.random()<.7)call(other,(index+1)%4,1.3+Math.random()*.9,.77)
 }
 function cue(key){
  if(chimes.has(key))return
  // Use audio time for the cooldown so pausing or briefly crossing the
  // edge of a zone cannot stack two bell strikes or two cracks.
  const delay=Math.max(key==='ice'?.8:key==='finch'?2.4:1.7,(repeatAfter[key]||0)-ctx.currentTime)
  const timer=setTimeout(async()=>{
   const sound=await asset(key)
   if(!on||chimes.get(key)!==timer)return
   chimes.delete(key)
   const target=mix[key]
   if(sound&&target.gain>.025){
    if(key==='finch')birds(target,sound)
    else if(key==='ice'){
     const speed=.79+Math.random()*.38,wall=target.reflect()
     shot(key,target,sound,speed)
     if(wall)shot(key,target,sound,speed,{delay:wall.delay,
      adjust:t=>({pan:t.bearingTo(wall),gain:t.gain*wall.gain,cutoff:wall.cutoff})})
    }else shot(key,target,sound,1)
   }
   repeatAfter[key]=ctx.currentTime+(key==='finch'?11+Math.random()*24:key==='ice'?21+Math.random()*24:70+Math.random()*62)
   cue(key)
  },delay*1000)
  chimes.set(key,timer)
 }
 // Seek into the current dial tone or screw turn instead of replaying
 // its attack. Reuse the last buffer across pause and scrub events.
 let foreground,cached
 function closeUp({cue,rate,offset}){
  if(foreground){
   const {node,at}=foreground
   const elapsed=ctx.currentTime-at
   if(cue===foreground.cue&&rate===foreground.rate&&Math.abs(elapsed-offset+foreground.offset)<.12)return
   approach(node.gain,0,ctx.currentTime,.006)
   node.src.stop(ctx.currentTime+.03)
   foreground=null
  }
  if(!cue)return
  if(cached?.cue!==cue||cached.rate!==rate){
   const hz=Math.min(24000,ctx.sampleRate)
   const samples=cue.samples(hz,rate)
   const buffer=ctx.createBuffer(1,samples.length,hz)
   buffer.copyToChannel(samples,0)
   cached={buffer,cue,rate}
  }
  const node=voice(cached)
  node.tone.value=cue.cutoff
  if(node.pan)node.pan.value=cue.pan
  const at=ctx.currentTime
  approach(node.gain,cue.gain,at,.004)
  node.src.start(at,offset)
  foreground={node,at,offset,rate,cue}
 }
 const skis=skiFoley(ctx,voice,asset,joinLoop)
 const breathe=summitBreath(ctx,voice,asset),steps=refugeSteps(ctx,voice)
 const foley=rescueFoley(ctx,voice,asset)
 let door
 let cracking=false
 function render(next,avalancheTime,rate,flock,vario,competition,sceneTime,camera){
  climbing(next.climbTime)
  rescueEffects(avalancheTime,rate)
  mix=next
  if(!on)return
  finish(competition,sceneTime,camera.position,camera.matrixWorld.elements[0],camera.matrixWorld.elements[2],rate)
  variometer(vario)
  choughs(flock)
  for(const key in next){
   const target=next[key]
   if(key==='underfoot'){skis(target.gain?target:undefined);continue}
   if(key==='traffic'){traffic.update(target);continue}
   if(key==='foley'){foley(target.time,target.rate);continue}
   if(key==='closeUp'){closeUp(target);continue}
   if(key==='door'){
    if(target.gain&&!door&&!pending.has(key)){
     pending.add(key)
     asset(key).then(sound=>{door=sound;pending.delete(key)})
     asset('slide')
    }
    if(target.hit&&door)shot(key,target,door,1)
   }else if(key==='contacts')footwork(target)
   else if(key==='gear')harness(target)
   else if(key==='fracture'){
    if(target.gain>.06&&!cracking){
     cracking=true
     asset('ice').then(sound=>{
      if(sound&&on&&cracking)shot(key,mix.fracture,sound,1.1,{duration:4.7})
     })
    }else if(target.gain<.01)cracking=false
   }else if(key==='brake'){
    if(target.gain>.06&&!braking){
     braking=true
     asset('brake').then(sound=>{
      if(sound&&on&&braking)shot(key,mix.brake,sound,mix.brake.speed)
     })
    }else if(target.gain<.01)braking=false
   }else if(key==='ice'||key==='bell'||key==='finch'){
    if(target.gain>.06)cue(key)
    else if(target.gain<.025){clearTimeout(chimes.get(key));chimes.delete(key)}
   }else loop(key,target)
  }
  if(next.haul.moving&&!sheet&&!pending.has('sheaves')){
   pending.add('sheaves')
   asset('sheaves').then(sound=>{
    pending.delete('sheaves')
    sheet=sound?.buffer
   })
  }
  if(next.bullwheel.moving&&!clips&&!pending.has('buttons')){
   pending.add('buttons')
   asset('buttons').then(sound=>{
    pending.delete('buttons')
    clips=sound?.buffer
   })
  }
  wheels.update(next.haul.passes,sheet)
  tows.update(next.bullwheel.passes,clips)
  if(next.edges.gain>.1)asset('brake')
  const tower=next.rollers
  if(tower.gain>.22&&tower.id!==lastTower){
   lastTower=tower.id
   asset('grip').then(sound=>{
    const here=mix.rollers
    if(sound&&on&&here.id===tower.id&&here.gain>.04)shot('rollers',here,sound,here.speed)
   })
  }else if(tower.gain<.04)lastTower=null
  for(const node of playing){
   const target=node.key==='chough'?flock:next[node.key]
   const spatial=node.adjust?node.adjust(target):target
   aim(node,{...spatial,speed:node.variation},.13)
  }
 }
 function level(value){
  volume=value
  approach(bus.gain,on?volume:0,ctx.currentTime,.04)
 }
 function active(run){
  if(run===on)return
  on=run
  clearTimeout(stopTimer)
  level(volume)
  if(run){
   ctx.resume().catch(()=>warn('context'))
  }else{
   variometer();rescueEffects();climbing();finish();wheels.update([]);tows.update([]);traffic.update()
   lastCallTime=undefined
   closeUp({})
   skis();foley();breathe();steps()
   lastContact=null;lastGear=null
   // Do not resume a half-finished footfall or a queued bird reply.
   // Keep the ice and its delayed return on the same suspended clock.
   for(const node of playing)if(node.key==='contacts'||node.key==='gear'||node.key==='finch'||node.key==='chough'||node.key==='door'){
    approach(node.gain,0,ctx.currentTime,.012)
    node.src.stop(ctx.currentTime+.06)
    playing.delete(node)
   }
   for(const timer of chimes.values())clearTimeout(timer)
   chimes.clear()
   stopTimer=setTimeout(()=>{
    if(!on&&ctx.state==='running')ctx.suspend().catch(()=>{})
   },310)
  }
 }
 return {render,active,level,breathe,steps}
}

export function soundControl(draw,environment){
 const id=s=>document.getElementById(s)
 const dock=id('soundDock'),button=id('sound'),sheet=id('soundPanel'),slider=id('volume'),value=id('soundLevel'),caption=id('soundPlace')
 let audio,context,enabled=false,paused=false,failed=false,place='',timer,next=0
 const diagnostics=id('metrics')?{}:null
 if(diagnostics){
  const meter=document.createElement('span')
  meter.style.cssText='position:fixed;left:0;top:106px;z-index:5;background:#10243aaf;font-size:12px;pointer-events:none'
  document.body.append(meter)
  setInterval(()=>{meter.textContent='Audio · '+(diagnostics.read?.()??'off')},300)
 }
 const key='winter-atlas.volume'
 let preferred=+slider.value
 try{
  const v=Number(localStorage.getItem(key))
  if(v>0&&v<=100)preferred=v
 }catch{}
 function show(){
  sheet.hidden=false
  clearTimeout(timer)
  timer=setTimeout(()=>{if(document.activeElement!==slider)sheet.hidden=true},3100)
 }
 function hide(){clearTimeout(timer);sheet.hidden=true}
 function sync(){
  const audible=enabled&&!paused&&!document.hidden
  slider.value=enabled?preferred:0
  audio?.level(preferred/100)
  audio?.active(audible)
  const label=enabled?'Mute sound':'Enable sound'
  put(button,label,'aria-label');put(button,label+' (M)','title')
  button.setAttribute('aria-pressed',String(enabled))
  value.textContent=slider.value+'%'
  slider.style.setProperty('--level',slider.value+'%')
  put(caption,failed?'Sound unavailable':!enabled?'Muted':paused?'Flight paused':place||'Mountain sounds')
 }
 function warn(name){
  if(name==='wind'||name==='context'){
   failed=true;enabled=false;sync();show()
  }
 }
 function toggle(on){
  if(on){
   try{
    if(!audio||failed||context.state==='closed'){
     if(context&&context.state!=='closed')context.close().catch(()=>{})
     const Context=window.AudioContext||window.webkitAudioContext
     context=new Context({latencyHint:'interactive'})
     audio=mixer(context,warn,diagnostics)
     failed=false
    }
    // Unlock from the click itself even on a paused film.
    if(paused)context.resume().then(()=>{if(paused)return context.suspend()}).catch(()=>warn('context'))
   }catch{return warn('context')}
  }
  enabled=on
  next=0;sync();show();draw()
 }
 button.onclick=()=>toggle(!enabled)
 button.onfocus=()=>{if(button.matches(':focus-visible'))show()}
 button.onpointerenter=e=>{if(e.pointerType==='mouse'&&enabled)show()}
 button.onkeydown=e=>{
  if(e.key==='ArrowDown'){e.preventDefault();e.stopPropagation();show();slider.focus()}
 }
 slider.oninput=()=>{
  const level=+slider.value
  if(level>0){
   preferred=level
   try{localStorage.setItem(key,slider.value)}catch{}
  }
  if(enabled!==(level>0))toggle(level>0)
  else sync()
 }
 slider.onfocus=show
 slider.onblur=hide
 dock.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!sheet.hidden){button.focus();hide();e.stopPropagation()}
 })
 document.addEventListener('pointerdown',e=>{if(!dock.contains(e.target))hide()})
 document.addEventListener('keydown',e=>{
  if(e.key.toLowerCase()!=='m'||e.repeat||e.ctrlKey||e.altKey||e.metaKey||id('about').open)return
  if(e.target!==slider&&e.target.closest('input,textarea,select,[contenteditable]'))return
  e.preventDefault();toggle(!enabled)
 })
 document.addEventListener('visibilitychange',()=>{next=0;sync()})
 window.addEventListener('pagehide',()=>audio?.active(false))
 window.addEventListener('pageshow',()=>{next=0;sync()})
 sync()
 let nearby=false,listener,closeSound=false
 const velocity={x:0,y:0,z:0}
 return (now,camera,surfaceY,touring,playing,settled,rate,rescueTime,avalancheTime,glideTime,birds,motion,wing,frameStart,climbTime,sceneTime=now*.001,competition)=>{
  if(paused!==(touring&&!playing)){
   paused=touring&&!playing;next=0;sync()
  }
  if(!enabled||paused||document.hidden)return false
  const slam=doorCloses(frameStart,rescueTime)
  const rescueSound=rescueTime===undefined?undefined:rescueCue(rescueTime)
  const skip=!slam&&!rescueSound&&(nearby||!settled)&&now<next
  if(skip&&!closeSound)return nearby
  const {compact,height,canopy,sectors,people,high,still,rider,rail,night,traffic,enclosure,grooming,pilot,evening}=environment()
  // Check frameStart on each story frame so even a short seek cancels
  // the cue. Leave the landscape mix on its regular, slower cadence.
  const story=touring?rider?.storyTime:undefined
  closeSound=story>=110&&story<128||story>=33.5&&story<52
  audio.breathe(story,rate,frameStart)
  audio.steps(story,rate,frameStart,camera,height)
  if(skip)return nearby
  const basis=camera.matrixWorld.elements
  const mix=landscape({eye:camera.position,rx:basis[0],rz:basis[2],ground:surfaceY,height,canopy,sectors,people,high,flight:touring,still,rider,rate,rail,night,grooming})
  const eye=camera.position,dt=listener?(now-listener.now)/1000:0
  // Ignore cuts and seeks. Measure the actual camera motion, including
  // flight rate changes and slow frames, instead of the scrubber position.
  const continuous=dt>0&&dt<.3&&eye.distanceTo(listener.eye)<dt*155
  for(const k of ['x','y','z'])velocity[k]=continuous?(eye[k]-listener.eye[k])/(dt*rate):0
  listener={now,eye:eye.clone()}
  if(enclosure)for(const layer of Object.values(mix))layer.gain*=1-enclosure
  mix.traffic=trafficMix(traffic,eye,basis[0],basis[2],enclosure,velocity)
  // Make space for the passing tyres without changing the quiet valley.
  const background=1-.39*Math.min(1,mix.traffic.gain*2.7)
  for(const key of ['wind','spruce','valley'])mix[key].gain*=background
  mix.rotor={gain:0};mix.rotorReturn={gain:0};mix.winch={gain:0};mix.slide={gain:0}
  mix.foley={time:rescueTime,rate,gain:rescueTime>=4.37&&rescueTime<7.2?.79:0}
  const cue=rescueTime===undefined?inhaleCue(rider?.scene):rescueSound
  mix.closeUp=cue?{cue,rate,offset:((rescueTime??rider.scene.time)-cue.start)/rate}:{}
  mix.door={hit:slam,gain:rescueTime>=60&&rescueTime<68?.67:0,cutoff:9000,pan:-.12}
  mix.snowSlide={gain:0};mix.fracture={gain:0}
  if(wing?.nordic)wing.mix(mix)
  else if(wing){
   const {speed,bank,air,compression,carve}=wing
   mix.wind={gain:.11+.014*speed+.08*Math.abs(bank),speed:.79+.02*speed,pan:.53*bank,cutoff:6500+260*speed}
   const tap=wing.tap?.age
   const scrape=tap>=-.025&&tap<.24?.74*Math.min(1,(.24-tap)/.20):0
   mix.edges={gain:scrape+(1-air)**5*Math.min(.61,speed*.016+.18*Math.abs(carve)+.22*compression),speed:.8+.023*speed,cutoff:9400}
  }
  if(rescueTime!==undefined)rescueMix(mix,rescueTime)
  if(avalancheTime!==undefined)avalancheMix(mix,avalancheTime)
  if(climbTime!==undefined)iceClimbMix(mix,climbTime)
  if(glideTime!==undefined)flightMix(mix,glideTime,motion)
  mix.spindrift=spindriftMix(mix.wind,climbTime??sceneTime,basis[0],basis[2])
  mix.sail=sailMix(glideTime,motion,pilot,camera,evening)
  nearby=!!(mix.haul.moving||mix.bullwheel.moving||mix.traffic.passes.length)
  next=now+(cue||climbTime!==undefined||avalancheTime!==undefined||glideTime!==undefined||wing?.free?32:rescueTime!==undefined||nearby||mix.contacts.kind||mix.gear.gain||mix.underfoot.gain?(compact?78:50):(compact?138:80))
  try{audio.render(mix,avalancheTime,rate,choughMix(evening?glideTime-41:glideTime,birds,camera),wing?.free&&wing.air>.5?wing.vario:motion?.vario,competition,sceneTime,camera)}catch{return warn('context')}
  let strongest='wind',score=.18
  for(const k in names){
   if(k==='contacts'&&mix[k].kind==='push')continue
   if(mix[k].gain>score){strongest=k;score=mix[k].gain}
  }
  const label=strongest==='contacts'&&mix.contacts.kind==='boot'?'Bootpacking':names[strongest]
  if(label!==place){
   place=label;put(caption,place)
  }
  return nearby
 }
}
