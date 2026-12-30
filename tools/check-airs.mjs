import assert from 'node:assert/strict'
import * as T from 'three'
import {launch,airPose,glacierAir,planAirs,seekAir} from '../airs.js'
import {trailAirs} from '../trailAirs.js'
import {grind} from '../grinds.js'
import {fenced} from '../pistes.js'
import {freeRun} from '../freeride.js'
import {skier} from '../skier.js'
import {landscape} from '../acoustics.js'

const open=()=>-Infinity,roll=drop=>(x,z)=>2000-.24*z-drop*Math.min(1,Math.max(0,z/4))
const jump=(drop,n=0,solid=open)=>launch(0,0,0,13,roll(drop),solid,n)
assert.equal(jump(0),null,'No jumps on a plane')
assert.equal(jump(10.1),null)
assert.equal(launch(0,0,0,13,(x,z)=>roll(2.4)(x,z)-(z>5&&z<6?11:0),open),null)
for(const obstacle of [7,16,21]){
 assert.equal(jump(2.4,0,(x,z)=>Math.abs(z-obstacle)<.4?3000:-Infinity),null)
}
assert.equal(jump(.5).trick,'grab')
assert.equal(jump(.5,1).trick,'tweak')
for(const [v,expected] of [[8.99,'straight'],[9,'tweak'],[10,'grab'],[11,'360'],[12,'backflip']]){
 const j=launch(0,0,0,v,roll(2.4),open)
 assert.equal(j.trick,expected)
}
assert.equal(launch(0,0,0,8.9,roll(5),open).trick,'straight')
// A glacier choice can change the pose, never the trajectory. Check both
// spin directions, combinations, the nose press and slow straight airs.
function checkGlacierPose(p){
 assert(['straight','grab','tweak'].includes(p.trick))
 assert(!p.spin&&!p.flip&&!p.pivot&&!p.press)
}
for(const j of [jump(5),jump(5,1),jump(1.15,1),jump(1.15,3)]){
 const counts={straight:0,grab:0,tweak:0}
 for(let i=0;i<100;i++){
  const g=glacierAir(j,(i+.5)/100)
  assert(!g.withGrab&&!g.butter)
  counts[g.trick]++
  for(const t of [-.2,0,j.duration*.5,j.duration+.11]){
   const pose=airPose(g,t)
   checkGlacierPose(pose)
   assert.equal(pose.y,airPose(j,t).y)
  }
 }
 assert.deepEqual(counts,{straight:80,grab:10,tweak:10})
}
assert.equal(glacierAir(launch(0,0,0,8.9,roll(5),open),0).trick,'straight')
// A small roller comes first, but taking it would preclude the bigger
// drop four metres off line. A blocked flight or narrow passage vetoes it.
for(const side of [-1,1]){
 const track=t=>({x:0,z:t*13,d:t*13,left:310-t*13,wide:0,open:true})
 const ramp=x=>Math.min(1,Math.max(0,x))
 const snow=(x,z)=>2000-.24*z-.55*ramp((z-70)/4)-3*ramp((z-110)/(4+Math.max(0,3.8-side*x)*5))
 const pick=(solid=open,path=track)=>planAirs(23,path,snow,snow,solid,0)
 const jumps=pick()
 assert.equal(jumps.length,1)
 const [j]=jumps
 assert(j.x*side>3&&j.drop>6&&j.drop<10&&j.peak>3)
 const free=seekAir(0,96,0,13,snow,open,0)
 assert(free.x*side>3&&free.drop>6&&free.peak>3)
 const wall=(x,z)=>z>116&&z<120?3000:-Infinity
 const narrow=t=>({...track(t),open:t<7.7||t>10})
 for(const fallback of [pick(wall),pick(open,narrow)]){
  assert.equal(fallback.length,1)
  assert(fallback[0].z<71&&fallback[0].drop<5)
 }
}
// Sample angular speed through two drops. Leave at least a tenth of a
// second for ski alignment without stopping the rotation high in the air.
for(const axis of ['spin','flip']){
 let previous=Infinity
 for(const drop of [2.4,5]){
  const j=jump(drop,axis==='spin'?1:0)
  const angle=t=>Math.abs(airPose(j,t)[axis])
  let max=0
  for(let i=1;i<j.duration*240;i++){
   const rate=(angle(i/240)-angle((i-1)/240))*240
   assert(rate>=-1e-8)
   max=Math.max(max,rate)
  }
  assert(max<previous&&max<2*Math.PI*1.1)
  assert(angle(j.duration-.23)<Math.PI*1.98)
  assert(Math.abs(angle(j.duration-.1)-Math.PI*2)<1e-8)
  previous=max
  console.log(axis,{drop:j.drop,duration:j.duration,peakDegrees:max*180/Math.PI})
 }
}
assert.equal(jump(2.4).trick,'backflip')
assert.equal(jump(2.4,1).trick,'360')
assert(jump(5).drop>9.6&&jump(5).drop<=10)
const land=(j,t)=>airPose(j,j.duration+t)
assert(land(jump(5),.115).sink>land(jump(.5),.115).sink)
assert.equal(land(jump(5),1),null)

