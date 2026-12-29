import {mountainAir} from '../soaring.js'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {chevreHeight,chevreLayers,installChevre} from '../chevre.js'

import * as T from 'three'
import {flying,skiing,speedFilm,speedProfile,taps,stopTime,landingDuration} from '../speedPath.js'
import {speedWing} from '../speedWing.js'
import {steering} from '../speedSteering.js'
import {speedPose} from '../speedPose.js'
import {bootHinge} from '../rescueCast.js'
import {speedScene} from '../speedFly.js'

const bytes=gunzipSync(readFileSync(new URL('../dist/chevre.dat',import.meta.url)))
assert.equal(bytes.length,5*1024**2*(2+.75))
const maps=new Uint8Array(chevreLayers*4*1024**2)
installChevre(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),maps)
for(const [x,z,y] of [[6540,-6210,3185.9],[5450,-6000,2542.6],[5150,-5610,2289.7],[4540,-4950,2053.6],[4000,-4100,1665.9]]){
 assert.ok(Math.abs(chevreHeight(x,z,0)-y)<.11)
}
for(const [x,z] of [[6615,-6392],[6678,-6418],[3660,-4220],[3200,-4900]])assert.equal(chevreHeight(x,z,123),123)
for(const x of [3652,4652,5652,6652])for(let z=-6500;z<=-3500;z++){
 assert.ok(Math.abs(chevreHeight(x-.0001,z,2400)-chevreHeight(x+.0001,z,2400))<.02,'east seam '+[x,z])
}
for(const z of [-6500,-5500,-4500,-3500])for(let x=3652;x<=6652;x++){
 assert.ok(Math.abs(chevreHeight(x,z-.0001,2400)-chevreHeight(x,z+.0001,2400))<.02,'south seam '+[x,z])
}
console.log('Pas de Chèvre elevation samples, survey boundaries and station exclusion passed')

// Measure the animated geometry itself in a neutral, unbraked frame.
const wing=speedWing(new T.Group())
const {surface,points}=wing
const row=25,columns=surface.count/row
assert.equal((columns-1)/6,27)
const xyz=(buf,k)=>new T.Vector3().fromBufferAttribute(buf,k)
for(const bank of [0,.54,-.54]){
 wing.update(1,{pitch:.1,air:1,bank},.76,s=>new T.Vector3(.4*s,1.3,.14),s=>Math.max(0,s*bank))
 const tabs=new Set()
 for(let i=0;i<columns;i+=6)for(const j of [12,15,17,19,21])tabs.add(xyz(surface,i*row+j).toArray().join())
 const hits=new Set(),branches=new Map(),ends=new Set()
 for(let i=0;i<points.count;i+=2){
  const a=xyz(points,i),b=xyz(points,i+1)
  assert.ok(a.distanceTo(b)>.001)
  if(tabs.has(b.toArray().join()))hits.add(b.toArray().join())
  ends.add(b.toArray().join())
  const key=a.toArray().join()
  branches.set(key,1+(branches.get(key)||0))
 }
 assert.equal(hits.size,104)
 const roots=[...branches.keys()].filter(key=>!ends.has(key))
 assert.deepEqual(roots.map(key=>branches.get(key)).sort(),[1,1,3,3,3,3,4,4])
 assert.equal([...ends].filter(key=>!branches.has(key)).length,104)
 if(bank)continue
 let flat=0,area=0,projected=0
 const chord=i=>surface.getZ(row*i)-surface.getZ(row*i+12)
 for(let i=1;i<columns;i++){
  const d=xyz(surface,row*i).sub(xyz(surface,row*(i-1)))
  const w=Math.hypot(d.x,d.y),mean=(chord(i)+chord(i-1))/2
  flat+=w;area+=mean*w;projected+=mean*d.x
 }
 assert.ok(Math.abs(surface.getX((columns-1)*row)-surface.getX(0)-4.98)<.002)
 assert.ok(Math.abs(chord((columns-1)/2)-2.03)<.002)
 assert.ok(Math.abs(flat-5.92)<.01&&Math.abs(area-10)<.02&&Math.abs(projected-8.9)<.02)
}

