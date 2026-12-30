// The cuts elide travel. Positions, contacts and camera cues depend only
// on film seconds, so stepping backwards never integrates a second path.
import {v} from './rescueModel.js'
import {MathUtils} from 'three'
const {sin,cos,PI,max,min}=Math
export const S=MathUtils.smoothstep,L=MathUtils.lerp
// Shared by the visible cells and the two acoustic wingtip samples.
export const sailFlutter=(clock,u)=>.055*sin(3.1*clock+u*5)+.033*sin(u*13-4.3*clock)
export const flightFilm={
 kind:'paraglide',title:'Flight over Chamonix',sub:'Paragliding · Planpraz to Bois du Bouchet',duration:180,
 stages:[[0,'The red cabin'],[6,'A lungful of air'],[12,'One, two, three'],[20,'The valley opens'],
 [64,'The turn above Chamonix'],[106,'A private game'],[142,'Someone looking up'],[166,'The fourth step'],[174,'Looking back']]
}
export const launch=[-1725.36,-4694.15],field=[285.59,-4040.29]
export const departure=15.5,arrival=168
const approach=PI-.29
// Short tentative contacts give way to the final three beat-matched steps.
const takeoff=[11.64,12.11,12.55,12.97,13.38,13.76,14.14,14.50,14.875,15.25]
export const steps=[
 ...takeoff.map((t,i)=>[t,i%2?1:-1]),
 [168,-1],[168+11/24,1],[169,-1],[169+16/24,1]
]
// Integral of a smooth change of speed.
function ramp(t,len){
 const u=max(0,min(1,t/len))
 return len*u*u*u*(1-u*.5)+max(0,t-len)
}
const accelerate=t=>1.34*ramp(t-11.25,.84)+1.4*ramp(t-11.55,3.55)
export function run(t){
 if(t<64)return accelerate(t)-accelerate(departure)+6.83*ramp(t-departure,3.8)
 const d=t-arrival
 return 2.12*d-5.8*ramp(-d,2.4)-2.12*ramp(d-.62,1.37)
}
// Integrated excess lift on the Planpraz crossing, in metres at 1 Hz.
// Bake the air sample so scrubbing backwards follows exactly the same line.
const liftTrack=[0,0,-.191,-.402,-.398,.037,1.103,2.944,5.492,8.325,
 10.815,12.586,13.523,13.753,13.586,13.358,13.214,13.186,13.279]
