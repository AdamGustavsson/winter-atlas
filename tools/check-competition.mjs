import {courseObstacles,endGate,startGate} from '../competitionCourse.js'
import {skiHit} from '../skiImpact.js'
import assert from 'node:assert/strict'
import {judgeRun,landingCaption} from '../competitionHud.js'
import {eventGeometry} from '../competitionSite.js'
import {mountainLines} from '../bigMountain.js'
import {freeRun} from '../freeride.js'
import {airPose} from '../airs.js'

const {competition:line}=mountainLines('brevent').find(l=>l.competition)
for(const [gate,finish] of [[line.start,false],[line.finish,true]]){
 const [x,z]=gate
 const h=(X,Z)=>.61*(x-X)+.37*(z-Z)+Math.sin(X*.3)*.1
 const g=eventGeometry(gate,h,finish)
 assert.ok(g.attributes.position.array.every(Number.isFinite))
 assert.ok(g.index.array.every(v=>v>=0&&v<g.attributes.position.count))
 const [far,middle,close]=g.userData.counts
 assert.ok(close>middle&&middle>far&&far>0&&close===g.index.count)
 assert.ok(far/3<1500&&close/3<(finish?33000:4200))
 // Bell, handle and glove rotate around a common wrist. Verify the
 // pivot survives batching and all four stay outside the finish lane.
 const {position,paint,uv}=g.attributes,wrists=new Map()
 for(let j=0;j<middle;j++){
  const i=g.index.getX(j),tag=paint.getW(i)-207
  if(tag<0||tag%4===0)continue
  assert(j>=far&&finish&&Math.abs(position.getX(i))>8)
  const id=Math.floor(tag/4)
  const z=position.getZ(i)-uv.getX(i),y=position.getY(i)-uv.getY(i)
  if(!wrists.has(id))wrists.set(id,{z,y})
  const wrist=wrists.get(id)
  assert(Math.hypot(wrist.z-z,wrist.y-y)<.00001,'bell detached from glove')
 }
 assert.equal(wrists.size,finish?4:0)
 g.dispose()
}

