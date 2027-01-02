import {mappedRuns,pisteId,pisteArea} from '../pisteMap.js'
import {parkLines,shapeParks,parkFixtures} from '../parks.js'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {buildings} from '../village.js'
import {skiBearing} from '../freeride.js'
import {skiWalls} from '../skiWalls.js'
import {skiHit} from '../skiImpact.js'
import {decode} from '../dist/ski/decode.js'
import {flight,localLane,localHeight,obstacles,inspection,pylonView,liftRegions,regions,typeNames} from '../valley.js'
import {liftIcons} from '../atlas.js'
import {closeViews,detailFrame,tourForView} from '../close.js'
import {liftPath,skiers,pisteFixtures} from '../lifts.js'
import {liftView,fieldOfView} from '../liftView.js'
import {PerspectiveCamera,Vector3} from 'three'
import {shape} from '../liftModels.js'
import {chairLines,prepareChairSnow,chairDeck} from '../chairSpecs.js'
import {fleet} from '../livery.js'
import {namedPistes,pisteView,descents,descend,terminals,fenced,aside,skiTrack,riderStyle} from '../pistes.js'
// A longer fork rejoins the same way. Both camera choices must keep the
// shared approach and finish, even if the shortcut is listed first.
const trunk=[1,'Test',2,12,[[0,0],[100,0],[200,0],[400,0]]]
const fork=[2,'Test',2,12,[[100,0],[150,80],[200,0]]]
for(const runs of [[trunk,fork],[fork,trunk]]){
 const tracks=descents(runs,x=>500-x)
 const track=skiTrack(namedPistes(runs)[0],tracks)
 assert.deepEqual(track.points,[[0,0],[100,0],[150,80],[200,0],[400,0]])
}
const read=f=>readFileSync(new URL('../dist/ski/'+f,import.meta.url))
const town=gunzipSync(read('../village.dat'))
const shells=buildings(new Int16Array(town.buffer,town.byteOffset,town.byteLength/2))
const ids=new Set(),pilots=[],problems=[]
assert.deepEqual(Object.keys(liftIcons).sort(),Object.keys(typeNames).sort())
assert.equal(new Set(Object.values(liftIcons)).size,Object.keys(typeNames).length,'Each lift type needs a distinct pictogram')
// Instantiate the same meshes as the live viewer. A fault in even one
// variant prevents a whole sector from loading, even far from that lift.
const meshes=new Set(),enclosed=new Set()
let movingLines=0,eggs=0,maxSpeedError=0
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
function checkTravel(l){
 if(l.belt||l.tow||l.rail)return
 movingLines++
 if(l.gondola)eggs++
 for(const side of [1,-1]){
  const along=m=>side>0?l.laneDistance(m,side):l.descent-l.laneDistance(m,side)
  for(const s of l.spans){
   const start=along(s.start),end=along(s.end)
   // Crossing a pylon must not introduce a lateral jump, including at a bend.
   if(s.start>0)assert(distance(l.travel(start-1e-5,side),l.travel(start+1e-5,side))<=2.001e-5,l.name+' at support')
   const step=(end-start)/100
   for(let i=0;i<100;i++){
    const a=l.travel(start+step*i,side),b=l.travel(start+step*(i+1),side)
    const error=Math.abs(distance(a,b)/Math.abs(step)-1)
    maxSpeedError=Math.max(maxSpeedError,error)
    assert(error<.00001,l.name+' travel speed '+error)
    assert(distance(a,l.point(a.metres,side*l.gauge))<1e-6,l.name+' grip on cable')
   }
  }
  if(l.loop){
   const entry=l.travel(l.length,side),next=l.travel(l.length+.5,side)
   assert(Math.abs(distance(entry,next)-.5/l.slow)<1e-6,l.name+' station speed')
  }
 }
}
// Check the presets with an independent Three.js camera and denser
// visibility rays than the framing search. Include both halves of a span.
const screens=[[1280,720],[1024,768],[390,844],[844,390]]
let presets=0,sightlines=0
function checkView(l,h,above,sector){
 for(const [w,H] of screens){
  const [x,y,z,range,yaw,e]=liftView(l,h,above,w,H,sector)
  const camera=new PerspectiveCamera(fieldOfView(w,H),w/H,.6,90000)
  const eye=camera.position
  eye.set(x+Math.sin(yaw)*Math.cos(e)*range,y+Math.sin(e)*range,z-Math.cos(yaw)*Math.cos(e)*range)
  camera.lookAt(x,y,z);camera.updateMatrixWorld()
  const key=l.name+' '+w+'×'+H
  assert(eye.y>Math.max(h(eye.x,eye.z)+Math.min(30,Math.max(2.4,.075*range)),above(eye.x,eye.z,3)),key+' eye')
  presets++
  let buried=0
  for(const side of l.belt||l.rail?[0]:[-l.gauge,l.gauge])for(let i=0;i<=100;i++){
   const p=l.point(l.length*i/100,side)
   const r=new Vector3(p.x,p.y,p.z).project(camera)
   assert(r.x>-.86&&r.x<.86&&r.y>-.67&&r.y<.76&&r.z<1,key+' framing at '+i+'%')
   const dx=eye.x-p.x,dy=eye.y-p.y,dz=eye.z-p.z
   const steps=Math.ceil(Math.hypot(dx,dz)/2)
   for(let j=1;j<steps;j++){
    const t=j/steps
    if(h(p.x+t*dx,p.z+t*dz)>p.y+t*dy){buried++;break}
   }
   sightlines++
  }
  if(buried)problems.push([key,'hidden by terrain',buried])
 }
}
function checkShape(name){
 if(meshes.has(name))return
 const g=shape(name)
 assert(g.index.count>0&&g.index.count%3===0,name)
 const n=g.attributes.position.count
 for(const a of Object.values(g.attributes))assert(a.count===n&&a.array.every(Number.isFinite),name)
 assert(g.index.array.every(v=>v<n),name)
 meshes.add(name)
}
function checkCar(key){
 for(const level of ['0','1','clear'])checkShape(key+':'+level)
}
const cabins=JSON.parse(read('../station.json')).cabins
assert.equal(cabins.length,40)
for(const [kind,expected] of [['midiLower',2],['midi',2],['panoramic',36]]){
 const poses=cabins.filter(p=>p[0]===kind)
 assert.equal(poses.length,expected)
 checkCar('car:'+(kind==='panoramic'?'gondola':'cable_car')+':'+kind)
 for(const [i,p] of poses.entries()){
  assert(p.slice(1).length===5&&p.slice(1).every(Number.isFinite))
  if(kind==='panoramic'&&i%3){
   const dist=Math.hypot(...[1,2,3].map(j=>p[j]-poses[i-1][j]))
   assert(dist>5.9&&dist<7,'Spacing in Panoramic cabin group')
  }
 }
}
const existing=['flight','tram','tour','mulets','crochues','belvedere'].map(name=>[name,JSON.parse(read('../'+name+'.json'))])
// The cable car close-ups and the new maps must keep distinct links.
const tours=JSON.parse(read('../tours.json'))
assert.deepEqual(tours.map(t=>t.key),['crochues','belvedere'])
assert.deepEqual(tours[0].legs.at(-1),tours[1].legs.at(-1))
assert.deepEqual(liftRegions.map(i=>regions[i][0]),['brevent','montets','balme','houches','montenvers'])
for(const name of ['Lower cabin','Panoramic cabins']){
 const view=closeViews.findIndex(v=>v[0]===name)
 assert(view>=0&&!tourForView(view))
}
for(const {key,chapters} of tours){
 const frames=existing.find(([name])=>name===key)[1]
 const views=closeViews.flatMap((_,i)=>tourForView(i)===key?[i]:[])
 assert.equal(views.length,2)
 for(const i of views)for(const aspect of [390/844,1280/720])
  assert(detailFrame(i,aspect).every(Number.isFinite))
 assert.equal(chapters[0][0],0)
 for(const [j,[time,label]] of chapters.entries())
  assert(label&&time*10<frames.length&&(!j||time>chapters[j-1][0]),key+' chapter '+label)
}
function sample(track,i,f){
 const p=track[i],b=track[i+1],a=track[i-1]||p,c=track[i+2]||b
 return p.map((v,j)=>v+.5*f*((b[j]-a[j])+f*(2*a[j]-5*v+4*b[j]-c[j]+f*(3*(v-b[j])+c[j]-a[j]))))
}
// Only the deck supporting this exact manoeuvre is traversable.
// Keep checking every neighbouring obstacle at its usual height.
function contactRail(film,t){
 return film.jumps.find(j=>j.rail&&t>=j.time&&t<=j.time+j.duration)?.rail
}
let pairs=0,withAirs=0,rollers=0,parkAirs=0,grinds=0,boxes=0
let planning=0,swerve=0,minPass=Infinity,minLens=Infinity,giving=0,maxGive=0,minGapSame=Infinity,fences=0,poles=0,rides=0,minRide=Infinity,maxJolt=0,maxPace=0,overlapping=0,count=0,towers=0,runs=0,stems=0,lodges=0,minAlt=Infinity,minTrees=Infinity,minGap=Infinity,sampled=0,maxKick=0,maxNod=0
// Name one or more areas to check only those, for example side by side.
const every=['brevent','montets','balme','houches','berard','montenvers'],chosen=process.argv.slice(2)
assert(chosen.every(key=>every.includes(key)))
for(const key of chosen.length?chosen:every){
 const buf=gunzipSync(read(key+'.dat'))
 const data=decode(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength))
 const s={...data,data},h=(x,z)=>localHeight(s,x,z)
 const raw=JSON.parse(read(key+'.json'))
 raw.runs=mappedRuns(key,raw.runs)
 const paths=raw.lifts.map(liftPath)
 for(const l of paths)for(const [x,y,z,at] of l.pts)assert(Math.abs(at-h(x,z))<.32,l.name+' floating support')
 prepareChairSnow(data,paths)
 const parks=parkLines(key)
 shapeParks(data,parks,h)
 const above=obstacles(data,shells,paths)
 const area=new Set()
 runs+=raw.runs.length;stems+=data.trees;lodges+=data.lodges.length
 assert.equal(data.key,key)
 assert.equal(data.field.length,4*data.n*data.n)
 assert.equal(data.relief.length,data.n*data.n)
 assert.equal(data.cells.at(-1)[5],data.trees*3)
 for(let i=0;i<data.field.length;i+=4){
  const value=data.field[i]*256+data.field[i+1]
  assert(value>4200&&value<46500,key+' height range')
 }
 let fitted=0
 for(const [id,name,lvl,width,c,profile] of raw.runs){
  if(profile){
   assert(profile.length===c.length&&profile.every(r=>Number.isFinite(r)&&r>=2.8&&r<=19),name+' width profile')
   fitted++
  }
  assert(lvl>=0&&lvl<4&&width>=4&&c.length>=2)
  for(const [x,z] of c)assert(x>s.x&&z>s.z&&x<s.x+s.w&&z<s.z+s.w,name+' outside terrain')
 }
 if(key==='berard'){
  assert.equal(raw.runs.length,0)
  assert.equal(raw.lifts.length,0)
 }else if(key==='montenvers'){
  assert.equal(paths.length,1)
  const [l]=paths
  assert(l.gondola&&l.pts.length===6&&l.pts.at(-1)[1]>l.pts[0][1]+190)
  assert.equal(l.seats,10)
  assert.equal(l.count*2,16)
  // The lower bank slopes across the line. Check the entire cabin footprint.
  for(let d=0;d<l.length;d+=.2)for(const side of [-1,1]){
   const p=l.point(d,side*l.gauge),sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
   for(const a of [-1.25,0,1.25])for(const b of [-1.25,0,1.25]){
    const ground=h(p.x+a*sin+b*cos,p.z+a*cos-b*sin)
    assert(p.y-3.91-ground>.3,'Montenvers cabin clearance at '+d)
   }
  }
 }else assert(fitted>0,key+' must have measured traverses')
 const named=namedPistes(raw.runs)
 for(const run of named){
  assert(/^[a-z0-9-]+$/.test(run.id)&&run.length>0,run.name)
  for(const aspect of [390/844,1280/720])for(const close of [false,true]){
   const view=pisteView(run,h,above,aspect,close)
   const [x,y,z,range,yaw,elevation]=view
   assert(view.every(Number.isFinite)&&range>5&&elevation>0&&elevation<Math.PI/2,run.name)
   if(close){
    const fromX=x+Math.sin(yaw)*Math.cos(elevation)*range,fromZ=z-Math.cos(yaw)*Math.cos(elevation)*range
    assert(y+Math.sin(elevation)*range>Math.max(h(fromX,fromZ),above(fromX,fromZ,1.3)),run.name+' camera')
   }
  }
 }
 if(key==='balme'){
  const approach=raw.runs.find(a=>a[0]===258170324)
  const trail=raw.runs.filter(a=>a[1]==='Forêt Verte')
  assert.deepEqual(approach[4].at(-1),trail.find(a=>a[0]===1220285512)[4][0])
  assert.equal(trail.length,4)
  for(const a of trail)assert(Math.max(...a[5])<=5.8,'Wide forest switchback')
 }
 // The original camera tests use the base grids. Recheck the parts that
 // can receive a streamed survey, including the Chamonix departure.
 for(const [name,track] of existing)for(let i=0;i<track.length-1;i++){
  for(let k=0;k<6;k++){
   const [x,y,z]=sample(track,i,k/6)
   if(x<s.x||z<s.z||x>=s.x+s.w||z>=s.z+s.w)continue
   assert(y-h(x,z)>6&&y-above(x,z,4.5)>2,name+' crosses '+key+' at frame '+(i*6+k))
   overlapping++
  }
 }
 for(const spec of raw.lifts){
  const l=liftPath(spec)
  assert(liftIcons[l.type],l.name+' lift pictogram')
  assert(!ids.has(l.id));ids.add(l.id)
  assert(!area.has(l.name+l.type));area.add(l.name+l.type)
  assert(l.length>0&&Number.isFinite(l.length))
  checkTravel(l)
  checkView(l,h,above,s)
  if(l.seat){
   assert.equal(spec[3],l.seats,l.name+' chair capacity')
   checkShape('rocker:::1')
   for(const [w,H] of screens){
    const [x,y,z,range,a,e]=pylonView(l,h,above,w/H)
    for(let i=1;i<=18;i++){
     const r=range*i/18,u=x+r*Math.sin(a)*Math.cos(e),v=z-r*Math.cos(a)*Math.cos(e)
     assert(y+r*Math.sin(e)>Math.max(h(u,v)+(i===18?2.4:0),above(u,v,1.15)),l.name+' pylon view')
    }
   }
   for(const [x,y,z] of [l.pts[0],l.pts.at(-1)])assert(Math.abs(y+chairDeck-h(x,z))<.16,l.name+' snow apron')
   const car=shape(l.batch+':1')
   assert(car.attributes.position.count>100,l.name)
   for(const level of [0,1])for(const end of ['top','base'])checkShape('chair:'+l.id+':'+end+':'+level)
   for(const side of [-1,1]){
    const a=l.travel(l.route,side),b=l.travel(0,-side)
    assert(distance(a,b)<1e-5&&Math.cos(a.yaw-b.yaw)>.99999,l.name+' chair return')
   }
  }
  if(l.gondola||l.big||l.tri||l.rail){
   assert.equal(l.skin,fleet[l.id],l.name)
   enclosed.add(l.skin)
   checkCar(l.batch)
   for(const end of ['base','top']){
    if(l.rail)checkShape('station:'+l.type+':'+(end==='top'?'upper':'lower'))
    else if(l.tri||l.skin==='lognan'){
     const key=l.tri?(end==='top'?'summit':'lognan'):end
     checkShape('panes:'+key)
     for(const level of [0,1])checkShape('hall:'+key+'::'+level)
    }else{
     const key=['joran','bochard'].includes(l.skin)?'hall:'+l.skin+':'+end:end+':'+l.type+':'+l.skin
     for(const level of [0,1])checkShape(key+':'+level)
    }
   }
   if(l.gondola)for(const side of [-1,1]){
    const a=l.travel(l.route,side),b=l.travel(0,-side)
    assert(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<1e-5&&Math.cos(a.yaw-b.yaw)>.99999,l.name+' turnaround')
   }
  }
  if(!l.belt)towers+=l.pts.length-2
  let gap=Infinity
  if(!l.belt)for(const seg of l.spans){
   assert(seg.dip>=0&&seg.end>seg.start)
   const steps=Math.ceil(seg.L)
   for(let j=0;j<=steps;j++)for(const side of [-1,1]){
    const p=l.point(seg.start+seg.L*j/steps,side*l.gauge)
    const v=p.y-h(p.x,p.z)
    gap=Math.min(gap,v)
    sampled++
   }
  }
  const carBottom=l.rail||l.tow?0:l.skin==='brevent'?6.47:l.tri?5.35:l.big?4.95:l.gondola?3.91:l.seat?3.1:2.84
  if(gap<carBottom)problems.push([l.name,Math.round((gap-carBottom)*100)/100])
  minGap=Math.min(minGap,gap-carBottom)
  const close=inspection(l,h,above)
  if(close.margin<0)problems.push([l.name,'blocked close-up',close.margin])
  const track=flight(l,h,above)
  let min=Infinity,top=0
  // Sudden changes of speed or tilt show as a jerky picture.
  const tilt=track.map(([x,y,z,X,Y,Z])=>Math.atan2(Y-y,Math.hypot(X-x,Z-z))*180/Math.PI)
  for(let i=1;i<track.length-1;i++){
   const kick=Math.hypot(...[0,1,2].map(j=>track[i+1][j]-2*track[i][j]+track[i-1][j]))*100
   const nod=Math.abs(tilt[i+1]-2*tilt[i]+tilt[i-1])*100
   maxKick=Math.max(maxKick,kick);maxNod=Math.max(maxNod,nod)
   if(kick>12||nod>16){problems.push([l.name,'jerky flight',i/10,kick,nod]);break}
  }
  for(let i=0;i<track.length-1;i++){
   for(let k=0;k<6;k++){
    const [x,y,z,...target]=sample(track,i,k/6)
    const d=y-h(x,z)
    const clearance=y-above(x,z,4.5)
    minTrees=Math.min(minTrees,clearance)
    min=Math.min(min,d)
    assert(Number.isFinite(d)&&target.every(Number.isFinite))
    if(i>0&&!k)top=Math.max(top,Math.hypot(...track[i].slice(0,3).map((v,j)=>v-track[i-1][j])))
    count++
   }
  }
  if(min<6||top>8)pilots.push([l.name,min,top])
  minAlt=Math.min(minAlt,min)
 }
 // Every descent, through the skier's eyes and from behind: smooth, above the
 // snow, clear of trees and houses, and never inside a lift station.
 const {wall}=skiWalls(data,shells,paths,h)
 const structures=Object.assign(()=>-Infinity,{wall})
 const terrain={trees:above,lane:(x,z)=>localLane(s,x,z),wall}
 const edges=pisteFixtures(raw.runs,paths,h)
 parkFixtures(parks,h,()=>{},edges)
 const solid=fenced(above,edges,h),stations=terminals(paths),list=descents(raw.runs,h,stations)
 assert(new Set(list.map(r=>r.id)).size===list.length)
 for(const lift of paths)assert.equal(skiTrack(lift,list),undefined,lift.name+' must only show Fly lift')
 if(key==='montets'){
  assert.equal(pisteId(key,'bochard-haut'),'bochard')
  assert.equal(pisteId(key,'pylones-bas'),'pylones')
  assert.equal(named.find(p=>p.name==='Croix de Lognan').grade,'Green')
  assert(!named.some(p=>/Point de vue| Haut$| Bas$|^La Pierre/.test(p.name)))
  for(const [name,min] of [['Bochard',2650],['Chamois',2590],['Arolles',2100],['Pylônes',1400],['Pierre à Ric',2900]]){
   const piste=named.find(p=>p.name===name)
   const track=skiTrack(piste,list)
   assert(track.length>min,name+' lost its longer variant')
   assert.equal(new Set(track.points.map(String)).size,track.points.length,name+' repeats a junction')
  }
 }
 const checkRun=(name,grade,min)=>{
  const choices=named.filter(p=>p.name===name)
  assert.equal(choices.length,1,name)
  assert.equal(choices[0].grade,grade,name)
  const track=skiTrack(choices[0],list)
  assert(track?.length>min,name+' lost its longer variation')
  assert.equal(new Set(track.points.map(String)).size,track.points.length,name+' repeats a junction')
  return track
 }
 if(key==='brevent'){
  assert.equal(pisteId(key,'combe-vioz'),'vioz')
  assert.equal(pisteArea(key,'Grépon'),'Les Planards')
  checkRun('Charles Bozon','Black',2000)
  checkRun('Retour Planpraz','Green',590)
  checkRun('Remuaz','Red',1140)
  checkRun('Vioz','Blue',1380)
 }
 if(key==='balme'){
  assert.equal(pisteId(key,'bechat-esserts'),'marmottes')
  assert.equal(pisteArea(key,'Les Crys'),'La Vormaine')
  checkRun('Béchat','Blue',1370)
  checkRun('Les Alpages','Red',1300)
  checkRun('Marmottes','Black',960)
  checkRun('Stade','Red',570)
  checkRun('Les Esserts','Blue',2600)
  checkRun('Poya 1 bleue','Blue',500)
  checkRun('Poya 2 rouge','Red',470)
 }
 if(key==='houches'){
  assert.equal(pisteId(key,'les-aillouds-retour-telecabine'),'aillouds')
  assert.equal(pisteId(key,'kandahar-superieur-la-cassure'),'kandahar')
  const blue=checkRun('Aillouds','Blue',4900)
  const prarion=raw.lifts.find(l=>l[1]==='Prarion')[5][0]
  assert.deepEqual(blue.points.at(-1),[prarion[0],prarion[2]])
  checkRun('Kandahar','Black',3500)
  checkRun('Mur des Épines','Red',1800)
  checkRun('Plancerts','Red',790)
 }
 const playable=new Set(named.map(p=>skiTrack(p,list)).filter(Boolean))
 assert.equal(playable.size,list.length,key+' missing downhill actions')
 for(const d of list)assert.ok(playable.has(d),d.name+' has no selection')
 list.push(...parks)
 fences+=edges.nets.length;poles+=edges.poles.length
 // A carver intentionally stays on the piste. Exercise the same route
 // with a freestyle rider wherever that style is selectable, so the
 // paired off-piste airs are actually covered as well.
 function ridesFor(r){
  const views=[['ski'],['follow']]
  if(!r.park&&riderStyle(r,.99)==='jibber')views.push(['follow','jibber'])
  return views
 }
 for(const r of list)for(const [view,extra] of ridesFor(r)){
  const travel=extra?{...terrain,style:extra}:terrain
  const film=descend(r,h,solid,view,stations,[],0,travel);rides++
  const mid=film.length>>1,course=film.course(mid/10)
  const [x,z,yaw]=film[mid].slice(7,10)
  assert.deepEqual([course.xs[course.index],course.zs[course.index]],[x,z])
  assert(Number.isFinite(skiBearing(course)({x,z,yaw})))
  if(view==='follow'){
   const edges=film.jumps.filter(j=>j.edge)
   assert.equal(edges.length%2,0)
   if(edges.length){withAirs++;pairs+=edges.length/2}
   if(r.park){
    // Remove all park metadata and replay on the same snow. The
    // camera and trick preference can change, the physics cannot.
    const plain={points:r.points,width:r.width,level:r.level}
    // Hold the rider style fixed. Parks default to a different turn radius.
    const piste=descend(plain,h,solid,view,stations,[],0,{...terrain,style:film.style})
    const arcs=f=>f.jumps.map(j=>[j.time,j.x,j.z,j.speed,j.duration,j.impact])
    assert.deepEqual(arcs(film),arcs(piste))
    assert.deepEqual(film.map(p=>p.slice(7)),piste.map(p=>p.slice(7)))
    assert.equal(descend(r,h,solid,view,stations,[],0,{...terrain,snow:()=>2000}).jumps.length,0)
    parkAirs+=film.jumps.length
    // On the base survey a clean approach exists at each shaped lip.
    // These are coverage checks only. The planner never sees the tables.
    for(const [d] of r.tables){
     const [x,z]=r.at(d)
     assert(film.jumps.some(j=>!j.rail&&j.trick!=='straight'&&Math.hypot(j.x-x,j.z-z)<4.5),r.name+' missed the lip at '+d)
    }
    assert.equal(film.next.length,film.jumps.length)
    const stop=film.stop*10
    assert(film[stop+3][12]>.9&&Math.abs(film.at(-1)[9]-film[stop-6][9])>1.3,r.name+' stop turn')
   }
   for(const j of film.jumps){
    assert(j.speed>=(j.rail?8:9)&&j.drop<=10&&j.peak<=10)
    assert.equal(film.air(j.time+j.duration/2).trick,j.trick)
    const end=j.duration*j.speed
    if(j.edge)assert.equal(j.edge,edges.indexOf(j)%2?'on':'off')
    else if(j.rail){
     if(j.rail.isRail)grinds++
     else boxes++
     for(let t=j.enter;t<=j.leave;t+=.01){
      const along=(t-j.enter)*j.speed+.45,p=film.air(j.time+t)
      assert(Math.abs(p.y-(j.rail.y-along*j.rail.grade))<.001)
      assert(Math.abs(Math.cos(p.pivot))<.001)
      const [x,z]=sample(film,Math.floor((j.time+t)*10),(j.time+t)*10%1).slice(7)
      assert(Math.hypot(x-j.rail.x-along*Math.sin(j.yaw),z-j.rail.z-along*Math.cos(j.yaw))<.01)
     }
    }else{
     if(!r.park)rollers++
     assert(j.speed>=(extra?9:12)&&terrain.lane(j.x,j.z)>.5)
    }
    assert.equal(terrain.lane(j.x+Math.sin(j.yaw)*end,j.z+Math.cos(j.yaw)*end)>.5,j.edge!=='off')
    const i=Math.round(j.time*10)
    assert(Math.abs(Math.hypot(film[i+1][7]-film[i][7],film[i+1][8]-film[i][8])*10-j.speed)<.001)
   }
  }
  const other=film.cameraFor(view==='ski'?'follow':'ski')
  assert.equal(film.length,other.length)
  assert.equal(film.cameraFor(view),film)
  for(const i of [0,Math.floor(film.length/2),film.length-1])assert.deepEqual(film[i].slice(7),other[i].slice(7))
  const wrong=(text,...more)=>problems.push([r.name,view,text,...more])
  if(!film.every(p=>p.length===13&&p.every(Number.isFinite)))wrong('bad frame')
  if(film.length<120||film.length>6000)wrong('length',film.length/10)
  if(h(film[0][7],film[0][8])<=h(film.at(-1)[7],film.at(-1)[8]))wrong('uphill')
  for(let i=0;i<film.length;i++){
   const [x,y,z,,,,,X,Z]=film[i],low=y-h(x,z)
   minRide=Math.min(minRide,low)
   if(low<(view==='ski'?.9:i/10>film.stop-3?1.4:2.2)){wrong('low',i/10,low);break}
   if(above(x,z,.7)>y-.6){wrong('obstacle',i/10);break}
   // Skis, knees and elbows need about half a metre; the camera flies over.
   if(solid(X,Z,.45,contactRail(film,i/10))>h(X,Z)+1){wrong('hits a net, pole or gun',i/10);break}
   // The rider can take over at any frame. Sweep the actual boards
   // between samples, including the thin supports under a chairlift.
   const prev=film[Math.max(0,i-1)]
   if(wall(X,Z,.316)||skiHit(structures,prev[7],prev[8],X,Z,h(X,Z),film[i][9])){wrong('hits a fixed structure',i/10);break}
   if(solid(x,z,.5)>y-.3){wrong('camera in a net, pole or gun',i/10);break}
   if(stations.some(([p,q,s])=>Math.min(Math.hypot(x-p,z-q),Math.hypot(X-p,Z-q))<s*(i<30?1:.4))){wrong('inside a station',i/10);break}
   if(i<2)continue
   const jolt=Math.hypot(...[0,1,2].map(k=>film[i][k]-2*film[i-1][k]+film[i-2][k]))*100,pace=Math.hypot(X-film[i-1][7],Z-film[i-1][8])*10
   maxJolt=Math.max(maxJolt,jolt);maxPace=Math.max(maxPace,pace)
   if(pace<3.5&&i>40&&i<film.length-50){wrong('stops on the way',i/10,pace);break}
   if(jolt>60||pace>32){wrong('jerky',i/10,jolt,pace);break}
  }
 }
 if(list.length){
  // Other skiers on the pistes: nobody may touch the ridden skier or the one ahead.
  const stops=stations
  const crowd=skiers(raw.runs,h,{value:1},stops),o={}
  for(const r of list)for(const view of ['ski','follow'])for(const now of [100,777,4321]){
   const t0=performance.now(),film=descend(r,h,solid,view,stations,crowd,now,terrain);planning=Math.max(planning,performance.now()-t0)
   film.forEach((p,i)=>{
    const [x,y,z,,,,,X,Z]=p
    if(solid(X,Z,.45,contactRail(film,i/10))>h(X,Z)+1)problems.push([r.name,view,now,'overtakes into something',i/10])
    if(i>1){const f=film[i-1],g=film[i-2],a=Math.hypot(X-2*f[7]+g[7],Z-2*f[8]+g[8])*100;swerve=Math.max(swerve,a)}
    crowd.forEach((s,j)=>{
     if(Math.hypot(s.x-X,s.z-Z)>s.size+20)return
     s.at(film.clock+i/10,o);if(!o.cover)return
     const [u,v]=aside(film,j,film.clock+i/10),d=Math.hypot(o.x+u-X,o.z+v-Z)
     minPass=Math.min(minPass,d);if(d<2)problems.push([r.name,view,now,'touches a skier',i/10,d])
     const e=Math.hypot(o.x+u-x,o.z+v-z,Math.max(0,y-h(o.x,o.z)-1.9));minLens=Math.min(minLens,e);if(e<1.6)problems.push([r.name,view,now,'camera in a skier',i/10,e])
    })
   });giving+=film.yields.length;for(const q of film.yields)maxGive=Math.max(maxGive,Math.hypot(q.x,q.z))
  }
  for(let t=100;t<700;t+=.5){
   const spots=crowd.map(s=>s.at(t,{}))
   for(let i=0;i<spots.length;i++)for(let j=i+1;j<spots.length&&crowd[j].x===crowd[i].x&&crowd[j].z===crowd[i].z;j++)if(Math.min(spots[i].cover,spots[j].cover)>.3)minGapSame=Math.min(minGapSame,Math.hypot(spots[i].x-spots[j].x,spots[i].z-spots[j].z))
  }
  assert(minGapSame>5)
 }
 console.log(key,raw.lifts.length,'lifts',raw.runs.length,'piste segments',fitted,'fitted',named.length,'named',data.trees,'trees',data.lodges.length,'buildings')
}
console.log({rollers,parkAirs,grinds,boxes,pairs,withAirs,planning,swerve,minPass,minLens,giving,maxGive,minGapSame,fences,poles,rides,minRide,maxJolt,maxPace,count,overlapping,sampled,towers,runs,stems,lodges,minAlt,minTrees,minGap,maxKick,maxNod,problems,pilots})
assert(minTrees>2)
if(!chosen.length){
 assert(pairs>0&&withAirs>0&&rollers>0&&parkAirs>0&&grinds>0&&boxes>0)
 assert.equal(ids.size,70)
 assert.equal(enclosed.size,14)
 assert.equal(Object.keys(chairLines).length,22)
 for(const id in chairLines)assert(ids.has(+id))
 console.log(meshes.size,'carrier and terminal meshes verified')
}
assert(!problems.length&&!pilots.length)
console.log({movingLines,eggs,maxSpeedError,presets,sightlines})
