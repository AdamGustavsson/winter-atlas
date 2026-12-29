import * as T from 'three'
import {v,group,white} from './rescueModel.js'
import {person} from './rescueCast.js'
import {speedRide} from './speedRide.js'
import {speedPose} from './speedPose.js'
import {skiTail} from './skier.js'
import {snowSpray,tailSpray} from './spray.js'
import {sunWay} from './daylight.js'
import {speedWing} from './speedWing.js'
import {speedFilm,flying,skiing,track} from './speedPath.js'
const {sin,cos,max,min,atan,PI}=Math
const {smoothstep:S,lerp:L}=T.MathUtils

// The canopy leads around the flight axis. Carry the harness along its
// arc while the pilot and helmet lag behind the lines, then settle back.
function rollRig(root,{at,yaw,pitch},{angle,swing}){
 const axis=v(sin(yaw)*cos(pitch),-sin(pitch),cos(yaw)*cos(pitch))
 const rotation=new T.Quaternion().setFromAxisAngle(axis,angle)
 const pivot=v(0,3.35,0).addScaledVector(axis,3.35*sin(pitch))
 root.position.copy(at).add(pivot).sub(pivot.applyAxisAngle(axis,angle+swing))
 root.quaternion.premultiply(rotation)
 return rotation
}

export function speedScene(h,u={mode:{value:v(1,0,0)}},reduced=()=>false){
 const scene=new T.Scene(),root=group(scene),wing=speedWing(root)
 const pilot=person(root,{coat:0xff5915,pack:0x152642,helmet:white,lens:0x32b4de,skis:'black-crows-camox'})
 // Hide the helmet from the wearer's eyes but keep its silhouette on the snow.
 const helmet=new T.Mesh(new T.SphereGeometry(.138,12,8),new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}))
 helmet.castShadow=true;root.add(helmet)
 const sun=new T.DirectionalLight(0xffefd7,2.4)
 scene.add(sun,sun.target,new T.HemisphereLight(0xf4f8ff,0xaac6e8,2.17))
 const contact=skiContact(scene,h,sun,u.mode)
 const spray=snowSpray(scene,u,()=>0)
 const burst=tailSpray(scene,u)
 // Sample the moment of contact even if a seek or a long frame skips it.
 function strike(t){
  const r=flying(t,h),{at,yaw}=r,X=sin(yaw),Z=cos(yaw)
  const bed=(x,z)=>h(at.x+x*Z+z*X,at.z+z*Z-x*X)-at.y
  const {pose}=speedPose(t,r,bed)
  return [-1,1].map(s=>{
   const {base,rotation}=pose.feet(s)
   const q=v(0,skiTail.y,skiTail.z).applyQuaternion(rotation).add(base)
   const x=at.x+q.x*Z+q.z*X,z=at.z+q.z*Z-q.x*X
   return {s,x,y:h(x,z),z,X,Z,gx:h(x-.5,z)-h(x+.5,z),gz:h(x,z-.5)-h(x,z+.5)}
  })
 }
 let lens,stance,previous
 const flight={...speedFilm,canopy:wing.surface,root,lines:wing.points,arms:pilot.arms,legs:pilot.legs,view:'follow',frameRescue:frame,render,
  takeOver(t,solid){
   previous=undefined
   return speedRide(t,h,solid)
  },
  tracks(marks){
  const {at,air,carve,compression}=flight.motion
  if(!air)marks.carve(pilot,at,stance,carve,.12*compression,compression)
 }}
 function frame(t,camera,live){
  const r=live??flying(t,h),{at,yaw,bank,pitch,air,d,carve,compression}=r
  if(live)t+=r.elapsed
  if(!!flight.motion?.free!==!!live)previous=undefined
  const age=r.stopped||0
  const own=flight.view==='ski',calm=reduced()
  const local=(x,y,z)=>v(x*cos(yaw)+z*sin(yaw),y,z*cos(yaw)-x*sin(yaw)).add(at)
  const bed=(x,z)=>{const p=local(x,0,z);return h(p.x,p.z)-at.y}
  const rider=speedPose(t,r,bed,calm),{hip,lean,hand,brake,pose}=rider
  stance=rider.stance
  root.position.copy(at);root.rotation.set(0,yaw,0)
  flight.rotation=rider.angle||rider.swing?rollRig(root,r,rider):null
  pilot.head.visible=!own
  pilot.pose(t,pose)
  helmet.visible=own
  if(own)helmet.position.copy(pilot.head.position).applyQuaternion(pilot.head.parent.quaternion).add(pilot.head.parent.position)
  contact(r)
  burst(r.tap,strike)
  const dt=previous===undefined?0:t-previous
  if(previous===undefined||dt<0||dt>.28)spray.reset()
  if(t!==previous){
   const fall=air?0:bed(0,-.5)-bed(0,.5),cross=air?0:bed(-.5,0)-bed(.5,0)
   spray.update(dt,at,stance,v(sin(yaw),0,cos(yaw)),v(cos(yaw),0,-sin(yaw)),fall,cross,carve,.11*compression,compression,!air)
  }
  previous=t
  wing.update(t,r,hip,hand,brake,rider.frame,bed)
  flight.roll=calm?0:-.91*lean
  flight.motion=r
  lens=camera
  if(own){
   // Move the eye around the shoulder as the pilot looks at the cloth.
   const glance=calm?0:rider.watch
   camera.position.set(-.54*lean+.24*glance,hip+.692+.07*glance,.23-.21*glance).applyQuaternion(root.quaternion).add(root.position)
   camera.near=.08;camera.fov=camera.aspect<1?99:85
   camera.updateProjectionMatrix()
   const lead=calm?0:.65*r.gaze+2.52*glance
   let dip=L(.52+.57*pitch,.33+.47*pitch,air)+.045*compression
   if(glance)dip=L(dip,atan((hip+.63-bed(1,-3.3))/3.45),glance)
   return [...at.toArray(),1,-yaw-lead,dip]
  }
  // Swing from ski level into the chase and come alongside on touchdown.
  const ride=live?0:S(d,50,103)-S(d,200,270)+S(d,1060,1165)-S(d,1400,1530)+S(d,2600,2720)-S(d,2800,2920)
  const chase=live?1:S(t,0,6)-S(t,193,199)-.48*ride
  const wide=live?0:S(d,3170,3250)-S(d,3445,3520)
  const side=sin(.108*t+.5)*3.3+2.2*sin(.24*t)
  const shot=calm?0:r.tap?.shot??0
  // See over the near lip as the skis drop into the snow channel.
  const {side:kick=0,high}=r.tap??{}
  // Close in from the valley side, keeping the cliff beside the pilot.
  const wall=live||calm?0:S(d,946,998)-S(d,1044,1100)
  // Hold a close chase from the ridge through the upper roll. Let the
  // camera cross to the valley side only once the pilot is upright.
  const close=live||calm?0:S(t,42.15,44)-S(d,1044,1100)
  const follow=L(5.3,side,chase)-wide*1.6+4*(S(d,900,990)-S(d,1060,1140))
  const offset=live?0:L(L(follow,kick*(high?6.45:5.7),shot),1.85,wall)
  const depth=live?9.5:L(5+6*chase-1.4*wide,high?3.6:5.25,shot)-3.35*close
  // Slide beside the pilot as the wing comes down, then draw in
  // enough to see the last folds and the glance over the shoulder.
  const orbit=S(age,0,3.45),settle=S(age,.45,3.95),near=S(age,3.6,5.94)
  const angle=L(Math.atan2(offset,depth),calm?.45:1.86,orbit)
  const radius=L(Math.hypot(offset,depth),8.1-1.3*near+1.6*(1-S(camera.aspect,.9,1.42)),orbit)
  const rise=L(1.42+chase*(3.28+depth*atan(pitch)*.96)+wide*.7,high?6.35:4.25,shot)-.96*close
  const eye=local(sin(angle)*radius,L(rise,3.36+.4*near,orbit),-cos(angle)*radius-1.8*settle)
  eye.y=max(eye.y,h(eye.x,eye.z)+1.4)
  // Clear convex lips between the lens and the waist, even when both
  // endpoints already clear the ground.
  for(let j=1;j<10;j++){
   const k=j/10,x=L(at.x,eye.x,k),z=L(at.z,eye.z,k)
   eye.y=max(eye.y,at.y+.8+(h(x,z)-at.y-.18)/k)
  }
  const target=local((live?-.68:-1.75)*bank,L(2.32+.42*chase+.5*wide-.46*close,1.86,shot),L(.43+1.23*chase-.82*close,.18,shot))
  if(settle)target.lerp(local(0,.95+.04*near+bed(0,-1.7)*.5,-1.7-.13*near),settle)
  camera.position.copy(eye)
  camera.near=.38
  camera.fov=min(100,360/PI*atan(Math.tan((56-3*wide)*PI/360)*max(1,.87/camera.aspect)))
  camera.lookAt(target);camera.rotateZ(-(.22+.12*wall)*bank)
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  return [...target.toArray(),eye.distanceTo(target),Math.atan2(eye.x-target.x,target.z-eye.z),0]
 }
 function render(renderer){
  // Use the terrain depth buffer, including any intervening rock.
  const clear=renderer.autoClear,{shadowMap}=renderer,{enabled,type}=shadowMap
  try{
   renderer.autoClear=false;shadowMap.enabled=sun.castShadow;shadowMap.type=T.PCFSoftShadowMap
   renderer.render(scene,lens)
  }finally{renderer.autoClear=clear;shadowMap.enabled=enabled;shadowMap.type=type}
 }
 return flight
}

