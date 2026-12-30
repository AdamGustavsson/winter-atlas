import assert from 'node:assert/strict'
import * as T from 'three'
import {skier} from '../skier.js'
const any=new Proxy(function(){},{get:(_,key)=>key===Symbol.toPrimitive?()=>0:any,apply:()=>any,set:()=>true})
globalThis.document={createElement:()=>any}
const v=(x,y,z)=>new T.Vector3(x,y,z),eye=v(0,2,-4)
const u={mode:{value:v(1,0,0)},grain:{value:null}}
let cross,grade
const snow=(x,z)=>-grade*z-cross*x
const model=skier({scene:new T.Scene(),u,extra:{},air:'',snow})
const at=(name,y=0)=>v(0,y,0).applyMatrix4(model.parts[name].matrix)
const p=v()
function gap(name){
 const part=model.parts[name],pos=part.geometry.attributes.position
 let lo=Infinity
 for(let i=0;i<pos.count;i++){
  p.fromBufferAttribute(pos,i).applyMatrix4(part.matrix)
  lo=Math.min(lo,p.y-snow(p.x,p.z))
 }
 return lo
}
// Once motion stops, the glove takes the initial load. Transfer to
// the opposite pole, leaving the other arm free to reach for balance.
let hands=0,tips=0,palmDrift=0,tipDrift=0,low=1,high=0,tipDepth=0,tipGap=-1,step=0
for(const sign of [-1,1])for(const [g,c] of [[0,0],[.34,-.3],[.34,.3],[.6,.18],[-.17,.23]])for(const severity of [.42,1]){
 grade=g;cross=c
 model.update(null)
 let palm,tip,last
 const rise=1.16+.195*severity,duration=rise+1.09+.165*severity
 for(let i=-20;i<=60;i++){
  const t=i/60,time=rise+t*(duration-rise)
  const crash={sign,hard:true,time,severity,speed:14,rise,duration,scrape:.4}
  model.update({x:0,z:0,yaw:0,gaze:0,dip:.42,stroke:1,lean:0,pressure:1,own:false,woman:severity===1,pop:0,speed:0,crash},eye,1,time)
  const hand=at('hand'+sign),prop=at('pole'+(-sign),-1.1)
  if(last)step=Math.max(step,last.distanceTo(hand))
  last=hand
  if(t>=0&&t<=.2){
   palm??=hand
   palmDrift=Math.max(palmDrift,palm.distanceTo(hand))
   const clearance=gap('hand'+sign)
   high=Math.max(high,clearance)
   low=Math.min(low,clearance,gap('arm'+sign))
   hands++
  }
  if(t>=.53&&t<=.75){
   tip??=prop
   tipDrift=Math.max(tipDrift,tip.distanceTo(prop))
   tipDepth=Math.max(tipDepth,snow(prop.x,prop.z)-prop.y)
   tipGap=Math.max(tipGap,prop.y-snow(prop.x,prop.z))
   tips++
  }
 }
}
console.log({hands,tips,palmDrift,tipDrift,low,high,tipDepth,tipGap,step})
assert(palmDrift<.002&&high<.015&&low>-.004,'glove must take weight without sliding')
assert(tipDrift<.002&&tipDepth<.06&&tipGap<0,'pole must plant before the hip rises')
assert(step<.115,'recovering wrist snapped')
