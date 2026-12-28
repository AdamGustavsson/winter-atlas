import {MathUtils} from 'three'

// A street can run through the bounding boxes of several pitched roofs.
// Use projected triangles for the final clearance, including roof overhangs.
function distance(vertices,a,b,x,z,limit){
 let best=limit*limit
 for(let i=a;i<b;i+=18){
  let positive=true,negative=true
  for(let j=0;j<3;j++){
   const k=i+j*6,l=i+(j+1)%3*6
   const u=vertices[k]/4-x,v=vertices[k+2]/4-z
   const dx=vertices[l]/4-x-u,dz=vertices[l+2]/4-z-v
   const cross=u*dz-v*dx
   positive&&=cross>0;negative&&=cross<0
   const t=MathUtils.clamp(-(u*dx+v*dz)/(dx*dx+dz*dz||1),0,1)
   best=Math.min(best,(u+t*dx)**2+(v+t*dz)**2)
  }
  if(positive||negative)return 0
 }
 return Math.sqrt(best)
}

// Ease upwards before reaching a façade. Check the first part of the
// sightline too, so orbiting past a courtyard still reveals the street.
// This changes only the rendered eye, leaving zoom and orbit reversible.
export function townCamera(vertices,shells){
 const homes=shells.filter(b=>Math.abs(b.x+240)<1400&&Math.abs(b.z+3200)<1800)
 return (eye,x,y,z)=>{
  if(eye.y>1400||Math.abs(eye.x+240)>1300||Math.abs(eye.z+3200)>1700)return
  const dx=x-eye.x,dz=z-eye.z,length=Math.hypot(dx,dz)
  const reach=Math.min(length*.40,14),n=Math.ceil(reach/2)
  let rise=0
  for(const house of homes){
   const {x:X,z:Z,w,d,top,a,b}=house
   if(top+3<Math.min(y,eye.y)||Math.abs(eye.x-X)>w+reach+8||Math.abs(eye.z-Z)>d+reach+8)continue
   for(let j=0;j<=n;j++){
    const t=j*reach/((n||1)*(length||1)),u=eye.x+t*dx,v=eye.z+t*dz
    if(Math.abs(u-X)>w+8||Math.abs(v-Z)>d+8)continue
    const lift=(top+2.6-y*t)/(1-t)-eye.y
    if(lift<=rise)continue
    const gap=distance(vertices,a,b,u,v,8)
    const weight=(1-MathUtils.smoothstep(gap,1.35,4.6))*(1-MathUtils.smoothstep(j/(n||1),.3,1))
    rise=Math.max(rise,lift*weight)
   }
  }
  eye.y+=rise
 }
}
