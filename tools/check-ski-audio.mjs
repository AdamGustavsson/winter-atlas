import assert from 'node:assert/strict'
import {landscape,shelterSound,skiReturn} from '../acoustics.js'
import {skiFoley,texturePCM} from '../skiAudio.js'
import {joinLoop} from '../soundscape.js'

const eye={x:0,y:1802,z:0}
const flat=()=>1800,hill=x=>x>20?1832:1800
const rider={x:0,z:0,speed:14,own:true,lean:.53,skid:0}
const mix=(firm,pose={})=>landscape({eye,ground:1800,rx:1,rz:0,height:hill,
 rider:{...rider,...pose},grooming:()=>firm})
const hard=mix(1),powder=mix(0),air=mix(0,{air:{airborne:true}}),rail=mix(.3,{air:{airborne:true,onRail:true}})
assert.ok(hard.edges.cutoff>powder.edges.cutoff*2&&hard.edges.gain>powder.edges.gain)
assert.equal(air.edges.gain,0)
assert.equal(air.underfoot.grit,0)
assert.ok(rail.underfoot.grit>.5)
assert.equal(hard.underfoot.pan,-mix(1,{lean:-rider.lean}).underfoot.pan)
assert.equal(hard.underfoot.pan<0,true)
const skid={course:.2,yaw:1,skid:.8},brake=mix(1,skid).brake
assert.ok(brake.pan>0&&mix(1,{...skid,yaw:-1}).brake.pan<0)
assert.ok(brake.cutoff>mix(0,skid).brake.cutoff&&brake.gain>mix(0,skid).brake.gain)
assert.ok(brake.speed>mix(1,{...skid,speed:5}).brake.speed)
assert.equal(mix(1,{...skid,air:{airborne:true}}).brake.gain,0)
assert.equal(skiReturn(eye,1,0,flat),undefined)
const wall=skiReturn(eye,1,0,hill)
assert.equal(wall.delay,58/338)
assert.equal(wall.pan,-skiReturn(eye,-1,0,hill).pan)
assert.ok(wall.gain>0&&wall.gain<.3)
const source={gain:1,cutoff:12000,source:{x:50,z:0,y:1803}}
shelterSound(eye,source,flat)
assert.equal(source.gain,1)
shelterSound(eye,source,hill)
assert.ok(source.gain<.5&&source.cutoff<1200)

for(const metal of [false,true]){
 const pcm=texturePCM(24000,metal)
 const peak=pcm.reduce((n,x)=>Math.max(n,Math.abs(x)),0)
 const rms=Math.sqrt(pcm.reduce((n,x)=>n+x*x,0)/pcm.length)
 assert.ok(peak>.25&&peak<.98&&rms>.04)
}
const ctx={currentTime:0,createBuffer(ch,length,hz){
 const pcm=new Float32Array(length)
 return {sampleRate:hz,numberOfChannels:1,length,getChannelData:()=>pcm,copyToChannel:p=>pcm.set(p)}
}}
const starts=[],stops=[],sounds=[]
const parameter=()=>({setTargetAtTime(v,t,lag){
 assert.ok(Number.isFinite(v)&&t>=ctx.currentTime&&lag>0)
}})
function voice(sound){
 const src={playbackRate:parameter(),start(t,offset,duration){starts.push({t,offset,duration,sound,src})},stop(t){stops.push({t,src})}}
 return {gain:parameter(),tone:parameter(),pan:parameter(),src}
}
const skis=skiFoley(ctx,voice,async k=>{sounds.push(k);return {key:k}},joinLoop)
const play=frame=>{ctx.currentTime+=.05;skis(frame?.underfoot)}
play(hard);play(hard);play(air);play(rail);play(rail);play(air);play(powder)
assert.equal(starts.filter(s=>s.src.loop).length,3)
assert.equal(starts.filter(s=>s.duration&&!s.src.loop).length,4) // two contacts and returns
assert.equal(starts.at(-1).t,ctx.currentTime+wall.delay)
play()
assert.ok(stops.some(s=>s.src===starts.at(-1).src))
play(air);play(mix(.2,{z:100}))
assert.ok(starts.at(-1).src.loop,'No impact after a camera cut')
await Promise.resolve()
for(let i=0;i<200;i++)play(hard)
assert.deepEqual(sounds,['breath'])
const breaths=starts.filter(s=>s.sound.key==='breath')
assert.ok(breaths.length>0&&breaths.length<4)
play(mix(1,{own:false}))
assert.ok(stops.some(s=>s.src===breaths.at(-1).src))
console.log('Ski surfaces, loading, rail, air, impact, terrain return, occlusion, cuts, breathing and mute passed')
