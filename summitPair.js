import {MathUtils} from 'three'
const {smoothstep:S,lerp}=MathUtils

// Each climber steps in along the line between their two original marks.
// The same distances drive the camera, planted kit and supporting boots.
// No frame history, so scrubbing into the embrace works in either direction.
function stepIn(time,travel,lou){
 const t=time-(lou?123.65:124.04)
 const first=S(t,0,.61),second=S(t,.63,1.31),last=S(t,1.34,1.84)
 const swing=p=>4*p*(1-p)
 const forward=travel*(.32*S(t,-.06,.68)+.49*S(t,.5,1.44)+.19*S(t,1.28,1.98))
 const feet={
  1:{lead:travel*(.56*first+.53*last)-forward,lift:.098*swing(first)+.072*swing(last)},
  '-1':{lead:travel*.91*second-forward,lift:.115*swing(second)}
 }
 const weight=swing(first)-swing(second)+.65*swing(last)
 const close=S(t,.97,2.1),settle=S(time,126.1,127.6)
 const reach=S(t,-.32,.94),wrap=S(t,.95,2.26)
 const pocket=lou?S(time,133.12,134.58):0
 const phone=lou?S(time,134.68,136.43):0
 const squeeze=S(time,127.6,129.6)*(1-S(time,130,133.7))
 return {forward,feet,close,settle,reach,wrap,pocket,phone,squeeze,
  shift:-.051*weight+.021*close,
  dip:.032*(swing(first)+swing(second)+swing(last))+(lou?.009:.054)*close,
  bow:.035*reach+.147*close+.018*settle+.012*squeeze,
  // The two helmets pass on opposite sides. Lou frees her left hand
  // for the phone while her other arm stays around Jules.
  tuck:S(t,.67,1.82)*(1-.42*phone),
  pat:lou?0:S(time,128.6,129.16)*(1-S(time,129.16,129.58))}
}

export function summitPair(t,lou,jules){
 const dx=jules.x-lou.x,dz=jules.z-lou.z
 const distance=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz)
 const gap=Math.min(1.72,distance),inward=Math.max(0,gap-.55)
 const one=stepIn(t,inward*.53,true),two=stepIn(t,inward*.47,false)
 const place=(mark,delta,angle,pose)=>({
  x:mark.x+Math.sin(angle)*delta,z:mark.z+Math.cos(angle)*delta,yaw:angle,pose
 })
 return {lou:place(jules,one.forward-gap,yaw,one),jules:place(jules,two.forward,yaw+Math.PI,two)}
}

// Ease in and brake in log distance. Pulling back at constant metres per
// second would turn two people into one pixel almost instantaneously.
export function pullAway(t,radius,distance){
 const u=MathUtils.clamp((t-137.65)/6.7,0,1)
 const ramp=.19
 const fraction=(u<ramp?u*u/(2*ramp):u>1-ramp?1-ramp-(1-u)**2/(2*ramp):u-ramp/2)/(1-ramp)
 return Math.exp(lerp(Math.log(radius),Math.log(distance),fraction))
}
