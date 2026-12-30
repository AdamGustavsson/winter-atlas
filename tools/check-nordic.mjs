import {readFileSync as file} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import * as T from 'three'
import {nordicFilm,nordicLabels,nordicProfile,nordicScene} from '../nordic.js'
import {nordicGrooming,onNordic} from '../nordicPath.js'
import {decode} from '../dist/ski/decode.js'
import {buildings} from '../village.js'
import {localHeight,obstacles} from '../valley.js'
import {liftPath} from '../lifts.js'
import {prepareChairSnow} from '../chairSpecs.js'

const read=f=>file(new URL('../dist/'+f,import.meta.url))
const raw=gunzipSync(read('ski/brevent.dat'))
const data=decode(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))
const town=gunzipSync(read('village.dat'))
const shells=buildings(new Int16Array(town.buffer,town.byteOffset,town.byteLength/2))
const paths=JSON.parse(read('ski/brevent.json')).lifts.map(liftPath)
prepareChairSnow(data,paths)
const solid=obstacles(data,shells,paths)
const area={...data,data},snow=(x,z)=>localHeight(area,x,z)
const film=nordicScene(snow),{route,runner,duration}=film
const camera=new T.PerspectiveCamera(51,1.6,.1,52000)
const frame=(t,live)=>film.frameRescue(t,camera,live)
assert.equal(nordicProfile.metres,Math.round(route.length))
assert.equal(nordicFilm.duration,duration)
for(const [time,title] of film.stages){
 assert(time>=0&&time<duration&&nordicLabels[title])
 const r=route.sample(time)
 console.log(title,time,r.distance.toFixed(1),r.at.y.toFixed(2),r.status)
}
// Sample both sizes of the markings sheet and the actual packed forest
// sector. Guard against summer road paint crossing the winter line.
for(const divisor of [1,2]){
 const roads=new Uint8Array(4096*3000/divisor**2)
 nordicGrooming(roads,divisor)
 for(let d=0;d<route.length;d++){
  for(const off of [-2,0,2]){
   const {x,z}=route.at(d,off)
   assert(onNordic(x,z))
   const k=Math.floor((x+2600)/(1.6*divisor))+Math.floor((z+6200)/(1.6*divisor))*4096/divisor
   assert.equal(roads[k],128)
  }
 }
 assert.equal(roads.some((v,i)=>v&&i<400000),false)
}
let hit=0,hidden=0,low=Infinity,high=-Infinity
for(let d=0;d<route.length;d+=.45){
 const {x,z,y}=route.at(d)
 if(solid(x,z,3.55)>y+.15){
  if(hit<3)console.log('Obstacle',d,x,z,y,solid(x,z,3.55))
  hit++
 }
 low=Math.min(low,y);high=Math.max(high,y)
}
assert.equal(hit,0)
function clearance(a,b,c,d){
 const ray=new T.Ray(a,b.clone().sub(a).normalize()),near=new T.Vector3()
 const sq=ray.distanceSqToSegment(c,d,near)
 return near.distanceToSquared(a)<=b.distanceToSquared(a)?Math.sqrt(sq)
  :new T.Line3(c,d).closestPointToPoint(b,true,near).distanceTo(b)
}
let sink=1,clear=0,tip=1,headroom=Infinity,leg=0,elbow=1,skigap=1,step=0,shaft=1
const prev=new T.Vector3(),v=new T.Vector3()
const end=(part,z)=>new T.Vector3(0,0,z).applyMatrix4(part.ski.matrix)
for(let i=0;i<duration*10+1;i++){
 const pose=frame(i*.1),r=film.motion,{x,y,z}=camera.position
 assert(pose.every(Number.isFinite))
 if(i>0)step=Math.max(step,prev.distanceTo(camera.position))
 prev.copy(camera.position)
 headroom=Math.min(headroom,y-snow(x,z))
 if(solid(x,z,.22)>y){
  if(hidden<3)console.log('Hidden',i,x,y,z,solid(x,z,.22))
  hidden++
 }
 const mix={}
 r.mix(mix);assert(Number.isFinite(mix.edges.gain))
 assert(nordicLabels[r.status])
 runner.root.updateMatrixWorld()
 const [left,right]=runner.both
 skigap=Math.min(skigap,clearance(end(left,-.92),end(left,.965),end(right,-.92),end(right,.965)))
 for(const a of runner.both){
  shaft=Math.min(shaft,clearance(a.pole.position,a.tip,a.knee.position,a.ankle))
  const upper=a.elbow.position.clone().sub(a.shoulder.position),lower=a.pole.position.clone().sub(a.elbow.position)
  assert(Math.abs(upper.length()-.328)<1e-5&&Math.abs(lower.length()-.318)<1e-5)
  elbow=Math.min(elbow,upper.z*lower.y-upper.y*lower.z)
  leg=Math.max(leg,a.hip.position.distanceTo(a.ankle))
  assert(Math.abs(a.tip.distanceTo(a.pole.position)-1.48)<1e-6)
  v.set(0,-1.48,0).applyMatrix4(a.pole.matrixWorld)
  tip=Math.min(tip,v.y-snow(v.x,v.z))
  let gap=1
  for(let j=-9;j<=8;j++)for(const side of [-.023,.023]){
   v.set(side,0,j*.097).applyMatrix4(a.ski.matrixWorld)
   gap=Math.min(gap,v.y-snow(v.x,v.z))
  }
  sink=Math.min(sink,gap)
  if(r.style==='double'&&r.poling>.999)clear=Math.max(clear,gap)
 }
}
console.log({hit,hidden,low,high,sink,clear,tip,headroom,leg,elbow,skigap,shaft,step})
assert.equal(hidden,0)
assert(headroom>1&&step<.78)
assert(sink>-.011&&clear<.025&&tip>-.002)
assert(elbow>.01&&leg<.816&&skigap>.08&&shaft>.1)
let calls=0
runner.root.traverse(o=>{
 if(!o.isMesh)return
 calls++
 o.geometry.computeBoundingBox()
 if(o.parent===runner.head){
  const size=o.geometry.boundingBox.getSize(v)
  assert(size.x<.24&&size.y<.3&&size.z<.26,'Head equipment exceeds fit')
 }
})
assert(calls<30)

