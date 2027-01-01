import assert from 'node:assert/strict'
import * as T from 'three'
import {freeRun} from '../freeride.js'
import {skiButtons,skiInput,standardPad} from '../skiInput.js'
import {flexSki} from '../skiFlex.js'
import {skis} from '../skis.js'

const origin={x:0,z:0,yaw:0,speed:14}
const flat=()=>2000,down=(x,z)=>2000-.24*z
function run(s,frames,keys,hz=60){
 let r
 for(let i=0;i<frames;i++)r=s(1/hz,keys).rider
 return r
}

// All four variables belong to the same contact patch. Carving an
// arc on a shorter sidecut should tighten it only while grip permits.
function carve(speed,gear,turn=1,firm=1){
 const s=freeRun({...origin,speed,gear},flat,undefined,flat,()=>firm)
 return run(s,36,{left:turn})
}
const short=skis['black-crows-mirus-cor'],long=skis['black-crows-corvus']
const quick=carve(11,short),wide=carve(11,long),fast=carve(26,short)
assert(quick.course>wide.course+.1)
assert(quick.pressure>wide.pressure)
assert(fast.course<quick.course&&fast.slip>.13,'overloaded edge must wash out')
assert(carve(11,short,.4).course<quick.course*.55)
assert(carve(14,long,1,0).speed<carve(14,long).speed,'loose snow costs momentum')
assert(Math.abs(carve(14,long,.001).course)<.001)
for(const gear of Object.values(skis)){
 const r=carve(21,gear)
 assert(r.speed>16&&r.speed<21&&r.pressure>1&&r.pressure<=2.5)
}
const pressure=curve=>run(freeRun(origin,(x,z)=>2000+curve*z*z),5,{}).pressure
assert(pressure(-.01)<.84&&pressure(.01)>1.16)
const push=freeRun({...origin,speed:0},flat)
assert.equal(push(.09,{push:true}).rider.speed,0,'no thrust before a pole plant')
assert(run(push,41,{}).speed>1,'tap must follow through')
const brake=amount=>run(freeRun(origin,down),28,{brake:amount}).speed
assert(brake(1)<brake(.48)&&brake(.48)<brake(0))

// Turning up the pitch used to leave the player stranded indefinitely.
for(const slope of [.25,.75,1.2,2])for(const side of ['left','right']){
 const start={...origin,speed:5,yaw:Math.PI}
 const s=freeRun(start,(x,z)=>2000-slope*z)
 const stop=run(s,60,{brake:true})
 const held=run(s,60,{brake:true,[side]:true})
 assert.equal(stop.yaw,held.yaw)
 const recovery=run(s,280,{[side]:true,push:true})
 assert(recovery.speed>1&&Math.hypot(recovery.x-held.x,recovery.z-held.z)>1)
}

