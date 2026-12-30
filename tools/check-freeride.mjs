import assert from 'node:assert/strict'
import {freeRun,skiCheckpoint,skiBearing} from '../freeride.js'

const origin={x:0,z:0,yaw:0},slope=(x,z)=>2000-.35*z
// Positive CSS rotation turns the arrow right. Aim forward along the
// route, including where ascent and descent share the same ground.
const point=skiBearing({xs:[0,0,0],zs:[0,0,120],index:0})
assert.equal(point(origin),0)
assert.equal(point({...origin,x:32}),Math.PI/4)
assert.equal(point({...origin,x:-32}),-Math.PI/4)
assert.equal(point({...origin,yaw:.7}),.7)
assert.equal(point({...origin,yaw:1.12,course:.06}),.06,'course arrow follows momentum during a skid')
assert.equal(point({...origin,z:120}),0)
assert.equal(point({...origin,z:121}),-Math.PI)
const outBack={xs:[0,0,0],zs:[0,160,0]}
assert.equal(skiBearing({...outBack,index:0})({...origin,z:35}),0)
assert.equal(skiBearing({...outBack,index:2})({...origin,z:35,yaw:Math.PI}),0)
const bend=skiBearing({xs:[0,0,100],zs:[0,40,40],index:0})
assert.equal(bend({...origin,z:24}),-Math.PI/4)
function ski(run,seconds,keys={},fps=60){
 let frame
 for(let i=0;i<seconds*fps;i++)frame=run(1/fps,keys)
 assert(frame.state.every(Number.isFinite))
 return frame.rider
}
// At handover the projected travel must match the film even on a steep
// grade. Recreating the run after braking must reuse the untouched start.
for(const tour of [undefined,{kind:'ski'}]){
 const film={...origin,speed:14,lean:-.2,tour}
 const checkpoint=skiCheckpoint(film,slope)
 const ride=freeRun(checkpoint,slope)
 const first=ride(0,{})
 assert(Math.abs(first.rider.speed-14*Math.hypot(1,.35))<1e-8)
 assert.equal(first.rider.lean,film.lean)
 assert(Math.abs(ride(.01,{}).rider.z-.14)<.001)
 assert.equal(ski(ride,2,{brake:true}).speed,0)
 assert.deepEqual(freeRun(checkpoint,slope)(0,{}),first)
}
const uphill=skiCheckpoint({...origin,yaw:Math.PI,speed:1,tour:{kind:'skin'}},slope)
assert.equal(freeRun(uphill,slope)(0,{}).rider.speed,0)
assert.equal(freeRun(uphill,slope)(0,{}).rider.yaw,0)
const fast=freeRun(skiCheckpoint({...origin,speed:28},slope),slope)
assert(fast(1/60,{}).rider.speed>29,'avoid snapping a fast descent to the speed cap')
const run=freeRun(origin,slope)
const downhill=ski(run,3)
assert(downhill.speed>5&&downhill.z>0)
assert.equal(ski(run,2,{brake:true}).speed,0)
assert.equal(ski(freeRun(origin,()=>0),2).speed,0)
assert(ski(freeRun(origin,()=>0),2,{push:true}).z>0)
assert(ski(freeRun({...origin,yaw:Math.PI},slope),2).z>0)
const left=ski(freeRun(origin,slope),1,{left:true})
const right=ski(freeRun(origin,slope),1,{right:true})
assert(left.lean<0&&right.lean>0&&left.roll<0&&right.roll>0,'bank into the turn in both views')
assert(left.x>0&&right.x<0&&Math.abs(left.x+right.x)<1e-6)
assert(Math.abs(ski(freeRun(origin,slope),3,{},30).z-downhill.z)<.01)
const wall=ski(freeRun(origin,slope,(x,z)=>z>2?2100:0),4)
assert(wall.z<=2&&wall.speed<.2)

// A brief push starts a full pole stroke. Holding repeats it, braking
// prevents a new one, and returning to idle leaves the hands at rest.
const flat=freeRun(origin,()=>0)
assert.equal(flat(0,{}).rider.stroke,1)
const tap=flat(.04,{push:true}).rider.stroke
assert(tap>0&&tap<.1)
assert(flat(.2,{}).rider.stroke>tap)
assert.equal(ski(flat,1.5).stroke,1)
assert.equal(ski(flat,1,{brake:true,push:true}).stroke,1)
assert(ski(flat,1.5,{push:true}).stroke<1)
console.log('Free skiing checks passed')

// Reverse a loaded edge, then check across the slope. An airborne
// rotation is a different motion and gets its own coverage in check-airs.
function exercise(fps,firm,sign){
 const run=freeRun({...origin,speed:14},(x,z)=>2000-.25*z,undefined,undefined,()=>firm)
 const before=ski(run,1,sign>0?{left:true}:{right:true},fps)
 const reverse=sign>0?{right:true}:{left:true}
 const onset=run(1/fps,reverse).rider
 assert((onset.course-before.course)*sign>0,'edge should not snap at reversal')
 assert((before.gaze-before.course)*sign>0,'eyes lead the turn')
 assert(Math.abs(before.roll)<Math.abs(before.lean)*.35,'head stabilization')
 for(let i=1;i<fps;i++)run(1/fps,reverse)
 const checking=ski(run,.4,{brake:true},fps)
 assert((checking.course-checking.yaw)*sign>.9,'check stop turns boots across momentum')
 assert(Math.abs(checking.gaze-checking.course)<.24,'eyes follow momentum')
 const paused=run(0,{})
 assert.deepEqual(run(0,{left:true,brake:true}),paused,'no input drift while paused')
 const finish=ski(run,1.3,{brake:true},fps)
 assert.equal(finish.speed,0)
 assert((finish.course-finish.yaw)*sign>1,'brake holds skis across slope')
 const held=ski(run,1,{push:true,brake:true,left:true},fps)
 assert.equal(held.speed,0)
 assert.equal(held.yaw,finish.yaw,'a planted edge cannot pivot while braking')
 const restart=ski(run,1,{},fps)
 assert(restart.speed>.5&&Math.abs(restart.course-restart.yaw)<.01,'release and point downhill')
 return finish
}
const packed=exercise(60,1,1),powder=exercise(60,0,1)
assert(Math.hypot(powder.x,powder.z)<Math.hypot(packed.x,packed.z),'soft snow dissipates more energy')
for(const fps of [24,30,60,120])for(const side of [1,-1]){
 const stop=exercise(fps,1,side)
 assert(Math.hypot(stop.x*side-packed.x,stop.z-packed.z)<.001,'check stops must mirror and travel consistently')
}
console.log('Edge transfer and mirrored check stops passed at 24, 30, 60 and 120 Hz')
