// Sweep a widening corridor from the skier to the chase lens. At an
// eave, rotate the boom toward the open side before raising it. Shooting
// straight up over a nearby roof can move the camera 20 m in one frame.
const {sin,cos,abs,min,max,atan2,acos,exp}=Math
// Extra lift authority begins at a 45° look-down angle.
const steep=(rise,back)=>min(1,max(0,rise/back-1))
export function skiChase(){
 let offset=0,lastX,lastY,lastZ,lastRise,lastAngle,lastTarget,wasAir=false
 const profile=new Float64Array(19)
 return function follow(x,y,z,heading,back,dt,height,solid,wall,rider){
  if(!dt&&lastRise!=null&&x===lastX&&y===lastY&&z===lastZ)
   return [x,y,z,Math.hypot(back,lastRise),-lastAngle,atan2(lastRise,back)]
  // Ease back behind the skier when the corner passes. A change to a
  // paused frame must leave the lens in exactly the same place.
  let angle=heading+offset*exp(-dt*3.4)
  if(wall(x,z,back+4)){
   // Anticipate a corner along the direction of travel. Start the
   // turn before the roof approaches the line of sight.
   const lead=min(2.4,max(0,back-7))
   const from=angle
   if(lead&&dt>0){
    const u=x+lead*sin(heading),v=z+lead*cos(heading)
    if(!wall(u,v,.35))sweep(u,v)
    angle=from+min(2.1*dt,max(-2.1*dt,angle-from))
   }
   sweep(x,z)
  }
  function sweep(x,z){
   for(let n=1;n<=8;n++){
    const d=back*n/8,r=min(2.55,.7*d+.49)
    const hit=wall(x-d*sin(angle),z-d*cos(angle),r)
    if(!hit)continue
    const normal=atan2(-hit.nx,-hit.nz)
    const gap=atan2(sin(normal-angle),cos(normal-angle))
    // Solve the tangent to the face in the boom's horizontal circle.
    const limit=acos(min(1,max(-1,cos(gap)+hit.depth/d)))
    const side=abs(gap)>3&&offset?Math.sign(offset):Math.sign(gap)
    angle+=side*max(0,abs(gap)-limit)
   }
  }
  offset=angle-heading
  const dx=sin(angle),dz=cos(angle)
  let rise=3
  for(let i=1;i<=4;i++){
   const f=i*.25,u=x-dx*back*f,v=z-dz*back*f
   const h=profile[8-2*i]=height(u,v)
   // main.js lifts the lens to at least 2.4 m above snow. Include that
   // floor in the competition forecast so the lift can happen gradually.
   rise=max(rise,(max(h+(rider&&i===4?2.4:1.1),solid(u,v,.6)+.6)-y)/f)
  }
  if(rider){
   const air=!!rider.air?.airborne,speed=rider.speed
   const step=back/8
   // A narrow convex break can hide the skier between their shoulders
   // and the first quarter of the boom. Keep this check even at rest.
   profile[7]=height(x-step*dx,z-step*dz)
   rise=max(rise,(profile[7]+.6-y)*8)
   let desired=rise
   if(speed>4&&lastRise!=null&&dt>0){
    // Share one height profile across all future sightlines. Index 0 is
    // the lens, 8 the skier. A step takes longer on steep ground.
    for(let i=3;i<8;i+=2)profile[8-i]=height(x-step*i*dx,z-step*i*dz)
    const origin=profile[8]=height(x,z)
    // In air the lens needs to see the landing before the skis get
    // there. Recover the current ballistic velocity from two frames.
    const vy=air&&wasAir?(y-lastY)/dt-4.905*dt:0
    const horizontal=air&&wasAir?Math.hypot(x-lastX,z-lastZ)/dt:speed
    let t=0
    for(let i=1;i<=10;i++){
     const k=8+i,floor=profile[k]=height(x+i*step*dx,z+i*step*dz)
     t+=air?step/horizontal:Math.hypot(step,floor-profile[k-1])/speed
     if(t>=.9)break
     const target=air?max(floor+1.05,y+t*(vy-4.905*t)):floor+y-origin
     let need=(profile[k-1]+.6-target)*8
     for(let j=1;j<=4;j++)need=max(need,(profile[k-2*j]+(j===4?2.4:1.1)-target)*4/j)
     // Discount distant clearances, fading the forecast to zero at .9 s.
     const margin=.7+.5*steep(need,back),a=min(1,(.9-t)/.5)
     desired=max(desired,rise+(need+margin-3*t-rise)*a*a*(3-2*a))
    }
    // A preload may turn into a jump. As the legs extend, stop
    // anticipating a ground path down the cliff under the skier.
    if(!air)desired-=(desired-rise)*(.3*(rider.load||0)+(rider.pop||0))
   }
   // Aim at the mean target over this interval, avoiding a full
   // frame of lead on slower displays as the horizon rises.
   const aim=((lastTarget??desired)+desired)*.5
   lastTarget=desired
   const prev=lastRise??rise,rate=aim>prev?12:4
   const delta=(aim-prev)*(1-exp(-rate*dt))
   // At a high angle the same pitch change requires more vertical
   // travel. Terrain and wall clearance still override this speed limit.
   const up=20+6*steep(prev,back)
   rise=max(rise,prev+min(up*dt,max(-12*dt,delta)))
   wasAir=air
  }
  lastRise=rise;lastAngle=angle;lastX=x;lastY=y;lastZ=z
  return [x,y,z,Math.hypot(back,rise),-angle,atan2(rise,back)]
 }
}