// An off-axis bump attracts an unsteered rider. Input can veto the
// approach, but cannot drive sideways or brake in the air.
const bump=(x,z)=>2000-.24*z+1.4*Math.exp(-((x-2.2)**2)/.8-((z-80)**2)/10)
for(const fps of [30,60,120])for(const glacier of [false,true]){
 const run=()=>freeRun({x:0,z:0,yaw:0,glacier},bump)
 const ski=run(),brake=run(),steer=run()
 let last,horizontal,veto=false,count=0,landed=false
 for(let i=0;i<14*fps;i++){
  const {rider:r,state}=ski(1/fps,last?.air?.airborne?{left:true,brake:true}:{})
  assert(state.every(Number.isFinite))
  const b=brake(1/fps,{brake:veto}).rider,s=steer(1/fps,{right:veto}).rider
  veto||=!!b.air
  assert(!b.air?.airborne&&!s.air?.airborne)
  if(glacier&&r.air)checkGlacierPose(r.air)
  if(r.air?.airborne){
   count++
   assert(r.x>1&&r.air.y>=bump(r.x,r.z)-.001)
   if(last.air?.airborne){
    assert.equal(r.yaw,last.yaw)
    const vxz=Math.hypot(r.x-last.x,r.z-last.z)*fps
    horizontal??=vxz
    assert(Math.abs(vxz-horizontal)<1e-8,'air controls changed the flight path')
    const vy=(r.air.y-last.air.y)*fps-9.81/(2*fps)
    assert(Math.abs(r.speed-Math.hypot(vxz,vy))<1e-7,'speed must follow the arc')
    assert.equal(r.skid,0)
   }
  }else if(last?.air?.airborne){landed=true;horizontal=undefined}
  last=r
 }
 assert(veto&&count>fps&&landed&&!last.air)
}

// A held turn can still reach a broad lip. No steering correction on
// approach, no sideways drift from input in flight, and braking vetoes it.
for(const fps of [30,60,120])for(const side of [-1,1])for(const glacier of [false,true]){
 const snow=(x,z)=>2000-.32*z-1.6*Math.min(1,Math.max(0,(z-80)/4))
 const start={x:0,z:0,yaw:0,glacier}
 const ski=freeRun(start,snow),brake=freeRun(start,snow)
 const blocked=freeRun(start,snow,(x,z)=>z>82?3000:-Infinity)
 let turn=false,load=false,takeoff,landed=false
 for(let i=0;i<14*fps&&!landed;i++){
  const keys={left:turn&&side>0,right:turn&&side<0}
  const r=ski(1/fps,keys).rider
  const b=brake(1/fps,{...keys,brake:load}).rider
  const c=blocked(1/fps,keys).rider
  assert(!b.air?.airborne&&!c.air?.airborne)
  if(turn&&!takeoff)assert(Math.hypot(c.x-r.x,c.z-r.z)<.02,'Steering assist moved the skier')
  turn||=r.z>67
  load||=turn&&r.air?.load>.8
  if(glacier&&r.air)checkGlacierPose(r.air)
  if(r.air?.airborne){
   takeoff??=r
   assert.equal(r.yaw,takeoff.yaw)
   if(!glacier)assert(['360','backflip'].includes(r.air.trick))
  }else if(takeoff)landed=true
 }
 assert(load&&landed&&takeoff.x*side>4&&takeoff.yaw*side>.7)
}

