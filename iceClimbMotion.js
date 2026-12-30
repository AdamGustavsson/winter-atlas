import * as T from 'three'
import {v} from './rescueModel.js'

const {sin,cos,abs,PI}=Math,{smoothstep:S,lerp}=T.MathUtils
// Local metres. +Z points into the south bank of the Bérard torrent.
// Narrow runnels inside broader lobes. Retain the same analytic surface
// for the contact solver, the meshed flowstone and the impact particles.
export function iceDepth(x,y){
 const wall=S(abs(x),.45,2.1),u=x+.077*sin(1.7*y+x)+.037*sin(2.4*y-2*x)
 const lobes=.27*cos(3*u+.2*y)+.13*sin(8*u-.3*y)+.07*cos(13.2*u+y)+.04*sin(25*u+2.6*y)
 const ribs=.014*sin(26*u+.3*y)+.008*cos(46*x-3*y)+.007*cos(6*x+19*y)+.006*sin(17*x+11.5*y)
 return .113*y+.032*cos(2.17*y)+.052*sin(y*.79+2*x)+lobes*(.046+wall)+ribs
}
export const onIce=(x,y)=>v(x,y,iceDepth(x,y))
export const pickOffset=v(0,.403,.196),ankleOffset=v(0,.119,-.265)
export const anchor=onIce(.064,25.777).add(v(0,0,-.261))
export const redirect=onIce(.676,25.442).add(v(0,0,-.246))
export const belayBase=v(1.64,0,-2.62)
// A montage of four sections of the same top-rope line. Each cut advances
// the line. Never interpolate a person or rope across the skipped terrain.
const sections=[
 [0,.28,[.28,3.54,6.53,10.06,13.43,16.91,20.36,23.44,27]],
 [27,10.72,[27.11,30.23,33.05,35.86,39]],
 [39,16.21,[39.32,42.22,45.46,48.15,51]],
 [51,22.17,[51.06,54.24,57.26,60.57,63.89]]
].map(([time,y,times],i)=>{
 const steps=times.map((start,n)=>{
  const side=(n+i)%2?-1:1,dy=.286+.038*cos(3.83*n+2*i)
  const move={start,stop:times[n+1]??Infinity,y,dy,side,n,i}
  y+=dy
  return move
 })
 return {time,steps}
})
export const moves=sections.flatMap(row=>row.steps.slice(0,-1))
export const swing=.337,kick1=.576,kick2=.784
const crossing=(m,u)=>lerp(m.start,m.stop,u)
const flank=(y,s)=>.181*s+.055*sin(y*2.7+.83*s)
function toolPoint(y,s){return onIce(flank(y,s),y).add(v(0,0,.022))}
function frontPoint(y,s){return onIce(s*(.261+.034*cos(4.4*y+s))+.041*sin(3*y),y).add(v(0,0,.014))}
export const impacts=moves.flatMap(({y,dy,side,...time})=>[
 {type:'axe',time:crossing(time,swing),side,point:toolPoint(y+dy+1.977,side)},
 {type:'boot',time:crossing(time,kick1),side,point:frontPoint(y+dy,side)},
 {type:'boot',time:crossing(time,kick2),side:-side,point:frontPoint(y+dy,-side)}
])
const ahead=new T.Vector3(0,0,1)
function placement(a,b,t){
 const lift=S(t,0,.29),reach=S(t,.17,.81),hit=S(t,.765,1)
 const q=new T.Quaternion().setFromEuler(new T.Euler(-1.39*(S(t,.19,.735)-hit),0,-.135*(lift-hit)*Math.sign(b.x)))
 const grip=a.clone().lerp(b,reach).sub(pickOffset)
 grip.x+=Math.sign(b.x)*(.173*(lift-hit))
 grip.y+=.028*(lift-S(t,.35,.61))-.138*(S(t,.35,.74)-hit)
 grip.z-=.055*(lift-hit)+.154*(S(t,.29,.80)-hit)
 return {grip,q,tip:pickOffset.clone().applyQuaternion(q).add(grip)}
}
function foothold(y,dy,s,t){
 const u=S(t,0,.7),sweep=S(t,0,.69)-S(t,.69,1)
 const tip=frontPoint(y,s).lerp(frontPoint(y+dy,s),u)
 tip.z-=.228*sweep
 tip.x+=s*.062*sweep
 const q=new T.Quaternion().setFromAxisAngle(v(1,0,0),.035+.19*sweep)
 return {tip,q,ankle:ankleOffset.clone().applyQuaternion(q).add(tip)}
}
export function climbPose(t){
 const {steps}=sections.findLast(part=>t>=part.time)??sections[0]
 const m=steps.findLast(step=>t>=step.start)??steps[0]
 const {start,stop,side,y,dy,n}=m,prev=steps[n-1]
 const phase=Number.isFinite(stop)?T.MathUtils.clamp((t-start)/(stop-start),0,1):0
 const rise=.16*S(phase,.55,.72)+.84*S(phase,.769,.986)
 const pull=S(phase,.362,.51)-S(phase,.768,.98)
 const sway=-S(phase,.24,.452)+2*S(phase,.563,.679)-S(phase,.759,.95)
 const weight=S(phase,.079,.289)-S(phase,.319,.46)
 const ring=Math.max(0,phase-swing)*3.1
 const recoil=sin(ring*62)*Math.exp(-ring*18)
 const rest=S(t,63.9,66.55)
 const center=y+dy*rise
 const hip=v(.035*sin(3*center)+side*(.097*sway+.043*weight),center+.888+.018*weight-.012*pull+.005*sin(3.2*t)-.036*rest,
   iceDepth(0,center+.82)-.404-.128*pull+.031*weight-.032*rest)
 const chest=new T.Quaternion().setFromEuler(new T.Euler(.073+.228*pull-.118*weight-.051*rest,-side*(.172*weight-.089*pull),-.071*side*weight-.048*side*sway,'YXZ'))
 const torso=point=>point.applyQuaternion(chest).add(hip)
 const look=S(phase,.36,.52)-S(phase,.66,.864)
 const turn=S(t,64.4,65.6)-S(t,67.1,68.6)
 const head=new T.Quaternion().setFromEuler(new T.Euler(-.44+.854*look+.038*sin(4*t)+.028*recoil+.76*turn,.26*side*(weight-sway)+.925*turn,-.05*side*weight,'YXZ'))
 const lifters=[-1,1].map(s=>{
  const moving=s===side
  const old=toolPoint(y+1.977-(moving?prev?.dy??.303:0),s)
  const hand=placement(old,moving?toolPoint(y+dy+1.977,s):old,moving?phase/swing:0)
  const foot=foothold(y,dy,s,moving?(phase-.369)/(kick1-.369):(phase-.614)/(kick2-.614))
  const shoulder=torso(v(.185*s,.483+.028*Number(moving)*weight,0)),socket=torso(v(.097*s,-.003,0))
  // Scapula glides forward and up while an arm loads above the crown.
  const length=shoulder.distanceTo(hand.grip)
  if(length>.59)shoulder.lerp(hand.grip,Math.min(.086,(length-.59)*.66)/length)
  const draw=moving?S(phase,.06,.22)-S(phase,.23,swing):0
  return {s,hand,foot,shoulder,socket,armBend:v(s*(1.39+.16*draw),-.57,-.23+.46*draw),legBend:v(.89*s,.18,1)}
 })
 return {t,phase,hip,chest,head,lifters,headAt:torso(v(0,.676,.016)),tie:torso(v(.025,.073,.198)),
   ropeFeed:pull,rise,section:m.i,center,side,shake:recoil}
}
export function partnerPose(t,climber){
 const p=climber.phase
 const gather=S(p,.63,.94)-S(p,.955,1)
 const feed=.5-.5*cos(2*PI*p)
 const breath=.008*sin(3.7*t)
 const hip=belayBase.clone().add(v(.028*feed,.907+breath-.025*feed,-.05))
 const chest=new T.Quaternion().setFromEuler(new T.Euler(-.04-.105*feed,-.42,.05,'YXZ'))
 const torso=point=>point.applyQuaternion(chest).add(hip)
 const head=new T.Quaternion().setFromEuler(new T.Euler(-.43-.45*S(climber.center,0,8)+.065*sin(t*1.35),-.31+.28*S(climber.center,0,8),.04,'YXZ'))
 const tie=torso(v(0,.099,.206))
 const guide=torso(v(-.128,.573-.256*feed,.262+.035*gather))
 const brake=torso(v(.238+.072*feed,-.025-.119*feed,.198-.053*feed))
 const lifters=[-1,1].map(s=>{
  const tip=belayBase.clone().add(v(.239*s,.02,.212-.153*s))
  const q=new T.Quaternion().setFromAxisAngle(v(0,1,0),-.35+.27*s)
  const foot={tip,q,ankle:ankleOffset.clone().applyQuaternion(q).add(tip)}
  const grip=s===-1?guide:brake
  const hand={grip,q:new T.Quaternion().setFromAxisAngle(ahead,-.26*s+.08*feed)}
  return {s,hand,foot,shoulder:torso(v(.184*s,.483,0)),socket:torso(v(.097*s,0,0)),armBend:v(s*.98,-1,-.28),legBend:v(s*.49,.04,1)}
 })
 return {t,hip,chest,head,lifters,headAt:torso(v(0,.676,.016)),tie,guide,brake}
}

// Guide the live end between the wrists and just in front of the helmet.
// The second strand runs down the belayer's side, clear of the backswing.
export function ropePath(p){
 const top=anchor.clone().add(v(-.029,-.035,0)),rise=top.y-p.tie.y
 const approach=y=>{
  const point=p.tie.clone().lerp(top,y/rise)
  point.x=.014+.01*sin(1.7*p.t)+.013*S(y,.69,1.08)
  point.z=Math.max(p.headAt.z+.166,point.z)
  return point
 }
 return [p.tie,approach(.46),approach(.685),approach(Math.min(1.11,rise*.74)),top]
}
