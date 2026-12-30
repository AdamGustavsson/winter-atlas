import assert from 'node:assert/strict'
import * as T from 'three'
import {skier} from '../skier.js'
import {resolveHit} from '../skiImpact.js'

const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:any,apply:()=>any,set:()=>true})
globalThis.document={createElement:()=>any}
const v=(...args)=>new T.Vector3(...args)
const u={mode:{value:v(1,0,0)},grain:{value:null}}
let cross=0,grade=.24
const eye=v(0,2,-4),snow=(x,z)=>cross*x-grade*z
const rig=skier({scene:new T.Scene(),u,extra:{},air:'',snow})
const {pack,braid,headW}=rig.parts
const p=v(),q=v(),inverse=new T.Matrix4()
const shovel=[new T.Line3(v(.085,.14,-.14),v(.085,.335,-.115)),
 new T.Line3(v(.045,.338,-.115),v(.125,.338,-.115))]
const hair=braid.geometry.attributes.position
const centre=row=>v().fromBufferAttribute(hair,row*13).lerp(v().fromBufferAttribute(hair,row*13+6),.5)
function underside(mesh){
 const pos=mesh.geometry.attributes.position
 let gap=Infinity
 for(let i=0;i<pos.count;i++){
  p.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrix)
  gap=Math.min(gap,p.y-snow(p.x,p.z))
 }
 return gap
}
let poses=0,lowest=1,widest=0,nearest=1,change=0,short=1,long=0
for(const sign of [-1,1])for(const [bank,pitch,woman] of [[0,.24,true],[.37,.34,true],[-.3,.34,false]]){
 cross=bank;grade=pitch
 const crash=resolveHit({nx:0,nz:-1},12,0,1,sign).crash
 rig.update(null)
 let previous
 for(let i=0;i<=135;i++){
  const t=i/60
  crash.time=t
  const r={x:0,z:0,yaw:0,gaze:0,dip:.42,stroke:1,lean:0,pressure:1,own:false,woman,pop:0,speed:Math.max(0,2-5*t),crash}
  rig.update(r,eye,1,t)
  poses++
  assert(Math.abs(pack.matrix.determinant()-1)<1e-6,'pack stretched')
  const gap=underside(pack)
  lowest=Math.min(lowest,gap)
  if(t>.85&&t<1.08)widest=Math.max(widest,gap)
  if(!woman)continue
  assert(underside(braid)>0,'braid through snow')
  const root=v();for(let j=0;j<12;j++)root.add(p.fromBufferAttribute(hair,j))
  assert(root.multiplyScalar(1/12).distanceTo(v(0,-.074,-.112).applyMatrix4(headW.matrix))<1e-5,'detached from helmet')
  let length=0,a=centre(0)
  for(let row=1;row<=44;row++){
   const b=centre(row)
   length+=a.distanceTo(b)
   a=b
  }
  short=Math.min(short,length);long=Math.max(long,length)
  inverse.copy(pack.matrix).invert()
  const tail=a.applyMatrix4(inverse)
  if(previous)change=Math.max(change,previous.distanceTo(tail))
  previous=tail
  if(i===60)assert(tail.x*sign>.12,'braid failed to drape over low side')
  for(let j=0;j<hair.count;j++){
   p.fromBufferAttribute(hair,j).applyMatrix4(inverse)
   for(const rod of shovel)nearest=Math.min(nearest,rod.closestPointToPoint(p,true,q).distanceTo(p)-.014)
  }
  if(i===60||i===92){
   const before=pack.matrix.clone(),end=centre(44)
   rig.update(r,eye,1,t)
   assert(before.equals(pack.matrix)&&end.equals(centre(44)),'paused gear moved')
  }
 }
}
console.log({poses,lowest,widest,nearest,change,short,long})
assert(lowest>0&&widest<.016,'pack clipped or floated over the slide')
assert(nearest>0,'braid through shovel handle')
assert(change<.065,'abrupt swing in pack space')
assert(short>.40&&long<.49,'plait stretched or collapsed')
