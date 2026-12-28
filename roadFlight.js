import * as T from 'three'
import {east,climb,deck} from './blanche.js'
import {borePoint} from './bore.js'
const {cos,sin,min,max,atan2}=Math
const {lerp,smoothstep}=T.MathUtils
const start=60
export const roadFilm={
 start,sectors:['houches'],
 kind:'blanche',slug:'route-blanche',title:'Route Blanche',sub:'Égratz to the Mont Blanc Tunnel',duration:510,
 stages:[[0,'Viaduc des Égratz'],[start,'Les Chavants'],[110,'Les Houches'],[174,'Les Bossons'],
 [230,'Chamonix'],[254,'Lacets de la N205'],[348,'Torrent de la Creuse'],[370,'Péage du Mont Blanc'],
 [389,'Tunnel du Mont Blanc'],[410,'Beneath the massif'],[497,'High point']]
}
const fork=east.length
function route(d){
 return d<fork?east.sample(d):climb.sample(d-fork)
}
// Slow for the switchbacks, then swing across the booths onto the
// centreline. The last chapter stops well before the French survey limit.
function distance(t){
 if(t<=230)return 620+(fork-1020)*t/230
 if(t<=250)return fork-400+20*(t-230)
 return fork+min(3120,25*(t-250))
}
function undergroundDistance(t){
 const s=t-394
 return 6*s+1.5*min(20,max(0,s))**2+60*max(0,s-20)-5.5*max(0,s-110)**2
}
export const roadProfile=Array.from({length:120},(_,i)=>{
 const t=i*roadFilm.duration/119
 const h=t<394?route(distance(t)).y:borePoint(undergroundDistance(t)).y
 return Math.round(31-(h-600)*.035)
})
export function roadFlight(height,aspect){
 const frames=[],floor=[]
 for(let i=0;i<=roadFilm.duration*10;i++){
  const t=i*.1,d=distance(t),p=route(d)
  const a=route(d-116),b=route(d+116)
  const heading=atan2(b.z-a.z,b.x-a.x)
  const ramp=smoothstep(t,227,247),arrive=smoothstep(t,352,375)
  const viaduct=1-smoothstep(t,14,34),pull=min(1.6,max(1,.85/aspect))
  const bearing=lerp(heading-.94*viaduct+.19*sin(t*.081),1.34+.31*sin(.043*t),ramp)
  const back=pull*lerp(98+92*viaduct,178,ramp)
  const target=max(p.y,height(p.x,p.z))+1
  let x=p.x-back*cos(bearing),z=p.z-back*sin(bearing)
  let y=target+pull*(62+58*viaduct+113*ramp+18*sin(t*.071))
  let X=p.x,Y=target,Z=p.z
  const settle=smoothstep(t,373,389)
  const dx=lerp(-836,-787,settle),dz=lerp(-767,-821,settle)
  x=lerp(x,dx,arrive);z=lerp(z,dz,arrive)
  y=lerp(y,deck+lerp(26,4.52,settle),arrive)
  X=lerp(X,lerp(-781,-757,settle),arrive)
  Y=lerp(Y,deck+3.7,arrive);Z=lerp(Z,lerp(-796,-821,settle),arrive)
  if(t>=389){
   const s=undergroundDistance(t),q=borePoint(max(0,s)),r=borePoint(max(0,s+12))
   x=q.x+min(0,s);z=q.z;y=q.y+4.52
   X=r.x+min(0,s+12);Z=r.z;Y=r.y+4.31
  }
  if(t<369){
   const lift=1-smoothstep(t,354,369)
   for(let j=4;j<=10;j++){
    const k=j/10,h=height(lerp(X,x,k),lerp(Z,z,k))
    y=max(y,Y+(h+lift*17-Y)/k)
   }
  }
  floor.push(y)
  frames.push([x,y,z,X,Y,Z])
 }
 for(const dir of [1,-1])for(let n=1;n<floor.length;n++){
  const i=dir===1?n:floor.length-1-n
  floor[i]=max(floor[i],floor[i-dir]-2.9)
 }
 return frames.map((f,i)=>f.map((_,k)=>{
  let sum=0,w=0
  const span=i<3670?(k<3?17:8):i<3900?9:2
  for(let j=-span;j<=span;j++){
   const n=max(0,min(i+j,frames.length-1)),weight=span+1-Math.abs(j)
   sum+=weight*(k===1?floor[n]:frames[n][k]);w+=weight
  }
  return sum/w
 }))
}
