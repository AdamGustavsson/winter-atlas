import assert from 'node:assert/strict'
import * as T from 'three'
import {iceClimbFilm,iceClimbLabels,iceClimbProfile,iceClimbScene,iceShot} from '../iceClimb.js'
import {redirect,iceDepth,climbPose,partnerPose,impacts,ropePath,moves} from '../iceClimbMotion.js'
import {iceCues,iceClimbMix} from '../iceClimbAudio.js'
import {iceSite} from '../iceClimbFall.js'
import {skierKit} from '../skier.js'

const {duration,stages}=iceClimbFilm
assert.equal(iceClimbProfile.length,120)
assert.ok(iceClimbProfile.at(-1)-iceClimbProfile[0]>22)
for(const [,name] of stages)assert.ok(iceClimbLabels[name],name)
assert.equal(impacts.length,moves.length*3)
const site=iceSite((x,z)=>1405+.101*x-.21*z)
assert.ok(Math.abs(site.y-1405-.101*site.x+.21*site.z-.26)<1e-8)
const seen=new Set()
for(const hz of [15,30,60,144]){
 const events=[]
 for(let i=1;i<=duration*hz;i++)iceCues((i-1)/hz,i/hz,e=>events.push(e))
 assert.deepEqual(events.filter(e=>e.type==='axe'||e.type==='boot'),impacts)
 seen.add(events.length)
}
assert.equal(seen.size,1)
for(const [a,b] of [[1,1],[9,4],[12,64]])iceCues(a,b,()=>assert.fail('stale sound after a seek'))
const mix={ice:{gain:.2}}
iceClimbMix(mix,18.1)
assert.equal(mix.climbTime,18.1)
assert.ok(!Object.keys(mix).includes('climbTime'))
for(const e of impacts){
 const target=t=>{
  const side=climbPose(t).lifters.find(l=>l.s===e.side)
  return e.type==='axe'?side.hand.tip:side.foot.tip
 }
 assert.ok(target(e.time).distanceTo(e.point)<1e-7,'Strike aligns with scar and sound')
 assert.ok(target(e.time+.42).distanceTo(e.point)<1e-7,'Loaded tool stays planted')
 assert.ok(target(e.time-.14).distanceTo(e.point)>.035,'Approach to impact')
}
let previous,maxArm=0,maxLeg=0,minWall=10,minRope=10,frames=0
const closest=new T.Vector3(),segment=new T.Line3()
function ropeClear(points,part,radius){
 for(let j=1;j<points.length;j++){
  segment.set(points[j-1],points[j])
  const clearance=segment.closestPointToPoint(part,true,closest).distanceTo(part)-radius
  assert.ok(clearance>.006,'Rope must clear the climber')
  minRope=Math.min(minRope,clearance)
 }
}
for(let i=0;i<=duration*60;i++){
 const t=i/60,p=climbPose(t),b=partnerPose(t,p),shot=iceShot(t,p,b)
 const wall=iceDepth(shot.eye.x,shot.eye.y)-shot.eye.z
 assert.ok(wall>.61,'Shot behind the ice')
 minWall=Math.min(minWall,wall)
 if(previous&&p.section===previous.section){
  assert.ok(p.hip.distanceTo(previous.hip)<.024,'Continuous weight transfer')
  p.lifters.forEach((limb,k)=>{
   const prior=previous.lifters[k]
   assert.ok(limb.hand.grip.distanceTo(prior.hand.grip)<.044)
   assert.ok(limb.foot.tip.distanceTo(prior.foot.tip)<.052)
  })
 }
 previous=p
 const cords=[new T.CatmullRomCurve3(ropePath(p)).getPoints(48),[redirect.clone().add(new T.Vector3(0,-.026,0)),b.guide]]
 for(const line of cords)ropeClear(line,p.headAt,.147)
 for(const actor of [p,b])for(const {shoulder,socket,hand,foot,armBend,legBend} of actor.lifters){
  maxArm=Math.max(maxArm,shoulder.distanceTo(hand.grip))
  maxLeg=Math.max(maxLeg,socket.distanceTo(foot.ankle))
  const elbow=skierKit.joint(shoulder,hand.grip,.331,.346,armBend)
  const knee=skierKit.joint(socket,foot.ankle,.438,.433,legBend)
  assert.ok(Math.abs(elbow.distanceTo(hand.grip)-.346)<1e-6,'Forearm length')
  assert.ok(Math.abs(knee.distanceTo(foot.ankle)-.433)<1e-6,'Shin length')
  if(actor!==p)continue
  assert.ok(iceDepth(elbow.x,elbow.y)-elbow.z>.083)
  assert.ok(iceDepth(knee.x,knee.y)-knee.z>.098)
  for(const line of cords){
   ropeClear(line,hand.grip,.069)
   ropeClear(line,elbow,.083)
   ropeClear(line,hand.tip,.009)
  }
 }
 frames++
}
// Sample chapter cuts backwards as well as forwards. Verify no render
// settings leak into the atlas, including if the GPU rejects the draw.
const height=(x,z)=>1405+.13*(z+14212)
const film=iceClimbScene(height,undefined,true)
const camera=new T.PerspectiveCamera(45,390/844,.08,7500)
let drawCount
const renderer={autoClear:true,shadowMap:{enabled:false,type:T.BasicShadowMap},clearDepth(){},render(scene,lens){
 assert.ok(lens.fov>10&&lens.fov<=100)
 scene.updateMatrixWorld()
 drawCount=0
 scene.traverse(node=>{
  if(!node.isMesh)return
  assert.ok(node.matrixWorld.elements.every(Number.isFinite))
  const g=node.geometry
  drawCount+=g.drawRange.count===Infinity?g.index?.count??g.attributes.position.count:g.drawRange.count
  if(g.attributes.position.usage===T.DynamicDrawUsage)assert.ok(g.attributes.position.array.every(Number.isFinite))
 })
}}
function pose(t){
 const state=film.frameRescue(t,camera)
 film.render(renderer)
 assert.ok(renderer.autoClear&&!renderer.shadowMap.enabled&&renderer.shadowMap.type===T.BasicShadowMap)
 return [state,drawCount,...camera.position.toArray()]
}
const saved=[...stages.map(([time])=>time),duration].map(t=>[t,pose(t)])
for(const [t,value] of saved.reverse())assert.deepEqual(pose(t),value,'Repeatable chapter '+t)
renderer.render=()=>{throw Error('draw')}
assert.throws(()=>film.render(renderer),/draw/)
assert.ok(renderer.autoClear&&!renderer.shadowMap.enabled&&renderer.shadowMap.type===T.BasicShadowMap)
console.log({frames,impacts:impacts.length,cues:[...seen][0],maxArm,maxLeg,minWall,minRope})
