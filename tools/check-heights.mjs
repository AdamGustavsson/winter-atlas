import {surveyIndex} from '../terrain.js'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {unpackHeight} from '../heightSheets.js'
import sheets from '../heightSheets.json' with {type:'json'}

const file=name=>readFileSync(new URL('../dist/'+name,import.meta.url))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
let count=0,original=0,packed=0
for(const [name,info] of Object.entries(sheets)){
 const png=file(name),dat=file('heights/'+name.replace('.png','.dat'))
 assert.equal(sha(png),info.source,name+' changed. Run python3 tools/pack-heights.py')
 const {heights,pixels,detail}=unpackHeight(gunzipSync(dat),info.width)
 const rgb=Buffer.alloc(3*heights.length)
 for(let i=0,k=0;i<heights.length;i++,k+=detail?4:2){
  if(heights[i]!==pixels[k]*256+pixels[k+1]||detail&&pixels[k+3]!==255)throw Error(name+' at '+i)
  rgb[i*3]=pixels[k];rgb[i*3+1]=pixels[k+1]
  if(detail)rgb[i*3+2]=pixels[k+2]
 }
 assert.equal(sha(rgb),info.pixels,name+' RGB data')
 if(name==='line.png'||name==='dent.png')assert.ok(detail,name+' needs four channels')
 count+=heights.length;original+=png.length;packed+=dat.length
}
assert.throws(()=>unpackHeight(new Uint8Array(4),2),/Incomplete/)
assert.ok(packed<original)
console.log(count,'lossless terrain samples checked.',original,'bytes reduced to',packed)

// Compare the indexed candidates with an ordered scan, including overlaps,
// fractional spacing, the regional boundary and the surrounding mountains.
const layers=[
 ['line.png',470,-1670,840/1536],['micro.png',4300,776,.5],['ice.png',3900,100,1],
 ['alps.png',-11000,-11600,8],['far.png',-36600,-37200,50]
].map(([name,...coords])=>[{image:sheets[name],h:name},...coords])
const indexed=surveyIndex(layers)
function compare(x,z){
 const inside=(X,Z,s,n)=>x>=X&&z>=Z&&(x-X)/s<n-1&&(z-Z)/s<n-1
 const scan=layers.filter(([t,X,Z,s])=>inside(X,Z,s,t.image.width)).map(([t])=>t.h)
 assert.deepEqual(indexed(x,z).filter(({X,Z,s,n})=>inside(X,Z,s,n)).map(t=>t.h),scan)
}
for(let i=-1;i<=65;i++)for(let j=-1;j<=65;j++){
 const x=-11000+400*i,z=-11600+400*j
 compare(x,z);compare(x-.01,z-.01);compare(x+200,z+200)
}
for(const [t,x,z,s] of layers){
 const end=(t.image.width-1)*s
 for(const a of [-.01,0,s,end-.01,end])for(const b of [0,end-.01,end])compare(x+a,z+b)
}
assert.ok(indexed(-9000,5000).length<layers.length)
