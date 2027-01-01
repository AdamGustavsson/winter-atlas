import {reaction} from '../conversation.js'
import {wrap} from '../kickturn.js'
import {gate,requin,requinStop,terracePoint,terraceFloor} from '../requin.js'
import {classicSkiLine} from '../glacier.js'
import {checkGlacierOrder} from './glacier-order.mjs'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import * as T from 'three'
import {tourers,puiseux} from '../tourers.js'
import {planeHeight} from '../terrain.js'
import {skier} from '../skier.js'
import {tourPose} from '../motion.js'
import {outing} from '../outing.js'
import {planStation,planApron} from '../station.js'
import {approach,closeViews,detailFrame} from '../close.js'
import {fieldOfView} from '../liftView.js'
const read=f=>JSON.parse(readFileSync(new URL('../dist/'+f+'.json',import.meta.url)))
const source=execFileSync('python3',['-c',`import check,sys,numpy as np
from PIL import Image
for key in ['line','hut','midi','summit','micro','ice','face','alps']:
 a=check.height(key)
 sys.stdout.buffer.write(np.array([len(a)],dtype='<f4').tobytes()+a.astype('<f4').tobytes())
sys.stdout.buffer.write(np.asarray(Image.open(check.dist/'survey.jpg'),dtype='uint8').tobytes())`],{cwd:new URL('.',import.meta.url),maxBuffer:180e6})
let start=0
const grids=[['line',470,-1670,840/1536],['hut',-660,2924,.5],['midi',1111,1299,.5],['summit',-586,6250,.5],['micro',4300,776,.5],['ice',3900,100,1],['face',300,-830,1.5],['alps',-11000,-11600,8]].map(([key,x,z,s])=>{
 const n=source.readFloatLE(start),a=new Float32Array(source.buffer,source.byteOffset+start+4,n*n)
 if(key==='line'){
  const bytes=new Uint8Array(n*n*4)
  for(let i=0;i<a.length;i++){
   const h=Math.round(a[i]*10)
   bytes[4*i]=h>>8;bytes[4*i+1]=h&255
  }
  planApron(bytes,n)
  for(let i=0;i<a.length;i++)a[i]=(256*bytes[i*4]+bytes[i*4+1])*.1
 }
 start+=4+4*n*n
 return {key,x,z,s,n,a}
})
function sample(a,n,x,z){
 const k=n*Math.floor(z)+Math.floor(x),u=x%1,v=z%1
 return (a[k]*(1-u)+a[k+1]*u)*(1-v)+(a[k+n]*(1-u)+a[k+n+1]*u)*v
}
const residual=source.subarray(start)
function height(x,z){return terraceFloor(x,z,terrain(x,z))}
function terrain(x,z){
 let inset,alpha=0
 for(const g of grids){
  const u=(x-g.x)/g.s,v=(z-g.z)/g.s,d=Math.min(u,v,g.n-1-u,g.n-1-v)
  if(d<0)continue
  let y=sample(g.a,g.n,u,v)
  if(g.s===8&&x>=-2048&&x<6142&&z>=-5376&&z<6910)y+=(sample(residual,4096,(x+2048)/2,(z+5376)/2)-128)/13
  if(g.s<2&&!['micro','ice'].includes(g.key)&&d<g.n*.0664){
   inset=y;alpha=T.MathUtils.smoothstep(d,0,g.n*(g.key==='face'?.03:.0664));continue
  }
  return alpha?T.MathUtils.lerp(y,inset,alpha):y
 }
 return 1000
}
const mulets=read('mulets-track'),classic=read('lines')['Vallée Blanche classique'],periades=read('periades')
const back=p=>({points:p.points.slice().reverse(),kind:'foot'})
const mountain=[...mulets.flatMap((p,i)=>i<mulets.length-1&&p.mode==='foot'?[{points:p.points,kind:'foot'},{...back(p),night:[-563,3021]}]:[{points:p.points,kind:p.mode==='link'?undefined:p.mode}]),back(mulets.at(-1)),{points:read('mulets-down')}]
const pieces=[{points:classic.slice(0,26),kind:'foot',step:.5},{points:classicSkiLine(classic,periades.enter+1)},{points:periades.glacier},...puiseux(periades.crossing),{points:periades.descent},{points:classic.slice(periades.rejoin)}]
const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:any,apply:()=>any,set:()=>true})
globalThis.document={createElement:()=>any}
const u={mode:{value:new T.Vector3(1,0,0)},grain:{value:null},reach:{value:1},time:{value:0}}
const moyen=read('lines')['Moyen Envers du Plan']
// Keep both glacier lines in frame and on the visible side of the ridge.
for(const [route,points] of [['Vallée Blanche classique',classic],['Moyen Envers du Plan',moyen]]){
 const index=closeViews.findIndex(([name])=>name===route)
 for(const [w,h] of [[390,844],[602,684],[1024,768],[1280,800],[1920,1080]]){
  const [x,y,z,d,a,e]=detailFrame(index,w/h)
  const camera=new T.PerspectiveCamera(fieldOfView(w,h),w/h,1,40000)
  camera.position.set(x+Math.sin(a)*Math.cos(e)*d,y+Math.sin(e)*d,z-Math.cos(a)*Math.cos(e)*d)
  camera.lookAt(x,y,z)
  camera.updateMatrixWorld()
  for(const [u,v] of points){
   const p=new T.Vector3(u,height(u,v)+1.2,v)
   const q=p.clone().project(camera)
   assert(Math.abs(q.x)<.88&&q.y>-.57&&q.y<.82,route+' framing '+[w,h,u,v,q.x,q.y])
   const ray=camera.position.clone().sub(p)
   for(let t=.002;t<.55;t+=.004){
    assert(p.y+t*ray.y>height(u+t*ray.x,v+t*ray.z),route+' hidden '+[w,h,u,v])
   }
  }
 }
}
const nearest=([x,z])=>classic.reduce((k,p,i)=>Math.hypot(p[0]-x,p[1]-z)<Math.hypot(classic[k][0]-x,classic[k][1]-z)?i:k,0)
const envers=[pieces[0],{points:[...classic.slice(25,nearest(moyen[0])+1),...moyen]},{points:classic.slice(nearest(moyen.at(-1)))}]
const crowd=tourers({scene:new T.Scene(),camera:new T.PerspectiveCamera(),u,extra:{},air:'',height,lane:()=>0,drift:()=>0,solid:()=>-Infinity,still:{matches:false},routes:[{ids:[0],glacier:true,pieces:[pieces[0],...requinStop(classic)]},{ids:[3],glacier:true,pieces:mountain},{ids:[6],glacier:true,pieces},{ids:[1],glacier:true,pieces:envers}],draw(){}})
// Check the animated lines after terrain fitting, including lateral turns.
// Both itineraries pass the same rock face before the Périades junction.
function checkTraverse(trip){
 for(const member of [0,1,2]){
  let crossed=false,above=false,low=Infinity
  for(let t=0;t<trip.duration;t+=.1){
   const {x,z}=trip.at(t,{},member)
   if(x>4794)break
   if(x>4510&&z<1000){
    assert(Math.hypot(x-4642.3,z-906.4)>7,'skier on the exposed rib below Le Requin at '+t)
    if(Math.abs(x-4642)<1&&z<899&&z>880)above=true
    continue
   }
   assert(Math.hypot(x-4240,z-1187)>100,'skier approached the cliff at '+t)
   if(x<4235||z>1327)continue
   if(Math.abs(z-1187)<2&&x>4380)crossed=true
   const y=height(x,z)
   low=Math.min(low,y)
   assert(y-low<6,'skier climbing the rock band at '+t)
  }
  assert(crossed&&above,'skier missed a snow shoulder')
 }
}
{
 const trip=crowd.depart(0,12345)
 checkGlacierOrder(trip)
 checkTraverse(trip)
 const actor=skier({scene:new T.Scene(),u,extra:{},air:'',snow:height})
 const index=trip.chapters.findIndex(([,kind,name])=>kind==='rest'&&name==='requin')
 assert(index>0)
 const rest=trip.chapters[index][0]
 assert.deepEqual(trip.chapters.slice(index-1,index+3).map(c=>c[1]),['boot','rest','boot','ski'])
 // All four shots clear the terrace with the same cast and a lit
 // cigarette only on the guide. Check both aspect ratios across cuts.
 for(const aspect of [.46,1.6]){
  const film=outing(trip,{view:'follow',height})
  for(let i=0;i<180;i++){
   const {rider,shot}=film.frame(rest+4+i*.1,aspect)
   const {roles,who}=rider.scene
   assert.equal(roles[who],['guide','her','him','guide'][Math.floor(i/45)])
   assert(shot[1]-height(shot[0],shot[2])>1)
   for(const k of [0,1,2])assert.equal(reaction(rider.scene,k).smoking,k===0)
  }
  assert(!film.frame(rest+22,aspect).rider.scene)
 }
 // Stay high on skis right up to the final bank. Check fitted positions
 // and the pace that drives the pole stroke, including the two companions.
 const walk=trip.chapters[index-1][0]
 const uphill=trip.at(walk+1).stretch
 assert(uphill.L<75&&uphill.time<240,'long boot approach to Requin')
 const [x,z]=[uphill.xs[0],uphill.zs[0]]
 assert(requin.deck-height(x,z)<12,'skis left too far below the deck')
 for(const member of [0,1,2]){
  let push=0,glide=0
  for(let t=trip.chapters[index-2][0];t<walk;t+=.25){
   const o=trip.at(t,{},member)
   if(o.kind!=='ski'||o.pause||o.stretch.L-o.d>420||o.left<8)continue
   assert(height(o.x,o.z)>requin.deck-13,'lost the high traverse')
   if(o.speed<3.2&&Math.abs(o.lean)<.13)push+=.25
   if(o.speed>4.2)glide+=.25
  }
  assert(push>15&&glide>10,'missing glide or double-pole section')
 }
 // Cross the ramp on both walks. Check all three routes before and
 // after spreading out along the bench.
 for(const member of [0,1,2]){
  const passes=new Set(),c=Math.cos(requin.angle),s=Math.sin(requin.angle)
  for(let t=rest-145;t<rest+180;t+=.1){
   const {x,z,kind}=trip.at(t,{},member)
   if(kind!=='boot')continue
   const u=c*(x-requin.x)+s*(z-requin.z),v=c*(z-requin.z)-s*(x-requin.x)
   if(u<gate.edge-gate.length||u>gate.edge)continue
   assert(Math.abs(v-gate.center)<gate.halfWidth-.4,'boot path missed terrace gate')
   passes.add(t<rest?'up':'down')
  }
  assert.equal(passes.size,2)
 }
 // The final portrait cuts back at +22. Hold the wide shot briefly,
 // then get up in sequence and clear the common path onto the ramp.
 const leave=trip.chapters[index+1][0]
 assert(leave-rest<47)
 for(let k=0;k<3;k++){
  const rise=rest+26+4*k
  const pose=tourPose(trip.at(rise,{},k))
  assert(pose.sit>0&&pose.sit<1,'missed the rise from the bench')
  assert.equal(tourPose(trip.at(rise+2,{},k)).sit,0)
  assert.equal(trip.at(leave+.1,{},k).kind,'boot')
 }
 for(let t=rest+22;t<leave+32;t+=.1){
  const trio=[0,1,2].map(k=>trip.at(t,{},k))
  for(let i=0;i<3;i++)for(let j=0;j<i;j++)
   assert(Math.hypot(trio[i].x-trio[j].x,trio[i].z-trio[j].z)>1.2,'crowded terrace exit')
 }
 for(const t of [rest,rest+24.5,rest+12]){
  for(const k of [0,1,2]){
   const o=trip.at(t,{},k),[x,z]=terracePoint([-1.55,1.55,0][k],requin.bench+.42)
   assert(o.rest&&o.pause.bench&&tourPose(o).sit===1)
   assert(Math.hypot(o.x-x,o.z-z)<.001)
   assert.equal(height(o.x,o.z),requin.deck)
   assert(Math.abs(wrap(o.yaw+requin.angle))<.001)
   actor.update({x,z,yaw:o.yaw,gaze:o.yaw,lean:0,tour:tourPose(o)},new T.Vector3(),1,t)
   const hip=new T.Vector3().setFromMatrixPosition(actor.parts.hips.matrix).add(actor.group.position)
   const [seatX,seatZ]=terracePoint([-1.55,1.55,0][k],requin.bench)
   assert(Math.hypot(hip.x-seatX,hip.z-seatZ)<.08,'hips off bench')
   assert(Math.abs(hip.y-requin.deck-.585)<.02,'seat contact')

  }
  for(const view of ['follow','ski']){
   const {shot,activity}=outing(trip,{view,height}).frame(t)
   assert.equal(activity,'requin')
   assert(shot[1]>height(shot[0],shot[2])+1.1)
  }
 }
}
// Follow the full descent, including the shared return. Check all three
// lines and the rider handed to Free skiing from either camera.
{
 const trip=crowd.depart(1,12345)
 const film=outing(trip,{view:'follow',height})
 for(let member=0;member<3;member++){
  let airborne=false,first
  const counts={straight:0,grab:0,tweak:0}
  for(let t=0;t<trip.duration;t+=.1){
   const {air,stretch,kind,d}=trip.at(t,{},member)
   if(member===0)assert.equal(air,null,'Guide left the line at '+t)
   if(air){
    assert.equal(kind,'ski')
    assert(!air.spin&&!air.flip&&!air.pivot&&!air.press)
    assert(Object.hasOwn(counts,air.trick))
    const i=Math.round(d/stretch.step)
    assert(!stretch.open[i]&&!stretch.narrow?.[i])
    if(air.airborne&&!airborne){
     counts[air.trick]++
     first??=t
    }
   }
   airborne=air?.airborne
  }
  if(member!==0)assert(first!=null)
  if(member===2)for(const view of ['follow','ski']){
   film.view=view
   const {rider}=film.frame(first)
   assert(rider.glacier&&rider.air.airborne)
   assert.equal(rider.air.trick,trip.at(first).air.trick)
  }
  console.log('Moyen Envers',member,counts,'first air',first?.toFixed(1)??'none')
 }
 // Replay the rolls and the ice survey boundary on the first descent.
 // An eye below the renderer's clearance gets pushed up in one frame,
 // even if the original shot had a smooth pitch.
 const start=trip.chapters.find(([,kind])=>kind==='ski')[0]
 for(const fps of [30,60]){
  const chase=outing(trip,{view:'follow',height})
  const acceleration=[]
  let lastPitch,lastRate
  for(let i=0;i<300*fps;i++){
   const t=start+i/fps
   const {shot:[x,y,z,X,Y,Z],rider}=chase.frame(t)
   const pitch=Math.atan2(y-Y,Math.hypot(X-x,Z-z))
   const rate=(pitch-lastPitch)*fps
   if(i>2*fps){
    assert(y-height(x,z)>=2.4,'Abrupt camera lift at '+t)
    const feet=rider.air?.y??rider.deck??height(rider.x,rider.z)
    const centre=Math.atan2(y-feet-.95,Math.hypot(x-rider.x,z-rider.z))
    assert(Math.abs(centre-pitch)<.25,'Lost framing at '+t)
    acceleration.push(Math.abs(rate-lastRate)*fps)
   }
   lastPitch=pitch;lastRate=rate
  }
  acceleration.sort((a,b)=>a-b)
  const p99=acceleration[Math.floor(acceleration.length*.99)]
  assert(p99<1.6,'Follow pitch acceleration '+p99+' rad/s² at '+fps+' fps')
  console.log('Moyen Envers follow',fps,'fps, p99 pitch acceleration',p99.toFixed(2),'rad/s²')
 }
 crowd.arrive()
}
const startView=[2460,2870,1000,11300,-.18,.388],endView=detailFrame(11,1.54)
const travel=approach(startView,endView,height)
for(let i=0;i<=2000;i++){
 const [x,y,z,d,a,e]=travel(i/2000)
 const floor=height(x+Math.sin(a)*Math.cos(e)*d,z-Math.cos(a)*Math.cos(e)*d)
 assert.ok(y+Math.sin(e)*d-floor>2.4,'Corniches eye below surface at '+i/2000)
}
const solid=planStation(()=>-Infinity)
// A clear eye alone can still leave the whole frame facing rock. At
// the Grands Mulets step, sample the valley beside the climber in the
// follow shot and the central field in the climber's own view.
function checkVista([x,y,z,X,Y,Z],angles,time){
 const yaw=Math.atan2(X-x,Z-z),slope=(Y-y)/Math.hypot(X-x,Z-z)
 for(const a of angles)for(let d=1;d<=24;d++){
  const gap=y+slope*d-height(x+d*Math.sin(yaw+a),z+d*Math.cos(yaw+a))
  assert.ok(gap>.5,'Rock filling the view at '+time+' (angle '+a+', distance '+d+')')
 }
}
// Include the actual articulated body and pack. A clear camera can
// otherwise hide a hand, a knee or a ski embedded in the steep face.
const actors=[false,true].map(woman=>({woman,actor:skier({scene:new T.Scene(),u,extra:{},air:'',snow:height})}))
let lowest=Infinity,highest=0
function checkClimber({shot,rider},time,{actor,woman}){
 actor.update({...rider,woman,harness:true},new T.Vector3(...shot),1,time)
 actor.group.updateMatrixWorld(true)
 const point=new T.Vector3()
 let contact=Infinity
 for(const [name,part] of Object.entries(actor.parts)){
  if(!part.visible)continue
  const attr=part.geometry.attributes.position
  let gap=Infinity,mesh=Infinity
  for(let i=0;i<attr.count;i++){
   point.fromBufferAttribute(attr,i).applyMatrix4(part.matrixWorld)
   gap=Math.min(gap,point.y-height(point.x,point.z))
   mesh=Math.min(mesh,point.y-planeHeight(point.x,point.z,25/64,height))
  }
  const contactPart=/^(boot|pole)/.test(name)
  if(!contactPart)assert.ok(gap>0,name+' entered the wall by '+(-gap)+' m vertically at '+time)
  assert.ok(mesh>(contactPart?-.04:0),name+' entered a rock triangle by '+(-mesh)+' m vertically at '+time)
  if(name.startsWith('boot'))contact=Math.min(contact,mesh)
 }
 lowest=Math.min(lowest,contact);highest=Math.max(highest,contact)
 assert.ok(contact<.09,'Both feet off rock at '+time)
}
for(const id of [3,6]){
 const trip=crowd.depart(id,12345,false)
 checkGlacierOrder(trip)
 if(id===6)checkTraverse(trip)
 const hutStep=id===3&&trip.chapters.find(([,k])=>k==='boot')[0]
 for(const [t,k,activity] of trip.chapters){
  if(k==='rest'){
   const beforeRope=trip.chapters.find(([at])=>at>t)?.[1]==='rope'
   for(const member of [0,1,2]){
    const o=trip.at(t+25,{},member),tour=tourPose(o)
    // The Périades lookout above the rappel faces up a steep snowbank.
    // The lead skier has room to sit, the second companion is on a lip.
    if(id===6&&beforeRope)assert.equal(tour.sit,member===2?1:0)
    if(!tour.sit)continue
    const down=height(o.x,o.z)-height(o.x+Math.sin(o.yaw),o.z+Math.cos(o.yaw))
    assert.ok(down>0,'seated uphill at '+t)
    const {actor}=actors[0]
    actor.update({x:o.x,z:o.z,yaw:o.yaw,gaze:o.yaw,lean:0,tour},new T.Vector3(),1,t)
    const point=name=>new T.Vector3().setFromMatrixPosition(actor.parts[name].matrix).add(actor.group.position)
    const hip=point('hips'),bed=height(hip.x,hip.z)
    assert.ok(hip.y-bed>.14&&hip.y-bed<.2,'seat lost snow contact')
    for(const k of [-1,1]){
     const boot=point('boot'+k)
     assert.ok(height(boot.x,boot.z)<bed,'boot uphill of seat')
    }
   }
  }
  if(t===0&&id===6)assert.equal(activity,'downhill')
  if(t>0&&k!=='boot'&&k!=='rope'&&!(id===6&&t>22000&&t<23100))continue
  const follow=outing(trip,{view:'follow',height,solid}),pov=outing(trip,{view:'ski',height,solid})
  let floorGap=Infinity,partyGap=Infinity
  if(t===hutStep)for(const lens of [follow,pov])lens.frame(trip.chapters.findLast(([at,kind])=>at<t&&kind==='kick')[0])
  for(let j=0;j<=140;j++){
   const time=t+j/10,o=trip.at(time),frame=follow.frame(time),chase=frame.shot,own=pov.frame(time).shot
   const [x,y,z]=chase,[u,v,w]=own
   if(t===hutStep){
    if(j%5===0)for(const model of actors)checkClimber(frame,time,model)
    checkVista(chase,[.2,.35,.5],time)
    checkVista(own,[-.5,0,.5],time)
   }
   assert.ok([x,y,z,u,v,w].every(Number.isFinite))
   if(id===3&&t===0)assert.ok(solid(x,z,.35)<y,'Plan de l’Aiguille station intrusion at '+time)
   floorGap=Math.min(floorGap,y-height(x,z),v-height(u,w))
   for(let member=0;member<2;member++){
    const friend=trip.at(time,{},member)
    partyGap=Math.min(partyGap,Math.hypot(friend.x-o.x,friend.z-o.z))
   }
  }
  console.log(id,k,Math.floor(t),'eye clearance',floorGap.toFixed(2),'party gap',partyGap.toFixed(2))
  assert.ok(floorGap>.5,'Terrain clearance at '+t)
  if(t>1000&&k==='boot'&&t<17100&&id===6)assert.ok(partyGap>3)
  if(k==='rope')assert.ok(partyGap>10)
 }
 crowd.arrive()
}
console.log('Hut boot contact on both climbers, vertical metres',lowest,highest)
