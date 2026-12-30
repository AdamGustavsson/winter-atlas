import {MathUtils} from 'three'

// In portrait the binding is almost directly below the eye at full tuck.
// Follow the bent shoulder and widen the field through the reach so that
// the edge clears the bottom controls while the landing stays visible.
// The kick already eases to zero before touchdown.
export function skiLens(camera,rider,normalNear,reduced=false){
 const air=rider?.air
 const kick=!reduced&&air?.airborne&&air.kick?
  air.kick*(1-MathUtils.smoothstep(camera.aspect,.6,.95)):0
 // Let the folded knees enter the view. A hard fall also needs clearance
 // between the bottom of the near plane and the snow during the roll.
 const near=kick ? .15 : rider?.crash?.hard ? .18 : normalNear
 const zoom=1-.445*Math.abs(kick)
 if(camera.near!==near||camera.zoom!==zoom){
  camera.near=near
  camera.zoom=zoom
  camera.updateProjectionMatrix()
 }
 return kick
}

export function grabPitch(camera,kick,yaw,pitch){
 if(!kick)return pitch
 // Look just outside the bent knee so the glove and binding stay
 // side by side. Keep the eye clear of the thigh as it comes up.
 const x=Math.sin(yaw),z=Math.cos(yaw),hold=Math.abs(kick)
 camera.position.x+=.423*kick*z-.041*hold*x
 camera.position.z-=.423*kick*x+.041*hold*z
 camera.position.y+=.045*hold
 return MathUtils.lerp(pitch,.935,hold)
}
