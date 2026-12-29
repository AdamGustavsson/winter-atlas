import assert from 'node:assert/strict'
import * as T from 'three'
import {actorPositions,fallingKit,iceScrew,poseFriends,poseCasualty,poseRescuer,rescueFilm,rescueProfile,rigging,shot} from '../rescue.js'
import {iceField,breakTime,rimZ} from '../rescueIce.js'
import {person,poseBoot} from '../rescueCast.js'
import {skierKit} from '../skier.js'
import {hoistOperator} from '../rescueAircraft.js'
import {rescueFoley} from '../rescueFoley.js'
import {callStart,callEnd,callSamples,rescueCue,screwDuration,screwStart,cabinClosed,doorCloses,rescueMix} from '../rescueAudio.js'
import {french} from '../i18n.js'

assert.equal(rescueProfile.length,120)
for(const [,label] of rescueFilm.stages)assert.notEqual(french(label),label)
// Reuse the same boot through pickup, kneeling, hoist and replay on skis.
for(const side of [-1,1]){
 const boot=skierKit.boot(side)
 boot.computeBoundingBox()
 assert.ok(Math.abs(boot.boundingBox.min.y-.037)<1e-6,'Tread meets the ski riser')
 assert.ok(boot.boundingBox.min.z>-.143&&boot.boundingBox.max.z<.172,'Boot stays within the binding')
 const foot=new T.Group(),cuff=new T.Group()
 for(const roll of [-.8,.8]){
  const rotation=new T.Quaternion().setFromEuler(new T.Euler(.59,0,roll))
  const base=new T.Vector3(side*.17,.05,0)
  const {knee,ankle}=poseBoot(new T.Vector3(side*.1,.73,.19),base,side,true,foot,cuff,{rotation})
  assert.ok(cuff.up.clone().applyQuaternion(cuff.quaternion).distanceTo(knee.sub(ankle).normalize())<1e-6,'Edged cuff follows shin')
  assert.ok(foot.quaternion.angleTo(rotation)<1e-6&&foot.position.distanceTo(base)<1e-6,'Binding follows rolled ski')
 }
 for(const [height,stride,sit,skis] of [[.772,0,0,false],[.422,.24,0,false],[.796,.153,.48,false],[.76,0,0,true]]){
  const hip=new T.Vector3(side*.1,height,-.105-.23*sit)
  const base=new T.Vector3(side*.155,Math.max(0,stride*side)*.56+(skis?.001:-.037),side*stride+.42*sit)
  const {knee,ankle}=poseBoot(hip,base,side,skis,foot,cuff)
  const axis=knee.sub(ankle).normalize()
  assert.ok(cuff.up.clone().applyQuaternion(cuff.quaternion).distanceTo(axis)<1e-6,'Cuff follows shin')
  assert.ok(foot.localToWorld(new T.Vector3(0,.125,-.045)).distanceTo(ankle)<1e-6,'Shell meets cuff at pivot')
  if(skis){
   assert.ok(foot.position.distanceTo(base)<1e-6&&foot.quaternion.w===1,'Boot stays in binding')
  }else assert.ok(foot.quaternion.angleTo(cuff.quaternion)<.171,'Free boot follows leg')
 }
}
// Compare the posed gloves with the rendered crank meshes at every phase,
// including the idle hand waiting for its turn and a seek back into the shot.
const anchor=new T.Scene(),pulley=new T.Group()
const climber=person(anchor,{coat:0xffe000,pack:0xff3300,helmet:0xff3300,lens:0x00ffcc})
const screws=[-1,1].map(s=>iceScrew(anchor,s))
for(const t of [...Array.from({length:231},(_,i)=>26.74+i/60),27.31,28.76]){
 climber.root.position.copy(actorPositions(t).crew)
 climber.pose(t,{height:.422,bend:1.05,hands:s=>new T.Vector3(s*.31,.967,.251)})
 const gloves=screws.map(screw=>screw.update(t,climber,pulley))
 for(const [i,{handle}] of screws.entries()){
  const palm=gloves[i].getWorldPosition(new T.Vector3())
  assert.ok(palm.distanceTo(handle.getWorldPosition(new T.Vector3()))<1e-6,'Hand lost crank at '+t)
  assert.ok(handle.scale.y>=.12,'Handle spans the fingers')
 }
}
// Only reveal the cranks on the cut. Check the reach stays outside
// the previous portrait and both grips stay in the following shot.
for(const aspect of [.46,1.11,1.78]){
 for(const t of [26.31,26.5,26.73,26.74,27.35,28.59,29.28,30.59,30.6,31.7]){
  const {eye,target,fov,wide}=shot(t)
  const half=Math.tan(fov*Math.PI/360)*Math.max(1,wide/aspect)
  const camera=new T.PerspectiveCamera(Math.atan(half)*360/Math.PI,aspect,.026,270)
  camera.position.copy(eye);camera.lookAt(target);camera.updateMatrixWorld()
  poseRescuer(t,climber,null,actorPositions(t))
  for(const screw of screws){
   const glove=screw.update(t,climber,pulley)
   assert.equal(screw.handle.parent.visible,t>=26.74)
   if(t<26.74){
    const p=glove.getWorldPosition(new T.Vector3()).project(camera)
    assert.ok(p.y< -1.16||Math.abs(p.x)>1.16,'Reach visible before the cut')
   }else{
    const p=screw.handle.getWorldPosition(new T.Vector3()).project(camera)
    assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<.8,'Crank out of view')
   }
  }
 }
}
for(const t of [26.74,30.6]){
 const a=shot(t-.001),b=shot(t)
 assert.ok(a.target.sub(a.eye).angleTo(b.target.sub(b.eye))>.4,'Missing rigging cut')
}
// The torso keeps moving across each weight transfer while the supporting
// boot stays planted. Check both boot positions and headings at touchdown.
const landings=[[.112,-3.08,0],[-.136,-2.58,0],[.166,-2.23,1.28],[.155,-1.81,Math.PI],[-.155,-1.81,Math.PI]]
for(const [i,[x,z,yaw]] of landings.entries()){
 const t=32+.58*(i+1)
 poseRescuer(t,climber,null,actorPositions(t))
 const boot=climber.boots[1-i%2]
 assert.ok(boot.getWorldPosition(new T.Vector3()).distanceTo(new T.Vector3(x,-.037,z))<1e-6,'Changed foot placement')
 assert.ok(boot.getWorldDirection(new T.Vector3()).distanceTo(new T.Vector3(Math.sin(yaw),0,Math.cos(yaw)))<1e-6,'Changed foot heading')
}
let previous,steps=0,priorHip
for(let i=0;i<=174;i++){
 const t=32+i/60
 poseRescuer(t,climber,null,actorPositions(t))
 const hip=climber.head.parent.getWorldPosition(new T.Vector3())
 if(t>32.46&&t<34.56)assert.ok(hip.distanceTo(priorHip)*60>.28,'Hips stopped between steps at '+t)
 priorHip=hip
 const soles=climber.boots.map(boot=>boot.localToWorld(new T.Vector3(0,.037,.08)))
 assert.ok(soles.some(p=>Math.abs(p.y)<1e-6),'No planted boot at '+t)
 if(previous)soles.forEach((p,k)=>{
  const q=previous[k]
  if(p.y>.001&&q.y<=.001)steps++
  if(p.y<1e-6&&q.y<1e-6)assert.ok(p.distanceTo(q)<1e-5,'Sliding tread at '+t)
 })
 previous=soles
}
assert.equal(steps,5)
// At the edge the contact changes from heel to front tread. Both boots
// must roll around fixed points, with the far boot leaving first.
let heels
for(let i=0;i<=300;i++){
 const t=34.9+i/120
 poseRescuer(t,climber,null,actorPositions(t))
 const hip=climber.head.parent.getWorldPosition(new T.Vector3())
 const current=climber.boots.map((boot,k)=>{
  const x=k?-.155:.155,delay=k?0:.32
  const heel=boot.localToWorld(new T.Vector3(0,.037,-.13))
  const toe=boot.localToWorld(new T.Vector3(0,.037,.124))
  const ankle=boot.localToWorld(new T.Vector3(0,.125,-.045))
  if(t<=35.21+delay)assert.ok(heel.distanceTo(new T.Vector3(x,0,-1.68))<1e-6,'Heel slipped')
  if(t>=35.77+delay&&t<=36.21+delay*.65){
   assert.ok(toe.distanceTo(new T.Vector3(x,.002,rimZ(x)+.006))<1e-6,'Lost the edge')
  }
  assert.ok(ankle.distanceTo(hip.clone().add(new T.Vector3(k?-.1:.1,0,0)))<.84,'Knee overextended')
  if(heels)assert.ok(heels[k].distanceTo(heel)<.03,'Boot jumped at '+t)
  return heel
 })
 heels=current
}
// The skier rests on the pack until the second sling connects, then rises
// shoulder first. Seeking back from the lift must restore the resting pose.
const skiMap=new T.Texture()
const casualty=person(anchor,{coat:0xef3616,helmet:0xffe000,pack:0x283249,lens:0x2a88bc},{skiMap})
// The two harness clips are out of frame throughout the attachment.
for(const aspect of [.46,1.11,1.78,2.4]){
 for(const t of [43.36,43.9,44,44.6,44.89,44.9,45.55,46.2,46.99]){
  const cast=actorPositions(t),{eye,target,fov,wide}=shot(t,cast)
  const half=Math.tan(fov*Math.PI/360)*Math.max(1,wide/aspect)
  const camera=new T.PerspectiveCamera(Math.min(92,Math.atan(half)*360/Math.PI),aspect,.026,270)
  camera.position.copy(eye);camera.lookAt(target);camera.updateMatrixWorld()
  poseCasualty(t,casualty,cast.guest)
  poseRescuer(t,climber,casualty,cast)
  const extent=p=>Math.max(Math.abs(p.x),Math.abs(p.y))
  for(const person of [casualty,climber]){
   const clip=person.clip.getWorldPosition(new T.Vector3()).project(camera)
   assert.ok(clip.z>1||extent(clip)>1.2,'Harness visible during the cutaway')
  }
  if(t<44.9){
   assert.ok(extent(casualty.head.getWorldPosition(new T.Vector3()).project(camera))<.2)
  }else{
   for(const z of [-7,2.9]){
    const end=cast.air.clone().add(new T.Vector3(0,0,z)).project(camera)
    assert.ok(end.z<1&&extent(end)<.8,'Aircraft left the opening')
   }
  }
 }
}
// A straight glide with some movement in the knees, followed by a
// gravity-driven drop. There must be no anticipatory spin on the snow.
const flex=[]
for(let i=0;i<=360;i++){
 const t=i/60,{guest}=actorPositions(t)
 poseCasualty(t,casualty,guest)
 if(t<=breakTime){
  assert.equal(guest.x,0)
  flex.push(casualty.head.parent.position.y)
  for(const [k,ski] of casualty.skis.entries()){
   assert.ok(Math.abs(ski.getWorldPosition(new T.Vector3()).x-(k?.155:-.155))<1e-6)
   assert.ok(Math.abs(ski.getWorldDirection(new T.Vector3()).x)<1e-6)
  }
 }else assert.ok(Math.abs(guest.y+4.905*(t-breakTime)**2)<1e-6)
 if(t<breakTime+.3)assert.equal(Math.abs(casualty.root.rotation.y),0)
 if(t>breakTime+.8)assert.ok(casualty.root.rotation.y<-.45)
}
assert.ok(Math.max(...flex)-Math.min(...flex)>.04)
const gear=new T.Group(),release=fallingKit(gear,casualty)
for(const [k,item] of [...casualty.skis,...casualty.poles].entries()){
 const start=breakTime+(k<2?.74:.63),piece=gear.children[k]
 if(k<2){
  // The same artwork stays on the printed surface after binding release.
  const plank=item.children[0],loose=piece.children[0].children[0]
  assert.equal(plank.material[0].map,skiMap)
  assert.equal(loose.material[0].map,skiMap)
  assert.equal(plank.material[1].map,null)
  const {groups,index,attributes:{surf,uv}}=plank.geometry
  assert.ok(groups[0].count>0&&groups[1].count>0)
  for(let i=0;i<index.count;i++){
   const j=index.getX(i)
   assert.equal(surf.getX(j)===4,i<groups[0].count)
   if(surf.getX(j)===4){
    assert.equal(uv.getX(j),surf.getY(j))
    assert.ok(Math.abs(uv.getY(j)+surf.getZ(j)-1)<1e-6)
   }
  }
 }
 for(const t of [start,7,0,start]){
  release(t)
  assert.equal(piece.visible,t>=start)
  if(t===start){
   poseCasualty(t,casualty,actorPositions(t).guest)
   const loose=piece.children[0]
   assert.ok(loose.getWorldPosition(new T.Vector3()).distanceTo(item.getWorldPosition(new T.Vector3()))<1e-6)
   assert.ok(loose.getWorldQuaternion(new T.Quaternion()).angleTo(item.getWorldQuaternion(new T.Quaternion()))<1e-6)
  }
  if(t===7)assert.ok(Math.abs(piece.position.y+8.2)<.09)
 }
}
let lastHeight=0
for(const t of [6.2,40,41.2,43.9,44.7,45,45.4,45.8,46.2,47,41.2]){
 const {guest}=actorPositions(t)
 poseCasualty(t,casualty,guest)
 const head=casualty.head.getWorldPosition(new T.Vector3())
 const height=head.y-guest.y
 if(t<44.74){
  assert.ok(height>.28&&height<.43,'Head close to the ice')
  const back=casualty.head.parent.localToWorld(new T.Vector3(0,.32,-.32))
  assert.ok(Math.abs(back.y-guest.y)<.02,'Pack resting on the ledge')
  for(const boot of casualty.boots){
   const heel=boot.localToWorld(new T.Vector3(0,.042,-.142))
   assert.ok(Math.abs(heel.y-guest.y)<.02&&Math.hypot(heel.x-head.x,heel.z-head.z)>1.45,'Leg extended on the ice')
  }
 }else assert.ok(height>lastHeight,'Shoulders rise with the hoist')
 lastHeight=height
}
// Keep four closed gloves on the two moving slings, including through
// the turn to the cabin, a rewind and the release onto the seats.
const liftRig=rigging(anchor)
for(const t of [...Array.from({length:259},(_,i)=>47+i/20),51.9,64.7,47]){
 const cast=actorPositions(t)
 poseCasualty(t,casualty,cast.guest)
 poseRescuer(t,climber,casualty,cast)
 const tie=climber.clip.getWorldPosition(new T.Vector3())
 const belt=casualty.clip.getWorldPosition(new T.Vector3())
 const {shackle}=liftRig(t,cast.air,tie,belt,climber,casualty)
 const elbows=[],shoulders=[]
 for(const actor of [climber,casualty]){
  const start=actor===climber?tie:belt
  const strap=new T.Line3(start,shackle)
  const axis=strap.delta(new T.Vector3()).normalize()
  for(const {s,arm,fore,hand} of actor.arms){
   if(t>61.1){
    assert.equal(hand.quaternion.w,1,'Glove retained its sling angle')
    continue
   }
   const palm=hand.getWorldPosition(new T.Vector3())
   assert.ok(strap.closestPointToPoint(palm,true,new T.Vector3()).distanceTo(palm)<1e-6,'Floating glove at '+t)
   assert.ok(hand.up.clone().applyQuaternion(hand.getWorldQuaternion(new T.Quaternion())).dot(axis)>.999)
   const elbow=fore.localToWorld(new T.Vector3(0,-.5,0))
   const local=actor.head.parent.worldToLocal(elbow.clone())
   assert.ok(local.x*s>.185&&local.x*s<.32&&local.y<.21,'Elbow outside relaxed pose at '+t)
   assert.ok(Math.abs(arm.scale.y-.32)<1e-6&&Math.abs(fore.scale.y-.298)<1e-6)
   if(s===(actor===climber?1:-1)){
    elbows.push(elbow)
    shoulders.push(arm.localToWorld(new T.Vector3(0,-.5,0)))
   }
  }
 }
 if(elbows.length){
  // The padded sleeves have 8 cm radii at the elbows. Allow light
  // compression while holding contact through the turn to the sill.
  const gap=elbows[0].distanceTo(elbows[1])-.16
  assert.ok(gap>=-.014&&gap<=0,'Sleeve contact at '+t)
  const width=shoulders[0].distanceTo(shoulders[1])
  assert.ok(width>.165&&(t>53||width<=.174),'Shoulder spacing at '+t)
 }
}
// Only the torso moves out over the sill. The operator stays in the
// cabin and draws the controls back before the passengers come aboard.
const operator=hoistOperator(new T.Group())
const operatorPose=t=>{
 operator.update(t)
 return [operator.head,operator.control].map(part=>part.getWorldPosition(new T.Vector3()))
}
const [watching,pendant]=operatorPose(20.8)
assert.ok(operator.base.visible&&watching.x>.96&&pendant.x>1)
const [back,retracted]=operatorPose(59.8)
assert.ok(back.x<.72&&retracted.x<1&&back.z>watching.z+.18)
operatorPose(60)
assert.ok(!operator.base.visible)
assert.ok(operatorPose(20.8)[0].distanceTo(watching)<1e-6&&operator.base.visible)
// Aircraft rotation is applied after posing. It must not accumulate between
// cabin frames or survive a seek back to the winch.
poseRescuer(21,climber,casualty,actorPositions(21))
const firstHead=climber.head.getWorldPosition(new T.Vector3())
const bank=new T.Quaternion().setFromEuler(new T.Euler(-.04,-.35,.067,'YXZ'))
for(let i=0;i<80;i++){
 const t=65+i/60
 poseRescuer(t,climber,casualty,actorPositions(t))
 climber.root.quaternion.premultiply(bank)
 const vertical=climber.root.up.clone().applyQuaternion(climber.root.quaternion)
 assert.ok(vertical.distanceTo(climber.root.up.clone().applyQuaternion(bank))<1e-6,'Cabin rotation accumulated')
}
poseRescuer(21,climber,casualty,actorPositions(21))
assert.ok(climber.head.getWorldPosition(new T.Vector3()).distanceTo(firstHead)<1e-6,'Replay tilted the rescuer')
// Use the full head and arm rigs without the browser-only phone screen.
const witnesses=[climber,casualty]
function reaction(t){
 poseFriends(t,...witnesses,actorPositions(t).friend)
 return witnesses.map(p=>p.head.getWorldPosition(new T.Vector3()))
}
const steady=reaction(7),startled=reaction(7.43)
assert.ok(steady[0].z-startled[0].z>.2,'Caller recoils')
assert.ok(steady[1].z-startled[1].z<.18,'Companion reacts a moment later')
for(const t of [7.2,7.56,8.1,8.33,9.34]){
 const heads=reaction(t)
 const {eye,target,fov,wide}=shot(t)
 for(const aspect of [.46,1.11,1.78]){
  const half=Math.tan(fov*Math.PI/360)*Math.max(1,wide/aspect)
  const camera=new T.PerspectiveCamera(Math.atan(half)*360/Math.PI,aspect,.026,270)
  camera.position.copy(eye);camera.lookAt(target);camera.updateMatrixWorld()
  for(const head of heads){
   const q=head.clone().project(camera)
   assert.ok(Math.abs(q.x)<.88&&Math.abs(q.y)<.79,'Witness framed at '+t)
  }
 }
}
reaction(8.1)
const looks=witnesses.map(p=>p.head.getWorldDirection(new T.Vector3()))
assert.ok(looks[0].x<-.76&&looks[1].x>.76,'Friends turn toward each other')
// Keep a visible but restrained tremor. Measure total travel in metres
// so a motionless grip and repeated large shakes both fail.
for(const [actor,side,start,end,min,max] of [[casualty,0,8.35,9.35,.08,.17],[climber,1,9.36,11.31,.035,.09]]){
 let previous,travel=0
 for(let i=0;i<=(end-start)*60;i++){
  reaction(start+i/60)
  const grip=actor.arms[side].hand.position
  if(previous)travel+=grip.distanceTo(previous)
  previous=grip.clone()
 }
 assert.ok(travel>min&&travel<max,'Witness tremor outside range at '+start+'s, travel '+travel)
}
reaction(61)
assert.ok(reaction(7.43)[0].distanceTo(startled[0])<1e-6,'Recoil after seek')
const site=new T.Scene(),update=iceField(site,new T.Texture())
for(const t of [8,19,24,33,54,61,66,74,24]){
 const {air}=actorPositions(t)
 update(t,air)
 for(const name of ['Powder veil','Spindrift']){
  const plume=site.getObjectByName(name)
  assert.equal(plume.visible,[19,24,54,61,66].includes(t),'Rotor wash at '+t)
  const {clock,hub,strength}=plume.material.uniforms
  assert.equal(clock.value,t)
  if(plume.visible){
   assert.ok(strength.value>.8)
   assert.ok(hub.value.equals(new T.Vector3(air.x,0,air.z)))
  }
 }
}
const ray=new T.Raycaster(new T.Vector3(0,2,-.45),new T.Vector3(0,-1,0))
// Check binding contact against the triangles rendered under the glide.
const approach=site.children[0]
for(let i=0;i<40;i++){
 const t=i/10
 poseCasualty(t,casualty,actorPositions(t).guest)
 for(const ski of casualty.skis){
  const point=ski.getWorldPosition(new T.Vector3())
  ray.ray.origin.set(point.x,2,point.z)
  const hit=ray.intersectObject(approach)[0]
  assert.ok(hit&&Math.abs(hit.point.y-point.y)<.009,'Ski above snow at '+t)
 }
}
ray.ray.origin.z=-.45
function bridgeHeight(t,x=0){
 ray.ray.origin.x=x
 const {air}=actorPositions(t)
 update(t,air);site.updateMatrixWorld()
 return ray.intersectObjects(site.children.filter(b=>b.visible&&!b.isInstancedMesh))[0].point.y
}
assert.ok(Math.abs(bridgeHeight(breakTime-.5))<.01)
assert.ok(bridgeHeight(breakTime+2)<-8)
for(const x of [-1.94,1.94]){
 assert.ok(Math.abs(bridgeHeight(breakTime+2,x))<.01,'Snow margin should remain')
}
assert.ok(Math.abs(bridgeHeight(0))<.01,'Replay restores the bridge')
// The rounded margins meet both snow banks without cracks. The top
// must stay upward-facing until the overhang curls underneath.
const lips=site.children.filter(o=>o.name==='Wind lip')
assert.equal(lips.length,2)
for(const [i,lip] of lips.entries()){
 const {index,attributes:{position}}=lip.geometry
 const point=k=>new T.Vector3().fromBufferAttribute(position,k)
 for(let row=0;row<2;row++){
  const bank=site.children[row*2].geometry.attributes.position
  for(let col=0;col<=12;col++){
   const p=point(row*36*19+col)
   const q=new T.Vector3().fromBufferAttribute(bank,112+(i?1:-1)*(13+col))
   assert.ok(p.distanceTo(q)<1e-5,'Gap between bank and wind lip')
  }
 }
 for(let k=0;k<index.count;k+=3){
  const tri=[index.getX(k),index.getX(k+1),index.getX(k+2)]
  if(tri.some(j=>j%19>12))continue
  assert.ok(new T.Triangle(...tri.map(point)).getNormal(new T.Vector3()).y>.05,'Fold in the snow')
 }
}
const cap=site.children.filter(b=>b.material?.defines?.SNOW_CAP)
update(breakTime+.4,actorPositions(breakTime+.4).air)
assert.equal(cap.filter(b=>b.position.y<-.1).length,3)
update(0,actorPositions(0).air)
assert.ok(cap.every(b=>b.visible&&b.position.y===0))
assert.ok(actorPositions(breakTime).guest.y===0)
assert.ok(actorPositions(6.5).guest.y<-8)
assert.ok(actorPositions(20).crew.y>8)
assert.equal(actorPositions(27).crew.y,0)
assert.ok(actorPositions(39).crew.y<-4)
for(let i=0;i<=rescueFilm.duration*20;i++){
 const t=i/20,cast=actorPositions(t),{guest,crew,air}=cast
 const {eye,target,fov}=shot(t,cast)
 assert.ok(eye.distanceTo(target)>.5&&fov>=(t<90?20:12)&&fov<80)
 if(t>0&&t<68){
  const prev=actorPositions(t-.05)
  for(const key of ['crew','guest','air'])assert.ok(prev[key].distanceTo(cast[key])<.7,key+' jumps at '+t)
 }
 if(t>=47&&t<=60){
  assert.ok(Math.abs(crew.y-guest.y)<.02)
  assert.ok(crew.distanceTo(guest)>.53&&crew.distanceTo(guest)<.60)
 }
 if(t>=57&&t<59.8)for(const p of [crew,guest])assert.ok(p.x-air.x>1.65,'Skid clearance')
 // Once the pair reach the sill, look down at the caller, then keep
 // the solid side of the fuselage between the lens and both passengers.
 if(t>=59.9&&t<62){
  const forward=target.clone().sub(eye).normalize()
  assert.ok(target.distanceTo(cast.friend)<1.6)
  for(const p of [crew,guest])assert.ok(p.clone().sub(eye).dot(forward)<0,'Transfer visible behind caller')
 }
 if(t>=62&&t<64.7){
  assert.ok(eye.x<air.x-5,'Boarding side exposed')
  for(const p of [crew,guest]){
   const torso=p.clone().add(new T.Vector3(0,.68,0))
   const hit=eye.clone().lerp(torso,(air.x-.72-eye.x)/(torso.x-eye.x)).sub(air)
   assert.ok(Math.abs(hit.y)<.72&&Math.abs(hit.z)<1.5,'Passenger visible past the cabin')
  }
 }
 if(t>=64.7&&t<cabinClosed)assert.ok(eye.x>air.x,'Closing door hidden')
 if(t>=64.6&&t<65.4)for(const p of [crew,guest]){
  const local=p.clone().sub(air)
  assert.ok(Math.abs(local.x)<.45&&local.y>-.66&&local.z>-.96&&local.z<.4,'Both inside before departure')
 }
 const mix={wind:{},ice:{}}
 rescueMix(mix,t)
 assert.ok(mix.slide.gain>=0&&mix.slide.gain<=.27)
 if(t<=64.7||t>=cabinClosed)assert.equal(mix.slide.gain,0)
 if(t===65.5)assert.ok(mix.slide.gain>.2)
 assert.ok(mix.rotor.gain>=0&&mix.rotor.gain<1&&mix.rotor.cutoff>0)
}
for(const rate of [.5,1,1.5,2]){
 const pulse=rescueCue(7.4),heart=pulse.samples(24000,rate)
 assert.equal(pulse.end,callStart)
 assert.equal(rescueCue(pulse.end).samples,callSamples)
 assert.ok(heart.every(x=>Number.isFinite(x)&&Math.abs(x)<1))
 for(const time of [.126,.751,1.314,1.835]){
  const at=Math.round(time*24000/rate)
  assert.ok(heart.subarray(at,at+1250).some(x=>Math.abs(x)>.42),'Heartbeat missing')
 }
 // Each cue starts with its own hand, bites, cuts, seats and dies
 // away before the other crank moves. Check all film speeds.
 for(const side of [-1,1]){
  const start=screwStart(side),cue=rescueCue(start)
  assert.equal(rescueCue(start-.01),undefined)
  assert.equal(rescueCue(start+screwDuration),cue)
  assert.equal(rescueCue(cue.end),undefined)
  assert.equal(Math.sign(cue.pan),side)
  const hz=24000,p=cue.samples(hz,rate)
  assert.ok(Math.abs(p.length/hz*rate-(cue.end-start))<.0001)
  assert.equal(Math.abs(p.at(-1)),0)
  assert.ok(p.every(x=>Number.isFinite(x)&&Math.abs(x)<=1))
  for(const [from,to] of [[0,.05],[.2,1.05],[screwDuration,screwDuration+.05]]){
   const section=p.slice(from*hz/rate,to*hz/rate)
   const level=cue.gain*Math.sqrt(section.reduce((sum,x)=>sum+x*x,0)/section.length)
   assert.ok(level>.015&&level<.09,'Ice screw missing or too loud')
  }
 }
 // Compare the energy at each keypad frequency with the expected pair.
 const hz=24000,samples=callSamples(hz,rate)
 assert.equal(samples.length,Math.ceil((callEnd-callStart)*hz/rate))
 function amplitude(start,freq){
  let x=0,y=0
  const n=Math.floor(.10*hz/rate),offset=Math.floor(start*hz/rate)
  for(let i=0;i<n;i++){
   const a=2*Math.PI*freq*i/hz
   x+=samples[offset+i]*Math.cos(a);y+=samples[offset+i]*Math.sin(a)
  }
  return 2*Math.hypot(x,y)/n
 }
 for(const [i,tone] of [1209,1209,1336].entries()){
  const start=.26*i+.025
  assert.ok(amplitude(start,697)>.35&&amplitude(start,tone)>.4,'Wrong digit in 112')
  assert.ok(amplitude(start,tone===1209?1336:1209)<.04)
  assert.equal(samples[Math.floor((start+.17)*hz/rate)],0)
 }
 assert.ok(amplitude(1.34,440)>.6,'No ringback after dialing')
 for(const dt of [1/60,.14]){
  let hits=0
  for(let t=64;t<68;t+=rate*dt)if(doorCloses(t,t+rate*dt))hits++
  assert.equal(hits,1,'One slam as the door closes')
 }
}
assert.ok(!doorCloses(cabinClosed,cabinClosed)&&!doorCloses(67,65)&&!doorCloses(67,67.1))
// Exercise the film clock against the independent Web Audio clock,
// including a slow display, a mid-sample seek and cancelling a queued hit.
for(const rate of [.5,1,1.5,2]){
 const clock={currentTime:0},hits=[]
 const gain={setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){},setTargetAtTime(){}}
 function voice(file){
  const hit={file}
  const src={playbackRate:{},start(at,offset,duration){
   hits.push(Object.assign(hit,{at,offset,duration,speed:src.playbackRate.value}))
  },stop(){hit.stopped=true}}
  return {src,gain,pan:{},tone:{}}
 }
 const update=rescueFoley(clock,voice,async name=>name)
 for(let tick=0;tick<67*10/rate;tick++){
  clock.currentTime=tick/10
  update(clock.currentTime*rate,rate)
  await Promise.resolve()
 }
 const byFile=name=>hits.filter(h=>h.file===name)
 const [fall]=byFile('collapse')
 assert.equal(byFile('collapse').length,1)
 assert.ok(Math.abs((fall.at+.65/fall.speed)*rate-4.8)<.001,'Collapse attack on bridge failure')
 const steps=byFile('contacts').filter(h=>h.at*rate>32&&h.at*rate<35)
 assert.equal(steps.length,5)
 steps.forEach((s,i)=>assert.ok(Math.abs(s.at*rate-(32.54+i*.58))<.001))
 assert.equal(byFile('kit').filter(h=>h.offset>=6.5&&h.offset<10.5).length,3)
 for(const h of hits)assert.ok(h.duration>0&&h.offset>=0&&!h.stopped)
 update(5.2,rate)
 assert.ok(Math.abs(byFile('collapse').at(-1).offset-1.05)<.001)
 update()
 assert.ok(byFile('collapse').at(-1).stopped)
 update(32.54-.1*rate,rate)
 const queued=hits.at(-1)
 assert.ok(queued.file==='contacts'&&queued.at>clock.currentTime)
 update(68,rate)
 assert.ok(queued.stopped)
}
function perspective(time){
 const mix={wind:{},ice:{}}
 rescueMix(mix,time)
 return mix
}
assert.ok(perspective(19.8).winch.gain>perspective(23.8).winch.gain)
assert.ok(perspective(41).rotor.cutoff<perspective(45.5).rotor.cutoff)
assert.ok(perspective(48).wind.gain<perspective(51).wind.gain*.1)
assert.ok(perspective(76).rotor.speed>perspective(85).rotor.speed)
assert.equal(perspective(97.5).rotor.gain,0)
assert.ok(perspective(97.5).rotorReturn.gain>0)
assert.equal(perspective(99).rotorReturn.gain,0)
console.log('Rescue Foley, timing, seek, cancellation and perspective passed')
// The same overhead should let the viewer compare the fall, the
// descent and the lift with no change in orientation or magnification.
for(const t of [4.65,5.8,7.19,37.95,39.99,50.31,52.59])assert.deepEqual(shot(t),shot(4.8))
for(const aspect of [.46,1.11,1.78,2.4]){
 for(const t of [0,3.19,4.81,5.5,6.6,12.5,14.95,15,18.99,22.51,24.45,25.49,34.96,36.03,38.2,40,41,42,43.3,47,48,50.29,50.31,51.9,52.59,52.61,53.99,54,58.6,62.2,64.6,66.4,67.99,68]){
  const cast=actorPositions(t),{eye,target,fov,wide}=shot(t,cast)
  const half=Math.tan(fov*Math.PI/360)*Math.max(1,wide/aspect)
  const camera=new T.PerspectiveCamera(Math.min(92,Math.atan(half)*360/Math.PI),aspect,.026,270)
  camera.position.copy(eye);camera.lookAt(target);camera.updateMatrixWorld()
  const check=(point,what)=>{
   const q=point.clone().project(camera)
   assert.ok(q.z<1&&Math.abs(q.x)<.94&&q.y>-.7&&q.y<.92,what+' outside frame at '+t+' / '+aspect+' '+q.toArray())
  }
  poseCasualty(t,casualty,cast.guest)
  poseRescuer(t,climber,casualty,cast)
  if(t<7.2||t>=38&&t<59)check(casualty.head.getWorldPosition(new T.Vector3()),'Skier')
  if(t>=22.5&&t<59)check(climber.head.getWorldPosition(new T.Vector3()),'Rescuer')
  if(t>=22.5&&t<37||t>=52.6&&t<54)for(const boot of climber.boots)check(boot.getWorldPosition(new T.Vector3()),'Boot')
  if(t>=12.5&&t<19||t>=54)check(cast.air,'Helicopter')
  if(t>=66.4){
   const yaw=-2.47*T.MathUtils.smoothstep(t,65,68)
   const nose=cast.air.clone().add(new T.Vector3(Math.sin(yaw),0,Math.cos(yaw)))
   assert.ok(nose.project(camera).x<cast.air.clone().project(camera).x,'Direction reversed at departure')
  }
 }
}
const finalView=shot(99)
for(let t=77.2;t<99;t+=.1){
 const frame=shot(t)
 for(const key of ['eye','target'])assert.ok(frame[key].distanceTo(finalView[key])<1e-7,'Camera moved after settling')
 assert.equal(frame.fov,finalView.fov)
 assert.equal(frame.wide,finalView.wide)
 const camera=new T.PerspectiveCamera(frame.fov,frame.wide,.1,10000)
 camera.position.copy(frame.eye);camera.lookAt(frame.target);camera.updateMatrixWorld()
 const ndc=actorPositions(t).air.project(camera)
 assert.ok(Math.abs(ndc.x)<.94&&Math.abs(ndc.y)<.8,'Aircraft left the shot at '+t)
}
const end={wind:{},ice:{}}
rescueMix(end,rescueFilm.duration)
assert.equal(end.rotor.gain,0)
console.log('Rescue bridge, replay, continuous poses, tandem lift, cabin clearance, camera, language, 112 dialing, ice screws, door slam and rotor fade passed')
