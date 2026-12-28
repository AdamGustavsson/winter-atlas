// Sample the rendered paths, including both U-turns. Transform the hall
// triangles into the moving cabin frame, then test the passenger envelope.
// Deliberately omit the clamp and running gear that engage with the rails.
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {decode} from '../dist/ski/decode.js'
import {buildings,stationModel} from '../village.js'
import {Box3,Vector3,Triangle,Matrix4} from 'three'
import {liftPath,pisteFixtures,stationParts} from '../lifts.js'
import {makeHomes,replacesLodge,replacesShell} from '../mountainHomes.js'
import {shape} from '../liftModels.js'
import {barY,barZ,barOpen,chairDeck,chairLayout,prepareChairSnow} from '../chairSpecs.js'
import {regions,liftRegions,localHeight} from '../valley.js'
import assert from 'node:assert/strict'
const V=Vector3
const dataFile=name=>gunzipSync(readFileSync(new URL('../dist/'+name,import.meta.url)))
const rawVertices=dataFile('village.dat')
const vertices=new Int16Array(rawVertices.buffer,rawVertices.byteOffset,rawVertices.byteLength/2)
const town=buildings(vertices)
function building(obj){
 const triangles=[],bounds=new Box3()
 const vertex=i=>new V(vertices[i]/4,vertices[i+1]/6,vertices[i+2]/4)
 for(let i=obj.a;i<obj.b;i+=18){
  const t=new Triangle(vertex(i),vertex(i+6),vertex(i+12))
  const b=new Box3().setFromPoints([t.a,t.b,t.c])
  triangles.push({t,b,key:'facade'})
  bounds.union(b)
 }
 return {bounds,matrix:new Matrix4(),triangles,name:'town '+obj.x+','+obj.z}
}
function mountain({x,z,y,offset,a,g},height){
 const matrix=new Matrix4().makeRotationY(-a).setPosition(x,y??height(x,z)+offset,z)
 const triangles=[],bounds=g.boundingBox.clone().applyMatrix4(matrix)
 const point=i=>new V().fromBufferAttribute(g.attributes.position,g.index.getX(i))
 for(let i=0;i<g.index.count;i+=3){
  const t=new Triangle(point(i),point(i+1),point(i+2))
  const b=new Box3().setFromPoints([t.a,t.b,t.c]).applyMatrix4(matrix)
  triangles.push({t,b,key:'mountain home'})
 }
 return {bounds,matrix,triangles,name:'mountain home '+x+','+z}
}
function lodging([x,y,z,w,d,a,h]){
 const bounds=new Box3(),triangles=[]
 const matrix=new Matrix4().makeRotationY(-a).scale(new V(w,h,d)).setPosition(x,y,z)
 const n=Math.abs(Math.round(x*13+z))%3
 for(const level of [0,1]){
  const key='chalet::'+n+':'+level
  const g=shape(key),indices=g.index.array
  const point=k=>new V().fromBufferAttribute(g.attributes.position,indices[k])
  for(let i=0;i<indices.length;i+=3){
   const t=new Triangle(point(i),point(i+1),point(i+2))
   const b=new Box3().setFromPoints([t.a,t.b,t.c]).applyMatrix4(matrix)
   bounds.union(b)
   triangles.push({t,b,key})
  }
 }
 return {name:'chalet '+x+','+z,matrix,bounds,triangles}
}
function station(l,top){
 const [x,y,z]=l.pts.at(top?-1:0)
 const yaw=l.spans.at(top?-1:0).yaw+(top?Math.PI:0)
 const matrix=new Matrix4().makeRotationY(yaw).setPosition(x,y,z)
 const triangles=[],bounds=new Box3()
 for(const [key] of stationParts(l,top)){
  const g=shape(key),indices=g.index.array
  const point=k=>new V().fromBufferAttribute(g.attributes.position,indices[k])
  for(let i=0;i<indices.length;i+=3){
   const t=new Triangle(point(i),point(i+1),point(i+2))
   const b=new Box3().setFromPoints([t.a,t.b,t.c]).applyMatrix4(matrix)
   bounds.union(b)
   triangles.push({t,b,key})
  }
 }
 return {name:l.name+' '+(top?'top':'base'),matrix,bounds,triangles}
}
function cabin(l){
 // Actual extents of the lower part of the near and far models. The
 // opening must also clear the bowed windows, bumpers and chair footbar.
 const g=shape(l.batch+':1')
 const box=new Box3().setFromBufferAttribute(g.attributes.position)
 box.max.y=l.rail?3.25:l.tri?-2.62:l.seat?-1.1:l.skin==='brevent'?-3.65:l.big?-2.1:-1.35
 if(l.seat){
  // Include the whole sweep from closed to open, even on the return.
  const {surface,position}=g.attributes
  for(let i=0;i<position.count;i++)if(surface.getZ(i)<-.5){
   const y=position.getY(i)-barY,z=position.getZ(i)-barZ
   for(let j=0;j<=32;j++){
    const a=barOpen*j/32,c=Math.cos(a),s=Math.sin(a)
    box.expandByPoint(new V(position.getX(i),barY+c*y+s*z,barZ-s*y+c*z))
   }
  }
 }
 if(l.rail)box.min.y=.6
 return box
}
const world=new Box3(),pose=new Matrix4(),toLocal=new Matrix4(),sample=new Triangle()
const issues=new Map()
let fixtures=0,poses=0,ends=0,checks=0,chairEnds=0,snowChecks=0,minFootbar=Infinity
function test(l,stations,lodges,shells,height){
 const car=cabin(l)
 const zone=new Box3().setFromPoints(l.pts.map(([x,y,z])=>new V(x,y,z))).expandByVector(new V(18,30,18))
 const near=(x,z,r)=>x+r>=zone.min.x&&x-r<=zone.max.x&&z+r>=zone.min.z&&z-r<=zone.max.z
 stations=stations.filter(s=>s.bounds.intersectsBox(zone))
 for(const obj of shells)if(near(obj.x,obj.z,obj.w+obj.d)&&obj.top>=zone.min.y)stations.push(building(obj))
 for(const lot of lodges)if(near(lot[0],lot[2],lot[3]+lot[4])&&lot[1]+2*lot[6]>=zone.min.y)stations.push(lodging(lot))
 function check(p,tag){
  poses++
  pose.makeRotationY(p.yaw).setPosition(p.x,p.y,p.z)
  world.copy(car).applyMatrix4(pose)
  if(l.seat){
   const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
   for(const u of [car.min.x,0,car.max.x])for(const v of [car.min.z,car.max.z]){
    const snow=height(p.x+c*u+s*v,p.z-s*u+c*v)
    minFootbar=Math.min(minFootbar,p.y+car.min.y-snow)
    snowChecks++
    assert(p.y+car.min.y>snow,l.name+' footrest in snow at '+tag+' by '+(snow-p.y-car.min.y).toFixed(2))
   }
  }
  for(const s of stations){
   if(!s.bounds.intersectsBox(world))continue
   toLocal.copy(pose).invert().multiply(s.matrix)
   for(const {t,b,key} of s.triangles){
    if(!world.intersectsBox(b))continue
    checks++
    sample.copy(t)
    for(const v of [sample.a,sample.b,sample.c])v.applyMatrix4(toLocal)
    if(!car.intersectsTriangle(sample))continue
    const id=l.name+' → '+s.name+' '+key
    if(!issues.has(id))issues.set(id,{n:0,tag,first:t.getMidpoint(new V()).toArray().map(x=>+x.toFixed(2)),lo:Infinity,hi:-Infinity})
    const issue=issues.get(id)
    issue.n++
    issue.lo=Math.min(issue.lo,t.a.z,t.b.z,t.c.z)
    issue.hi=Math.max(issue.hi,t.a.z,t.b.z,t.c.z)
   }
  }
 }
 for(const side of [-1,1]){
  // Up and down, with the same turnaround limits as the renderer.
  const pad=l.big?.0006*l.length:l.rail?.023*l.length:0
  for(let d=0;d<=65;d+=.16){
   check(l.travel(d+pad,side),'start '+side+' '+d.toFixed(2))
   check(l.travel(l.length-pad-d,side),'end '+side+' '+d.toFixed(2))
  }
  for(let d=65;d<l.length-65;d+=.75)check(l.travel(d,side),'line '+side+' '+d.toFixed(1))
  if(l.loop)for(let k=0;k<=180;k++)check(l.travel(l.length+(l.route-l.length)*k/180,side),'turn '+side+' '+k)
 }
 ends+=2
}
for(const index of liftRegions){
 const raw=JSON.parse(readFileSync(new URL('../dist/ski/'+regions[index][0]+'.json',import.meta.url)))
 const all=raw.lifts.map(liftPath)
 const paths=all.filter(l=>l.big||l.tri||l.gondola||l.seat||l.rail)
 const stations=paths.flatMap(l=>[station(l,false),station(l,true)])
 const buf=dataFile('ski/'+regions[index][0]+'.dat')
 const data=decode(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength))
 prepareChairSnow(data,all)
 const sector={x:data.x,z:data.z,data}
 const height=(x,z)=>localHeight(sector,x,z)
 for(const l of paths)if(l.seat)for(const top of [false,true]){
  const [x,y,z]=l.pts.at(top?-1:0),angle=l.spans[0].yaw+(top?Math.PI:0)
  const c=Math.cos(angle),s=Math.sin(angle)
  // Probe the full width of the ski approach, behind the return wheel.
  for(const u of [-5,-3,0,3,5]){
   const v=-chairLayout(l.id,top).straight-5.65
   const gap=y+chairDeck-height(x+c*u+s*v,z-s*u+c*v)
   assert(gap>=-.04&&gap<.18,l.name+' snow lip '+gap.toFixed(2))
  }
  chairEnds++
 }
 const halls=stations.map(({matrix,bounds,triangles,name})=>{
  const box=new Box3()
  for(const {t} of triangles)for(const p of [t.a,t.b,t.c])box.expandByPoint(p)
  return {box,bounds,inv:matrix.clone().invert(),name}
 })
 pisteFixtures(raw.runs,all,height,(type,x,y,z)=>{
  const p=new V(x,y,z),r=type==='gun'?1.8:type==='net'?2.1:.25
  for(const s of halls)if(s.bounds.distanceToPoint(p)<r)
   assert(s.box.distanceToPoint(p.clone().applyMatrix4(s.inv))>r,type+' inside '+s.name)
  fixtures++
 })
 const buildingsInView=town.filter(obj=>!replacesShell(obj.x,obj.z)&&!stationModel(obj,all))
 for(const site of makeHomes().models){
  const u=site.x-data.x,v=site.z-data.z
  if(Math.min(u,v,data.w-u,data.w-v)>0)stations.push(mountain(site,height))
 }
 const lodges=data.lodges.filter(([x,,z])=>!replacesLodge(x,z))
 for(const l of paths)test(l,stations,lodges,buildingsInView,height)
}
console.log({ends,poses,checks,fixtures,chairEnds,snowChecks,minFootbar})
assert.equal(ends,72)
assert.equal(chairEnds,44)
for(const [id,p] of issues)console.log(id,p.n,p.tag,p.first.map(x=>x.toFixed(1)).join('/'),p.lo.toFixed(1),p.hi.toFixed(1))
assert.equal(issues.size,0,'Cabin envelope intersects station')
