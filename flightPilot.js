import {boot,trouserLeg,trouserFabric} from './flightClothing.js'
import * as T from 'three'
import {kit,plait} from './rescueCast.js'
import {skierKit} from './skier.js'
import {v,group,box,oval,rod,ring,line,span,weld,steel,orange,white} from './rescueModel.js'
import {S,poseTime,foot,launchStride} from './flightPath.js'

const {sin,cos,PI,max,min}=Math
const teal=0x008d9f,navy=0x183648,ink=0x141f2b,slate=0x303b49
const colors={coat:teal,helmet:white,pack:ink,lens:0xff7822,hair:0x72412a}
const cord=(g,c,r,b=r)=>rod(g,c,[0,0,0],[0,1,0],r,b)
function limb(p,c,r,b){
 const m=cord(p,c,r,b)
 for(const [a,d] of [[-.5,r],[.5,b]])oval(m,c,0,a,0,d,.16,d)
 return m
}
export function pilot(root){
 const torso=group(root),head=group(torso,0,.682,.04)
 kit(head,'head',true,colors,true)
 box(torso,teal,0,.258,0,.367,.592,.295,.13)
 oval(torso,teal,0,.44,0,.203,.137,.134)
 oval(torso,navy,0,.526,0,.145,.066,.136)
 box(torso,navy,0,.3,.149,.012,.435,.008)
 box(torso,orange,0,.467,.157,.012,.06,.008)
 box(torso,ink,0,.057,0,.402,.074,.322,.032)
 box(torso,steel,0,.057,.167,.063,.046,.014)
 box(torso,ink,0,.382,.15,.29,.034,.014)
 box(torso,steel,0,.382,.161,.05,.031,.011)
 const back=box(torso,0x212939,0,.112,-.171,.425,.531,.247,.111)
 back.rotation.x=-.14
 const seat=group(root)
 seat.name='harnessSeat'
 box(seat,ink,0,0,0,.46,.104,.364,.047)
 for(const s of [-1,1]){
  box(seat,slate,s*.251,.022,0,.042,.105,.347,.02)
  line(torso,ink,[[s*.122,.12,-.2],[s*.14,.525,-.122],[s*.13,.54,.093],[s*.135,.419,.146],[s*.158,.062,.109]],.024)
  box(torso,slate,s*.162,.254,0,.055,.29,.181,.027)
 }
 weld(torso)
 let motion
 const braid=plait(torso,head,t=>{
  const {air,bank,d}=motion
  const bounce=.045*sin(2*motion.stride-1.42)*motion.effort+.04*sin(7*d)*motion.landing,flutter=air*(.014*sin(11*t)+.009*sin(18.9*t))
  const sway=.12*bank+.039*sin(3*t)+bounce+(motion.free&&!motion.touchdown?0:.12*(S(motion.cue,176.27,176.55)-S(motion.cue,176.55,177.05)))
  return [v(-.046+sway*.5,.549,-.222-.043*air),v(-.058+sway+flutter,.365+.075*air+bounce*.6+flutter,-.309-.131*air)]
 },colors.hair)
 const fabric=trouserFabric()
 const limbs=[-1,1].map(s=>{
  const arm=limb(root,teal,.087,.078),fore=limb(root,teal,.08,.056)
  rod(arm,navy,[0,.03,0],[0,.16,0],.085)
  rod(fore,ink,[0,.32,0],[0,.47,0],.063)
  const hand=group(root)
  kit(hand,'hand',s,colors)
  ring(hand,orange,0,-.021,.001,.038,.006).scale.y=1.65
  const trousers=trouserLeg(root,s,fabric)
  const shoe=boot(root,s),clip=ring(root,orange,0,0,0,.032,.007)
  clip.scale.y=1.38
  return {s,arm,fore,hand,trousers,shoe,clip,belt:cord(root,ink,.02),web:cord(root,ink,.018)}
 })
 function pose(t,r,h,own=false){
  const clock=t
  t=poseTime(t,r)
  const {air,bank,seat:seated,d}=r
  const gait=launchStride(t),{carry,load,shift,effort}=gait
  const landing=S(t,167.9,168.3)-S(t,169.5,170.2),running=effort+landing
  motion={...r,...gait,landing,cue:t}
  const look=S(t,7,7.88)-S(t,7.91,8.94),brake=r.free?max(.76*r.flare,1-S(r.gap,0,1.4)):S(t,166.75,168.27)
  const crouch=.108*(S(t,167.94,168.17)-S(t,168.22,168.73))
  const brace=S(t,10.48,11.23)-S(t,11.23,11.76)
  const release=S(t,15.14,15.7)-S(t,15.7,16.55)
  const level=.916+.031*landing*sin(d*7.9)-.04*landing-crouch+.007*sin(clock*3)
   -.065*effort-.027*load-.068*brace+.035*release
  torso.position.set(.024*shift,level,-.043-.068*landing+.046*effort-.035*brace)
  torso.rotation.set(.056+.353*landing+.405*effort+.115*brace+.044*load-.233*seated,
   -.128*carry,bank*.55-.047*shift)
  head.rotation.set(.085+.25*look+.65*S(t,103,106)*(1-S(t,136,142))-.41*S(t,176.2,177.1)+.143*effort+.032*load-torso.rotation.x,
   1.18*look+.21*sin(.68*clock)+.079*carry-.49*S(t,176.1,177),0)
  const pov=own||!r.free&&t>=106&&t<142
  head.visible=!pov
  torso.visible=!pov
  let tilt=0
  braid(clock)
  for(const l of limbs){
   const {s,arm,fore,hand,trousers,shoe,clip,belt}=l
   const leg=foot(clock,s,r,h)
   shoe.position.copy(leg.base)
   shoe.rotation.set(leg.pitch,leg.angle??0,0,'YXZ')
   if(t>=17.4)shoe.position.y+=max(.19*sin(leg.pitch),-.116*sin(leg.pitch))*(1-air)*(t>=168?.12:.35)
   const ankle=v(0,.122,-.031).applyQuaternion(shoe.quaternion).add(shoe.position)
   const hip=torso.position.clone().add(v(.1*s,0,0))
   hip.z-=s*.026*carry
   const knee=skierKit.joint(hip,ankle,.416,.414,v(.074*s,0,1))
   trousers(hip,knee,ankle)
   tilt=max(tilt,Math.atan2(hip.y-knee.y,knee.z-hip.z))
   const shoulder=v(s*.185,.44,0).applyQuaternion(torso.quaternion).add(torso.position)
   const lift=S(t,7.97,10.57)
   hand.position.set(s*(.384+.088*(1-lift)+.036*sin(clock*1.78)),level+.18+.451*lift-.57*brake+min(0,s*bank)*.68+.021*sin(clock*2+s),.255+.125*landing+.044*effort-.132*brake)
   hand.position.z+=s*.131*carry-.048*load
   hand.position.y+=s*.054*shift-.034*load-.11*release
   hand.rotation.set(-.19*effort+.09*load,s*.14*effort,.14*carry)
   const wrist=hand.position.clone().add(v(s*.018,-.015,-.045))
   const elbow=skierKit.joint(shoulder,wrist,.32,.298,v(.58*s,-1,-.77))
   span(arm,shoulder,elbow);span(fore,elbow,wrist)
   clip.position.set(s*.24+torso.position.x,level+.176,.154+s*.023*carry)
   span(belt,clip.position,hip)
  }
  // Support the lower of the two thighs. Pivot about the hips so the
  // cushion folds behind the pilot while running and pitches as she reaches.
  seat.rotation.x=max(tilt,1.63*(1-seated)+.31*effort)
  seat.position.set(0,-.17-.029*effort,.071).applyQuaternion(seat.quaternion).add(torso.position)
  for(const {web,clip,s} of limbs){
   const tab=v(s*.25,.052,.11).applyQuaternion(seat.quaternion).add(seat.position)
   span(web,clip.position,tab)
  }
 }
 return {root,pose,limbs,head,torso,seat}
}