const [sx,sz]=line.start,[x,z,yaw]=line.finish
const point=(d,side=0)=>({x:x+d*Math.sin(yaw)+side*Math.cos(yaw),z:z+d*Math.cos(yaw)-side*Math.sin(yaw),speed:15})
const start={x:sx,z:sz,speed:5}
const sweep=judgeRun(line)
assert.equal(sweep(start,0).score,0)
const before=sweep(point(-3,4),58)
assert.equal(sweep(point(1),58),before,'paused samples are ignored')
const cross=sweep(point(1,8),58.2)
assert.ok(cross.finished)
assert.ok(Math.abs(cross.elapsed-58.15)<1e-8)
assert.equal(sweep(point(6),59),cross,'marks lock on crossing')
assert.equal(judgeRun(line)(point(-40),0).practice,true,'mid-run takeover')
assert.equal(judgeRun(line)(start,0).score,0,'retry starts clean')
for(const d of [-8,8]){
 const miss=judgeRun(line)
 miss(start,0)
 miss(point(-.1,d),50)
 assert.ok(miss(point(.1,d),50.1).miss)
}
function run(hz,{turns=true,air=true,grab=true,crash=false,slow=false}={}){
 const judge=judgeRun(line)
 judge(start,0)
 let state
 for(let k=1;k<=61*hz;k++){
  const t=k/hz
  const phase=t*Math.PI*14/60
  const rider={...point((t-60)*15.5,turns?6*Math.sin(phase):0),
   course:yaw+(turns?Math.atan(6*Math.PI*14/60*Math.cos(phase)/15.5):0),
   edge:turns?-.5*Math.sign(Math.sin(phase)):0}
  if(air&&(t>=10&&t<12||t>=33&&t<35))rider.air={airborne:true,spin:6.25,grab:grab?1:0}
  if(crash&&t>=12&&t<13)rider.crash={hard:true}
  if(slow&&t>25&&t<29)rider.speed=0
  state=judge(rider,t)
 }
 return state
}
for(const hz of [20,30,60,120]){
 assert.equal(run(hz).score,100)
 assert.equal(run(hz,{turns:false}).score,80)
 assert.equal(run(hz,{air:false}).score,80)
 assert.equal(run(hz,{grab:false}).score,98)
 assert.equal(run(hz,{crash:true}).score,78,'one fall, no credit for the missed landing')
 assert.ok(run(hz,{slow:true}).score<98)
}
// Identical arcs and skids at two paces. A stop costs the same
// whether the athlete starts again straight away or waits on the spot.
function traverse(pace,wait){
 const judge=judgeRun(line)
 judge(start,0)
 let score,t=0
 for(let k=1;k<=401;k++){
  const p={...point(2*k-801),speed:pace,course:yaw+.45*Math.sin(k*.07),edge:.4*Math.sign(Math.cos(k*.07)),slip:k>90&&k<112?.6:0}
  t+=2/pace
  score=judge(p,t)
  if(k===190&&wait){
   judge({...p,speed:0},t+.01)
   judge({...p,speed:0},t+=wait)
  }
 }
 assert(score.finished)
 return score.marks
}
assert.deepEqual(traverse(5,0),traverse(22,0))
assert.deepEqual(traverse(5,8),traverse(22,1))
assert.equal(traverse(12,0)[3]-traverse(12,4)[3],30)
// A rapid stick wiggle on a straight descent must never score as carving.
for(const hz of [20,30,60,120]){
 const judge=judgeRun({start:[0,0,0],finish:[0,100,0]})
 const h=(_,z)=>1700-.35*z
 const ski=freeRun({x:0,z:0,speed:13,yaw:0,lean:0},h,undefined,h,()=>1)
 let result=judge(ski(0,{}).rider,0)
 for(let i=1;i<=hz*10&&!result.ended;i++){
  const stick=.24*Math.cos(4*Math.PI*i/hz)
  result=judge(ski(1/hz,{left:Math.max(0,stick),right:Math.max(0,-stick)}).rider,i/hz)
 }
 assert(result.finished)
 assert.equal(result.marks[2],0)
}
// Use the actual manual safety-grab animation. The released hand has
// already left the ski by landing, including an early manual release.
function safety(sign,{kick=true,peak=2,fall=false}={}){
 const judge=judgeRun(line)
 judge(start,0)
 judge(point(-400.25),1-1/60)
 const j={manual:true,x:sx,z:sz,y:2410,vy:1,grade:.4,landing:.32,impact:5,
  speed:16,peak,duration:1.6,trick:'straight',sign,kick,release:.52}
 let caught=false
 for(let i=0;i<96;i++){
  const air=airPose(j,i/60)
  assert.equal(air.grab,0)
  if(i===90)assert.ok(!air.kick,'the hand has released before landing')
  if(air.kick===sign)caught=true
  judge({...point(-400+i*.25),air},1+i/60)
 }
 assert.equal(caught,kick&&peak>.93)
 return judge({...point(-376),air:airPose(j,1.6),crash:fall?{hard:true}:null},2.6)
}
for(const side of [-1,1]){
 const clean=safety(side),straight=safety(side,{kick:false})
 assert.equal(clean.call.grab,true)
 assert.equal(clean.marks[4],straight.marks[4]+10,'a released safety grab earns one point')
 assert.equal(safety(side,{peak:.45}).marks[4],straight.marks[4],'no credit without contact')
 assert.equal(safety(side,{fall:true}).marks[4],0,'no credit after a crash')
}
// A backwards somersault and a flat spin have separate angular channels.
for(const [trick,withGrab,en,fr] of [
 ['backflip',false,'Backflip','Salto arrière'],['backflip',true,'Backflip grab','Salto + grab'],
 ['360',false,'360°','360°'],['720',true,'720 grab','720 grab'],['straight',false,'Air','Air']
]){
 const judge=judgeRun(line)
 judge(start,0)
 judge(point(-400.25),1-1/60)
 const j={x:sx,z:sz,y:2410,vy:1,grade:.4,landing:.32,impact:5,
  speed:16,peak:3,duration:1.6,trick,withGrab,sign:-1}
 for(let i=0;i<96;i++)judge({...point(-400+i*.25),air:airPose(j,i/60)},1+i/60)
 const {call}=judge({...point(-376),air:airPose(j,1.6)},2.6)
 assert.deepEqual(landingCaption(call),{en:en+' · 1.6 s',fr:fr+' · 1,6 s'})
}
console.log('Aiguilles Open · gate indices and LOD, eligibility, swept finish, misses, retry, pause, five scores, released grabs, EN/FR trick names, 20–120 Hz passed.')

