import assert from 'node:assert/strict'
import * as T from 'three'
import {skier} from '../skier.js'
import {climbStride} from '../tourSupport.js'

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
console.log('Tour support passed boot, ski, leg reach and pole checks',{planted,drift,leg})