const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:any,apply:()=>any,set:()=>true})
globalThis.document={createElement:()=>any}
const u={mode:{value:new T.Vector3(1,0,0)},grain:{value:null}}
const snow=roll(2.4),rig=skier({scene:new T.Scene(),u,extra:{},air:'',snow})
const eye=new T.Vector3(6,2002,0),pos=name=>new T.Vector3().setFromMatrixPosition(rig.parts[name].matrixWorld)
for(const seq of [0,1]){
 const j=jump(2.4,seq)
 function frame(t,own=false){
  const z=j.speed*t,air=airPose(j,t)
  const r={x:0,z,yaw:0,gaze:0,dip:.24,speed:j.speed,tuck:.2,lean:0,skid:0,stroke:1,own,air}
  rig.update(r,eye,1,t)
  rig.group.updateMatrixWorld(true)
  for(const part of Object.values(rig.parts))assert(part.matrixWorld.elements.every(Number.isFinite))
  return {r,hip:pos('hips').y-snow(0,z),head:pos('head').y-snow(0,z)}
 }
 const load=frame(-.18),pop=frame(0),apex=frame(j.duration/2-.08)
 assert(pop.hip-load.hip>.21)
 assert.equal(apex.head<apex.hip,j.trick==='backflip')
 // The free ski faces uphill. The grabbed ski crosses it.
 if(seq)assert(new T.Vector3(0,0,1).transformDirection(rig.parts['ski-1'].matrixWorld).z<-.9)
 const mix=r=>landscape({eye,rx:1,rz:0,ground:2000,height:snow,rider:r})
 assert.equal(mix(apex.r).edges.gain,0)
 assert(mix(apex.r).wind.gain>0)
 const camera=new T.PerspectiveCamera()
 camera.position.set(0,apex.r.air.y+1.5,apex.r.z)
 rig.helmet(camera,apex.r)
 assert(camera.matrixWorld.elements.every(Number.isFinite))
 assert(new T.Vector3(0,0,-1).applyQuaternion(camera.quaternion).z>.99)
 const contact=frame(j.duration),deep=frame(j.duration+.125),recovered=frame(j.duration+.8)
 assert(mix(deep.r).edges.gain>mix(contact.r).edges.gain)
 assert(contact.hip-deep.hip>.21&&recovered.hip-deep.hip>.16)
 assert(contact.head-deep.head>contact.hip-deep.hip)
 let previous,lowest=Infinity
 for(let i=-60;i<=105;i++){
  const t=j.duration+i/120,p=frame(t)
  if(previous&&i>=0)assert(Math.abs(p.hip-previous.hip)<.085,'Abrupt landing')
  previous=p
  for(const k of [-1,1]){
   const ski=rig.parts['skiPlank'+k].matrixWorld
   for(const d of [-.65,0,.65]){
    const tip=new T.Vector3(0,0,d).applyMatrix4(ski),gap=tip.y-snow(tip.x,tip.z)
    lowest=Math.min(lowest,gap)
    if(i>=0)assert(Math.abs(gap)<.01,'Ski lost contact during absorption')
   }
  }
 }
 assert(lowest>-.01)
 console.log(j.trick,{extension:pop.hip-load.hip,absorption:contact.hip-deep.hip,lowest})
}

