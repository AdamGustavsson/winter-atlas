import assert from 'node:assert/strict'
import * as T from 'three'
import {avalancheFilm,avalancheProfile,approachBoot,fineSweep,digBoot,descent,poseSkier,position,reaction,rescueMotion,shot} from '../avalanche.js'
import {snowfield,snowAt,front,release,looseSnow,atScoop,atProbe,atHead,atChest} from '../avalancheSnow.js'
import {probe,stroke,depth,probeLock,shovelLock,shovelTeam,digYaw,motion,cycle,bite,toss} from '../avalancheGear.js'
import {avalancheMix,shovelCues,firstBreath,avalancheEffects,rescueTrack} from '../avalancheAudio.js'
import {person} from '../rescueCast.js'
import {avalancheSki} from '../avalancheSki.js'
import {french} from '../i18n.js'

assert.equal(avalancheProfile.length,120)
for(const [,label] of avalancheFilm.stages)assert.notEqual(french(label),label)
// Compare incremental normals with a full Three.js rebuild, including
// backwards seeks across the moving front and each excavation stage.
{
 const scene=new T.Scene(),update=snowfield(scene)
 const g=scene.children[0].geometry,{position,color,normal}=g.attributes
 const ref=new T.BufferGeometry().setIndex(g.index).setAttribute('position',position)
 const bytes=a=>Buffer.from(a.array.buffer)
 function check(t){
  update(t)
  ref.computeVertexNormals()
  assert.ok(bytes(normal).equals(bytes(ref.attributes.normal)),'Snow normals at '+t)
 }
 for(const t of [0,4.1,7.3,7.34,11.8,14,atScoop,atProbe])check(t)
 const trench=[position,color,normal].map(a=>Buffer.from(bytes(a)))
 const versions=[position.version,normal.version]
 update(52,[{x:.71,z:1.55,shade:.4}])
 assert.ok(!bytes(color).equals(trench[1]),'Contact shadow')
 update(53)
 assert.ok(bytes(color).equals(trench[1]),'Restore snow after contact')
 assert.deepEqual([position.version,normal.version],versions,'Foot shadows must not rebuild geometry')
 for(const t of [atHead,56.2,56.3,57.4,atChest,56.3,3.8,52])check(t)
 for(const [i,a] of [position,color,normal].entries())assert.ok(bytes(a).equals(trench[i]),'Seek restores trench')
}
// Sample across the fall line and the two flanks of the starting zone.
for(let x=-10;x<=10;x+=.5)for(let z=-62;z<=-36;z++){
 const angle=Math.atan((snowAt(x,z-1,2)-snowAt(x,z+1,2))/2)*180/Math.PI
 assert.ok(Math.abs(angle-35)<.5,'Starting slope deviates from 35°')
 assert.equal(snowAt(x,z,release),snowAt(x,z,0))
}
for(let t=release;t<=6;t+=1/24){
 for(let x=-12;x<=12;x+=.5)for(let z=front(t);z<-18;z+=.5)
  assert.equal(snowAt(x,z,t),snowAt(x,z,0),'Cut appeared ahead of the snow')
}
assert.ok(snowAt(0,-54,5.5)<snowAt(0,-54,0)-.8,'Released slab leaves a crown')
assert.ok(front(5.5)<descent(5.5).z&&front(7.5)>descent(7.5).z)
assert.ok(snowAt(0,0,14)-snowAt(0,0,0)>1)
assert.ok(descent(14).equals(descent(67)),'The same skier stays under the deposit')
const skier=person(new T.Scene(),{coat:0,helmet:0,pack:0,lens:0},{lowCollar:true})
// Sample the running edges, boot stagger and weight transfer in both
// directions. The actors must reach the same poses after a chapter seek.
for(const i of [undefined,0,1]){
 const searching=i!==undefined,start=searching?14:0,end=searching?20.5:5.75
 const hips=[],stagger=[]
 for(let frame=start*60;frame<=end*60;frame++){
  const t=frame/60,at=searching?position(t,i):descent(t)
  const {hip,feet,hands,poles,torso,yaw}=avalancheSki(t,at,i)
  const world=p=>p.applyAxisAngle(new T.Vector3(0,1,0),yaw).add(at)
  const gap=p=>p.y-snowAt(p.x,p.z,t)
  hips.push(hip.x)
  stagger.push(feet[1].base.z-feet[-1].base.z)
  for(const s of [-1,1]){
   const {base,rotation,ankle}=feet[s]
   let low=Infinity
   for(const x of [-.054,.054])for(let n=-6;n<=6;n++){
    const p=new T.Vector3(x,0,n*.09).applyQuaternion(rotation).add(base)
    low=Math.min(low,gap(world(p)))
   }
   assert.ok(Math.abs(low)<(searching?.025:.006),'Edge contact at '+t)
   const shoulder=new T.Vector3(s*.192,.44,0).applyQuaternion(torso).add(hip)
   const wrist=hands[s].clone().add(new T.Vector3(s*.016,-.013,-.042))
   assert.ok(shoulder.distanceTo(wrist)<.618,'Overextended arm at '+t)
   assert.ok(hip.clone().add(new T.Vector3(.1*s,0,0)).distanceTo(ankle)<.84)
   if(!searching){
    const tip=world(hands[s].clone().addScaledVector(poles[s],-1.1))
    assert.ok(gap(tip)>-.02&&gap(tip)<.55,'Pole clearance at '+t)
   }
  }
 }
 const shift=searching?.1:.4
 assert.ok(Math.min(...hips)<-shift&&Math.max(...hips)>shift,'Weight changes sides')
 assert.ok(Math.min(...stagger)<-.04&&Math.max(...stagger)>.04,'Inside ski leads')
}
let previousTip
for(let n=0;n<380;n++){
 const t=n/60
 poseSkier(skier,t,descent(t))
 const tip=skier.boots[0].localToWorld(new T.Vector3(0,0,.8))
 if(previousTip)assert.ok(tip.distanceTo(previousTip)<.22,'Discontinuity into the fall at '+t)
 previousTip=tip
}
poseSkier(skier,2.3,descent(2.3))
const turning=skier.head.getWorldPosition(new T.Vector3())
function sitUp(t){
 poseSkier(skier,t,descent(t))
 return {head:skier.head.getWorldPosition(new T.Vector3()),look:skier.head.getWorldDirection(new T.Vector3()),
  heels:skier.boots.map(boot=>boot.getWorldPosition(new T.Vector3()))}
}
const lying=sitUp(61.5),seated=sitUp(67)
assert.ok(seated.head.y-lying.head.y>.57,'The skier sits up')
for(let n=0;n<2;n++)assert.ok(lying.heels[n].equals(seated.heels[n]),'Legs stay in place')
assert.ok(sitUp(65.04).look.z<-.25&&sitUp(65.48).look.z>.3&&sitUp(65.89).look.z<-.1,'Head turns both ways')
assert.ok(sitUp(61.5).head.equals(lying.head),'Rewind restores the supine pose')
poseSkier(skier,2.3,descent(2.3))
assert.ok(skier.head.getWorldPosition(new T.Vector3()).distanceTo(turning)<1e-8,'Repeatable carve')
// The companions turn toward each other, then one signals and the
// other calls. Check the rendered limbs as well as the hand targets.
const watcher=person(new T.Scene(),{coat:0,helmet:0,pack:0,lens:0},{rescuer:true,woman:true})
watcher.root.rotation.y=-Math.PI/2
for(const i of [0,1]){
 for(let n=0;n<204;n++){
  const t=10.6+n/60,pose=reaction(t,i)
  watcher.pose(t,{skis:true,bank:-.104,...pose})
  watcher.root.updateMatrixWorld(true)
  for(const limb of watcher.root.children)assert.ok(limb.matrixWorld.elements.every(Number.isFinite),'Invalid reaction pose at '+t)
  if(t>12&&t<12.2){
   const gaze=watcher.head.getWorldDirection(new T.Vector3())
   assert.ok(gaze.x*(i?-1:1)>.86,'Companions exchange a glance')
  }
  assert.equal(pose.calling,i===1&&t>=12.33)
 }
}
assert.ok(reaction(13,0).hands(-1).x>.4,'Signal downhill')
assert.ok(position(14,1).x-position(14,0).x>16)
assert.ok(position(22,0).length()<3)
for(let n=0;n<48;n++){
 const t=22+n/24
 const moving=[-1,1].filter(s=>{
  const boot=approachBoot(t,s)
  const lift=boot.y-snowAt(boot.x,boot.z,t)+.037
  assert.ok(lift>=-1e-6&&lift<.04,'Low boot clearance')
  return boot.distanceTo(approachBoot(t+1/24,s))>1e-6
 })
 assert.ok(moving.length<=1,'One boot stays planted')
}
for(const s of [-1,1])assert.ok(Math.abs(approachBoot(24,s).z+1.012)<1e-6)
const anchor=position(24,0)
for(let frame=24*60;frame<31*60;frame++){
 const t=frame/60
 assert.ok(anchor.equals(position(t,0)),'Kneeling rescuer slid during the fine search')
 const {x,y,z}=fineSweep(t)
 assert.ok(Math.abs(y-snowAt(x,z,t)-.072)<1e-6,'Keep receiver low')
}
assert.ok(fineSweep(24.67).z<-.17&&fineSweep(25.9).z>.1)
assert.ok(fineSweep(27.56).x<-.3&&fineSweep(29.13).x>.3)
assert.ok(Math.hypot(fineSweep(30.2).x,fineSweep(30.2).z)<.001)

