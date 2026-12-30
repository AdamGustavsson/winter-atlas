import {ridgePass} from './ridgeLift.js'
import {cloudFilm,inversion,inversionCamera} from './inversion.js'
import {glideRide} from './glideRide.js'
import {choughs} from './flightChoughs.js'
import * as T from 'three'
import {snowEffects} from './flightSnow.js'
import {v,group,rod,mesh} from './rescueModel.js'
import {flightFilm,route,poseTime,turnBack,S,L} from './flightPath.js'
import {pilot} from './flightPilot.js'
import {canopy} from './flightWing.js'
import {ropePhase} from './sheaves.js'

const {sin,cos,PI,max,min}=Math
// Meet the downhill car just after it clears the summit station.
const epoch=87
const launchCue=flightFilm.stages[1][0]
// One mark on the snow between the fabric and the pilot for both lenses.
const rigCentre=[0,1,-4.65]
// Keep each shot at natural speed. The three location cuts skip the
// intervening travel on the lift, traffic and river clocks as well.
export const valleyTime=t=>t+(t>=64?114-epoch:0)+(t>=106?310:0)+(t>=142?258:0)
function cameraMove(t,r,h,lift,aspect){
 const {at,yaw}=r
 const local=(x,y,z)=>v(at.x+cos(yaw)*x+sin(yaw)*z,at.y+y,at.z+cos(yaw)*z-sin(yaw)*x)
 const view=(eye,target,fov,wide=1,roll=0)=>{
  eye.y=max(eye.y,h(eye.x,eye.z)+.24)
  return {eye,target,fov:min(102,Math.atan(Math.tan(fov*PI/360)*max(1,wide/aspect))*360/PI),roll}
 }
 if(t<12){
  // Keep the chapter cue inside one move. Match the mark on the snow
  // before dollying down the sightline and widening to the ground lens.
  const push=S(t,5.37,7.88),pull=S(t,launchCue-.2,9.12)
  const rise=S(t,8.96,11.6),around=S(t,10.38,12)
  const range=4.8*Math.pow(5.5,1-pull)
  const ground=local(-range-4.3*rise+1.9*around,2.4+.49*(range-4.8)+1.29*rise,-.85+.30*(range-4.8)-6*around)
  const mark=local(...rigCentre).lerp(local(0,.89+3.12*rise,-.3-2.85*sin(rise*PI)),pull)
  const groundFov=50+20*rise+9*sin(rise*PI)
  if(push===1)return view(ground,mark,groundFov,1.35)

  const phase=ropePhase(lift,epoch+t),p=lift.travel(lift.route*(.5-.4994*cos(phase*PI)),1)
  const cabin=v(p.x,p.y-4.41,p.z)
  // Finish the arc just short of the Planpraz bearing. Slide under
  // the cables without panning back to follow the departing car.
  const orbit=S(t,-.45,4.04),drift=S(t,3.32,6.35)
  const bearing=-.57+1.71*orbit,radius=23-7*orbit
  const direction=v(radius*sin(bearing),-3.75-1.3*orbit,-radius*cos(bearing))
  const eye=cabin.clone().sub(direction).add(v(0,.65+1.6*drift,-10*drift))
  const pan=S(t,3.45,5.37),zoom=S(t,4.18,6.95)
  const wing=local(...rigCentre).sub(eye)
  const pitch=p=>Math.atan2(p.y,Math.hypot(p.x,p.z))
  const a=L(bearing,Math.atan2(wing.x,-wing.z),pan),b=L(pitch(direction),pitch(wing),pan)
  const ray=v(sin(a)*cos(b),sin(b),-cos(a)*cos(b))
  const distance=L(direction.length(),wing.length(),pan)
  const lens=Math.tan(39*Math.pow(2.95/39,zoom)*PI/360)

  const groundLens=Math.tan(groundFov*PI/360)
  const target=eye.clone().addScaledVector(ray,distance).lerp(mark,push)
  const offset=ground.sub(mark)
  // Projected size depends on distance times tan(half FOV). Interpolate
  // both in log space so the last few metres don't race past the wing.
  const depth=distance*Math.pow(offset.length()/distance,push)
  const fov=Math.atan(lens*Math.pow(groundLens/lens,push))*360/PI
  ray.negate().lerp(offset.normalize(),push).normalize()
  return view(eye.copy(target).addScaledVector(ray,depth),target,fov,L(1.21,1.35,push))
 }
 if(t<20){
  const close=S(t,12.12,14.4)-S(t,16.3,19.92),lift=S(t,16,20)
  return view(local(-3.88+1.77*close-2*lift,.92-.46*close+.5*lift,2.56-3.33*close-3.05*lift),local(0,.79-.55*close+.18*lift,.11),40,1.12)
 }
 if(t<64){
  // Keep moving through the end of the pullback. Follow an arc at
  // canopy height, then ease back onto the line of the incoming birds.
  const pull=S(t,20,28.5),arc=S(t,19.35,36.5),returning=S(t,36.5,49)
  // Stagger the closest pass and the climb to keep the camera moving
  // as the mountains change direction in the frame.
  const close=S(t,26,33)-S(t,33,45)
  const climb=S(t,30,40)-S(t,40,49)
  const float=returning-S(t,49,61)
  const angle=L(L(-.307,1.193,arc),Math.atan2(11.78,23.22),returning)
  const radius=L(3.38+17.4*pull,Math.hypot(11.78,23.22),returning)-8.3*close
  // Let her rise against the peaks before the camera catches up.
  const lag=.72*(S(t,30,33.6)-S(t,33.6,38))
  const height=1.67+3.46*pull+5.2*climb-1.6*float-lag
  const lead=1.5*(arc-returning)
  const eye=t>=49?local(-4.78-7*float,height,-20.22-3*float)
   :local(-radius*sin(angle),height,-radius*cos(angle))
  const target=local(lead*sin(angle),1.19+2.65*pull-.55*S(t,52,64),1+2*pull+lead*cos(angle))
  return view(eye,target,48+6*pull,1.25,.025*sin(t*.4))
 }
 if(t<106){
  // Pass the wingtip, drop below the pilot and look back up to
  // Brévent. Keep travelling around the same side as the wing levels.
  const u=(t-64)/42,sweep=.32*u+.68*S(t,57,92)
  const turn=S(t,78.5,92),exit=S(t,94,108)
  const angle=.81+1.07*sweep+1.968*turn+1.958*exit
  // Back away as the lens tightens to bring the summit station up
  // alongside the canopy. Rise above the sail on the way out.
  const summit=S(t,83.5,91.75)-S(t,94,105)
  const range=20-5.8*sin(PI*u)+7.1*summit
  const height=9-4.9*sin(PI*u)+3.3*u*u-9.45*summit
  const eye=at.clone().add(v(-range*sin(angle),height,-range*cos(angle)))
  const lead=2.4+.3*summit-4*exit
  const target=at.clone().add(v(lead*cos(angle),4,-lead*sin(angle)))
  return view(eye,target,65-21*summit,1.02+.07*summit,-.029*sin(PI*u))
 }
 if(t<142){
  const toe=S(t,119,124.4)-S(t,125.4,131),look=S(t,131,142)
  const eye=local(0,1.64,.205)
  const pitch=.8+.23*toe-.5*look+.014*sin(t*1.6)
  return view(eye,local(0,eye.y-at.y-Math.tan(pitch),1.205),65,1,.022*sin(.69*t))
 }
 if(t<166){
  const near=S(t,142,166)
  const eye=at.clone().add(v(-68+57*near,0,32-51*near))
  eye.y=h(eye.x,eye.z)+2.22+9.3*(1-near)+4.8*(1-S(t,142,148))
  return view(eye,local(0,3.8-1*near,0),24+12*near,1.12)
 }
 if(t<174){
  const side=S(t,166,167.88),retreat=S(t,168.25,174)
  return view(local(2.43+6*retreat,.55+1.46*retreat,4.38-4.15*side-2.65*retreat),
   local(0,.91-.68*side+1.45*retreat,-2.3*retreat),43+20*retreat,1.18)
 }
 const reverse=S(t,174,176.8),liftLook=S(t,177.05,178)
 const eye=at.clone().add(v(6.7-4.69*reverse,1.36+.09*reverse,3.8-3.73*reverse))
 const aim=at.clone().add(v(-.14,.77+.69*reverse+.66*liftLook,3.41-3.64*reverse))
 return view(eye,aim,52-20*reverse-4*liftLook,1.16)
}
function windsock(scene,x,z,h,angle){
 const pole=group(scene,x,h(x,z),z)
 rod(pole,0x535f68,[0,0,0],[0,3.6,0],.033)
 const mast=group(pole,0,3.55,0)
 const rings=[]
 for(let i=0;i<5;i++){
  const g=group(mast,0,0,i*.32)
  rings.push(g)
  const b=mesh(g,new T.CylinderGeometry(.206-.024*i,.23-.024*i,.322,18,1,true),new T.MeshStandardMaterial({color:i%2?0xf9f3de:0xf24618,side:T.DoubleSide}),0,0,.16)
  b.rotation.x=PI/2
 }
 return t=>{
  mast.rotation.y=angle+.13*sin(t*.7)
  const p=v()
  rings.forEach((g,i)=>{
   g.position.copy(p)
   g.rotation.x=.22+.064*i+.12*sin(4*t-i*.7)
   p.add(v(0,0,.32).applyQuaternion(g.quaternion))
  })
 }
}
export function paraglideScene(height,lift,snow=height,compact=false,evening=false){
 // Cache the local wind-sculpted snow for the cloth, boot marks and shadows.
 const effects=snowEffects(snow,compact)
 const h=effects.height
 const scene=new T.Scene(),root=group(scene),body=group(root)
 const birds=choughs(scene,h)
 const flyer=pilot(body),wing=canopy(root,flyer,evening)
 const flags=[windsock(scene,-1700.6,-4675.7,h,PI),windsock(scene,266,-4061,h,.13)]
 const fill=new T.HemisphereLight(0xfffaff,0xb6cbeb,2.38),sun=new T.DirectionalLight(0xffefda,2.34)
 sun.position.set(1,.74,.34)
 scene.add(fill,sun,sun.target,effects.group)
 effects.light(sun)
 const layer=evening?inversion(compact,height):null,offset=evening?64:0
 if(evening){
  fill.color.set(0xd0d5ff);fill.groundColor.set(0xffc7ac);fill.intensity=1.84
  sun.color.set(0xffae71);sun.intensity=3.1
 }
 let lens,clock
 const film={...(evening?cloudFilm:flightFilm),offset,pilot:root.position,evening,birds:birds.positions,epoch,frameRescue:frame,render,valleyTime,view:'follow',
  takeOver:(t,solid)=>glideRide(t+offset,h,solid,evening)}
 if(layer){
  film.clouds=(renderer,world,camera,still)=>layer.render(renderer,world,camera,scene,root.position,still?0:clock)
  film.release=layer.release
 }
 function frame(t,camera,live){
  t+=offset
  const r=live??(evening?ridgePass(t-offset):route(t,h))
  const own=film.view==='ski'
  if(live)t=r.time
  clock=t-offset
  effects.update(t,r,sun)
  if(evening)sun.position.copy(r.at).add(v(-20,5.1,6.4))
  birds.update(t,r,evening)
  root.position.copy(r.at);root.rotation.y=r.yaw
  body.rotation.y=turnBack(poseTime(t,r))
  flyer.pose(t,r,h,own);wing.update(t,r,h)
  for(const flag of flags)flag(t)
  lens=camera
  film.roll=0
  if(own){
   // The viewer can turn independently of the wing about the pilot's eyes.
   camera.position.copy(flyer.head.localToWorld(v(0,.045,.13)))
   camera.near=.075;camera.fov=camera.aspect<1?94:82
   camera.updateProjectionMatrix()
   film.roll=-.47*r.bank
   const followWing=r.touchdown?S(r.landingTime,170.5,172)-S(r.landingTime,172,174.6):0
   const lookUp=r.touchdown?S(r.landingTime,176.2,177.4):0
   return [...r.at.toArray(),1,-r.yaw-body.rotation.y,(evening?.32:.24)+.35*(r.dive??0)-.36*followWing-.44*lookUp]
  }
  const {eye,target,fov,roll}=live?chase(r,camera.aspect):evening?inversionCamera(clock,r,camera.aspect):cameraMove(t,r,h,lift,camera.aspect)
  camera.position.copy(eye)
  // Once the cables clear the lens, recover depth precision at Planpraz
  // so the thin fabric and its shadow stay distinct from the distant snow.
  camera.near=live?.38:t>=106&&t<142?.09:.38+12*(S(t,5.18,5.69)-S(t,5.7,7.4))
  camera.fov=fov;camera.lookAt(target);camera.rotateZ(roll)
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  return [...target.toArray(),eye.distanceTo(target),Math.atan2(eye.x-target.x,target.z-eye.z),0]
 }
 function render(renderer){
  // Preserve world depth so the terrain can really occlude the pilot.
  const clear=renderer.autoClear
  const map=renderer.shadowMap,{enabled,type}=map
  try{
   renderer.autoClear=false
   map.enabled=effects.group.visible;map.type=T.PCFSoftShadowMap
   renderer.render(scene,lens)
  }finally{renderer.autoClear=clear;map.enabled=enabled;map.type=type}
 }
 function chase(r,aspect){
  const {at,yaw,bank,dive,sink}=r
  const forward=v(sin(yaw),0,cos(yaw))
  const side=v(cos(yaw),0,-sin(yaw))
  // Slide clear of the falling sail, hold both pilot and fabric in
  // profile, then move in for the look back up. No cut at touchdown.
  const age=r.touchdown?r.elapsed-r.touchdown.elapsed:0
  const orbit=S(age,0,4.7),settle=S(age,1.4,6.1),close=S(age,6.4,10.2)
  const angle=1.53*orbit-.39*close
  const radius=13.6-2.7*orbit-6.8*close
  const back=radius*cos(angle)+3.6*(settle-close)
  const eye=at.clone().addScaledVector(forward,-back).addScaledVector(side,radius*sin(angle))
  eye.y+=6.4+sink*.78-2.4*orbit-2.24*close
  // Keep the whole wing in view and raise the chase camera over ridges.
  for(let i=1;i<=8;i++){
   const k=i/8,x=L(at.x,eye.x,k),z=L(at.z,eye.z,k)
   eye.y=max(eye.y,at.y+1.25+(h(x,z)-at.y)/k)
  }
  const target=at.clone().addScaledVector(forward,1.3+2*dive)
  target.addScaledVector(forward,-5.1*settle+3.68*close)
  target.y+=3.86-3.04*settle+.36*close
  target.addScaledVector(side,-bank*2)
  const half=29+3*orbit-13*close
  const fov=min(100,360/PI*Math.atan(Math.tan(half*PI/180)*max(1,1.1/aspect)))
  return {eye,target,fov,roll:-.17*bank}
 }
 return film
}