console.log("Wing span, chord, areas, cascades and attachment counts passed")
const h=(x,z)=>chevreHeight(x,z,0)
const weather=mountainAir(h)
const trees=new Uint16Array(readFileSync(new URL('../dist/trees.bin',import.meta.url)).buffer)
const stems=[]
for(let i=0;i<trees.length;i+=3){
 const x=trees[i]/3-6000,z=trees[i+1]/3-8000,r=(trees[i+2]&32767)/20
 if(x>3900&&x<4900&&z<-3610&&z>-5400)stems.push({x,z,r,top:h(x,z)+r})
}
assert.equal(speedProfile.length,120)
assert.equal(speedFilm.stages.length,13)
assert.deepEqual(speedFilm.stages.find(([,name])=>name==='First barrel roll'),[42,'First barrel roll'])
let landings=0,snow=0,left=0,right=0,run=0,previous,bank=0,minGap=Infinity,topGap=Infinity
for(let i=0;i<=speedFilm.duration*60;i++){
 const r=flying(i/60,h),{at,speed,air}=r
 const gap=at.y-h(at.x,at.z)
 const X=Math.sin(r.yaw),Z=Math.cos(r.yaw)
 const bed=(x,z)=>h(at.x+x*Z+z*X,at.z+z*Z-x*X)-at.y
 const {hip,pose,hand,frame,brake}=speedPose(i/60,r,bed)
 for(const s of [-1,1]){
  const grip=hand(s),shoulder=new T.Vector3(s*.192,.44,0)
   .applyEuler(new T.Euler(pose.bend,pose.twist,pose.lean,'YXZ')).add(new T.Vector3(0,hip,-.105))
  const wrist=grip.clone().add(new T.Vector3(.016*s,-.013,-.042))
  const reach=wrist.distanceTo(shoulder)
  assert.ok(reach>.16&&reach<.61&&wrist.z>shoulder.z,'Arm reach at '+i/60)
  if(!r.stopped)assert.ok(Math.abs(grip.distanceTo(frame[s].guide)-(.155+.34*brake(s)))<1e-6)
  const {base,rotation}=pose.feet(s)
  const ankle=bootHinge.clone().applyQuaternion(rotation).add(base)
  const length=ankle.distanceTo(new T.Vector3(s*.1,hip,-.105))
  assert.ok(length>.05&&length<=.768001,'Knee reach at '+i/60)
 }
 assert.ok(gap>=-.001&&at.y>1600&&gap<130,'Ground contact at '+i/60)
 if(air===1)minGap=Math.min(gap,minGap)
 if(air===0){
  if(previous?.air!==0)landings++
  else snow+=r.d-previous.d
  left=Math.min(left,r.carve);right=Math.max(right,r.carve)
 }
 if(previous){
  // Check air-relative sink, including the cost of the actual bank,
  // throughout the first roll and the crossing beyond the spine.
  if((i>43*60&&i<=46*60)||(i>133*60&&i<=140*60)){
   const wind=weather(previous.at,(i-1)/60,previous.yaw)
   const sink=wind.vertical+60*(previous.at.y-at.y)
   const extra=4*previous.bank**2+Math.max(0,16-previous.speed)*.65
   assert.ok(sink>=1.3+extra&&sink<=25.4+extra,'Wing sink at '+i/60)
  }
  const step=previous.at.distanceTo(at)
  if(r.stopped)assert.equal(step,0)
  else assert.ok(step<.61&&r.d>previous.d)
  assert.ok(Math.abs(r.bank-previous.bank)<.033,'Roll discontinuity')
  // Carry the descent through the rock lip without levelling off and
  // snapping into the dive. Bound pitch rate in radians per second.
  if(i>=38*60&&i<=43*60){
   assert.ok(60*(previous.at.y-at.y)>4&&gap>(Math.abs(i/60-taps[0].time)<.65?.65:3),'Glide over the shoulder at '+i/60)
   assert.ok(60*Math.abs(r.pitch-previous.pitch)<.27,'Pitch change at '+i/60)
  }
  run+=step
 }
 bank=Math.max(bank,Math.abs(r.bank))
 if(i>=stopTime*60)assert.equal(speed,0)
 else if(i>(stopTime-4)*60)assert.ok(speed>0&&speed<previous.speed,'Braking at '+i/60)
 else assert.ok(speed>3&&speed<27)
 if(i%3===0&&at.y<2300)for(const p of stems){
  if((at.x-p.x)**2+(at.z-p.z)**2<(7+.2*p.r)**2)topGap=Math.min(topGap,at.y-p.top)
 }
 previous=r
}
assert.equal(skiing.length,11)
assert.equal(landings,skiing.length)
assert.ok(snow>820&&left<-.45&&right>.45)

