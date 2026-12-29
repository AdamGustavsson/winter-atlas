import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {pilot as buildPilot} from '../flightPilot.js'
import {Group,Box3,Matrix4,PerspectiveCamera,Vector3} from 'three'
import {decode} from '../dist/ski/decode.js'
import {localHeight} from '../valley.js'
import {mountainAir} from '../soaring.js'
import {ropePhase} from '../sheaves.js'
import {liftPath} from '../lifts.js'
import {flightFilm,route,steps,foot,launch,field,arrival,departure,landingSteps,turnBack} from '../flightPath.js'
import {paraglideScene,valleyTime} from '../paraglide.js'
import {flightMix,choughCalls,choughMix,callCrossed} from '../flightAudio.js'

const asset=name=>read(new URL('../dist/ski/brevent.'+name,import.meta.url))
const data=decode(gunzipSync(asset('dat')).buffer),sector={...data,data}
const h=(x,z)=>localHeight(sector,x,z)
const lift=liftPath(JSON.parse(asset('json')).lifts.find(([id])=>id===4821092))
assert.deepEqual(flightFilm.stages.map(([t])=>t),[0,6,12,20,64,106,142,166,174])
assert.equal(flightFilm.duration,180)
for(const [t,[x,z]] of [[departure,launch],[arrival,field]]){
 const p=route(t,h).at
 assert.ok(p.distanceTo(new Vector3(x,h(x,z),z))<.001)
}
for(const [t,s] of steps){
 const r=route(t,h)
 const p=foot(t,s,r,h).base.applyAxisAngle(new Vector3(0,1,0),r.yaw).add(r.at)
 assert.ok(Math.abs(p.y-h(p.x,p.z))<.005,'sole contact at '+t)
}
// Through mid-stance the sole stays put even as the pilot accelerates.
for(const [t,s] of steps.filter(([t])=>t<departure)){
 const stance=at=>{
  const r=route(at,h)
  return foot(at,s,r,h).base.add(r.at)
 }
 assert.ok(stance(t).distanceTo(stance(t+.15))<.001,'boot slide at '+t)
}
const missed=route(15.625,h)
const toeOverAir=foot(15.625,-1,missed,h).base.add(missed.at)
assert.ok(toeOverAir.y>h(toeOverAir.x,toeOverAir.z)+.1,'the fourth step misses the snow')
// Inspect the actual animated cloth against the cushion and side pads in
// seat coordinates. The bounding boxes also cover the rounded edges.
const body=new Group(),flyer=buildPilot(body),seat=flyer.seat
const pads=seat.children.map(part=>{
 part.updateMatrix()
 return new Box3().setFromBufferAttribute(part.geometry.attributes.position).applyMatrix4(part.matrix)
})
const legs=['rightTrouser','leftTrouser'].map(name=>body.getObjectByName(name).geometry.attributes.position)
const inverse=new Matrix4(),sample=new Vector3()
function checkSeat(t,r){
 flyer.pose(t,r,h)
 seat.updateMatrix()
 inverse.copy(seat.matrix).invert()
 for(const leg of legs)for(let k=0;k<leg.count;k++){
  sample.fromBufferAttribute(leg,k).applyMatrix4(inverse)
  for(const pad of pads)if(pad.containsPoint(sample))assert.fail('leg intersects harness at '+t)
 }
}
// The knee should pass smoothly through the swing without snapping at full extension.
const previousKnees=[null,null]
function checkRun(t){
 for(const [i,leg] of legs.entries()){
  const knee=new Vector3().fromBufferAttribute(leg,40*33).lerp(new Vector3().fromBufferAttribute(leg,40*33+16),.5)
  if(previousKnees[i])assert.ok(knee.distanceTo(previousKnees[i])<.17,'knee jump at '+t)
  previousKnees[i]=knee
 }
}
let jumps=0
for(let i=1;i<=180*24;i++){
 const t=i/24,r=route(t,h),p=r.at
 if(t>=5)checkSeat(t,r)
 if(t>=11&&t<=17.4)checkRun(t)
 if(valleyTime(t)-valleyTime(t-1/24)>1)jumps++
 else assert.ok(p.distanceTo(route(t-1/24,h).at)<.85,'position jump at '+t)
 if(t>18&&t<165)assert.ok(p.y-h(p.x,p.z)>1,'terrain at '+t)
 const mix={ice:{},bell:{},valley:{gain:1},spruce:{gain:1}}
 flightMix(mix,t)
 if(t>=15.625&&t<168)assert.equal(mix.contacts?.phase??10,10)
 assert.ok(mix.wind.gain>=0&&mix.wind.gain<1)
}
assert.equal(jumps,3)
// Compare the film with the same moving air as a Freeride takeover.
// Differentiate only within shots so cuts never count as acceleration.
const weather=mountainAir(h)
function airSample(t){
 const {at,yaw,bank}=route(t,h),wind=weather(at,t,yaw)
 const v=route(t+1/24,h).at.sub(at).multiplyScalar(24)
 v.x-=wind.x;v.z-=wind.z
 return {v,bank,speed:Math.hypot(v.x,v.z),sink:wind.vertical-v.y}
}
assert.ok(route(36,h).at.y-route(32,h).at.y>5,'Climb in the Planpraz thermal')
for(let i=30*24;i<38*24;i++){
 const {speed,bank,sink}=airSample(i/24),c=Math.cos(bank)
 const trim=(.99+.038*(speed*Math.sqrt(c)-8.45)**2)/c**1.5
 assert.ok(Math.abs(trim-sink)<.25,'Thermal sink at '+i/24)
}
for(let i=81*24;i<90*24;i++){
 const {v,bank,speed}=airSample(i/24),next=airSample((i+1)/24).v
 const lateral=24*(v.x*next.z-v.z*next.x)/speed
 assert.ok(Math.abs(.86*bank-Math.atan(lateral/9.81))<.004,'Canopy bank at '+i/24)
}
for(const aspect of [16/9,753/684,412/804]){
 const film=paraglideScene(h,lift,h,aspect<1)
 const camera=new PerspectiveCamera(45,aspect,.6,90000)
 let scene
 const renderer={autoClear:true,shadowMap:{enabled:false},render:s=>{scene=s}}
 function frame(t){
  const shot=film.frameRescue(t,camera)
  film.render(renderer)
  assert.ok(renderer.autoClear&&!renderer.shadowMap.enabled)
  scene.updateMatrixWorld()
  assert.ok(shot.every(Number.isFinite)&&camera.fov>0&&camera.fov<=102)
  for(const name of ['canopy','suspension']){
   const p=scene.getObjectByName(name).geometry.attributes.position
   assert.ok(p.array.every(Number.isFinite),name+' at '+t)
  }
  if(t>=64&&t<106){
   const pilot=route(t,h).at
   const summitView=t>83.5&&t<105
   assert.ok(camera.position.distanceTo(pilot)<26&&camera.fov>=(summitView?43.99:60),'bank tracking view at '+t)
   const horizon=new Vector3()
   camera.getWorldDirection(horizon)
   horizon.y=0
   horizon.multiplyScalar(5000).add(camera.position).project(camera)
   assert.ok(horizon.y<.82,'skyline above the valley at '+t)
  }
  if(t>=25.5&&t<=49||t>=64&&t<106){
   const cloth=scene.getObjectByName('canopy')
   const vertices=cloth.geometry.attributes.position
   const pt=new Vector3()
   for(let i=0;i<vertices.count;i+=25){
    pt.fromBufferAttribute(vertices,i).applyMatrix4(cloth.matrixWorld).project(camera)
    assert.ok(Math.abs(pt.x)<.94&&Math.abs(pt.y)<.94&&pt.z<1,'wing in frame at '+t)
   }
  }
  return shot
 }
 for(let i=0;i<=180;i++)frame(i)
 // The lens starts downhill, then tracks directly behind the same
 // descending cabin before it peels away to reveal the launch.
 function carAt(t){
  const phase=ropePhase(lift,film.epoch+valleyTime(t))
  const p=lift.travel(lift.route*(.5-.4994*Math.cos(phase*Math.PI)),1)
  return new Vector3(p.x,p.y-4.41,p.z)
 }
 const downhill=carAt(4).sub(carAt(0))
 assert.ok(downhill.y<0)
 downhill.setY(0).normalize()
 let heading=-Infinity
 for(let i=0;i<144;i++){
  const t=i/24
  frame(t)
  const forward=camera.getWorldDirection(new Vector3())
  const angle=Math.atan2(forward.x,-forward.z)
  assert.ok(angle>=heading,"camera reversed at "+t)
  heading=angle
  if(t>4)continue
  const car=carAt(t),offset=camera.position.clone().sub(car).setY(0)
  const alignment=offset.clone().normalize().dot(downhill)
  assert.ok(offset.length()>14&&Math.abs(car.project(camera).x)<.25,'track cabin at '+t)
  if(i===0)assert.ok(alignment>0,'start downhill')
  if(t>=3.875)assert.ok(alignment<-.98,'behind cabin at '+t)
 }
 // Track the actual fabric and pilot through the change of chapter.
 function launchFrame(t){
  frame(t)
  const cloth=scene.getObjectByName('canopy'),points=cloth.geometry.attributes.position
  for(let node=cloth;node;node=node.parent)assert.ok(node.visible,'hidden wing at '+t)
  const box=new Box3(),point=new Vector3()
  for(let i=0;i<points.count;i++)
   box.expandByPoint(point.fromBufferAttribute(points,i).applyMatrix4(cloth.matrixWorld).project(camera))
  const pilot=route(t,h).at.add(new Vector3(0,1.4,0)).project(camera)
  assert.ok(box.min.x>-.8&&box.min.y>-.7&&box.max.y<.7&&box.max.z<1,'wing in view at '+t)
  assert.ok(box.max.x<pilot.x&&pilot.x<.75&&Math.abs(pilot.y)<.2,'pilot right of wing at '+t)
  assert.ok(Math.abs((box.min.x+pilot.x)/2)<.08,'launch centred at '+t)
  return pilot.x-box.min.x
 }
 const cue=film.stages[1][0]
 let span=launchFrame(cue-.75)
 for(let i=-17;i<=24;i++){
  const t=cue+i/24, next=launchFrame(t)
  assert.ok(next>span&&next/span<1.09,'continuous zoom at '+t)
  if(i===0)assert.ok(next>.09&&next<.21,'retain the plateau around the wing')
  span=next
 }
 assert.equal(launchFrame(cue+1),span)
 // Carry the pullback into the valley swing. Check screen motion
 // independently of the pilot's travel, including the return to the birds.
 let lastBearing,lastEye
 for(let i=25*8;i<=49*8;i++){
  const t=i/8
  frame(t)
  const dir=camera.getWorldDirection(new Vector3())
  const bearing=Math.atan2(dir.x,dir.z)
  const eye=camera.position.clone().sub(route(t,h).at)
  if(lastEye){
   const rate=(bearing-lastBearing)*8
   assert.ok(Math.abs(rate)<.15&&eye.distanceTo(lastEye)<.55,'smooth valley camera at '+t)
   if(t>=26&&t<=32)assert.ok(rate>.055,'keep swinging across the peaks at '+t)
  }
  lastBearing=bearing
  lastEye=eye
 }
 // The orbit keeps turning past the wingtip. At the low point,
 // leave clear sky between the summit terminal and the wing.
 const terminal=lift.travel(lift.route,1)
 const station=new Vector3(terminal.x,terminal.y,terminal.z)
 let previousDirection
 for(let i=78*8;i<106*8;i++){
  const t=i/8
  frame(t)
  const dir=camera.getWorldDirection(new Vector3()).setY(0).normalize()
  if(previousDirection){
   const turn=previousDirection.cross(dir).y
   assert.ok(turn>=0&&turn<.04,'smooth orbit at '+t)
  }
  previousDirection=dir
  if(t<90||t>94.5)continue
  const peak=station.clone().project(camera)
  assert.ok(peak.x>-.8&&peak.x<0&&peak.y>0&&peak.y<.8&&peak.z<1,'Brévent in sight at '+t)
  const cloth=scene.getObjectByName('canopy'),points=cloth.geometry.attributes.position
  const pt=new Vector3()
  for(let j=0;j<points.count;j+=12){
   pt.fromBufferAttribute(points,j).applyMatrix4(cloth.matrixWorld).project(camera)
   assert.ok(pt.x>peak.x+.085,'wing covers Brévent at '+t)
  }
 }
 // Sample the same world positions used by the stereo mixer. Keep the
 // flock clear of the whole sail and ensure callers follow screen direction.
 const pans=[]
 for(let i=44*12;i<64*12;i++){
  const t=i/12
  frame(t)
  const mix=choughMix(t,film.birds,camera)
  const pilot=route(t,h).at
  film.birds.forEach((point,j)=>{
   const bird=scene.getObjectByName('chough'+j)
   assert.ok(bird.parent.visible&&bird.position.equals(point))
   assert.ok(Math.hypot(point.x-pilot.x,point.z-pilot.z)>8,'wing clearance at '+t)
   assert.ok(point.distanceTo(film.birds[(j+1)%3])>1,'flock separation at '+t)
   const p=point.clone().project(camera),{pan,gain}=mix.birds[j]
   assert.ok(Math.abs(pan)<=1&&gain>0&&gain<=1)
   if(t===54)assert.ok(Math.abs(p.x)<1&&p.y>.2&&p.y<1,'choughs above canopy')
   if(p.z<1)assert.ok(pan*p.x>=0)
  })
 }
 for(const cue of choughCalls){
  const [t,index]=cue
  frame(t)
  pans.push(choughMix(t,film.birds,camera).birds[index].pan)
  assert.equal(callCrossed(t-.02,t),cue)
  assert.equal(callCrossed(t-2,t),undefined)
  assert.equal(callCrossed(t,t-.1),undefined)
 }
 assert.ok(Math.min(...pans)<-.3&&Math.max(...pans)>.3)
 frame(64)
 assert.equal(scene.getObjectByName('chough0').parent.visible,false)
 assert.equal(choughMix(64,film.birds,camera),undefined)
 const reference=frame(125.15)
 const right=scene.getObjectByName('rightBoot')
 const toe=right.localToWorld(new Vector3(0,.085,.177)).project(camera)
 const bridge=new Vector3(-153,1034.7,-3331).project(camera)
 assert.ok(Math.abs(toe.x-bridge.x)<.01&&Math.abs(toe.y-bridge.y)<.04)
 const wing=scene.getObjectByName('canopy').geometry.attributes.position
 const copy=wing.array.slice()
 frame(174.2);frame(7.5);frame(82.65)
 assert.deepEqual(frame(125.15),reference)
 assert.deepEqual(wing.array,copy)
}
// Takeover must use the current route position, then ignore the film
// cuts and its end time. Sample with the same terrain as the film.
{
 const film=paraglideScene(h,lift)
 const take=t=>film.takeOver(t)
 for(const t of [0,13,16,20,54,79,115,146,167,174]){
  const r=take(t)(0)
  assert.ok(r.at.distanceTo(route(t<16||t>=arrival?20:t,h).at)<.05)
  assert.ok(r.gap>0&&Number.isFinite(r.direction))
 }
 function steer(keys,hz=60,t=64){
  const step=take(t)
  let r
  for(let i=0;i<2*hz;i++)r=step(1/hz,keys)
  assert.deepEqual(step(0,{}),r)
  return r
 }
 const left=steer({left:true}),right=steer({right:true})
 assert.ok(left.yaw>right.yaw&&left.bank<0&&right.bank>0)
 assert.deepEqual(right,steer({right:true},30))
 assert.deepEqual(right,steer({right:true},120))
 const dive=steer({push:true}),flare=steer({brake:true})
 assert.ok(dive.speed>flare.speed&&dive.at.y<flare.at.y)
 const wind=r=>{
  const mix={ice:{},bell:{},valley:{gain:1}}
  flightMix(mix,180,r)
  assert.equal(mix.contacts,undefined)
  return mix.wind.gain
 }
 assert.ok(wind(dive)>wind(flare)&&wind(flare)>0)
 // Fly through the same air or circle back into the core. The pilot
 // must actively turn to remain in lift. Both paths begin above Planpraz.
 const direct=take(20),circle=take(20)
 let across,climbing
 for(let i=0;i<500;i++){
  across=direct(.1)
  climbing=circle(.1,{right:i>=170})
 }
 assert.ok(climbing.at.y>route(20,h).at.y+5&&climbing.at.y>across.at.y+20)
 assert.ok(Number.isFinite(climbing.vario)&&Number.isFinite(across.vario))
 const blocked=film.takeOver(30,()=>Infinity)
 assert.equal(blocked(.05).ended,'blocked')
 const landing=take(142)
 let r
 for(let i=0;i<300;i++)r=landing(.1)
 assert.ok(r.touchdown&&!r.ended,'The wing keeps moving after contact')
 for(let i=0;i<100;i++)r=landing(.1)
 assert.equal(r.ended,'bouchet')
 assert.equal(r.gap,0)
 assert.deepEqual(landing(.1,{push:true}),r)
 // Land away from the meadow with a new heading. Verify all four
 // contacts against the snow and the clock used by the sound mixer.
 const slope=(x,z)=>1100+.04*x-.03*z
 const free=paraglideScene(slope,lift)
 const off=free.takeOver(156)
 const lens=new PerspectiveCamera(45,753/684,.6,90000)
 let scene,previous,prints=0
 const animate=state=>{
  free.frameRescue(167,lens,state)
  free.render({shadowMap:{},render:s=>scene=s})
  scene.updateMatrixWorld()
  assert.ok(lens.position.y>slope(lens.position.x,lens.position.z)+.6)
  return scene.getObjectByName('canopy')
 }
 const contact=state=>{
  const mix={ice:{},bell:{},valley:{gain:1},spruce:{gain:1}}
  flightMix(mix,state.time,state)
  return mix.contacts?.phase
 }
 let state=off(0),phase=contact(state)
 for(let i=0;i<30*120&&!state.ended;i++){
  previous=state
  state=off(1/120,{right:true})
  if(!state.touchdown){phase=contact(state);continue}
  assert.ok(Math.abs(state.at.y-slope(state.at.x,state.at.z))<1e-6)
  assert.ok(previous.at.distanceTo(state.at)<.1)
  if(previous.touchdown)assert.equal(state.distance,previous.distance)
  const next=contact(state)
  if(next>phase){
   const [stamp,side]=landingSteps[prints++]
   assert.ok(Math.abs(stamp-state.landingTime)<.009)
   const sole=foot(state.time,side,state,slope).base.applyAxisAngle(new Vector3(0,1,0),state.yaw).add(state.at)
   assert.ok(Math.abs(sole.y-slope(sole.x,sole.z))<.001)
   animate(state)
   assert.ok(scene.children.some(g=>g.children.some(o=>o.visible&&o.geometry?.type==='CircleGeometry'&&o.position.distanceTo(sole)<.03)))
  }
  phase=next
  if(i%10===0){
   const wing=animate(state)
   const bounds=new Box3().setFromObject(wing,true)
   if(state.landingTime<169)assert.ok(bounds.max.y>state.at.y+7)
   if(state.landingTime>176)assert.ok(bounds.max.y<state.at.y+1)
   const pilot=state.at.clone().project(lens)
   assert.ok(Math.abs(pilot.x)<.85&&Math.abs(pilot.y)<.85)
  }
 }
 assert.equal(prints,4)
 assert.equal(state.speed,0)
 assert.equal(state.ended,'landed')
 assert.ok(state.touchdown.origin.distanceTo(state.at)>2.7)
 assert.deepEqual(off(.2),state)
 // During the pivot at least one boot stays planted at all times.
 let lastBoots
 for(let i=0;i<300;i++){
  const t=170.45+i/120
  const boots=[-1,1].map(s=>foot(t,s,{...state,landingTime:t},slope).base
   .applyAxisAngle(new Vector3(0,1,0),turnBack(t)+state.yaw).add(state.at))
  if(lastBoots){
   const shifts=boots.map((p,j)=>p.distanceTo(lastBoots[j]))
   assert.ok(Math.max(...shifts)<.02&&Math.min(...shifts)<.001,'pivot at '+t)
  }
  lastBoots=boots
 }
 free.view='ski'
 animate(state)
 const look=free.frameRescue(167,lens,state)
 assert.ok(Math.abs(look[4]+state.yaw+Math.PI)<.001)
 free.view='follow'
 animate(free.takeOver(167)(0))
 assert.ok(!scene.children.some(g=>g.children.some(o=>o.visible&&o.geometry?.type==='CircleGeometry')))
 const long=take(106)
 for(let i=0;i<400;i++)r=long(.2)
 assert.ok(r.time>180&&r.gap>10&&!r.ended)
 const camera=new PerspectiveCamera(45,753/684,.6,90000)
 const reference=film.frameRescue(106,camera)
 for(const run of [right,left,dive,flare,r]){
  const shot=film.frameRescue(106,camera,run)
  assert.ok(shot.every(Number.isFinite)&&camera.position.distanceTo(run.at)<22)
  film.view='ski'
  film.frameRescue(106,camera,run)
  assert.ok(camera.position.distanceTo(run.at)<2&&camera.near<.1)
  film.view='follow'
 }
 assert.deepEqual(film.frameRescue(106,camera),reference)
}
console.log('Flight over Chamonix passed · Freeride controls and landing, 4320 trajectory samples, seat clearance, boot contacts, bridge framing, canopy and replay in landscape and portrait')
