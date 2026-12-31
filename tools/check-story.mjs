import assert from 'node:assert/strict'
import * as T from 'three'
import {skier} from '../skier.js'
import {muletsStory,hesitation,storyTime} from '../muletsStory.js'

const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:any,apply:()=>any,set:()=>true})
globalThis.document=any
const u={mode:{value:new T.Vector3(0,0,0)},grain:{value:null},reach:{value:1},time:{value:0}}
const eye=new T.Vector3(2,2,-3),snow=()=>3000
const rig=skier({scene:new T.Scene(),u,extra:{},air:'',snow})
for(const woman of [true,false])for(let n=0;n<=32;n++){
 const gaze=1.72*Math.sin(n/16*Math.PI)
 rig.update({x:-709,z:3275,yaw:0,gaze,lamp:true,lean:0,dip:0,speed:.3,woman,
  tour:{kind:'skin',go:1,phase:n*.15,stride:.81}},eye,1,n/30)
 rig.group.updateMatrixWorld(true)
 const lamp=rig.lampPose()
 const direction=new T.Vector3(Math.cos(lamp.dip)*Math.sin(lamp.yaw),Math.sin(lamp.dip),Math.cos(lamp.dip)*Math.cos(lamp.yaw))
 const pose=rig.parts.headlamp.matrixWorld
 const point=(y,z)=>new T.Vector3(0,y,z).applyMatrix4(pose)
 const lens=point(.074,.148),base=point(.076,.138)
 assert(lens.distanceTo(new T.Vector3(lamp.x,lamp.y,lamp.z))<1e-6,'glare must remain on the lens')
 assert(direction.dot(lens.sub(base).normalize())>.999999,'light must follow the lamp')
}
const clock=t=>storyTime(t)-hesitation(t)
for(let n=0;n<13*60-1;n++){
 const t=52+n/60,step=clock(t+1/60)-clock(t)
 assert(step>=-1e-8&&step<=1/60+1e-8,'one clock through the cut')
}
assert.equal(clock(56),clock(59),'Jules waits for Lou')
assert.equal(hesitation(65),0)
const trip={at:(time,o={},member=2)=>Object.assign(o,{x:10,z:member===1?10:7,yaw:0,
 kind:'stand',go:0,phase:0,hour:8,cover:1})}
const story=muletsStory(trip,snow,snow,()=>-Infinity)
for(const aspect of [360/780,1,1.6,2.1])for(let i=0;i<420;i++){
 const frame=story.frame(115+i/60,aspect),[x,,z]=frame.shot
 assert(frame.shot.every(Number.isFinite))
 assert(Math.hypot(x-10,z-10)>2.1,'keep Jules visible until the cut')
}
const anchors=story.frame(122).rider
const kit=new Map(),boots=new Map()
const point=(model,name)=>new T.Vector3().setFromMatrixPosition(model.parts[name].matrixWorld)
const sibling=skier({scene:new T.Scene(),u,extra:{},air:'',snow})
let lastRadius=0
for(let frame=0;frame<=24*30;frame++){
 const t=122+frame/30,{rider,shot}=story.frame(t,762/684)
 const {jules}=rider
 assert(shot.every(Number.isFinite))
 const gap=Math.hypot(rider.x-jules.x,rider.z-jules.z)
 assert(gap>=.55-1e-6&&gap<=1.72+1e-6)
 if(t>=126.5)assert(Math.abs(gap-.55)<1e-6,'both arrive within reach')
 if(t>=136){
  const radius=Math.hypot(shot[0]-shot[3],shot[2]-shot[5])
  assert(radius+1e-6>=lastRadius&&(!lastRadius||radius<lastRadius*1.065),'smooth retreat')
  if(t>144.5)assert(Math.abs(radius-13650)<.01,'hold the final wide shot')
  lastRadius=radius
 }
 if(t>138)continue
 for(const [model,who,woman] of [[rig,rider,true],[sibling,jules,false]]){
  const embrace=woman?rider.tour.embrace:jules.pose
  model.update({x:who.x,z:who.z,yaw:who.yaw,gaze:who.yaw,lean:0,dip:0,woman,speed:0,
   tour:{kind:'stand',go:0,phase:0,summit:true,screenTime:t,phone:embrace.phone,embrace}},eye,1,t)
  model.group.updateMatrixWorld(true)
  for(const k of [-1,1]){
   for(const name of ['pole'+k,'ski'+k]){
    const key=woman+name,at=point(model,name)
    if(!kit.has(key))kit.set(key,at)
    assert(kit.get(key).distanceTo(at)<1e-6,'planted kit moved with the hug')
   }
   const boot=point(model,'boot'+k),id=woman+':'+k
   if(embrace.feet[k].lift===0){
    if(boots.has(id))assert(boots.get(id).distanceTo(boot)<1e-6,'planted boot slid')
    boots.set(id,boot)
   }else boots.delete(id)
   assert(model.parts['palm'+k].visible&&!model.parts['hand'+k].visible)
   if(t>=127&&(!woman||k<0||t<=133)){
    const target=woman?jules:rider
    const palm=point(model,'palm'+k)
    assert(Math.hypot(palm.x-target.x,palm.z-target.z)<.32,'hand must wrap the other person')
   }
  }
 }
 assert(point(rig,'lou').distanceTo(point(sibling,'jules'))>.235,'helmets must pass one another')
 assert.equal(!!rig.parts.phone?.visible,t>134.68,'phone appears only after reaching the shoulder strap')
 if(t>134.68){
  const phone=point(rig,'phone')
  assert(phone.distanceTo(point(rig,'palm1'))<.09,'phone stays in the glove')
  if(t>=136.6)assert(phone.distanceTo(point(rig,'lou'))<.24,'phone reaches the ear')
 }
}
assert.deepEqual(story.frame(122).rider,anchors,'the pair must return to their starting marks on seek')
story.release()
// A close-up can be entered directly or revisited from the map. Only
// the siblings lower their gaiters. The goggle line must not stretch
// when the jaw drops. Seeking back should restore the original mouth.
for(const woman of [true,false]){
 const name=woman?'lou':'jules',base=woman?'headW':'head'
 const sample=screenTime=>{
  rig.update({x:0,z:0,yaw:0,gaze:0,dip:0,woman,speed:0,lean:0,
   tour:{kind:'stand',go:0,phase:0,stride:1,summit:screenTime!=null,screenTime}},eye,1,screenTime??0)
  assert.equal(rig.parts[base].visible,screenTime==null)
  assert(!rig.parts.phone.visible,'seeking back must hide the phone')
  assert(!rig.parts.palm1.visible&&rig.parts.hand1.visible,'restore the pole grip after the embrace')
  assert.equal(rig.parts[name].visible,screenTime!=null)
  assert.equal(rig.parts[name+'Kit'].visible,screenTime!=null)
  const {position,normal}=rig.parts[name].geometry.attributes
  assert(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite))
  return position.array.slice()
 }
 const start=sample(116),reaction=sample(woman?131.5:119.58)
 assert.notDeepEqual(start,reaction)
 assert.deepEqual(start.slice(-192),reaction.slice(-192))
 assert.deepEqual(sample(116),start)
 sample(null)
}
console.log('Helmet alignment, the stop on skins and the full summit push-in passed')
