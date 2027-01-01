import assert from 'node:assert/strict'
import * as T from 'three'
import {skier} from '../skier.js'
import {freeRun} from '../freeride.js'

const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:any,apply:()=>any,set:()=>true})
globalThis.document={createElement:()=>any}
const u={mode:{value:new T.Vector3(1,0,0)},grain:{value:null}}
const snow=(x,z)=>-.24*z,eye=new T.Vector3()
const rig=skier({scene:new T.Scene(),u,extra:{},air:'',snow})
const read=(a,i)=>new T.Vector3().fromBufferAttribute(a,i)
const {position,normal}=rig.parts.coat.geometry.attributes
const at=(i,j)=>read(position,i+41*j)
let shortest=1,longest=0,widest=0,poses=0,contact=0
for(const woman of [true,false])for(const side of [-1,1]){
 rig.update(null)
 const run=freeRun({x:0,z:0,yaw:0,speed:18},snow)
 let caught=false,landed=false,turned=false
 const draw=[]
 for(let i=0;i<180;i++){
  const {rider:r}=run(1/60,{jump:i<30,push:i<80,left:i>125&&side>0,right:i>125&&side<0})
  const air=r.air&&{...r.air,sign:side,kick:side*Math.abs(r.air.kick||0)}
  rig.update({...r,woman,air,own:false},eye,1,i/60)
  caught||=Math.abs(air?.kick)>.94
  landed||=caught&&air?.after>0&&r.pressure>1.3
  turned||=Math.abs(r.lean)>.55
  poses++
  for(let j=0;j<=34;j++){
   assert(at(0,j).distanceTo(at(40,j))<.00001,'open seam')
   assert(read(normal,j*41).distanceTo(read(normal,j*41+40))<.00001,'split seam normals')
  }
  for(const k of [-1,1]){
   const leg=rig.parts['leg'+k].geometry.attributes.position
   const middle=j=>read(leg,j*25).lerp(read(leg,j*25+12),.5)
   const thigh=new T.Line3(middle(0),middle(8))
   const hem=at(k===1?0:20,0)
   const gap=thigh.closestPointToPoint(hem,true,new T.Vector3()).distanceTo(hem)
   widest=Math.max(widest,gap)
  }
  // The front cord lifts over the knees independently of the rear edge.
  draw.push(at(10,0).distanceTo(at(10,12))-at(30,0).distanceTo(at(30,12)))
  for(let j=0;j<12;j++)for(let k=0;k<40;k++){
   const len=at(k,j).distanceTo(at(k+1,j))
   shortest=Math.min(shortest,len)
   longest=Math.max(longest,len)
   assert(Math.abs(read(normal,j*41+k).length()-1)<1e-5,'degenerate shell normal')
  }
 }
 assert(caught&&landed&&turned,'missing reference pose')
 assert(Math.max(...draw)-Math.min(...draw)>.03,'rigid jacket hem')
 rig.update(null)
 for(let i=0;i<135;i+=3){
  const time=i/60,crash={sign:side,hard:true,time,severity:.9,speed:14,slip:side*.09,edge:side*.23}
  rig.update({x:0,z:0,yaw:0,gaze:0,dip:.42,stroke:1,lean:0,pressure:1,own:false,woman,pop:0,speed:Math.max(0,2-5*time),crash},eye,1,time)
  let floor=Infinity
  for(let j=0;j<position.count;j++){
   floor=Math.min(floor,position.getY(j)-snow(position.getX(j),position.getZ(j)))
  }
  assert(floor>-.005,'jacket penetrated the snow')
  if(time>.78&&time<1.17)contact=Math.max(contact,floor)
  poses++
 }
}
console.log({poses,shortest,longest,widest,contact})
assert(shortest>.006&&longest<.054,'stretched or collapsed waist')
assert(widest<.24,'hem detached from thigh')
assert(contact<.021,'floating shell in a fall')
