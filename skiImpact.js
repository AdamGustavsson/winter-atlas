import {day,groomed} from './snowDay.js'
import {trailGrooming} from './mottets.js'

// Keep the incoming velocity for trajectory and momentum calculations.
// Fresh cover gradually buries the difference between piste and off-piste.
export function landingBase(x,z,lane){
 return min(1,max(0,trailGrooming(x,z),lane?.(x,z)??0))
}
export function sampleLanding(j,lane){
 const d=j.speed*j.duration
 j.baseGrooming=landingBase(j.x+d*Math.sin(j.yaw),j.z+d*Math.cos(j.yaw),lane)
}
export function landingCushion(base){
 const fresh=day.cm/45,loose=1-groomed(base)
 return .01*loose+fresh*(.21+.12*loose)
}
export function feltImpact(j){
 return j.impact*(1-(j.cushion??(j.baseGrooming==null?0:landingCushion(j.baseGrooming))))
}

// Sweep the bindings, torso and the projecting boards against nearby
// walls. The camera's generously padded roof envelope is never a contact.
const {abs,min,max,sin,cos,hypot,atan2,ceil,exp}=Math
const torso=.316
export function skiHit(solid,x,z,u,v,floor,yaw,scale=1,length=180,down=0){
 const dx=u-x,dz=v-z,step=hypot(dx,dz)
 if(!step)return null
 const walls=solid.wall,span=length/184/scale
 // On a descent the upturned shovel reaches farther horizontally
 // than a straight ski pressed into the same snow plane.
 const lift=.105*max(0,down)
 const near=walls?.(u,v,1.18+step)
 if(!near&&solid(u,v,torso+step)<=floor+.45)return null
 const X=sin(yaw),Z=cos(yaw)
 // The bindings sit aft of centre. Probe from the end of each shovel
 // to its tail with overlapping discs, separately on both running edges.
 function contact(t){
  const a=x+t*dx,b=z+t*dz
  if(near){
   const centre=walls(a,b,torso)
   if(centre)return centre
   // Start at the bindings. A pivot can leave the shovel through
   // a thin facade, where its far-side normal points the wrong way.
   for(let n=0;n<=12;n++)for(const k of [-.135,.135]){
    const along=.06+(n%2?.07*(n+1):-.07*n)
    const d=along*span+lift*(max(0,along-.25)/.65)**2
    const u=d*X+k*Z,v=d*Z-k*X,wall=walls(a+u,b+v,.089)
    if(!wall)continue
    // Allow withdrawal when the embedded probe is on the other
    // side and the bindings are retreating from that face.
    if(u*wall.nx+v*wall.nz>.089-wall.depth&&u*dx+v*dz<0)continue
    return wall
   }
  }
  if(solid(a,b,torso)<=floor+.45)return null
  // Other obstacles expose a height query. Sample the free side of the
  // boundary only on impact, leaving pole and tree tests inexpensive.
  const inside=(x,z)=>Number(solid(x,z,torso)>floor+.45)
  const nx=inside(a-.055,b)-inside(a+.055,b),nz=inside(a,b-.055)-inside(a,b+.055)
  const norm=hypot(nx,nz)
  return norm?{nx:nx/norm,nz:nz/norm}:{nx:-dx/step,nz:-dz/step}
 }
 const steps=max(1,ceil(step/(near?.075:.21)))
 for(let i=1;i<=steps;i++){
  const hit=contact(i/steps)
  if(!hit)continue
  let lo=(i-1)/steps,hi=i/steps
  // A pivot or a route handoff can start with one ski touching a wall.
  // Never pin a rider who is already moving out of the contact.
  if(i===1&&hit.nx*dx+hit.nz*dz>=-1e-8&&contact(0))continue
  for(let n=0;n<8;n++){
   const mid=(lo+hi)*.5
   if(contact(mid))hi=mid
   else lo=mid
  }
  const {nx,nz}=contact(hi)||hit
  if(nx*dx+nz*dz>=-1e-8)continue
  return {x:x+lo*dx,z:z+lo*dz,nx,nz,fraction:lo}
 }
 return null
}

// Constant part of the snow resistance in m/s² for a slide with drag
// proportional to speed. Set both edges just before the push to standing.
const dragRate=2.5,setLead=.08
const stopForce=(pace,time)=>dragRate*pace/Math.expm1(dragRate*time)

// Resolve in the wall frame. Only the incoming normal component decides
// whether a hip brushes the obstacle or the skier leaves their feet.
export function resolveHit({nx,nz},speed,yaw,scale,side){
 const X=sin(yaw),Z=cos(yaw)
 const into=max(0,-X*nx-Z*nz),normal=into*speed/scale
 const lateral=nx*Z-nz*X,sign=abs(lateral)>.035?Math.sign(lateral):side
 const hard=normal>=6.8,severity=min(1,normal/16)
 const tangent=speed*abs(lateral),course=yaw+sign*atan2(into,abs(lateral))
 const crash={hard,sign,severity,speed,normalX:nx,normalZ:nz,time:0,duration:.6}
 if(!hard){
  const pace=max(0,tangent-.31*normal)
  return {speed:pace,yaw:pace>.2?course+sign*.025:yaw,crash:normal>1.3?crash:null}
 }
 // The normal impulse sets how long the rider needs to brace. More
 // momentum along the wall takes extra time to gather the feet. Keep
 // a small neutral range around a typical square hit at 44 km/h.
 const load=min(1,max(0,(normal-12.5)/6))-min(1,max(0,(12-normal)/5.2))
 const scrape=min(1,tangent/14)
 crash.scrape=scrape
 crash.rise=1.16+.195*load+.085*scrape
 crash.duration=crash.rise+1.09+.165*load
 // A shallow hit retains more tangential speed. Recoil carries the
 // bindings away from the face before the boots swing into the slide.
 const along=min(10,max(tangent*.65,tangent-.31*normal)),recoil=min(2.6,.15*normal)
 const vx=along*sin(course)+nx*recoil,vz=along*cos(course)+nz*recoil
 const pace=hypot(vx,vz)
 // Solve the constant part of snow drag so even the longest skid
 // spends its momentum before the skier pushes upright.
 const friction=max(.94,stopForce(pace,crash.rise-setLead))
 const turnTime=.78+.12*scrape+.06*min(0,load)
 return {speed:pace,yaw,crash,slide:{vx,vz,yaw,turn:course-yaw+sign*.2,turnTime,friction}}
}

