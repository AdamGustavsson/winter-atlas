import {feltImpact,dropTumble} from '../skiImpact.js'
import {skiPop,popFlight} from '../skiPop.js'
import {airPose,spinSlip,trimSpin} from '../airs.js'
import {readFileSync as file} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {decode} from '../dist/ski/decode.js'
import {mountainLines,trimLips,mountainLine,clearGlade} from '../bigMountain.js'
import {localHeight} from '../valley.js'
import {riderStyle} from '../pistes.js'
import {conditions,selectSnow} from '../snowDay.js'

assert.equal(riderStyle({park:true},.1),'jibber')
assert.equal(riderStyle({name:'Kandahar',level:3},.8),'racer')
assert.equal(riderStyle({name:'Village',level:0},.8),'carver')
function checkFace(line,h,{px,pz,jumps,dist}){
 const {runs}=JSON.parse(file(new URL('../dist/ski/brevent.json',import.meta.url)))
 const [x,z]=line.competition.start,[fx,fz,yaw]=line.competition.finish
 const top=h(x,z)
 let high=top
 for(let a=-40;a<=40;a+=2)for(let b=-40;b<=40;b+=2)high=Math.max(high,h(x+a,z+b))
 assert(top>2555&&high-top<3&&top-h(fx,fz)>550,'Start near the summit, high above the finish')
 // Sample both walls of the upper gullies, ten metres across the line.
 let slot=0,nearest=Infinity
 for(let i=1;i<px.length-1;i+=2){
  const u=px[i],v=pz[i],a=px[i+1]-px[i-1],b=pz[i+1]-pz[i-1]
  const width=10/Math.hypot(a,b)
  if(i<300&&Math.min(h(u+b*width,v-a*width),h(u-b*width,v+a*width))>h(u,v)+7)slot+=2
  for(const [,,,,points] of runs)for(let j=1;j<points.length;j++){
   const [sx,sz]=points[j-1],dx=points[j][0]-sx,dz=points[j][1]-sz
   if(Math.abs(u-sx)>200+Math.abs(dx)||Math.abs(v-sz)>200+Math.abs(dz))continue
   const t=Math.max(0,Math.min(1,((u-sx)*dx+(v-sz)*dz)/(dx*dx+dz*dz||1)))
   nearest=Math.min(nearest,Math.hypot(u-sx-dx*t,v-sz-dz*t))
  }
 }

 if(line.id==='pourrie-west'){
  // Winding back across the face brings this separate line closer to
  // the lower piste. Keep the high track inside the western couloir.
  console.log('West clearance',nearest,'gully',slot)
  assert(nearest>80&&Number.isFinite(nearest))
  assert(slot>=6)
  assert.equal(jumps.length,6)
  assert(jumps[0].layout&&jumps[2].trick==='grab'&&jumps[3].withGrab&&jumps[5].withGrab)
  assert(jumps.every(j=>j.drop>14)&&jumps.filter(j=>j.peak>6).length>=3)
  assert(jumps[3].drop>26&&jumps[3].peak>8)
 }else if(line.id==='pourrie-ridge'){
  console.log('Ridge clearance',nearest,'gully',slot)
  assert(jumps.length===4&&jumps[0].layout&&jumps[0].peak>14&&jumps[0].drop>23)
  assert(jumps.every(j=>j.drop>20))
  assert(nearest>100)
 }else{
  assert(slot>=60&&Number.isFinite(nearest)&&nearest>150,'Stay inside the rock ribs and away from the pistes')
  assert(jumps.length===4&&jumps.every(j=>j.drop>20)&&jumps.filter(j=>j.peak>6).length>=2)
  assert(jumps[3].trick==='720'&&jumps[3].duration>2&&jumps[3].peak>4)
 }
 const i=Math.floor(dist.at(-1)),a=px[i]-fx,b=pz[i]-fz
 assert(a*Math.sin(yaw)+b*Math.cos(yaw)>6&&Math.abs(a*Math.cos(yaw)-b*Math.sin(yaw))<.1,'Stop beyond the finish arch')
}
const {lifts}=JSON.parse(file(new URL('../dist/ski/montets.json',import.meta.url)))
const [baseX,,baseZ]=lifts.find(([id])=>id===23266365)[5][0]
let count=0
for(const key of ['brevent','montets']){
 const data=decode(gunzipSync(file(new URL('../dist/ski/'+key+'.dat',import.meta.url))).buffer),s={...data,data},h=(x,z)=>localHeight(s,x,z)
 const lines=mountainLines(key),before=data.field.slice()
 const {x,z,n,field}=data
 const natural=lines.flatMap(line=>line.features.filter(f=>!f.trim))
 if(key==='brevent'){
  assert.equal(natural.length,11)
  trimLips(data,[{features:natural}],h)
  assert(data.field.every((v,i)=>v===before[i]),'West, ridge and the last east drop use natural takeoffs')
 }
 if(key==='montets'){
  const glade=lines.find(l=>l.id==='lavancher')
  assert(glade.points.some(([x,z])=>Math.hypot(x-4038,z+7250)<25),'Descend through the right-hand glade before traversing')
  const trees=data.trees
  clearGlade(data,lines)
  assert(data.trees<trees&&trees-data.trees<40)
  assert.equal(data.cells.at(-1)[5],data.stems.length)
  assert(data.cells.every((c,i)=>c[4]===(data.cells[i-1]?.[5]??0)&&c[4]<=c[5]))
 }
 trimLips(data,lines,h)
 let changed=0
 for(let k=0;k<field.length;k+=4){
  const cut=(before[k]-field[k])*256+before[k+1]-field[k+1]
  assert.equal(field[k+2],before[k+2]);assert.equal(field[k+3],before[k+3])
  if(!cut)continue
  assert(cut>0&&cut<=2)
  assert(lines.some(l=>l.features.some(f=>{
   const dx=x+2*(k/4%n)-f.x,dz=z+2*Math.floor(k/4/n)-f.z,c=Math.cos(f.yaw),u=Math.sin(f.yaw)
   const d=dx*u+dz*c
   return d>=-4.5&&d<=-.5&&Math.abs(dx*c-dz*u)<=1.65
  })))
  changed++
 }
 console.log(key,changed,'snow samples shaved, 20 cm limit')
 if(key==='brevent'){
  const f=lines[0].features[0]
  const take=(long,push=false,turn=0)=>popFlight(f.x,f.z,f.yaw,f.speed,1,turn,push,h,()=>-Infinity,false,turn,true,long)
  const arc=take(true)
  assert(arc.layout&&arc.drop>10)
  assert.equal(airPose(arc,arc.duration*.5).layout,1)
  assert(airPose(arc,arc.duration-.01).flip< -6.27)
  assert.equal(take(false).trick,'straight')
  assert.equal(take(true,true).kick,true)
  assert.equal(take(false,false,1).trick,'360')
  assert.equal(take(true,true,1).trick,'360')
  for(const direction of [-1,1]){
   const spin=take(true,false,direction)
   assert.equal(spin.trick,'720')
   assert.equal(spin.duration,arc.duration)
   assert(Math.abs(spinSlip(spin))<.5)
   const end=airPose(spin,spin.duration-.0001)
   assert(Math.abs(end.spin-4*Math.PI*direction-spinSlip(spin))<.0001)
   assert(Math.abs(end.spin)>Math.PI*3.8)
   const spot=spinSlip(spin)
   for(let i=1;i<=50;i++)trimSpin(spin,i/60,1/60,-direction,0)
   assert((spinSlip(spin)-spot)*direction<-.1)
  }
  for(const hz of [20,30,60,120]){
   const jump=skiPop()
   for(let i=0;i<hz;i++){
    assert(!jump.longHold)
    jump.step(1/hz,true,false)
   }
   assert(jump.longHold)
   let impulse
   for(let i=0;i<hz&&!impulse;i++)impulse=jump.step(1/hz,false,false)
   assert(impulse===1&&jump.longHold)
   jump.reset()
   assert(!jump.longHold)
  }
 }
 for(const line of lines){
  assert.equal(riderStyle(line,.1),'mountain')
  for(const {id} of conditions){
   selectSnow(id)
   for(const seed of [.1,.6,.93]){
    const ride=mountainLine(line,h,()=>-Infinity,()=>seed)
    const {jumps,dist,pace}=ride
    if(line.id==='lavancher'){
     const end=Math.floor(dist.at(-1))
     const gap=Math.hypot(ride.px[end]-baseX,ride.pz[end]-baseZ)
     assert(gap>=7&&gap<=12,'Stop beside the Retour Pendant loading station')
    }
    if(line.competition&&id==='firm')checkFace(line,h,ride)
    assert.equal(jumps.length,line.features.length)
    assert(dist.every((d,i)=>!i||d>dist[i-1]))
    for(const j of jumps){
     const n=Math.round(j.time*10)
     assert(Math.abs(dist[n]-j.lip)<.001)
     assert(Math.abs(j.speed-pace[n])<.1)
     assert(j.drop>=10&&j.drop<=30&&feltImpact(j)<10.5&&!dropTumble(j))
     assert(j.impact<(id==='firm'?10.5:14))
     const t=j.duration,d=t*j.speed
     const y=h(j.x+d*Math.sin(j.yaw),j.z+d*Math.cos(j.yaw))
     assert(Math.abs(j.y+j.vy*t-4.905*t*t-y)<.001)
     count++
    }
    if(line.competition){
     const {skier}=line.competition
     assert.deepEqual(jumps.map(j=>j.trick),skier.tricks.map(t=>t.trick))
     assert.equal(new Set(jumps.map(j=>j.trick)).size,line.id==='pourrie-west'?4:3)
     for(const jump of jumps){
      const start=Math.round(jump.time*10),end=start+Math.ceil(jump.duration*10)
      for(let i=start;i<end;i++)assert(Math.abs(10*(dist[i+1]-dist[i])-jump.speed)<1e-6)
      assert(Math.abs(10*(dist[end+1]-dist[end])-jump.speed)<1)
     }
    }
   }
  }
  assert.equal(mountainLine(line,h,()=>Infinity).jumps.length,0)
 }
}
selectSnow('firm')
console.log(count,'ballistic arcs checked against the local elevation fields')
