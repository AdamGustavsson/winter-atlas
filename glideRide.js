import {ridgePass,wave,valleyOffset} from './ridgeLift.js'
import {wingAir} from './soaring.js'
import {MathUtils} from 'three'
import {route,field,arrival,landingPosition,run,S,L} from './flightPath.js'

const {sin,cos,tan,atan2,exp,hypot,max}=Math
const {clamp}=MathUtils
// Project onto the filmed line, including the three stretches skipped by
// the edit. The pointer looks ahead along the line but never steers.
const guides=Array.from({length:arrival-16+1},(_,i)=>route(16+i,()=>0).at)
function bearing(at,yaw){
 let best=Infinity,index=0,f=0
 for(let i=1;i<guides.length;i++){
  const a=guides[i-1],b=guides[i],dx=b.x-a.x,dz=b.z-a.z
  const u=clamp(((at.x-a.x)*dx+(at.z-a.z)*dz)/(dx*dx+dz*dz),0,1)
  const d=(at.x-a.x-u*dx)**2+(at.z-a.z-u*dz)**2
  if(d<best){best=d;index=i;f=u}
 }
 let goal=guides[index-1].clone().lerp(guides[index],f),ahead=85
 for(let i=index;i<guides.length;i++){
  const p=guides[i],d=hypot(p.x-goal.x,p.z-goal.z)
  if(d>ahead){goal.lerp(p,ahead/d);break}
  goal.copy(p);ahead-=d
 }
 return yaw-atan2(goal.x-at.x,goal.z-at.z)
}

export function glideRide(t,h,solid=()=>-Infinity,evening=false){
 // The cabin, inflation and walk-off have no flying wing to steer.
 if(t<16||t>=arrival)t=20
 const start=evening?ridgePass(t-64):route(t,h),{at}=start
 let {yaw,bank,seat}=start
 let gap=at.y-h(at.x,at.z),speed=t>=142?7.55:9.6,sink=t>=142?1.17:1.04
 let elapsed=0,carry=0,distance=0,ended='',flare=0,dive=0
 const airAt=wingAir(h,t)
 let vario=-sink,touchdown,landingTime
 // Fit the four footfalls to the clear ground ahead. The wing and
 // camera retain the approach heading, independent of the film route.
 function touch(){
  const length=run(171)
  let scale=1,prev=at.y
  for(let i=1;i<=16;i++){
   const d=length*i/16,x=at.x+d*sin(yaw),z=at.z+d*cos(yaw),y=h(x,z)
   if(solid(x,z,.65)>y+.45||Math.abs(y-prev)>.18){
    scale=Math.max(0,i-2)/16
    break
   }
   prev=y
  }
  touchdown={origin:at.clone(),yaw,scale,elapsed,bank,sink,speed,flare,dive,
   result:hypot(at.x-field[0],at.z-field[1])<70?'bouchet':'landed'}
  landingTime=arrival
  vario=0
 }
 function runOut(){
  elapsed+=dt
  const age=elapsed-touchdown.elapsed
  landingTime=arrival+age
  const p=landingPosition(touchdown,landingTime,h)
  at.copy(p.at)
  const settle=1-S(age,0,.52)
  bank=touchdown.bank*settle
  dive=touchdown.dive*settle
  flare=L(touchdown.flare,1,1-settle)
  sink=touchdown.sink*settle
  speed=L(2.12*touchdown.scale*(1-S(age,.62,1.99)),touchdown.speed,1-S(age,0,.32))
  if(age>=10.5-1e-8)ended=touchdown.result
 }
 const dt=1/120
 const follow=(a,b,k)=>L(a,b,1-exp(-k*dt))
 function integrate(turn,push,brake){
  // Lean into a coordinated turn. Flaring exchanges forward speed
  // for a brief reduction in descent, then settles back into a glide.
  const wind=airAt(at,yaw)
  // wingAir keeps its return value as filter state for the next step.
  const air=evening?wave(at,yaw):null
  bank=follow(bank,(.59*turn+wind.roll+(air?.roll??0))*S(gap,0,3),3.7)
  flare=follow(flare,brake,4.6)
  dive=follow(dive,push,2.7)
  const trim=L(7.9,9.6,S(gap,12,40))
  const before=speed
  speed=follow(speed,trim+4.4*dive-3.1*flare,1.35)
  yaw-=9.81*tan(bank)/speed*dt
  // A simplified U-shaped polar. Bank raises effective wing loading.
  // Exchange kinetic energy for height once, with losses on recovery.
  const load=1/cos(bank),equivalent=speed/Math.sqrt(load)
  const drag=.99+.038*(equivalent-8.45)**2
  const energy=(speed*speed-before*before)/(2*9.81*dt)
  const descent=drag*load**1.5+energy*(energy>0?.77:.52)
  sink=follow(sink,clamp(descent,-1.15,7.8),4.5)
  const climb=wind.vertical+(air?.lift??0)-sink
  vario=follow(vario,climb,1.8)
  const dx=(speed*sin(yaw)+wind.x)*dt,dz=(speed*cos(yaw)+wind.z)*dt
  const step=hypot(dx,dz),x=at.x+dx,z=at.z+dz,y=at.y+climb*dt
  if(x< -11240||x>12600||z< -17600||z>11700){ended='edge';return}
  const ground=h(x,z)
  if(solid(x,z,.65)>max(y,ground+.45)||ground>y+.3){ended='blocked';return}
  at.set(x,max(ground,y),z)
  gap=at.y-ground
  elapsed+=dt;distance+=step
  seat=follow(seat,S(gap,2,7),3.4)*S(gap,0,.8)
  if(!gap)touch()
 }
 return function advance(delta,keys={}){
  const turn=Number(!!keys.right)-Number(!!keys.left)
  const brake=Number(!!keys.brake),push=Number(!!keys.push&&!brake)
  carry+=clamp(delta,0,.2)
  while(!ended&&carry>=dt-1e-10){
   if(touchdown)runOut()
   else integrate(turn,push,brake)
   carry-=dt
  }
  return {free:true,at:at.clone(),yaw,bank,seat,speed,sink,vario,gap,elapsed,distance,ended,
   air:S(gap,0,1),d:touchdown?run(landingTime)*touchdown.scale:distance,flare,dive,time:t+elapsed,touchdown,landingTime,
   direction:bearing(evening?at.clone().sub(valleyOffset):at,yaw)}
 }
}
