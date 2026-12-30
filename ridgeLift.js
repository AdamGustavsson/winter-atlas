import {Vector3,MathUtils} from 'three'
import {route} from './flightPath.js'

// A small standing wave over the inversion. The birds, billows, filmed
// pilot and steerable wing share the same centre. This is illustrative.
export const centre=new Vector3(-1068,1887,-3719)
export const valleyOffset=new Vector3(740,0,-80)
export function wave(at,yaw){
 const dx=at.x-centre.x,dz=at.z-centre.z
 const r2=(dx*dx+dz*dz)/(46*46)
 if(r2>8)return {lift:0,roll:0}
 const strength=2.95*Math.exp(-r2)*MathUtils.smoothstep(at.y,1770,1860)*(1-MathUtils.smoothstep(at.y,2010,2110))
 const lateral=dx*Math.cos(yaw)-dz*Math.sin(yaw)
 return {lift:strength*(1-.44*r2),roll:MathUtils.clamp(strength*lateral*(.44*r2-1.44)/1700,-.064,.064)}
}

// Integrate on a fixed clock once. A seek or takeover at the crest must
// have the same altitude as continuous flight through the lift.
const heights=[0]
for(let i=0;i<41*60;i++){
 const r=route(64+(i+.5)/60,()=>0)
 r.at.add(valleyOffset);r.at.y+=heights[i]
 heights.push(heights[i]+wave(r.at,r.yaw).lift/60)
}
export function ridgePass(t){
 const r=route(64+t,()=>0),s=MathUtils.clamp(t*60,0,heights.length-1)
 r.at.add(valleyOffset)
 const i=Math.floor(s)
 r.at.y+=MathUtils.lerp(heights[i],heights[Math.min(i+1,heights.length-1)],s-i)
 return r
}

// Typical shallow bank in a rising column. Keep the flock independent
// of the player so a pilot can turn away, then look back and find the air.
export function circle(out,t,i){
 const radius=29+3.4*i+1.5*Math.sin(.53*t+i)
 const a=(t-30)*(.379-.026*i)+i*.69-.06
 const lift=16*Math.tanh((t-31)*.067)
 return out.set(-radius*Math.cos(a),8.7+lift+1.6*i+.84*Math.sin(a*2.7),radius*Math.sin(a)).add(centre)
}