// Verify the loaded section of each stroke against fixed points in
// world space. A frozen pose with a moving athlete fails this check.
for(const time of [14,48,90]){
 const last={},style=route.sample(time).style
 let drift=0,held=0,count=0
 for(let k=0;k<360;k++){
  frame(time+k/120)
  const r=film.motion
  runner.root.updateMatrixWorld()
  for(const a of runner.both){
   const offset=style==='classic'&&a.s<0?.5:0
   const phase=(r.beat*.5+offset)%1
   if(phase>.02&&phase<.233){
    const tip=a.tip.clone().applyMatrix4(runner.root.matrixWorld)
    if(last[a.s]){
     drift=Math.max(drift,tip.distanceTo(last[a.s]));count++
    }
    last[a.s]=tip
   }else last[a.s]=null
   if(style==='classic'&&phase>.851&&phase<.907){
    const foot=new T.Vector3().applyMatrix4(a.ski.matrixWorld)
    if(a.prev)held=Math.max(held,Math.hypot(a.prev.x-foot.x,a.prev.z-foot.z))
    a.prev=foot
   }else a.prev=null
  }
 }
 console.log(style,{count,drift,held})
 assert(count>80&&drift<.002&&held<.003)
}

for(const view of ['follow','ski']){
 film.view=view
 for(const t of [0,2.7,37,44,74,78,91,181,383,423,611,655]){
  frame(t)
  const before=film.motion.at,eye=camera.position.clone()
  const tick=film.takeOver(t)
  frame(t,tick(0))
  assert(before.distanceTo(film.motion.at)<1e-8)
  assert(eye.distanceTo(camera.position)<1e-8)
  assert(camera.position.y>snow(camera.position.x,camera.position.z)+.9)
 }
}

function controls(hz){
 const tick=film.takeOver(15)
 let r=tick(0)
 function ride(seconds,keys){
  for(let i=0;i<seconds*hz;i++)r=tick(1/hz,keys)
 }
 ride(2,{push:true,jump:true})
 assert(r.style==='skate'&&Math.abs(r.off)<.01)
 ride(1,{push:true,right:.42})
 assert(r.off<-.5&&r.off>-.85)
 ride(2,{push:true,jump:true})
 assert(r.style==='double'&&Math.abs(r.off+1.42)<.01)
 const hold=tick(0)
 assert.deepEqual(tick(0),hold)
 ride(1,{push:true})
 ride(1,{push:true,jump:true})
 assert.equal(r.style,'classic')
 ride(2,{brake:true})
 assert.equal(r.speed,0)
 const end=r
 ride(1,{left:true,brake:true})
 assert.equal(r.off,end.off)
 return r
}
const sample=controls(60)
for(const rate of [15,24,30,90,120,144])assert(sample.at.distanceTo(controls(rate).at)<1e-6)
for(let style=0;style<3;style++){
 const tick=film.takeOver(0)
 let r=tick(0)
 for(let j=0;j<600*30&&!r.ended;j++)r=tick(1/30,{push:true,jump:j%4===0&&j<style*4})
 assert.equal(r.ended,'bouchet')
 assert.equal(r.distance,route.length)
 assert.equal(r.speed,0)
 assert.deepEqual(tick(1/60),r)
}
console.log('Nordic loop passed terrain, contact, camera and manual controls at 15–144 Hz')
