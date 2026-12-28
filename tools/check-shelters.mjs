import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {buildings,ridgeShelters} from '../village.js'

const data=gunzipSync(readFileSync(new URL('../dist/village.dat',import.meta.url)))
const vertices=new Int16Array(data.buffer,data.byteOffset,data.byteLength/2)
const shells=buildings(vertices),original=vertices.slice()
// Half-metre west face survey around the two mapped Abri Simond roofs.
const patch=execFileSync('python3',['-c',`from PIL import Image
import sys
a=Image.open('dist/west.png').convert('RGB')
sys.stdout.buffer.write(a.crop((1696,1016,1776,1096)).tobytes())`],{cwd:new URL('../',import.meta.url)})
function ground(x,z){
 const u=(x-1200)*2,v=(z-1980)*2,i=3*(Math.floor(u)+80*Math.floor(v))
 const at=k=>patch.readUInt16BE(i+3*k)/10
 return ((1-u%1)*at(0)+u%1*at(1))*(1-v%1)+((1-u%1)*at(80)+u%1*at(81))*(v%1)
}
const shelters=ridgeShelters(vertices,shells,ground)
assert.equal(shelters.size,2)
for(const {a,b,top} of shells.filter(s=>shelters.has(s.a))){
 let ridge=-Infinity,eave=Infinity,floor=-Infinity,high=-Infinity
 for(let i=a;i<b;i+=6){
  const y=vertices[i+1]/6
  assert.equal(vertices[i],original[i])
  assert.equal(vertices[i+2],original[i+2])
  if(vertices[i+5]>>8===1)ridge=Math.max(ridge,y)
  if(vertices[i+5]>>8!==10)continue
  if(original[i+4]<=0)eave=Math.min(eave,y)
  assert.ok(Math.abs((y-vertices[i+4]/8)-(vertices[a+1]/6-vertices[a+4]/8))<.13)
  floor=Math.max(floor,y-vertices[i+4]/8)
 }
 for(let i=a;i<b&&vertices[i+5]>>8===10;i+=36){
  for(let k=0;k<=100;k++){
   const mix=(l,r)=>(1-k/100)*vertices[i+l]+k/100*vertices[i+r]
   const y=ground(mix(0,6)/4,mix(2,8)/4)
   high=Math.max(high,y)
   assert.ok(mix(13,25)/6<y-.65,'continuous buried footing')
   assert.ok(mix(1,7)/6>y+2.55,'eaves clear the snow')
  }
 }
 assert.ok(Math.abs(top-ridge)<.01)
 assert.ok(Math.abs(high-floor)<.17)
 assert.ok(eave-floor>2.65&&eave-floor<3)
 console.log('Abri Simond', {high,floor,eave,ridge})
}
