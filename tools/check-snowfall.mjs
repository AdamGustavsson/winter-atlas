import assert from 'node:assert/strict'
import * as T from 'three'
import {createSnowfall} from '../snowfall.js'

const scene=new T.Scene(),camera=new T.PerspectiveCamera(51,1.63,.37,90000)
let queries=0
const surface=(x,z)=>{queries++;return x>14?1234:1200}
function move(x,y,z){
 camera.position.set(x,y,z);camera.lookAt(x+2,y-1,z+4)
 camera.updateMatrixWorld()
}
move(10,1202,-14612)
const sky=createSnowfall(scene,camera,false,surface)
const layers=scene.children,first=layers[0],uniforms=first.material.uniforms
const count=()=>layers.reduce((sum,l)=>sum+(l.visible?l.geometry.instanceCount:0),0)
assert.equal(layers.length,3)
assert.equal(count(),0)
assert.equal(sky.update(0,0,2),false)
assert.equal(queries,0)
const densities=[.1,.35,.72,1].map(amount=>{
 assert.equal(sky.update(0,amount,2),true)
 return count()
})
assert.ok(densities.every((v,i)=>!i||v>densities[i-1]))
assert.equal(queries,17*17+4,'Reuse the roof tile while stationary')
const tex=uniforms.cover.value
for(const [i,h] of [[8,1200],[15,1234]]){
 const index=(8*17+i)*2,bytes=tex.image.data
 assert.equal(bytes[index]*256+bytes[index+1],h*10)
}
const full=count()
assert.ok(full<36000)
for(const layer of layers){
 const g=layer.geometry
 assert.ok(g.isInstancedBufferGeometry&&g.instanceCount===g.attributes.seed.count)
 assert.ok(layer.material.transparent&&layer.material.depthTest&&!layer.material.depthWrite)
 assert.equal(layer.frustumCulled,false)
 assert.ok(!layer.castShadow&&!layer.receiveShadow)
 assert.ok(g.attributes.seed.array.every(v=>Number.isFinite(v)&&v>=0&&v<1))
}
first.onBeforeRender({getCurrentViewport(v){v.set(0,0,932,603)}})
assert.deepEqual(uniforms.pixels.value.toArray(),[932,603])
assert.ok(uniforms.forward.value.distanceTo(camera.getWorldDirection(new T.Vector3()))<1e-8)
// Following the camera across a wrap plane must preserve a world-space
// flake. Verify each layer with the same periodic mapping as the vertex.
function world(mesh,point){
 const {wrap,cloud,forward}=mesh.material.uniforms
 const bias=forward.value.clone().multiplyScalar(.269)
 const f=point.clone().sub(wrap.value).sub(bias)
 return f.sub(f.clone().floor()).subScalar(.5).add(bias).multiplyScalar(cloud.value.x).add(camera.position)
}
const point=new T.Vector3(.37,.45,.58)
move(-.01,1202,-14612);sky.update(.01,1,1.5)
const before=layers.map(layer=>world(layer,point))
move(.01,1202,-14612);sky.update(.026,1,-1.5)
layers.forEach((layer,i)=>assert.ok(world(layer,point).distanceTo(before[i])<1e-7))
assert.ok(uniforms.velocity.value.x>0)
assert.ok(uniforms.shutter.value.x<0)
const traveled=uniforms.advection.value.x
sky.update(.026,1,8)
assert.equal(uniforms.advection.value.x,traveled,'A wind change must not teleport the snow')
move(27,1202,-14612)
assert.equal(sky.update(.1,1,1),false,'Under the roof')
assert.equal(count(),0)
move(27,1236,-14612)
assert.equal(sky.update(.2,1,1),true,'Above the roof')
assert.equal(uniforms.velocity.value.length(),0,'Camera cut resets shutter motion')
sky.shelter(1);sky.update(.31,1,1);assert.equal(count(),0,'Inside the tunnel')
sky.shelter(.6);sky.update(.36,1,1);assert.ok(count()>0&&count()<full)
sky.shelter(0)
assert.equal(sky.update(.4,1,-4,true),false)
assert.ok(count()>0&&count()<full*.2)
assert.ok(!layers.at(-1).visible,'No near flakes in reduced motion')
assert.ok(uniforms.shutter.value.length()===0&&uniforms.elapsed.value===0)
move(0,2200,0);sky.update(179.4,1,7)
assert.equal(uniforms.roof.value.z,0,'Skip mask above the canopy')
assert.equal(uniforms.velocity.value.length(),0)
sky.update(1798001123.48,1,-17)
assert.ok(uniforms.elapsed.value<4096)
for(const layer of layers){
 const {cloud,advection}=layer.material.uniforms
 assert.ok(advection.value.length()<cloud.value.x*Math.SQRT2)
}
let disposed=0
for(const m of layers)for(const resource of [m.geometry,m.material])resource.addEventListener('dispose',()=>disposed++)
tex.addEventListener('dispose',()=>disposed++)
sky.dispose();sky.dispose()
assert.equal(layers.length,0);assert.equal(disposed,7)
assert.equal(sky.update(222,1,11),false)
const mobile=createSnowfall(scene,camera,true)
mobile.update(1,1,4)
const compact=count()
assert.ok(compact<full*.5&&compact>full*.35)
mobile.dispose()
console.log({densities,compact,queries,disposed})

import {spindriftMix,spindriftNoise} from '../snowAudio.js'
import {selectSnow} from '../snowDay.js'
const wind={gain:.59,cutoff:6500}
const direct=(rx=1)=>spindriftMix(wind,3.8,rx,0)
assert.equal(direct().gain,0)
selectSnow('powder')
assert.equal(direct().gain,0,'A clear powder day has no storm gust')
selectSnow('flurries')
const light=direct()
selectSnow('storm')
const strong=direct()
assert.ok(strong.gain>light.gain*2.7&&strong.cutoff>light.cutoff)
assert.ok(strong.pan<0&&strong.pan===-direct(-1).pan)
assert.equal(spindriftMix({gain:0},7,0,1).gain,0,'Sheltered camera')
assert.equal(spindriftMix({gain:.09,cutoff:1300},7,0,1).cutoff,1300)
assert.ok(direct().gain!==spindriftMix(wind,6,1,0).gain)
selectSnow('firm')
const noise=spindriftNoise(24000)
const rms=Math.sqrt(noise.reduce((total,x)=>total+x*x,0)/noise.length)
const peak=noise.reduce((p,x)=>Math.max(p,Math.abs(x)),0)
assert.ok(peak<.62&&rms>.067&&rms<.114)
assert.deepEqual(noise,spindriftNoise(24000))
console.log({rms,peak,light:light.gain,strong:strong.gain})
