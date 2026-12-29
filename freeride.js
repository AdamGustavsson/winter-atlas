import {grind} from './grinds.js'
import {airPose,crossEdge,launch,seekAir} from './airs.js'
// World yaw increases to the skier's left. Sample a ski length either
// side of the bindings so small bumps don't dominate acceleration.
const {sin,cos,min,max,hypot,atan2,exp}=Math
export function freeRun(start,height,solid=()=>-Infinity,snow=height,lane,rails=solid.rails??[]){
 let target=null,jump=null,airborne=false,takeoff=0,search=0,sequence=Math.floor(4*Math.random())
 let {x,z,yaw}=start,speed=0,lean=0,dip=.2,elapsed=0,stroke=1,brace=0
 const grade=(a,r)=>(height(x-r*sin(a),z-r*cos(a))-height(x+r*sin(a),z+r*cos(a)))/(2*r)
 // While steering, project the carve at the current turn rate. The
 // target is a distance along the user's path, never a steering command.
 function carveLip(rate,v){
  let best=null
  for(let d=.54*v;d<1.1*v;d+=.6){
   const a=yaw+rate*d/v,r=v/rate
   const u=x+r*(cos(yaw)-cos(a)),w=z+r*(sin(a)-sin(yaw))
   const j=launch(u,w,a,v,snow,solid,sequence)
   if(j&&(!best||j.duration>best.duration))best={...j,remaining:d}
  }
  return best
 }
 // The rider aims at the deck. Assist can centre a close approach,
 // but never move a skier sideways onto a rail once the skis release.
 function seekLine(v){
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
  return seekAir(x,z,yaw,v,snow,solid,sequence,lane)
 }
 // On a climb, start facing down the fall line.
 const gx=grade(Math.PI/2,4),gz=grade(0,4)
 if(hypot(gx,gz)>.04&&gx*sin(yaw)+gz*cos(yaw)<=0)yaw=atan2(gx,gz)
 return function advance(delta,{left,right,push,brake}){
  const turn=Number(!!left)-Number(!!right)
  for(let remaining=min(.2,delta);remaining>0;){
   let dt=min(remaining,1/60)
   remaining-=dt;elapsed+=dt
   if(airborne&&elapsed-takeoff<jump.duration){
    const d=(elapsed-takeoff)*jump.speed
    x=jump.x+d*sin(yaw);z=jump.z+d*cos(yaw)
    continue
   }
   if(airborne){
    airborne=false
    const d=jump.duration*jump.speed
    x=jump.x+d*sin(yaw);z=jump.z+d*cos(yaw)
    speed=jump.speed*hypot(1,jump.landing)
    dt=elapsed-takeoff-jump.duration
    // At the foot of a trail ledge look back across the bank. Leave
    // enough time for a carved turn before the next load and release.
    if(jump.edge==='off'&&!turn&&!brake){
     target=seekAir(x,z,yaw,jump.speed,snow,solid,sequence,lane,-jump.side)
    }
   }
   if(jump&&elapsed-takeoff>jump.duration+.96)jump=null
   const rate=turn*1.65/(1+.075*speed)
   if(brake||speed<7){
    target=null;search=max(search,elapsed+.28)
   }else if(turn&&target&&target.remaining==null){
    // Taking the controls on approach cancels the magnetic pull.
    // Keep an imminent pop only for a lip already under the skis.
    const d=hypot(target.x-x,target.z-z)
    if(d<speed*.52)target.remaining=d
    else {target=null;search=elapsed}
   }else if(!target&&elapsed>=search){
    const v=speed/hypot(1,grade(yaw,2))
    target=turn?carveLip(rate,v):seekLine(v)
    search=elapsed+.18
   }
   let assist=0
   if(target&&target.remaining==null){
    const dx=target.x-x,dz=target.z-z
    const correction=atan2(dx*cos(yaw)-dz*sin(yaw),dx*sin(yaw)+dz*cos(yaw))
    assist=dt>0?max(-.8,min(.8,correction/dt)):0
    yaw+=assist*dt
   }
   yaw+=rate*dt
   // Yaw increases left, but the shared skier banks positive to the right.
   lean+=(-(turn+assist*.7)*min(.66,speed*.06)-lean)*(1-exp(-7*dt))
   brace+=((brake?1:0)-brace)*(1-exp(-11*dt))
   const slope=grade(yaw,1.8)
   const acc=9.81*slope/hypot(1,slope)
   if(stroke>=1&&push&&!brake&&speed<8)stroke=0
   stroke=min(1,stroke+dt*(.85+.075*speed))
   const thrust=push?max(0,4-speed*.5):0
   speed=max(0,min(28,speed+dt*(acc+thrust-.42-.009*speed*speed-1.6*Math.abs(lean)-(brake?15:0))))
   const step=dt*speed/hypot(1,slope),nx=x+step*sin(yaw),nz=z+step*cos(yaw)
   if(target){
    const dist=target.remaining??hypot(target.x-x,target.z-z)
    if(target.remaining!=null)target.remaining-=step
    if(dist<=step){
     // Recheck the actual contact point and heading. A changed line
     // can turn a predicted rotation into a straight air or no jump.
     const u=x+dist*sin(yaw),w=z+dist*cos(yaw)
     const horizontal=speed/hypot(1,grade(yaw,1.8))
     if(target.rail){
      const rail=target.rail,dx=rail.x-u,dz=rail.z-w,X=sin(rail.yaw),Z=cos(rail.yaw)
      jump=cos(rail.yaw-yaw)>.99&&Math.abs(dx*Z-dz*X)<.06?
       grind(rail,horizontal,snow,solid,target.sign,dx*X+dz*Z):null
      if(jump)yaw=rail.yaw
     }else jump=target.edge?crossEdge(u,w,yaw,horizontal,snow,solid,lane,sequence,target.side):
      launch(u,w,yaw,horizontal,snow,solid,sequence)
     target=null
     if(jump){
      airborne=true
      takeoff=elapsed-(step-dist)/horizontal
      search=takeoff+jump.duration+3
      sequence=Math.floor(4*Math.random())
      x=jump.x+(step-dist)*sin(yaw);z=jump.z+(step-dist)*cos(yaw)
      lean=brace=0;stroke=1
      continue
     }
    }
   }
   const floor=height(nx,nz)
   if(!Number.isFinite(floor)||Math.abs(nx)>32000||Math.abs(nz)>32000||solid(nx,nz,.55)>floor+.45||Math.abs(floor-height(x,z))>1.1){speed=0;target=null;continue}
   x=nx;z=nz
   dip+=(min(.88,max(-.42,.12+Math.atan(grade(yaw,7))))-dip)*(1-exp(-5*dt))
  }
  const skid=brace*min(1,speed/4),tuck=min(1,max(0,(speed-11)/10))*(1-skid)
  const approach=target&&airPose(target,-(target.remaining??hypot(target.x-x,target.z-z))/speed)
  const air=approach??airPose(jump,elapsed-takeoff)
  const y=(air?.y??snow(x,z))+1.64-.24*tuck*(1-(air?.ready||0))-.16*skid-(air?.compression||0)
  return {elapsed,state:[x+25*sin(yaw)*cos(dip),y-25*sin(dip),z+25*cos(yaw)*cos(dip),25,-yaw,dip],
   rider:{x,z,yaw,air,stroke,gaze:yaw,dip,speed,lean,tuck,skid,own:true,roll:lean*.36,tour:null,deck:null}}
 }
}