const clear=()=>-Infinity
const gates=courseObstacles(line,clear,()=>2000)
assert.equal(courseObstacles(null,clear),clear)
for(const [[x,z,a],gate] of [[line.start,startGate],[line.finish,endGate]]){
 const u=Math.sin(a),v=Math.cos(a),point=(w,d)=>[x+w*v+d*u,z-w*u+d*v]
 assert.equal(gates(...point(0,gate.z),.4),-Infinity,'clear under the banner')
 assert.equal(skiHit(gates,...point(0,-2),...point(0,2),2000,a),null)
 for(const s of [-1,1]){
  const w=s*gate.span
  const p=point(w,gate.z)
  assert(gates(...p,.1)>2002)
  const contact=skiHit(gates,...point(w,-2),...point(w,2),2000,a)
  assert(contact&&contact.nx*u+contact.nz*v<-.6)
  const [b,c,d,e]=gate.nets[0]
  assert(gates(...point(s*(b+d)/2,(c+e)/2),.01)>2001)
 }
}

// At 36 km/h a steep roll can give a grab enough airtime without the
// horizontal velocity needed to spin. Use the actual release hint and
// replay without checking it to catch accidental simulation changes.
{
 const h=(x,z)=>2000-.12*z-6*Math.min(1,Math.max(0,z/6))
 const entry={x:0,z:-11,yaw:0,speed:10,mountain:true}
 assert.equal(freeRun(entry,h,()=>Infinity).dropAhead(true),null)
 assert.equal(freeRun({...entry,mountain:false},h).dropAhead(true),null)
 for(const hz of [20,30,60,120]){
  const run=freeRun(entry,h),blind=freeRun(entry,h)
  const forecast=run.dropAhead(true)
  assert(forecast.type==='grab'&&!forecast.spin&&!forecast.double)
  assert(Math.abs(forecast.travel-11.6)<.2)
  let early=0,release=0,grab=0
  for(let i=0;i<3*hz;i++){
   const keys={jump:!release,push:!!release}
   const r=run(1/hz,keys).rider
   assert.deepEqual(r,blind(1/hz,keys).rider)
   if(r.load>.99&&!release){
    const cue=run.dropAhead(false)
    if(cue?.type==='approach')early++
    if(cue?.type==='grab')release=(i+1)/hz
   }
   grab=Math.max(grab,Math.abs(r.air?.kick||0))
  }
  assert(early/hz>.35&&release>1&&release<1.12)
  assert.equal(grab,1)
 }
}

// A backslap costs Control once, even while the skier is recovering.
// A landed grab still earns its Air points.
for(const hz of [20,60,120]){
 const run=slapped=>{
  const judge=judgeRun(line)
  judge(start,0)
  for(let i=0;i<2*hz;i++)judge({...point(-400+i/hz*12),air:{airborne:true,grab:1,flip:6,spin:0}},1+i/hz)
  let result
  for(let i=0;i<hz;i++){
   const rider={...point(-376+i/hz*12),air:{after:i/hz,slapped,settling:i<.15*hz}}
   result=judge(rider,3+i/hz)
   assert.equal(judge(rider,3+i/hz),result)
  }
  return result
 }
 const clean=run(false),saved=run(true)
 assert.equal(saved.call.type,'backslap')
 assert.equal(clean.marks[1]-saved.marks[1],20)
 assert.equal(clean.marks[4],saved.marks[4])
}