// Receive the moving shade on the same snow that holds the ski edges.
// Follow the local fall line so even the long traverses get a compact
// receiver. Sample the full strip once, outside the render loop.
function skiContact(scene,h,sun,mode){
 function patch(g){
  const receiver=new T.Mesh(g,new T.ShadowMaterial({opacity:.32,color:0x152546,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
  receiver.receiveShadow=true;receiver.position.y=.045
  scene.add(receiver)
  return receiver
 }
 const receivers=skiing.map(([a,b])=>{
  const dir=track(b).sub(track(a)).normalize()
  const g=new T.PlaneGeometry(40,b-a+66,54,Math.ceil((b-a+66)*1.4)).rotateX(-PI/2)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
   const d=(a+b)/2+p.getZ(i),c=track(d)
   const extra=d<0?d:max(0,d-skiing.at(-1)[1])
   const x=c.x+dir.z*p.getX(i)+dir.x*extra,z=c.z-dir.x*p.getX(i)+dir.z*extra
   p.setXYZ(i,x,h(x,z),z)
  }
  g.computeVertexNormals()
  return patch(g)
 })
 // Off the film line, move a small snow receiver under the skier. Snap
 // to the same metre grid on every update to avoid a crawling shadow.
 const mobile=patch(new T.PlaneGeometry(32,32,32,32).rotateX(-PI/2))
 function follow(at){
  const {geometry:g,position:c}=mobile,p=g.attributes.position
  if(max(Math.abs(c.x-at.x),Math.abs(c.z-at.z))<6)return
  c.x=Math.round(at.x);c.z=Math.round(at.z)
  for(let i=0;i<p.count;i++)p.setY(i,h(p.getX(i)+c.x,p.getZ(i)+c.z))
  p.needsUpdate=true
  g.computeVertexNormals();g.computeBoundingSphere()
 }
 sun.shadow.mapSize.setScalar(512)
 sun.shadow.bias=-.0002;sun.shadow.normalBias=.012
 Object.assign(sun.shadow.camera,{left:-14,right:14,bottom:-14,top:14,near:1,far:74})
 sun.shadow.camera.updateProjectionMatrix()
 const light=v()
 return ({at,d,free,gap,tap})=>{
  if(tap)gap=at.y-h(at.x,at.z)
  mobile.visible=!!(free||tap?.shot)&&gap<12
  if(mobile.visible){
   follow(at)
   mobile.material.opacity=.43*(1-S(gap,5,12))*(tap?.shot??1)
  }
  receivers.forEach((mesh,i)=>{
   if(free){mesh.visible=false;return}
   const [a,b]=skiing[i],away=max(a-d,d-b)
   const edge=min(28,(d<a?a-(skiing[i-1]?.[1]??-60):(skiing[i+1]?.[0]??b+60)-b)/2)
   mesh.visible=away<edge
   mesh.material.opacity=.43*(1-S(away,edge-12,edge))*(1-(tap?.shot??0))
  })
  sun.castShadow=mobile.visible||receivers.some(b=>b.visible)
  sun.target.position.copy(at);sun.position.copy(at).addScaledVector(sunWay(mode.value,light),34)
 }
}
