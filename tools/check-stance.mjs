import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import * as T from 'three'
import {decode} from '../dist/ski/decode.js'
import {localHeight,obstacles} from '../valley.js'
import {buildings} from '../village.js'
import {liftPath,pisteFixtures,skiers} from '../lifts.js'
import {prepareChairSnow} from '../chairSpecs.js'
import {descents,descend,terminals,fenced,aside} from '../pistes.js'
import {shape} from '../liftModels.js'
import {passingPose} from '../pisteModels.js'
import {skier} from '../skier.js'
import {skiBalance,fallMotion} from '../skiBalance.js'
import {freeRun} from '../freeride.js'
import {skis} from '../skis.js'
import {pivotStep} from '../motion.js'
import {landscape} from '../acoustics.js'

const read=f=>readFileSync(new URL('../dist/'+f,import.meta.url))
const town=gunzipSync(read('village.dat'))
const shells=buildings(new Int16Array(town.buffer,town.byteOffset,town.byteLength/2))
const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:any,apply:()=>any,set:()=>true})
globalThis.document={createElement:()=>any}
const u={mode:{value:new T.Vector3(1,0,0)},grain:{value:null}}

function check(key,name,from,to,pass){
 const buf=gunzipSync(read('ski/'+key+'.dat'))
 const data=decode(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength))
 const s={...data,data},h=(x,z)=>localHeight(s,x,z)
 const raw=JSON.parse(read('ski/'+key+'.json')),paths=raw.lifts.map(liftPath)
 prepareChairSnow(data,paths)
 const solid=fenced(obstacles(data,shells,paths),pisteFixtures(raw.runs,paths,h),h),stations=terminals(paths)
 const run=descents(raw.runs,h,stations).find(r=>r.name===name)
 const film=descend(run,h,solid,'follow',stations)
 if(key==='montets')checkPasses(raw.runs,h,stations,run,solid,film)
 const guest=skier({scene:new T.Scene(),u,extra:{},air:'',snow:h})
 const banks=[],shifts=[],heights=[],flexes=[],edges=[]
 const range=a=>Math.max(...a)-Math.min(...a)
 const gap=p=>p.y-h(p.x,p.z)
 const helmet=film.cameraFor('ski')
 assert.equal(film.length,helmet.length)
 for(const [i,p] of film.entries())assert.deepEqual(p.slice(7),helmet[i].slice(7),'same route and stance in both views')

 // Sample the two running edges on the actual cambered piste. The lower
 // edge should stay on the snow, even when the binding rolls above it.
 function contact(m,width){
  let min=Infinity
  for(const sign of [-1,1])for(const z of [-.5,-.3,0,.3,.5]){
   min=Math.min(min,gap(new T.Vector3(sign*width,0,z).applyMatrix4(m)))
  }
  return min
 }
 const clearances=[],rolls=[]
 for(const own of [false,true])for(let i=from*10;i<=Math.max(to,pass)*10;i++){
  const frames=own?helmet:film
  const [cx,cy,cz,tx,ty,tz,roll,x,z,yaw,lean,tuck,skid]=frames[i]
  const speed=10*Math.hypot(x-frames[i+1][7],z-frames[i+1][8]),flex=film.flex(i,0)
  const eye=new T.Vector3(cx,cy,cz),gaze=Math.atan2(tx-cx,tz-cz),dip=Math.atan2(cy-ty,Math.hypot(tx-cx,tz-cz))
  const rider={x,z,yaw,lean,tuck,skid,flex,own,speed,gaze,dip,roll:-roll}
  guest.update(rider,eye,1,i/10)
  guest.group.updateMatrixWorld(true)
  for(const [name,part] of Object.entries(guest.parts))assert.ok(part.matrixWorld.elements.every(Number.isFinite),name)
  for(const k of [-1,1]){
   const m=guest.parts['skiPlank'+k].matrixWorld
   clearances.push(contact(m,.054))
   const left=gap(new T.Vector3(-.054,0,0).applyMatrix4(m))
   const right=gap(new T.Vector3(.054,0,0).applyMatrix4(m))
   if(i<=to*10)rolls.push(right-left)
  }
  if(i>to*10)continue
  const hip=new T.Vector3().setFromMatrixPosition(guest.parts.hips.matrix)
  banks.push(lean);flexes.push(flex);heights.push(hip.y)
  shifts.push(hip.x*Math.cos(yaw)-hip.z*Math.sin(yaw))
  // Offline gain calculation only. Check a turn against straight skis at
  // this exact speed and position so slope exposure cannot skew the result.
  const mix=pose=>landscape({eye,rx:Math.cos(gaze),rz:-Math.sin(gaze),ground:h(cx,cz),height:h,rider:pose})
  const current=mix(rider),straight=mix({...rider,lean:0}),stopped=mix({...rider,speed:0})
  assert.ok(current.wind.gain>stopped.wind.gain&&current.wind.gain<=1)
  assert.equal(current.wind.gain,straight.wind.gain)
  assert.ok(current.edges.gain>=straight.edges.gain&&current.edges.gain<1)
  edges.push(current.edges.gain-straight.edges.gain)
 }
 console.log({name,bank:range(banks),flex:range(flexes),shift:range(shifts),vertical:range(heights),edge:Math.max(...edges),min:Math.min(...clearances),max:Math.max(...clearances)})
 assert.ok(Math.min(...clearances)>-.005&&Math.max(...clearances)<.02,'ski edge lost contact')
 assert.ok(Math.min(...rolls)<-.01&&Math.max(...rolls)>.025,'skis must change edges')
 assert.ok(Math.min(...banks)<-.08&&Math.max(...banks)>.2)
 assert.ok(range(shifts)>.2&&range(heights)>.04&&range(flexes)>.15)
 assert.ok(Math.max(...edges)>.08)

 // The close-passing model consists of one body, two independent boots
 // and four articulated leg sections. Reconstruct the joints from instances.
 const meshes={}
 for(const [part,n] of Object.entries({body:1,boot:2,leg:4})){
  const geometry=shape('skier::4:'+part)
  assert.ok(geometry.attributes.position.count>0)
  for(const a of Object.values(geometry.attributes))assert.ok(a.array.every(Number.isFinite),part)
  meshes[part]=new T.InstancedMesh(geometry,undefined,n)
 }
 function matrix(part,i){
  const m=new T.Matrix4()
  meshes[part].getMatrixAt(i,m)
  assert.ok(m.elements.every(Number.isFinite)&&m.determinant()>0)
  return m
 }
 const [,,,,,,,x,z,yaw]=film[pass*10]
 for(const lean of [-.42,0,.42]){
  for(const mesh of Object.values(meshes))mesh.count=0
  passingPose({x,z,yaw,lean,pitch:.1,cover:1},h,meshes)
  assert.deepEqual([meshes.body.count,meshes.boot.count,meshes.leg.count],[1,2,4])
  const hips=new T.Vector3().setFromMatrixPosition(matrix('body',0))
  for(let i=0;i<2;i++){
   const boot=matrix('boot',i),shin=matrix('leg',i*2),thigh=matrix('leg',i*2+1)
   const ankle=new T.Vector3(0,.176,-.04).applyMatrix4(boot)
   assert.ok(ankle.distanceTo(new T.Vector3().setFromMatrixPosition(shin))<.002)
   assert.ok(new T.Vector3(0,1,0).applyMatrix4(thigh).distanceTo(new T.Vector3(0,1,0).applyMatrix4(shin))<.002)
   assert.ok(Math.abs(hips.distanceTo(new T.Vector3().setFromMatrixPosition(thigh))-.097)<.002)
   assert.ok(Math.abs(contact(boot,.047))<.005,'passing skier lost contact')
  }
 }
}