assert.ok(minGap>.6&&minGap<1.1&&topGap>6&&topGap<Infinity&&bank>.56&&bank<.79)
assert.ok(run>4500&&run<4600)
console.log('Full run at 60 Hz',run.toFixed(1),'m. Minimum airborne gap',minGap.toFixed(1),'m. Nearby tree margin',topGap.toFixed(1),'m.')
// Isolate the roll choreography from the underlying turn in the valley.
const controls=(t,calm=false)=>steering(t,{air:1,setup:0,steer:0,trail:0,flare:0},calm)
for(const [start,quarter,duration] of [[43.1,.5,2.8],[149.9,.5,2.85],[155.15,.52,3.5]]){
 const setup=controls(start-.28),entry=controls(start+.2),exit=controls(start+duration-.25)
 assert.ok(setup.lean<-.12&&setup.brake(1)===setup.brake(-1))
 assert.ok(entry.brake(1)-entry.brake(-1)>.75&&entry.swing<-.15)
 assert.ok(exit.brake(-1)-exit.brake(1)>.4&&controls(start+duration).swing>0)
 assert.ok(Math.abs(controls(start+quarter).angle+Math.PI/2)<1e-6)
 assert.equal(controls(start+duration+.001).angle,0)
 let prev=0
 for(let i=1;i<duration*120;i++){
  const t=start+i/120,delta=prev-controls(t).angle
  assert.ok(delta>0&&delta<.04,'Roll progression at '+t)
  prev-=delta
 }
 assert.ok(Math.abs(prev+2*Math.PI)<.001)
 const calm=controls(start+.2,true)
 assert.equal(calm.angle,0)
 assert.equal(calm.swing,0)
 assert.equal(calm.brake(1),calm.brake(-1))
}
console.log('Weight shift, brake draw, wing lead and roll timing passed')
const noop=new Proxy(function(){},{get:(_,key)=>key===Symbol.toPrimitive?()=>0:noop,apply:()=>noop,set:()=>true})
globalThis.document={createElement:()=>noop}
let reduced=false
const lighting={mode:{value:new T.Vector3(1,0,0)},sunMap:{value:new T.Texture()}}
const film=speedScene(h,lighting,()=>reduced)
assert.equal(film.root.parent.getObjectByName('Powder').material.uniforms.sunMap,lighting.sunMap)
const lens=new T.PerspectiveCamera(45,1.64,.6,90000)
// Check the actual posed ski meshes across the ridge. A lowered flight
// path alone must not count as a tail touch.
const point=new T.Vector3()
const plumes=()=>film.root.parent.children.filter(m=>m.name==='Powder'&&m.visible)
assert.equal(taps.length,3)
for(const {time:tapTime} of taps){
 for(let i=-48;i<=48;i++){
  const t=tapTime+i/120
  film.frameRescue(t,lens)
  film.root.updateMatrixWorld()
  for(const {ski} of film.legs){
   const mesh=ski.children[0],p=mesh.geometry.attributes.position
   let gap=Infinity,tip=-Infinity,tail=Infinity
   for(let j=0;j<p.count;j++){
    point.fromBufferAttribute(p,j).applyMatrix4(mesh.matrixWorld)
    const clearance=point.y-h(point.x,point.z)
    gap=Math.min(gap,clearance)
    if(p.getZ(j)<-.855)tail=Math.min(tail,clearance)
    if(p.getZ(j)>.96)tip=Math.max(tip,point.y-film.motion.at.y)
   }
   assert.ok(gap>-.008,'Buried ski at '+t)
   if(Math.abs(i)<=1)assert.ok(tail<.005&&tip>.8,'Tail contact and raised tip at '+t)
   if(i>=30)assert.ok(gap>1,'Rebound at '+t)
   if(i>=5&&i<=20){
    const end=new T.Vector3(0,.042,-.86).applyMatrix4(mesh.matrixWorld)
    for(let n=1;n<20;n++){
     point.lerpVectors(end,lens.position,n/20)
     assert.ok(point.y>h(point.x,point.z),'Hidden tail on release at '+t)
    }
   }
  }
 }
 film.frameRescue(tapTime+.12,lens)
 const [puff]=plumes(),launches=puff.geometry.attributes.origin.array.slice()
 assert.equal(puff.material.uniforms.sunMap,lighting.sunMap)
 const impact=flying(tapTime,h).at
 assert.ok(Math.hypot(launches[0]-impact.x,launches[2]-impact.z)<1.2,'Powder at the current lip')
 film.frameRescue(tapTime-.3,lens)
 assert.equal(plumes().length,0)
 film.frameRescue(tapTime+.12,lens)
 assert.deepEqual(plumes()[0].geometry.attributes.origin.array,launches)
 assert.ok(Math.abs(puff.material.uniforms.clock.value-.12)<1e-6)
}
// Seek directly between active bursts without an intervening empty frame.
for(const {time} of taps.slice().reverse()){
 film.frameRescue(time+.1,lens)
 const start=plumes()[0].geometry.attributes.origin
 assert.ok(Math.abs(start.getY(0)-flying(time,h).at.y)<2)
}
console.log('Twin tail contact, rebound and repeatable powder passed')
// On a steep face the height straight below a wingtip can be misleading.
// Probe toward the right wall as well, including the outcrop on exit.
let skim=false
for(let i=47*60;i<=50*60;i++){
 const t=i/60
 film.frameRescue(t,lens)
 film.root.updateMatrixWorld()
 const {at,yaw,bank}=film.motion
 const right=new T.Vector3(-Math.cos(yaw),0,Math.sin(yaw))
 const above=(p,d)=>p.y-h(p.x+d*right.x,p.z+d*right.z)
 for(const {ski} of film.legs){
  const mesh=ski.children[0],p=mesh.geometry.attributes.position
  for(let j=0;j<p.count;j+=5){
   point.fromBufferAttribute(p,j).applyMatrix4(mesh.matrixWorld)
   assert.ok(above(point,0)>.5&&above(point,.45)>0,'Ski near wall at '+t)
   if(bank<-.7&&above(point,1)<0)skim=true
  }
 }
 for(const p of [film.canopy,film.lines])for(let j=0;j<p.count;j+=3){
  point.fromBufferAttribute(p,j).applyMatrix4(film.root.matrixWorld)
  assert.ok(above(point,.45)>.2,'Rig near wall at '+t)
 }
 if(t>=48&&t<=49)assert.ok(lens.position.distanceTo(at)<11.5)
}
assert.ok(skim&&flying(48.9,h).yaw-flying(47.8,h).yaw>.45)
console.log('Banked wall pass, ski and rig clearances passed')
let lastEyeY=Infinity,inverted=false,rolls=0,wingGap=Infinity,eyeGap=Infinity,viewGap=Infinity
for(let i=0;i<=speedFilm.duration*12;i++){
 const t=i/12
 const [x,y,z]=film.frameRescue(t,lens)
 const {at}=film.motion
 if(t>=38&&t<=43)assert.ok(lens.position.y<lastEyeY,'Chase camera rises at '+t)
 lastEyeY=lens.position.y
 // Compare the span axis with its unrolled direction. On a dive steeper
 // than 45 degrees the pilot can roll through 180 while still head-up.
 const upsideDown=point.set(1,0,0).applyQuaternion(film.root.quaternion)
  .dot(new T.Vector3(Math.cos(film.motion.yaw),0,-Math.sin(film.motion.yaw)))<0
 if(upsideDown&&!inverted)rolls++
 if(upsideDown)assert.ok(at.y-h(at.x,at.z)>30)
 inverted=upsideDown
 for(const {s,arm,fore,hand} of film.arms){
  assert.ok(Math.abs(arm.scale.y-.32)<1e-6&&Math.abs(fore.scale.y-.298)<1e-6,'Arm stretch at '+t)
  const i=s<0?0:film.lines.count/2
  const grip=xyz(film.lines,i),guide=xyz(film.lines,i+1)
  assert.ok(grip.distanceTo(hand.position)<1e-6,'Detached brake at '+t)
  const draw=.155+.34*steering(t,film.motion).brake(s)
  if(!film.motion.stopped)assert.ok(Math.abs(grip.distanceTo(guide)-draw)<1e-6)
  else assert.ok(grip.distanceTo(guide)<.59,'Brake reach at '+t)
 }
 for(const {thigh,shin} of film.legs){
  assert.ok(Math.abs(thigh.scale.y-.427)<1e-6,'Thigh stretch at '+t)
  assert.ok(Math.abs(shin.scale.y-.414*.77)<1e-6,'Shin stretch at '+t)
 }
 eyeGap=Math.min(eyeGap,lens.position.y-h(lens.position.x,lens.position.z))
 assert.ok(Number.isFinite(x+y+z)&&lens.position.distanceTo(at)<35)
 const p=film.canopy
 for(let j=1;j<16;j++){
  const q=lens.position.clone().lerp(at.clone().add(new T.Vector3(0,.8,0)),j/16)
  const gap=q.y-h(q.x,q.z)
  viewGap=Math.min(viewGap,gap)
 }
 let drew=false
 film.tracks({carve:(id,root,stance)=>{
  drew=true
  for(const s of [-1,1]){
   const {x,z}=stance[s].foot
   assert.ok(Math.hypot(x,z)<.5)
  }
 }})
 assert.equal(drew,film.motion.air===0)
 for(let k=0;k<p.count;k+=3){
  const q=xyz(p,k).applyQuaternion(film.root.quaternion).add(film.root.position)
  const gap=q.y-h(q.x,q.z)
  if(!film.motion.stopped)wingGap=Math.min(wingGap,gap)
  else{
   assert.ok(gap>=0,'Buried fabric at '+t+' gap '+gap)
   if(t>=stopTime+4)assert.ok(gap<.3,'Inflated cell at '+t)
  }
  if(t>=43.1&&t<=45.9){
   assert.ok(gap>20,'Upper roll wing clearance at '+t)
   q.project(lens)
   assert.ok(Math.abs(q.x)<.95&&q.y>-.7&&q.y<.85,'Upper roll framing at '+t)
  }
 }
}
assert.equal(rolls,3)
// Keep both tips in view as the chase camera passes the side of the wing.
const portrait=new T.PerspectiveCamera(45,.56,.6,90000)
for(let i=0;i<=landingDuration*12;i++){
 film.frameRescue(stopTime+i/12,portrait)
 for(let k=0;k<film.canopy.count;k+=5){
  const q=xyz(film.canopy,k).applyQuaternion(film.root.quaternion).add(film.root.position).project(portrait)
  assert.ok(Math.abs(q.x)<.96&&Math.abs(q.y)<.8,'Landing cropped in portrait')
 }
}
reduced=true
for(const t of [44.14,151.8,156.35]){
 film.frameRescue(t,lens)
 assert.equal(film.rotation,null)
 assert.equal(film.roll,0)
}
reduced=false
console.log('Fixed thigh and shin lengths, flexed knees, three rolls and reduced motion passed')
assert.ok(viewGap>.4)
assert.ok(eyeGap>=1.39&&wingGap>1)
console.log('Chase camera and wing samples at 12 Hz, minimum gaps',eyeGap.toFixed(1),wingGap.toFixed(1))
for(const [t] of [...speedFilm.stages,[43.6],[44.14],[44.82],[150.36],[156.35],[158.75]]){
 const state=film.frameRescue(t,lens)
 film.view='ski'
 film.frameRescue(t,lens)
 assert.ok(lens.position.y-h(lens.position.x,lens.position.z)>1)
 film.frameRescue(0,lens)
 film.view='follow'
 assert.deepEqual(film.frameRescue(t,lens),state)
}