// Check the glove against the opposite ski on both sides and through
// the helmet camera. The other hand and pole remain free for balance.
for(const drop of [.5,2.4,5])for(const seq of [0,2,1,3]){
 const j=jump(drop,seq),k=j.sign
 assert.equal(j.withGrab,drop>.5)
 if(j.withGrab){
  const half=airPose(j,j.duration/2-.08)
  assert(Math.abs(Math.abs(half.spin||half.flip)-Math.PI)<.001&&Math.abs(half.grab)===1)
  assert(!airPose(j,j.duration-.28).grab)
 }
 const figure=skier({scene:new T.Scene(),u,extra:{},air:'',snow:roll(drop)})
 function frame(f,own=false){
  const pose=airPose(j,j.duration*f),z=j.speed*j.duration*f
  figure.update({own,x:0,z,yaw:0,gaze:0,dip:.24,lean:0,skid:0,speed:j.speed,tuck:0,air:pose},new T.Vector3(0,pose.y+1.5,z),1,0)
  figure.group.updateMatrixWorld(true)
 }
 for(const own of [false,true]){
  for(const f of (j.withGrab?[.36,.44,.53]:[.4,.5,.57])){
   frame(f,own)
   const ski=figure.parts['ski'+k].matrixWorld
   if(j.trick==='grab'||j.withGrab){
    const hand=figure.parts[(own?'grip':'hand')+(-k)].matrixWorld
    const local=new T.Vector3().setFromMatrixPosition(hand).applyMatrix4(ski.clone().invert())
    assert(Math.abs(local.x+k*.08)<.035&&Math.abs(local.y-.04)<.04&&Math.abs(local.z-.34)<.04,local.toArray())
   }else{
    assert(k*new T.Vector3(0,0,1).transformDirection(ski).x>.6)
   }
  }
 }
 // In the free ski's frame, the raised tip crosses to the far side
 // without either plank intersecting, then returns before touchdown.
 if(j.trick==='grab'||j.withGrab)for(let i=10;i<=90;i++){
  frame(i/100)
  const ski=figure.parts['ski'+k].matrixWorld
  const relative=figure.parts['ski'+(-k)].matrixWorld.clone().invert().multiply(ski)
  const point=z=>new T.Vector3(0,0,z).applyMatrix4(relative)
  for(let n=-18;n<=18;n++){
   const p=point(n*.05)
   if(Math.abs(p.x)<.14)assert(p.y>.1,'Crossed skis collided')
  }
  if(i===50)assert(k*point(0).x>.22&&k*point(.8).x<-.2)
  if(i>=84)assert(Math.abs(point(.8).x-point(-.8).x)<.001,'Skis still twisted on approach to landing')
 }
 const ready=airPose(j,j.duration*.9)
 assert(!ready.grab&&!ready.tweak&&ready.reach>.6)
}

// Extra time alone cannot buy a grab on a slow rotation.
for(const [v,seq] of [[11.9,1],[12.9,0]])assert(!launch(0,0,0,v,roll(5),open,seq).withGrab)
for(const seq of [1,3]){
 const j=jump(1.15,seq),snow=roll(1.15)
 assert(j.butter&&!j.withGrab)
 const figure=skier({scene:new T.Scene(),u,extra:{},air:'',snow})
 let angle=0
 for(let t=-.48;t<j.duration;t+=.01){
  const a=airPose(j,t),rotation=j.sign*(a.spin+a.pivot)
  assert(rotation>=angle-1e-8&&rotation-angle<.08)
  angle=rotation
  if(t<-.23||t>-.1)continue
  const z=j.speed*t
  figure.update({x:0,z,yaw:0,gaze:0,dip:.24,lean:0,skid:0,speed:j.speed,tuck:0,air:a},eye,1,t)
  figure.group.updateMatrixWorld(true)
  for(const k of [-1,1]){
   const ski=figure.parts['skiPlank'+k].matrixWorld
   const gap=f=>{
    const p=new T.Vector3(0,.135*Math.max(0,(f-.7)/.3)**2.4,-.86+1.84*f).applyMatrix4(ski)
    return p.y-snow(p.x,p.z)
   }
   const nose=Math.min(...Array.from({length:37},(_,i)=>gap(.5+i/72)))
   assert(nose>-.005&&nose<.015&&gap(.15)>.32,'Tails up, shovels down')
  }
 }
 assert(Math.abs(angle-Math.PI*2)<1e-6)
}

// A crest on a groomed straight needs enough speed and a clear landing.
const roller=(speed,snow,solid=open,random)=>{
 const xs=Array(260).fill(0),zs=xs.map((_,i)=>(i-100)*speed/10)
 return trailAirs(xs,zs,250,snow,solid,()=>1,random)
}
assert.equal(roller(11,roll(1)).length,0)
assert.equal(roller(14,roll(0)).length,0)
assert.equal(roller(14,roll(1)).length,1)
assert.equal(roller(14,roll(1),(x,z)=>Math.abs(z-6)<1?3000:-Infinity).length,0)

// Preferences change the choice of trick, never the chosen line.
const variants=[0,.25].map(v=>roller(14,roll(2.4),open,()=>v)[0])
assert.deepEqual(variants.map(j=>j.trick),['backflip','360'])
for(const key of ['time','x','z','yaw','speed','duration','impact'])assert.equal(variants[0][key],variants[1][key])

