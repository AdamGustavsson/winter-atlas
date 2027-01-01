import {fixedLifts} from './lifts.js'
import {drawLiftModel} from './liftModels.js'

const {abs,atan2,ceil,cos,hypot,max,min,sin,PI}=Math
const skip=()=>{}

// Read the detailed station only. Work in the same local metres as its
// drawing kit. Keep walls, glazing, pedestals, posts and exposed footings,
// leaving the hood, raised garages and the lanes below them separate.
function terminal(name,place,brace){
 const boxes=[],rail=name.startsWith('station:inclined_lift')
 const overhead=rail||name.startsWith('station:magic_carpet')?Infinity:0
 function block(_,x,y,z,w,h,d,rotation){
  if(rotation||h<(rail?.26:.48)||y-h/2>=overhead)return
  let low=y-h/2,high=y+h/2
  for(const p of boxes){
   if(p.x!==x||p.z!==z||p.w!==w||p.d!==d||low>p.high+.04||high<p.low-.04)continue
   p.low=min(p.low,low);p.high=max(p.high,high)
   return
  }
  boxes.push({x,z,w,d,low,high})
 }
 function rod(_,a,b,size){
  // The railing is fixed. Skip fine lattice work, turnstile arms
  // and fittings above the cable.
  if(min(a[1],b[1])>=overhead)return
  if(size>=.14||size>=.04&&a[1]===b[1]&&hypot(a[0]-b[0],a[2]-b[2])>.8)
   brace(a,b,size)
 }
 drawLiftModel(name,{block,rod,tube:skip,roundBox:skip,prism:skip,
  loft:skip,transfer:skip,mesh:skip,hexa:skip,oval:skip})
 for(const {x,z,w,d,low,high} of boxes)place(x,z,w,d,low,high)
}

// The pads and round shafts in the instance batch are twelve-sided.
// Retain the facets and their local orientation even very close to a post.
function cylinder(x,z,r,yaw){
 const edges=[]
 let u=x+r*sin(yaw),v=z+r*cos(yaw)
 for(let i=1;i<=12;i++){
  const a=yaw+i*PI/6,X=i===12?edges[0]:x+r*sin(a),Z=i===12?edges[1]:z+r*cos(a)
  edges.push(u,v,X,Z);u=X;v=Z
 }
 return edges
}

export function liftWalls(paths,ground,rectangle,add){
 function box(x,z,w,d,angle,low,high){
  // The renderer rotates about +Y. The wall helper rotates in (x,z).
  add(rectangle(x,z,w,d,-angle),high,low)
 }
 function beam(x,y,z,X,Y,Z,size){
  // A raking support has a small footprint near the snow. Split it
  // vertically so it never blocks the whole space below the truss.
  const yaw=atan2(X-x,Z-z),len=hypot(X-x,Z-z)
  const n=max(1,ceil(abs(Y-y)/.45)),half=(abs(Y-y)/n+size)/2
  for(let i=0;i<n;i++){
   const t=(i+.5)/n,u=x+(X-x)*t,v=z+(Z-z)*t,h=y+(Y-y)*t
   if(n>1&&abs(h-ground(u,v)-1)>2+size+len/n)continue
   box(u,v,size,len/n+size,yaw,h-half,h+half)
  }
 }
 function instance(key,x,y,z,yaw,range,w,h,d,colour,far){
  // A station has two display distances sharing the same placement.
  // Carriers, ropes, sheaves and fittings never supply collision shapes.
  if(far||typeof yaw!=='number')return
  if(key==='tube'){
   if(h>=.48)add(cylinder(x,z,w/2,yaw),y+h/2,y-h/2)
  }else if(key==='block'){
   if(h>=.35&&min(w,d)>.05)box(x,z,w,d,yaw,y-h/2,y+h/2)
  }else if(/^(chair|station|base|top|hall|panes):/.test(key)){
   const c=cos(yaw),s=sin(yaw)
   const world=([u,H,v])=>[x+c*u+s*v,y+H,z-s*u+c*v]
   terminal(key,(u,v,W,D,low,high)=>box(x+c*u+s*v,z-s*u+c*v,W,D,yaw,y+low,y+high),
    (a,b,size)=>beam(...world(a),...world(b),size))
  }
 }
 fixedLifts(paths.filter(l=>l.spans?.length),ground,instance,
  (a,b,w)=>beam(a.x,a.y,a.z,b.x,b.y,b.z,w),{structureOnly:true})
}
