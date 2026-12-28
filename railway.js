import {express,expressPose,stations} from './express.js'
import {expressCar} from './expressModels.js'
import * as T from 'three'
import {movingShadowLayer} from './shadows.js'
import {mountainMaterial} from './architecture.js'
import {tracks,bellevueWinter} from './montenversTrack.js'
import {coach,railSections} from './railwayModels.js'

const {min,max,sin,cos,hypot}=Math
const smooth=T.MathUtils.smoothstep
// Illustrated time-lapse journeys. The last three tramway chapters are
// an aerial survey of the empty upper line beyond the winter terminus.
export const railFilms=[
 {kind:'montenversTrain',slug:'train-du-montenvers',title:'Train du Montenvers',sub:'Chamonix to Montenvers',
  duration:270,from:156,to:5277,sectors:['brevent','montenvers'],
  stages:[[0,'Chamonix'],[44,'Les Planards'],[82,'Tunnel des Planards'],[109,'Tunnel du Grépon'],
   [141,'Les galeries'],[218,'Viaduc des Bois'],[232,'Viaduc du Montenvers'],[253,'Gare du Montenvers']],
  stops:[[0,156],[4,156],[260,5277],[270,5277]]},
 {kind:'montBlancTram',slug:'tramway-du-mont-blanc',title:'Tramway du Mont-Blanc',sub:'Winter train to Bellevue · Fly on to Nid d’Aigle',
  duration:360,from:25,to:bellevueWinter,sectors:['houches'],
  stages:[[0,'Towards Motivon'],[28,'Motivon'],[86,'Tête du Chêne'],[148,'Col de Voza'],[198,'Bellevue · Winter terminus'],
   [231,'Upper line · Aerial view'],[290,'Mont Lachat'],[337,'Nid d’Aigle']],
  stops:[[0,25],[32,680],[36,680],[154,3798],[160,3798],[211,bellevueWinter],[220,bellevueWinter],[356,8330],[360,8330]]},
 express
]
export function progressAt(film,time){
 for(let i=1;i<film.stops.length;i++){
  const [a,u]=film.stops[i-1],[b,v]=film.stops[i]
  if(time>b)continue
  const t=max(0,time-a),span=b-a,ramp=min(span/2,7)
  const s=t<ramp?t*t/(2*ramp):t>span-ramp?span-ramp-(span-t)**2/(2*ramp):t-ramp/2
  return u+(v-u)*s/(span-ramp)
 }
 return film.stops.at(-1)[1]
}
export function railProfile(film){
 const {sample}=tracks[railFilms.indexOf(film)]
 const heights=Array.from({length:120},(_,i)=>sample(progressAt(film,i*film.duration/119)).y)
 const lo=min(...heights),hi=max(...heights)
 return heights.map(h=>Math.round(31-28*(h-lo)/(hi-lo)))
}
// Aerial tracking camera. The heading spans a whole train instead of a
// single rail joint. Smooth the clearance envelope in both time directions
// so even the rock above a bore enters and leaves the shot gradually.
export function railFlight(film,height,aspect=1.78,above=()=>-Infinity){
 const index=railFilms.indexOf(film),{sample}=tracks[index],frames=[],floor=[]
 for(let i=0;i<=film.duration*10;i++){
  const t=i*.1,d=progressAt(film,t),p=sample(d)
  const valley=film===express,span=valley?67:32
  const u=sample(d-span),v=sample(d+span),a=Math.atan2(v.z-u.z,v.x-u.x)
  const start=1-smooth(t,2,16),finish=smooth(t,film.duration-25,film.duration-6)
  const bridge=index?0:smooth(d,4390,4560)*(1-smooth(d,4920,5080))
  const pass=index===1?smooth(d,3280,3660)*(1-smooth(d,3920,4180))+smooth(d,4570,4830)*(1-smooth(d,4950,5200)):0
  const pull=max(1,min(1.6,.79/aspect))
  const arrival=index?0:smooth(d,5150,5270)
  const open=index===1?smooth(d,2240,2650)*(1-smooth(d,3150,3650)):0
  const highLine=index===1?smooth(d,5280,5560):0
  // Ease out alongside the train at the valley platforms. The camera
  // looks over the pass during the long crossing beneath Les Montets.
  const stop=valley&&stations.find(([s])=>Math.abs(d-s)<320)
  const station=stop?1-smooth(Math.abs(d-stop[0]),15,320):0
  const summit=valley?smooth(d,17890,18600)*(1-smooth(d,19400,20200)):0
  const side=valley?T.MathUtils.lerp(.18+.21*sin(t*.06)+summit*.53,stop?stop[5]:0,station):(index?-1:1)*(.11+.18*sin(.087*t)+bridge*1.17+pass*.98+open*.83+highLine*.61+start*(index?0:.86))
  const back=valley?(53-11*station+summit*155)*pull:(42-8*start-7*finish+bridge*19+highLine*21)*pull
  let x=p.x-back*cos(a+side),z=p.z-back*sin(a+side)
  const high=valley?34-19*station+3*sin(.067*t)+summit*142:30+sin(.13*t)*6-(index?0:19)*start-11*finish-22*pass-21*bridge-19*open
  const target=max(p.y+1.79,height(p.x,p.z)+1.4)
  // Pull away from the long Grépon bore for a valley panorama. Hide
  // the change of heading inside the rock, then regain the outbound train.
  const bore=index?0:smooth(d,2050,2290)*(1-smooth(d,2600,2830))
  const ridge=index?0:smooth(d,1660,1770)*(1-smooth(d,1840,1950))
  if(bore){
   const f=smooth(d,2050,2830)
   x=T.MathUtils.lerp(x,1250+400*f,bore)
   z=T.MathUtils.lerp(z,-3210,bore)
  }
  if(arrival){
   x=T.MathUtils.lerp(x,3434-15.65*pull,arrival)
   z=T.MathUtils.lerp(z,-4430-32.41*pull,arrival)
  }
  const nid=index===1?smooth(d,8090,8330):0
  if(nid){
   x=T.MathUtils.lerp(x,-5299-55.6*pull,nid)
   z=T.MathUtils.lerp(z,4400+37.1*pull,nid)
  }
  const y=target+high*pull+ridge*17+bore*162
  const frame=[x,y,z,p.x,target,p.z]
  if(arrival){
   frame[3]=T.MathUtils.lerp(p.x,3434,arrival)
   frame[4]=T.MathUtils.lerp(target,1916.7,arrival)
   frame[5]=T.MathUtils.lerp(p.z,-4430,arrival)
  }
  if(nid){
   frame[3]=T.MathUtils.lerp(p.x,-5299,nid)
   frame[4]=T.MathUtils.lerp(target,2415,nid)
   frame[5]=T.MathUtils.lerp(p.z,4400,nid)
  }
  // Rise over the crowns instead of cutting a hole through the forest.
  // Allow nearer branches to pass in front of the train on a bend.
  let clear=max(y,height(x,z)+12,above(x,z,3.8)+4)
  for(let j=1;j<12;j++){
   const k=j/12
   const X=p.x+(x-p.x)*k,Z=p.z+(z-p.z)*k
   const h=height(X,Z)
   clear=max(clear,target+(h+.55-target)/k)
   if(k>=(valley?.32:.5))clear=max(clear,target+(above(X,Z,2.4)+1.4-target)/k)
  }
  // Finish looking through the canopy, just above the wire.
  if(arrival)clear=T.MathUtils.lerp(clear,1916.7+6.65*pull,arrival)
  if(nid)clear=T.MathUtils.lerp(clear,2415+13*pull,nid)
  floor.push(min(clear,target+320))
  frames.push(frame)
 }
 const clamp=i=>max(0,min(i,frames.length-1))
 for(const step of [1,-1]){
  for(let j=1;j<floor.length;j++){
   const i=step>0?j:floor.length-1-j
   floor[i]=max(floor[i],floor[i-step]-1.87)
  }
 }
 return frames.map((f,i)=>{
  const out=[]
  for(let k=0;k<6;k++){
   let total=0,weight=0
   const n=k===1||k===4?10:k<3?7:2
   for(let j=-n;j<=n;j++){
    const q=clamp(i+j),w=n+1-Math.abs(j)
    total+=w*(k===1?floor[q]:frames[q][k]);weight+=w
   }
   out.push(total/weight)
  }
  if(film===express){
   // Lift the view towards the skyline while the train is underground.
   const horizon=smooth(i/10,592,606)*(1-smooth(i/10,626,639))
   out[4]=T.MathUtils.lerp(out[4],out[1]-.23*hypot(out[0]-out[3],out[2]-out[5]),horizon)
  }
  return out
 })
}
export function carPose(track,d,sign){
 const mid=d+sign*8.83
 const a=track.sample(mid-sign*5.45),b=track.sample(mid+sign*5.45)
 const x=b.x-a.x,z=b.z-a.z
 return [(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,-Math.atan2(z,x),Math.atan2(b.y-a.y,hypot(x,z))]
}
export function railway(scene,camera,u,extra){
 const labels=[]
 const sections=railSections().map(({draw,x,y,z})=>({g:draw(labels),x,y,z}))
 const cars=tracks.map((_,i)=>i===2?[1,0,-1].map(s=>expressCar(labels,s)):[coach(labels,i,false),coach(labels,i,true)])
 const mat=mountainMaterial(labels,u,extra)
 function mesh(g,moving){
  const m=new T.Mesh(g,mat)
  m.layers.enable(moving?movingShadowLayer:1)
  m.visible=false;scene.add(m)
  return m
 }
 for(const s of sections){
  s.mesh=mesh(s.g,false)
  s.mesh.position.set(s.x,s.y,s.z)
 }
 const trains=cars.map(pair=>pair.map(g=>mesh(g,true)))
 const rail=tracks.map(()=>({pace:0}))
 function update(time,kind,t,view,frozen){
  let awake=false
  for(const {mesh,g} of sections){
   const d=camera.position.distanceTo(mesh.position)-g.boundingSphere.radius
   mesh.visible=d<2600
   g.setDrawRange(0,g.userData.counts[d<210?2:d<720?1:0])
  }
  for(const [i,track] of tracks.entries()){
   const film=railFilms[i],{to,from}=film
   // Idle traffic shuttles at rack-rail speed. At a selected station the
   // consist waits for the visitor to start the journey.
   const run=(to-from)/4.7,cycle=(time+18)%(run*2+120)
   const valley=film===express,clock=(time*.39)%(2*film.duration)
   const local=clock>film.duration?2*film.duration-clock:clock
   const viaduct=!i&&view==='viaduc-du-montenvers'
   const end=valley&&view==='gare-de-vallorcine'
   const park=end||view===film.slug||!i&&view==='gare-du-montenvers'||viaduct
   const d=kind===film.kind?min(to,progressAt(film,t)):
    valley?end?to:park||frozen?from:progressAt(film,local):
    viaduct?4855:!i&&view===film.slug?from:park||frozen?to:
    to-4.7*max(0,min(cycle-60,run,run*2+120-cycle))
   const pace=kind===film.kind?
    min(1,(min(to,progressAt(film,t+.15))-min(to,progressAt(film,t-.15)))/6):
    park||frozen||d===to||d===from?0:valley?min(1,(progressAt(film,local+.15)-progressAt(film,local-.15))/10):.91
   const {x,y,z,type}=track.sample(d)
   Object.assign(rail[i],{x,y,z,pace,valley,tunnel:type<0})
   for(const [j,m] of trains[i].entries()){
    const [x,y,z,yaw,pitch]=valley?expressPose(track,d,1-j):carPose(track,d,j?-1:1)
    m.position.set(x,y,z);m.rotation.set(0,yaw,pitch,'YXZ')
    const range=m.position.distanceTo(camera.position)
    m.visible=range<3000
    m.geometry.setDrawRange(0,m.geometry.userData.counts[range<230?2:range<950?1:0])
    awake ||= !park&&!frozen&&range<1600
   }
  }
  return awake
 }
 return {update,rail}
}
