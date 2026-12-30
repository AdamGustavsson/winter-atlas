import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {decode} from '../dist/ski/decode.js'
import {localHeight,flight,obstacles} from '../valley.js'
import {buildings} from '../village.js'
import {liftPath} from '../lifts.js'
import {PerspectiveCamera,Scene,Frustum,Matrix4,Vector3} from 'three'
import {prepareChairSnow} from '../chairSpecs.js'
import {plant,treeInView} from '../trees.js'

const read=f=>readFileSync(new URL('../dist/'+f,import.meta.url))
const buf=gunzipSync(read('ski/houches.dat'))
const data=decode(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength))
const sector={...data,data,amount:1}
const paths=JSON.parse(read('ski/houches.json')).lifts.map(liftPath)
prepareChairSnow(data,paths)
const v=gunzipSync(read('village.dat'))
const shells=buildings(new Int16Array(v.buffer,v.byteOffset,v.byteLength/2))
const above=obstacles(data,shells,paths)
const frames=flight(paths.find(l=>l.skin==='bellevue'),(x,z)=>localHeight(sector,x,z),above)
const camera=new PerspectiveCamera(45,1.6,.6,90000),scene=new Scene()
// Exercise actual sector binning, visibility and instance generation.
// Only the initial crown texture bake needs a rendering surface.
const noop=()=>{}
globalThis.document={createElement:()=>({getContext:()=>({beginPath:noop,moveTo:noop,lineTo:noop,stroke:noop})})}
const renderer={getRenderTarget:noop,getClearColor:noop,getClearAlpha:noop,setClearColor:noop,setRenderTarget:noop,render:noop}
const frame=plant(renderer,scene,camera,{},noop,new ArrayBuffer(0),{})
for(const m of scene.children)assert.equal(m.material.alphaToCoverage,false)
const msaa=new Scene()
renderer.getContext=()=>({getContextAttributes:()=>({antialias:true})})
plant(renderer,msaa,camera,{},noop,new ArrayBuffer(0),{})
for(const m of msaa.children){
 const mat=m.material
 assert.equal(mat.alphaToCoverage,m.layers.mask===1)
 for(const target of [null,{samples:4},{samples:0},null]){
  mat.onBeforeRender({getRenderTarget:()=>target})
  assert.equal(mat.uniforms.softEdges.value,m.layers.mask===1&&(!target||target.samples>1))
 }
}
delete globalThis.document
const view=new Matrix4(),frustum=new Frustum()
const coarse={intersectsBox:box=>frustum.intersectsBox(box),planes:[]}
const [near,medium,far,shadows]=scene.children
const tris=()=>[near,medium,far].reduce((n,m)=>n+m.geometry.instanceCount*m.geometry.index.count/3,0)
const casters=()=>shadows.geometry.attributes.stem.array.slice(0,shadows.geometry.instanceCount*6)
let before=0,after=0,count=0
for(let i=0;i<frames.length;i+=10){
 camera.position.fromArray(frames[i])
 camera.lookAt(new Vector3().fromArray(frames[i],3));camera.updateMatrixWorld()
 frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
 frame(coarse,[sector],.54)
 const prior=casters(),total=tris()
 frame(frustum,[sector],.54)
 assert.deepEqual(casters(),prior)
 assert.ok(tris()<=total)
 before+=total;after+=tris();count++
}
const plane={normal:{x:1,y:0,z:0},constant:0}
for(const h of [-20,20]){
 assert.equal(treeInView([plane],-20,0,0,h),true)
 assert.equal(treeInView([plane],-21,0,0,h),false)
}
assert.ok(after<before)
console.log({count,before,after,meanReduction:(before-after)/count,percent:100*(before-after)/before})
