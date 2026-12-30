// A short pop needs speed. A steep drop can give the same clearance
// and time for a grab even at a lower horizontal speed.
export const canKick=j=>j.speed>=10&&j.duration>=.9&&j.peak>.93||
 j.mountain&&j.speed>=6&&j.duration>=1.2&&j.peak>1.6&&j.drop>=4

// A safety grab with the other leg kicked straight. This is a pose on
// the already cleared flight. The player can commit just after the lip.
export function kickPose(j,t){
 if(!j.kick||j.rail||j.butter||!canKick(j))return
 const rise=Math.min(.44,j.duration*.39)
 const open=Math.min(j.duration*.58,Math.max(rise,j.release??Infinity))
 const free=Math.min(.82*j.duration,j.duration-.18)-(.58*j.duration-open)
 const phase=Math.max(0,Math.min(1,(t-.12)/(rise-.12),(free-t)/(free-open)))
 // Keep moving through the hold. The counter-arm sweeps back and the
 // extended knee reaches its longest stretch halfway through the grab.
 const sweep=Math.max(-1,Math.min(1,2*(t-.12)/(free-.12)-1))
 return {kick:j.sign*phase*phase*(3-2*phase),sweep,grab:0,tweak:0,scissors:0}
}

// Pose targets are in the plane of the flight. Rolling the whole figure
// for a flip or spin then preserves the relative hold and free-leg split.
export function kickBody(kick,{spine,chest,L,tangent,normal}){
 const s=Math.sign(kick),w=Math.abs(kick)
 // Roll the shoulder outside the bent knee before dropping the elbow.
 const fold=tangent.clone().multiplyScalar(.61).addScaledVector(normal,.59).addScaledVector(L,.53*s)
 spine.lerp(fold,w).normalize()
 const shoulders=L.clone().addScaledVector(normal,-s*.55)
 shoulders.addScaledVector(spine,-spine.dot(shoulders)).normalize()
 chest.lerp(shoulders,w).normalize()
}

export function kickSki(k,kick,{foot,along,edge,L,tangent,normal,sweep}){
 const caught=k*kick>0,w=Math.abs(kick)
 // Gather the held boot first, then extend the other leg. Keep both
 // boards in separate lanes. The free ski pitches with the extended shin.
 const weight=caught?w:w*w*(1-.48*sweep*sweep)
 const p=L.clone().multiplyScalar(k*(caught?.225:.245))
  .addScaledVector(normal,caught?.34:.19).addScaledVector(tangent,caught?-.085:.52)
 foot.lerp(p,weight)
 along.applyAxisAngle(L,(caught?.3:-.8)*weight)
 return edge+k*(caught?-.32:.18)*weight
}

export function kickHand(k,kick,{grip,pole,fore,stance,L,tangent,normal,model,sweep}){
 const w=Math.abs(kick)
 if(k*kick<0){
  // Open the free arm to balance the leg and let its basket trail.
  grip.addScaledVector(L,k*(.35+.14*sweep)*w).addScaledVector(normal,(.39-.28*sweep)*w)
   .addScaledVector(tangent,(-.29-.3*sweep)*w)
  pole.lerp(tangent.clone().addScaledVector(L,-.35*k).addScaledVector(normal,.46+.32*sweep).normalize(),w).normalize()
  return
 }
 // Hook the glove under the outside edge, keeping the thumb on the
 // grip. The fingers extend 46 mm inward at this wrist angle. Fan the
 // pole up off the tail so the shaft clears the board during release.
 const {foot,along,roll}=stance[k]
 const side=roll.clone().cross(along)
 const target=foot.clone().addScaledVector(side,k*(model.waist/2000+.046))
  .addScaledVector(roll,.005).addScaledVector(along,.06)
 grip.lerp(target,w).addScaledVector(L,k*.38*w*(1-w))
 pole.lerp(along.clone().addScaledVector(side,-k*.12).addScaledVector(roll,-.38).normalize(),w).normalize()
 fore.lerp(roll.clone().negate().addScaledVector(side,-k*.12).normalize(),w).normalize()
}
