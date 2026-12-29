import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as T from 'three'
import {decode} from '../dist/ski/decode.js'
import {hotelHeight,packHotelRock} from '../hotelRock.js'
import {localHeight} from '../valley.js'
import {tourers} from '../tourers.js'
import {skier} from '../skier.js'
import {outing} from '../outing.js'

const read=f=>readFileSync(new URL('../dist/'+f,import.meta.url))
const buffer=gunzipSync(read('ski/brevent.dat'))
const data=decode(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength))
const s={...data,data},height=(x,z)=>localHeight(s,x,z)
// The LiDAR crest is broad across the top. Test the summit, shoulders,
// east drop and blend boundary against the same bytes used on the GPU.
const atlas=new Uint8Array(13*1024*1024*4)
packHotelRock(atlas)
for(const [x,z,y] of [[-2180.5,-5899.5,2402.3],[-2180,-5900,2402.1],[-2181.5,-5902,2400.1],[-2177,-5900,2389.6]]){
 const pixel=(12*1024+(z+5908)*2)*1024+(x+2188)*2
 assert.ok(Math.abs(height(x,z)-y)<.12)
 assert.ok(Math.abs(2380+atlas[4*pixel+3]/10-height(x,z))<.001)
}
for(const side of [-8,8])assert.equal(hotelHeight(-2180+side,-5900,2390),2390)
const routes=JSON.parse(read('brevent-lines.json')).map(({legs},k)=>({pieces:legs,ids:[9+k]}))
const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:any,apply:()=>any,set:()=>true})
globalThis.document={createElement:()=>any}
const u={mode:{value:new T.Vector3(1,0,0)},grain:{value:null},reach:{value:1},time:{value:0}}
const crowd=tourers({scene:new T.Scene(),camera:new T.PerspectiveCamera(),u,extra:{},air:'',height,lane:()=>0,drift:()=>0,solid:()=>-1e9,still:{matches:false},routes,draw(){}})
for(const {ids:[id],pieces} of routes){
 const trip=crowd.depart(id,12345,false,pieces)
 // Check the fitted lines, not just the centre of a synthetic jump.
 const rig=skier({scene:new T.Scene(),u,extra:{},air:'',snow:height})
 const tricks=new Set(),combinations=new Set()
 for(let k=0;k<3;k++){
  let jumps=0,last=false
  for(let t=0;t<trip.duration;t+=.05){
   const o=trip.at(t,{},k),air=o.air?.airborne
   if(air&&o.air.scissors&&(o.air.spin||o.air.flip))combinations.add(o.air.trick)
   if(air&&!last){jumps++;tricks.add(o.air.trick)}
   last=air
   if(!air)continue
   const gap=o.air.y-height(o.x,o.z)
   assert(o.kind==='ski'&&gap>=-.001&&gap<=10)
   const eye=new T.Vector3(o.x+4,height(o.x,o.z)+1,o.z)
   rig.update({...o,own:false,gaze:o.yaw,dip:0},eye,1,t)
   rig.group.updateMatrixWorld(true)
   for(const side of [-1,1])for(const d of [-.7,0,.7]){
    const p=new T.Vector3(0,0,d).applyMatrix4(rig.parts['skiPlank'+side].matrixWorld)
    assert(p.y-height(p.x,p.z)>-.005,'Ski clipped lip on '+id+' at '+t)
   }
  }
  assert(jumps>0,'Every member gets air on '+id)
 }
 assert.deepEqual(tricks,new Set(['straight','grab','tweak','360','backflip']))
 assert.deepEqual(trip.chapters.map(c=>c[1]).filter(k=>k!=='rest'),id===9?['ski','rope','ski']:['ski','boot','ski'])
 if(id===10){
  assert.deepEqual(combinations,new Set(['360','backflip']))
  const length=({points})=>points.slice(1).reduce((sum,[x,z],i)=>sum+Math.hypot(x-points[i][0],z-points[i][1]),0)
  assert.ok(length(pieces[0])>1250&&length(pieces[1])<850,'Keep skis on across the high traverse')
  const change=trip.chapters[1][0]
  assert.equal(trip.at(change+.1).kind,'boot')
  assert.ok(trip.at(change+.1).z < -5300)
 }
 let last=null,worst=0,where=[],low=1
 for(let t=0;t<trip.duration;t+=.05){
  const o=trip.at(t),y=height(o.x,o.z)
  if(o.kind==='ski'){
   if(t>2&&o.d>4&&o.left>2)low=Math.min(low,o.cover)
   if(last){
    const d=Math.hypot(last.x-o.x,last.z-o.z)
    if(d>2){
     const grade=(last.y-y)/d
     if(grade>worst){worst=grade;where=[o.x,o.z,t]}
     last=null
    }
   }
   last??={x:o.x,z:o.z,y}
  }else last=null
 }
 assert.ok(worst<1.22,'Unexpected drop on '+id+' at '+where)
 assert.ok(low>.99)
 console.log(id,trip.chapters,worst,where,low)
 for(const view of ['follow','ski']){
  const film=outing(trip,{view,height})
  for(const [t] of trip.chapters)assert.ok(film.frame(t,1.5).shot.every(Number.isFinite))
  for(let t=0;t<trip.duration;t+=.33)assert.ok(film.frame(t,1.5).shot.every(Number.isFinite))
 }
 if(id===9){
  const film=outing(trip,{view:'follow',height})
  const start=trip.chapters[1][0]
  const resume=trip.chapters[2][0]
  // Both a direct jump and advancing over the lip must leave the lens
  // outside the helmet and looking down the open side of the couloir.
  for(const entry of [start-.5,start]){
   const pov=outing(trip,{view:'ski',height})
   for(let t=entry;t<start+6;t+=.05){
    const {kind,shot:[x,y,z,X,Y,Z]}=pov.frame(t)
    if(kind!=='rope')continue
    for(const f of [.02,.04,.08,.16]){
     const clearance=y+(Y-y)*f-height(x+(X-x)*f,z+(Z-z)*f)
     assert.ok(clearance>1,'Blocked first-person ENSA rappel at '+t)
    }
   }
  }
  const [footX,footZ]=pieces[1].points.at(-1)
  let progress=0
  for(let t=resume+.01;t<trip.duration;t+=.05){
   const o=trip.at(t)
   assert.equal(o.kind,'ski')
   assert.ok(o.x-footX>=progress-.1&&Math.abs(o.z-footZ)<4,'ENSA traverses after the rappel')
   progress=o.x-footX
   if(progress>=20)break
  }
  assert.ok(progress>=20)
  for(let t=start;t<resume;t+=.05){
   const o=trip.at(t),{shot:[x,y,z]}=film.frame(t,1.5)
   if(o.kind!=='rope')continue
   const target=height(o.x,o.z)+.9
   for(let f=.05;f<=1;f+=.05){
    const floor=height(o.x+(x-o.x)*f,o.z+(z-o.z)*f)
    assert.ok(target+(y-target)*f>floor+.15,'Blocked rope view at '+t)
   }
  }
 }
 crowd.arrive()
}
