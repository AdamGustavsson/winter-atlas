// Survey-local offsets in metres, shared by the event drawing and contact
// checks. Only the two pillars touch the ground at an arch.
export const startGate={span:2.39,z:.95,r:.326,nets:[[2.38,-1.7,2.804,1.82,2,true],[2.804,1.82,4.74,7.76,3,false]]}
export const endGate={span:7.6,z:0,r:.543,nets:[[14,-31,8,-4,9,false],[8,-4,8,13,5,true],[8,13,12,32,6,true],[12,32,17,40,4,false]]}

export function courseObstacles(line,solid,height){
 if(!line)return solid
 const sides=[]
 for(const [[x,z,yaw],gate] of [[line.start,startGate],[line.finish,endGate]]){
  const u=Math.sin(yaw),v=Math.cos(yaw)
  const point=(a,b)=>[x+a*v+b*u,z-a*u+b*v]
  function add([x,z],[a,b],radius,tall){
   const dx=a-x,dz=b-z
   sides.push({x,z,dx,dz,div:1/(dx*dx+dz*dz||1),radius,tall,
    mx:(x+a)/2,mz:(z+b)/2,w:Math.abs(dx)/2+radius,h:Math.abs(dz)/2+radius})
  }
  for(const sign of [-1,1]){
   const pad=point(sign*gate.span,gate.z)
   add(pad,pad,gate.r+.022,3)
   for(const [a,b,c,d] of gate.nets)add(point(sign*a,b),point(sign*c,d),.047,1.16)
  }
 }
 // Return the separation and actual surface normal, including round ends
 // of the netting and the narrow arc at the side of each padded column.
 function closest(x,z,r){
  let near=null
  for(const s of sides){
   if(Math.abs(x-s.mx)>s.w+r||Math.abs(z-s.mz)>s.h+r)continue
   const a=x-s.x,b=z-s.z,t=Math.min(1,Math.max(0,(a*s.dx+b*s.dz)*s.div))
   const dx=a-t*s.dx,dz=b-t*s.dz,dist=Math.hypot(dx,dz),depth=r+s.radius-dist
   if(depth>0&&(!near||depth>near.depth))near={nx:dist?dx/dist:1,nz:dist?dz/dist:0,depth,tall:s.tall}
  }
  return near
 }
 const query=(x,z,r,ignore)=>{
  const base=solid(x,z,r,ignore),part=closest(x,z,r)
  return part?Math.max(base,height(x,z)+part.tall):base
 }
 query.wall=(x,z,r)=>solid.wall?.(x,z,r)??closest(x,z,r)
 query.rails=solid.rails
 return query
}