function jump({hz=60,charge=.5,cancel=false,solid,terrain=flat,turn=0,push=true}={}){
 const s=freeRun(origin,terrain,solid),frames=[]
 for(let i=0;i<2.8*hz;i++){
  const r=s(1/hz,{jump:i/hz<charge,push,left:turn>0,right:turn<0,brake:cancel&&i/hz>=charge}).rider
  assert([r.yaw,r.course,r.lean,r.x,r.z,r.pressure,r.speed,r.load,r.pop].every(Number.isFinite))
  frames.push(r)
 }
 const flight=frames.filter(r=>r.air?.airborne)
 for(const r of flight){
  assert.equal(r.pressure,0)
  assert.equal(r.course,flight[0].course)
  assert(r.air.y>=terrain(r.x,r.z)-.0001)
 }
 return {frames,flight,peak:Math.max(...flight.map(r=>r.air.y-terrain(r.x,r.z)))}
}
for(const hz of [24,30,48,60,90,120]){
 const full=jump({hz}),tap=jump({hz,charge:.05})
 assert(full.peak>1.04&&full.peak<1.07&&tap.peak>.16&&tap.peak<.31)
 assert(full.flight.some(r=>r.air.kick===1)&&tap.flight.every(r=>!r.air.kick))
 assert(full.frames.some(r=>r.pressure>1.6&&r.air?.sink>0))
 assert(full.frames.at(-1).speed<full.flight[0].speed)
 assert(!jump({hz,cancel:true}).flight.length)
 for(const turn of [-1,1]){
  const {flight}=jump({hz,turn})
  assert(flight.some(r=>r.air.spin*turn>6.27)&&flight.some(r=>r.air.kick===turn))
 }
}
for(const solid of [(x,z)=>z>11?2100:0,(x,z)=>z>21?2100:0]){
 assert(!jump({solid}).flight.length,'blocked arc or runout')
}
// Releasing both touch points together should still catch the plank.
const chord=freeRun(origin,flat)
run(chord,30,{jump:true,push:true})
assert.equal(run(chord,36,{}).air.kick,1)
// A quick release after the catch opens the hand sooner. Pressing
// through the spin or steering against it affects alignment and the
// energy lost at touchdown, but never changes the airborne path.
for(const hz of [24,30,60,90,120])for(const sign of [-1,1]){
 function trim(control,release=2,braking=false){
  const sim=freeRun(origin,flat),flight=[]
  let seconds=0
  for(let i=0;i<2*hz;i++){
   const t=i/hz
   const input=sign*(t<.65?1:t>.9&&t<1.38?control:0)
   const r=sim(1/hz,{jump:t<.5,push:t<release,brake:braking&&t>.9&&t<1.38,left:input>0,right:input<0}).rider
   if(r.air?.airborne){
    flight.push([r.x,r.air.y,r.z,r.speed])
    if(r.air.kick)seconds+=1/hz
   }else if(flight.length)return {flight,seconds,r}
  }
  assert.fail('missed landing')
 }
 const calm=trim(0),early=trim(0,1.05)
 assert.deepEqual(trim(0,2,true).flight,calm.flight)
 assert(early.seconds<calm.seconds&&early.seconds>.45)
 for(const side of [-1,1]){
  const {flight,r}=trim(side)
  assert.deepEqual(flight,calm.flight)
  assert(sign*side*r.slip>.18&&r.speed<calm.r.speed-.25)
 }
}
// Keep the skis sliding across the snow after a severe over-rotation.
// The initial impulse alone must not dispose of the full sideways load.
for(const sign of [-1,1]){
 const snow=(x,z)=>2000-.07*Math.max(0,z-17)
 const sim=freeRun({...origin,speed:22},snow)
 let air
 const land=[]
 for(let i=0;i<148;i++){
  const wind=i>=29&&i<87
  const r=sim(1/60,{jump:i<30,left:sign>0&&wind,right:sign<0&&wind}).rider
  if(r.air?.airborne)air=r
  else if(air)land.push(r)
 }
 assert(air.air.spin*sign>7.2)
 assert(air.speed-land[0].speed<.4*air.air.impact&&land[0].slip*sign>.8)
 assert(land[8].speed<land[0].speed-1&&land[8].slip*sign>.25)
 assert((land[8].course-air.course)*sign>.025&&Math.abs(land[25].slip)<.06)
}
const cancel=freeRun(origin,flat)
run(cancel,30,{jump:true})
cancel(0,{cancelJump:true})
for(let i=0;i<90;i++)assert(!cancel(1/60,{}).rider.air?.airborne)

const controller=skiInput()
function poll(x,left,button,keys={}){
 const buttons=Array.from({length:16},(_,i)=>({pressed:i===0&&button,value:i===6?left:0}))
 controller(keys,[null,{connected:true,mapping:'standard',axes:[x],buttons}])
 return keys
}
assert.deepEqual(poll(.12,0,false),{})
assert.deepEqual(poll(-1,1,true),{left:1,brake:1,jump:true})
const lost={}
controller(lost,[])
assert(lost.cancelJump)
assert.deepEqual(poll(1,0,false,{left:true}),{left:true})
assert(poll(.53,.44,false).right>0&&poll(.53,.44,false).right<.5)

// Menu commands are edge-triggered and cannot repeat after reconnect
// or a retry while the player is still holding the button.
const read=skiButtons(),pad={index:1,connected:true,mapping:'standard',buttons:[]}
assert.equal(standardPad([null,{...pad,mapping:''},pad]),pad)
for(const [button,name] of [[8,'help'],[9,'pause'],[1,'back'],[3,'retry'],[2,'camera'],[0,'accept'],[14,'prev'],[15,'next'],[12,'up'],[13,'down']]){
 pad.buttons[button]={pressed:true}
 assert.equal(read(pad),undefined)
 pad.buttons[button].pressed=false
 assert.equal(read(pad),undefined)
 pad.buttons[button].pressed=true
 assert.equal(read(pad),name)
 assert.equal(read(pad),undefined)
 assert.equal(read(null),undefined)
 pad.buttons=[]
}

// Bow the shovel on a local bump. Release the edge in mid-air. The
// tail, other ski and binding stay independent and the oscillation dies.
const board=flexSki(),out=new T.Vector4(0,0,0,0),zero=new T.Vector3()
function bend(weight,dt,cut){
 board(out,-1,dt,cut,weight,long,zero,zero,new T.Vector3(0,0,1),new T.Vector3(0,1,0),(x,z)=>z>0?.02:0)
}
bend(1,0,true)
assert(out.x>.04&&out.y===0&&out.z===0&&out.w===0)
const loaded=out.x
bend(0,0,false)
assert.equal(out.x,loaded)
bend(0,.05,false)
assert(out.x<0)
bend(0,.45,false)
assert(Math.abs(out.x)<.0001)
console.log('Ski dynamics passed across',Object.keys(skis).length,'ski models, six frame rates, jump clearance, both spin directions, slope recovery and analog controls')