// During each cut both boots are planted. Only one can advance during
// the recovery, even though the body travels between the two soles.
for(const i of [0,1]){
 for(let frame=41*60;frame<55*60;frame++){
  const t=frame/60
  const moving=[-1,1].filter(s=>{
   const a=digBoot(t,i,s),b=digBoot(t+1/60,i,s)
   if(Math.hypot(b.x-a.x,b.z-a.z)<1e-6)return false
   assert.ok(a.y>0||b.y>0,'Sliding boot at '+t)
   assert.ok(stroke(t,i).f>.64,'Step during a shovel cut')
   return true
  })
  assert.ok(moving.length<=1,'Both rescuers need a planted foot at '+t)
 }
 for(const s of [-1,1]){
  const start=digBoot(41,i,s),end=digBoot(55,i,s)
  assert.ok(Math.abs(start.z-end.z-1.07)<.001,'Advance along the trench')
 }
}
const wall=Array.from({length:15},(_,j)=>snowAt(-1.18,.45+j*.035,54))
assert.ok(Math.max(...wall)-Math.min(...wall)>.35,'Broken bank profile')
for(const i of [0,1]){
 for(const s of [-1,1]){
  const {x,z}=digBoot(50.4,i,s)
  assert.ok(Math.abs(snowAt(x,z,50.4)-snowAt(x,z,54))<.01,'Support under the planted boot')
 }
 for(let n=0;n<10;n++){
  const t=41+cycle*(n+.26+i*.43)
  const {tip,dir}=motion(t,i,position(t,i))
  if(n>=6)assert.ok(tip.x*(i?-1:1)>.25&&Math.hypot(tip.x,tip.z)<.65,'Blades straddle the probe')
  const cut=snowAt(tip.x,tip.z,t)-tip.y
  assert.ok(cut>0&&cut<.08,'Blade should bite into the surface')
  // During pickup the intact lip must obscure the scoop from the lens.
  const {eye}=shot(t)
  const scoop=tip.clone().addScaledVector(dir,.1)
  let cover=0
  for(let u=.05;u<1;u+=.02){
   const q=scoop.clone().lerp(eye,u)
   cover=Math.max(cover,snowAt(q.x,q.z,t)-q.y)
  }
  assert.ok(cover>.08,'Exposed pickup at '+t)
 }
}
const scene=new T.Scene(),plant=probe(scene),shaft=scene.children[0]
// Pose the actual working hands and check the rendered braid in its
// local frame against both padded sleeves, including the raised elbows.
const animate=rescueMotion(watcher,0,shovelTeam(scene,0,position,watcher.packedShovel),()=>{})
const braid=watcher.root.getObjectByName('braid'),hair=braid.geometry.attributes.position
const sleeves=['sleeve-1','forearm-1','sleeve1','forearm1'].map(name=>watcher.root.getObjectByName(name))
const local=new T.Matrix4(),axis=new T.Line3(),strand=new T.Vector3(),nearest=new T.Vector3()
for(let frame=0;frame<=67*60;frame++){
 const t=frame/60
 animate(t,position(t,0),plant(t))
 watcher.root.updateMatrixWorld(true)
 for(const segment of sleeves){
  local.copy(braid.matrixWorld).invert().multiply(segment.matrixWorld)
  axis.start.set(0,-.5,0).applyMatrix4(local)
  axis.end.set(0,.5,0).applyMatrix4(local)
  const radius=segment.geometry.parameters.radiusBottom+.004
  let gap=Infinity
  for(let n=0;n<hair.count;n++){
   strand.fromBufferAttribute(hair,n)
   axis.closestPointToPoint(strand,true,nearest)
   gap=Math.min(gap,strand.distanceToSquared(nearest))
  }
  assert.ok(gap>radius**2,'Braid intersects '+segment.name+' at '+t)
 }
 if(frame===36*60+17){
  const gaze=watcher.head.getWorldDirection(nearest)
  assert.ok(gaze.x>.7,'Look to partner on strike')
  const head=watcher.head.getWorldPosition(new T.Vector3())
  const lens=shot(t).eye.sub(head)
  const partner=position(t,1).add(new T.Vector3(0,1.4,0)).sub(head)
  assert.ok(gaze.angleTo(partner)<.25&&gaze.angleTo(lens)>Math.PI/4,'Look across to partner, away from lens')
 }
}
// Follow the padded sleeves through probe withdrawal, the return of
// the open glove and the skier's sit-up. Check between joints too.
{
 const helper=person(scene,{coat:0,helmet:0,pack:0,lens:0},{rescuer:true})
 const assist=rescueMotion(helper,1,shovelTeam(scene,1,position,helper.packedShovel),()=>{})
 function sleeve(p,s){
  p.root.updateMatrixWorld(true)
  return ['sleeve','forearm'].map(name=>{
   const limb=p.root.getObjectByName(name+s)
   const end=y=>limb.localToWorld(new T.Vector3(0,y,0))
   return new T.Line3(end(-.5),end(.5))
  })
 }
 function separate(a,b,t){
  for(const left of a)for(const right of b)for(let k=0;k<=16;k++){
   const q=left.at(k/16,new T.Vector3())
   assert.ok(right.closestPointToPoint(q,true,nearest).distanceTo(q)>.156,'Sleeve overlap at '+t)
  }
 }
 let previous
 for(let frame=58*60;frame<=67*60;frame++){
  const t=frame/60,grips=plant(t)
  animate(t,position(t,0),grips)
  assist(t,position(t,1),grips)
  const arm=sleeve(helper,-1)
  separate(arm,sleeve(watcher,1),t)
  if(t>=atChest){
   poseSkier(skier,t,descent(t))
   separate(arm,sleeve(skier,1),t)
   if(previous)assert.ok(arm[0].end.distanceTo(previous)<.065,'Elbow jump at '+t)
   previous=arm[0].end
  }
 }
}
function tip(t){
 plant(t)
 return shaft.localToWorld(new T.Vector3(0,-.045,0))
}
function folded(t){
 plant(t)
 return shaft.children.slice(0,6).some(part=>Math.abs(part.rotation.z)>.001)
}
assert.ok(folded(31)&&probeLock<=31.16,'Probe opens in a single flick')
for(const t of [probeLock,31.25,32,33,34.6,35.7])assert.ok(!folded(t),'Probe stays locked while aiming')
assert.ok(folded(31.03)&&!folded(probeLock),'Flick survives rewind')
assert.ok(tip(34.85).y>-.01)
const strike=tip(35.7)
assert.ok(Math.abs(strike.y+depth)<.01&&Math.hypot(strike.x,strike.z)<.04)
assert.ok(strike.equals(tip(59)),'Probe stays in place during the dig')
assert.ok(tip(60.34).y>0&&tip(61.5).x<-1.4,'Probe withdrawn and set aside')
assert.ok(tip(61.5).equals(tip(67)))
for(const i of [0,1]){
 const {packedShovel}=person(new T.Scene(),{coat:0,helmet:0,pack:0,lens:0},{rescuer:true})
 const stage=new T.Scene(),update=shovelTeam(stage,i,position,packedShovel),blade=stage.children[0]
 for(const t of [25,27.99,28,36.99,37,44,55,57,67,31,20,44]){
  update(t,position(t,i))
  assert.equal(packedShovel.visible,t<(i?28:37),'Backpack shovel at '+t)
  assert.equal(blade.visible,!packedShovel.visible,'Exactly one shovel per rescuer at '+t)
 }
 if(!i){
  const grips=t=>update(t,position(t,i))
  const [top,lower]=grips(shovelLock-.25)
  const [handle,shaft]=grips(shovelLock)
  assert.ok(Math.abs(top.distanceTo(lower)-.198)<1e-6,'Compact before the pull')
  assert.ok(handle.y-top.y>.09&&lower.y-shaft.y>.04,'Gloves pull apart')
  for(const t of [shovelLock,shovelLock+.1,40,41]){
   const [a,b]=grips(t)
   assert.ok(Math.abs(a.distanceTo(b)-.396)<1e-6,'Handle stays locked after recoil')
  }
 }
 for(let frame=41*60;frame<=55*60;frame++){
  const t=frame/60,at=position(t,i),side=i?-1:1
  const [handle,shaft]=update(t,at)
  // Express both grips relative to the inward-facing torso.
  for(const grip of [handle,shaft])grip.sub(at).applyAxisAngle(new T.Vector3(0,1,0),Math.PI-digYaw(t,i))
  assert.ok(handle.x*side<0&&shaft.x*side>0,'Shovel grips crossed at '+t)
  assert.ok(handle.z<-.32&&shaft.z<-.32,'Keep both hands in front of the chest')
  assert.ok(Math.abs(handle.distanceTo(shaft)-.396)<1e-6,'Hand slipped on the shaft')
 }
 // Compare the rendered clumps to the direction of the last part of
 // the swing, including both the narrow and wide ends of the trench.
 const snow=stage.children[1],matrix=new T.Matrix4()
 function loadCenter(t){
  update(t,position(t,i))
  const center=new T.Vector3()
  for(let j=0;j<snow.count;j++){
   snow.getMatrixAt(j,matrix)
   center.add(new T.Vector3().setFromMatrixPosition(matrix))
  }
  return center.divideScalar(snow.count)
 }
 for(let n=0;n<10;n++){
  const contact=41+cycle*(n+.43*i+bite)
  update(contact-.01,position(contact-.01,i))
  assert.ok(!snow.visible,'Empty blade before contact')
  update(contact+.001,position(contact+.001,i))
  assert.ok(snow.visible)
  for(let j=0;j<snow.count;j++){
   snow.getMatrixAt(j,matrix)
   const {x,y,z}=new T.Vector3().setFromMatrixPosition(matrix)
   assert.ok(y+matrix.getMaxScaleOnAxis()<snowAt(x,z,contact+.001),'Load starts beneath the snow')
  }
  const t=41+cycle*(n+.43*i+toss)
  const bladeAt=u=>motion(u,i,position(u,i)).tip
  const heading=bladeAt(t).sub(bladeAt(t-.07)).setY(0).normalize()
  const flight=loadCenter(t+.16).sub(loadCenter(t+.04))
  assert.ok(flight.y>0&&flight.x*(i?-1:1)>.18,'Load clears the outside lip')
  assert.ok(heading.dot(flight.setY(0).normalize())>.98,'Snow follows the blade at '+t)
 }
 update(67,position(67,i))
 const {x,y,z}=blade.position
 assert.ok(z>1.5&&Math.abs(y-snowAt(x,z,67))<.06,'Blade rests on snow away from the skier')
 assert.ok(Math.abs(new T.Vector3(0,1,0).applyQuaternion(blade.quaternion).y)<.25,'Shovel laid flat')
 update(20,position(20,i))
 assert.ok(!blade.visible)
}
// Ten cuts and ten softer landings for each of the two diggers.
for(const dt of [.5/60,1/30,1.5/24,2/15,.32]){
 const cues=[[],[]]
 const play=(clip,rate,pan,level)=>cues[Number(pan>0)].push({clip,rate,level})
 for(let t=40;t<=57;t+=dt)shovelCues(t,t+dt,play)
 for(const stream of cues){
  assert.equal(stream.length,20)
  assert.equal(new Set(stream.map(e=>e.clip)).size,6)
  for(let n=0;n<20;n+=2){
   const cut=stream[n],fall=stream[n+1]
   assert.ok(cut.clip<3&&fall.clip>=3&&fall.level<cut.level)
  }
 }
}
for(const [a,b] of [[45,45],[55,41],[39,52]])shovelCues(a,b,()=>assert.fail('Cue on pause or seek'))
// The stereo track joins at film time, including late loads, half-speed
// playback, a rewind and resuming after the player was paused.
{
 const starts=[],stops=[]
 const ctx={
  currentTime:0,
  createBufferSource:()=>({playbackRate:{},connect(){return this},
   start(now,offset){starts.push([offset,this.playbackRate.value])},stop(){stops.push(true)}}),
  createGain:()=>({gain:{setValueAtTime(){},linearRampToValueAtTime(){},setTargetAtTime(){}},connect(){}})
 }
 const play=rescueTrack(ctx,{},async key=>{
  assert.equal(key,'rescue')
  return {buffer:{duration:67}}
 })
 play(0)
 await Promise.resolve()
 play(.25)
 ctx.currentTime=1
 play(1.27)
 play(31,.5)
 ctx.currentTime=3
 play(32,.5)
 play(3)
 play()
 play(3)
 assert.deepEqual(starts,[[.25,1],[31,.5],[3,1],[3,1]])
 assert.equal(stops.length,3)
}
// A single inhalation, even across a dropped frame or a pause. A rewind
// stops the active recording and allows another pass through the cue.
{
 const starts=[],stops=[]
 const ctx={
  currentTime:0,
  createBufferSource:()=>({connect(){return this},start(){starts.push(ctx.currentTime)},stop(){stops.push(true)}}),
  createGain:()=>({gain:{},connect(){}})
 }
 const effect=avalancheEffects(ctx,{},async key=>key==='breath'?{buffer:{}}:null)
 function tick(t){ctx.currentTime=t;effect(t)}
 tick(56.4)
 await Promise.resolve()
 for(const t of [56.76,56.89,57.02,57.02])tick(t)
 assert.deepEqual(starts,[56.89])
 tick(56.5)
 assert.equal(stops.length,1)
 tick(56.82)
 tick(56.9)
 assert.deepEqual(starts,[56.89,56.9])
 const windAt=t=>{const mix={ice:{}};avalancheMix(mix,t);return mix.wind.gain}
 assert.ok(windAt(firstBreath)<windAt(55)*.3&&windAt(61)===windAt(55))
}
tip(23)
assert.ok(!shaft.visible&&strike.equals(tip(42)),'Probe survives a rewind')
assert.ok(snowAt(0,1.18,46)<-.3&&snowAt(0,0,46)>-.02,'Cut starts downhill')
// Before the sweep, the face is covered by the same surface as the
// rest of the trench. Only snow reached by the gloves can break free.
const pocket=new T.Scene(),brush=looseSnow(pocket),chips=pocket.children[0]
brush(56)
assert.ok(!chips.visible&&chips.count===0)
for(let dx=-.19;dx<=.19;dx+=.02)for(let z=-.18;z<=.18;z+=.02){
 const h=snowAt(.336+dx,z,atHead)
 assert.ok(h>-.46&&h<-.28,'Unbroken cover before contact')
 assert.equal(snowAt(.336+dx,z,56),h)
}
brush(56.5)
const peak=chips.count
assert.ok(chips.visible&&peak>0)
brush(56.7)
assert.ok(chips.count>0&&chips.count<peak)
brush(57.2)
assert.ok(!chips.visible)
brush(56.5)
assert.equal(chips.count,peak)
brush(56)
assert.equal(chips.count,0)
for(const [start,end] of [[40.5,atScoop],[atScoop,atProbe],[atProbe,atHead],[atHead,atChest],[atChest,67]]){
 for(let x=-1.5;x<=1.5;x+=.12)for(let z=-.6;z<1.6;z+=.12){
  const h=snowAt(x,z,start)
  const clearing=start===atHead&&Math.hypot((x-.336)*.96,z)<.26
  for(let t=start+.1;t<end;t+=.1){
   if(clearing)assert.ok(snowAt(x,z,t)<=snowAt(x,z,t-.1)+1e-8,'Snow returned during sweep')
   else assert.equal(snowAt(x,z,t),h,'Moving bank at '+t)
  }
 }
}
assert.ok(snowAt(.34,0,atHead-.01)>-.45&&snowAt(.34,0,57)<-.8,'Face uncovered by hand')
assert.ok(snowAt(0,0,57.6)>-.4&&snowAt(0,0,59.5)<-.8,'Chest follows the face')
assert.ok(snowAt(-.36,0,atChest)<-.8,'Free the waist so the skier can sit up')
for(const x of [-.78,-.92,-1.1,-1.22])for(const z of [-.15,.15]){
 const cover=snowAt(x,z,atHead)
 assert.ok(cover>-.32,'Knees and boots remain buried')
 for(const t of [atChest,61.4,64,67])assert.equal(snowAt(x,z,t),cover,'Keep the same snow over the legs')
}
assert.ok(snowAt(1.43,2.4,59)>snowAt(1.43,2.4,41)+.2,'Spoil builds below trench')
for(let n=0;n<=avalancheFilm.duration*24;n++){
 const t=n/24,{eye,target}=shot(t)
 if(t>=35.79&&t<atChest)assert.ok(Math.hypot(eye.x,eye.z-.055*eye.y)>.36,'Lens clips the planted probe at '+t)
 if(t>=29.67&&t<31){
  const partner=position(t,1)
  assert.ok(Math.hypot(eye.x-partner.x,eye.z-partner.z)>.8,'Rescuer blocks the search at '+t)
 }
 if(t>atChest+1/24){
  const before=shot(t-1/24)
  assert.ok(eye.distanceTo(before.eye)<.05&&target.distanceTo(before.target)<.02,'Jump during recovery at '+t)
 }
 assert.ok(eye.y>snowAt(eye.x,eye.z,t)+.15,'Camera below snow at '+t)
 assert.ok(eye.distanceTo(target)>.3)
 if(t>=41&&t<=55.15){
  const a=position(t,0),b=position(t,1)
  assert.ok(a.x>.65&&b.x<-.65&&a.z>.9&&b.z>.9)
  assert.ok(Math.abs(stroke(t,0).f-stroke(t,1).f)>.4)
 }
 const mix={ice:{}}
 avalancheMix(mix,t)
 for(const {gain} of Object.values(mix))assert.ok(gain>=0&&gain<=1)
}
console.log('Carving, ski contact, slope, moving avalanche front, burial, companion reaction, braid clearance, planted steps and trench footing, opposing shovel cuts, fixed banks, anchored beacon sweep, probe deployment, single shovels and snow trajectories, face-first excavation and seated recovery, replay, camera and audio passed')