// Takeover must change the actual line on skis and in the air. Camera
// changes and paused frames must leave the integration clock untouched.
function flyFor(at,keys,hz=60){
 const advance=film.takeOver(at)
 const start=advance(0)
 assert.deepEqual(start.at,flying(at,h).at)
 for(let i=0;i<hz;i++)advance(1/hz,keys)
 const r=advance(0)
 assert.deepEqual(advance(0,{brake:true}),r)
 assert.ok(!r.ended&&!r.stopped)
 return r
}
for(const t of [0,43.6]){
 const left=flyFor(t,{left:true}),right=flyFor(t,{right:true})
 assert.ok(left.yaw>right.yaw&&left.bank<0&&right.bank>0)
 assert.ok(left.at.distanceTo(right.at)>3)
 assert.deepEqual(flyFor(t,{left:true},30),left)
 assert.deepEqual(flyFor(t,{left:true},120),left)
}
const dive=flyFor(43.6,{push:true}),flare=flyFor(43.6,{brake:true})
assert.ok(dive.at.y<flare.at.y-4&&dive.speed>flare.speed+4)
assert.ok(Number.isFinite(dive.vario)&&dive.vario<flare.vario)
const obstacle=film.takeOver(0,()=>Infinity)
assert.equal(obstacle(.1).ended,'blocked')
assert.equal(obstacle(.1).distance,0)
for(const t of [43.6,150]){
 const takeover=film.takeOver(t)
 for(const view of ['follow','ski']){
  film.view=view
  const r=takeover(.1,{left:true})
  assert.ok(film.frameRescue(t,lens,r).every(Number.isFinite))
  assert.equal(film.rotation,null,'Scripted roll during manual flight')
  assert.deepEqual(film.root.position,r.at)
 }
 film.frameRescue(t,lens)
 assert.ok(film.rotation,'Film did not resume')
}

