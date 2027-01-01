import * as T from 'three'
import {busFilms} from './skiBusPath.js'
import {busModel,busRoad} from './skiBusModels.js'
export {busFilms}
export {busProfile} from './skiBusPath.js'
const {sin,cos,hypot,max,min,abs,atan2,PI}=Math
const {lerp,clamp,smoothstep}=T.MathUtils
const decks=new WeakMap()

// Sample the road crown separately from each bank. Give the chassis a
// continuous grade across bridge gaps and steps in the two-metre survey.
export function busDeck(film,height,from=0,to=film.track.n){
 const {n,cx,cz,tx,tz,bx,bz,arc,pose}=film.track
 const deck=new Float32Array(n+1),tilt=new Float32Array(n+1)
 const side=new Float32Array(n+1),bed=new Float32Array(n+1)
 for(let i=from;i<=to;i++){
  const h=d=>height(cx[i]-tz[i]*d,cz[i]+tx[i]*d)
  const l=h(-2.2),c=h(0),r=h(2.2),s=clamp((r-l)/4.4,-.062,.062)
  side[i]=s
  deck[i]=max(c,min(c+.48,r-s*2.2),min(c+.48,l+s*2.2),h(-1.1)+s*1.1,h(1.1)-s*1.1)+.105
 }
 // At a bridge approach the DEM may crest halfway between two samples.
 // Lift both ends only by the missing clearance, preserving the grade.
 for(let i=from+1;i<=to;i++){
  const x=(cx[i-1]+cx[i])*.5,z=(cz[i-1]+cz[i])*.5
  const crown=(deck[i]+deck[i-1])*.5
  const rise=max(0,height(x,z)+.086-crown)
  deck[i]+=rise;deck[i-1]+=rise
 }
 for(const dir of [1,-1])for(let j=1;j<=to-from;j++){
  const i=dir===1?from+j:to-j
  deck[i]=max(deck[i],deck[i-dir]-.17*abs(arc[i]-arc[i-dir]))
 }
 for(let i=from;i<=to;i++){
  let h=0,r=0,w=0
  for(let j=-4;j<=4;j++){
   const k=clamp(i+j,from,to),v=5-abs(j)
   h+=deck[k]*v;r+=side[k]*v;w+=v
  }
  tilt[i]=r/w
  bed[i]=max(deck[i]-.024,h/w)
 }
 function laneHeight(i){
  return bed[i]+tilt[i]*((bz[i]-cz[i])*tx[i]-(bx[i]-cx[i])*tz[i])
 }
 function sample(t){
  const p=pose(t),i=min(n-1,p.at|0)
  const a=max(0,i-2),b=min(n,i+2),c=min(n,b+1)
  p.y=lerp(laneHeight(i),laneHeight(i+1),p.at-i)
  const pitch=(u,v)=>atan2(laneHeight(v)-laneHeight(u),arc[v]-arc[u])
  p.pitch=lerp(pitch(a,b),pitch(a+1,c),p.at-i)
  p.roll=lerp(tilt[i],tilt[i+1],p.at-i)
  return p
 }
 return {bed,tilt,sample,from,to}
}

