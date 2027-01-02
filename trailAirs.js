import {grind} from './grinds.js'
import {crossEdge,airPose,launch,styleAir} from './airs.js'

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
export function trailAirs(xs,zs,stop,snow,solid,lane,random=Math.random,rails=[],style){
 const jumps=[]
 // Each rider has a preference among the tricks a lip actually allows.
 // Preferences never enter the score used to compare takeoffs.
 const preference=()=>Math.floor(random()*4)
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
   const j=crossEdge(x+Z*d,z-X*d,angle,speed,snow,solid,lane,preference(),off?side:-side)
   if(j?.edge===(off?'off':'on'))return {...j,time:i/10}
  }
 }
 function detour(i,k,out,back,joinFrames=23){
  const last=back||out
  const start=i-joinFrames,end=k+Math.ceil(last.duration*10)+joinFrames
  if(start<1||end>=stop-6)return
  const a=position(start),b=endOf(out,0),c=endOf(out,out.duration)
  const d=back&&endOf(back,0),e=endOf(last,last.duration),f=position(end)
  const line=[]
  for(let n=start;n<=end;n++){
   const t=(n-i)/10,u=(n-k)/10
   const p=t<0?join(a,b,joinFrames/10,t+joinFrames/10):t<out.duration?point(out,t):
    u<0?join(c,d,(k-i)/10-out.duration,t-out.duration):
    u<last.duration?point(last,u):join(e,f,(end-k)/10-last.duration,u-last.duration)
   const [x,z]=p,h=snow(x,z)
   if(hypot(x-xs[n],z-zs[n])>(back?12:out.rail?6:2.5)||solid(x,z,1.6,out.rail)>h+.45)return
   if(!back&&lane(x,z)<.5)return
   if(t>out.duration&&u<0&&lane(x,z)>.5)return
   if(line.length){
    const [px,pz]=line.at(-1),step=hypot(x-px,z-pz)
    if(step<.72||step>(back?2.45:2.95)||solid((x+px)/2,(z+pz)/2,1.6,out.rail)>h+.45)return
    if(line.length>1){
     const [qx,qz]=line.at(-2)
     if(hypot(x-2*px+qx,z-2*pz+qz)>.125)return
    }
    if((t<0||t>out.duration+.1&&u<0||u>last.duration+.1)&&abs(h-snow(px,pz))>.88*step)return
   }
   line.push(p)
  }
  return ()=>{
   line.forEach(([x,z],n)=>{xs[start+n]=x;zs[start+n]=z})
   jumps.push(out)
   if(back)jumps.push(back)
  }
 }
 // For an in-piste roller, straighten a short section of the carve.
 // Look for a convex break in grade over several ski lengths before
 // doing the more expensive snow, traffic and runout checks.
 const candidates=[]
 for(let i=20;i<stop-21;i++){
  const [x,z,vx,vz]=position(i)
  if(hypot(vx,vz)<(style==='jibber'?9:12)||lane(x,z)<.5)continue
  const dx=xs[i+9]-x,dz=zs[i+9]-z,L=hypot(dx,dz),speed=L/.9
  if(speed<(style==='jibber'?9:12)||speed>28)continue
  const X=dx/L,Z=dz/L
  if(2*snow(x,z)-snow(x-5*X,z-5*Z)-snow(x+5*X,z+5*Z)<.32)continue
  const j=launch(x,z,atan2(dx,dz),speed,snow,solid,preference())
  if(!j||style==='carver'&&j.drop>4)continue
  if(style==='carver')Object.assign(j,{trick:'straight',butter:false,withGrab:false})
  // Prefer smooth in-runs where the rider can load against the lip.
  const approach=(snow(x-7*X,z-7*Z)-j.y)/7
  const setup=Math.max(0,1-6*abs(j.grade-approach)-2*abs(j.grade))
  const value=.4+Math.min(1.35,j.duration)+.18*Math.min(2,j.relief)-1.4*j.grade-2*abs(j.grade-approach)+setup
  candidates.push({i,value,j})
 }
 // A reachable rail competes with nearby rolls. Follow the actual
 // deck, with room for a lateral carve both onto and off the line.
 for(const rail of style==='carver'?[]:rails){
  const X=sin(rail.yaw),Z=cos(rail.yaw)
  for(let i=18;i<stop-32;i++){
   const dx=rail.x-xs[i],dz=rail.z-zs[i]
   if(abs(dx)>14||abs(dz)>14||abs(dx*Z-dz*X)>5)continue
   const lead=dx*X+dz*Z
   // A skier accelerating through a box can be well ahead of the
   // approach pace by the dismount. Try both the short approach and
   // the full manoeuvre, each measured from the unedited line.
   let sign
   for(const ahead of [9,15]){
    const vx=xs[i+ahead]-xs[i],vz=zs[i+ahead]-zs[i],length=hypot(vx,vz),speed=length*10/ahead
    if(vx*X+vz*Z<.85/.9*length||abs(lead+.45-speed*.44)>1.4)continue
    sign??=preference()<2?1:-1
    const j=grind(rail,speed,snow,solid,sign,lead)
    if(j)candidates.push({i,j,value:1.75+2*(j.leave-j.enter)-abs(j.enter-.44)})
   }
  }
 }
 // Compare whole lines. A long air can cost the next two takeoffs.
 // Keep the best run so far at each possible end of recovery, including
 // the approach and rejoin needed to keep the skis on a smooth path.
 const plans=[{end:0,score:0}]
 // A longer entry and exit can accommodate changes of speed on a
 // steeper landing. Reserve the actual frames used by each option.
 // The shorter turns of a jibber can need a full two seconds to match
 // the piste velocity again after a long flight. Test the longer join
 // against the same curvature, clearance and recovery constraints.
 const joins=style==='jibber'?[10,15,20]:[10,15]
 const options=candidates.flatMap(c=>(c.j.rail?[16]:joins).map(frames=>({
  ...c,frames,start:c.i-frames-1,end:c.i+Math.ceil(c.j.duration*10)+frames+1
 })))
 for(const {i,j,value,start,end,frames} of options.sort((a,b)=>a.end-b.end)){
  const prev=plans.findLast(p=>p.end<=start)
  if(!prev||prev.score+value<=plans.at(-1).score)continue
  const apply=detour(i,i,{...j,time:i/10},null,frames)
  if(apply)plans.push({end,score:prev.score+value,prev,apply})
 }
 for(let plan=plans.at(-1);plan.apply;plan=plan.prev)plan.apply()
 if(style==='carver')return jumps.sort((a,b)=>a.time-b.time)
 search:for(let i=40;i<stop-85;i+=3){
  if(jumps.some(j=>j.time+j.duration>i/10-4&&j.time<i/10+6))continue
  for(const side of [1,-1]){
   const out=lip(i,side,true)
   if(!out)continue
   for(const gap of [17,22,27]){
    const k=i+Math.ceil(out.duration*10)+gap,back=lip(k,side,false)
    if(!back||jumps.some(j=>j.time>i/10&&j.time<k/10+back.duration+4))continue
    const apply=detour(i,k,out,back)
    if(apply){apply();i=k+115;continue search}
   }
  }
 }
 // On linked jumps try another eligible trick before repeating one.
 // Do this in ride order, after the line and landings are settled.
 jumps.sort((a,b)=>a.time-b.time)
 for(let i=1;i<jumps.length;i++){
  const j=jumps[i],prev=jumps[i-1]
  if(j.rail||j.time-prev.time>10||j.trick!==prev.trick||j.butter!==prev.butter)continue
  const side=prev.sign>0?2:0
  for(const style of [side,side+1]){
   const other=styleAir(j,style,snow,solid)
   jumps[i]=other
   if(other.trick!==prev.trick||other.butter!==prev.butter)break
  }
 }
 if(style==='jibber')for(const [i,j] of jumps.entries()){
  if(j.rail||j.edge)continue
  if(j.duration>=1.55&&j.peak>2.8&&i%2===0)Object.assign(j,{trick:'720',butter:false,withGrab:false})
  else if(j.duration>=.93&&j.peak>1.2&&i%3===1)Object.assign(j,{trick:'spread eagle',butter:false,withGrab:false})
  else if(j.trick==='grab'&&i%2)Object.assign(j,{trick:'kick grab',kick:true})
 }
 return jumps
}

export function trailPose(jumps,t){
 const i=jumps.findIndex(j=>t>=j.time-.52&&t<=j.time+j.duration+.96)
 if(i<0)return null
 const j=jumps[i],next=jumps[i+1],end=j.time+j.duration
 // On linked cliffs the landing and preload overlap. Blend only the
 // grounded stance and always hand off before the next extension.
 if(next?.steep&&t>=end&&t>=next.time-.52){
  const b=airPose(next,t-next.time)
  const start=Math.max(end+.15,next.time-.52),finish=Math.min(end+.96,next.time-.18)
  if(t>=finish)return b
  const a=airPose(j,t-j.time)
  if(t<=start)return a
  const u=(t-start)/(finish-start),w=u*u*(3-2*u)
  for(const key of ['ready','sink','fold','hands','compression','flex','grade','load','reach'])
   a[key]+=(b[key]-a[key])*w
  return a
 }
 return airPose(j,t-j.time)
}
