import assert from 'node:assert/strict'
import * as T from 'three'
import {skier} from '../skier.js'
import {freeRun} from '../freeride.js'
import {skiLens,grabPitch} from '../helmetGrab.js'

const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:any,apply:()=>any,set:()=>true})
globalThis.document={createElement:()=>any}
const u={mode:{value:new T.Vector3(1,0,0)},grain:{value:null}}
const cam=new T.PerspectiveCamera(82,360/780,.6,90000)
const v=(...args)=>new T.Vector3(...args)
const arm={air:{airborne:true,kick:1}}
assert.equal(skiLens(cam,arm,.6,true),0,'Reduced motion')
assert.equal(skiLens(cam,arm,.6),1)
assert.ok(cam.zoom<1&&cam.near<.6)
assert.equal(skiLens(cam,null,.6),0,'Switch to chase')
assert.equal(cam.zoom,1)
assert.equal(cam.near,.6)
skiLens(cam,{crash:{hard:true}},.6)
assert.equal(cam.near,.18,'Retain crash clearance')
cam.aspect=1280/800
assert.equal(skiLens(cam,arm,.6),0,'Keep desktop optics')
assert.equal(cam.near,.6)
assert.equal(cam.zoom,1)
assert.equal(grabPitch(cam,0,.49,.37),.37)
// Couloir Ouest in storm snow, 30.067 s. Approximate the nearest
// triangle by its tangent plane in local metres relative to the eye.
const contact=v(-.28681,-.09012,-.24942)
const face=new T.Plane().setFromNormalAndCoplanarPoint(contact.clone().negate().normalize(),contact)
const slopeAt=(x,z)=>(contact.lengthSq()-contact.x*x-contact.z*z)/contact.y
for(const [w,h] of [[844,390],[390,844],[1920,1080],[2560,1080],[5120,1440]]){
 const pov=new T.PerspectiveCamera(w<h?82:74,w/h,.28,90000)
 const pitch=.478775,yaw=-.332372
 pov.lookAt(Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
 pov.rotateZ(-.045617)
 pov.updateMatrixWorld()
 const corner=()=>face.distanceToPoint(v(1,-1,-1).unproject(pov))
 if(w===844)assert(corner()<-.03,'Fixture no longer cuts through the old near plane')
 const aim=v(0,0,-12).project(pov)
 for(const rider of [{},arm,{crash:{hard:true}}]){
  for(const reduced of [false,true]){
   const kick=skiLens(pov,rider,.28,reduced,slopeAt)
   if(!kick){
    const same=v(0,0,-12).project(pov)
    assert(Math.hypot(same.x-aim.x,same.y-aim.y)<1e-8,'Helmet framing changed')
   }
   for(const x of [-1,1])for(const y of [-1,1]){
    const p=v(x,y,-1).unproject(pov)
    assert(p.length()<.21,'Near corner too far from the eye at '+w+'×'+h)
    assert(face.distanceToPoint(p)>.17,'Helmet corner cut into the slope')
   }
   if(!kick&&!rider.crash)assert(pov.near>.06,'Preserve depth precision')
  }
 }
 // On the same bank, roll the helmet down to its hard-fall floor.
 const down=(x,z)=>slopeAt(x,z)-slopeAt(0,0)-.46
 skiLens(pov,{crash:{hard:true}},.28,false,down)
 for(const x of [-1,1])for(const y of [-1,1]){
  const p=v(x,y,-1).unproject(pov)
  assert(p.y>down(p.x,p.z)+.08,'Recovering helmet cuts the uphill bank')
 }
 skiLens(pov,{},.28,false,(x,z)=>Math.abs(x*4)+Math.abs(z*2))
 assert(corner()>.1,'Preserve clearance in a narrow trough')
 if(w<5000){
  skiLens(pov,{},.28,false,()=>0)
  assert.equal(pov.near,.28,'Restore full depth precision on flat snow')
 }
 pov.position.y=8
 skiLens(pov,{air:{airborne:true}},.28,false,slopeAt)
 assert.equal(pov.near,.28,'Restore full depth precision over a cliff')
 pov.position.y=0
 skiLens(pov,null,.4,false,()=>assert.fail('Chase sampled the terrain'))
 assert.equal(pov.near,.4,'Chase uses the normal competition plane')
 assert.equal(pov.zoom,1)
 skiLens(pov,{},.6)
 assert.equal(pov.near,.6,'Leave the competition')
}
let count=0,minMargin=Infinity,minLanding=Infinity,maxRate=0
// Mirror the same straight free-ski jump for both hands and kits. Use a
// lower entry speed on the steepest pitch to stay in the allowed jump envelope.
for(const slope of [0,.16,.28,.45,.65]){
 const snow=(x,z)=>2000-slope*z
 const rig=skier({scene:new T.Scene(),u,extra:{},air:'',snow})
 for(const sign of [-1,1]){
  const run=freeRun({x:0,z:0,yaw:0,speed:slope>.5?18:25},snow)
  let held=false,released=false,prev
  for(let i=0;i<115;i++){
   const {state,rider:r}=run(1/60,{jump:i<36,push:true})
   if(r.air?.kick)r.air.kick*=sign
   r.woman=sign<0
   if(!r.air?.kick&&!held)continue
   const [x,y,z,d,a,e]=state,yaw=-a
   for(const [w,h] of [[360,780],[360,640]]){
    cam.aspect=w/h
    cam.position.set(x+Math.sin(a)*Math.cos(e)*d,y+Math.sin(e)*d,z-Math.cos(a)*Math.cos(e)*d)
    const kick=skiLens(cam,r,.6)
    const pitch=grabPitch(cam,kick,yaw,Math.min(e,25*Math.PI/180))
    if(prev!=null&&h===780)maxRate=Math.max(maxRate,Math.abs(pitch-prev)*60)
    if(h===780)prev=pitch
    cam.lookAt(cam.position.x+Math.sin(yaw)*Math.cos(pitch),cam.position.y-Math.sin(pitch),cam.position.z+Math.cos(yaw)*Math.cos(pitch))
    cam.rotateZ(-r.roll)
    cam.updateMatrixWorld()
    if(!kick){
     assert.equal(cam.zoom,1)
     assert.equal(cam.near,.6)
     released=true
     continue
    }
    rig.update(r,cam.position,1,i/60,cam)
    rig.group.updateMatrixWorld(true)
    rig.helmet(cam,r)
    if(Math.abs(kick)<.98)continue
    held=true
    assert.ok(rig.parts['leg'+sign].visible&&rig.parts['cuff'+sign].visible)
    const glove=rig.parts['grip'+sign],p=glove.geometry.attributes.position
    for(let j=0;j<p.count;j++){
     const a=v().fromBufferAttribute(p,j).applyMatrix4(glove.matrixWorld).project(cam)
     const px=(1+a.x)*w/2,py=(1-a.y)*h/2
     // The portrait action hint starts 126 px above the bottom edge.
     minMargin=Math.min(minMargin,h-126-py)
     assert.ok(px>0&&px<w&&py>0&&py<h-126&&Math.abs(a.z)<1,'Glove obscured at '+slope+' grade '+w+'×'+h+' '+px+' '+py)
    }
    const landing=v(r.x,snow(r.x,r.z+25),r.z+25).project(cam)
    minLanding=Math.min(minLanding,(1-landing.y)*h/2)
    assert.ok(Math.abs(landing.x)<1&&Math.abs(landing.y)<1,'Lost the downhill view')
    count++
   }
   if(released)break
  }
  assert.ok(held&&released,JSON.stringify({slope,sign,held,released,count,minMargin,minLanding,maxRate}))
 }
}
assert.ok(minMargin>8&&minLanding>80&&maxRate<6,'Hold framing or release speed changed')
console.log({count,minMargin,minLanding,maxRate})
