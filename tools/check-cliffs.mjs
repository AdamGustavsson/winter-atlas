import {freeRun,skiCheckpoint} from '../freeride.js'
import {descend,terminals,fenced} from '../pistes.js'
import {readFileSync as file} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {decode} from '../dist/ski/decode.js'
import {mountainLines,trimLips} from '../bigMountain.js'
import {localHeight,obstacles} from '../valley.js'
import {liftPath,pisteFixtures} from '../lifts.js'
import {skis} from '../skis.js'
import {cliffFlights} from '../airs.js'
const random=Math.random
assert.equal([...cliffFlights(0,0,0,14,(x,z)=>100-1.2*z,()=>-Infinity)].length,0)
for(const key of ['brevent','montets']){
 const data=decode(gunzipSync(file(new URL('../dist/ski/'+key+'.dat',import.meta.url))).buffer),s={...data,data},h=(x,z)=>localHeight(s,x,z)
 const lines=mountainLines(key)
 trimLips(data,lines,h)
 const raw=JSON.parse(file(new URL('../dist/ski/'+key+'.json',import.meta.url))),paths=raw.lifts.map(liftPath),trees=obstacles(data,[],paths),above=fenced(trees,pisteFixtures(raw.runs,paths,h),h)
 for(const line of lines){
  const counts=[]
  for(const seed of [.1,.6,.93]){
   Math.random=()=>seed
   const ride=descend(line,h,above,'follow',terminals(paths),[],0,{trees})
   Math.random=random
   const helmet=ride.cameraFor('ski')
   const extras=ride.flights.filter(j=>!ride.jumps.includes(j))
   counts.push(extras.length)
   assert(extras.length>0)
   assert.equal(ride.next.length,ride.jumps.length)
   for(const j of extras){
    const t=j.time+j.duration/2,i=Math.round(t*10)
    assert(ride.air(t).airborne&&ride.air(t).trick==='straight')
    assert.deepEqual(helmet[i].slice(7,9),ride[i].slice(7,9))
    const d=j.duration*j.speed
    const floor=h(j.x+d*Math.sin(j.yaw),j.z+d*Math.cos(j.yaw))
    assert(Math.abs(floor-j.y-j.duration*(j.vy-4.905*j.duration))<.001)
    assert(j.impact<10.5)
    const start={x:j.x,z:j.z,yaw:j.yaw,speed:j.speed*Math.hypot(1,j.grade),mountain:true}
    assert(freeRun(start,h,above)(1/120,{}).rider.air?.airborne)
    assert(!freeRun(start,h,()=>Infinity)(1/120,{}).rider.air?.airborne)
    for(const keys of [{brake:true},{jump:true}])assert(!freeRun(start,h,above)(1/120,keys).rider.air?.airborne)
   }
   if(line.id!=='pourrie')continue
   // Leave the gate without steering or pressing Jump. The opening
   // sidehill used to keep both skis glued to the rock band at 43 km/h.
   const [x,z,yaw,lean]=ride[0].slice(7),speed=Math.hypot(ride[1][7]-x,ride[1][8]-z)*10
   const start={...skiCheckpoint({x,z,yaw,lean,speed},h),mountain:true,gear:skis[line.competition.skier.skis]}
   for(const hz of [30,60,120]){
    const run=freeRun(start,h,above,h,()=>0)
    let peak=0,crossed=false
    for(let i=0;i<4*hz;i++){
     const {rider:r}=run(1/hz,{})
     if(r.air?.airborne){
      peak=Math.max(peak,r.air.y-h(r.x,r.z))
      if(Math.abs(r.speed*3.6-43)<1)crossed=true
     }
    }
    assert(crossed&&peak>1.5)
   }
  }
  console.log(line.id,'additional cliff jumps',counts)
 }
}
