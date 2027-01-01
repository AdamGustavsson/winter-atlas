import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {decode} from '../dist/ski/decode.js'
import {liftPath} from '../lifts.js'
import {shape} from '../liftModels.js'
import {prepareChairSnow,chairLayout} from '../chairSpecs.js'
import {localHeight,obstacles,skierObstacles} from '../valley.js'
import {buildings} from '../village.js'
import {skiWalls} from '../skiWalls.js'
import {freeRun} from '../freeride.js'

const read=f=>readFileSync(new URL('../dist/'+f,import.meta.url))
const map=gunzipSync(read('village.dat'))
const shells=buildings(new Int16Array(map.buffer,map.byteOffset,map.byteLength/2))
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' != '+y)
function local(l,i){
 const end=i===l.pts.length-1,[x,,z]=l.pts[i]
 const yaw=l.spans.at(end?-1:i).yaw+(end?Math.PI:0)
 const c=Math.cos(yaw),s=Math.sin(yaw)
 return {yaw,c,s,world:(u,v)=>[x+c*u+s*v,z-s*u+c*v],along:(X,Z)=>(X-x)*s+(Z-z)*c}
}

// The upper station beside the Kandahar descent. Measure the actual
// glazed room, including the rotated rear wall and snow beneath the eave.
function kandahar(l,h,solid){
 const {yaw,c,s,world,along}=local(l,l.pts.length-1)
 const u=-7.11,v=-1.35,rear=v-4.364/2
 const p=shape('chair:23575308:top:1').attributes.position
 let matched=false
 for(let i=0;i<p.count;i++)if(Math.abs(p.getX(i)-u-1.56)<1e-5&&Math.abs(p.getZ(i)-rear)<1e-5)matched=true
 assert(matched,'test location no longer matches the rendered wall')
 const hit=solid.wall(...world(u,rear-.2),.3)
 near(hit.nx,-s);near(hit.nz,-c);near(hit.depth,.1)
 assert(solid(...world(u,v),.3)>h(...world(u,v))+2)
 assert.equal(solid.wall(...world(u,rear-.35),.34),null,'projecting roof')
 assert.equal(solid.wall(...world(u-1.8,rear-.26),.22),null,'empty rotated corner')
 assert(solid.wall(...world(0,.624),.1),'signal post')
 assert(solid.wall(...world(-5.224,2.21),.1),'side rail end')

 // Start on unoccupied snow and let the existing swept ski contact and
 // fall simulation run. The boots and body should stay outside throughout.
 const [x,z]=world(u,-11),sim=freeRun({x,z,speed:14,yaw},h,solid)
 let hitFrame=-1
 for(let i=0;i<120;i++){
  const r=sim(1/60,{}).rider
  assert(along(r.x,r.z)<rear-.75,'passed through the operator hut')
  if(r.crash?.hard&&hitFrame===-1)hitFrame=i
 }
 assert(hitFrame>=24&&hitFrame<=34,'failed to strike the hut at skiing speed')
 console.log('Kandahar operator hut stopped the skier at frame',hitFrame,'at 60 Hz')

 // Same pylon at three snow depths. The square foundation, faceted
 // protective pad and slimmer shaft have different contact distances.
 const i=3,pole=local(l,i),floor=l.pts[i][3]
 for(const [rise,extent] of [[0,.693],[.85,.567],[2.5,.42]]){
  const one=skiWalls(null,[],[l],()=>floor+rise)
  assert(one.wall(...pole.world(0,extent+.08),.09))
  assert.equal(one.wall(...pole.world(0,extent+.10),.09),null)
 }
}

let lifts=0,chairs=0,towers=0,legs=0
for(const key of ['houches','brevent','montets','balme','montenvers']){
 const buf=gunzipSync(read('ski/'+key+'.dat')),data=decode(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength))
 const paths=JSON.parse(read('ski/'+key+'.json')).lifts.map(liftPath)
 prepareChairSnow(data,paths)
 const area={...data,data},h=(x,z)=>localHeight(area,x,z)
 // Only the manual impact needs the full tree index. For geometry checks
 // compare against neighbouring lodges as well as the lift on its own.
 const lift=skiWalls({...data,lodges:[]},[],paths,h)
 let solid
 if(key==='houches'){
  area.scene={paths,edges:{poles:[],nets:[],guns:[]}}
  area.above=obstacles(data,shells,paths)
  solid=skierObstacles(area,shells)
 }else solid=skiWalls(data,shells,paths,h)
 for(const l of paths){
  lifts++
  if(l.id===23575308)kandahar(l,h,solid)
  for(const [i,[x,,z]] of l.pts.entries()){
   const top=i===l.pts.length-1,{world}=local(l,i)
   const hit=(u,v,r=.15)=>lift.wall(...world(u,v),r)
   const title=key+' '+l.name+' #'+i
   if(i&&!top){
    if(l.tri&&i>1){
     for(const a of [-1,1])for(const b of [-1,1]){
      assert(hit(a*5.6,b*4.6),title+' footing');legs++
     }
     assert.equal(hit(0,0,.33),null,title+' trestle centre')
    }else if(!l.tri&&!l.belt&&!l.rail){
     assert(lift.wall(x,z,.1),title+' pylon');towers++
    }
    continue
   }
   if(l.seat){
    chairs++
    const spec=chairLayout(l.id,top)
    assert(hit(0,-spec.straight),title+' bearing pedestal')
    for(const side of [-1,1])for(let v=-spec.straight;v<=3.5;v+=.25)
     assert.equal(solid.wall(...world(side*l.gauge,v),.33),null,title+' open chair lane')
    if(l.id===23575292&&!top)assert.equal(hit(-7.11,-2.28),null,'no operator hut at this end')
    if(l.id===23186402&&!top){
     assert.equal(hit(-9.36,-6),null,'open storage shed')
     assert(hit(-9.36+2.787,-6),'storage shed column')
    }
   }else if(l.button||l.tow){
    assert(hit(0,0),title+' tow post')
    for(const side of [-1,1])assert.equal(hit(l.gauge*side,0,.1),null,title+' tow lane')
   }else if(l.belt){
    assert(hit(0,0),title+' fixed end casing')
    const p=l.point(l.length/2)
    assert.equal(lift.wall(p.x,p.z,.25),null,title+' moving belt')
   }else if(l.rail){
    assert(hit(2.45,2.64),title+' platform support')
    assert.equal(hit(0,2.64),null,title+' track gap')
   }else if(l.id===23575302){
    assert(hit(9.741,-9.814),title+' offset station lodge')
    for(const side of [-1,1])assert.equal(hit(l.gauge*side,3),null,title+' gondola opening')
   }else if(l.id===23575314){
    assert(hit(0,-13.95),title+' rear wall')
    if(top)assert.equal(hit(11.62,-6.52),null,title+' above snow on the steep side')
   }else if(l.id===305162724&&!top)assert(hit(-12.37,-6.8),title+' Plan Joran hall')
  }
 }
}
assert(lifts>=70&&chairs>=44&&towers>=447&&legs>=8)
console.log(lifts,'lifts across five areas,',chairs,'chair terminals,',towers,'pylons and',legs,'trestle feet passed')
