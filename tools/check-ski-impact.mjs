import assert from 'node:assert/strict'
import {freeRun} from '../freeride.js'
import {resolveHit,skiHit} from '../skiImpact.js'
import {wallContact} from '../skiWalls.js'
import {airPose,spinSlip} from '../airs.js'
import {popFlight} from '../skiPop.js'
import {skis} from '../skis.js'

const flat=()=>1800
// A thin building facade. A high-speed frame can begin and end outside it.
const edges=[-40,5,40,5,40,5,40,5.04,40,5.04,-40,5.04,-40,5.04,-40,5]
const solid=(x,z,r)=>solid.wall(x,z,r)?1805:-Infinity
solid.wall=(x,z,r)=>wallContact(edges,x,z,r)
const near=(x,z,r)=>z+r>5?{nx:0,nz:-1,depth:z+r-5}:null
const check=(actual,want,tol)=>assert(Math.abs(actual-want)<=tol,actual+' vs '+want)
for(const {length} of Object.values(skis)){
 const hit=skiHit(solid,0,0,0,9,1800,0,1,length)
 assert(hit&&hit.nz<-.999)
 check(5-hit.z,.9*length/184+.089,.0004)
 for(const grade of [.2,.4]){
  const scale=Math.hypot(1,grade)
  const descent=skiHit(solid,0,0,0,9,1800,0,scale,length,grade/scale)
  check(5-descent.z,(.9*length/184+.105*grade)/scale+.089,.0004)
 }
 // Reversing out with the tip still overlapping must remain possible.
 assert.equal(skiHit(solid,0,4.35,0,3.8,1800,0,1,length),null)
}
for(const sign of [-1,1]){
 const yaw=sign*Math.PI/2
 assert.equal(skiHit(solid,-10,4.67,10,4.67,1800,yaw),null)
 const graze=resolveHit(near(0,5,.1),23,sign*1.41,1,1)
 assert(graze.crash&&!graze.crash.hard&&graze.speed>20&&graze.speed<23)
 assert(sign*graze.yaw>Math.PI/2)
 const tap=resolveHit(near(0,5,.1),.7,0,1,sign)
 assert.equal(tap.crash,null)
 assert.equal(tap.speed,0)
}

const initial={x:0,z:0,speed:19,yaw:0}
for(const hz of [15,24,30,48,60,90,120,144]){
 const sim=freeRun(initial,flat,solid)
 let r,first,minEye=Infinity,maxTilt=0,recovered=false
 for(let i=0;i<hz*3;i++){
  const result=sim(1/hz,{jump:i/hz<1.6,push:true})
  r=result.rider
  assert(result.state.every(Number.isFinite))
  assert(!r.air?.airborne&&r.z<=4.032,'tunnelled through wall')
  if(r.crash){
   assert(r.crash.hard&&r.crash.speed>17&&r.crash.normalZ<-.999)
   if(!first){
    first=r
    assert.deepEqual(sim(0,{}).rider,r,'pausing changes the slide')
   }
   assert.equal(r.load,0)
   if(r.crash.time>.79)check(r.yaw,Math.PI/2+.2,.001)
   if(r.crash.time>.36&&r.crash.time<.44)assert(r.speed>0&&r.course>.8)
   const [,y,,d,,pitch]=result.state
   minEye=Math.min(minEye,y+d*Math.sin(pitch)-flat())
   maxTilt=Math.max(maxTilt,Math.abs(r.roll))
  }else if(first&&!recovered){
   recovered=true
   assert(Math.cos(r.course)<-.1,'stand facing back into wall')
   check(result.elapsed,2.47,.085)
  }
 }
 assert(first&&recovered&&r.speed>1&&r.z<3.9)
 assert(minEye>=.47&&minEye<.65&&maxTilt<.9&&maxTilt>.65)
 for(const sign of [-1,1]){
  const skim=freeRun({...initial,yaw:sign*1.33},flat,solid)
  let brushed=false
  for(let i=0;i<hz*1.65;i++){
   const {rider:q}=skim(1/hz,{})
   if(q.crash)brushed=true
   assert(!q.crash?.hard&&q.speed>11&&q.z<=5-.315)
  }
  assert(brushed)
 }
}
// A corridor inside a roof overhang must leave heading and speed unchanged.
const clear=freeRun({...initial,z:4.09,yaw:Math.PI/2},flat,solid)
const open=freeRun({...initial,z:4.09,yaw:Math.PI/2},flat)
for(let i=0;i<80;i++){
 const {wall,...rider}=clear(1/60,{}).rider
 const {wall:absent,...expected}=open(1/60,{}).rider
 assert.equal(absent,null)
 assert.deepEqual(rider,expected)
 check(wall.distance,.91,.0001)
}

// Identical launch efforts have the same initial spin on different
// landings. Varying airtime or the set of the edges changes the finish.
const launch=(surface,edge)=>popFlight(0,0,0,15,1,1,false,surface,()=>-Infinity,false,edge)
const firm=launch(flat,1),loose=launch(flat,0)
const longer=launch((x,z)=>1800-.1*Math.max(0,z-3),1)
assert(longer.duration>firm.duration+.1)
check(airPose(firm,.37).spin,airPose(longer,.37).spin,1e-8)
assert(spinSlip(longer)>spinSlip(firm)+.2)
assert(spinSlip(firm)>spinSlip(loose)+.08)
for(const j of [firm,loose,longer]){
 const a=airPose(j,j.duration-.1),b=airPose(j,j.duration-.001)
 assert(b.spin>a.spin,'skis freeze before touchdown')
 check(b.spin,2*Math.PI+spinSlip(j),.00002)
}
console.log('Wall sweeps, glancing contacts, hard falls, recovery and takeoff spin passed at 15–144 Hz')