// A tracking shot at the front door opens the trip. Ease behind the
// vehicle before traffic picks up, widening into the faster straights.
// The camera follows a longer wheelbase than the bus on hairpins.
export function busFlight(film,height,aspect=1.78,above=()=>-Infinity,protectEye){
 const deck=busDeck(film,height)
 decks.set(film,deck)
 const {n,cx,cz}=film.track
 const frames=[],floor=[],pull=clamp(.92/aspect,1,1.88)
 const last=film.duration*10
 for(let i=0;i<=last;i++){
  const t=i*.1,p=deck.sample(t),idx=Math.round(p.at)
  const start=1-smoothstep(t,2,12),finish=smoothstep(t,film.duration-13,film.duration-2)
  const fast=smoothstep(p.speed,3,14),end=start+finish
  const spread=6+Math.round(9*fast)
  const j=max(0,idx-spread),k=min(n,idx+spread)
  const dx=cx[k]-cx[j],dz=cz[k]-cz[j]
  const forward=atan2(dz,dx)
  const heading=forward+atan2(sin(p.head-forward),cos(p.head-forward))*end
  const angle=heading+lerp(PI-(.44+.28*sin(.093*t)),start?.801:1.961,end)
  const radius=(16+8*fast-end*(film.number==='5'?6:3))*pull
  const x=p.x+cos(angle)*radius,z=p.z+sin(angle)*radius
  const aim=p.y+1.4
  let y=aim+(6.4+5.6*fast+1.45*sin(t*.126)*(1-end)-4.25*end)*pull
  y=max(y,height(x,z)+3,above(x,z,3.35)+1.6)
  for(let s=2;s<10;s++){
   const r=s/10,X=lerp(p.x,x,r),Z=lerp(p.z,z,r)
   let h=height(X,Z)+.56
   if(r*radius>=5.6)h=max(h,above(X,Z,1.19)+.82)
   y=max(y,aim+(h-aim)/r)
  }
  floor.push(min(y,aim+69))
  frames.push([x,y,z,p.x,aim,p.z])
 }
 for(const dir of [1,-1])for(let j=1;j<=last;j++){
  const i=dir===1?j:last-j
  floor[i]=max(floor[i],floor[i-dir]-.89)
 }
 const result=frames.map((f,i)=>{
  const out=[0,0,0,0,0,0],weights=[0,0,0,0,0,0]
  for(let j=-13;j<=13;j++){
   const k=clamp(i+j,0,last)
   for(let q=0;q<6;q++){
    const w=max(0,(q===1?14:q<3?10:4)-abs(j))
    out[q]+=(q===1?floor[k]:frames[k][q])*w;weights[q]+=w
   }
  }
  for(let j=0;j<6;j++)out[j]/=weights[j]
  const [x,y,z,X,Y,Z]=out
  out[1]=max(y,height(x,z)+2.65,above(x,z,3.42)+1.8)
  if(protectEye&&i%3===0&&abs(x+240)<1300&&abs(z+3200)<1700){
   const eye=new T.Vector3(x,out[1],z)
   protectEye(eye,X,Y,Z)
   out[1]=max(out[1],eye.y)
  }
  return out
 })
 // Recheck the interpolated positions. A smoothed turn can cut inside
 // the original camera arc and meet the crown of a roadside spruce.
 for(const dir of [1,-1])for(let j=1;j<=last;j++){
  const i=dir===1?j:last-j
  result[i][1]=max(result[i][1],result[i-dir][1]-.86)
 }
 return result
}

// A single parked shuttle greets close-up visitors. Only the local apron
// and a short stretch of road are needed. Never leave a second bus in a
// ski, rail or shuttle film, or retain an old road after a survey changes.
const hubs=[[0,0],[0,7],[0,8],[1,0],[1,8],[1,14],[1,22],[2,0],[2,2],[2,5],[3,0],[3,6]]
export function skiBuses(scene,camera,u,extra,height){
 let bus,pavement,selected,hub,base
 function dispose(){
  if(!bus)return
  scene.remove(pavement.root,bus.root)
  pavement.dispose();bus.dispose()
  selected=pavement=bus=hub=undefined
 }
 function nearby(){
  const {x,y,z}=camera.position
  if(y>2020||x< -7460||x>6000||z>1680||z< -16400)return
  let best=520*520,site
  for(const key of hubs){
   const [id,j]=key,{bx,bz,calls}=busFilms[id].track,k=calls[j]
   const d=(x-bx[k])**2+(z-bz[k])**2
   if(d<best){best=d;site=key}
  }
  return site
 }
 function update(time,kind,t,view,frozen){
  const stop=kind?undefined:nearby()
  const film=stop?busFilms[stop[0]]:kind?busFilms.find(f=>f.kind===kind):undefined
  if(!film){dispose();return false}
  const k=stop&&film.track.calls[stop[1]]
  const current=stop&&height(film.track.cx[k],film.track.cz[k])
  if(selected!==film||stop!==hub||(stop?abs(current-base)>.24:pavement.deck!==decks.get(film))){
   dispose()
   selected=film;hub=stop;base=current
   const deck=stop?busDeck(film,height,max(0,k-100),min(film.track.n,k+100)):
    decks.get(film)??busDeck(film,height)
   if(!stop)decks.set(film,deck)
   bus=busModel(film,u,extra)
   pavement=busRoad(film,deck,height,u,extra,bus)
   scene.add(pavement.root,bus.root)
  }
  const p=pavement.deck.sample(stop?film.stages[stop[1]][0]+1.2:t)
  bus.place(p,stop?hypot(p.x-camera.position.x,p.y-camera.position.y,p.z-camera.position.z):0)
  pavement.show(p)
  return !stop
 }
 return {update,dispose}
}
