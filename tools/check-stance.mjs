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
import {skiBalance} from '../skiBalance.js'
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
   if(Math.abs(r.air?.spin)>6.26)aligned||=Math.abs(bearing('head'))<.08
   for(const k of [-1,1])assert(poleGap(k)>.13,'shaft caught knee during spin')
  }
  assert(coiled&&ahead&&aligned,'wind up, lead the spin and face the landing')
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
