import assert from 'node:assert/strict'
import {freeRun} from '../freeride.js'
import {resolveHit,skiHit,slideStep} from '../skiImpact.js'
import {fallMotion} from '../skiBalance.js'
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

// Same normal impulse, different tangential momentum. The near hand
// catches earlier and softens the hip contact on the oblique slide.
function drop(normal,along=0){
 const {crash,slide}=resolveHit(near(0,5,.1),Math.hypot(normal,along),Math.atan2(along,normal),1,1)
 const at=time=>fallMotion({...crash,time})
 let distance=0,stopped=0,peak=0,plant=0,seat=0,last=Infinity
 for(let i=1;i<=360;i++){
  const t=i/120,m=at(t),s=slideStep(slide,t,1/120)
  assert(s.speed<=last&&s.dz<=0,'slide reversed toward the wall')
  last=s.speed
  distance+=s.dx
  if(!s.speed&&!stopped)stopped=t
  if(m.down===1&&!seat)seat=t
  if(m.plant===1&&!plant)plant=t
  peak=Math.max(peak,m.bounce)
 }
 assert(stopped&&stopped<crash.rise&&plant<seat&&seat<crash.rise)
 for(const key of ['weight','down','plant','brace','bounce','skid','drop','roll','lateral','back']){
  assert.equal(Math.abs(at(crash.duration)[key]),0)
  assert(Math.abs(at(crash.duration-1/60)[key])<.005)
 }
 return {...crash,peak,distance,stopped,plant,seat}
}
const mild=drop(7.5),square=drop(12.27),heavy=drop(19),left=drop(12.27,12),right=drop(12.27,-12)
check(square.rise,1.16,1e-6)
check(square.duration,2.25,1e-6)
assert(mild.duration<2&&heavy.duration>2.5)
assert(mild.seat>square.seat&&heavy.seat<square.seat&&mild.peak<square.peak&&square.peak<heavy.peak)
assert(left.plant<square.plant&&left.peak<square.peak&&left.stopped>square.stopped)
assert(left.distance>2&&left.sign===-right.sign)
check(left.distance,-right.distance,1e-6)

// A fast diagonal impact must leave the lens clear as the skis turn
// away. Check the real state on both sides through the return to play.
for(const sign of [-1,1])for(const speed of [8,19,25]){
 const yaw=sign*(speed===8?.28:.95)
 const sim=freeRun({x:0,z:0,speed,yaw},flat,solid)
 let hit=false,prev
 for(let i=0;i<240;i++){
  const {rider:r,state:[,y,z,d,a,e]}=sim(1/60,{})
  if(!hit&&!r.crash)continue
  hit=true
  const height=y+d*Math.sin(e)-flat(),gap=5-z+d*Math.cos(a)*Math.cos(e)
  assert(height>.47&&gap>.38,'lens intersected snow or wall')
  if(prev)assert(Math.hypot(height-prev.height,gap-prev.gap)<.2,'lens jumped during recovery')
  if(!r.crash)break
  assert(r.crash.hard)
  prev={height,gap}
 }
 assert(hit)
}

const initial={x:0,z:0,speed:19,yaw:0}
for(const hz of [15,24,30,48,60,90,120,144]){
 const sim=freeRun(initial,flat,solid)
 let r,first,start,minEye=Infinity,maxTilt=0,recovered=false
 for(let i=0;i<hz*3.4;i++){
  const result=sim(1/hz,{jump:i/hz<1.6,push:true})
  r=result.rider
  assert(result.state.every(Number.isFinite))
  assert(!r.air?.airborne&&r.z<=4.032,'tunnelled through wall')
  if(r.crash){
   assert(r.crash.hard&&r.crash.speed>17&&r.crash.normalZ<-.999)
   if(!first){
    first=r
    start=result.elapsed-r.crash.time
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
   check(result.elapsed,start+first.crash.duration,1/hz+.001)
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
// Two lines from the same pop. Holding the rotation catches a loaded
// edge, steering back in time yields a clean runout. Both take the
// identical airborne path regardless of input frequency.
for(const hz of [24,30,48,60,90,120,144])for(const direction of [-1,1]){
 const snow=(x,z)=>2000-.12*Math.max(0,z-17)
 const trial=correct=>{
  const run=freeRun({...initial,speed:22},snow)
  const flight=[]
  let caught,time,previous,recovered
  for(let i=0;i<5*hz;i++){
   const t=i/hz
   const turn=t<.46||t>1.8?0:t<.82||!correct?direction:-direction
   const result=run(1/hz,{jump:t<.5,left:turn>0,right:turn<0,push:t>4})
   const r=result.rider
   assert(result.state.every(Number.isFinite))
   if(r.air?.airborne)flight.push([r.x,r.air.y,r.z])
   if(r.crash){
    assert(r.crash.caught&&r.crash.hard&&!correct)
    if(!caught){
     assert.deepEqual(run(0,{}).rider,r)
     caught=r;time=result.elapsed-r.crash.time
    }
    assert(r.speed<=previous.speed+.001,'fall accelerated')
   }else if(caught&&!recovered){
    recovered=true
    check(result.elapsed-time,caught.crash.duration,1/hz+.001)
   }
   previous=r
  }
  assert(flight.length>hz)
  if(correct)assert(previous.speed>12)
  else assert(recovered&&previous.speed>.4)
  return flight
 }
 assert.deepEqual(trial(false),trial(true))
}
console.log('Wall sweeps, glancing contacts, hard falls, recovery and takeoff spin passed at 15–144 Hz')
