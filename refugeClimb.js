// Final approach in the Grands Mulets film. The rocks are sampled from
// the hut survey. The exposed line and steelwork are an interpretation.
import {muletsSite,muletsStairs,stairPoint} from './muletsStairs.js'
const {cos,sin,PI,floor}=Math
const mix=(a,b,t)=>a+(b-a)*t
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const between=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t)})
const c=cos(muletsSite.a),s=sin(muletsSite.a)
function world(x,y,z){
 return {x:muletsSite.x+c*x-s*z,y:muletsSite.y+y,z:muletsSite.z+s*x+c*z}
}
// Attachment points on the rock, in the same frame as the landings.
const anchors=[[-16.04,-7.37,-5.22],[-15.32,-6.14,-5.26],[-14.51,-4.78,-5.24],
 [-13.7,-3.44,-5.22],[-12.88,-2.89,-5.27],[-11.77,-2.56,-5.45]]
function cable(i,t){
 const [x,y,z]=anchors[i],[a,b,d]=anchors[i+1],sag=4*t*(1-t)
 return [mix(x,a,t)-.09-.055*sag,mix(y,b,t)-.076*sag,mix(z,d,t)-.055*sag]
}
export function approachLine({beam,box}){
 for(const [x,y,z] of anchors){
  beam([x+.34,y,z+.13],[x-.125,y,z],.032,0x423e38,1)
  box(x-.071,y,z,.082,.113,.063,0xaead9d,0,1)
  box(x-.108,y,z,.038,.058,.081,0x555045,0,2)
 }
 for(let i=0;i<anchors.length-1;i++)for(let j=0;j<10;j++)
  beam(cable(i,j/10),cable(i,(j+1)/10),.026,0xe15d1d,1)
}
function ropeAt(x){
 const i=Math.max(0,Math.min(anchors.length-2,anchors.findLastIndex(a=>a[0]<=x)))
 return world(...cable(i,Math.max(0,Math.min(1,(x-anchors[i][0])/(anchors[i+1][0]-anchors[i][0])))))
}
// Progress in alternating footfalls. A boot stays on a particular tread
// for the entire transfer. Lift before swinging over the next nosing.
function stepAt(n,k){
 const a=2*floor((n+.5-(k<0?1:0))/2)+(k<0?1:0)
 const t=Math.max(0,n-a-.5)
 return {a,t,air:sin(PI*t)**2}
}
// One clock for the feet, the hands and the sounds of each climber.
// Jules slows as he transfers his grip onto the landing. Lou pauses
// briefly lower down before committing to the second half of the flight.
export function climbProgress(t,partner){
 const rock=t<40,s=t-(rock?34:40)
 if(rock)return 1+1.08*s+(partner?5.72+.095*sin(s*1.63):.08*sin(s*1.83))
 const pace=partner?7.69+.081*sin(s*1.55)-.25*ease((s-5.3)/1.33)
  :1.12+.09*sin(s*1.46)-.24*ease((s-3.31)/1.15)+.15*ease((s-9.85)/1.54)
 return pace+1.74*s
}
export function arrival(t,partner,height){
 if(!(t>=34&&t<52))return null
 const rock=t<40,elapsed=t-(rock?34:40)
 const n=climbProgress(t,partner)
 const dt=rock&&t>39.999?-.001:.001
 const cadence=(climbProgress(t+dt,partner)-n)/dt
 const pitch=rock?.21:muletsStairs.run
 function rockAt(i,side){
  const pt=world(-16.06+pitch*i+side*.82,0,-5.58-.039*sin(i*.88)-side)
  pt.y=height(pt.x,pt.z)
  return pt
 }
 const root=rock?rockAt(n,0):stairPoint(n)
 if(rock){
  root.x-=.094*c-.067*s;root.z-=.094*s+.067*c
  root.y=(rockAt(n-1,0).y+2*root.y+rockAt(n+1,0).y)*.25
 }
 const feet={},hands={}
 for(const k of [-1,1]){
  const {a,t,air}=stepAt(n,k),point=rock?rockAt:stairPoint
  const p=point(a,k*.102),q=point(a+2,k*.102)
  const foot=between(p,q,ease(rock?(t-.155)/.78:(t-.288)/.664))
  // The toe extends 171 mm from the binding centre. Leave room for
  // the next lip even for the last instant of the weighted stance.
  if(!rock){foot.x-=c*.023;foot.z-=s*.023}
  foot.y=mix(p.y,q.y,ease(t/.78))+(rock?.134:.078)*air
  if(rock){
   const back=.128+air*.108
   foot.x-=cos(muletsSite.a+.39)*back;foot.z-=sin(muletsSite.a+.39)*back
   foot.y-=.046
  }
  foot.swing=air
  feet[k]=foot
  // Shift the grip ahead during the opposite leg's recovery. The poles
  // are on the pack, so neither shaft follows a hand through the rail.
  const arm=stepAt(n+.2,-k),at=arm.a+2*ease(arm.t)
  if(rock){
   if(k<0)hands[k]=ropeAt(-16.06+pitch*mix(n,at,.31)+.206)
   else{
    const p=rockAt(mix(n,at,.35)+1.88,-.082)
    p.x-=c*(.045+.063*arm.air);p.z-=s*(.045+.063*arm.air)
    p.y=Math.max(p.y+.071,root.y+.74)
    hands[k]=p
   }
  }else{
   const h=stairPoint(at+.73,k*muletsStairs.rail)
   h.y+=muletsStairs.grip+.037+.033*arm.air
   // Release the inner rail before its return to the wall.
   const drop=k<0?ease(n-muletsStairs.count+.48):0
   hands[k]=drop?between(h,{...stairPoint(n+.5-.22*sin(PI*n),-.29),y:root.y+.86},drop):h
  }
 }
 // Look down to find a foothold, then check the line towards the door.
 const look=rock?ease(elapsed/2.5)*(1-ease((elapsed-3)/2.5)):ease((n-11)/6)
 return {...root,look,yaw:muletsStairs.yaw-(rock?.39:0),speed:pitch*cadence,phase:(n-1)*PI,feet,hands,rock}
}
export function arrivalPose(o,climb){
 const {x,z,yaw,speed,phase}=climb
 Object.assign(o,{x,z,yaw,speed,phase,climb,kind:'boot',pause:null,stretch:null,kick:null,go:1,stride:.78,cover:1})
}
