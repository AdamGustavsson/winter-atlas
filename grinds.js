// The same sloping deck drives the fixture, the two binding contacts
// and the trajectory. Travel along its centre, with a pop at each end.
const {sin,cos,hypot,abs,max}=Math
const g=9.81
export function grind(rail,speed,snow,solid,sign,lead=.44*speed-.45){
 if(speed<8||speed>21||abs(rail.grade)>.55)return null
 const {yaw,grade,length}=rail,X=sin(yaw),Z=cos(yaw)
 const bed=d=>snow(rail.x+d*X,rail.z+d*Z)
 const deck=d=>rail.y-grade*d
 const enter=(lead+.45)/speed,leave=(lead+length-.45)/speed
 if(enter<.32||enter>.62||leave-enter<.28)return null
 const y=bed(-lead),slope=(bed(-lead-2)-y)/2
 const vy=(deck(.45)-y)/enter+.5*g*enter
 const pop=vy+speed*slope,catchSpeed=g*enter-vy-speed*grade
 if(pop<1||pop>4.5||catchSpeed<.25||catchSpeed>5)return null
 const exit=length-.45,up=1.65-speed*grade
 const height=t=>t<enter?y+t*(vy-.5*g*t):t<leave?deck(t*speed-lead):
  deck(exit)+(t-leave)*(up-.5*g*(t-leave))
 let peak=0
 for(let i=1;i<=200;i++){
  const t=i*.01,d=t*speed-lead,gap=height(t)-bed(d)
  if(!Number.isFinite(gap)||gap>10||y-bed(d)>10)return null
  if(d>=0&&d<=length&&height(t)<deck(d)-.001)return null
  if(gap<=0){
   if(t-leave<.28)return null
   let a=t-.01,b=t
   for(let k=0;k<12;k++){
    const m=(a+b)/2
    if(height(m)>bed(m*speed-lead))a=m
    else b=m
   }
   const duration=(a+b)/2,end=duration*speed-lead
   const landing=(bed(end-1)-bed(end+1))/2,drop=y-bed(end)
   const impact=(g*(duration-leave)-up-landing*speed)/hypot(1,landing)
   if(!(drop>=0&&drop<=10&&landing>-.08&&landing<.92&&impact>1&&impact<10.5))return null
   for(let r=-lead;r<end+8;r+=.25){
    const x=rail.x+r*X,z=rail.z+r*Z,h=bed(r)
    if(solid(x,z,1,rail)>h+.45||abs(snow(x+.5*Z,z-.5*X)-snow(x-.5*Z,z+.5*X))>.62)return null
    if(r>=end&&abs(h-bed(r+.25))>.28)return null
   }
   return {x:rail.x-lead*X,z:rail.z-lead*Z,y,yaw,grade:slope,speed,duration,drop,peak,landing,impact,
    sign,rail,enter,leave,height,trick:rail.isRail?'rail grind':'box slide'}
  }
  peak=max(peak,gap)
 }
 return null
}
