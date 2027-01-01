import assert from 'node:assert/strict'
import {finishApplause} from '../eventAudio.js'

function recorder(asset){
 const events=[],buffers=[]
 const node={connect(n){this.next=n;return n},disconnect(){}}
 const ctx={
  currentTime:0,
  createBuffer(channels,n,sampleRate){
   const data=new Float32Array(n)
   const buffer={sampleRate,getChannelData:()=>data}
   buffers.push(buffer)
   return buffer
  },
  createGain:()=>({...node,gain:{setTargetAtTime(){}}}),
  createStereoPanner:()=>({...node,pan:{setTargetAtTime(v){this.target=v}}}),
  createBufferSource:()=>({...node,playbackRate:{},stop(t){this.stopped=t},
   start(t,offset,length){events.push({t,gain:this.next.gain.value,pan:this.next.next.pan.value,source:this,offset,length})}})
 }
 const finish=finishApplause(ctx,{},asset)
 const sample=(t,along,speed=15,side=0,camera=along-10,dir=1,rate=1)=>{
  ctx.currentTime=t/rate
  finish({rider:{x:side,z:along,speed},finish:[0,0,0]},t,{x:0,z:camera},dir,0,rate)
 }
 return {sample,events,buffers,finish}
}
function ride(hz,dir=1,rate=1){
 const test=recorder()
 for(let i=0;i<8*hz;i++){
  const t=i/hz
  test.sample(t,Math.min(3,15*(t-3)),t<3.2?15:0,0,Math.min(-8,15*(t-3)-10),dir,rate)
 }
 return test
}
const {events,buffers,finish,sample}=ride(60)
assert.ok(buffers.length===7)
assert.ok(events.every(e=>Number.isFinite(e.t)&&e.t>.6&&e.t<5.95&&e.gain>0&&e.gain<.5))
const count=(a,b)=>events.filter(e=>e.t>=a&&e.t<b).length
const before=count(.6,2.52),peak=count(2.52,3.52),tail=count(3.52,5.95)
assert.ok(before>2&&before<11&&peak>2*before&&peak>tail&&tail>2)
for(const i of [1,2])assert.ok(events.at(-i).t-events.at(-i-1).t>.4,'Last few claps slow individually')
for(const hz of [15,30,120]){
 const run=ride(hz,-1)
 assert.equal(run.events.length,events.length)
 for(const [i,e] of run.events.entries()){
  assert.ok(Math.abs(e.t-events[i].t)<.11)
  assert.ok(Math.sign(e.pan)===-Math.sign(events[i].pan))
 }
}
for(const rate of [.5,2]){
 const run=ride(45,1,rate)
 assert.equal(run.events.length,events.length)
 assert.deepEqual(run.events.map(v=>v.source.playbackRate.value),events.map(v=>v.source.playbackRate.value))
}
for(const b of buffers){
 const pcm=b.getChannelData(0)
 const peak=pcm.reduce((p,x)=>Math.max(p,Math.abs(x)),0)
 assert.ok(peak>.15&&peak<1&&Math.abs(pcm.at(-1))<.002)
}
finish()
assert.ok(events.every(e=>e.source.stopped))
const n=events.length
sample(10,0,0)
sample(11,1,0)
sample(12,-100,25)
sample(13,-6,9,25)
sample(14,-6,9,0,-96)
assert.equal(events.length,n,'No applause for a parked skier, remote camera or rider outside the finish')
sample(15,-28)
assert.ok(events.length>n)
const first=events.at(-1)
sample(4,-131)
assert.ok(first.source.stopped,'Cut away from the finish')
console.log({before,peak,tail,voices:buffers.length})

const sheet={duration:16.5}
for(const rate of [.5,1,2]){
 let loads=0
 const run=recorder(async name=>{assert.equal(name,'fence');loads++;return {buffer:sheet}})
 run.sample(0,-195)
 assert.equal(loads,0)
 run.sample(.25,-130)
 await Promise.resolve()
 for(let i=0;i<80;i++){
  const t=i*.1
  run.sample(t+.4,Math.min(8,18*(t-5)),t<5.4?18:0,0,Math.min(-3,18*(t-5)-10),1,rate)
 }
 const calls=run.events.filter(e=>e.source.buffer===sheet)
 assert.equal(loads,1)
 assert.equal(calls.length,6)
 assert.deepEqual(calls.map(e=>e.source.playbackRate.value),[1,.89,1,1.04,1.13,.80])
 assert.deepEqual(calls.map(e=>Math.sign(e.pan)),[-1,1,-1,1,-1,1])
 assert.deepEqual(calls.map(e=>e.offset+e.length),[6,16.5,16.5,12,16.5,16.5])
 assert(calls.every((e,i)=>!i||calls[i-1].t<e.t))
 assert(calls.every(e=>Math.abs(e.source.next.next.pan.target)>Math.abs(e.pan)))
 run.finish()
 assert(calls.every(e=>e.source.stopped),'Pausing must fade the voices and bells')
}
let resolve
const late=recorder(()=>new Promise(r=>resolve=r))
late.sample(0,-25)
late.sample(.3,-5)
late.finish()
resolve({buffer:sheet})
await Promise.resolve()
late.sample(2,-165)
assert(!late.events.some(e=>e.source.buffer===sheet),'Late decode after leaving the finish')
console.log('Crowd and cowbell cues, late decode, panning, replay speeds and pause passed')
