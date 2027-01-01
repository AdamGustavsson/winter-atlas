import assert from 'node:assert/strict'
import * as T from 'three'
import {airPose,launch} from '../airs.js'
import {freeRun} from '../freeride.js'
import {skier} from '../skier.js'
import {skis} from '../skis.js'

// Holding push at takeoff or pressing it just after the lip commits the
// grab. Missing that window, or entering a glacier, leaves the air alone.
for(const fps of [30,60,120])for(const glacier of [false,true]){
 function jump(delay){
  const run=freeRun({x:0,z:0,yaw:0,speed:14,glacier},(x,z)=>2000-.24*z)
  let first=Infinity,caught=false
  const path=[]
  for(let i=0;i<2*fps;i++){
   const t=i/fps
   const {rider:r}=run(1/fps,{jump:t<.5,push:!delay||t-first>=delay})
   if(r.air?.airborne)first=Math.min(first,t)
   if(Math.abs(r.air?.kick)===1)caught=true
   path.push([r.x,r.z,r.speed,r.air?.y])
  }
  assert(Number.isFinite(first))
  assert.equal(caught,!glacier&&delay<.12)
  return path
 }
 const path=jump(Infinity)
 for(const delay of [0,.04,.2])assert.deepEqual(jump(delay),path)
}

const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:any,apply:()=>any,set:()=>true})
globalThis.document={createElement:()=>any}
const u={mode:{value:new T.Vector3(1,0,0)},grain:{value:null}}
const snow=(x,z)=>2000-.24*z-2.4*Math.min(1,Math.max(0,z/4))
const rig=skier({scene:new T.Scene(),u,extra:{},air:'',snow})
const at=(name,y=0,z=0)=>new T.Vector3(0,y,z).applyMatrix4(rig.parts[name].matrix)
let contacts=0
for(const seq of [0,1,2,3]){
 const j=launch(0,0,0,13,snow,()=>-Infinity,seq),k=j.sign
 assert(j.withGrab)
 const selected={...j,kick:true}
 for(const veto of [{speed:9.99},{duration:.89},{peak:.9},{butter:true}]){
  assert(!airPose({...selected,...veto},.45).kick)
 }
 for(const own of [false,true]){
  const woman=k<0,deck=woman?'black-crows-octo-birdie':'black-crows-nocta'
  let holds=0,firstHand,lastHand
  for(let i=0;i<=100;i++){
   const t=j.duration*i/100,z=j.speed*t,air=airPose(selected,t),base=airPose(j,t)
   for(const key of ['spin','flip','y','sink','compression'])assert.equal(air[key],base[key])
   if(t<=.12||t>=j.duration-.18)assert(!air.kick)
   if(!air.kick)continue
   assert(!air.grab&&!air.tweak&&!air.scissors)
   rig.update({own,woman,skis:deck,x:0,z,yaw:0,gaze:0,dip:.24,lean:0,skid:0,speed:j.speed,tuck:0,air},
    new T.Vector3(0,air.y+1.5,z),1,t)
   rig.group.updateMatrixWorld(true)
   for(const side of [-1,1]){
    const ski='ski'+side
    for(const d of [-.86,0,.98]){
     assert(side*at(ski,0,d).x>.09,'Skis crossed')
     const p=new T.Vector3(0,0,d).applyMatrix4(rig.parts[ski].matrixWorld)
     assert(p.y>snow(p.x,p.z),'A ski struck the landing early')
    }
   }
   if(Math.abs(air.kick)!==1)continue
   lastHand=at('hand'+(-k))
   firstHand??=lastHand
   const glove=rig.parts[(own?'grip':'hand')+k]
   const local=rig.parts['ski'+k].matrix.clone().invert().multiply(glove.matrix)
   const grip=new T.Vector3().setFromMatrixPosition(local),width=skis[deck].waist/2000
   assert(grip.distanceTo(new T.Vector3(k*(width+.046),.005,.06))<.003,'Glove lost its hold')
   if(!holds){
    // At the binding the sidewall is approximately 20 mm deep. Check
    // actual glove vertices, including the curl beneath the edge.
    const p=new T.Vector3(),a=glove.geometry.attributes.position
    let gap=Infinity,below=0
    for(let i=0;i<a.count;i++){
     p.fromBufferAttribute(a,i).applyMatrix4(local)
     const x=k*p.x-width
     gap=Math.min(gap,Math.max(x,-p.y,p.y-.02))
     if(x<0&&p.y<0)below++
    }
    assert(Math.abs(gap)<.003&&below>0,'Fingers missed or penetrated the sidewall')
   }
   const leg=side=>at('cuff'+side).distanceTo(at('hips').add(new T.Vector3(.095*side,0,0)))
   assert(leg(k)<.46&&leg(-k)>.79&&leg(-k)<.86,'Free leg should extend while the caught leg stays folded')
   holds++
  }
  assert(holds>=16,'Release after a sustained hold')
  assert(lastHand.distanceTo(firstHand)>.08,'Free arm froze during the hold')
  contacts+=holds
 }
}
console.log({contacts})
