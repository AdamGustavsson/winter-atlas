import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {decode} from '../dist/ski/decode.js'
import {skiers} from '../traffic.js'
import {liftPath} from '../lifts.js'
import {shape} from '../liftModels.js'
import {localHeight} from '../valley.js'
import {terminals} from '../pistes.js'
const read=f=>readFileSync(new URL('../dist/ski/'+f,import.meta.url))
const near=shape('skier::0'),far=shape('skier::0:far')
for(const mesh of [near,far]){
 mesh.computeBoundingBox()
 assert(Math.abs(mesh.boundingBox.max.y-1.74)<.04)
}
assert(far.index.count<=near.index.count/10)
// Count every instance in one complete skier against the original budgets.
function budget(parts,maxVertices,maxTriangles){
 let vertices=0,triangles=0
 for(const [mesh,count] of parts){
  vertices+=mesh.attributes.position.count*count
  triangles+=mesh.index.count/3*count
 }
 assert(vertices<=maxVertices && triangles<=maxTriangles,JSON.stringify({vertices,triangles}))
}
budget([[far,1]],144,72)
for(let i=0;i<5;i++){
 const key='skier::'+i
 budget([[shape(key),1]],3972,1392)
 budget([[shape(key+':body'),1],[shape(key+':leg'),4],[shape(key+':boot'),2]],6440,5572)
}
for(const key of ['brevent','montets','houches','balme']){
 const raw=JSON.parse(read(key+'.json')),buf=gunzipSync(read(key+'.dat'))
 const data=decode(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength))
 const sector={...data,data},height=(x,z)=>localHeight(sector,x,z)
 const crowd=skiers(raw.runs,height,{value:1},terminals(raw.lifts.map(liftPath)))
 const tracks=new Set(crowd.map(s=>s.path))
 const bytes=[...tracks].reduce((n,t)=>n+t.samples.byteLength,0)
 const speeds=[[],[]],p={},q={}
 let faded=0,tight=0
 for(const s of crowd){
  if(s.wavelength<52)tight++
  for(let t=0;t<500;t+=.5){
   s.at(t,p);s.at(t+.1,q)
   assert(p.cover>=0&&p.cover<=1)
   if(p.cover>0&&p.cover<1)faded++
   if(p.cover<1||q.cover<1||q.t<p.t)continue
   speeds[Number(s.rate===1)].push(10*Math.hypot(p.x-q.x,p.z-q.z))
   p.y=height(p.x,p.z)
   s.pose(p,{x:p.x,z:p.z})
   assert([p.y,p.pitch,p.yaw,p.lean].every(Number.isFinite))
  }
 }
 const median=speeds.map(a=>a.sort((a,b)=>a-b)[a.length>>1])
 assert(faded&&tight&&tight<crowd.length&&median[0]<median[1]*.8)
 console.log(key,{skiers:crowd.length,tracks:tracks.size,bytes,tight,median})
}
