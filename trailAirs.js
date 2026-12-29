import {crossEdge,airPose,launch} from './airs.js'

const {sin,cos,hypot,abs,atan2}=Math
const point=(j,t)=>[j.x+sin(j.yaw)*t*j.speed,j.z+cos(j.yaw)*t*j.speed]

// Connect two points and match the incoming and outgoing velocities.
function join(a,b,span,t){
 const u=t/span,v=1-u
 return [0,1].map(k=>a[k]*v*v*(1+2*u)+b[k]*u*u*(1+2*v)+t*v*v*a[k+2]-(span-t)*u*u*b[k+2])
}
const endOf=(j,d)=>[...point(j,d),sin(j.yaw)*j.speed,cos(j.yaw)*j.speed]

// Piste films run at ten samples a second. Validate each roller or
// paired ledge jump, including its approach and rejoin, before editing.
export function trailAirs(xs,zs,stop,snow,solid,lane){
 const jumps=[]
 const position=i=>[xs[i],zs[i],5*(xs[i+1]-xs[i-1]),5*(zs[i+1]-zs[i-1])]
 function lip(i,side,off){
  const [x,z,vx,vz]=position(i),speed=hypot(vx,vz)
  if(speed<9||speed>21||lane(x,z)<.5)return
  const X=vx/speed,Z=vz/speed
  if(abs(snow(x+4*X,z+4*Z)-snow(x-4*X,z-4*Z))>1.85)return
  let w=.5
  while(w<8&&lane(x+side*Z*w,z-side*X*w)>.5)w+=.5
  if(w>=8)return
  const angle=atan2(X,Z)+side*(off ? .19 : -.25)
  for(const inset of off?[-.75,-.25]:[1.1,.45,0]){
   const d=side*(w+inset)
   const j=crossEdge(x+Z*d,z-X*d,angle,speed,snow,solid,lane,jumps.length+(off?0:1),off?side:-side)
   if(j?.edge===(off?'off':'on'))return {...j,time:i/10}
  }
 }
 function detour(i,k,out,back){
  const last=back||out
  const start=i-23,end=k+Math.ceil(last.duration*10)+23
  if(end>=stop-6)return
  const a=position(start),b=endOf(out,0),c=endOf(out,out.duration)
  const d=back&&endOf(back,0),e=endOf(last,last.duration),f=position(end)
  const line=[]
  for(let n=start;n<=end;n++){
   const t=(n-i)/10,u=(n-k)/10
   const p=t<0?join(a,b,2.3,t+2.3):t<out.duration?point(out,t):
    u<0?join(c,d,(k-i)/10-out.duration,t-out.duration):
    u<last.duration?point(last,u):join(e,f,(end-k)/10-last.duration,u-last.duration)
   const [x,z]=p,h=snow(x,z)
   if(hypot(x-xs[n],z-zs[n])>(back?12:2.5)||solid(x,z,1.6)>h+.45)return
   if(!back&&lane(x,z)<.5)return
   if(t>out.duration&&u<0&&lane(x,z)>.5)return
   if(line.length){
    const [px,pz]=line.at(-1),step=hypot(x-px,z-pz)
    if(step<.72||step>(back?2.45:2.95)||solid((x+px)/2,(z+pz)/2,1.6)>h+.45)return
    if(line.length>1){
     const [qx,qz]=line.at(-2)
     if(hypot(x-2*px+qx,z-2*pz+qz)>.125)return
    }
    if((t<0||t>out.duration+.1&&u<0||u>last.duration+.1)&&abs(h-snow(px,pz))>.72*step)return
   }
   line.push(p)
  }
  line.forEach(([x,z],n)=>{xs[start+n]=x;zs[start+n]=z})
  jumps.push(out)
  if(back)jumps.push(back)
  return true
 }
 search:for(let i=40;i<stop-85;i+=3){
  for(const side of [1,-1]){
   const out=lip(i,side,true)
   if(!out)continue
   for(const gap of [17,22,27]){
    const k=i+Math.ceil(out.duration*10)+gap,back=lip(k,side,false)
    if(back&&detour(i,k,out,back)){i=k+115;continue search}
   }
  }
 }
 // For an in-piste roller, straighten a short section of the carve.
 // Look for a convex break in grade over several ski lengths before
 // doing the more expensive snow, traffic and runout checks.
 for(let i=40;i<stop-48;i+=2){
  if(jumps.some(j=>abs(j.time-i/10)<7))continue
  const x=xs[i],z=zs[i],dx=xs[i+9]-x,dz=zs[i+9]-z,speed=hypot(dx,dz)/.9
  if(speed<12||speed>28||lane(x,z)<.5)continue
  const X=dx/(speed*.9),Z=dz/(speed*.9)
  if(2*snow(x,z)-snow(x-5*X,z-5*Z)-snow(x+5*X,z+5*Z)<.32)continue
  const j=launch(x,z,atan2(dx,dz),speed,snow,solid,jumps.length)
  if(j&&detour(i,i,{...j,time:i/10}))i+=76
 }
 return jumps.sort((a,b)=>a.time-b.time)
}

export function trailPose(jumps,t){
 const j=jumps.find(j=>t>=j.time-.52&&t<=j.time+j.duration+.96)
 return j?airPose(j,t-j.time):null
}