// These departure clocks put different skiers across the line near 18.6 s.
// Sample planned clearance before any extra spacing between background skiers.
function checkPasses(runs,h,stations,run,solid,clear){
 const crowd=skiers(runs,h,{value:1},stations)
 for(const clock of [77.1,122.6,166.6,326.3,365.1]){
  const film=descend(run,h,solid,'follow',stations,crowd,clock),helmet=film.cameraFor('ski')
  let closest=Infinity,lens=Infinity,unadjusted=Infinity
  for(let i=160;i<=200;i++){
   const [cx,cy,cz,,,,,x,z]=film[i],[ex,,ez]=helmet[i],time=clock+i/10
   assert.deepEqual(film[i].slice(7),clear[i].slice(7),'a pass must preserve the filmed line')
   for(const [j,s] of crowd.entries()){
    if(Math.hypot(s.x-x,s.z-z)>s.size+30)continue
    const o=s.at(time,{})
    if(!o.cover)continue
    if(i===186)unadjusted=Math.min(unadjusted,Math.hypot(o.x-x,o.z-z))
    const [dx,dz]=aside(film,j,time),X=o.x+dx,Z=o.z+dz
    closest=Math.min(closest,Math.hypot(X-x,Z-z))
    lens=Math.min(lens,Math.hypot(X-ex,Z-ez),Math.hypot(X-cx,Z-cz,Math.max(0,cy-h(X,Z)-1.9)))
   }
  }
  assert.ok(unadjusted<1.5,'must exercise an actual yield at 18.6s')
  assert.ok(closest>=2&&lens>=1.6,'Chamois rider or camera intrusion at clock '+clock)
  console.log({clock,unadjusted,closest,lens})
 }
}
check('brevent','Accès Flégère',37,45,46)
check('montets','Chamois',5,20,18)

