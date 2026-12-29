import assert from 'node:assert/strict'
import * as T from 'three'
import {launch,airPose} from '../airs.js'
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
assert.equal(jump(.5).trick,'straight')
assert.equal(jump(2.4).trick,'backflip')
assert.equal(jump(2.4,1).trick,'360')
assert(jump(5).drop>9.6&&jump(5).drop<=10)
const land=(j,t)=>airPose(j,j.duration+t)
assert(land(jump(5),.115).sink>land(jump(.5),.115).sink)
assert.equal(land(jump(5),1),null)

// An off-axis bump attracts an unsteered rider. Input can veto the
// approach, but cannot drive sideways or brake in the air.
const bump=(x,z)=>2000-.24*z+1.4*Math.exp(-((x-2.2)**2)/.8-((z-80)**2)/10)
const run=()=>freeRun({x:0,z:0,yaw:0},bump)
for(const fps of [30,60,120]){
 const ski=run(),brake=run(),steer=run()
 let last,veto=false,count=0,landed=false
 for(let i=0;i<14*fps;i++){
  const {rider:r,state}=ski(1/fps,last?.air?.airborne?{left:true,brake:true}:{})
  assert(state.every(Number.isFinite))
  const b=brake(1/fps,{brake:veto}).rider,s=steer(1/fps,{right:veto}).rider
  veto||=!!b.air
  assert(!b.air?.airborne&&!s.air?.airborne)
  if(r.air?.airborne){
   count++
   assert(r.x>1&&r.air.y>=bump(r.x,r.z)-.001)
   if(last.air?.airborne){
    assert.equal(r.yaw,last.yaw)
    assert.equal(r.speed,last.speed)
    assert.equal(r.skid,0)
   }
  }else if(last?.air?.airborne)landed=true
  last=r
 }
 assert(veto&&count>fps&&landed&&!last.air)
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
 const load=frame(-.18),pop=frame(0),apex=frame(j.duration/2)
 assert(pop.hip-load.hip>.21)
 assert.equal(apex.head<apex.hip,j.trick==='backflip')
 if(seq)assert(new T.Vector3(0,0,1).transformDirection(rig.parts.ski1.matrixWorld).z<-.9)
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
