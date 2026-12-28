import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as T from 'three'
import {decode} from '../dist/ski/decode.js'
import {localHeight,obstacles} from '../valley.js'
import {liftPath} from '../lifts.js'
import {tourers} from '../tourers.js'
import {outing} from '../outing.js'
const read=f=>readFileSync(new URL('../dist/'+f,import.meta.url))
const grids=['brevent','balme','berard'].map(key=>{
 const buf=gunzipSync(read('ski/'+key+'.dat')),data=decode(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength))
 return {...data,data,above:obstacles(data,[],JSON.parse(read('ski/'+key+'.json')).lifts.map(liftPath))}
})
const area=(x,z)=>grids.find(g=>Math.min(x-g.x,z-g.z,g.x+g.w-x,g.z+g.w-z)>4)
const height=(x,z)=>area(x,z)?localHeight(area(x,z),x,z):2400
const solid=(x,z,r)=>area(x,z)?.above(x,z,r)??-Infinity
const [pieces,belvedere]=JSON.parse(read('tours.json')).map(t=>t.legs.map(l=>({points:l.points,kind:l.mode==='ski'?undefined:l.mode})))
const floria=JSON.parse(read('ski/brevent.json')).lifts.map(liftPath).find(l=>l.id===1525842703)
const [px,,pz]=floria.pts.at(-1)
const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:any,apply:()=>any,set:()=>true})
globalThis.document={createElement:()=>any}
const u={mode:{value:new T.Vector3(1,0,0)},grain:{value:null},reach:{value:1},time:{value:0}}
const crowd=tourers({scene:new T.Scene(),camera:new T.PerspectiveCamera(),u,extra:{},air:'',height,lane:()=>0,drift:()=>0,solid,still:{matches:false},routes:[{ids:[7],pieces},{ids:[8],pieces:belvedere}],draw(){}})
// The return wheel has a 1.22 m radius. Check the entire sightline
// against its footprint, even below the wheel where only the post stands.
for(const [id,legs] of [[7,pieces],[8,belvedere]]){
 const run=crowd.depart(id,12345,false,legs)
 for(const aspect of [1.54,.56]){
  const film=outing(run,{view:'follow',height,solid})
  let clearance=Infinity
  for(const restart of [false,true]){
   if(restart)film.frame(run.chapters[1][0],aspect)
   for(let j=0;j<=360;j++){
    const t=j/30,o=run.at(t),[x,,z]=film.frame(t,aspect).shot
    const dx=x-o.x,dz=z-o.z,X=px-o.x,Z=pz-o.z
    const f=T.MathUtils.clamp((X*dx+Z*dz)/(dx*dx+dz*dz),0,1)
    clearance=Math.min(clearance,Math.hypot(X-f*dx,Z-f*dz)-floria.gauge)
    for(const k of [0,1,2]){
     const member=run.at(t,{},k)
     assert.ok(Math.hypot(member.x-px,member.z-pz)>2,'Party inside Floria turnaround at '+t)
    }
   }
  }
  console.log('Floria',id,aspect,'minimum sightline margin',clearance.toFixed(2))
  assert.ok(clearance>.5)
 }
 crowd.arrive()
}
const trip=crowd.depart(7,12345,false,pieces)
const rest=trip.chapters.findLast(([t,k])=>k==='rest')[0],ski=trip.chapters.findLast(([t,k])=>k==='ski')[0]
const pov=outing(trip,{view:'ski',height,solid})
for(const at of [rest,rest+3,rest+20]){
 const {shot:[x,,z]}=pov.frame(at)
 for(const i of [0,1]){
  const companion=trip.at(at,{},i)
  assert.ok(Math.hypot(companion.x-x,companion.z-z)>2.2,'Helmet at the Bérard panorama')
 }
}
for(const aspect of [1.54,.56]){
 const film=outing(trip,{view:'follow',height,solid})
 for(const start of [rest,ski-1,ski]){
  let last
  for(let i=0;i<101;i++){
   const t=start+i*.05,o=trip.at(t)
   const {shot:[x,y,z]}=film.frame(t,aspect)
   const base=height(o.x,o.z)+.2
   for(let j=1;j<=40;j++){
    const f=j/40,rise=base+f*(y-base)-height(o.x+f*(x-o.x),o.z+f*(z-o.z))
    assert.ok(rise>.05,'Blocked Bérard follow shot at '+t+' '+rise)
   }
   if(last)assert.ok(Math.abs(y-last)<2,'Abrupt step over the snow roll at '+t)
   last=y
  }
 }
}
console.log('Crochues–Bérard panorama and descent sightlines checked in portrait and landscape')
