import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {liftPath} from '../lifts.js'
import {shape} from '../liftModels.js'
import {buttonGrip,buttonRider,buttonSample,cueLead,frameLength} from '../buttons.js'
import {buttonTraffic} from '../buttonTraffic.js'
import {landscape} from '../acoustics.js'
import {buttonView,inspection,regions,localHeight,obstacles} from '../valley.js'
import {decode} from '../dist/ski/decode.js'

const asset=f=>readFileSync(new URL('../dist/ski/'+f,import.meta.url))
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
let towers=0,lines=0,skips=0,contacts=0,views=0,skis=0
for(const [k] of regions.slice(0,4)){
 const buf=gunzipSync(asset(k+'.dat'))
 const data=decode(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength))
 const s={...data,data},h=(x,z)=>localHeight(s,x,z)
 const paths=JSON.parse(asset(k+'.json')).lifts.map(liftPath)
 const above=obstacles(data,[],paths)
 for(const l of paths){
  assert.equal(!!l.button,['platter','drag_lift'].includes(l.type))
  if(!l.button)continue
  const b=l.button
  lines++;towers+=l.pts.length-2
  assert.equal(b.events.length,(l.pts.length-2)*2+2)
  const sector={x:s.x,z:s.z,w:s.w,amount:1,scene:{paths:[l]}}
  function hear(p,time,rate=1,dy=7){
   const eye={x:p.x,y:p.y+dy,z:p.z}
   const mix=landscape({eye,rx:1,rz:0,ground:h(eye.x,eye.z),height:h,rate,sectors:[{...sector,gripTime:time}]})
   assert.equal(mix.rollers.gain+mix.drive.gain,0)
   return mix.bullwheel.passes
  }
  const slots=Array.from({length:42},(_,i)=>i-19)
  const occupied=slots.find(b.occupied),gap=slots.find(n=>!b.occupied(n))
  assert.ok(Number.isInteger(occupied)&&Number.isInteger(gap))
  const p=b.events[0].point
  const first=b.departure(occupied)
  assert.equal(buttonRider(l,0,h).load,1)
  assert.equal(buttonRider(l,b.release+1,h).load,0)
  assert.equal(dist(buttonRider(l,-.37,h),buttonRider(l,0,h)),0)
  assert.ok(dist(buttonRider(l,1,h),buttonRider(l,0,h))>1)
  // Actual instance transforms at an occupied start and at an empty gate.
  const meshes={}
  const update=buttonTraffic([l],h,(name,n)=>{
   const m=meshes[name]=new T.InstancedMesh(shape(name),undefined,n)
   const pos=m.geometry.attributes.position
   assert.ok(pos.count>0&&pos.array.every(Number.isFinite))
   return m
  })
  const matrix=new T.Matrix4(),pt=new T.Vector3()
  function has(part,target){
   const mesh=meshes['button:'+part+'::1']
   for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix)
    assert.ok(matrix.elements.every(Number.isFinite))
    if(dist(pt.setFromMatrixPosition(matrix),target)<.005)return true
   }
   return false
  }
  for(const n of slots){
   const at=b.departure(n)
   update(at,p,()=>true,1)
   assert.equal(has('rider',buttonRider(l,0,h)),b.occupied(n),l.name+' rider')
   assert.equal(has('grip',p),b.occupied(n),l.name+' release')
   assert.equal(hear(p,at+.135).some(v=>v.kind==='launch'),b.occupied(n))
   if(!b.occupied(n))skips++
  }
  for(const e of b.events){
   const g=buttonGrip(l,e.t)
   assert.ok(dist(g,e.point)<1e-5,l.name+' event location')
   const hit=first+e.t
   assert.ok(!hear(g,null).length)
   assert.ok(!hear(g,hit,1,112).length)
   assert.ok(!hear(g,b.departure(gap)+e.t).some(v=>v.id===e.id))
   for(const rate of [1,1.5,2]){
    const delay=.110+7/338
    const cue=dt=>hear(g,hit+dt*rate,rate).find(v=>v.id===e.id)
    assert.ok(!cue(-.3)&&!cue(1.7))
    const play=cue(delay)
    assert.ok(play&&play.kind===e.kind&&play.seed>=0&&play.seed<3)
    assert.ok(Math.abs(play.offset-cueLead)<1e-6,l.name+' cue sync')
    assert.ok(Math.abs(cue(0).offset-(cueLead-delay))<1e-6)
    if(e.kind==='spring')contacts++
   }
  }
  for(let t=0;t<b.release;t+=.28){
   const r=buttonRider(l,t,h),height=h(r.x,r.z)
   assert.ok(r.y>=height&&r.y-height<.32&&Number.isFinite(r.pitch))
   assert.ok(above(r.x,r.z,.45)<r.y,l.name+' clear tow path')
   skis++
  }
  for(const a of [.51,1.78]){
   for(const place of ['base','top',...l.pts.length>2?['pylon']:[]]){
    const {view:[x,y,z,range,t,e],age}=buttonView(l,place,h,above,a)
    b.preview(77,age)
    const n=Math.round((82.3+b.epoch-age)/b.step)
    assert.ok(b.occupied(n)&&Math.abs(b.departure(n)+age-82.3)<1e-6)
    for(let i=1;i<=16;i++){
     const d=range*i/16,px=x+Math.sin(t)*Math.cos(e)*d,pz=z-Math.cos(t)*Math.cos(e)*d
     assert.ok(y+Math.sin(e)*d>Math.max(h(px,pz)+(i===16?2.4:0),above(px,pz,1.1)),l.name+' '+place)
    }
    views++
   }
  }
  const close=inspection(l,h,above),mid=l.laneDistance(close.t*l.length,1)
  const time=b.focus(mid),n=Math.round((time+b.epoch-b.uphillAge(mid))/b.step)
  assert.ok(b.occupied(n)&&close.margin>0)
  const rider=buttonRider(l,time-b.departure(n),h)
  assert.ok(Math.hypot(rider.x-close.view[0],rider.z-close.view[2])<.001)
 }
}
for(const hz of [32000,44100,48000]){
 const sheet=new Float32Array(9*frameLength*hz)
 for(const [j,kind] of ['launch','spring','rack'].entries())for(let i=0;i<3;i++){
  const out=buttonSample(sheet,hz,1,i,kind)
  assert.equal(out.length,frameLength*hz)
  assert.equal(out.byteOffset,(3*j+i)*out.length*4)
 }
}
assert.equal(lines,28)
assert.equal(towers,131)
assert.equal(contacts,towers*2*3)
assert.ok(skips>100)
console.log({lines,towers,contacts,skips,views,skis})
