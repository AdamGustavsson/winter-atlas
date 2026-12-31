import assert from 'node:assert/strict'
import {readFileSync,statSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {trafficMix,treadNoise} from '../trafficAudio.js'
import {landscape,midiLines,iceReturn} from '../acoustics.js'
import {joinLoop,loops,passPlayer,contactSide} from '../soundscape.js'
import {passage,leadTime,wheelTrain,wheelOffset,wheelCount} from '../sheaves.js'
import {liftPath} from '../lifts.js'
import {regions} from '../valley.js'
import {closeViews} from '../close.js'

const asset=f=>fileURLToPath(new URL('../dist/'+f,import.meta.url))
const read=f=>JSON.parse(readFileSync(asset(f+'.json')))
const listen=([x,y,z],opts={})=>landscape({eye:{x,y,z},rx:1,rz:0,ground:y-5,height:()=>y-5,...opts})
function validate(mix){
 for(const [name,v] of Object.entries(mix)){
  assert.ok(v.gain>=0&&v.gain<=1,name+' gain')
  assert.ok(Math.abs(v.pan??0)<=1,name+' pan')
  assert.ok((v.speed??1)>0&&(v.speed??1)<2,name+' pitch')
  assert.ok((v.cutoff??1)>0,name+' filter')
 }
}
// Pass by the listener in both directions. Engine pitch and tyre noise
// follow different curves and the listener can be moving too.
const source=(x,k=0,speed=23,a=0,depth=0)=>({k,pose:{x,y:1000,z:2,a,slope:0,speed,depth}})
const traffic=(cars,enclosure=0,vx=0,rx=1)=>trafficMix(cars,{x:0,y:1002,z:0},rx,0,enclosure,{x:vx,y:0,z:0})
const [arrive,leave]=[-18,18].map(x=>traffic([source(x)]).passes[0])
assert.ok(arrive.pan<0&&leave.pan>0&&arrive.speed>leave.speed&&arrive.roll>leave.roll)
assert.equal(traffic([source(-18)],0,0,-1).passes[0].pan,-arrive.pan)
assert.ok(traffic([source(-18,0,23,Math.PI)]).passes[0].speed<arrive.speed)
assert.equal(traffic([source(-18)],0,23).passes[0].speed,traffic([source(18)],0,23).passes[0].speed)
const toll=traffic([source(-18,0,5)]).passes[0]
assert.ok(toll.tread<arrive.tread*.2&&toll.speed<arrive.speed)
const lorry=traffic([source(-18,8)]).passes[0]
assert.ok(lorry.engine==='truck'&&arrive.engine==='car'&&lorry.gain>arrive.gain)
assert.ok(traffic([source(-150)]).gain<arrive.gain*.25)
assert.equal(traffic([source(400)]).gain,0)
const bore=source(-18,7,18,0,420)
assert.equal(traffic([bore]).gain,0)
assert.ok(traffic([bore],1).gain>.5)
assert.equal(traffic([]).passes.length,0)
const crowd=Array.from({length:18},(_,k)=>source(90-5*k,k%10))
const busy=traffic(crowd)
assert.equal(busy.passes.length,6)
assert.equal(busy.passes[0].id,crowd.at(-1))
assert.ok(busy.passes.reduce((s,p)=>s+p.gain**2+.46*p.tread**2,0)<1.07)
for(const hz of [44100,48000]){
 const tread=treadNoise(hz)
 assert.ok(tread.every(x=>Number.isFinite(x)&&Math.abs(x)<.75))
 assert.ok(Math.sqrt(tread.reduce((s,x)=>s+x*x,0)/tread.length)>.03)
}
const ridge=[0,3700,0],low=[0,1400,0]
const open=listen(ridge),lee=listen(ridge,{height:()=>4050})
const trees=listen(low,{canopy:{width:1,height:1,data:[200,0,0,0]}})
assert.ok(lee.wind.gain<open.wind.gain*.5&&lee.wind.cutoff<open.wind.cutoff)
assert.ok(trees.spruce.gain>.35&&trees.wind.gain<listen(low).wind.gain*.5)
assert.equal(listen(ridge,{canopy:{width:1,height:1,data:[230,0,0,0]}}).spruce.gain,0)
const close=name=>closeViews.find(r=>r[0]===name).slice(1,4)
const ice=listen(close('Beside the séracs')),town=listen(close('Chamonix rooftops'))
assert.ok(ice.ice.gain>.5&&ice.bell.gain===0)
assert.ok(town.valley.gain>.3&&town.bell.gain>.25&&town.ice.gain===0)
assert.equal(listen([4982,3900,946],{ground:2335}).ice.gain,0)
const person={visible:true,count:1,instanceMatrix:{array:[1,0,0,0,0,1,0,0,0,0,1,0,9,1400,0,1]}}
const skiing=()=>listen(low,{people:{ski:person}}).edges
const straight=skiing()
assert.ok(straight.gain>.4&&straight.pan>.5)
assert.equal(listen(low,{people:{ski:person},still:true}).edges.gain,0)
assert.ok(listen(low,{people:{skin:person}}).steps.gain>.3)
person.instanceMatrix.array[1]=.5
assert.ok(skiing().gain>straight.gain)
person.instanceColor={array:[0,0,1]}
assert.equal(skiing().gain,0)
person.instanceColor.array[0]=1
assert.ok(skiing().gain>straight.gain)
person.visible=false
assert.equal(skiing().gain,0)

const ride=(speed,lean=0,skid=0,own=true)=>listen(low,{rider:{speed,lean,skid,own,x:-5,z:0},flight:true})
assert.equal(ride(0).edges.gain,0)
for(const own of [false,true]){
 const wind=speed=>ride(speed,0,0,own).wind
 assert.deepEqual(wind(0),listen(low,{flight:true}).wind)
 for(const key of ['gain','speed','cutoff']){
  for(const speed of [7,14,21,28])assert.ok(wind(speed)[key]>wind(speed-7)[key])
 }
 assert.ok(wind(21).gain-wind(7).gain>.25)
 validate(listen(ridge,{flight:true,rider:{own,speed:28,lean:0,skid:0,x:0,z:0}}))
}
assert.ok(ride(21).wind.gain>ride(21,0,0,false).wind.gain)
assert.ok(ride(20,.6).edges.gain>ride(20).edges.gain)
assert.equal(ride(20,.6).edges.pan,0)
assert.ok(ride(20,.6,0,false).edges.pan<0)
assert.equal(ride(20).brake.gain,0)
assert.ok(ride(7,.6,.8).brake.gain>.7)
validate(ride(28,.7))
for(const own of [false,true]){
 const walking=listen(low,{rider:{speed:1.5,lean:0,skid:0,own,x:-5,z:0,tour:{kind:'skin',go:1,phase:0}}})
 assert.ok(walking.steps.gain>.45&&(own?walking.steps.pan===0:walking.steps.pan<0))
 assert.equal(walking.edges.gain,0)
 validate(walking)
}
// Across the surveyed bridge just upstream of the Arve preset.
const river=x=>listen([x,1041,-3811],{height:()=>1036}).arve
assert.ok(river(-73).gain>.7&&river(-118).pan>.4&&river(-31).pan<-.4)
assert.ok(river(-118).cutoff<river(-73).cutoff)
assert.equal(listen([-73,1255,-3811],{height:()=>1036}).arve.gain,0)
assert.equal(listen(ridge).arve.gain,0)
const canopy={width:1,height:1,data:[200,0,0,0]}
assert.ok(trees.finch.gain>.2)
const perch=trees.finch.perches[0]
assert.ok(trees.finch.locate(perch).pan<0)
assert.ok(listen(low,{canopy,rx:-1}).finch.locate(perch).pan>0)
assert.equal(listen(low,{canopy,night:1}).finch.gain,0)
assert.equal(listen(low,{canopy,ground:1290}).finch.gain,0)
assert.equal(open.finch.gain,0)
const eye={x:0,y:3700,z:0}
assert.equal(iceReturn(eye,()=>3620),undefined)
const wall=iceReturn(eye,x=>x>=110?3850:3650)
assert.ok(wall.x>0&&wall.delay===230/338&&wall.gain>0&&wall.gain<.4)
const stride=(phase,kind='boot',elapsed=phase/2,still=false)=>listen(low,{still,rider:{
 own:true,speed:1,skid:0,lean:0,x:0,z:0,tour:{phase:phase*Math.PI,kind,elapsed,go:1}}})
assert.equal(stride(.5).steps.gain,0)
assert.equal(stride(.5,'boot',.25,true).contacts.gain,0)
assert.equal(stride(.5,'stand').contacts.gain,0)
for(const kind of ['boot','skin'])for(const rate of [1,1.5,2]){
 let prev,events=[]
 for(let i=0;i<120;i++){
  const t=i*.05*rate
  const next=stride(t,kind,t).contacts
  const side=contactSide(prev,next)
  if(side)events.push(side)
  prev=next
 }
 assert.equal(events.length,6*rate)
 assert.ok(events.every((v,i)=>v===(i%2?1:-1)*(kind==='boot'?1:-1)))
}
const last=stride(.4).contacts
assert.equal(contactSide(last,stride(.65,'boot',8).contacts),0)
assert.equal(contactSide(last,stride(.65,'boot',.1).contacts),0)
assert.equal(contactSide(last,stride(.65,'skin').contacts),0)
const push=phase=>({kind:'push',phase,gain:.45})
assert.deepEqual([1,.07,.2,.29,.8,1,.22].map((p,i,a)=>contactSide(i&&push(a[i-1]),push(p))),[0,0,1,0,0,0,1])
console.log('Arve, daylight perches, ice reflections, boot and pole contacts passed')
let lifts=0,chairs=0,towers=0
function checkWheels(l,x,z,w){
 const sector={x,z,w,amount:1,scene:{paths:[l]}}
 const hear=(p,gripTime,rate=1)=>listen([p.x,p.y,p.z],{sectors:[{...sector,gripTime}],rate})
 assert.equal(l.towers.length,l.pts.length-2)
 for(const [i,tower] of l.towers.entries()){
  towers++
  for(const lane of tower.lanes){
   const {point:p,distance,side,id}=lane
   const [X,Y,Z]=l.pts[i+1]
   assert.ok(Math.abs(Math.hypot(X-p.x,Z-p.z)-l.gauge)<1e-5&&Math.abs(Y-p.y)<1e-6)
   // Independent forward animation of a particular grip at each contact,
   // across a complete loop, including the slow turnaround at the station.
   const lap=l.route/l.speed,chair=Math.floor(l.count*.37)
   const hit=lap*(2+distance/l.route-l.id%963/963-chair/l.count)
   for(let j=0;j<wheelCount;j++){
    const t=hit+wheelOffset(j)/l.speed
    const f=(chair+(t/lap+l.id%963/963)*l.count)%l.count/l.count
    const m=l.travel(l.route*f,side).metres
    assert.ok(Math.abs(m-tower.metres-side*wheelOffset(j))<1e-6,l.name)
    assert.ok(Math.abs(passage(l,lane,t).age*l.speed-wheelOffset(j))<1e-6)
   }
   for(const rate of [1,1.5,2]){
    const mix=hear(p,hit,rate)
    assert.equal(mix.rollers.gain,0,'No generic camera-triggered impact')
    const event=mix.haul.passes.find(e=>e.id===id)
    assert.ok(event&&event.gain>.95&&event.speed===l.speed*rate,l.name)
    // The correction is a display delay in real seconds. It must not
    // stretch in slow motion or shift from one wheel to the next.
    const arrival=leadTime(event.speed)
    assert.ok(Math.abs(event.offset+.110-arrival)<1e-6)
    const listener={...p,y:p.y+12}
    const atEar=hear(listener,hit+rate*(.110+12/338),rate).haul.passes.find(e=>e.id===id)
    assert.ok(Math.abs(atEar.offset-arrival)<1e-6)
   }
   const gap=lap/l.count
   assert.equal(passage(l,lane,hit+gap).number,passage(l,lane,hit).number+1)
   assert.ok(!hear(p,hit+gap/2).haul.passes.some(e=>e.id===id))
   assert.equal(hear(p,null).haul.passes.length,0)
   assert.equal(hear({...p,y:p.y+110},hit).haul.passes.length,0)
  }
 }
}
for(const [key,x,z,w] of regions){
 const paths=read('ski/'+key).lifts.map(liftPath)
 const sectors=[{x,z,w,amount:1,scene:{paths}}]
 for(const l of paths){
  if(l.seat){chairs++;checkWheels(l,x,z,w)}
  for(const p of [l.pts[0],l.pts.at(-1)]){
   const m=listen(p,{sectors})
   validate(m)
   const key=l.button?p===l.pts[0]?'bullwheel':'haul':'drive'
   assert.ok(m[key].gain>.25,l.name+' machinery')
   assert.equal(listen(p,{sectors:[{...sectors[0],amount:0}]})[key].gain,0)
  }
  lifts++
 }
}
assert.equal(lifts,70) // Includes the Montenvers gondola.
assert.equal(chairs,22)
console.log(chairs+' chairlifts, '+towers+' pylons, '+towers*2*wheelCount+' wheel centres in both directions passed')
const high=midiLines(read('station').cables)
assert.deepEqual(high.map(p=>p.pts.length),[5,2])
const [x,y,z]=high[0].pts[1]
const right=listen([x-15,y,z],{high}),left=listen([x-15,y,z],{high,rx:-1})
assert.ok(right.rollers.gain>.4&&right.rollers.pan>.6&&left.rollers.pan<-.6)
assert.equal(right.rollers.gain,left.rollers.gain)
assert.ok(right.wire.speed<.5)
const flight=read('tram').map(p=>listen(p,{high,flight:true}))
flight.forEach(validate)
for(const key of ['drive','rollers','wire'])assert.ok(flight.some(m=>m[key].gain>.16),key)

// Check the shipped files after MP3 decoding and resampling. At the wrap
// the very first loop sample should follow the last sample, per channel.
const tracks=[...Object.keys(loops),'kit','collapse','door','grip','ice','bell','brake','sheaves','buttons','finch','chough','contacts','shovel','breath','rescue','fence']
assert.deepEqual(readdirSync(asset('sound')).filter(s=>!s.startsWith('.')).sort(),tracks.map(s=>s+'.mp3').sort())
let bytes=0
for(const name of tracks){
 const file=asset('sound/'+name+'.mp3')
 bytes+=statSync(file).size
 const hz=44100
 const decoded=execFileSync('ffmpeg',['-v','error','-i',file,'-ac','2','-ar',String(hz),'-f','f32le','-'],{maxBuffer:24*1024*1024})
 const pcm=new Float32Array(decoded.buffer,decoded.byteOffset,decoded.length/4)
 let sum=0,peak=0
 for(const x of pcm){sum+=x*x;peak=Math.max(peak,Math.abs(x))}
 assert.ok(peak<1&&Math.sqrt(sum/pcm.length)>.023,name+' levels')
 if(name==='door'){
  const peakAt=pcm.findIndex(x=>Math.abs(x)>.42)/(2*hz)
  assert.ok(peakAt>0&&peakAt<.07,'Door impact on closing frame')
  assert.ok(pcm.subarray(-128).every(x=>Math.abs(x)<.005))
 }
 if(name==='rescue')assert.equal(pcm.length,67*hz*2)
 if(name==='fence'){
  assert.equal(pcm.length,16.5*hz*2)
  for(const [a,b] of [[0,6],[6,12],[12,16.5]]){
   const mono=pcm.subarray(a*hz*2,b*hz*2)
   assert(mono.some(x=>Math.abs(x)>.18))
   assert(mono.subarray(0,96).every(x=>Math.abs(x)<.005))
   assert(mono.subarray(-96).every(x=>Math.abs(x)<.005))
  }
 }
 if(name==='chough'||name==='contacts'||name==='finch'||name==='shovel'){
  const n=name==='chough'?1.2*hz:name==='contacts'?hz:name==='shovel'?1.2*hz:2*hz
  assert.equal(pcm.length,n*(name==='chough'?2:name==='contacts'?7:name==='shovel'?6:4))
  for(let i=0;i<pcm.length;i+=n){
   const clip=pcm.subarray(i,i+n)
   assert.ok(clip.some(x=>Math.abs(x)>.1))
   assert.ok(clip.subarray(0,32).every(x=>Math.abs(x)<.005))
   assert.ok(clip.subarray(-32).every(x=>Math.abs(x)<.005))
  }
 }
 if(name==='sheaves')checkSheet(Float32Array.from({length:pcm.length/2},(_,i)=>pcm[2*i]),hz)
 if(!loops[name])continue
 const channels=[0,1].map(j=>Float32Array.from({length:pcm.length/2},(_,i)=>pcm[i*2+j]))
 const {loopStart,loopEnd}=joinLoop({sampleRate:hz,numberOfChannels:2,length:pcm.length/2,getChannelData:j=>channels[j]},loops[name])
 const a=Math.round(loopStart*hz),b=Math.round(loopEnd*hz)
 for(const [j,c] of channels.entries()){
  assert.equal(c[a],pcm[b*2+j],name+' loop join')
  assert.equal(c[b-1],pcm[(b-1)*2+j],name+' unaltered tail')
 }
}
function checkSheet(samples,hz){
 const sheet={sampleRate:hz,getChannelData:()=>samples}
 const peak=pcm=>pcm.reduce((a,x)=>Math.max(a,Math.abs(x)),0)
 for(const speed of [2.35,4.3])for(const rate of [1,1.5,2])for(let seed=0;seed<12;seed++){
  const v=speed*rate,lead=leadTime(v),pcm=wheelTrain(samples,hz,v,seed)
  assert.ok(peak(pcm)<.98,'headroom')
  assert.ok(peak(pcm.subarray(0,20))<.002&&peak(pcm.subarray(-20))<.002,'no edge clicks')
  for(let i=0;i<wheelCount;i++)for(const jaw of [-.111,.111]){
   const at=Math.round((lead+(wheelOffset(i)+jaw)/v)*hz)
   assert.ok(peak(pcm.subarray(at-360,at+580))>.04,'missing grip impact')
  }
 }
 const starts=[],stops=[],gain={setTargetAtTime(){}}
 const ctx={currentTime:0,createBuffer:(_,n)=>({getChannelData:()=>new Float32Array(n)})}
 const fake=()=>({gain,tone:{},src:{playbackRate:gain,start:(t,offset)=>starts.push(offset),stop:t=>stops.push(t)}})
 const player=passPlayer(ctx,fake,()=>{})
 const play=(offset,id='up')=>({offset,id,speed:4.3,seed:1,number:4})
 for(const step of [.03,.11,.08,.063,.021,.127]){
  ctx.currentTime+=step
  player.update([play(.19+ctx.currentTime)],sheet)
 }
 assert.deepEqual(starts,[.22])
 player.update([play(1.7),play(.41,'down')],sheet)
 assert.equal(player.lanes.size,2)
 assert.equal(stops.length,1)
 player.update([])
 assert.equal(stops.length,3)
 assert.equal(player.lanes.size,0)
 player.update([play(.39)],sheet)
 assert.equal(starts.at(-1),.39)
 for(let tick=1;tick<=40;tick++){
  // The lift film caps a step at 50 ms even at 8 fps. Duplicating
  // a contact when the camera drops frames is especially audible.
  ctx.currentTime+=.125
  const offset=.39+tick*.05
  player.update([play(offset)],sheet)
  assert.equal(starts.length,4)
  if(tick>14)assert.ok(Math.abs(player.lanes.get('up').offset-offset)<.015)
 }
}
const towBytes=['bullwheel','buttons'].reduce((s,k)=>s+statSync(asset('sound/'+k+'.mp3')).size,0)
const roadBytes=['car','truck'].reduce((s,k)=>s+statSync(asset('sound/'+k+'.mp3')).size,0)
const mountainBytes=['arve','finch','contacts'].reduce((s,k)=>s+statSync(asset('sound/'+k+'.mp3')).size,0)
const breathBytes=statSync(asset('sound/breath.mp3')).size
assert.ok(breathBytes<50000)
const shovelBytes=statSync(asset('sound/shovel.mp3')).size
assert.ok(shovelBytes<50000)
const rescueBytes=statSync(asset('sound/rescue.mp3')).size
assert.ok(rescueBytes<625000)
const glacierBytes=['rotor','slide','door'].reduce((s,k)=>s+statSync(asset('sound/'+k+'.mp3')).size,0)
const foleyBytes=['collapse','kit','winch'].reduce((s,k)=>s+statSync(asset('sound/'+k+'.mp3')).size,0)
assert.ok(glacierBytes<280000&&foleyBytes<180000)
const fenceBytes=statSync(asset('sound/fence.mp3')).size
assert.ok(fenceBytes<170000)
assert.ok(bytes-fenceBytes-rescueBytes-shovelBytes-breathBytes-towBytes-roadBytes-mountainBytes-glacierBytes-foleyBytes<1300000&&towBytes<170000&&roadBytes<160000&&mountainBytes<145000)
console.log(lifts*2+' lift stations, three Midi towers, '+flight.length+' flight frames, wind shelter, canopy, ice, villages and ski turns passed')
console.log(tracks.length+' decoded tracks, '+Object.keys(loops).length+' continuous loop joins, '+bytes+' bytes')
