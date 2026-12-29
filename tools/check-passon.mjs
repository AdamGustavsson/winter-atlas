import {checkGlacierOrder} from './glacier-order.mjs'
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
const grids=['montets','balme'].map(key=>{
 const buf=gunzipSync(read('ski/'+key+'.dat')),data=decode(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength))
 return {...data,data,above:obstacles(data,[],JSON.parse(read('ski/'+key+'.json')).lifts.map(liftPath))}
})
const area=(x,z)=>grids.find(g=>Math.min(x-g.x,z-g.z,g.x+g.w-x,g.z+g.w-z)>4)
const height=(x,z)=>area(x,z)?localHeight(area(x,z),x,z):2400
const solid=(x,z,r)=>area(x,z)?.above(x,z,r)??-Infinity
const pieces=JSON.parse(read('passon.json')).legs
const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:any,apply:()=>any,set:()=>true})
globalThis.document={createElement:()=>any}
const u={mode:{value:new T.Vector3(1,0,0)},grain:{value:null},reach:{value:1},time:{value:0}}
const crowd=tourers({scene:new T.Scene(),camera:new T.PerspectiveCamera(),u,extra:{},air:'',height,lane:()=>0,drift:()=>0,solid,still:{matches:false},routes:[{ids:[11],glacier:true,pieces}],draw(){}})
const trip=crowd.depart(11,12345,false,pieces)
checkGlacierOrder(trip)
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
for(const [chapter,start,minimum] of [[1,312.48,2.1],[3,2936.94,4],[6,12524.97,6]]){
 const [at,kind]=trip.chapters[chapter]
 assert.ok(Math.abs(start-at)<.02,kind+' chapter moved')
 const film=outing(trip,{view:'ski',height,solid})
 let gap=Infinity
 for(let j=0;j<=120;j++){
  const t=at+j/10,hero=trip.at(t),a=trip.at(t,{},0),b=trip.at(t,{},1)
  const {shot:[x,,z]}=film.frame(t)
  gap=Math.min(gap,dist(a,hero),dist(b,hero),dist(a,b),dist(a,{x,z}),dist(b,{x,z}))
 }
 console.log('Col du Passon',kind,at.toFixed(2),'minimum separation',gap.toFixed(2))
 assert.ok(gap>=minimum,kind+' crowding')
}

// Compare tracks at equal progress. On the climb the party deliberately
// stretches out before kick turns, so match the traverse clock, not the
// wall clock or a fixed time delay.
function atProgress(current,t,member){
 let a=t-Math.min(current.elapsed,160)-2*current.stretch.gap,b=t
 for(let i=0;i<28;i++){
  const m=(a+b)/2,p=trip.at(m,{},member)
  if(p.stretch!==current.stretch||p.elapsed<current.elapsed)a=m
  else b=m
 }
 return trip.at(b,{},member)
}
let skins=0,kicks=0,skinGaps=[]
for(let t=2300;t<9200;t+=5){
 const current=trip.at(t)
 if(current.kind!=='skin'&&current.kind!=='kick')continue
 for(const member of [0,1]){
  const earlier=atProgress(current,t,member)
  assert.equal(earlier.kind,current.kind)
  assert(dist(earlier,current)<.001&&Math.abs(earlier.yaw-current.yaw)<.001,'one skin track at '+t)
 }
 const group=[trip.at(t,{},0),trip.at(t,{},1),current]
 for(const k of [1,2]){
  const gap=group[k-1].d-group[k].d
  assert(gap>=5,'skin track spacing at '+t)
  skinGaps.push(gap)
 }
 if(current.kind==='kick')kicks++
 else skins++
}
skinGaps.sort((a,b)=>a-b)
console.log('Uphill metres along track, min and median',skinGaps[0],skinGaps[skinGaps.length>>1])
assert(skins>1000&&kicks>2&&skinGaps[skinGaps.length>>1]>=10)
let total=0,close=0,open=0,separate=0
for(let t=8;t<265;t+=.1){
 const hero=trip.at(t)
 if(hero.kind!=='ski'||hero.d<=24||hero.stretch.L-hero.d<24)continue
 const guide=atProgress(hero,t,0),second=atProgress(hero,t,1)
 const gap=Math.max(dist(hero,second),dist(second,guide))
 if(hero.wide<.75)assert(gap<.001,'follow the detour through a pinch')
 if(hero.wide>6){open++;if(gap>.25)separate++}
 if(gap<.5)close++
 total++
}
console.log({skins,kicks,total,close,open,separate})
assert(total>2000&&close>.85*total&&open>100&&separate>.35*open,'follow closely with some freedom on open ice')
