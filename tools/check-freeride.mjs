import assert from 'node:assert/strict'
import {freeRun} from '../freeride.js'

const origin={x:0,z:0,yaw:0},slope=(x,z)=>2000-.35*z
function ski(run,seconds,keys={},fps=60){
 let frame
 for(let i=0;i<seconds*fps;i++)frame=run(1/fps,keys)
 assert(frame.state.every(Number.isFinite))
 return frame.rider
}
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
