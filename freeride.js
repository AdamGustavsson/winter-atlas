import {checkDrop} from './skiLookahead.js'
import {day,groomed,powderDrag} from './snowDay.js'
import {contactPatch,equipment,poleDrive,snowForces} from './skiForces.js'
import {popFlight,skiPop} from './skiPop.js'
import {feltImpact,landingBase,landingCushion,dropTumble,landingFall,landingLoad,resolveHit,skiHit,slideStep} from './skiImpact.js'
import {fallMotion} from './skiBalance.js'
import {grind} from './grinds.js'
import {airPose,airSpeed,cliffFlights,cliffValue,coastDrop,crossEdge,glacierAir,launch,seekAir,spinSlip,trimSpin} from './airs.js'
import {trailGrooming} from './mottets.js'
// World yaw increases to the skier's left. Sample a ski length either
// side of the bindings so small bumps don't dominate acceleration.
const {sin,cos,min,max,hypot,atan2,exp}=Math
// Piste and tour films measure horizontal metres per second. The free
// skier integrates speed along the slope and projects it back onto XZ.
export function skiCheckpoint(rider,height){
 const {x,z,yaw,lean=0,speed=0,tour}=rider
 if(tour&&tour.kind!=='ski')return {x,z,yaw,glacier:rider.glacier,speed:0,lean:0}
 const dx=1.8*sin(yaw),dz=1.8*cos(yaw)
 const slope=(height(x-dx,z-dz)-height(x+dx,z+dz))/3.6
 return {x,z,yaw,glacier:rider.glacier,lean,speed:speed*hypot(1,slope)}
}
// Only the HUD uses this bearing. Project onto the original skier line
// and aim 32 m along it, independent of camera, playback rate or speed.
export function skiBearing({xs,zs,index}){
 const last=xs.length-1,metres=new Float64Array(xs.length)
 for(let i=1;i<=last;i++)metres[i]=metres[i-1]+hypot(xs[i]-xs[i-1],zs[i]-zs[i-1])
 if(!metres[last])return ()=>0
 let previous=metres[min(last,max(0,index))]
 return ({x,z,yaw,course=yaw})=>{
  let best=Infinity,along=previous,goal=last
  for(let i=1;i<=last;i++){
   const length=metres[i]-metres[i-1]
   if(!length)continue
   const dx=xs[i]-xs[i-1],dz=zs[i]-zs[i-1],u=x-xs[i-1],v=z-zs[i-1]
   const f=max(0,min(1,(u*dx+v*dz)/(length*length)))
   const d=metres[i-1]+f*length
   // At crossings favour the current leg, but let a shortcut rejoin
   // a different leg once it's clearly closer.
   const bias=min(12,.12*Math.abs(d-previous))
   const score=(u-f*dx)**2+(v-f*dz)**2+bias*bias
   if(score<best){best=score;along=d;goal=i}
  }
  previous=along
  const ahead=min(along+32,metres[last])
  while(goal<last&&metres[goal]<ahead)goal++
  const span=metres[goal]-metres[goal-1]
  const f=span?(metres[goal]-ahead)/span:0
  const dx=xs[goal]-x-f*(xs[goal]-xs[goal-1]),dz=zs[goal]-z-f*(zs[goal]-zs[goal-1])
  return dx*dx+dz*dz<.01?0:course-atan2(dx,dz)
 }
}
export function freeRun(start,height,solid=()=>-Infinity,snow=height,lane,rails=solid.rails??[]){
 let target=null,jump=null,airborne=false,takeoff=0,search=0,choice=Math.random(),sequence=Math.floor(4*choice)
 const style=j=>start.glacier?glacierAir(j,choice):j
 let {x,z,yaw,speed=0,lean=0}=start,dip=.2,elapsed=0,stroke=1,brace=0
 // Yaw is the direction of momentum. Edge load builds over a fraction
 // of a turn, and the skis can rotate across that line in a check stop.
 let edge=0,check=0,side=lean>0?-1:1,head=0,bank=lean,soft=0,hold=0
 const gear=equipment(start.gear),jumpControl=skiPop()
 let grabUntil=0,spinIntent=0,spinUntil=0,blockedUntil=0,crash=null,slide=null
 let support=1,pressure=1,slip=0,drift=0,impact=0,pivot=null
 let unloaded=0
 const grade=(a,r)=>{
  const slope=(height(x-r*sin(a),z-r*cos(a))-height(x+r*sin(a),z+r*cos(a)))/(2*r)
  return Number.isFinite(slope)?slope:0
 }
 // While steering, project the carve at the current turn rate. The
 // target is a distance along the user's path, never a steering command.
 function carveLip(rate,v){
  let best=null
  for(let d=.54*v;d<1.1*v;d+=.6){
   const a=yaw+rate*d/v,r=v/rate
   const u=x+r*(cos(yaw)-cos(a)),w=z+r*(sin(a)-sin(yaw))
   const j=launch(u,w,a,v,snow,solid,sequence,null,0,start.mountain)
   if(j&&(!best||j.duration+cliffValue(j)>best.duration+cliffValue(best)))best={...j,remaining:d}
  }
  return best
 }
 // The rider aims at the deck. Assist can centre a close approach,
 // but never move a skier sideways onto a rail once the skis release.
 // Automatic jump alignment can visibly pull a straight line aside
 // beside a building. Leave that approach entirely to the player.
 const nearBuilding=v=>solid.wall?.(x,z,Math.min(18,1.2*v+1))
 function seekLine(v){
  if(nearBuilding(v))return null
  if(v>=8)for(const rail of rails){
   const dx=rail.x-x,dz=rail.z-z,X=sin(rail.yaw),Z=cos(rail.yaw)
   if(cos(rail.yaw-yaw)<.988||Math.abs(dx*Z-dz*X)>.85)continue
   const d=dx*X+dz*Z
   if(d<v||d>3*v)continue
   // Leave the approach clear of automatic detours to nearby bumps.
   if(d>1.6*v)return null
   for(const time of [.49,.44,.54,.39,.34]){
    const j=grind(rail,v,snow,solid,sequence<2?1:-1,time*v-.45)
    if(j)return j
   }
  }
  return seekAir(x,z,yaw,v,snow,solid,sequence,lane,0,start.mountain)
 }
 // On a climb, start facing down the fall line.
 const gx=grade(Math.PI/2,4),gz=grade(0,4)
 if(!speed&&hypot(gx,gz)>.04&&gx*sin(yaw)+gz*cos(yaw)<=0)yaw=atan2(gx,gz)
 function lift(j,overrun,push){
  crash=slide=null
  unloaded=0
  jump=j
  if(j.passive)j.depart={lean,bank,slip,brace,head,edge}
  if(push&&!start.glacier&&!jump.layout)jump.kick=true
  jumpControl.reset()
  airborne=true;target=null
  takeoff=elapsed-overrun/jump.speed
  search=takeoff+jump.duration+3
  if(!j.passive){choice=Math.random();sequence=Math.floor(4*choice)}
  x=jump.x+overrun*sin(yaw);z=jump.z+overrun*cos(yaw)
  lean=brace=edge=check=head=bank=hold=drift=slip=pressure=impact=0;stroke=1
 }
 // Run only for a competition hint. Never change the trajectory,
 // advance the simulation clock or consume a random choice.
 advance.dropAhead=paused=>{
  if(!start.mountain||airborne||crash||speed<4||jump&&elapsed-takeoff<jump.duration+.48)return null
  return checkDrop({x,z,yaw,speed,edge,drift,brace,check,soft,support,gear},height,snow,solid,paused,jumpControl.heldTime)
 }
 return advance
 function advance(delta,{left,right,push,brake,jump:held,cancelJump}){
  const turn=max(-1,min(1,(left||0)-(right||0)))
  const braking=Number(brake||0)
  if(cancelJump)jumpControl.reset()
  for(let remaining=min(.2,delta);remaining>1e-10;){
   let dt=min(remaining,1/120)
   remaining-=dt;elapsed+=dt
   if(crash){
    crash.time+=dt
    if(crash.time>=crash.duration){
     if(crash.hard)dt=crash.time-crash.duration
     crash=slide=null
    }else if(crash.tumble){
     // Keep the downhill component through the roll. A real obstacle
     // can still arrest the slide, so sweep every substep.
     const slope=grade(yaw,1.8),scale=hypot(1,slope)
     speed*=exp(-dt*(.24+.25*crash.severity+braking*.65))
     const step=dt*speed/scale,u=x+step*sin(yaw),v=z+step*cos(yaw)
     const floor=height(u,v)
     const hit=skiHit(solid,x,z,u,v,floor,yaw,scale,start.gear?.length)
     if(!Number.isFinite(floor)||hit){
      speed=0
      if(hit){x=hit.x;z=hit.z}
     }else{x=u;z=v}
     pressure=1+crash.severity*exp(-5*crash.time)
     continue
    }else if(crash.hard){
     // Keep the trajectory independent of the turning skis.
     const slope=speed?grade(atan2(slide.vx,slide.vz),1.8):0
     const next=slideStep(slide,crash.time,dt,slope,braking,crash.rise)
     if(speed){
      const u=x+next.dx,v=z+next.dz,h=height(u,v)
      if(Number.isFinite(h)&&Math.abs(h-height(x,z))<.5&&solid(u,v,.32)<=h+.45){
       x=u;z=v;speed=next.speed
      }else speed=slide.vx=slide.vz=0
     }
     yaw=next.yaw;slide.view=next.view
     if(crash.time>=crash.rise){
      // Both skis are now fixed. Solve the support over the full rise
      // once, then transfer weight gradually from hand to bindings.
      // Otherwise the last pre-impact bump reloads the knees on exit.
      const duration=crash.duration-crash.rise,u=(crash.time-crash.rise)/duration
      if(slide.load==null){
       const patch=contactPatch(height,x,z,yaw,0,support,duration)
       support=patch.support
       slide.load=snowForces(gear,patch,0,0,soft,0,0,0,0).load
      }
      pressure=1+(slide.load-1)*u*u*(3-2*u)
      brace+=(braking-brace)*(1-exp(-11*dt))
     }else pressure=1+1.4*crash.severity*exp(-crash.time*14)
     lean*=exp(-dt*12);bank*=exp(-dt*10)
     dip+=(.12+Math.atan(grade(yaw,7))-dip)*(1-exp(-5*dt))
     continue
    }
   }
   if(airborne){
    const time=elapsed-takeoff
    if(push&&!start.glacier&&!jump.layout&&!jump.passive&&time<=.12)jump.kick=true
    // Keep an early tap buffered. If Push stays down after reaching
    // for the ski, its release commands the hand to let go.
    if(jump.kick&&time>.12){
     if(push)jump.held=true
     else if(jump.held)jump.release??=time
    }
    trimSpin(jump,time,dt,turn,braking)
   }
   if(airborne&&elapsed-takeoff<jump.duration){
    const d=(elapsed-takeoff)*jump.speed
    x=jump.x+d*sin(yaw);z=jump.z+d*cos(yaw)
    continue
   }
   if(airborne){
    airborne=false
    const d=jump.duration*jump.speed
    x=jump.x+d*sin(yaw);z=jump.z+d*cos(yaw)
    // Freeze the surface through recovery, even when crossing a piste edge.
    jump.cushion=jump.rail?0:landingCushion(landingBase(x,z,lane))
    const tumble=dropTumble(jump)
    if(tumble){
     crash=tumble
     speed=max(2,jump.speed*hypot(1,jump.landing)+jump.landing*jump.impact)
     remaining+=elapsed-takeoff-jump.duration
     elapsed=takeoff+jump.duration
     jump=null;target=null;support=1;pressure=2
     jumpControl.reset()
     continue
    }
    // Resolve velocity onto the landing tangent and dissipate the
    // normal component through the legs. A flat landing loses more.
    const tangent=hypot(1,jump.landing)
    speed=jump.speed*tangent+jump.landing*jump.impact-jump.impact*.07
    // Carry any residual spin angle into real ski slip. The edges
    // dissipate part of the sideways kinetic energy as they bite.
    drift=slip=spinSlip(jump)
    jump.error=slip*jump.sign
    jump.bite=landingLoad(jump,slip,day.cm/45)
    jump.strain=jump.absorbed=0
    jump.settling=jump.bite>.32
    // Bound the instantaneous edge impulse by the normal landing
    // impulse. A broadside landing spends the balance shearing snow.
    const loss=speed*(1-Math.sqrt(1-.8*sin(slip)**2))
    const bite=min(loss,.18*jump.impact)
    speed-=bite
    jump.shear=(loss-bite)*.75
    impact=min(1.7,feltImpact(jump)*.24);support=1
    dt=elapsed-takeoff-jump.duration
    // At the foot of a trail ledge look back across the bank. Leave
    // enough time for a carved turn before the next load and release.
    if(jump.edge==='off'&&!turn&&!brake&&!nearBuilding(jump.speed)){
     target=style(seekAir(x,z,yaw,jump.speed,snow,solid,sequence,lane,-jump.side))
    }
   }
   if(jump?.settling){
    const caught=landingFall(yaw,speed,jump,slip,elapsed-takeoff-jump.duration,turn,braking)
    if(caught){
     crash=caught.crash;slide=caught.slide;speed=caught.speed
     yaw=slide.yaw;pressure=1+1.4*crash.severity
     pivot=null;check=brace=hold=drift=slip=impact=head=edge=0
     target=null;search=elapsed+crash.duration+.3
     jumpControl.reset();grabUntil=spinUntil=blockedUntil=0
     // Carry the current skid into the fall without skipping a step.
     elapsed-=dt;remaining+=dt
     continue
    }
   }
   if(jump&&elapsed-takeoff>jump.duration+.96)jump=null
   const pace=min(1,speed/7)
   const depth=lane?1-min(1,groomed(max(trailGrooming(x,z),lane(x,z)))):0
   soft+=(depth-soft)*(1-exp(-dt*(3+speed*.45)))
   const patch=contactPatch(height,x,z,yaw,speed,support,dt)
   support=patch.support
   const planted=brake&&speed===0
   edge=planted?0:edge+(turn-edge)*(1-exp(-dt*gear.roll*(23-pace*(9+3*soft))))
   if(brace<.1&&turn)side=Math.sign(turn)
   brace+=(braking-brace)*(1-exp(-11*dt))
   // Keep the skis across the hill once stopped until the brake is
   // released. A tap at rest should not spin the boots in place.
   hold=brake?max(hold,min(1,speed/4)):0
   if(!planted)check+=(side*brace*hold-check)*(1-exp(-10*dt))
   const catchEdge=jump?.rate?exp(-5*(elapsed-takeoff-jump.duration)):0
   const forces=snowForces(gear,patch,speed,edge,soft,brace,check,drift,dt,catchEdge)
   if(jump?.shear>0){
    const shed=min(jump.shear*(1-exp(-11*dt)),dt*min(22,16*support+4*soft))
    jump.shear-=shed
    speed=max(0,speed-shed)
   }
   if(!planted){slip=forces.slip;drift=forces.drift}
   // Step the feet around in pairs to escape an uphill stall. Finish
   // the current step on key-up. Braking always plants the skis.
   if(brake)pivot=null
   else if(!pivot&&speed<.4&&Math.abs(turn)>.15&&Math.abs(slip)<.1){
    pivot={base:yaw,delta:Math.sign(turn)*.19,turning:0}
   }
   let rate=planted?0:forces.rate
   if(pivot){
    const t=min(1,pivot.turning+dt/.29)
    rate=dt>0?(t-pivot.turning)*pivot.delta/dt:0
    pivot=t===1?null:{...pivot,turning:t}
   }
   // Capture intent through the last part of the crouch. Fingers
   // may leave both touch targets in one frame, before leg extension.
   if((held||jumpControl.busy)&&!brake){
    if(push)grabUntil=elapsed+.2
    if(Math.abs(turn)>.5){spinIntent=turn;spinUntil=elapsed+.2}
   }else grabUntil=spinUntil=0
   const impulse=jumpControl.step(dt,held,brake||speed<4||jump&&elapsed-takeoff<jump.duration+.48)
   if(impulse){
    const rotation=spinUntil>=elapsed?spinIntent:turn
    const j=popFlight(x,z,yaw,speed/patch.scale,impulse,rotation,grabUntil>=elapsed,snow,solid,start.glacier,edge,start.mountain,jumpControl.longHold)
    if(j){blockedUntil=0;lift(j,j.speed*dt,push);continue}
    blockedUntil=elapsed+1.2
   }
   // Check under the skis even during search cooldown or a carve.
   // Preserve an imminent trick and leave a held jump to the player.
   if(!crash&&!jump&&!held&&!brake&&!jumpControl.busy&&
      speed>=7&&Math.abs(slip)<.25&&brace<.18&&
      (!target||(target.remaining??hypot(target.x-x,target.z-z))>4)){
    const j=cliffFlights(x,z,yaw,speed,snow,solid,true).next().value
    if(j&&(start.mountain&&!start.glacier||dropTumble(j))){lift({...j,passive:true},j.speed*dt,false);continue}
   }
   // Short patches of negative normal force are taken up by the legs.
   // Only let go through a sustained loss of support on a clean line.
   if(start.mountain&&!start.glacier&&!crash&&!jump&&!target&&!held&&!brake&&!jumpControl.busy&&
      speed>=7&&patch.reaction<0&&Math.abs(slip)<.25&&brace<.18){
    unloaded+=dt
    if(unloaded>=.15-1e-8){
     const j=coastDrop(x,z,yaw,speed,snow,solid)
     if(j){lift(j,j.speed*dt,false);continue}
     unloaded-=.05
    }
   }else unloaded=0
   if(jumpControl.busy||brake||speed<7||turn*edge<0){
    target=null;search=max(search,elapsed+.28)
   }else if(turn&&target&&target.remaining==null){
    // Taking the controls on approach cancels the magnetic pull.
    // Keep an imminent pop only for a lip already under the skis.
    const d=hypot(target.x-x,target.z-z)
    if(d<speed*.36)target.remaining=d
    else {target=null;search=elapsed}
   }else if(!target&&elapsed>=search){
    const v=speed/patch.scale
    if(!turn)target=style(seekLine(v))
    else if(Math.abs(rate)>.01)target=style(carveLip(rate,v))
    search=elapsed+.18
   }
   let assist=0
   if(target&&target.remaining==null&&solid.wall?.(x,z,3)){
    target=null;search=elapsed+.28
   }
   if(target&&target.remaining==null){
    const dx=target.x-x,dz=target.z-z
    const correction=atan2(dx*cos(yaw)-dz*sin(yaw),dx*sin(yaw)+dz*cos(yaw))
    assist=dt>0?max(-.8,min(.8,correction/dt)):0
    yaw+=assist*dt
   }
   yaw+=rate*dt
   const {scale}=patch
   // Tan of bank angle follows lateral acceleration / gravity. Lean
   // away from the skid, keeping head roll gentler than boot roll.
   impact*=exp(-dt*8)
   pressure=min(2.5,forces.load+impact)
   const pull=patch.across-(rate+assist)*speed/scale
   const angle=Math.atan(pull/(9.81*max(.64,support)))*(1-brace)*pace-.57*check*pace
   lean+=(max(-.77,min(.77,angle))-lean)*(1-exp(-12*dt))
   bank+=(lean-bank)*(1-exp(-9*dt))
   head+=(.13*rate*pace+.15*check*pace-head)*(1-exp(-8*dt))
   const acc=patch.down
   if(stroke>=1&&push&&!brake&&!jumpControl.busy&&speed<8)stroke=0
   stroke=min(1,stroke+dt*(.85+.075*speed))
   const thrust=brake||jumpControl.busy?0:poleDrive(stroke,speed)
   // A fast film entry can exceed the normal cap. Let drag slow it down.
   const scrub=forces.scrub+powderDrag(speed,edge,gear.float)
   speed=max(0,min(max(28,speed),speed+dt*(acc+thrust-.42-.009*speed*speed-scrub)))
   if(braking>=.5&&speed<.16)speed=0
   const step=dt*speed/scale,nx=x+step*sin(yaw),nz=z+step*cos(yaw)
   if(target){
    const dist=target.remaining??hypot(target.x-x,target.z-z)
    if(target.remaining!=null)target.remaining-=step
    if(dist<=step){
     // Recheck the actual contact point and heading. A changed line
     // can turn a predicted rotation into a straight air or no jump.
     const u=x+dist*sin(yaw),w=z+dist*cos(yaw)
     const horizontal=speed/scale
     if(target.rail){
      const rail=target.rail,dx=rail.x-u,dz=rail.z-w,X=sin(rail.yaw),Z=cos(rail.yaw)
      jump=cos(rail.yaw-yaw)>.99&&Math.abs(dx*Z-dz*X)<.06?
       grind(rail,horizontal,snow,solid,target.sign,dx*X+dz*Z):null
      if(jump)yaw=rail.yaw
     }else jump=target.edge?crossEdge(u,w,yaw,horizontal,snow,solid,lane,sequence,target.side):
      launch(u,w,yaw,horizontal,snow,solid,sequence,null,0,start.mountain)
     jump=style(jump)
     target=null
     if(jump){
      lift(jump,step-dist,push)
      continue
     }
    }
   }
   const floor=height(nx,nz)
   if(!Number.isFinite(floor)||Math.abs(nx)>32000||Math.abs(nz)>32000||Math.abs(floor-patch.floor)>1.1){speed=0;target=null;continue}
   const hit=skiHit(solid,x,z,nx,nz,floor,yaw+slip,scale,start.gear?.length,patch.down/9.81)
   if(hit){
    const response=resolveHit(hit,speed,yaw,scale,side)
    x=hit.x;z=hit.z
    speed=response.speed
    if(response.crash){
     crash={...response.crash,edge,slip,deflection:yaw-response.yaw};slide=response.slide
     jumpControl.reset();jump=null;stroke=1
     grabUntil=spinUntil=blockedUntil=0
     if(crash.hard){
      pivot=null;check=brace=hold=drift=slip=impact=head=edge=0
     }
    }
    if(!crash?.hard&&speed>.2)drift=slip=max(-.7,min(.7,yaw+slip-response.yaw))
    yaw=response.yaw
    target=null;search=elapsed+.7
    continue
   }
   x=nx;z=nz
   dip+=(min(.88,max(-.42,.12+Math.atan(grade(yaw,7))))-dip)*(1-exp(-5*dt))
  }
  const approach=target&&airPose(target,-(target.remaining??hypot(target.x-x,target.z-z))/speed)
  const air=approach??airPose(jump,elapsed-takeoff)
  // A roll-over unloads the edges immediately. Carry the skier's
  // last stance into the flight as the limbs draw in underneath.
  const depart=air?.passive&&air.airborne?jump.depart:null
  const release=(v,key)=>depart?depart[key]*(1-air.ready):v
  const cant=release(bank,'bank')
  const skid=release(brace,'brace')*min(1,speed/4),tuck=min(1,max(0,(speed-11)/10))*(1-skid)
  if(air&&!approach&&jump?.bite){
   air.settling=jump.settling
   air.saved=!!jump.saved
   air.strain=min(1,jump.strain)
  }
  const pace=airborne?airSpeed(jump,elapsed-takeoff):speed
  const load=jumpControl.load,pop=jumpControl.pop
  const settle=approach?1-approach.ready:1-min(1,load+pop)
  // The arms yield before the body makes contact. Sample once per
  // pose so tucked gloves and poles never enlarge the collision shape.
  const near=solid.wall?.(x,z,1.65)
  const wall=near&&{nx:near.nx,nz:near.nz,distance:1.65-near.depth}
  const fall=crash&&fallMotion(crash),balance=1-(fall?.weight||0)
  // Ease the view through a glancing deflection. Velocity can change
  // on contact but the skier's head takes a moment to follow the skis.
  const blend=crash?max(0,1-crash.time/.32):0
  const view=slide?.view??yaw+(crash?.deflection||0)*blend*blend*(3-2*blend)
  const facing=release(slip,'slip')*settle,gaze=view+release(head,'head')*settle,offset=-.24*sin(cant)*settle*balance+(fall?.lateral||0)
  const ex=x+offset*cos(yaw)-(fall?.back||0)*sin(yaw),ez=z-offset*sin(yaw)-(fall?.back||0)*cos(yaw)
  const bed=air?.y??(fall?snow(ex,ez):snow(x,z))
  const stance=.24*tuck*(1-max(air?.ready||0,min(1,load+pop)))+.16*skid+(air?.compression||0)+.26*cant*cant*settle+.215*load-.061*pop+.044*(air?.extend||0)
  const y=bed+max(.48,1.64-stance*balance-(fall?.drop||0))
  return {elapsed,stopped:speed===0&&!!brake&&!crash,state:[ex+25*sin(gaze)*cos(dip),y-25*sin(dip),ez+25*cos(gaze)*cos(dip),25,-gaze,dip],
   rider:{x,z,yaw:yaw+facing,course:speed>0?(slide?.course??yaw):yaw,view,air,stroke,pivot,edge:release(edge,'edge'),slip:crash?.caught?yaw-view:facing,pressure,load,pop,gaze,dip,speed:pace,
    layoutReady:!!start.mountain&&jumpControl.longHold&&!push&&Math.abs(turn)<=.5&&spinUntil<elapsed&&grabUntil<elapsed,
    wall:wall||null,crash:crash&&{...crash},jumpBlocked:blockedUntil>elapsed,lean:release(lean,'lean')*settle*balance,tuck:tuck*balance,skid,
    own:true,roll:cant*.29*settle*balance+(fall?.roll||0),tour:null,deck:null}}
 }
}
