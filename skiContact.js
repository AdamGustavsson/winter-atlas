// Fit the running surface to the snow under one binding. YXZ rotation
// keeps the long axis tangent even as the ski rolls onto its steel edge.
export function skiContact(snow,x,z,yaw,bank,halfWidth=.046){
 const X=Math.sin(yaw),Z=Math.cos(yaw)
 const at=d=>snow(x+X*d,z+Z*d)
 const fore=at(.62),aft=at(-.62),grade=(fore-aft)/1.24
 const pitch=-Math.atan(grade)
 const across=(snow(x+Z*.19,z-X*.19)-snow(x-Z*.19,z+X*.19))/.38
 const slope=Math.atan(across*Math.cos(pitch))
 const roll=Math.max(-1.06,Math.min(1.06,slope+bank))
 // Support the lowest edge, including the snow between tip and tail.
 const support=Math.max(at(0),(fore+aft)*.5,at(.32)-grade*.32,at(-.32)+grade*.32)
 const lift=halfWidth*Math.abs(Math.sin(roll-slope))/(Math.cos(pitch)*Math.cos(slope))
 return {pitch,roll,y:support+lift+.002}
}
