import assert from 'node:assert/strict'
import {freeRun} from '../freeride.js'
import {resolveHit,slideStep} from '../skiImpact.js'

const wall=(x,z,r)=>z+r>=5?2200:-Infinity
wall.wall=(x,z,r)=>z+r>=5?{nx:0,nz:-1,depth:z+r-5}:null
const close=(a,b,tol)=>assert(Math.abs(a-b)<tol,a+' vs '+b)

// Begin exactly at impact. A change of pitch under the boots must not
// leave the skier moving after the low hand begins to push off the snow.
function skid(hz,grade,brake){
 const {slide,crash}=resolveHit({nx:0,nz:-1},21,.8,1,1)
 let length=0,stopped=0,early=0,previous=Infinity
 for(let i=1;i<=hz*2;i++){
  const t=i/hz,slope=grade(t)
  const r=slideStep(slide,t,1/hz,slope,brake,crash.rise)
  const step=Math.hypot(r.dx,r.dz)*Math.hypot(1,slope)
  assert(r.speed<=previous&&r.dx>=0&&r.dz<=0)
  if(stopped)assert.equal(step,0)
  if(!r.speed&&!stopped)stopped=t
  previous=r.speed
  length+=step
  if(t<=.15)early=length
 }
 assert(stopped&&stopped<crash.rise-.02)
 return {length,early}
}

// Test real ski inputs through both routes into a fall. The player
// presses the trigger only after impact, leaving the entry identical.
function ride(hz,sign,brake,kind){
 const caught=kind==='spin',square=kind==='square'
 const h=caught?(x,z)=>2000-.12*Math.max(0,z-17):
  square?(x,z)=>2000-2.1*z:(x,z)=>2000-sign*x
 const speed=caught?22:square?28:20
 const run=freeRun({x:0,z:0,speed,yaw:caught||square?0:sign*.8},h,caught?undefined:wall)
 let hit,first,previous,rest,leave
 for(let i=0;i<6*hz;i++){
  const t=i/hz,turn=caught&&t>=.46&&t<1.8
  const keys=first?{brake,push:true,jump:true,left:true}:
   {jump:caught&&t<.5,left:turn&&sign>0,right:turn&&sign<0}
  const frame=run(1/hz,keys),r=frame.rider
  assert(frame.state.every(Number.isFinite))
  if(!first&&!r.crash)continue
  if(!first){
   assert(r.crash.hard&&!!r.crash.caught===caught)
   hit=frame.elapsed-r.crash.time;first=r
   assert.deepEqual(run(0,{brake:true,jump:true}).rider,r)
  }
  assert(!r.load&&!r.pop&&!r.air?.airborne)
  if(!r.crash){
   if(!leave){
    leave=frame.elapsed
    close(leave-hit,first.crash.duration,1/hz+.0001)
   }
   if(brake>=.5){
    assert(frame.stopped&&!r.pivot&&r.stroke===1)
    assert.deepEqual([r.x,r.z,r.yaw],[rest.x,rest.z,previous.yaw])
   }
   if(!brake||frame.elapsed>leave+.45)break
  }else{
   const y=h(r.x,r.z)
   if(previous){
    const dy=y-h(previous.x,previous.z)
    const travel=Math.hypot(r.x-previous.x,r.z-previous.z,dy)
    assert(r.speed<=previous.speed)
    if(previous.crash.time>=previous.crash.rise-.02)assert.equal(r.yaw,previous.yaw)
    assert(travel<=previous.speed/hz+1e-8,'horizontal slide exceeded surface speed')
    assert(.5*r.speed**2+9.81*dy<=.5*previous.speed**2+1e-7,'uphill recoil gained energy')
   }
   if(!r.speed&&!rest)rest=r
   if(rest)assert(r.x===rest.x&&r.z===rest.z&&!r.speed)
   if(r.crash.time>=r.crash.rise-.02)assert(rest)
   previous=r
  }
 }
 assert(leave&&rest&&rest.crash.time<first.crash.rise-.02)
 if(brake===1&&kind==='wall'){
  let r
  for(let i=0;i<hz;i++)r=run(1/hz,{push:true}).rider
  assert(!r.crash&&r.speed>2&&Math.hypot(r.x-rest.x,r.z-rest.z)>1)
 }
 return {x:rest.x*sign,z:rest.z,stop:rest.crash.time,duration:first.crash.duration}
}

// A bump or hollow under the approach can leave the suspension
// at full extension or compression at impact. No second bump should
// arrive on the first frame back in control of stationary skis.
function settle(hz,bump){
 const h=(x,z)=>2000+bump*Math.cos((z-4)*.97)
 const run=freeRun({x:0,z:0,speed:19,yaw:0},h,wall)
 let previous,hit=false,first
 for(let i=0;i<4*hz;i++){
  const {rider:r}=run(1/hz,{brake:hit})
  if(r.crash?.hard)hit=true
  else if(previous?.crash){
   close(r.pressure,previous.pressure,.001)
   first=r.pressure
  }
  previous=r
 }
 assert(hit&&first)
 close(first,previous.pressure,.001)
}

const reference=skid(120,()=>1,0)
for(const hz of [20,24,30,48,60,90,120,144]){
 const down=skid(hz,()=>1,0),flat=skid(hz,()=>0,0),up=skid(hz,()=>-1,0)
 const pressed=skid(hz,()=>1,1)
 assert(down.length>flat.length&&flat.length>up.length)
 close(down.length,reference.length,.03)
 assert.equal(down.early,pressed.early)
 skid(hz,t=>t<.5?1.5:0,0)
 ride(hz,1,1,'square')
 for(const sign of [-1,1]){
  settle(hz,.3*sign)
  const roll=ride(hz,sign,0,'wall'),half=ride(hz,sign,.5,'wall'),hold=ride(hz,sign,1,'wall')
  assert(roll.x>half.x+.08&&half.x>hold.x+.08&&hold.stop<half.stop&&half.stop<roll.stop)
  assert(roll.duration===half.duration&&roll.duration===hold.duration)
  const late=ride(hz,sign,0,'spin'),early=ride(hz,sign,1,'spin')
  assert(late.z>early.z+.45&&late.stop>early.stop+.25&&late.duration===early.duration)
 }
}
console.log('Slope projection, uphill recoil, mixed pitches, analog braking, pressure transfer, planted recovery and restart passed at 20–144 Hz')
