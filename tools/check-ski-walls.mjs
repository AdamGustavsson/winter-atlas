import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {skiChase} from '../skiChase.js'
import {freeRun} from '../freeride.js'
import {decode} from '../dist/ski/decode.js'
import {buildings} from '../village.js'
import {dress} from '../facades.js'
import {layFronts} from '../realFronts.js'
import {replacesShell} from '../mountainHomes.js'
import {localHeight,obstacles,skierObstacles} from '../valley.js'
import {liftPath} from '../lifts.js'
import {skiWalls,wallContact} from '../skiWalls.js'

const near=(x,y)=>assert(Math.abs(x-y)<1e-7,x+' != '+y)
function check(hit,x,z,d){
 assert(hit)
 near(hit.nx,x);near(hit.nz,z);near(hit.depth,d)
 near(Math.hypot(hit.nx,hit.nz),1)
}
function ring(points){
 return points.flatMap((p,i)=>[...p,...points[(i+1)%points.length]])
}
const L=[[0,0],[6,0],[6,2],[2,2],[2,5],[0,5]]
for(const winding of [L,L.toReversed()]){
 const e=ring(winding)
 assert.equal(wallContact(e,4,4,.9),null,'concave opening')
 check(wallContact(e,4,2.1,.3),0,1,.2)
 check(wallContact(e,1.9,3,.3),1,0,.4)
 check(wallContact(e,2,3,.3),1,0,.3)
 const corner=wallContact(e,6,0,.3)
 assert(corner.nx===1||corner.nz===-1,'outward at an exact vertex')
 check(wallContact(e,6.12,2.16,.3),.6,.8,.1)
 assert.equal(wallContact(e,6.22,2.22,.3),null,'round clearance at corners')
 const courtyard=[...e,...ring([[.5,.5],[1.5,.5],[1.5,2],[.5,2]])]
 assert.equal(wallContact(courtyard,1,1,.25),null)
 check(wallContact(courtyard,.6,1,.3),1,0,.2)
}

const read=f=>readFileSync(new URL('../dist/'+f,import.meta.url))
const map=gunzipSync(read('village.dat')),vertices=new Int16Array(map.buffer,map.byteOffset,map.byteLength/2)
const shells=buildings(vertices)
const buf=gunzipSync(read('ski/houches.dat'))
const data=decode(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength))
const paths=JSON.parse(read('ski/houches.json')).lifts.map(liftPath)
const flag={},fixture={poles:[{x:-8346,z:2258,feature:flag}],guns:[],nets:[]}
const area={...data,data,scene:{paths,edges:fixture},above:obstacles(data,shells,paths)}
function survey(){
 const solid=skierObstacles(area,shells)
 // A skew village plan near the north-east corner of the Les Houches
 // survey. This point is inside the camera envelope but outside the walls.
 assert(area.above(-4733.5,4,.55)>1007)
 assert.equal(solid(-4733.5,4,.55),-Infinity)
 assert.equal(solid.wall(-4733.5,4,.55),null)
 const n=Math.hypot(7.5,3),nx=-7.5/n,nz=3/n
 check(solid.wall(-4732.5+.2*nx,1.25+.2*nz,.55),nx,nz,.35)
 // A narrow recess in another surveyed building.
 assert.equal(solid.wall(-4710.5,-162.9,.1),null)
 const hit=solid.wall(-4710.5,-163.45,.1)
 check(hit,2/Math.sqrt(13),3/Math.sqrt(13),.1+1.1/Math.sqrt(13))
 return solid
}
survey()
const real=layFronts(vertices)
dress(vertices,s=>real.taken.has(s.a)||replacesShell(s.x,s.z))
const solid=survey()
const ground=(x,z)=>localHeight(area,x,z)
assert.equal(solid(-8346,2258,.2),ground(-8346,2258)+1)
assert.equal(solid(-8346,2258,.2,flag),area.above.trees(-8346,2258,.2))
assert.equal(solid.wall(-8346,2258,.2),null)
let trees=0
for(let i=0;i<data.stems.length&&trees<30;i+=3){
 const x=data.x+2*data.stems[i],z=data.z+2*data.stems[i+1]
 if(!Number.isFinite(area.above.trees(x,z,.1))||solid.wall(x,z,.1))continue
 assert.equal(solid(x,z,.1),area.above.trees(x,z,.1));trees++
}
assert.equal(trees,30)

function chalet(x,z,w,d,a){
 const c=Math.cos(a),s=Math.sin(a)
 const world=(u,v)=>[x+c*u-s*v,z+s*u+c*v]
 check(solid.wall(...world(w/2+.1,0),.2),c,s,.1)
 check(solid.wall(...world(w/2+.12,d/2+.16),.3),.6*c-.8*s,.6*s+.8*c,.1)
 const clearance=world(w/2+.4,0)
 assert(Number.isFinite(area.above(...clearance,.2)),'the camera still avoids the eave')
 assert.equal(solid.wall(...clearance,.2),null)
 assert.equal(solid(...clearance,.2),-Infinity)
}
// Real procedural unit mesh, then the named Le Délevret replacement.
chalet(-5543.9,619.3,35.7,15.7,2.185)
chalet(-8346.6,2280,9.9,8.6,-2.624)
const station=[{pts:[[-4729,1008,-.375],[-4729,1008,-.375]],seat:true}]
assert.equal(skiWalls(data,shells,station,ground).wall(-4729,-.375,.1),null,'replaced station shell')
const empty=skiWalls(null,[],[],()=>3550)
assert.equal(empty.wall(1300.125,2190.125,.3),null,'high cantilever')
console.log('Wall normals, courtyards, surveyed recesses, eaves, Le Délevret, stations, trees and feature exclusions passed')

