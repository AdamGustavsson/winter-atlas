import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {tourers} from '../tourers.js'
import {winterRidge} from '../winterRidge.js'
const read=file=>JSON.parse(readFileSync(new URL('../dist/'+file+'.json',import.meta.url)))
const path=read('lines')['Vallée Blanche classique'].slice(0,26)
assert.deepEqual(path,read('west').Approach.slice(0,26))
const scene=new T.Scene(),u={mode:{value:new T.Vector3(1,0,0)},grain:{value:null},reach:{value:1},time:{value:0}}
const height=(x,z)=>3700+.35*(z-1400)
winterRidge(scene,u,{},height,path)
const rails=scene.children[0],m=new T.Matrix4(),posts=[]
for(let i=0;i<rails.count;i++){
 rails.getMatrixAt(i,m)
 assert.ok(m.elements.every(Number.isFinite))
 if(Math.abs(m.elements[0]-.042)<.00001)posts.push([m.elements[12],m.elements[14]])
}
assert.ok(posts.length>120)
const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:any,apply:()=>any,set:()=>true})
globalThis.document={createElement:()=>any}
const crowd=tourers({scene,camera:new T.PerspectiveCamera(),u,extra:{},air:'',height,lane:()=>0,drift:()=>0,solid:()=>-1e9,still:{matches:false},routes:[{ids:[0],pieces:[{points:path,kind:'foot',step:.5}]}],draw(){}})
const trip=crowd.depart(0,0)
let error=0,clear=Infinity
for(let t=0;t<trip.duration;t+=.1){
 const {x,z,kind,d,stretch}=trip.at(t)
 assert.equal(kind,'boot')
 let best=Infinity
 for(let i=1;i<path.length;i++){
  const [a,b]=path[i-1],dx=path[i][0]-a,dz=path[i][1]-b
  const f=T.MathUtils.clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1)
  best=Math.min(best,Math.hypot(x-a-f*dx,z-b-f*dz))
 }
 // After the final post the group spreads out to change equipment.
 if(d<=stretch.L-7)error=Math.max(error,best)
 for(const [a,b] of posts)clear=Math.min(clear,Math.hypot(x-a,z-b))
}
console.log({posts:posts.length,error,clear})
assert.ok(error<.15&&clear>.65)
