import assert from 'node:assert/strict'
import {mountainAir,parcelLift,wingAir,climbTone} from '../soaring.js'

assert.equal(parcelLift(0,3),0)
assert.ok(parcelLift(100,3)>parcelLift(100,1))
assert.equal(parcelLift(900,3),0)
const p={x:-1750,y:2010,z:-4480}
const up=mountainAir((x,z)=>1880-(z+4480)*.62)
const lee=mountainAir((x,z)=>1880+(z+4480)*.62)
assert.ok(up(p,30).ridge>0&&lee(p,30).ridge<0)
assert.equal(up({...p,y:1880},30).vertical,0)
const column=Array.from({length:200},(_,i)=>up({...p,z:p.z-130+i},32))
assert.ok(column.some(a=>a.thermal>1.5)&&column.some(a=>a.thermal<-.1))
assert.ok(column.some(a=>a.roll>0)&&column.some(a=>a.roll<0))
assert.equal(up({...p,y:3050},30).thermal,0)
const a=wingAir(()=>1880,29),b=wingAir(()=>1880,29)
for(let i=0;i<240;i++)assert.deepEqual(a(p,0),b(p,0))
// Climb pulses stay quiet while sinking and get closer in stronger lift.
const tones=[]
const ctx={currentTime:0,createGain:()=>({connect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){}}}),
 createOscillator:()=>({frequency:{},connect(){},start(){tones.push(this.frequency.value)},stop(){}})}
const beep=climbTone(ctx,{})
beep(-2);beep(.1)
assert.equal(tones.length,0)
beep(.5);ctx.currentTime=.2;beep(.5)
assert.equal(tones.length,1)
ctx.currentTime=.7;beep(4);ctx.currentTime=.9;beep(4)
assert.ok(tones.length===3&&tones[2]>tones[0])
console.log('Soaring air, windward and lee slopes, thermal core, sink ring, cap, replay and climb tones passed')
