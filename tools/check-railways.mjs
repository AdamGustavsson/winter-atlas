import {express,expressPose,stations} from '../express.js'
import {expressCar} from '../expressModels.js'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {execFileSync} from 'node:child_process'
import {MathUtils,Vector3} from 'three'
import {tracks,railHeight,onTrack} from '../montenversTrack.js'
import {coach,railSections,snowDepth} from '../railwayModels.js'
import {railFilms,railFlight,progressAt,carPose} from '../railway.js'
import {closeViews} from '../close.js'
import {decode} from '../dist/ski/decode.js'
import {landscape} from '../acoustics.js'
import {rackNoise} from '../soundscape.js'
import {localHeight,obstacles} from '../valley.js'
const read=f=>readFileSync(new URL('../dist/'+f,import.meta.url))
const labels=[]
let triangles=0
function check(g){
 const {position,paint}=g.attributes
 assert.ok(position.array.every(Number.isFinite))
 assert.equal(paint.count,position.count)
 assert.ok(g.index.array.every(k=>k<position.count))
 assert.equal(g.index.count,g.userData.counts.at(-1))
 triangles+=g.index.count/3
}
for(const sign of [-1,0,1])check(expressCar(labels,sign))
for(const [d,name,,time,wait] of stations){
 assert.equal(progressAt(express,time),d)
 assert.equal(progressAt(express,time+wait),d)
 assert.equal(progressAt(express,time+wait/2),d)
}
for(const s of railSections())check(s.draw(labels))
for(const i of [0,1])for(const motor of [true,false])check(coach(labels,i,motor))
assert.ok(stations.every(([,name])=>labels.includes(name.toUpperCase())))
assert.ok(labels.includes('ANNE')&&labels.includes('NID D’AIGLE'))
// The gap between streamed ski squares uses the valley DEM.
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
for(const [i,track] of tracks.entries()){
 const film=railFilms[i],{from,to,duration}=film
 const sectors=film.sectors.map(key=>{
  const buf=gunzipSync(read('ski/'+key+'.dat'))
  const data=decode(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength))
  return {x:data.x,z:data.z,w:data.w,data,above:obstacles(data,[],[])}
 })
 function above(x,z,r){
  return sectors.find(s=>Math.min(x-s.x,z-s.z,s.x+s.w-x,s.z+s.w-z)>4)?.above(x,z,r)??-Infinity
 }
 function height(x,z){
  let h=sample(dem,3200,Math.max(0,(x+11000)/8),Math.max(0,(z+11600)/8))*.1
  if(x>=-2048&&x<6142&&z>=-5376&&z<6910)h+=(sample(detail,4096,(x+2048)/2,(z+5376)/2)-128)/13
  if(z< -11216)h=lerp(sample(far,1536,(x+36600)/50,(z+37200)/50)*.1,h,smoothstep((z+11600)/8,3.2,48))
  for(const s of sectors){
   const d=Math.min(x-s.x,z-s.z,s.x+s.w-x,s.z+s.w-z)
   if(d<4)continue
   const w=smoothstep(d,4,130)*(1-smoothstep(z,-3230,-3010)*(1-smoothstep(Math.abs(x),470,680)))
   h=lerp(h,localHeight(s,x,z),w)
   break
  }
  return railHeight(x,z,h)
 }
 assert.equal(closeViews[i===2?54:50+i][0],film.title)
 for(const j of i===2?[54,55]:[50+i,52+i]){
  const [,x,,z]=closeViews[j]
  assert.ok(track.points.some(p=>Math.hypot(p.x-x,p.z-z)<9))
 }
 assert.equal(progressAt(film,0),from)
 assert.equal(track.points.filter((p,j,a)=>p.type===-1&&a[j-1]?.type!==-1).length,i===2?3:2)
 let gap=Infinity,grades=0,distance=0
 for(let j=1;j<track.points.length;j++){
  const p=track.points[j-1],q=track.points[j]
  assert.ok(q.d>p.d&&q.d-p.d<8.5)
  grades=Math.max(grades,Math.abs((q.y-p.y)/(q.d-p.d)))
  distance+=Math.hypot(q.d-p.d,q.y-p.y)
  // Abutments can overlap a DEM bank. Leave both running rails clear,
  // but preserve low terrain under the interior of a viaduct.
  if(p.type===1){
   for(const side of [-1,0,1]){
    const x=p.x-Math.sin(p.a)*side,z=p.z+Math.cos(p.a)*side
    assert.ok(onTrack(x,z))
    assert.ok(railHeight(x,z,p.y+5)<p.y-.25,'Buried bridge at '+p.d)
    if(track.points[j-2]?.type===1&&q.type===1)
     assert.equal(railHeight(x,z,p.y-15),p.y-15,'Filled bridge at '+p.d)
   }
  }
  if(p.type===0&&track.points[j-2]?.type===0&&q.type===0){
   assert.ok(onTrack(p.x,p.z))
   for(const side of [-1,0,1]){
    const x=p.x-Math.sin(p.a)*side,z=p.z+Math.cos(p.a)*side
    gap=Math.min(gap,p.y-height(x,z))
   }
  }
 }
 for(const aspect of [16/9,390/844]){
  const frames=railFlight(film,height,aspect,above)
  assert.equal(frames.length,duration*10+1)
  let last=from,clear=Infinity,rotation=0,speed=0,turnAt,lowAt,fastAt
  const direction=new Vector3()
  for(const [k,f] of frames.entries()){
   assert.ok(f.every(Number.isFinite))
   const t=k/10,d=Math.min(to,progressAt(film,t))
   assert.ok(d>=last&&d-last<=(i===2?4.3:3.1))
   last=d
   for(const sign of i===2?[-1,0,1]:[-1,1])assert.ok((i===2?expressPose:carPose)(track,d,sign).every(Number.isFinite))
   const [x,y,z,X,Y,Z]=f
   const aim=new Vector3(X-x,Y-y,Z-z).normalize()
   if(k){
    const ang=direction.angleTo(aim)*1800/Math.PI
    const a=frames[k-1],s=10*Math.hypot(x-a[0],y-a[1],z-a[2])
    if(ang>rotation){rotation=ang;turnAt=t}
    if(s>speed){speed=s;fastAt=t}
   }
   direction.copy(aim)
   const level=y-height(x,z)
   if(level<clear){clear=level;lowAt=t}
  }
  console.log(film.kind,aspect,{gap,grades,distance,clear,rotation,speed,turnAt,fastAt,lowAt})
  assert.equal(last,to)
  assert.ok(clear>6,'Low railway camera at '+lowAt)
  assert.ok(rotation<27,'Abrupt turn at '+turnAt)
  assert.ok(speed<94,'Abrupt flight at '+fastAt)
  assert.ok(grades<(i===2?.094:.31)&&gap>.25)
  assert.ok(Math.abs(distance-[5394,8469,22684][i])<2)
 }
}
console.log({triangles})

const stop=railFilms[1].to
assert.equal(snowDepth(stop+18,0),0)
let covered=0,exposed=0
for(let d=stop+50;d<7900;d++){
 if(snowDepth(d,.23)>.081)covered++
 if(snowDepth(d,.5)<.18)exposed++
}
assert.ok(covered>2100&&exposed>2600)
const hear=(pace,tunnel)=>landscape({eye:{x:0,y:1100,z:0},ground:1098,rx:1,rz:0,
 height:()=>1098,rail:[{x:21,y:1099,z:5,pace,tunnel}]}).rack
assert.equal(hear(0,false).gain,0)
assert.ok(hear(1,false).gain>hear(1,true).gain&&hear(1,false).pan>0)
for(const hz of [44100,48000]){
 const sound=rackNoise(hz)
 assert.ok(sound.every(v=>Number.isFinite(v)&&Math.abs(v)<.96))
 assert.ok(Math.sqrt(sound.reduce((a,n)=>a+n*n,0)/sound.length)>.036)
}
