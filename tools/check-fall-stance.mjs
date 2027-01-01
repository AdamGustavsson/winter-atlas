import assert from 'node:assert/strict'
import * as T from 'three'
import {skier} from '../skier.js'
import {skis} from '../skis.js'

const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:any,apply:()=>any,set:()=>true})
globalThis.document={createElement:()=>any}
const v=(x,y,z)=>new T.Vector3(x,y,z),eye=v(0,2,-4)
const u={mode:{value:v(1,0,0)},grain:{value:null}}
let cross=0,grade=0
const snow=(x,z)=>-grade*z-cross*x
const model=skier({scene:new T.Scene(),u,extra:{},air:'',snow})
const matrix=name=>model.parts[name].matrix
const at=(name,y=0)=>v(0,y,0).applyMatrix4(matrix(name))
const hip=k=>{
 const p=model.parts['leg'+k].geometry.attributes.position
 return v().fromBufferAttribute(p,0).lerp(v().fromBufferAttribute(p,12),.5)
}

// Test the actual bent planks, including flared shovels and steel.
// A positive gap along the lateral axis rules out crossings anywhere.
const p=v()
function extent(k){
 const mesh=model.parts['skiPlank'+k],positions=mesh.geometry.attributes.position
 const flex=mesh.material.uniforms.boardFlex.value
 let edge=Infinity
 for(let i=0;i<positions.count;i++){
  p.fromBufferAttribute(positions,i)
  const span=Math.max(0,Math.abs(p.z)-.25)/(p.z>0?.73:.61)
  p.y+=span*span*flex.getComponent((k<0?0:2)+(p.z>0?0:1))
  p.applyMatrix4(mesh.matrix)
  edge=Math.min(edge,k*p.x)
 }
 return edge
}

let separation=Infinity,pivotSlip=0,sweep=Infinity,cuffSkew=0,frames=0
for(const sign of [-1,1])for(const [id,pitch,bank,rise,duration,severity,scrape] of [
 ['black-crows-nocta',0,0,1.16,2.25,.78,0],
 ['black-crows-anima',.53,.27,1.42,2.49,.89,1],
 ['dynastar-m-pro-w-92',.34,-.3,1.02,1.97,.46,.53]
]){
 grade=pitch;cross=sign*bank
 model.update(null)
 const rider={x:0,z:0,yaw:0,gaze:0,dip:.42,stroke:1,lean:0,pressure:1,own:false,
  woman:skis[id].woman,skis:id,pop:0,speed:0}
 const last={},anchor={}
 const end=Math.ceil(duration*60)
 for(let i=0;i<=end;i++){
  const time=Math.min(duration,i/60),push=(time-rise)/(duration-rise)
  const crash={sign,hard:true,time,rise,duration,severity,scrape,speed:14}
  model.update({...rider,crash},eye,1,time);frames++
  const centre=hip(-1).lerp(hip(1),.5)
  separation=Math.min(separation,extent(-1)+extent(1))
  for(const k of [-1,1]){
   const ski=matrix('skiPlank'+k),along=v(0,0,1).transformDirection(ski)
   const toe=k*Math.atan2(along.x,along.z),low=k===sign
   const knee=at('cuff'+k,.43),ankle=at('cuff'+k),socket=hip(k).sub(centre).add(at('hips'))
   assert(Math.abs(knee.distanceTo(socket)-.45)<.0001,'leg disconnected')
   assert(ankle.distanceTo(socket)<=.851,'leg hyperextended')
   assert(at('boot'+k).distanceTo(at('ski'+k))<.0001,'boot left binding')
   if(last[k]){
    assert(Math.abs(toe-last[k].toe)<.013,'abrupt yaw')
    assert(knee.distanceTo(last[k].knee)<.089,'knee popped')
   }
   if(i===end||i===0)assert(Math.abs(toe)<1e-6,'residual toe rotation')
   if(time>.78&&time<rise){
    assert(toe>(low?.018:.094),'no split during the slide')
    const shin=knee.clone().sub(ankle).normalize(),side=v(1,0,0).transformDirection(ski)
    cuffSkew=Math.max(cuffSkew,Math.abs(shin.dot(side)))
   }
   if(push>=0&&push<.2){
    // Use the rolled bottom edge under the binding. A fixed centre
    // alone does not ensure the steel stays fixed on a bank.
    const edge=v(sign*.054,0,0).applyMatrix4(ski)
    assert(Math.abs(edge.y-snow(edge.x,edge.z)-.002)<1e-5,'edge lost the snow')
    anchor[k]??=edge
    if(low)pivotSlip=Math.max(pivotSlip,edge.distanceTo(anchor[k]))
    else if(push>.18)sweep=Math.min(sweep,edge.distanceTo(anchor[k]))
   }
   last[k]={toe,knee}
  }
 }
}
console.log({frames,separation,pivotSlip,sweep,cuffSkew})
assert(separation>.025,'ski silhouettes overlap')
assert(pivotSlip<.002,'load-bearing edge slipped')
assert(sweep>.012&&Number.isFinite(sweep),'upper leg failed to regroup first')
assert(cuffSkew<.4,'shin pulled sideways out of the rolled boot')
