// Bootpacking and skinning use the same timed footsteps. Solve support
// from the current pose so a seek also works half way through a stride.
function sample(v,t){
 const i=Math.min(v.length-2,Math.floor(t))
 return v[i]+(v[i+1]-v[i])*(t-i)
}

// Use the same bearing for each boot, its footprint and the pole on
// the opposite side. The body can turn while all three stay put.
export function bootBearing({step,xs,zs},d){
 const a=Math.max(0,(d-1.6)/step),b=Math.min(xs.length-1.001,(d+1.6)/step)
 return Math.atan2(sample(xs,b)-sample(xs,a),sample(zs,b)-sample(zs,a))
}

export function bootPlant(walk,lead){
 const {stretch:s,d}=walk,{xs,zs,step,legs}=s
 // On support, the lead decays exactly as fast as the body advances.
 // On the return stroke this same coordinate eases to the next print.
 // Sample before projecting into world space, including on detours.
 const leg=legs[0],target=d+.5*(leg.b-leg.a)*lead/leg.strides
 const at=x=>Math.max(0,Math.min(xs.length-1.001,x/step))
 const a=at(d),b=at(target)
 return {x:sample(xs,b)-sample(xs,a),z:sample(zs,b)-sample(zs,a),yaw:bootBearing(s,target)}
}

export function climbStride(tour){
 const base=tour?.stride??1
 if(tour?.kind!=='boot'||!tour.walk)return base
 // Glacier detours change the actual horizontal length between samples.
 // Measure the chord over a footstep so a planted boot stays behind as
 // the body crosses a stretched span. The route clock stays untouched.
 const {stretch:s,d}=tour.walk,{step,xs,zs,legs}=s
 const leg=legs.find(l=>d>=l.a&&d<=l.b)
 if(!leg?.strides)return base
 const a=Math.max(leg.a,d-.29*base)/step,b=Math.min(leg.b,d+.29*base)/step
 if(b-a<1e-5)return base
 const dx=sample(xs,b)-sample(xs,a),dz=sample(zs,b)-sample(zs,a)
 const stride=(leg.b-leg.a)/(.58*leg.strides)
 return Math.min(1.05,Math.max(.38,stride*Math.hypot(dx,dz)/((b-a)*step)))
}

export function climbHeight(hip,belt,stance,weight){
 let lower=0
 for(const k of [-1,1]){
  const d=hip.clone().addScaledVector(belt,k*.095).sub(stance[k].ankle)
  const rise=Math.sqrt(Math.max(0,.866**2-d.x*d.x-d.z*d.z))
  // Roll gently onto the lower foot rather than locking the knee at
  // full extension or stretching one femur on a cross-slope.
  const excess=d.y-rise-lower
  lower+=.5*(excess+Math.hypot(.026,excess))
 }
 hip.y-=Math.min(.2,lower)*weight
}

export function climbPole(hand,tip,shoulder,fore,chest,k,limit,weight){
 // The tip is planted. Reconstruct the rigid shaft, then use the
 // intersection of its sphere with the arm's reach to position the
 // downhill glove. Include the offset from the palm to the wrist.
 const axis=shoulder.clone().addScaledVector(fore,.062).addScaledVector(chest,-k*.022).sub(tip)
 axis.y+=.004
 const d=axis.length()||1
 axis.divideScalar(d)
 const pole=1.1,along=Math.min(pole,(d*d+pole*pole-limit*limit)/(2*d))
 const shaft=hand.clone().sub(tip)
 shaft.y=Math.sqrt(Math.max(0,pole*pole-shaft.x**2-shaft.z**2))
 const projection=shaft.dot(axis)
 if(projection<along){
  shaft.addScaledVector(axis,-projection)
  if(shaft.lengthSq()<1e-10)shaft.crossVectors(axis,fore)
  shaft.setLength(Math.sqrt(Math.max(0,pole*pole-along*along))).addScaledVector(axis,along)
 }
 hand.lerp(shaft.add(tip),weight)
}