// Chase the actual rotated chalet in Le Délevret. Neither a clear
// passage nor the turn during a fall should shoot the camera skyward.
for(const event of [false,true])for(const [u,v,du,dv,speed] of [[1.86,19,0,-1,15],[10,17,-5.05,-18,14],[5.86,19,0,-1,14]]){
 const c=Math.cos(-2.624),s=Math.sin(-2.624)
 const sim=freeRun({x:-8346.6+c*u-s*v,z:2280+s*u+c*v,yaw:Math.atan2(c*du-s*dv,s*du+c*dv),speed},ground,solid)
 const chase=skiChase()
 let prev
 for(let i=0;i<216;i++){
  const r=sim(1/60,{brake:i>=180}).rider
  const p=r.crash?Math.min(1,r.crash.time/.49):0
  const pace=r.crash?r.crash.speed+(r.speed-r.crash.speed)*p*p*(3-2*p):r.speed
  const args=[r.x,ground(r.x,r.z)+1.05,r.z,r.view,7+.18*pace]
  const at=dt=>chase(...args,dt,ground,area.above,solid.wall,event?r:null)
  const state=at(1/60),[x,y,z,d,a,e]=state
  assert.deepEqual(at(0),state)
  const eye=[x+d*Math.sin(a)*Math.cos(e),y+d*Math.sin(e),z-d*Math.cos(a)*Math.cos(e)]
  assert(eye[1]-y<7,'unexpected roof jump')
  assert(eye[1]>area.above(eye[0],eye[2],.6),'lens inside chalet')
  if(prev)assert(Math.hypot(...prev.map((coord,i)=>coord-eye[i]))<1,'violent chase correction')
  prev=eye
 }
}
console.log('Chase camera stays clear at a rotated chalet in three manual runs, with and without competition lookahead')

// Isolate camera response from physics stepping by sampling an identical
// path at different display rates. Freeze every frame, then resume.
function replay(hz,flight){
 const chase=skiChase(),back=10
 const height=flight?(x,z)=>100-Math.max(0,z*.84):(x,z)=>100-.45*z-1.6*Math.max(0,Math.min(z,4))
 const path=t=>{
  if(flight){
   // A ballistic jump to a 40° landing at 14 m/s horizontal.
   const z=t*14,y=100+t*(2-4.905*t),floor=height(0,z)
   const airborne=t>0&&y>floor
   return [z,1.05+Math.max(floor,y),{air:{airborne},speed:airborne?Math.hypot(14,2-9.81*t):14}]
  }
  // Constant 17 m/s along the surface, even on the short 64° face.
  const run=17*t,scale=Math.hypot(1,.45),cliff=Math.hypot(1,2.05)
  const z=(Math.min(0,run)+Math.max(0,run-4*cliff))/scale+Math.min(4,Math.max(0,run/cliff))
  return [z,1.05+height(0,z),{speed:17}]
 }
 let last,clear=Infinity,move=0,tilt=0,reads=0
 const samples=[]
 for(let i=-hz;i<=hz*4;i++){
  const t=i/hz,[z,y,rider]=path(t)
  const frame=dt=>chase(0,y,z,0,back,dt,(x,z)=>{reads++;return height(x,z)},()=>-Infinity,()=>null,rider)
  const state=frame(1/hz)
  assert.deepEqual(frame(0),state)
  const pitch=state[5],rise=state[3]*Math.sin(pitch),eye=y+rise
  for(let n=1;n<=64;n++)clear=Math.min(clear,y+n/64*rise-height(0,z-n/64*back))
  if((i*2)%hz===0)samples.push(eye)
  if(last){
   move=Math.max(move,Math.hypot(z-last.z,eye-last.eye)*hz)
   tilt=Math.max(tilt,Math.abs(pitch-last.pitch)*hz*180/Math.PI)
  }
  last={z,eye,pitch}
 }
 return {samples,clear,move,tilt,reads:reads/(hz*5+1)}
}
for(const flight of [false,true]){
 const ref=replay(120,flight)
 for(const hz of [20,24,30,60,90,120,144]){
  const {samples,clear,move,tilt,reads}=replay(hz,flight)
  const error=Math.max(...samples.map((v,i)=>Math.abs(v-ref.samples[i])))
  const where=(flight?'jump':'cliff')+' at '+hz+' Hz'
  assert(clear>.85,'blocked sightline, '+where)
  assert(move<31&&tilt<85,'abrupt lens or pitch, '+where)
  assert(error<(hz<60?.45:.14),'drift from 120 Hz, '+where)
  assert(reads<=19,'over terrain query budget, '+where)
 }
}
console.log('Competition chase clears a steep face and jump at 20–144 Hz with repeatable pause')