// Exercise the close skier independently of camera, route and random spray.
// Recover both hip sockets from the top rings of the two trouser legs.
{
 let grade=0,cross=0
 const snow=(x,z)=>-grade*z-cross*x
 const model=skier({scene:new T.Scene(),u,extra:{},air:'',snow})
 const at=(name,y=0)=>new T.Vector3(0,y,0).applyMatrix4(model.parts[name].matrix)
 const hip=k=>{
  const p=model.parts['leg'+k].geometry.attributes.position
  return new T.Vector3().fromBufferAttribute(p,0).lerp(new T.Vector3().fromBufferAttribute(p,12),.5)
 }
 const pose=(t,lean,speed,extra={})=>model.update({x:0,z:speed*t,yaw:0,gaze:0,dip:.35,stroke:1,
  own:false,lean,speed,...extra},new T.Vector3(0,3,-4),1,t)
 const poleGap=k=>{
  const shaft=new T.Line3(at('pole'+k,-1.1),at('hand'+k))
  let gap=Infinity
  for(let i=0;i<=10;i++){
   const p=at('cuff'+k,.043*i)
   gap=Math.min(gap,shaft.closestPointToPoint(p,true,new T.Vector3()).distanceTo(p))
  }
  return gap
 }
 // Mirror a steep traverse. The high foot leads and the low leg supports.
 for(const side of [-1,1]){
  cross=.6*side
  model.update(null)
  pose(0,0,14,{flex:0})
  const high=at('boot'+(-side)),low=at('boot'+side)
  assert(high.y>low.y&&high.z-low.z>.19)
  assert(at('hips').x*side<-.08)
  assert(hip(side).distanceTo(at('cuff'+side))>hip(-side).distanceTo(at('cuff'+(-side))))
  assert(poleGap(side)>.13&&poleGap(-side)>.13)
 }
 let minExtension=1,minClearance=1
 for(grade of [0,.32,.6,.9])for(cross of [-.6,-.3,0,.3,.6]){
  for(const sign of [-1,1])for(const flex of [-.8,0,.8]){
   model.update(null)
   pose(0,sign*.65,12,{flex,woman:sign<0})
   const centre=hip(1).lerp(hip(-1),.5),legs={}
   for(const k of [-1,1]){
    const socket=hip(k).sub(centre).add(at('hips'))
    const ankle=at('cuff'+k),knee=at('cuff'+k,.43)
    assert(Math.abs(knee.distanceTo(socket)-.45)<.0001,'stretched thigh')
    legs[k]=ankle.distanceTo(socket)
    const tip=at('pole'+k,-1.1),hand=at('hand'+k)
    assert(hand.distanceTo(at('pole'+k))<.0001&&Math.abs(tip.distanceTo(hand)-1.1)<.0001)
    assert(tip.y>=snow(tip.x,tip.z),'trailing pole buried')
    minClearance=Math.min(minClearance,poleGap(k))
   }
   minExtension=Math.min(minExtension,legs[sign]-legs[-sign])
   if(!cross){
    assert(at('hips').x*sign<-.35,'hips must move inside the arc')
    assert(at('hand'+sign).z>at('hand'+(-sign)).z,'outside hand drives forward')
   }
  }
 }
 assert(minExtension>.04&&minClearance>.13,'leg loading or pole clearance')
 grade=.32;cross=0
 // Link two turns. The new inside pole catches briefly at the release,
 // then lifts. At speed both baskets should stay clear throughout.
 for(const speed of [8,20]){
  model.update(null)
  const touches=[],last={}
  for(let i=0;i<=144;i++){
   const t=i/60
   pose(t,.64*Math.sin(t*Math.PI),speed,{tuck:speed>15?1:0})
   for(const k of [-1,1]){
    const tip=at('pole'+k,-1.1).add(model.group.position)
    const gap=tip.y-snow(tip.x,tip.z)
    if(speed>15)assert(gap>.06,'fast skier stabbing the snow')
    if(gap<.01&&last[k]?.distanceTo(tip)<.001&&touches.at(-1)!==k)touches.push(k)
    last[k]=tip
   }
  }
  assert.deepEqual(touches,speed===8?[1,-1]:[])
 }
 console.log({minExtension,minClearance})

 // While checking across the hill, the uphill fist used to swing the
 // pole through the knee. Test the actual driver through to the stop.
 let clearance=1
 for(const side of [-1,1])for(grade of [.1,.32,.6]){
  model.update(null)
  const run=freeRun({x:0,z:0,yaw:0,speed:14},snow)
  const rest={}
  for(let i=0;i<180;i++){
   const turning=i<26
   const {rider:r}=run(1/60,{left:side===1&&turning,right:side===-1&&turning,brake:!turning})
   pose(i/60,r.lean,r.speed,{...r,own:false})
   for(const k of [-1,1]){
    clearance=Math.min(clearance,poleGap(k))
    if(i===179){
     const tip=at('pole'+k,-1.1)
     assert.equal(r.speed,0)
     assert(Math.abs(tip.y-snow(tip.x,tip.z))<.035,'pole floating above stopped skier')
     rest[k]=at('skiPlank'+k)
    }
   }
  }
  assert(Math.abs(rest[1].y-rest[-1].y)>.01,'one binding must be higher on a traverse')
 }
 assert(clearance>.13,'shaft crosses a knee during a braking turn')

 // Release across an inclined face with steering held. Test that the
 // high boot and low boot separate smoothly from the actual snow frame.
 let tipMotion=0,bootMotion=0
 for(const side of [-1,1])for(grade of [.1,.32,.6])for(const charge of [12,30]){
  cross=.25
  model.update(null)
  const run=freeRun({x:0,z:0,yaw:0,speed:18},snow)
  let airborne=0
  const prior={}
  for(let i=0;i<60&&airborne<11;i++){
   const {rider:r}=run(1/60,{left:side===1,right:side===-1,jump:i<charge})
   pose(i/60,r.lean,r.speed,{...r,own:false})
   if(r.air?.airborne)airborne++
   const centre=hip(1).lerp(hip(-1),.5)
   for(const k of [-1,1]){
    const socket=hip(k).sub(centre).add(at('hips'))
    assert(Math.abs(socket.distanceTo(at('cuff'+k,.43))-.45)<.0001,'leg stretched on release')
    const boot=at('boot'+k),tip=new T.Vector3(0,0,.9).applyMatrix4(model.parts['ski'+k].matrix)
    if(airborne){
     tipMotion=Math.max(tipMotion,tip.distanceTo(prior[k].tip))
     bootMotion=Math.max(bootMotion,boot.distanceTo(prior[k].boot))
    }
    prior[k]={boot,tip}
   }
  }
  assert.equal(airborne,11,'turning jump must launch')
 }
 assert(tipMotion<.035&&bootMotion<.035,'ski snapped level at takeoff')
 console.log({clearance,tipMotion,bootMotion})

 // A fast, straight drive through the lip should keep both cuffs
 // loaded. Measure knee flex and upper body pitch in the snow frame.
 grade=.28;cross=0
 for(const push of [false,true]){
  model.update(null)
  const run=freeRun({x:0,z:0,yaw:0,speed:18},snow)
  const normal=new T.Vector3(0,1,grade).normalize()
  let crouch,prior,extended=false,caught=false,landed=false
  for(let i=0;i<110;i++){
   const {rider:r}=run(1/60,{jump:i<30,push})
   pose(i/60,r.lean,r.speed,{...r,own:false})
   const head=at('head'),hipPos=at('hips')
   if(i===29)crouch=hipPos
   if(i>29&&r.pop)assert(head.distanceTo(prior)<.085,'head snapped on extension')
   if(r.air?.airborne&&!extended){
    extended=true
    assert(head.distanceTo(prior)<.01,'launch discontinuity')
    assert(hipPos.clone().sub(crouch).dot(normal)>.23,'did not extend from the squat')
    assert(head.clone().sub(hipPos).angleTo(normal)>.2,'torso straightened at takeoff')
    const centre=hip(1).lerp(hip(-1),.5)
    for(const k of [-1,1]){
     const knee=at('cuff'+k,.43),shin=knee.clone().sub(at('cuff'+k))
     const thigh=hip(k).sub(centre).add(hipPos).sub(knee)
     const flex=shin.angleTo(thigh)
     assert(flex>.77&&flex<1.01,'knee too straight or folded at takeoff')
     assert(shin.angleTo(normal)>.25,'lost cuff pressure')
    }
   }
   if(Math.abs(r.air?.kick)===1)caught=true
   if(r.air?.sink>.5)landed=true
   prior=head
  }
  assert(extended&&landed&&caught===push,'jump, optional grab and landing')
 }

 // Spot a spin before the feet finish unwinding. Sample the helmet
 // and pack in the local rig so the overall rotation cancels out.
 for(const side of [-1,1]){
  model.update(null)
  const run=freeRun({x:0,z:0,yaw:0,speed:18},snow)
  let coiled=false,ahead=false,aligned=false
  for(let i=0;i<100;i++){
   const {rider:r}=run(1/60,{left:side===1,right:side===-1,jump:i<30})
   pose(i/60,r.lean,r.speed,{...r,own:false})
   const bearing=part=>{
    const f=new T.Vector3().setFromMatrixColumn(model.parts[part].matrix,2)
    return side*(Math.atan2(f.x,f.z)-r.yaw)
   }
   if(r.load>.99)coiled||=bearing('pack')<-.2
   if(Math.abs(r.air?.spin)>3)ahead||=bearing('head')>.7
   if(Math.abs(r.air?.spin)>5&&r.air.after>-.1)aligned||=Math.abs(bearing('head'))<.14
   for(const k of [-1,1])assert(poleGap(k)>.13,'shaft caught knee during spin')
  }
  assert(coiled&&ahead&&aligned,'wind up, lead the spin and face the landing')
 }

 // Transfer the final yaw from airborne rotation into a skid. Use the
 // whole rig transform here so a local retarget cannot hide a snap.
 for(const side of [-1,1])for(const trim of [-1,1]){
  model.update(null)
  const run=freeRun({x:0,z:0,yaw:0,speed:18},snow)
  let prev,landing
  for(let i=0;i<110;i++){
   const turn=i<27?0:i<44?side:side*trim
   const {rider:r}=run(1/60,{left:turn===1,right:turn===-1,jump:i<30,push:true})
   pose(i/60,r.lean,r.speed,{...r,own:false})
   if(r.air?.after==null||r.air.after<-.115||r.air.after>.15)continue
   const rot=name=>model.parts[name].getWorldQuaternion(new T.Quaternion())
   const wrist=k=>model.parts['hand'+k].getWorldPosition(new T.Vector3()).sub(model.group.position)
   const here={head:rot('head'),pack:rot('pack'),left:wrist(1),right:wrist(-1)}
   if(prev){
    for(const key of ['head','pack'])assert(prev[key].angleTo(here[key])<.115,'spin angle snapped on landing')
    for(const key of ['left','right'])assert(prev[key].distanceTo(here[key])<.13,'glove jumped on landing')
   }
   if(!r.air.airborne)landing??=r.slip
   prev=here
  }
  assert(landing*side*trim>.3,'expected a sideways landing')
 }

 // Measure the actual joints, including the helmet sleeves. Replaying a
 // mirrored jump on an even grade isolates the two stages of absorption
 // from any difference in snow height left to right.
 for(const sign of [-1,1]){
  model.update(null)
  const run=freeRun({x:0,z:0,yaw:0,speed:18},snow)
  const samples=[]
  const ring=(name,i)=>{
   const p=model.parts[name].geometry.attributes.position
   return new T.Vector3().fromBufferAttribute(p,i*21).lerp(new T.Vector3().fromBufferAttribute(p,i*21+10),.5)
  }
  for(let i=0;i<300;i++){
   const {rider:r}=run(1/120,{jump:i<60,push:true})
   const eye=new T.Vector3(r.x,(r.air?.y??snow(r.x,r.z))+1.5,r.z)
   const air=r.air&&{...r.air,sign,kick:sign*Math.abs(r.air.kick||0)}
   model.update({...r,air,own:true},eye,1,i/120)
   if(!i){
    for(const k of [-1,1]){
     const sleeve='view'+k
     const elbow=ring(sleeve,15)
     const flex=elbow.clone().sub(ring(sleeve,0)).angleTo(ring(sleeve,30).sub(elbow))
     assert(flex>.85&&flex<1.6,'helmet elbows locked or collapsed')
    }
   }
   if(!air||air.after<0||air.after>.85)continue
   const centre=hip(1).lerp(hip(-1),.5)
   const leg=k=>hip(k).sub(centre).add(at('hips')).distanceTo(at('cuff'+k))
   const lead=at('boot'+(-sign)).z-at('boot'+sign).z
   for(const k of [-1,1]){
    const boot=at('boot'+k)
    assert(Math.abs(boot.y-snow(boot.x,boot.z))<.006,'ski left snow on absorption')
    assert(at('hand'+k).distanceTo(at('pole'+k))<.001,'hand separated from pole')
   }
   samples.push({t:air.after,lead,front:leg(-sign),back:leg(sign),
    wrist:at('hand'+sign).y,shoulder:ring('arm'+sign,0).y,
    tilt:ring('arm'+sign,0).y-ring('arm'+(-sign),0).y,
    grips:at('grip'+sign).y-at('grip'+(-sign)).y})
  }
  const trough=key=>samples.reduce((a,b)=>a[key]<b[key]?a:b).t
  assert(samples[0].lead>.11&&Math.abs(samples.at(-1).lead)<.005,'did not settle ski lead')
  assert(trough('front')>trough('back')+.02,'both knees bottomed together')
  assert(trough('shoulder')>trough('back')+.014&&trough('wrist')>trough('shoulder')+.014,'rigid landing')
  for(const key of ['tilt','grips']){
   assert(samples[0][key]>0&&samples.some(s=>s[key]<-.015)&&Math.abs(samples.at(-1)[key])<.001,'counterbalance')
  }
 }

 // Throw both skis across the hill immediately on touchdown. The arm
 // on the trailing side can hit the knee as the shoulder turns away.
 for(const side of [-1,1]){
  model.update(null)
  cross=-.25*side
  const run=freeRun({x:0,z:0,yaw:0,speed:18},snow)
  let tested=false
  for(let i=0;i<135;i++){
   const turn=i>=26&&i<44
   const {rider:r}=run(1/60,{left:side===1&&turn,right:side===-1&&turn,jump:i<30,brake:i>=79})
   pose(i/60,r.lean,r.speed,{...r,own:false})
   if(r.air?.after>0&&r.skid>.6){
    tested=true
    for(const k of [-1,1])assert(poleGap(k)>.13,'braking pole caught knee on landing')
   }
  }
  assert(tested)
 }

 // A tap on level snow should complete a pair of steps. Use the actual
 // rockered planks, including model-specific waist and length scales.
 grade=cross=0
 let separation=1
 for(const side of [-1,1])for(const board of Object.values(skis)){
  model.update(null)
  const run=freeRun({x:0,z:0,yaw:0,skis:board.id},snow)
  const fixed={},raised={}
  for(let i=0;i<42;i++){
   const {rider:r}=run(1/120,{left:side===1&&i===0,right:side===-1&&i===0})
   pose(i/120,r.lean,r.speed,{...r,skis:board.id,own:false})
   const a=r.pivot?r.pivot.base+.5*r.pivot.delta:r.yaw
   const lateral=new T.Vector3(Math.cos(a),0,-Math.sin(a))
   let gap=0,down=0
   for(const k of [-1,1]){
    const mesh=model.parts['skiPlank'+k],p=mesh.geometry.attributes.position
    const pt=new T.Vector3()
    let min=Infinity,low=Infinity
    for(let j=0;j<p.count;j++){
     pt.fromBufferAttribute(p,j).applyMatrix4(mesh.matrix)
     min=Math.min(min,k*lateral.dot(pt))
     low=Math.min(low,pt.y)
    }
    gap+=min
    const lift=r.pivot?pivotStep(r.pivot,k).lift:0
    assert(low>-.003,'rocker below snow')
    if(lift>.95){
     assert(low>.055,'lift the swinging ski')
     raised[k]=true
    }
    if(lift<1e-8){
     down++
     assert(low<.005,'support lost contact')
     const tail=new T.Vector3(0,0,-.86).applyMatrix4(mesh.matrix)
     const tip=at('pole'+k,-1.1)
     if(fixed[k]){
      assert(tail.distanceTo(fixed[k].tail)<.001,'supporting ski slid')
      assert(tip.distanceTo(fixed[k].tip)<.001,'pivot pole slipped')
     }
     fixed[k]={tail,tip}
    }else fixed[k]=null
   }
   assert(down,'both feet off snow')
   separation=Math.min(separation,gap)
  }
  assert(raised[-1]&&raised[1],'one step per foot')
 }
 assert(separation>.01,'ski tails crossed during pivot')
 console.log({boards:Object.keys(skis).length,separation})

 // Countersteer immediately or after five frames. The glove must not
 // spin around its pole when the trailing wrist lines up with the shaft.
 const snowLip=(x,z)=>2000-.12*Math.max(0,z-17)
 const landingRig=skier({scene:new T.Scene(),u,extra:{},air:'',snow:snowLip})
 let rollStep=0
 for(const sign of [-1,1])for(const delay of [0,.08]){
  const run=freeRun({x:0,z:0,speed:22,yaw:0},snowLip),last={}
  landingRig.update(null)
  let touch,fallen=false
  for(let i=0;i<157;i++){
   const t=i/60,s=sign*(t<.46?0:!touch||t<touch+delay?1:-1)
   const {rider:r,elapsed}=run(1/60,{jump:t<.5,left:Math.max(s,0),right:Math.max(-s,0)})
   if(r.air?.settling)touch??=elapsed
   fallen||=!!r.crash
   if(i<85)continue
   landingRig.update({...r,woman:sign>0,own:false},new T.Vector3(0,2002,-3),1,t)
   for(const k of [-1,1]){
    const q=landingRig.parts['hand'+k].getWorldQuaternion(new T.Quaternion())
    if(touch)rollStep=Math.max(rollStep,q.angleTo(last[k]))
    last[k]=q
   }
  }
  assert(touch&&fallen===!!delay,'test must include a save and a late catch')
 }
 assert(rollStep<.32,'glove snapped around pole on landing')

 // Sweep both sides of a fall across a bank. Inspect actual shell,
 // helmet, glove and sleeve vertices against the snow and check the
 // chest and arm support the slide before the skier pushes upright.
 const point=new T.Vector3()
 function underside(name){
  const mesh=model.parts[name],positions=mesh.geometry.attributes.position
  let low=Infinity
  for(let i=0;i<positions.count;i++){
   point.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrix)
   low=Math.min(low,point.y-snow(point.x,point.z))
  }
  return low
 }
 let lowest=1,highest=0
 const shaftRay=new T.Raycaster()
 shaftRay.near=.04;shaftRay.far=1.1
 function checkShaft(k){
  const grip=at('pole'+k)
  shaftRay.set(grip,at('pole'+k,-1.1).sub(grip).normalize())
  for(const name of ['coat','hips','leg1','leg-1','boot1','boot-1']){
   const part=model.parts[name],side=part.material.side
   // The cloth vertices deform each frame. Refresh their bounds
   // and intersect in the same local frame as the glove.
   part.geometry.computeBoundingSphere()
   part.matrixWorld.copy(part.matrix)
   part.material.side=T.DoubleSide
   const hits=shaftRay.intersectObject(part,false)
   part.material.side=side
   assert(!hits.length,'pole crossed '+name+' while falling or standing up')
  }
 }
 for(const sign of [-1,1])for(cross of [-.3,.3])for(const hard of [false,true]){
  model.update(null)
  grade=.34
  const end=hard?135:36,woman=cross>0,head=woman?'headW':'head'
  let previous
  for(let i=0;i<=end;i++){
   const time=i/60,speed=hard?Math.max(0,2-5*time):11
   const crash={sign,hard,time,severity:hard?.9:.35,speed:14,slip:sign*.09,edge:sign*.23}
   const m=fallMotion(crash)
   const eye=new T.Vector3(m.lateral,0,-m.back)
   eye.y=snow(eye.x,eye.z)+1.64-m.drop
   model.update({x:0,z:0,yaw:0,gaze:0,dip:.42,stroke:1,lean:0,pressure:1,own:true,woman,pop:0,speed,crash},eye,1,time)
   const crown=at(head),height=crown.y-snow(crown.x,crown.z)
   if(previous)assert(crown.distanceTo(previous)<.14,'head snapped at impact')
   previous=crown
   if(hard)for(const k of [-1,1])checkShaft(k)
   if(i%4===0){
    const jacket=underside('coat')
    const floor=Math.min(jacket,underside(head),underside('pack'),underside('hips'))
    lowest=Math.min(lowest,floor)
    if(hard&&time>.78&&time<1.17)highest=Math.max(highest,jacket)
    for(const k of [-1,1]){
     for(const part of ['arm','leg','hand','view','grip'])lowest=Math.min(lowest,underside(part+k))
     for(const [glove,pole] of [['hand','pole'],['grip','gripPole']]){
      assert(at(glove+k).distanceTo(at(pole+k))<1e-6,'released a pole in a fall')
      assert(Math.abs(at(glove+k).distanceTo(at(pole+k,-1.1))-1.1)<1e-6,'pole stretched')
     }
    }
   }
   if(!hard)assert(height>.84&&Math.abs(crown.x)<.54,'glancing hit toppled skier')
   if(hard&&i===60)assert(height<.61&&sign*crown.x>.87&&m.drop>1,'did not slide onto the side')
   if(hard&&i===99)assert(height>.78&&height<1.27,'missing braced crouch')
   if(i===end)assert(height>1.17&&m.weight===0&&m.drop===0&&m.roll===0,'failed to recover')
  }
 }
 assert(lowest>-.005&&highest<.021,'skier penetrated or floated over the snow')
 console.log({lowest,highest,rollStep})

 // Graze the same straight wall on either side. The glove can arrive
 // before the skis and the basket can return to it during the recoil.
 grade=cross=0
 const barrier=()=>-Infinity
 barrier.wall=(x,z,r)=>z+r>5?{nx:0,nz:-1,depth:z+r-5}:null
 let gap=1
 for(const sign of [-1,1]){
  model.update(null)
  const run=freeRun({x:0,z:0,speed:14,yaw:sign*1.3},snow,barrier)
  let touched=false
  for(let i=0;i<140;i++){
   const {rider:r}=run(1/60,{})
   pose(i/60,r.lean,r.speed,{...r,own:false})
   if(!r.wall)continue
   if(r.crash&&!r.crash.hard)touched=true
   for(const name of ['arm','hand','pole']){
    const mesh=model.parts[name+(-sign)],p=mesh.geometry.attributes.position
    for(let j=0;j<p.count;j++){
     point.fromBufferAttribute(p,j).applyMatrix4(mesh.matrix)
     gap=Math.min(gap,r.wall.distance-point.z)
    }
   }
  }
  assert(touched)
 }
 assert(gap>.001,'glove, sleeve or pole penetrated the wall')
 console.log({wallClearance:gap})
}

// For a ramp, subdividing into more display frames preserves the exact
// response, including the settling phase after the edge change.
function ramp(fps){
 const sample=skiBalance()
 let state
 for(let i=0;i<=fps;i++){
  const t=Math.min(1,2*i/fps)
  const r={lean:t-.5,slip:t*.4,skid:.2*t,pressure:t+1}
  state=sample(r,1/fps,!i,1,0,t,.3*t,1-t)
  if(i===fps/2){
   assert(state.upper<r.lean&&state.upper>0,'shoulders lag the edge')
   assert(state.absorb>state.upper+.25,'legs respond earlier to load')
   assert.deepEqual(sample(r,0,false,1,0,t,.3*t,1-t),state,'pause holds pose')
  }
 }
 return state
}
const reference=ramp(120)
for(const fps of [24,30,60]){
 const actual=ramp(fps)
 for(const key of Object.keys(reference))assert(Math.abs(reference[key]-actual[key])<1e-8,key)
}
