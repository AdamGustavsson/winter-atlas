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

// Resolve in the wall frame. Only the incoming normal component decides
// whether a hip brushes the obstacle or the skier leaves their feet.
export function resolveHit({nx,nz},speed,yaw,scale,side){
 const X=sin(yaw),Z=cos(yaw)
 const into=max(0,-X*nx-Z*nz),normal=into*speed/scale
 const lateral=nx*Z-nz*X,sign=abs(lateral)>.035?Math.sign(lateral):side
 const hard=normal>=6.8,severity=min(1,normal/16)
 const tangent=speed*abs(lateral),course=yaw+sign*atan2(into,abs(lateral))
 const crash={hard,sign,severity,speed,normalX:nx,normalZ:nz,time:0}
 if(!hard){
  const pace=max(0,tangent-.31*normal)
  return {speed:pace,yaw:pace>.2?course+sign*.025:yaw,crash:normal>1.3?crash:null}
 }
 // Friction dissipates the slide along the wall. A small recoil lets
 // the skier fall clear of the obstacle even on a square hit.
 const along=min(tangent*.65,10),recoil=min(2.6,.15*normal)
 const vx=along*sin(course)+nx*recoil,vz=along*cos(course)+nz*recoil
 return {speed:hypot(vx,vz),yaw,crash,slide:{vx,vz,yaw,turn:course-yaw+sign*.2}}
}

export function slideStep(slide,t,dt){
 const pace=hypot(slide.vx,slide.vz)
 const decay=pace&&t<1.12?max(0,exp(-2.5*dt)-.94*dt/pace):0
 const dx=slide.vx*dt*(1+decay)*.5,dz=slide.vz*dt*(1+decay)*.5
 slide.vx*=decay;slide.vz*=decay
 // Turn the boots while there is still momentum to carry them.
 // Peak yaw speed early, then settle to rest as the hip plants.
 const q=min(1,t/.78),turned=q*q*(6-8*q+3*q*q)
 const look=min(1,t/1.16)
 return {dx,dz,speed:pace*decay,yaw:slide.yaw+slide.turn*turned,
  view:slide.yaw+slide.turn*look*look*(3-2*look)}
}
