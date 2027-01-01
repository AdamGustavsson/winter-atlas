import assert from 'node:assert/strict'
import {freeRun} from '../freeride.js'
import {landingLoad} from '../skiImpact.js'
import {judgeRun} from '../competitionHud.js'
import {selectSnow} from '../snowDay.js'

// A small angular difference should make a small difference to load
// even at the old binary 60 degree boundary.
const reference={rate:4,speed:19,impact:6}
const load=(angle,cm=0)=>landingLoad(reference,angle*Math.PI/180,cm/45)
assert(load(60.01)>load(59.99)&&load(60.01)-load(59.99)<.001)
assert(load(59,45)<load(59,28)&&load(59,28)<load(59,6)&&load(59,6)<load(59))
assert.equal(load(-57),load(57))
assert.equal(load(0),0)
assert.equal(landingLoad({...reference,rate:0},1,0),0)

// Only change the input after the first frame with the skis on snow.
function land(hz,sign,steer,speed=22,delay=0){
 const snow=(x,z)=>2000-.12*Math.max(0,z-17)
 const run=freeRun({x:0,z:0,speed,yaw:0},snow)
 const judge=judgeRun({start:[0,0],finish:[0,100,0]})
 const samples=[]
 let previous,touch=null,first,post,scored=false,peak=0
 for(let i=0;i<3*hz;i++){
  const t=i/hz
  const turn=sign*(t<.46?0:touch===null||t<touch+delay?1:steer)
  const {rider:r,elapsed}=run(1/hz,{jump:t<.5,left:turn>0?turn:0,right:turn<0?-turn:0})
  const result=judge(r,elapsed)
  if(previous?.air?.airborne&&!r.air?.airborne){
   touch=elapsed;first=r
   assert.equal(r.air?.settling,true)
   assert.deepEqual(run(0,{}).rider,r,'a pause cannot spend balance')
  }
  if(!touch||elapsed===touch)samples.push([r.x,r.z,r.speed,r.yaw])
  if(r.air?.settling)assert.equal(result.marks[4],0,'no airborne points before the edge settles')
  scored ||= result.marks[4]>0
  peak=Math.max(peak,r.air?.strain||0)
  if(touch&&(r.crash||r.air?.after>=.32)){
   post=r;break
  }
  previous=r
 }
 assert(first&&post)
 return {first,samples,post,peak,scored}
}
for(const hz of [20,24,30,48,60,90,120,144])for(const sign of [-1,1]){
 const fall=land(hz,sign,1),save=land(hz,sign,-1)
 assert.deepEqual(save.samples,fall.samples)
 assert(fall.post.crash?.caught&&!fall.scored)
 assert(fall.post.air.after>.08&&fall.post.air.after<.2)
 assert(save.post.air.saved&&save.scored&&!save.post.crash)
 assert(save.post.speed>9&&save.post.speed<save.first.speed)
 assert(fall.peak>save.peak)
 assert(land(hz,sign,-1,22,.17).post.crash?.caught,'too late to recover')
}
const soft=land(60,1,1,18),hard=land(60,1,1)
assert(soft.first.air.error>Math.PI/3&&!soft.post.crash)
selectSnow('storm')
const storm=land(60,1,1)
assert(!storm.post.crash&&storm.peak<hard.peak)
selectSnow('firm')
console.log('Same contact, two outcomes at 20–144 Hz. Air credit waits for recovery.',{
 angle:hard.first.air.error*180/Math.PI,fallAt:hard.post.air.after,
 slowAngle:soft.first.air.error*180/Math.PI,slow:soft.peak,storm:storm.peak
})