function thermalHeight(t){
 const s=t-25
 if(s<=0)return 0
 if(s>=liftTrack.length-1)return liftTrack.at(-1)
 const i=Math.floor(s),u=s-i,a=liftTrack[i],b=liftTrack[i+1]
 const m=i?(b-liftTrack[i-1])*.5:0,n=i+2<liftTrack.length?(liftTrack[i+2]-a)*.5:0
 return L(a,b,u*u*(3-2*u))+u*(1-u)*(m*(1-u)-n*u)
}
export function route(t,h){
 let x,z,y,yaw,bank=0
 const d=run(t)
 if(t<64){
  const dt=max(0,t-departure),u=dt*.006
  x=launch[0]-d*sin(u);z=launch[1]+d*cos(u)
  yaw=-u-Math.atan(max(0,d)*.006/9.57)
  const ground=h(x,z)
  y=max(ground,h(...launch)+thermalHeight(t)-1.04*dt+.45*sin(dt*.59)+1.15*(1-Math.exp(-dt*1.1)))
  if(t<=departure)y=ground
  bank=.06*sin(dt*.24)*S(dt,3,7)-.14*S(t,61,65)
 }else if(t<106){
  const radius=270,rate=.036,a=(t-64)*rate-.19
  yaw=a
  x=-1920+radius*(cos(.19)-cos(a));z=-3910+radius*(sin(a)+sin(.19))
  y=1916-1.11*(t-64)+1.4*sin(a*5)
  // Coordinated turn. The rig transmits 86% of harness roll to the sail.
  bank=-Math.atan(radius*rate**2/9.81)/.86
 }else if(t<142){
  const u=t-106
  yaw=2.27+.09*sin(u*.18)
  x=-488+7.25*u;z=-3111-6.25*u+6*sin(.18*u)
  y=1354-1.12*u
  bank=.037*sin(u*.2)
 }else{
  yaw=approach
  x=field[0]+sin(yaw)*d;z=field[1]+cos(yaw)*d
  y=h(x,z)+max(0,arrival-t)*1.17
  bank=.04*sin((t-142)*.46)*(1-S(t,159,165))
 }
 return {at:v(x,y,z),yaw,bank,d,seat:S(t,17.4,22)-S(t,159.5,163.7),air:S(t,15.5,16.5)-S(t,166.4,168)}
}
export const flightProfile=Array.from({length:120},(_,i)=>{
 const t=i*180/119
 return Math.round(31-27*(route(t,(x,z)=>z<-4400?2035:1042).at.y-1042)/994)
})
// The whole pose shares the same contact clock as the sound and prints.
export function launchStride(t){
 const i=max(0,takeoff.findLastIndex(k=>k<=t))
 const phase=(t-takeoff[i])/((takeoff[i+1]??15.625)-takeoff[i])
 const stride=(i+phase)*PI
 const effort=S(t,11.06,11.82)-S(t,15.43,16.58)
 const carry=effort*cos(stride-.36)
 const load=effort*(1-S(t,15.4,15.77))*sin(phase*PI*2-.25)
 const shift=-effort*cos(stride-.79)
 return {effort,carry,load,shift,stride}
}
// Keep the free flight clock for flutter and ambience. Only ground
// contact starts the film's landing choreography, wherever it happens.
export const poseTime=(t,r)=>r.free?(r.landingTime??30):t
export const turnBack=t=>PI*S(t,170.32,172.65)
export const landingSteps=steps.filter(([k])=>k>=arrival)
export function landingPosition(touchdown,t,h){
 const {origin,yaw,scale}=touchdown,d=run(t)*scale
 const x=origin.x+d*sin(yaw),z=origin.z+d*cos(yaw)
 return {at:v(x,h(x,z),z),yaw,d}
}
const launchContacts=[0,1].map(side=>takeoff.filter((_,i)=>i%2===side))
const pace=t=>S(t,11.34,14.95)
const plant=t=>run(t)+.10+.111*pace(t)
function launchFoot(t,s,r,h){
 const times=launchContacts[s<0?0:1]
 const prev=times.findLast(k=>k<=t),next=times.find(k=>k>t)
 const first=s<0?11.23:11.73
 const push=prev===undefined?first:prev+L(.33,.231,pace(prev))
 const release=prev===undefined?first+.08:prev===15.25?departure:push+.033
 const end=next??(s<0?15.625:15.995)
 const u=MathUtils.clamp((t-release)/(end-release),0,1)
 const drive=pace(prev??first),roll=S(t,push-.064,release)
 const a=prev===undefined?run(11)+s*.077:plant(prev)
 const b=next===undefined?run(end)+.24:plant(next)
 // Heel rises over the planted toe. The heel then folds back under
 // the knee before the boot sweeps forward and levels for contact.
 const toe=.16,flex=roll*(.34+.23*drive)*(1-S(u,.21,.65))
 const lift=(.091+.101*drive)*(S(u,0,.365)-S(u,.365,1))
 const angle=flex+(.21+.21*drive)*(S(u,0,.19)-S(u,.19,.59))-.245*(S(u,.57,.84)-S(u,.84,1))
 const missed=S(t,15.3,15.625)*(s<0?1:0)
 const free=S(t,s<0?15.53:15.5,s<0?15.99:15.86)
 const hang=t-departure
 const kick=sin(4.25*hang+.46)*Math.exp(-1.55*max(0,hang))
 const trailing=-.12-s*(.19+.23*kick)
 const recover=S(t,16.12,17.4)
 const airborne=L(trailing,-.33*s+.065*sin(3.1*t)*s,recover)
 const stride=L(a,b,S(u,.045,.995))+toe*(1-cos(flex))-.024*sin(PI*u)-r.d
 const z=L(stride,airborne,free),x=s*(.111+.014*sin(PI*u)*(1-free))
 const wx=r.at.x+x*cos(r.yaw)+z*sin(r.yaw),wz=r.at.z-x*sin(r.yaw)+z*cos(r.yaw)
 const floor=h(wx,wz)-r.at.y
 const slope=Math.atan((h(wx,wz-.12)-h(wx,wz+.12))/.24)
 const pitch=L(slope+angle,L(.59+.19*s+.11*kick,.3+.08*sin(hang*2+s),recover),free)
 const up=floor+lift+toe*sin(flex)+.104*max(0,-angle)+.157*missed
 const y=L(up,L(.16+.064*s+.071*kick,.11+.032*s*sin(3.1*t),recover),free)
 return {base:v(x,max(floor,y),z),pitch}
}
// Transfer the feet back to fixed prints during the landing run.
function landingStep(t,s,r){
 const initial=arrival-.84
 const marks=landingSteps.filter(([,side])=>side===s).map(([k])=>k)
 const lo=marks.findLast(k=>k<=t)??initial,hi=marks.find(k=>k>t)
 const planted=k=>k===initial?run(k):run(k+.16)
 const a=planted(lo),b=hi?planted(hi):run(172)+s*.085
 const u=S(t,lo===initial?initial:lo+.33,hi??170.45)
 return {delta:L(a,b,u)*(r.touchdown?.scale??1)-r.d,lift:.168*sin(PI*u)*(hi?1:.27),curl:.38*sin(PI*2*u)}
}
// Move one boot at a time as the pilot turns. Counter-rotate the
// planted boot in body space so it stays fixed against the snow.
function pivot(t,s,base,yaw,at,h){
 const start=170.45,period=.38
 const phase=(t-start)/period
 const first=s>0?0:1
 const step=first+2*MathUtils.clamp(Math.floor((phase-first)/2),0,2)
 const u=S(phase-step,0,1)
 const heading=k=>k<=0?0:k>=5?PI:turnBack(start+period*k)
 const angle=L(heading(step-1),heading(step+1),u)-turnBack(t)
 base.applyAxisAngle(v(0,1,0),angle)
 const x=at.x+base.x*cos(yaw)+base.z*sin(yaw),z=at.z-base.x*sin(yaw)+base.z*cos(yaw)
 base.y=h(x,z)-at.y+.072*sin(PI*u)
 const dx=.12*sin(yaw+angle),dz=.12*cos(yaw+angle)
 return {base,pitch:Math.atan((h(x-dx,z-dz)-h(x+dx,z+dz))/.24),angle}
}
export function foot(t,s,r,h){
 const clock=t
 t=poseTime(t,r)
 if(t<17.4)return launchFoot(t,s,r,h)
 // Reach for the first two prints as the harness opens, even if the
 // free pilot approaches the snow at a different speed than the film.
 const reaching=r.free&&!r.touchdown&&r.gap<1
 const {delta,lift,curl}=reaching?landingStep(arrival,s,{d:0}):
  t>167.25?landingStep(t,s,r):{delta:0,lift:0,curl:0}
 const swing=.065*sin(3.1*clock)*s
 const reach=r.free?r.air:1-S(t,167.25,168+(s>0?.46:0))
 const game=s<0?.075*(S(t,121,122.4)-S(t,122.6,123.4)+S(t,124,125)-S(t,125.35,125.95)):0
 const phase=t<64?clock-departure:arrival-t
 const stretch=S(t,107,117)-S(t,131,140)
 const z=L(delta,L(.33*s*(t<106?-1:1)+swing,.58+.16*stretch+swing*.4,r.seat),reach)
 const x=s*L(.111,.148,r.seat)
 const yaw=r.yaw+(r.touchdown?turnBack(t):0)
 if(r.touchdown&&t>=170.45)return pivot(t,s,v(x,0,z),yaw,r.at,h)
 const wx=r.at.x+x*cos(yaw)+z*sin(yaw),wz=r.at.z-x*sin(yaw)+z*cos(yaw)
 const floor=h(wx,wz)-r.at.y
 const y=L(floor+lift,.11+.21*r.seat+.072*stretch+.032*s*sin(3.1*clock)+game,reach)
 const pitch=L(Math.atan((h(wx+.12*sin(yaw),wz+.12*cos(yaw))-h(wx-.12*sin(yaw),wz-.12*cos(yaw)))/-.24)+curl,.3-.5*r.seat-2.8*game+.08*sin(phase*2+s),reach)
 return {base:v(x,max(floor,y),z),pitch}
}