// A brake held on the opening slope ends the ride only after a full
// stop. Release it and steer during the drop to check the skis stay put.
film.view='follow'
const brakeRun=film.takeOver(0)
let manual=brakeRun(0),parked
for(let i=0;i<12*30&&!manual.ended;i++){
 manual=brakeRun(1/30,parked?{push:true,left:true}:{brake:true})
 if(!manual.stopped){
  assert.ok(manual.speed>0||manual.gap>0)
  continue
 }
 parked??=manual
 assert.deepEqual(manual.at,parked.at)
 assert.equal(manual.yaw,parked.yaw)
 assert.equal(manual.speed,0)
 assert.equal(manual.gap,0)
 assert.deepEqual(brakeRun(0),manual)
 film.frameRescue(0,lens,manual)
 if(manual.stopped>=4)for(let k=0;k<film.canopy.count;k+=5){
  const q=xyz(film.canopy,k)
  assert.ok(q.z< -1,'Wing should settle behind the skis')
  q.applyQuaternion(film.root.quaternion).add(film.root.position)
  const gap=q.y-h(q.x,q.z)
  assert.ok(gap>=0&&gap<.3,'Folded wing on sloping snow, gap '+gap)
 }
}
assert.equal(manual.ended,'landed')
assert.ok(manual.stopped>=landingDuration-1e-8)
const retry=film.takeOver(speedFilm.duration)(0)
assert.ok(!retry.stopped&&retry.speed>0)
film.frameRescue(speedFilm.duration,lens,retry)
assert.ok(film.canopy.getY(0)>2,'Retry should restore the open wing')

// Follow the indicator with discrete inputs over the survey. This test
// pilot only exists here. The player can fly away from the guide.
const free=film.takeOver(0)
let ride=free(0),wasFlying=false
for(let i=0;i<240*30&&!ride.ended;i++){
 const turn=Math.atan2(Math.sin(ride.direction),Math.cos(ride.direction))
 ride=free(1/30,{left:turn<-.15,right:turn>.15,push:ride.speed<6||ride.gap>85,
  brake:ride.speed>13&&ride.at.y<2320&&ride.gap<50})
 assert.ok(ride.gap>=0&&ride.at.y>=h(ride.at.x,ride.at.z))
 if(ride.air===1)wasFlying=true
}
assert.equal(ride.ended,'finish')
assert.equal(ride.speed,0)
assert.ok(ride.stopped>=landingDuration-1e-8)
assert.ok(wasFlying&&ride.distance>3600&&ride.gap===0)
console.log('Freeride steering, restart, obstacle stop and landing passed',Math.round(ride.distance),'m')
