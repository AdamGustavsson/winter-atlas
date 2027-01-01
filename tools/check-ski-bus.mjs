import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {execFileSync} from 'node:child_process'
import {MathUtils} from 'three'
import {unpackHeight} from '../heightSheets.js'
import {decode} from '../dist/ski/decode.js'
import {buildings} from '../village.js'
import {skiWalls} from '../skiWalls.js'
import {fitMairieLodges,obstacles,localHeight} from '../valley.js'
import {railHeight} from '../montenversTrack.js'
import {roadHeight} from '../blanche.js'
import {busFilms,busFlight,busDeck,busProfile} from '../skiBus.js'
import {busParts} from '../skiBusModels.js'
import {onBusRoad} from '../skiBusPath.js'

const {smoothstep,lerp}=MathUtils
const read=f=>readFileSync(new URL('../dist/'+f,import.meta.url))
const map=gunzipSync(read('village.dat'))
const shells=buildings(new Int16Array(map.buffer,map.byteOffset,map.byteLength/2))
const cache=new Map()
function load(key){
 if(cache.has(key))return cache.get(key)
 const buf=gunzipSync(read('ski/'+key+'.dat'))
 const data=decode(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength))
 fitMairieLodges(data)
 const s={...data,data}
 s.solid=obstacles(data,shells,[])
 s.walls=skiWalls(data,shells,[],(x,z)=>localHeight(s,x,z))
 cache.set(key,s)
 return s
}
const main=skiWalls(null,shells,[],()=>1050)
const dem=unpackHeight(gunzipSync(read('heights/alps.dat')),3200).heights
const far=unpackHeight(gunzipSync(read('heights/far.dat')),1536).heights
const bake=process.argv.includes('--profiles')
const survey=bake&&execFileSync('python3',['-c',`import sys
from PIL import Image
sys.stdout.buffer.write(Image.open("survey.jpg").tobytes())`],{cwd:new URL('../dist',import.meta.url),maxBuffer:28e6})
function sample(a,n,x,z){
 const k=n*Math.floor(z)+Math.floor(x),u=x%1,v=z%1
 return lerp(lerp(a[k],a[k+1],u),lerp(a[k+n],a[k+n+1],u),v)
}
const profiles=[]
for(const film of busFilms){
 const then=performance.now(),{number,stops,track}=film,{stages,duration}=track
 const sectors=film.sectors.map(load)
 function inside(s,x,z){return Math.min(x-s.x,z-s.z,s.x+s.w-x,s.z+s.w-z)}
 function area(x,z){return sectors.find(s=>inside(s,x,z)>4)}
 function above(x,z,r){return area(x,z)?.solid(x,z,r)??-Infinity}
 function height(x,z){
  const u=(x+11000)/8,v=(z+11600)/8
  let h=sample(dem,3200,u,Math.max(0,v))*.1
  if(survey&&x>=-2048&&x<6142&&z>=-5376&&z<6910)h+=(sample(survey,4096,(x+2048)/2,(z+5376)/2)-128)/13
  if(v<48)h=lerp(sample(far,1536,(x+36600)/50,(z+37200)/50)*.1,h,smoothstep(v,3.2,48))
  const s=area(x,z)
  if(s){
   const w=smoothstep(inside(s,x,z),4,130)*(1-smoothstep(z,-3230,-3010)*(1-smoothstep(Math.abs(x),470,680)))
   h=lerp(h,localHeight(s,x,z),w)
  }
  return railHeight(x,z,roadHeight(x,z,h))
 }
 assert.equal(stops.length,[9,23,26,7][film.index])
 assert.equal(stages.length,stops.length)
 assert.equal(stages[0][0],0)
 if(!bake){
  assert.equal(film.duration,duration)
  assert.deepEqual(film.stages,stages)
 }
 const parts=busParts(film)
 for(const g of [parts.body,parts.leaf,parts.wheel,parts.windows,...parts.stops]){
  const {paint,position}=g.attributes
  assert.ok(position.array.every(Number.isFinite))
  assert.equal(paint.count,position.count)
  assert.ok(g.index.array.every(k=>k<position.count))
 }
 assert.ok(parts.labels.includes(stops.at(-1).toUpperCase()))
 const deck=busDeck(film,height)
 for(const [j,[t]] of stages.entries()){
  const p=deck.sample(t+1.24)
  assert.equal(p.stop,j)
  assert.equal(p.speed,0)
  assert.equal(p.door,1)
  assert.equal(track.pose(t).d,p.d)
 }
 let wallHits=0,treeHits=0
 for(let i=0;i<=track.n;i++){
  const x=track.bx[i],z=track.bz[i],dx=track.tx[i],dz=track.tz[i]
  assert.ok(onBusRoad(x,z))
  for(let d=-parts.front+.42;d<parts.front;d+=.83){
   const X=x+d*dx,Z=z+d*dz,s=area(X,Z)
   if((s?.walls??main).wall(X,Z,parts.side+.074))wallHits++
   if(s?.solid.trees(X,Z,parts.side+.074)>900&&!onBusRoad(X,Z))treeHits++
  }
 }
 assert.equal(wallHits,0,'Mapped walls on '+number)
 assert.equal(treeHits,0,'Tree trunks on '+number)
 let prev=deck.sample(0),speed=0,grade=0,turn=0
 for(let i=1;i<=duration*30;i++){
  const p=deck.sample(i/30)
  assert.ok(p.d>=prev.d-.0001)
  assert.ok(p.door===0||p.speed===0)
  assert.ok(p.speed<=15.31)
  speed=Math.max(speed,Math.hypot(p.x-prev.x,p.z-prev.z)*30)
  turn=Math.max(turn,Math.abs(Math.atan2(p.dx*prev.dz-p.dz*prev.dx,p.dx*prev.dx+p.dz*prev.dz)))
  grade=Math.max(grade,Math.abs(p.pitch))
  prev=p
 }
 assert.ok(turn<.052&&grade<.21&&speed<44)
 const working=bake?{...film,track,duration}:film
 const frames=busFlight(working,height,1.6,above)
 assert.equal(frames.length,duration*10+1)
 let minView=Infinity,maxView=0
 for(const f of frames){
  assert.ok(f.length===6&&f.every(Number.isFinite))
  assert.ok(f[1]>=height(f[0],f[2])+2.6)
  const d=Math.hypot(f[0]-f[3],f[1]-f[4],f[2]-f[5])
  minView=Math.min(minView,d)
  maxView=Math.max(maxView,d)
 }
 const heights=Array.from({length:120},(_,i)=>deck.sample(i*duration/119).y)
 const lo=Math.min(...heights),hi=Math.max(...heights)
 const profile=bake?heights.map(y=>Math.round(31-28*(y-lo)/Math.max(1,hi-lo))):busProfile(film)
 assert.equal(profile.length,120)
 assert.ok(profile.every(v=>Number.isFinite(v)&&v>=3&&v<=31))
 profiles.push([duration,stages.map(([time])=>time),profile])
 console.log(film.title,{stops:stops.length,duration,wallHits,treeHits,grade,turn,speed,minView,maxView,ms:performance.now()-then})
}
if(bake)writeFileSync(new URL('../skiBusProfiles.js',import.meta.url),
 '// Per-film seconds, stop times and 120 elevations. Rebuild with node tools/check-ski-bus.mjs --profiles\n'+
 'export const busTimes=[\n'+profiles.map(p=>' '+JSON.stringify(p)).join(',\n')+'\n]\n')
