import assert from 'node:assert/strict'
import * as T from 'three'
import {skier} from '../skier.js'
import {bootBearing,climbStride} from '../tourSupport.js'

// Verify the rendered boots, bindings and pole tips, including the downhill
// hand on a traverse. Sample both halves of a complete step cycle.
const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:any,apply:()=>any,set:()=>true})
globalThis.document={createElement:()=>any}
const u={mode:{value:new T.Vector3(1,0,0)},grain:{value:null},reach:{value:1},time:{value:0}}
const eye=new T.Vector3(0,2,-3)
let climb=0,cross=0
const snow=(x,z)=>climb*z+cross*x
const model=skier({scene:new T.Scene(),u,extra:{},air:'',snow})
const at=(name,y=0)=>new T.Vector3(0,y,0).applyMatrix4(model.parts[name].matrix)
let drift=0,leg=0,planted=0
for(const kind of ['skin','boot'])for(const [g,c] of [[0,0],[.17,.37],[.35,-.65],[.19,-.74],[.45,0],[.72,-.12],[-.35,.2]]){
 climb=g;cross=c
 const stride=Math.max(.56,1-Math.abs(climb)*.93)
 const fixed={}
 const hold=(name,p)=>{
  fixed[name]??=p
  drift=Math.max(drift,p.distanceTo(fixed[name]))
  assert(drift<.001,'loaded '+name+' slid on '+[g,c])
  planted++
 }
 for(let i=0;i<120;i++){
  const phase=Math.PI*(.5+i/60),z=.58*stride*i/60
  model.update({x:0,z,yaw:0,gaze:0,dip:0,speed:.6,lean:0,tour:{kind,phase,stride,go:1}},eye,1,i/60)
  const world=new T.Vector3(0,snow(0,z),z)
  for(const k of [-1,1]){
   const tip=at('pole'+k,-1.1).add(world)
   const gap=tip.y-snow(tip.x,tip.z)
   const beat=k*Math.cos(phase)
   if(beat>.15){
    hold('pole'+k,tip)
    assert(Math.abs(gap)<.001,'pole left the snow under load')
    const name=(kind==='skin'?'ski':'boot')+(-k)
    hold(name,at(name).add(world))
   }
   if(beat<-.98)assert(gap>.07,'basket should clear the snow in recovery')
   assert(gap>-.001,'buried pole')
   assert(at('hand'+k).distanceTo(at('pole'+k))<.001,'let go of pole')
   leg=Math.max(leg,at('cuff'+k).distanceTo(at('hips')))
   assert(leg<.885,'overextended downhill leg')
  }
 }
}
// A refitted bootpack on a glacier can be longer than the original
// time-sampled line even when stride and cadence are unchanged.
const stretch={step:3,xs:[0,0,0],zs:[0,3.43,6.43],legs:[{a:0,b:6,strides:21}]}
const strideAt=d=>climbStride({kind:'boot',stride:.5,walk:{stretch,d}})
for(const d of [0,.5,1.2,2.4])assert(Math.abs(strideAt(d)*.58*21-6.86)<1e-8)
assert(Math.abs(strideAt(5)*.58*21-6)<1e-8)
assert(strideAt(2)>strideAt(3)&&strideAt(3)>strideAt(4))

// Traverse a refitted bend and its mirror. The heading crosses ±π.
// Compare the posed boot and pole against the actual printed step, even
// after jumping straight to the middle of a loaded stance.
let onBend=0,printError=0
for(const direction of [-1,1]){
 const xs=[0,.18,1.22,1.48,.68,.59].map(x=>x*direction),zs=[0,-2.9,-6.49,-9.6,-12.14,-15.08]
 const stretch={step:3,xs,zs,legs:[{a:0,b:15,strides:42}]},pace=15/42
 climb=-.28;cross=direction*.3
 const atDistance=d=>{
  const i=Math.floor(d/3),axis=v=>v[i]+(v[i+1]-v[i])*(d/3-i)
  return [axis(xs),axis(zs)]
 }
 const heading=d=>{
  const [a,b]=atDistance(d-1.6),[c,e]=atDistance(d+1.6)
  return Math.atan2(c-a,e-b)
 }
 for(const i of [9,16,17,18,24,25,26]){
  const k=i%2?1:-1,d0=i*pace,[a,b]=atDistance(d0),yaw0=heading(d0)
  const X=Math.sin(yaw0),Z=Math.cos(yaw0)
  const target=new T.Vector2(a+Z*.115*k,b-X*.115*k)
  const basket=new T.Vector2(a-X*.06-Z*.3*k,b-Z*.06+X*.3*k)
  let heel,tip
  for(const u of [-.46,-.21,.04,.16,.46,0,-.4]){
   const d=(i+u)*pace,[x,z]=atDistance(d),yaw=heading(d)
   assert(Math.abs(bootBearing(stretch,d)-yaw)<1e-10)
   const phase=Math.PI*(i+u),tour={kind:'boot',phase,go:1,stride:pace/.58,walk:{d,stretch}}
   model.update({x,z,yaw,gaze:yaw,dip:0,speed:.45,lean:0,tour},eye,1,d/.45)
   const centre=new T.Vector3(x,snow(x,z),z)
   const foot=at('boot'+k).add(centre),pole=at('pole'+(-k),-1.1).add(centre)
   const sole=new T.Vector3(0,0,.15).applyMatrix4(model.parts['boot'+k].matrix).add(centre)
   heel??=foot;tip??=sole
   printError=Math.max(printError,foot.distanceTo(heel),sole.distanceTo(tip),
    target.distanceTo(new T.Vector2(foot.x,foot.z)),basket.distanceTo(new T.Vector2(pole.x,pole.z)))
   assert(printError<.0001,'loaded boot swivel or pole drift on a bend')
   assert(Math.abs(pole.y-snow(pole.x,pole.z))<.0001,'basket height on traverse')
   assert(at('cuff'+k).distanceTo(at('hips'))<.885,'extended leg on traverse')
   onBend++
  }
 }
}
console.log('Tour support passed boot, ski, leg reach and pole checks',{planted,drift,leg,onBend,printError})
