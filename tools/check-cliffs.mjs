import {selectSnow} from '../snowDay.js'
import {judgeRun} from '../competitionHud.js'
import {dropTumble} from '../skiImpact.js'
import {freeRun,skiCheckpoint} from '../freeride.js'
import {descend,terminals,fenced} from '../pistes.js'
import {readFileSync as file} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {decode} from '../dist/ski/decode.js'
import {mountainLines,trimLips,clearGlade} from '../bigMountain.js'
import {localHeight,obstacles} from '../valley.js'
import {liftPath,pisteFixtures} from '../lifts.js'
import {skis} from '../skis.js'
import {cliffFlights} from '../airs.js'
const random=Math.random
assert.equal([...cliffFlights(0,0,0,14,(x,z)=>100-1.2*z,()=>-Infinity)].length,0)
for(const key of ['brevent','montets']){
 const data=decode(gunzipSync(file(new URL('../dist/ski/'+key+'.dat',import.meta.url))).buffer),s={...data,data},h=(x,z)=>localHeight(s,x,z)
 const lines=mountainLines(key)
 clearGlade(data,lines)
 trimLips(data,lines,h)
 const raw=JSON.parse(file(new URL('../dist/ski/'+key+'.json',import.meta.url))),paths=raw.lifts.map(liftPath),trees=obstacles(data,[],paths),above=fenced(trees,pisteFixtures(raw.runs,paths,h),h)
 for(const line of lines){
  const counts=[]
  for(const seed of [.1,.6,.93]){
   Math.random=()=>seed
   const ride=descend(line,h,above,'follow',terminals(paths),[],0,{trees})
   Math.random=random
   if(seed===.6)for(const preset of ['powder','storm']){
    selectSnow(preset)
    Math.random=()=>seed
    const fresh=descend(line,h,above,'follow',terminals(paths),[],0,{trees})
    Math.random=random
    assert(fresh.flights.every(j=>!dropTumble(j)&&!fresh.crash(j.time+j.duration+.1)))
    assert.equal(fresh.jumps.length,ride.jumps.length)
    if(line.id==='pourrie-west'){
     const j=fresh.jumps[3]
     assert(j.speed>ride.jumps[3].speed&&j.speed<fresh.jumps[2].speed&&j.withGrab)
     assert(!fresh.air(j.time+j.duration+.37).slapped)
    }
    if(line.id==='pourrie-ridge')assert(fresh.flights.filter(j=>j.extra).length<ride.flights.filter(j=>j.extra).length)
    selectSnow('firm')
   }
   // A strong sideways brake turn belongs only to a jump approach. The final
   // stop has its own animation and is independent of the slip channel.
   ride.slip.forEach((v,i)=>{
    if(Math.abs(v)>.22)assert(ride.flights.some(j=>{
     const frames=Math.round(j.time*10)-i
     return frames>0&&frames<=(j.extra?12:25)&&(j.extra||ride.jumps.includes(j))
    }),line.id+' unexpected speed check at '+i/10)
   })
   const helmet=ride.cameraFor('ski')
   assert.equal(ride.jumps.length,line.features.length)
   if(line.id==='italian-bowl'){
    // Count distinct edge sets on the approach, excluding the finish stop.
    const checks=ride.filter((f,i)=>i>0&&i<ride.stop*10-10&&f[12]>.25&&ride[i-1][12]<=.25)
    assert(checks.length<=9&&ride.flights.length>=10,'keep the drops without repeated braking')
    const bend=ride.filter(f=>f[8]<-8630&&f[8]>-8690)
    assert(ride.slice(860,970).every(f=>f[12]<=.18),'carve through the refuge approach')
    assert(bend.length>10&&bend.every(f=>f[12]<=.25),'carry speed around the final bend')
    assert.equal(ride.destination,'Chalet Refuge de Lognan')
    for(const frame of ride.slice(-200)){
     const [x,z]=frame.slice(7)
     assert(above(x,z,3)<h(x,z)+.45,'obstructed refuge approach')
    }
    for(const view of [ride,helmet]){
     const [x,,z,u,,v,,sx,sz]=view.at(-1)
     const range=Math.hypot(sx-6253.5,sz+8907.1)
     assert(range>15&&range<20)
     const dx=6253.5-x,dz=-8907.1-z
     assert(((u-x)*dx+(v-z)*dz)/Math.hypot(u-x,v-z)/Math.hypot(dx,dz)>.99)
    }
   }
   if(line.id==='pourrie'){
    const traverse=ride.filter(f=>f[7]>=-882&&f[7]<=-862&&f[8]>-6800)
    assert(traverse.length>10)
    for(const frame of traverse){
     const [x,z]=frame.slice(7)
     assert(z> -6765&&Math.hypot(h(x+1,z)-h(x-1,z),h(x,z+1)-h(x,z-1))<2.4,'above the snow apron')
    }
   }
   if(line.id==='pourrie-ridge'){
    const a=ride.flights.find(j=>j.x> -1220&&j.x< -1210)
    const b=ride.flights[ride.flights.indexOf(a)+1]
    assert(a&&b&&b.x> -1185&&b.x< -1175)
    let heading=a.yaw
    for(let i=Math.ceil((a.time+a.duration)*10);i<=Math.round(b.time*10);i++){
     const [x,z]=ride[i].slice(7),[u,v]=ride[i+1].slice(7)
     const next=Math.atan2(u-x,v-z)
     assert(Math.abs(next-heading)<.17&&h(u,v)<h(x,z),'sharp or uphill ridge turn')
     heading=next
    }
   }
   if(line.id==='pourrie-west'){
    const rock=ride.flights.find(j=>j.steep&&j.x> -1340&&j.x< -1332)
    assert(rock&&rock.peak>2.5)
    for(let k=1;k<80;k++){
     const dt=rock.duration*k/80,pose=ride.air(rock.time+dt)
     assert(pose.airborne&&Math.abs(pose.y-rock.y-dt*(rock.vy-4.905*dt))<.001)
    }
    const j=ride.jumps[3],touch=j.time+j.duration
    const lip=Math.round(j.time*10),check=lip-13
    assert(Math.abs(ride.slip[check])>.8&&ride[check][12]>.7&&ride[lip-2][12]===0)
    assert.equal(helmet[check][12],ride[check][12])
    assert(j.withGrab&&ride.slaps().includes(touch)&&ride.air(touch+.37).slap===1)
    const firm=ride.air(touch+.22)
    for(const preset of ['flurries','powder','storm']){
     selectSnow(preset)
     const soft=ride.air(touch+.22)
     assert(soft.impact<firm.impact&&soft.flex<firm.flex)
     assert(!ride.slaps().includes(touch)&&!ride.air(touch+.37).slapped)
    }
    selectSnow('firm')
    assert(ride.slaps().includes(touch))
    assert(!ride.crash(touch+.37)&&ride.air(touch+.9).slap===0)
   }
   for(const j of ride.flights){
    assert(!dropTumble(j),line.id+' unsafe flight at '+j.time)
    const start=Math.round(j.time*10)
    if(j.extra)assert(ride.slip.slice(start-12,start).some(v=>Math.abs(v)>.1))
    for(let k=0;k<j.duration*10;k++){
     const [x,z]=ride[start+k].slice(7)
     assert.equal(ride[start+k][12],0)
     assert.equal(ride.slip[start+k],0)
     assert(Math.hypot(x-j.x-k*.1*j.speed*Math.sin(j.yaw),z-j.z-k*.1*j.speed*Math.cos(j.yaw))<.001)
    }
   }
   const extras=ride.flights.filter(j=>!ride.jumps.includes(j))
   counts.push(extras.length)
   assert(extras.length>0)
   const finishAir=line.id==='pourrie-ridge'?extras.find(j=>Math.hypot(j.x+806,j.z+6742)<10):null
   if(line.id==='pourrie-ridge'){
    assert(finishAir&&ride.next.at(-1)[1]==='360 + grab')
    const {time,duration}=finishAir
    assert(Math.abs(ride.air(time+duration*.5).grab)>.9)
    const release=ride.air(time+duration-.05)
    assert(Math.abs(release.spin-2*Math.PI)<.001&&!release.grab)
   }
   assert.equal(ride.next.length,ride.jumps.length+Number(!!finishAir))
   for(const j of extras){
    const t=j.time+j.duration/2,i=Math.round(t*10)
    assert(ride.air(t).airborne&&ride.air(t).trick===(j===finishAir?'360':'straight'))
    assert.deepEqual(helmet[i].slice(7,9),ride[i].slice(7,9))
    const d=j.duration*j.speed
    const floor=h(j.x+d*Math.sin(j.yaw),j.z+d*Math.cos(j.yaw))
    assert(Math.abs(floor-j.y-j.duration*(j.vy-4.905*j.duration))<.001)
    assert.equal(!!ride.crash(j.time+j.duration+.3),!!dropTumble(j))
    const start={x:j.x,z:j.z,yaw:j.yaw,speed:j.speed*Math.hypot(1,j.grade),mountain:true}
    assert(freeRun(start,h,above)(1/120,{}).rider.air?.airborne)
    assert(!freeRun(start,h,()=>Infinity)(1/120,{}).rider.air?.airborne)
    for(const keys of [{brake:true},{jump:true}])assert(!freeRun(start,h,above)(1/120,keys).rider.air?.airborne)
   }
   assert.equal(helmet.length,ride.length)
   const judge=line.competition&&judgeRun(line.competition)
   let result
   for(let i=0;i<ride.length;i++){
    const t=i/10,crash=ride.crash(t),[x,z]=ride[i].slice(7)
    assert(ride[i].every(Number.isFinite)&&helmet[i].every(Number.isFinite))
    assert.equal(x,helmet[i][7]);assert.equal(z,helmet[i][8])
    assert(!crash,line.id+' fell at '+t)
    if(judge)result=judge({x,z,crash,air:ride.air(t),speed:12},t)
   }
   if(judge){
    assert(result.finished&&Number.isFinite(result.score))
    assert.deepEqual(ride.jumps.map(j=>ride.air(j.time+.2).trick),line.competition.skier.tricks.map(j=>j.trick))
   }
   if(line.id!=='pourrie')continue
   // Leave the gate without steering or pressing Jump. The opening
   // sidehill used to keep both skis glued to the rock band at 43 km/h.
   const [x,z,yaw,lean]=ride[0].slice(7),speed=Math.hypot(ride[1][7]-x,ride[1][8]-z)*10
   const start={...skiCheckpoint({x,z,yaw,lean,speed},h),mountain:true,gear:skis[line.competition.skier.skis]}
   for(const hz of [30,60,120]){
    const run=freeRun(start,h,above,h,()=>0)
    let peak=0,crossed=false
    for(let i=0;i<4*hz;i++){
     const {rider:r}=run(1/hz,{})
     if(r.air?.airborne){
      peak=Math.max(peak,r.air.y-h(r.x,r.z))
      if(Math.abs(r.speed*3.6-43)<1)crossed=true
     }
    }
    assert(crossed&&peak>1.5)
   }
  }
  console.log(line.id,'additional cliff jumps',counts)
 }
}

