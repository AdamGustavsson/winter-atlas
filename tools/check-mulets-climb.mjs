import assert from 'node:assert/strict'
import * as T from 'three'
import {muletsStairs,stairPoint} from '../muletsStairs.js'
import {arrival,arrivalPose} from '../refugeClimb.js'
import {tourPose} from '../motion.js'
import {skier} from '../skier.js'

const any=new Proxy(function(){},{get:(_,key)=>key===Symbol.toPrimitive?()=>0:any,apply:()=>any,set:()=>true})
globalThis.document={createElement:()=>any}
const u={mode:{value:new T.Vector3(1,0,0)},grain:{value:null},reach:{value:1},time:{value:0}}
const {count,run,rise,yaw}=muletsStairs,origin=stairPoint(0)
const eye=new T.Vector3(-576,3050,3028),snow=()=>3043
const rig=skier({scene:new T.Scene(),u,extra:{},air:'',snow})
const point=new T.Vector3(),forward=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw))
const planted=new Set()
let samples=0
// Check the actual shell while it is moving, not just the footprint
// when it comes to rest. A toe can catch the *next* steel nosing.
for(const partner of [false,true])for(let i=0;i<720;i++){
 const t=40+i/60,climb=arrival(t,partner,snow),o={}
 arrivalPose(o,climb)
 const centre=new T.Vector3(o.x,climb.y,o.z)
 rig.update({...o,tour:tourPose(o),gaze:o.yaw,woman:!partner,lean:0,dip:0},eye,1,t)
 for(const k of [-1,1]){
  const mesh=rig.parts['boot'+k],pos=mesh.geometry.attributes.position
  const p=climb.feet[k]
  if(!p.swing){
   const j=Math.round(((p.x-origin.x)*forward.x+(p.z-origin.z)*forward.z)/run)
   assert(Math.abs(p.y-stairPoint(j).y)<1e-6)
   if(j>0&&j<=count)planted.add(j)
  }
  for(let n=0;n<pos.count;n++){
   point.fromBufferAttribute(pos,n).applyMatrix4(mesh.matrix).add(centre).sub(origin)
   const d=point.dot(forward),j=Math.round(d/run)
   if(j<1||j>count)continue
   const x=d-(j-.5)*run
   if(x<.002||x>.036)continue
   const penetration=j*rise-point.y
   assert(penetration<=.002||penetration>.048,'toe caught stair '+j+' at '+t)
  }
  point.setFromMatrixPosition(rig.parts['hand'+k].matrix).add(centre)
  assert(point.distanceTo(climb.hands[k])<.001,'glove lost the rail at '+t)
  samples++
 }
}
assert.equal(planted.size,count)
assert.equal(arrival(33.9,false,snow),null)
assert.equal(arrival(52,true,snow),null)
console.log(samples,'moving boot and glove checks across',count,'treads')
