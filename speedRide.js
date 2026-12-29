import {wingAir} from './soaring.js'
import {MathUtils} from 'three'
import {flying,track,skiing,landingDuration,stopTime} from './speedPath.js'

const {clamp,smoothstep:S,lerp}=MathUtils
const {abs,atan,atan2,cos,exp,hypot,max,min,sin,tan}=Math

// The line only drives the small course arrow. Never use it to turn,
// accelerate, lift or land the player.
const finish=skiing.at(-1)[1]
const guides=Array.from({length:Math.ceil(finish/40)+1},(_,i)=>track(i*40))
function bearing(at,yaw){
 let nearest=0,best=Infinity
 for(const [i,p] of guides.entries()){
  const d=(p.x-at.x)**2+(p.z-at.z)**2
  if(d<best){nearest=i;best=d}
 }
 const goal=guides[min(nearest+3,guides.length-1)]
 return yaw-atan2(goal.x-at.x,goal.z-at.z)
}

// Hand over at the film's position. From here on only the controls,
// momentum and the terrain determine the line. Positive yaw points left.
export function speedRide(t,h,solid=()=>-Infinity){
 // A takeover from the closing shot retries the final ski approach.
 if(t>=stopTime)t=stopTime-6
 const start=flying(t,h),at=start.at.clone()
 let {yaw,bank,carve,pitch,speed,compression,flare,setup,steer,trail}=start
 let elapsed=0,ended='',ground=h(at.x,at.z),gap=at.y-ground
 let sink=speed*tan(pitch),dive=0
 const airAt=wingAir(h,t)
 let carry=0,dist=0,vario=0,finishing=false,stopped=0
 const follow=(a,b,k,dt)=>lerp(a,b,1-exp(-k*dt))
 function integrate(dt,turn,fast,slow){
  // Once planted, hold the ski heading and finish the cloth animation
  // before showing the result. A pause advances neither clock.
  if(stopped){
   stopped+=dt;elapsed+=dt
   bank=follow(bank,0,7,dt);carve=follow(carve,0,7,dt)
   setup=follow(setup,0,7,dt);steer=follow(steer,0,7,dt);trail=follow(trail,0,7,dt)
   compression=follow(compression,0,5,dt);flare=follow(flare,1,6,dt)
   if(stopped>=landingDuration-1e-8)ended=finishing?'finish':'landed'
   return
  }
  if(finishing){turn=fast=0;slow=1}
  const airborne=S(gap,0,1.1),wind=airAt(at,yaw)
  setup=follow(setup,turn*.81,12,dt)
  steer=follow(steer,setup,10,dt)
  trail=follow(trail,steer,4,dt)
  carve=follow(carve,steer,9,dt)
  bank=follow(bank,steer*lerp(.4,1.14,airborne)+wind.roll*.6*airborne,6,dt)
  const rate=lerp(1.15*carve,9.81*tan(bank)/max(10,speed),airborne)
  yaw-=rate*dt
  const X=sin(yaw),Z=cos(yaw)
  const grade=(ground-h(at.x+X*4,at.z+Z*4))/4
  const prior=flare
  flare=follow(flare,slow,6,dt)
  dive=follow(dive,fast,4,dt)
  // Pulling up trades speed for a brief lift. A sustained brake on
  // snow slows to a stop. A loaded wing releases as the slope falls away.
  const glide=23+5*dive-6*flare-2*abs(bank)
  const ski=clamp(8+32*grade+9*dive-31*flare,0,26)
  if(finishing&&!gap)speed=max(0,speed-5*dt)
  else speed=follow(speed,lerp(ski,glide,S(gap,0,.7)),1.12,dt)
  if(!gap&&grade<0){
   speed=max(0,speed+9.81*grade*dt)
   // A push gets the skis over a shallow rise or out of a hollow.
   if(fast&&grade>-.48)speed=max(speed,min(3,speed+3*dt))
  }
  if(speed<.15&&!fast&&(slow||grade<-.25))speed=0
  const target=6.4+19*dive+4*bank*bank-5.1*flare+max(0,16-speed)*.65
  sink+=clamp((target-sink)*2.1,-13,9.5)*dt-8*max(0,flare-prior)*S(speed,12,23)
  // A loaded speed wing still descends in a thermal that would
  // carry a paraglider. Drift vanishes as the skis take the weight.
  const dx=(speed*X+wind.x*airborne)*dt,dz=(speed*Z+wind.z*airborne)*dt
  const step=hypot(dx,dz),x=at.x+dx,z=at.z+dz
  const climb=wind.vertical-sink
  const floor=h(x,z),y=at.y+climb*dt
  vario=follow(vario,climb,1.8,dt)
  if(x<3300||x>6770||z< -6670||z> -3240){ended='edge';return}
  // Test in front of the tips, too. Stopping at the centre of the
  // bindings would put the helmet camera inside a steep rock face.
  const ledge=h(x+2*X,z+2*Z)>max(y,floor)+1.85
  if(ledge||solid(x,z,.65)>max(floor+.55,y)||floor>max(y,ground)+.35+step*.78){
   ended='blocked';return
  }
  compression*=exp(-5*dt)
  if(y<=floor){
   if(gap>0)compression=max(compression,S(sink-speed*grade,1,11))
   // A ski can follow a roll in the snow without the wing snapping
   // onto the normal of every single terrain triangle.
   sink=min(sink,clamp(speed*grade,0,target))
  }
  at.set(x,max(floor,y),z)
  dist+=step
  gap=at.y-floor;ground=floor
  const slope=lerp(clamp(grade,-.15,1.1),sink/max(5,speed),S(gap,.05,1))
  pitch=follow(pitch,atan(slope),4,dt)
  elapsed+=dt
  const end=guides.at(-1)
  if(gap)finishing=false
  else if(dist>12&&hypot(x-end.x,z-end.z)<110)finishing=true
  if(!gap&&!speed){stopped=dt;vario=0}
 }
 return function advance(delta,keys={}){
  const turn=Number(!!keys.right)-Number(!!keys.left)
  const slow=Number(!!keys.brake),fast=Number(!!keys.push&&!slow)
  // Fixed steps keep contact and heading independent of redraws and input repeat.
  const dt=1/120
  carry+=clamp(delta,0,.2)
  while(carry>=dt-1e-10&&!ended){
   integrate(dt,turn,fast,slow)
   carry-=dt
  }
  return {free:true,at:at.clone(),yaw,bank,carve,compression,flare,pitch,speed,
   air:S(gap,0,1.1),gap,vario,setup,steer,trail,gaze:-.27*steer,elapsed,ended,stopped,
   direction:bearing(at,yaw),distance:dist}
 }
}
