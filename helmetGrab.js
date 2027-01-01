import {MathUtils} from 'three'

// In portrait the binding is almost directly below the eye at full tuck.
// Follow the bent shoulder and widen the field through the reach so that
// the edge clears the bottom controls while the landing stays visible.
// The kick already eases to zero before touchdown.
export function skiLens(camera,rider,normalNear,reduced=false,height=null){
 const air=rider?.air
 const kick=!reduced&&air?.airborne&&air.kick?
  air.kick*(1-MathUtils.smoothstep(camera.aspect,.6,.95)):0
 // Let the folded knees enter the view. A hard fall also needs clearance
 // between the bottom of the near plane and the snow during the roll.
 let near=kick ? .15 : rider?.crash?.hard ? .18 : normalNear
 const zoom=1-.445*Math.abs(kick)
 if(rider&&height){
  // On a steep traverse the uphill corner can cut into the slope even
  // with a metre of snow clearance directly below the helmet. Bound the
  // distance from the eye to every corner, including during free look.
  const {x,y,z}=camera.position,h=height(x,z),step=25/64
  // Use the higher side over one terrain triangle. A central difference
  // underestimates the bank when the skis cross the bottom of a gully.
  const dx=(Math.max(h,height(x-step,z),height(x+step,z))-h)/step
  const dz=(Math.max(h,height(x,z-step),height(x,z+step))-h)/step
  // Reserve a fifth of the helmet floor for mesh variation. Restore depth
  // precision in the air once clear of even the highest 0.73 m snow drift.
  const floor=rider.crash?.hard ? .46 : 1
  const room=Math.max(.8*floor,y-h-.8)
  const half=Math.tan(camera.fov*Math.PI/360)/zoom
  const extent=Math.sqrt((1+dx*dx+dz*dz)*(1+half*half*(1+camera.aspect*camera.aspect)))
  if(near*extent>room)near=room/extent
 }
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
