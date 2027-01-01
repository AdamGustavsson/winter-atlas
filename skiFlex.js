// Each running edge has two flexible spans with a rigid binding plate.
// The top, sidewalls, steel edges and projected shadow share this bend.
export const flexVertex=`
 uniform vec4 boardFlex;
 vec3 flexBoard(vec3 p,inout vec3 n){
  if(surf.w<-.5 && surf.w>-2.5){
   vec2 ends=surf.w< -1.5 ? boardFlex.zw:boardFlex.xy;
   float span=p.z>0.?.73:.61;
   float u=max(0.,abs(p.z)-.25)/span;
   float bend=p.z>0.?ends.x:ends.y;
   p.y+=bend*u*u;
   n.z-=n.y*sign(p.z)*2.*bend*u/span;
  }
  return p;
 }
`

export function flexGeometry(g,k){
 const tag=g.attributes.surf
 for(let i=0;i<tag.count;i++)tag.setW(i,k<0?-1:-2)
 return g
}

// Underdamped wood core. Exact solution for constant deflection target
// over a frame, including a cut or a long pause between camera views.
function span(frequency){
 const decay=17,w=frequency*Math.PI*2
 let x=0,v=0
 return (target,dt,cut)=>{
  if(cut){x=target;v=0}
  else if(dt>0){
   const damp=Math.exp(-decay*dt),c=Math.cos(w*dt),s=Math.sin(w*dt)
   const d=x-target,b=(v+decay*d)/w
   x=target+damp*(d*c+b*s)
   v=damp*(v*c-(decay*b+w*d)*s)
  }
  return x
 }
}

export function flexSki(){
 const tip=span(9),tail=span(12)
 return (out,k,dt,cut,weight,board,root,foot,along,roll,snow)=>{
  // Estimate snow support just before rocker rises, using the physical
  // ski length. On edge the shoulder is wider than the waist, so the
  // outside ski must bow farther to follow the same plane of snow.
  const length=board.length/184
  function end(z,width,respond){
   let deflection=0
   if(weight>0){
    const d=z*length
    const half=width*board.waist/108
    const x=root.x+foot.x+d*along.x,y=root.y+foot.y+d*along.y,z0=root.z+foot.z+d*along.z
    const dx=half*(roll.y*along.z-roll.z*along.y)
    const dy=half*(roll.z*along.x-roll.x*along.z)
    const dz=half*(roll.x*along.y-roll.y*along.x)
    const lift=Math.max(snow(x+dx,z0+dz)-y-dy,snow(x-dx,z0-dz)-y+dy)
    const alignment=roll.y/Math.max(.25,1-along.y*along.y)
    const scale=z>0?2.45:1.88
    const target=lift*scale/Math.max(.5,alignment)
    if(Number.isFinite(target))deflection=Math.min(.058,Math.max(-.012,target))*weight
   }
   const bend=respond(deflection,dt,cut)
   return Math.min(.069,Math.max(-.016,bend))
  }
  const i=k<0?0:2
  out.setComponent(i,end(.715,.068,tip))
  out.setComponent(i+1,end(-.68,.064,tail))
 }
}
