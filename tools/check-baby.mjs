import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {decode} from '../dist/ski/decode.js'
import {liftPath} from '../lifts.js'
import {prepareChairSnow} from '../chairSpecs.js'
import {localHeight,obstacles,buttonView} from '../valley.js'

const read=ext=>readFileSync(new URL('../dist/ski/montets.'+ext,import.meta.url))
const buf=gunzipSync(read('dat')),data=decode(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength))
const paths=JSON.parse(read('json')).lifts.map(liftPath)
const lift=paths.find(l=>l.id===252860370),[X,,Z]=lift.pts.at(-1)
const before=data.trees
prepareChairSnow(data,paths)
assert.equal(before-data.trees,2,'Only the two conflicting firs should be cleared')
const {cells,stems}=data
let cursor=0
for(const [,,,,start,end] of cells){
 assert.equal(start,cursor)
 assert.ok(end>=start&&end%3===0)
 cursor=end
}
assert.equal(cursor,stems.length)
assert.equal(stems.length,data.trees*3)

// Bound each remaining crown in plan, independent of elevation, branch
// rotation or texture transparency. Test the entire orbit disc, so the
// sightline is clear even between sampled yaw angles.
const grid={...data,data},h=(x,z)=>localHeight(grid,x,z),above=obstacles(data,[],paths)
const orbits=[1.5,.51].map(aspect=>buttonView(lift,'top',h,above,aspect).view)
let wheel=Infinity,cable=Infinity,orbit=Infinity
for(let i=0;i<stems.length;i+=3){
 const x=data.x+2*stems[i],z=data.z+2*stems[i+1],radius=.45*stems[i+2]/20
 if(Math.hypot(X-x,Z-z)>40+radius)continue
 wheel=Math.min(wheel,Math.hypot(X-x,Z-z)-radius-lift.gauge)
 for(const [px,,pz,d] of orbits)orbit=Math.min(orbit,Math.hypot(px-x,pz-z)-radius-d)
 for(let j=0;j<=80;j++)for(const side of [-1,1]){
  const p=lift.point(lift.length-j*.25,side*lift.gauge)
  cable=Math.min(cable,Math.hypot(p.x-x,p.z-z)-radius)
 }
}
assert.ok(Number.isFinite(wheel)&&wheel>.6,'Return wheel')
assert.ok(cable>.6,'Last 20 m of both strands')
assert.ok(orbit>.5,'Arrivée orbit')
console.log('Baby Chosalets minimum crown margins in metres',{wheel,cable,orbit})
