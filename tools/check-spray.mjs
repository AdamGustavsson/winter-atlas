import assert from 'node:assert/strict'
import * as T from 'three'
import {skier} from '../skier.js'
import {selectSnow} from '../snowDay.js'

// Use the same edges, slope solver and camera handoff as the full scene.
const any=new Proxy(function(){},{get:(_,key)=>key===Symbol.toPrimitive?()=>0:any,apply:()=>any,set:()=>true})
globalThis.document={createElement:()=>any}
const u={mode:{value:new T.Vector3(1,0,0)},grain:{value:null},sunMap:{value:new T.Texture()},localAmount:{value:0},detailDepth:{value:null},movingDepth:{value:null}}
const snow=(x,z)=>2000-.22*z-.1*x
let groomed=()=>1
const scene=new T.Scene(),rig=skier({scene,u,extra:{},air:'',snow,grooming:(x,z)=>groomed(x,z)})
const dust=scene.getObjectByName('Powder'),chips=scene.getObjectByName('Snow fragments'),shade=scene.getObjectByName('Powder shadow')
const count=()=>dust.geometry.instanceCount
const clock=dust.material.uniforms.clock
assert.equal(shade.geometry,dust.geometry)
// All three passes follow the live terrain lighting, including a change
// of light while old particles are still airborne.
for(const layer of [dust,chips,shade]){
 const {uniforms}=layer.material
 for(const key of ['mode','sunMap','localAmount','detailDepth','movingDepth'])assert.equal(uniforms[key],u[key])
}
function step(t,opts={}){
 const z=15*t,eye=new T.Vector3(0,snow(0,z)+3,z-6)
 rig.update({x:0,z,yaw:0,gaze:0,dip:.24,speed:15,lean:.6,skid:0,tuck:0,own:false,...opts},eye,1,t)
}
function run(hz,opts){
 rig.update(null)
 for(let i=0;i<=hz/2;i++)step(i/hz,opts)
 const {origin,velocity,slope}=dust.geometry.attributes
 let right=0,left=0
 const launches=[]
 for(let i=0;i<count();i++){
  const t=origin.getW(i),x=origin.getX(i),z=origin.getZ(i)
  assert(Math.abs(z-15*t)<.98,'launch at interpolated edge')
  assert(Math.abs(origin.getY(i)-snow(x,z))<.13,'launch near bed')
  assert(Math.abs(slope.getX(i)-.1)<.001&&Math.abs(slope.getY(i)-.22)<.001)
  if(velocity.getX(i)>0)left++
  else right++
  launches.push([x,z,t,velocity.getX(i)])
 }
 return {left,right,launches}
}
const turn=run(30)
assert(turn.left>turn.right*8&&turn.left>140)
for(const hz of [60,120]){
 const next=run(hz,{own:hz===120})
 assert.equal(next.launches.length,turn.launches.length)
 turn.launches.forEach((v,i)=>v.forEach((x,j)=>assert(Math.abs(x-next.launches[i][j])<.001,'consistent emission across frame rates and cameras')))
}
const other=run(60,{lean:-.6})
assert(other.right>8*other.left)
const flat=run(60,{lean:0})
assert(flat.launches.length<turn.launches.length*.2)
// Same trajectory on corduroy, across the boundary and in loose snow.
groomed=x=>+(x<0)
const edge=run(60)
groomed=()=>0
const loose=run(60)
assert(loose.launches.length>turn.launches.length*1.65)
assert(edge.launches.length>turn.launches.length&&edge.launches.length<loose.launches.length)
assert(run(60,{lean:0}).launches.length>flat.launches.length*3)
const offPiste=run(60,{lean:0,air:{sink:.9}})
const looseStop=run(60,{skid:1})
groomed=()=>1
const impact=run(60,{lean:0,air:{sink:.9}})
assert(offPiste.launches.length>impact.launches.length)
assert(impact.left>80&&impact.right>80)
const stop=run(60,{skid:1})
assert(looseStop.launches.length>stop.launches.length&&stop.launches.length>turn.launches.length)
console.log({groomed:turn.launches.length,straddling:edge.launches.length,ungroomed:loose.launches.length})
assert(chips.geometry.instanceCount>count()*4)
assert(dust.visible&&shade.visible&&chips.visible)
const time=clock.value,n=count()
step(.5,{own:true})
assert.equal(clock.value,time)
assert.equal(count(),n)
for(let i=31;i<=150;i++){
 step(i/60,{air:{airborne:true,grind:1,y:snow(0,i/4)+1,tuck:0,grade:.22}})
 assert(count()===n||count()===0,'no fresh snow on a rail')
}
assert(!dust.visible&&!shade.visible&&!chips.visible)
step(2.56,{air:{sink:1}})
assert(count()>0)
for(let i=0;i<count();i++){
 const o=dust.geometry.attributes.origin
 assert(Math.abs(o.getY(i)-snow(o.getX(i),o.getZ(i)))<.13,'landing must start on the ground')
}
step(.1)
assert.equal(count(),0,'rewind')
step(.15)
assert(count()>0)
step(.2,{x:40})
assert.equal(count(),0,'camera cut')
for(let i=0;i<=240;i++)step(i/60,{skid:1})
for(const layer of [dust,chips]){
 const g=layer.geometry
 assert.equal(g.instanceCount,g.attributes.origin.count)
 for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite))
}
rig.update(null)
assert(!dust.visible&&!shade.visible&&!chips.visible)
// At identical speed on already loose terrain, fresh cover changes
// the crest of the fan without increasing the number of launches.
groomed=()=>0
let radius=0,lift=0
for(const id of ['firm','flurries','powder','storm']){
 selectSnow(id)
 assert.equal(run(60).launches.length,loose.launches.length)
 const {shape,velocity,slope}=dust.geometry.attributes
 let r=0,v=0
 for(let i=0;i<count();i++){
  r+=shape.getZ(i)
  v+=velocity.getY(i)+velocity.getX(i)*slope.getX(i)+velocity.getZ(i)*slope.getY(i)
 }
 assert(r>radius&&v>lift)
 assert.equal(dust.material.uniforms.snowWind.value>0,id==='flurries'||id==='storm')
 radius=r;lift=v
 console.log(id,'mean launch radius and rise speed',r/count(),v/count())
}
selectSnow('firm')
console.log('Snow spray passed at 30, 60 and 120 fps, both edges and cameras, landing, rail, stop, pause, cuts and pool reuse.')