// Same drop, faster approach. Same speed, better aligned landing.
const testDrop=(drop,speed,impact=10)=>dropTumble({drop,speed,vy:0,duration:Math.sqrt(2*drop/9.81),impact})
assert(!testDrop(20,12))
assert(testDrop(20,26))
assert(!testDrop(20,26,6))
assert(!testDrop(8,26))
assert(testDrop(40,12,4))
for(const mode of [{},{mountain:true},{glacier:true}])for(const hz of [30,60,120]){
 const snow=(x,z)=>2000-14*Math.max(0,Math.min(1,z/4))
 const run=freeRun({...mode,x:0,z:-2,yaw:0,speed:14},snow)
 let air=false,rolled=false,recovered=false,prev=-2
 for(let i=0;i<hz*4.5;i++){
  const {rider:r}=run(1/hz,{})
  if(r.air?.airborne)air=true
  if(r.crash){
   assert(air&&r.crash.tumble&&r.z>prev&&r.speed>0)
   assert.deepEqual(run(0,{}).rider,r)
   rolled=true
  }else if(rolled){
   assert(r.speed>0&&r.z>prev)
   recovered=true
  }
  prev=r.z
 }
 assert(recovered)
}
console.log('Moving drop falls, recovery, both cameras and competition gates passed')

// Launch from the same ungroomed snow and cross a piste boundary in flight.
function touchdown(preset,base){
 selectSnow(preset)
 const s=freeRun({x:0,z:0,yaw:0,speed:14},()=>2000,undefined,undefined,(x,z)=>z>10?base:0)
 for(let i=0;i<150;i++){
  const r=s(1/60,{jump:i<30,push:true}).rider
  if(r.air?.after>=0)return r.air.impact
 }
 assert.fail('missing free-ski landing')
}
for(const preset of ['firm','flurries'])assert(touchdown(preset,1)>touchdown(preset,0))
for(const preset of ['powder','storm'])assert.equal(touchdown(preset,1),touchdown(preset,0))
assert(touchdown('storm',0)<touchdown('powder',0)&&touchdown('powder',0)<touchdown('flurries',0))
selectSnow('firm')
console.log('Landing surface and buried grooming passed')