// Identical rider preferences can still yield different moves when
// two lips offer both rotations, with enough space to recover between.
{
 const xs=Array(260).fill(0),zs=xs.map((_,i)=>(i-100)*1.4)
 const snow=(x,z)=>roll(2.4)(x,z)-2.4*Math.min(1,Math.max(0,(z-70)/4))
 const pair=trailAirs(xs,zs,250,snow,open,()=>1,()=>0)
 assert.equal(pair.length,2)
 assert.notEqual(pair[0].trick,pair[1].trick)
 assert(pair.every(j=>j.withGrab))
}

// A shelf above ungroomed snow. One launch goes down and away,
// the other comes back up. A wall under the bank cancels the pair.
for(const side of [1,-1]){
 const snow=(x,z)=>2000-.015*z-.35*Math.min(1.7,Math.max(0,side*x-3))
 const lane=x=>+(Math.abs(x)<3)
 const plan=(speed,solid)=>{
  const xs=Array(180).fill(0),zs=xs.map((_,i)=>i*speed/10)
  return trailAirs(xs,zs,165,snow,solid,lane)
 }
 const pair=plan(13,open)
 assert.deepEqual(pair.map(j=>j.edge),['off','on'])
 assert(pair[0].drop>0&&pair[1].drop<0)
 assert.equal(plan(8.99,open).length,0)
 assert.equal(plan(13,x=>side*x>3?3000:-Infinity).length,0)
}
const bank=(x,z)=>2000-.19*z-.35*Math.max(0,Math.min(x-2,1.8))
const free=freeRun({x:0,z:0,yaw:0},bank,open,bank,x=>+(Math.abs(x)<2))
const edges=new Set()
for(let i=0;i<60*14;i++){
 const {air}=free(1/60,{}).rider
 if(air?.airborne)edges.add(air.edge)
}
assert.deepEqual([...edges],['off','on'])

// Test both directions of the quarter turn on a sloping deck. Only
// the chosen rail can be crossed, and the skis meet it at the bindings.
for(const rail of [false,true]){
 const floor=(x,z)=>2000-.23*z
 const feature={x:0,z:68,y:floor(0,68)+(rail?.75:.52),yaw:0,length:8,isRail:rail,grade:.23}
 const poles=Array.from({length:17},(_,i)=>({x:0,z:68+i*.5,feature}))
 const edges={poles,guns:[],nets:[],rails:[feature]}
 const solid=fenced(open,edges,floor)
 assert(solid(0,70,.5)>floor(0,70)+.45)
 assert(!grind(feature,7.99,floor,solid,1))
 assert(!grind(feature,12,floor,fenced(open,{...edges,poles:[...poles,{x:0,z:72}]},floor),1))
 assert(!grind(feature,12,floor,(x,z)=>z>80?3000:-Infinity,1))
 for(const sign of [-1,1]){
  const j=grind(feature,12,floor,solid,sign)
  assert(j&&j.enter>.3&&j.leave-j.enter>.28)
  const figure=skier({scene:new T.Scene(),u,extra:{},air:'',snow:floor})
  for(const t of [j.enter,(j.enter+j.leave)/2,j.leave]){
   const pose=airPose(j,t),z=j.z+j.speed*t
   assert(pose.onRail&&pose.pivot===sign*Math.PI/2)
   figure.update({x:0,z,yaw:0,gaze:0,lean:0,skid:0,speed:j.speed,tuck:0,air:pose},eye,1,t)
   figure.group.updateMatrixWorld(true)
   for(const k of [-1,1]){
    const ski=figure.parts['skiPlank'+k].matrixWorld
    const base=new T.Vector3().setFromMatrixPosition(ski)
    assert(Math.abs(base.y-(feature.y-.23*(base.z-68)))<.01)
    assert(Math.abs(new T.Vector3(0,0,1).transformDirection(ski).x)>.99)
   }
  }
  assert(airPose(j,j.duration-.05).pivot===0)
  assert(airPose(j,j.duration+.12).sink>.4)
 }
 for(const x of [0,.5,1.3]){
  const ski=freeRun({x,z:0,yaw:0},floor,solid)
  let contact=false,landed=false
  for(let i=0;i<60*15;i++){
   const r=ski(1/60,{}).rider
   if(r.air?.onRail){contact=true;assert(Math.abs(r.x)<.001)}
   if(contact&&r.air?.sink>.4)landed=true
  }
  assert.equal(contact,x<1,'rail '+rail+' offset '+x)
  assert.equal(landed,contact)
 }
}
