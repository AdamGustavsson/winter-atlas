import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {decode} from '../dist/ski/decode.js'
import {localHeight} from '../valley.js'
import {execFileSync} from 'node:child_process'
import {Object3D,MathUtils,Vector3} from 'three'
import {climb,east,west,roads,roadHeight,onRoad} from '../blanche.js'
import {planeHeight} from '../terrain.js'
import {railHeight} from '../montenversTrack.js'
import {platform} from '../tunnel.js'
import {lining,borePoint,limit} from '../bore.js'
import {carriageways,trafficPose,orientVehicle} from '../motorway.js'
import {roadFilm,roadFlight} from '../roadFlight.js'

const labels=[]
const parts=[...carriageways(labels),platform(labels)].map(p=>p.geometry)
for(const g of [...parts,...lining()]){
 const n=g.attributes.position.count
 assert.ok(g.index.array.every(i=>i<n))
 for(const attr of Object.values(g.attributes)){
  assert.equal(attr.count,n)
  assert.ok(attr.array.every(Number.isFinite))
 }
}
for(const label of ['TUNNEL DU MONT BLANC','PÉAGE','N 205'])assert.ok(labels.includes(label))
const xyz=p=>new Vector3(p.x,p.y,p.z)
assert.ok(xyz(east.sample(east.length)).equals(xyz(climb.sample(0))))
assert.ok(xyz(west.sample(0)).equals(xyz(climb.sample(0))))
assert.ok(limit>7600&&limit<7700)
for(const road of roads){
 for(const [i,p] of road.points.entries()){
  if(i)assert.ok(p.d>road.points[i-1].d)
  if(p.t!==0)continue
  assert.ok(onRoad(p.x,p.z))
  const h=railHeight(p.x,p.z,roadHeight(p.x,p.z,p.y))
  assert.ok(h<=p.y-.1,'Road buried at '+p.d)
 }
}
// Both the cab and the headlamps face local +X. Compare that exact
// rendered direction to displacement on both lanes, including merges.
for(const reverse of [false,true])for(const outer of [false,true]){
 const model=new Object3D()
 let last,wraps=0,worst=1
 for(let i=0;i<29000;i++){
  const p=trafficPose(i/20,reverse,outer)
  assert.ok([p.x,p.y,p.z,p.a,p.slope,p.speed].every(Number.isFinite))
  if(last){
   const motion=xyz(p).sub(xyz(last)),step=motion.length()
   if(step>12000)wraps++
   else{
    assert.ok(step>0&&step<1.6,'Traffic jump at '+i/20+' of '+step)
    orientVehicle(model,last)
    const nose=new Vector3(1,0,0).applyQuaternion(model.quaternion)
    const forward=nose.dot(motion.normalize())
    worst=Math.min(forward,worst)
    assert.ok(forward>.95,'Wrong heading at '+i/20+' of '+forward)
   }
  }
  last=p
 }
 assert.equal(wraps,1)
 console.log({reverse,outer,worst})
}
const raw=execFileSync('python3',['-c',`import sys
import numpy as np
from PIL import Image
a=np.asarray(Image.open('alps.png'),dtype='uint16')
sys.stdout.buffer.write((256*a[:,:,0]+a[:,:,1]).astype('<u2').tobytes())
f=np.asarray(Image.open('far.png'),dtype='uint16')
sys.stdout.buffer.write((256*f[:,:,0]+f[:,:,1]).astype('<u2').tobytes())
sys.stdout.buffer.write(np.asarray(Image.open('survey.jpg'),dtype='uint8').tobytes())`],{cwd:new URL('../dist/',import.meta.url),maxBuffer:60e6})
const dem=new Uint16Array(raw.buffer,raw.byteOffset,3200*3200),far=new Uint16Array(raw.buffer,raw.byteOffset+3200*3200*2,1536*1536),detail=raw.subarray((3200*3200+1536*1536)*2)
function sample(a,n,x,z){
 const k=n*Math.floor(z)+Math.floor(x),u=x%1,v=z%1
 return (a[k]*(1-u)+a[k+1]*u)*(1-v)+(a[k+n]*(1-u)+a[k+n+1]*u)*v
}
const {smoothstep,lerp}=MathUtils
const buf=gunzipSync(readFileSync(new URL('../dist/ski/houches.dat',import.meta.url)))
const data=decode(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength))
const sector={x:data.x,z:data.z,w:data.w,data}
function height(x,z){
 const u=Math.max(0,(x+11000)/8)
 let h=sample(dem,3200,u,(z+11600)/8)*.1
 if(x>=-2048&&x<6142&&z>=-5376&&z<6910)h+=(sample(detail,4096,(x+2048)/2,(z+5376)/2)-128)/13
 if(u<48)h=lerp(sample(far,1536,(x+36600)/50,(z+37200)/50)*.1,h,smoothstep(u,3.2,48))
 const d=Math.min(x-data.x,z-data.z,data.x+data.w-x,data.z+data.w-z)
 if(d>4)h=lerp(h,localHeight(sector,x,z),smoothstep(d,4,130))
 return railHeight(x,z,roadHeight(x,z,h))
}
// Include the spans and shoulders, where the base DEM can cross a deck
// even when all of the surveyed road nodes have good clearance. Use the
// actual grid diagonal at each of the flight's near and middle distances.
assert.equal(roadFilm.stages.find(([s])=>s===roadFilm.start)?.[1],'Les Chavants')
for(const spacing of [0,1.5625,3.125,6.25]){
 let clearance=Infinity
 for(const road of roads)for(let d=0;d<road.length;d++){
  const p=road.sample(d)
  if(p.t<0)continue
  for(let i=-4;i<=4;i++){
   const q=road.sample(d,p.w*i/4)
   const h=spacing?planeHeight(q.x,q.z,spacing,height):height(q.x,q.z)
   assert.ok(h<q.y-.05,'Snow covers pavement at '+[q.x,q.z,spacing])
   clearance=Math.min(clearance,q.y-h)
  }
 }
 console.log({spacing,clearance})
}
// A span must preserve the valley floor. A zero-height texel beside
// an abutment used to pull the interpolated slope hundreds of metres down.
for(const road of roads)for(let d=0;d<road.length;d+=.5){
 const p=road.sample(d)
 if(p.t!==1)continue
 for(let side=-12;side<=12;side+=.5){
  const q=road.sample(d,side)
  assert.ok(roadHeight(q.x,q.z,q.y-12)>=q.y-12.01,'Terrain hole at '+[q.x,q.z])
 }
}
const span=east.sample(1100)
assert.equal(roadHeight(span.x,span.z,span.y-45),span.y-45)
for(const aspect of [16/9,390/844]){
 const frames=roadFlight(height,aspect)
 assert.equal(frames.length,roadFilm.duration*10+1)
 let last,angle,speed=0,rotation=0,clear=Infinity,low,turn
 for(const [i,f] of frames.entries()){
  const p=new Vector3(...f),dir=new Vector3(...f.slice(3)).sub(p)
  assert.ok(f.every(Number.isFinite)&&dir.length()>5)
  if(i){
   speed=Math.max(speed,10*p.distanceTo(last))
   const rate=angle.angleTo(dir)*1800/Math.PI
   if(rotation<rate){rotation=rate;turn=i/10}
  }
  if(i<3940){
   const h=p.y-height(p.x,p.z)
   if(clear>h){clear=h;low=i/10}
  }else{
   const t=i/10-394,d=6*t+1.5*Math.min(20,t)**2+60*Math.max(0,t-20)-5.5*Math.max(0,t-110)**2
   assert.ok(d<limit-500)
   const centre=xyz(borePoint(d))
   centre.y+=4.52
   assert.ok(centre.distanceTo(p)<.5,[i,centre.distanceTo(p)])
  }
  last=p;angle=dir
 }
 console.log({aspect,clear,low,speed,rotation,turn})
 assert.ok(clear>4&&speed<160&&rotation<40)
}
