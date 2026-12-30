// An uphill kick turn, in the order people do it: stop, swing the inner ski
// round, stand on it, kick the outer heel so its tip comes up, bring that ski
// round behind the standing leg and move on. Shared by the small figures on
// the routes and the skier drawn close up.
export const KICK=7.4,STANCE=.115,STEP=.15
const S=(x,a,b)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const {sin,cos,PI}=Math,mix=(a,b,t)=>a+(b-a)*t
export const wrap=a=>Math.atan2(sin(a),cos(a))
// The way up the slope, between the two traverses.
export const uphill=(yaw,delta)=>[sin(yaw+delta/2),cos(yaw+delta/2)]
// p runs from 0 to 1. Everything is relative to the corner of the track. The
// left foot is 1 and the right is -1; a positive delta turns to the left.
export function kickTurn(p,yaw,delta,grade=0){
 const s=delta<0?-1:1,end=yaw+delta,[ux,uz]=uphill(yaw,delta)
 const first=S(p,.15,.37),second=S(p,.545,.779),air=q=>sin(PI*q)
 // Feet beside each other on the old track, then on the new one.
 const spot=(k,q)=>{
  const a=[-STEP*ux+STANCE*k*cos(yaw),-STEP*uz-STANCE*k*sin(yaw)],b=[STEP*ux+STANCE*k*cos(end),STEP*uz-STANCE*k*sin(end)]
  return [mix(a[0],b[0],q),mix(a[1],b[1],q)]
 }
 const inner=spot(s,first),outer=spot(-s,second)
 // Reach uphill before changing edges. Swing the tail past the planted
 // boot, then draw the ski back into the new track.
 const reach=S(p,.105,.246)*(1-S(p,.31,.405))
 const angle=yaw+delta*first
 // The snow already rises under the boot. Shorten the sweep and
 // let the slope supply more of the tip lift on a steep conversion.
 const high=S(grade,.08,.91),span=.68-.063*high+.021*S(grade,.91,1.05)
 inner[0]+=span*reach*sin(angle);inner[1]+=span*reach*cos(angle)
 // On open bends make room for the returning tail with a short
 // backward glide, while the first ski is still weighted.
 const glide=.36*(1-S(Math.abs(delta),1.05,2.77))*S(p,0,.12)*(1-second)
 outer[0]-=glide*sin(yaw);outer[1]-=glide*cos(yaw)
 // The outer foot goes round the heel of the one that stands.
 const bx=sin(yaw)-sin(end),bz=cos(yaw)-cos(end),l=Math.hypot(bx,bz)||1
 outer[0]+=.34*air(second)*bx/l;outer[1]+=.34*air(second)*bz/l
 // Let the ski hang nose-down from the toe pins. The heel hits the
 // binding, the tip snaps up in 0.16 s and the leg follows it around.
 const hang=S(p,.505,.552),tap=S(p,.554,.571),snap=S(p,.567,.589)
 const heel=.47*S(p,.435,.514)*(1-tap)+.42*S(p,.574,.604)*(1-S(p,.604,.77))
 const tip=(-.23*hang+.75*snap)*(1-S(p,.59,.746))*(1-.39*high*snap)
 const lift=.255*S(p,.492,.546)+(.225-.12*high)*S(p,.55,.586)-(.48-.12*high)*S(p,.596,.825)
 const feet={
  [s]:{at:inner,yaw:angle,lift:(.249-.098*high)*reach,tip:(.237-.084*high)*reach,heel:(.267-.035*high)*reach},
  [-s]:{at:outer,yaw:yaw+delta*S(p,.573,.773),lift,tip,heel}
 }
 // Stand over the foot that stays on the snow.
 const weight=.5-.4*S(p,.02,.13)*(1-S(p,.38,.5))+.4*S(p,.42,.55)*(1-S(p,.85,.98))
 const hip=[0,1].map(i=>mix(outer[i],inner[i],weight+.26*reach))
 // Set both baskets before lifting the ski. Keep them still while
 // the hips move over the bindings and the shoulders unwind.
 for(const k of [1,-1]){
  const f=feet[k]
  f.at=[f.at[0]-hip[0],f.at[1]-hip[1]]
  f.plant=[.47*ux+.71*k*uz-hip[0],.47*uz-.71*k*ux-hip[1]]
 }
 return {hip,feet,yaw:yaw+delta*(.5*S(p,.06,.46)+.5*S(p,.5,.9)),turning:S(p,0,.1)*(1-S(p,.9,1))}
}
