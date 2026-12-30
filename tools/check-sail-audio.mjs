import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {sailMix,sailNoise} from '../flightAudio.js'
import {route} from '../flightPath.js'
import {joinLoop} from '../soundscape.js'
const samples=sailNoise(24000)
const peak=samples.reduce((n,x)=>Math.max(n,Math.abs(x)),0)
assert.ok(peak>.25&&peak<1)
const wrap=joinLoop({sampleRate:24000,numberOfChannels:1,length:samples.length,getChannelData:()=>samples},.85)
assert.ok(wrap.loopEnd>wrap.loopStart)
const camera=new PerspectiveCamera(),pilot=new Vector3()
const real=t=>route(t,()=>1200).at
const hear=(t,live)=>sailMix(t,live,pilot,camera,true)
assert.equal(hear(0).gain,0)
assert.equal(hear(180).gain,0)
assert.equal(sailMix(82,null,undefined,camera).gain,0)
for(let i=0;i<180*30;i++){
 const t=i/30
 pilot.copy(real(t))
 camera.position.copy(pilot).add(new Vector3(12,4,0))
 const a=hear(t)
 assert.ok(a.gain>=0&&a.gain<=.44)
 if(t<12||t>=169.55)continue
 assert.ok(a.pan<0&&a.pan>=-1)
 camera.position.x-=24
 const b=hear(t)
 assert.ok(b.pan>0&&b.pan<=1)
 camera.position.x+=140
 const d=hear(t)
 assert.ok(d.gain<a.gain&&d.cutoff<b.cutoff)
}
camera.position.set(0,0,0);pilot.set(0,0,0)
const straight={speed:9.6,bank:0,yaw:0,free:true}
assert.ok(hear(125,{...straight,bank:.5}).gain>hear(125,straight).gain)
assert.ok(hear(125,{...straight,speed:14}).speed>hear(125,straight).speed)
assert.equal(hear(301,{...straight,landingTime:179}).gain,0)
console.log('Canopy source tested through 5400 poses, crossed cameras, distance, turns, free flight and landing')
