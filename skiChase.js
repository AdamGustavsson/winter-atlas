// Sweep a widening corridor from the skier to the chase lens. At an
// eave, rotate the boom toward the open side before raising it. Shooting
// straight up over a nearby roof can move the camera 20 m in one frame.
const {sin,cos,abs,min,max,atan2,acos,exp}=Math
export function skiChase(){
 let offset=0
 return function follow(x,y,z,heading,back,dt,height,solid,wall){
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
  let rise=3
  for(const f of [.25,.5,.75,1]){
   const u=x-sin(angle)*back*f,v=z-cos(angle)*back*f
   rise=max(rise,(max(height(u,v)+1.1,solid(u,v,.6)+.6)-y)/f)
  }
  return [x,y,z,Math.hypot(back,rise),-angle,atan2(rise,back)]
 }
}