// A loaded edge takes time to bite. Scale the upsetting moment by the
// lateral momentum and the fraction of it resisted by the broadside ski.
// Fresh snow yields under the edge. Gravity and drag already altered
// the incoming speeds, so only adjust the bite here.
export function landingLoad(jump,slip,depth){
 if(!jump.rate)return 0
 const broadside=abs(sin(slip)),across=jump.speed*broadside
 return across/16*broadside**2/.81*min(1.38,(jump.impact/5.6)**.65)*(1-.18*depth)
}

// Integrate a bell-shaped pressure pulse through the first compression.
// Weighted increments make changes of input effective at the same time
// even if a rendered frame straddles the instant of touchdown.
export function landingFall(yaw,speed,jump,slip,after,turn,brake){
 const u=min(1,max(0,after/.19)),weight=u*u*(3-2*u)
 const side=Math.sign(jump.error*jump.sign)
 const steering=turn*side
 const lever=1+(steering>0?.21:.35)*steering-.1*brake
 jump.strain+=jump.bite*(weight-jump.absorbed)*lever
 jump.absorbed=weight
 jump.settling=u<1
 if(jump.strain<1){
  jump.saved=!jump.settling&&jump.bite>=.84
  return null
 }
 jump.settling=false
 const across=jump.speed*abs(sin(jump.error))
 const severity=min(1,(across+2*jump.impact)/34),sign=-side
 const rise=1.1+.36*severity,duration=rise+1.07
 const crash={hard:true,caught:true,sign,speed,time:0,severity,rise,duration,scrape:1}
 // Lateral speed has already gone into snow shear. Carry the remaining
 // velocity into the skid and let snow friction slow it over distance.
 const pace=speed
 const friction=stopForce(pace,rise-setLead)
 return {speed:pace,crash,slide:{vx:pace*sin(yaw),vz:pace*cos(yaw),course:yaw,friction,
  yaw:yaw+slip,lookFrom:yaw,view:yaw,turn:-sign*.19,turnTime:.71}}
}

export function slideStep(slide,t,dt,grade=0,brake=0,rise){
 const pace=hypot(slide.vx,slide.vz)
 let dx=0,dz=0,speed=0
 if(pace){
  // The hip starts dragging before the skier can dig in an edge.
  // Restore braking authority progressively as the low hand plants.
  const u=min(1,max(0,(t-.5*dt-.19)/.34)),plant=u*u*(3-2*u)
  const scale=hypot(1,grade),gravity=9.81*grade/scale
  // Gravity resists an uphill recoil. On the way down it extends
  // the skid until the edges bite, without restarting a stopped slide.
  const pull=min(gravity,.75*(dragRate*pace+slide.friction))
  let resistance=slide.friction-pull+max(0,pull)*plant
  if(plant&&rise){
   // Carry momentum from a steep pitch onto a flatter runout.
   const left=max(1e-8,rise-setLead-(t-dt))
   resistance+=plant*max(0,stopForce(pace,left)-slide.friction)
  }
  resistance+=4.9*plant*max(0,min(1,brake))/scale
  // Integrate dv/dt = -2.5v - resistance only until the first stop.
  // Distance is along the slope. Project it back to the map once.
  const drag=exp(-dragRate*dt)
  speed=max(0,pace*drag-(1-drag)*resistance/dragRate)
  const travel=speed?dt:Math.log1p(dragRate*pace/resistance)/dragRate
  const step=(pace-speed-resistance*travel)/(dragRate*pace*scale)
  dx=slide.vx*step;dz=slide.vz*step
  slide.vx*=speed/pace;slide.vz*=speed/pace
 }
 // Turn the boots while there is still momentum to carry them.
 // Peak yaw speed early, then settle to rest as the hip plants.
 const q=min(1,t/slide.turnTime),turned=q*q*(6-8*q+3*q*q)
 const look=min(1,t/1.16),from=slide.lookFrom??slide.yaw
 return {dx,dz,speed,yaw:slide.yaw+slide.turn*turned,
  view:from+(slide.yaw-from+slide.turn)*look*look*(3-2*look)}
}

// Gameplay thresholds. Impact is speed into the landing surface, while
// total speed also accounts for momentum carried down the slope.
function dropLoad(j,speed){
 return feltImpact(j)+.12*j.drop+.06*max(0,speed*3.6-70)
}

export function backslap(j){
 if(j.rail||!(j.drop>=4&&j.drop<40&&feltImpact(j)>=10))return false
 const load=dropLoad(j,hypot(j.speed,j.vy-9.81*j.duration))
 return load>=14.4&&load<15
}

export function dropTumble(j){
 if(!j||j.rail||!(j.drop>=4))return null
 const speed=hypot(j.speed,j.vy-9.81*j.duration)
 const load=dropLoad(j,speed)
 if(load<15&&j.drop<40)return null
 const severity=min(1,.55+.075*max(0,load-15))
 return {hard:true,tumble:true,sign:j.sign||1,speed,time:0,severity,rise:1.04,duration:1.8}
}
