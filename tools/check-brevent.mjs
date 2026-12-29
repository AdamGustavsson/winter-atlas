import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as T from 'three'
import {decode} from '../dist/ski/decode.js'
import {hotelHeight,installHotel} from '../hotelRock.js'
import {localHeight,obstacles} from '../valley.js'
import {tourers} from '../tourers.js'
import {skier} from '../skier.js'
import {outing} from '../outing.js'

const read=f=>readFileSync(new URL('../dist/'+f,import.meta.url))
const buffer=gunzipSync(read('ski/brevent.dat'))
const data=decode(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength))
const s={...data,data},height=(x,z)=>localHeight(s,x,z)
// The LiDAR crest is broad across the top. Test the summit, shoulders,
// east drop and blend boundary against the same bytes used on the GPU.
const atlas=gunzipSync(read('hotel.dat'))
installHotel(atlas)
for(const [x,z,y] of [[-2180.5,-5899.5,2402.3],[-2180,-5900,2402.1],[-2181.5,-5902,2400.1],[-2177,-5900,2389.6]]){
 assert.ok(Math.abs(height(x,z)-y)<.12)
}
for(const x of [-2312,-1545])assert.equal(hotelHeight(x,-5900,2390),2390)
// Half-metre samples on the upper rib and the lower face, including a
// point between texels. The latter also exercises the second page.
for(const [x,z,delta] of [[-2159,-5894.5,.96],[-2160.25,-5894.5,.2],[-1795,-5740,.12]]){
 assert.ok(Math.abs(hotelHeight(x,z,0)-delta)<.021)
}
for(let z=0;z<1024;z++){
 const left=4*(z*1024+960),right=4*((1024+z)*1024)
 assert(atlas.subarray(left,left+256).equals(atlas.subarray(right,right+256)))
}
const routes=JSON.parse(read('brevent-lines.json')).map(({legs},k)=>({pieces:legs,ids:[9+k]}))
const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:any,apply:()=>any,set:()=>true})
globalThis.document={createElement:()=>any}
const u={mode:{value:new T.Vector3(1,0,0)},grain:{value:null},reach:{value:1},time:{value:0}}
const config={camera:new T.PerspectiveCamera(),u,extra:{},air:'',height,lane:()=>0,drift:()=>0,still:{matches:false},routes,draw(){}}
const crowd=tourers({...config,scene:new T.Scene(),solid:()=>-1e9})
// Inspect the whole carve on both sides of each large air. The bank
// should change progressively even where the track crosses survey vertices.
function checkBank(trip,member,start,end){
 for(const fps of [30,60,120]){
  let last,rate
  for(let i=0;i<=(end-start+6)*fps;i++){
   const t=start-3+i/fps,{lean}=trip.at(t,{},member)
   if(i){
    const next=(lean-last)*fps
    assert(Math.abs(next)<3,'Abrupt lean at '+t+' at '+fps+' fps')
    if(i>1)assert(Math.abs(next-rate)<1.2,'Lean oscillation at '+t+' at '+fps+' fps')
    rate=next
   }
   last=lean
  }
 }
}
for(const {ids:[id],pieces} of routes){
 const trip=crowd.depart(id,12345,false,pieces)
 // Compare the three lines at the same distance down the slope. A
 // different departure time alone must never count as a different line.
 let samples=0,shared=0,pairs=0
 for(let i=60;i<trip.duration*10;i++){
  const t=i/10,p=trip.at(t)
  if(p.kind!=='ski'||p.elapsed<6||p.left<4)continue
  const group=[trip.at(t-2*p.stretch.gap,{},0),trip.at(t-p.stretch.gap,{},1),p]
  assert(group.every(q=>Math.abs(q.d-p.d)<1e-5))
  const gaps=group.map((q,k)=>{
   const other=group[(k+1)%3]
   return Math.hypot(q.x-other.x,q.z-other.z)
  })
  samples++
  if(Math.max(...gaps)<.01)shared++
  pairs+=gaps.filter(d=>d<.4).length
 }
 console.log(id,{samples,shared,closePairs:pairs/(3*samples)})
 assert(samples>1000&&shared<samples*.12&&pairs<3*samples*.5,'party repeatedly follows one line')
 // Check the fitted lines, not just the centre of a synthetic jump.
 const rig=skier({scene:new T.Scene(),u,extra:{},air:'',snow:height})
 const tricks=new Set(),combinations=new Set()
 for(let k=0;k<3;k++){
  let jumps=0,last=false,peak=0,lip=0,large=0,takeoff
  for(let t=0;t<trip.duration;t+=.05){
   const o=trip.at(t,{},k),air=o.air?.airborne
   if(k===0)assert.equal(o.air,null,'Guide left the line on '+id+' at '+t)
   if(air&&o.air.scissors&&(o.air.spin||o.air.flip))combinations.add(o.air.trick)
   if(air&&!last){jumps++;tricks.add(o.air.trick);peak=0;lip=o.air.y;takeoff=t}
   if(last&&!air&&peak>=1.8){
    checkBank(trip,k,takeoff,t)
    if(t>trip.chapters.at(-1)[0]&&lip-height(o.x,o.z)>7)large++
   }
   last=air
   if(!air)continue
   const gap=o.air.y-height(o.x,o.z)
   peak=Math.max(peak,gap)
   assert(o.kind==='ski'&&gap>=-.001&&gap<=10)
   const eye=new T.Vector3(o.x+4,height(o.x,o.z)+1,o.z)
   rig.update({...o,own:false,gaze:o.yaw,dip:0},eye,1,t)
   rig.group.updateMatrixWorld(true)
   for(const side of [-1,1])for(const d of [-.7,0,.7]){
    const p=new T.Vector3(0,0,d).applyMatrix4(rig.parts['skiPlank'+side].matrixWorld)
    assert(p.y-height(p.x,p.z)>-.005,'Ski clipped lip on '+id+' at '+t)
   }
  }
  if(k!==0)assert(jumps>0,'Both guests get air on '+id)
  if(k!==0&&id===10)assert(large>=2,'Seek multiple drops on the Hôtel face')
 }
 for(const style of ['straight','grab','tweak'])assert(tricks.has(style))
 assert(tricks.has('360')||tricks.has('backflip'))
 assert.deepEqual(trip.chapters.map(c=>c[1]).filter(k=>k!=='rest'),id===9?['ski','rope','ski']:['ski','boot','ski'])
 if(id===10){
  assert.deepEqual(combinations,new Set(['360','backflip']))
  const length=({points})=>points.slice(1).reduce((sum,[x,z],i)=>sum+Math.hypot(x-points[i][0],z-points[i][1]),0)
  assert.ok(length(pieces[0])>1250&&length(pieces[1])<850,'Keep skis on across the high traverse')
  const change=trip.chapters[1][0]
  assert.equal(trip.at(change+.1).kind,'boot')
  assert.ok(trip.at(change+.1).z < -5300)
  // A direct seek has no preceding camera movement to clear the crest.
  const descent=trip.chapters.at(-1)[0]
  for(let dt=8;dt<12;dt+=.05){
   const {shot:[x,y,z],rider:r}=outing(trip,{view:'follow',height}).frame(descent+dt,761/684)
   const feet=r.air?.y??height(r.x,r.z)
   for(let j=1;j<24;j++){
    const f=j/24
    const bed=height(r.x+f*(x-r.x),r.z+f*(z-r.z))
    assert.ok(.2*(1-f)+feet+f*(y-feet)>bed,'Crest hides skier on seek')
   }
  }
 }
 let last=null,worst=0,where=[],low=1
 for(let t=0;t<trip.duration;t+=.05){
  const o=trip.at(t),y=height(o.x,o.z)
  // Check ground slope only on snow. The flight over the cliff is checked above.
  if(o.kind==='ski'&&!o.air?.airborne){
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

// Replay with the rendered Brévent stems. The mapped line after the
// rappel used to run straight through this fir at about 8:40.
{
 const solid=obstacles(data,[],[]),X=-2370,Z=-3880
 assert.ok(solid(X,Z,.1)>height(X,Z)+7)
 const forest=tourers({...config,scene:new T.Scene(),solid})
 const trip=forest.depart(9,12345,false,routes[0].pieces)
 for(let k=0;k<3;k++){
  let nearest=Infinity
  for(let t=trip.chapters[2][0];t<trip.duration;t+=.02){
   const {x,z,kind}=trip.at(t,{},k)
   if(kind!=='ski')continue
   assert.ok(solid(x,z,3)<=height(x,z)+.45,'ENSA obstacle near skier '+k+' at '+t)
   nearest=Math.min(nearest,Math.hypot(x-X,z-Z))
  }
  assert.ok(nearest>3&&nearest<6,'Unexpected detour around ENSA fir for skier '+k)
 }
 for(const view of ['follow','ski'])for(const aspect of [.56,1.11,1.6]){
  const film=outing(trip,{view,height,solid})
  for(let t=511;t<526;t+=1/60){
   const [x,,z]=film.frame(t,aspect).shot,o=trip.at(t)
   // Closest point on the sightline between the lens and the skier.
   const u=o.x-x,v=o.z-z
   const f=Math.min(1,Math.max(0,((X-x)*u+(Z-z)*v)/(u*u+v*v||1)))
   assert.ok(Math.hypot(x+f*u-X,z+f*v-Z)>2.3,'ENSA fir blocks '+view+' at '+t)
  }
 }
 forest.arrive()
}
