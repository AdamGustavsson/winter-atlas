import {Vector3,MathUtils} from 'three'
import {nordicLine} from './nordicPath.js'

// The Trysil skier's 2.22 m push spacing also drives the programme,
// lateral transfer, planted poles and contact sounds in the valley.
export const lane=1.42
const step=2.22
const {abs,min,max,exp,cos,sin,hypot,atan2,atan,sqrt,PI}=Math
const {clamp,smoothstep:S,lerp:L}=MathUtils
const wrap=a=>atan2(sin(a),cos(a))
const styles=['classic','skate','double']
const names=['Classic','Skating','Double poling']
const windowAt=(t,a,b,fade=5)=>S(t,a-fade,a+fade)-S(t,b-fade,b+fade)
export function nordicCourse(snow,duration=660){
 const path=nordicLine(),length=path.getLength()
 const line=d=>path.getPointAt(clamp(d/length,0,1))
 function yaw(d,width=2){
  d=clamp(d,0,length)
  const a=line(d-width),b=line(d+width)
  return atan2(b.x-a.x,b.z-a.z)
 }
 function at(d,off=0){
  const p=line(d)
  if(off||d<0||d>length){
   const a=yaw(d),extra=d-clamp(d,0,length)
   p.x+=off*cos(a)+extra*sin(a)
   p.z+=extra*cos(a)-off*sin(a)
  }
  p.y=snow(p.x,p.z)
  return p
 }
 // The planner reads the same relief as the ski contact solver. Anticipate
 // sharp bends and bank into them before reaching the apex.
 const n=Math.ceil(length),ds=length/n
 const grades=[],limits=[],times=[0],pace=[]
 function read(arr,d){
  const u=clamp(d/ds,0,n),i=min(n-1,Math.floor(u))
  return L(arr[i],arr[i+1],u-i)
 }
 for(let i=0;i<=n;i++){
  const d=i*ds,a=at(d-6),b=at(d+6)
  const slope=(b.y-a.y)/max(1,hypot(b.x-a.x,b.z-a.z))
  const curvature=abs(wrap(yaw(d+3)-yaw(d-3)))/6
  const limit=sqrt(1.65/max(.01,curvature))
  grades.push(slope);limits.push(limit)
 }
 limits[n]=0
 for(let i=n-1;i>=0;i--)limits[i]=min(limits[i],sqrt(limits[i+1]**2+3.1*ds))
 for(let i=0;i<=n;i++){
  let h=0,cap=0
  for(let k=-4;k<=4;k++){
   const j=clamp(i+k,0,n)
   h+=grades[j]/9;cap+=limits[j]/9
  }
  const v=min(4.35-22*h,cap,limits[i])
  pace.push(clamp(v,0,6.6))
  if(i)times.push(times[i-1]+2*ds/(pace[i-1]+pace[i]))
 }
 const scale=times[n]/duration
 for(let i=0;i<=n;i++){times[i]/=scale;pace[i]*=scale}
 function position(d,speed,off,side,drive,brake,skate,poling,style,elapsed,free){
  const grade=read(grades,d),turn=wrap(yaw(d+3)-yaw(d-3))
  const p=at(d,off),along=yaw(d),direction=atan2(side,max(2.5,speed))
  const lean=clamp(-atan(turn*speed*speed/58.86)-.061*side,-.39,.39)
  const beat=d/step,ended=d>=length-.0001?'bouchet':''
  const effort=drive*S(speed,.08,1.65)*(1-S(speed,7.25,9.3))
  const glide=S(speed,3.8,6.4)*(1-effort)*(1-brake)
  const status=ended?'Finish':brake>.32?'Braking':speed<.2?'Push to start':effort<.23?'Gliding':names[style]
  return {nordic:true,free,elapsed,distance:d,speed,side,at:p,off,grade,direction,yaw:along+direction,lean,
   effort,drive,brake,skate,poling,glide,style:styles[style],beat,step,status,ended,grounded:true,braking:brake>.14,
   polePhase:effort>.32?beat/(skate+poling>.5?2:1):undefined}
 }
 // Change techniques where the terrain favours them. The skier first
 // leaves the grooves, then opens the skis on the wider skating deck.
 function weights(t){
  const pair=(a,b)=>windowAt(t,a,b,2)
  const skate=pair(78,203)+pair(271,387)+pair(493,578)
  const poling=pair(36,74)+pair(211,250)+pair(398,486)+pair(588,616)
  const across=(a,b)=>windowAt(t,a-2,b+2,1.75)
  return {skate,poling,off:lane*(1-across(78,203)-across(271,387)-across(493,578))}
 }
 function sample(t){
  t=clamp(t,0,duration)
  let a=0,b=n
  while(b-a>1){
   const mid=(a+b)>>1
   if(times[mid]>t)b=mid
   else a=mid
  }
  const dt=t-times[a],speed=L(pace[a],pace[b],dt/(times[b]-times[a]))
  const d=min(length,ds*a+.5*(pace[a]+speed)*dt)
  const {off,skate,poling}=weights(t)
  const side=(weights(t+.05).off-weights(t-.05).off)*10
  const coast=windowAt(t,382,391,2)+windowAt(t,440,450,2)+S(t,duration-6,duration-3)
  const brake=S(t,duration-3,duration-2)*(1-S(t,duration-.8,duration))
  return position(d,speed,off,side,1-coast,brake,skate,poling,skate>.5?1:poling>.5?2:0,t,false)
 }
 function takeOver(t){
  const start=sample(t>=duration-.25?duration-8:t)
  let {distance:d,speed,off,side,skate,poling,drive,brake}=start
  let style=styles.indexOf(start.style),align=style===1?0:lane,changing=false,show=0
  let carry=0,elapsed=0
  const dt=1/120
  const ease=(a,b,k)=>L(a,b,1-exp(-k*dt))
  function stepRide(steer,work,slow){
   const grade=read(grades,d),limit=read(limits,d)
   // Kicks alternate. On a double pole the largest impulse comes as the
   // elbows open, followed by a longer unloaded glide. Friction includes
   // the cost of crossing the classic grooves with edged skating skis.
   const phase=PI*d/step,inTrack=1-S(abs(abs(off)-lane),.05,.34)
   const kick=1+.22*cos(2*phase-4.1),stroke=1+.48*cos(phase-1.08)
   const grip=.31+.119*skate*inTrack-.038*inTrack
   const drag=.034*(1-.39*(1-drive)*S(speed,4,7))*speed**2
   const power=(2.88+.56*skate-.13*poling)/(1+.14*speed)
   const thrust=work*power*L(kick,stroke,poling)
   const loss=grip+drag+slow*4.85+abs(side)*.21
   const check=max(0,(speed-limit)*3.1)
   const a=thrust-9.81*grade-loss-check
   const next=clamp(speed+dt*a,0,10.3)
   d=min(length,d+.5*dt*(speed+next))
   speed=next
   if(d>=length-.0001){d=length;speed=side=brake=drive=0;return}
   const effort=S(speed,0,1.5)
   const snap=style!==1&&abs(abs(off)-lane)<.28
   const follow=align??(snap?Math.sign(off)*lane:null)
   const bound=2.13-.28*skate
   const target=steer?steer*1.72:follow==null?0:clamp((follow-off)*3.4,-1.7,1.7)
   side=ease(side,target*effort,7)
   off+=side*dt*effort
   if(abs(off)>bound&&off*side>0)side=0
   off=clamp(off,-2.13,2.13)
   if(follow!=null&&!steer&&abs(follow-off)<.004&&abs(side)<.025){
    off=follow;side=0;align=null
   }
   drive=ease(drive,work,6);brake=ease(brake,slow,8)
   skate=ease(skate,Number(style===1),4.3)
   poling=ease(poling,Number(style===2),4.3)
  }
  return (delta,keys={})=>{
   const steer=Number(keys.left||0)-Number(keys.right||0),slow=Number(keys.brake||0)
   const work=slow?0:Number(!!keys.push)
   // Read a fresh button press even if this redraw has no simulation tick.
   if(keys.jump&&!keys.cancelJump&&!changing){
    style=(style+1)%3
    align=style===1?0:(off<-.1?-lane:lane)
    show=elapsed+1.25
   }
   if(delta||keys.jump||keys.cancelJump)changing=!!keys.jump
   if(steer)align=null
   carry+=clamp(delta,0,.25)
   while(carry>=dt-1e-10&&d<length){carry-=dt;elapsed+=dt;stepRide(steer,work,slow)}
   const r=position(d,speed,off,side,drive,brake,skate,poling,style,elapsed,true)
   if(elapsed<show&&!r.ended&&!slow)r.status=names[style]
   return r
  }
 }
 return {length,at,yaw,sample,takeOver,snow}
}
