// One clock for the guide, the companions, the skier and both cameras.
// All the cues below can be sampled backwards or in the middle of a gesture.
import {MathUtils} from 'three'
const {smoothstep:S,clamp}=MathUtils
const {sin,cos,PI}=Math
const pulse=(t,a,b,c,d)=>S(t,a,b)*(1-S(t,c,d))

export function tourPose(o){
 const {kind,phase,go,kick,stride,pause,elapsed}=o
 const pose={kind,phase,go,kick,stride,pause,elapsed}
 if(o.climb)pose.climb=o.climb
 if(kind==='ski')pose.left=o.left
 if(o.stretch?.kind==='boot')pose.walk={stretch:o.stretch,d:o.d}
 if(kind==='rope')pose.line={stretch:o.stretch,d:o.d}
 if(pause){
  const {wait,remaining,part,seat,seed}=pause
  if(pause.line)pose.line=pause.line
  const down=wait-part-4.6-.42*seed,up=remaining-part-(pause.bench?2:5)-.52*seed
  pose.sit=seat?S(down,0,2.4)*S(up,0,2.1):0
  pose.brace=seat?pulse(down,-.4,.7,1.9,3.2)+pulse(up,-.3,.6,1.7,3):0
  pose.scan=sin(wait*.34+seed)*.52+sin(wait*.13+seed)*.32
  if(o.rest&&!o.night&&!pause.bench){
   // The guide points across the valley. The others follow the gesture,
   // one after the other, and shield their eyes against the snow.
   const look=((pause.gathered??wait)-part)%37-.62*seed
   pose.point=seed===0?pulse(look,9,10.6,14,15.3):0
   pose.shade=seed?pulse(look,10,11.4,15,16.3):0
   pose.scan=MathUtils.lerp(pose.scan,.53,pulse(look,8,10,16,19))
  }
 }
 return pose
}

// Reverse the choreography to put equipment back on. First plant the poles,
// then work one binding at a time. At short stops compress the whole movement.
export function changeover(tour){
 const pause=tour?.pause
 const kind=tour?.kind==='kick'?'skin':tour?.kind??'ski'
 if(!pause)return {kind,travel:kind==='change'||kind==='stand'?0:1,work:+(kind==='change'),park:+(kind==='stand'||kind==='change'),time:kind==='stand'?11:0}
 const {wait,remaining,from,to,part}=pause
 const incoming=wait<remaining,leg=incoming?from:to
 const time=11*clamp(Math.min(wait,remaining)/part,0,1)
 const pack=leg==='boot'||leg==='rope'
 const travel=1-S(time,0,1.65),park=S(time,.35,1.45)
 const work=pack?0:pulse(time,1.65,2.8,3.8,5.25)+pulse(time,5.4,6.55,7.55,9)
 return {kind:leg,travel,work,park,time}
}

export function gearCue(time,k){
 const t=time-(k>0?3.75:0)
 return {lift:S(t,3.35,5.02),step:pulse(t,2.62,3.17,3.67,4),release:S(t,3,3.66),reach:pulse(t,2.1,3.1,5,5.48)}
}

// The boot on the inside of a turn moves first. The other foot catches
// up before the next pair of steps. A planted foot keeps its world bearing.
export function pivotStep({base,delta,turning},k){
 const count=Math.ceil(Math.abs(delta)/.78),pair=turning*count,index=Math.floor(pair)
 const phase=clamp(2*(pair-index)-(k*delta>0?0:1),0,1)
 return {yaw:base+delta*(index+S(phase,0,1))/count,lift:sin(PI*phase)**2}
}

// During half a cycle the boot is fixed on the track. The free leg passes
// it, rolls through the ankle and reaches ahead just before heel strike.
export function footfall(phase,k){
 const angle=phase+(k<0?PI:0),beat=cos(angle)
 const t=Math.atan2(sin(angle),beat)/PI+.5
 const lift=Math.max(0,beat)
 const lead=beat>0?4*S(t,0,1)-2*t-1:2*Math.asin(sin(angle))/PI
 return {lead,lift:lift*lift,toe:lift*(.08-.32*sin(angle))}
}

// Reach, load both poles, extend behind the hips, then swing back through.
// An active stroke finishes on release, so a quick tap still has a follow-through.
export function poleStroke(t,power){
 if(!(power>0))return null
 const drive=S(t,.19,.63),recover=S(t,.63,1)
 return {power:power*S(t,0,.12)*(1-S(t,.84,1)),load:pulse(t,.12,.43,.57,.91),plant:pulse(t,.04,.19,.59,.79),
  reach:.46+.12*S(t,0,.19)-.69*drive+.57*recover,
  sweep:.18+.32*S(t,0,.19)+.23*drive-.55*recover,
  lift:.14*(1-S(t,0,.19))+.21*pulse(t,.59,.78,.85,1)+.14*recover}
}
