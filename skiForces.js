// Local tangent frame. +X in this frame is skier's left. All lengths
// here are metres, except the catalogue waist (mm) and ski length (cm).
const {abs,cos,exp,min,max,hypot,sin,sqrt}=Math
const clamp=(x,a,b)=>max(a,min(x,b))
const g=9.81
export const brakeSlip=(check,speed)=>check*(1.12+.09*min(1,speed/12))
export function equipment({radius=18,waist=98,length=180}={}){
 return {radius,roll:clamp(98/waist,.8,1.2),float:clamp((waist*length/17640-1)*2.8,-.6,.7)}
}

// Curvature in a vertical section of the track changes the force the
// snow can supply. Smooth the load over the boots' suspension travel.
// Sample both axes in the *momentum* frame, even when braking sideways.
export function contactPatch(height,x,z,yaw,speed,previous,dt){
 const dx=1.8*sin(yaw),dz=1.8*cos(yaw)
 const floor=height(x,z)
 const sample=(u,w)=>{
  const h=height(u,w)
  return Number.isFinite(h)?h:floor
 }
 const aft=sample(x-dx,z-dz),fore=sample(x+dx,z+dz)
 const slope=(aft-fore)/3.6,cross=(sample(x-dz,z+dx)-sample(x+dz,z-dx))/3.6
 const scale=sqrt(1+slope*slope),normal=hypot(scale,cross)
 const curve=(aft+fore-2*floor)/(1.8**2*scale**2*normal)
 const reaction=1/normal+curve*speed*speed/g
 const load=clamp(reaction,.16,2.1)
 return {floor,scale,reaction,down:g*slope/scale,across:g*cross/(scale*normal),
  support:previous+(load-previous)*(1-exp(-dt*13))}
}

// Request a turn along the sidecut. At walking speed the skier can
// actively pivot the feet. At pace, snow shear limits the radial force.
// Overload opens the arc and turns the skis across the track. That
// angle of attack costs speed even if the player never taps the brake.
export function snowForces(gear,patch,speed,edge,soft,brace,check,drift,dt,catchEdge=0){
 const {support,scale,across}=patch,v=speed/scale
 const angle=abs(edge),firm=1-soft
 const grip=(1.34+.1*gear.roll*firm-(.22-.12*gear.float)*soft)
 const budget=g*grip*clamp(support,.34,1.14)
 const radius=gear.radius*cos(.79*angle)+1.55+soft*(2-gear.float)
 const pivot=clamp((12-v)/8,0,1)
 const request=edge*((1-pivot)*v/radius+pivot*min(1.48,speed*1.1))*(1-.64*brace)
 // A traverse needs some of the edge force just to hold its line.
 // On an angled landing the edge pushes the centre of mass toward
 // the skis while they slide back toward the direction of travel.
 const demand=request*v-across+budget*sin(drift)*catchEdge*(1-brace)
 const lateral=clamp(demand,-budget,budget)
 const skid=clamp((demand-lateral)/(budget+abs(demand)), -.85,.85)
 const target=(skid*.46+edge*(.012+.063*soft+.1*pivot))*(1-brace)*min(1,speed/3)
 const align=(15-5*soft)*(1-.77*catchEdge)
 drift+=(target-drift)*(1-exp(-dt*align))
 const slip=drift+brakeSlip(check,speed)
 const rate=(across+lateral)/max(1.2,v)
 const force=clamp(rate,-1.65,1.65)*(1-brace*(1-min(1,speed/3)))
 const load=hypot(support,lateral/g)
 // Project resistance along the velocity. Deep snow also drags on
 // flat skis. As the bases turn broadside the braking face grows.
 const drag=soft*(.027-.012*gear.float)*speed
 const scrub=abs(sin(slip))*(1.6+.31*abs(lateral))*(1-brace)
 const stop=brace*(6.55+8.8*abs(sin(slip))+1.65*soft)*clamp(.65+.35*support,.8,1.15)
 return {rate:force,drift,slip,load,scrub:scrub+stop+drag+.42*angle}
}

// Keep the impulse inside the double-pole drive in motion.js. A tap
// starts a full stroke. Recovery has no propulsive force.
export function poleDrive(phase,speed){
 if(phase<=.16||phase>=.68||speed>=8)return 0
 return (8.6-1.075*speed)*sin(Math.PI*(phase-.16)/.52)
}
