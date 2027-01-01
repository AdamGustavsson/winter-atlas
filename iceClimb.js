import * as T from 'three'
import {v} from './rescueModel.js'
import {createSnowfall} from './snowfall.js'
import {day} from './snowDay.js'
import {climbPose,partnerPose} from './iceClimbMotion.js'
import {climber,rigging} from './iceClimbActors.js'
import {iceFall,iceSite} from './iceClimbFall.js'

const {sin,cos,PI}=Math,{smoothstep:S,lerp}=T.MathUtils
export const iceClimbFilm={
 kind:'iceClimb',title:'Ice climbing',sub:'Cascade de Bérard · Vallorcine',duration:72,
 stages:[[0,'The frozen curtain'],[6,'First swing'],[13,'Front points'],[20,'On belay'],[27,'The blue pillar'],[39,'Above the torrent'],[51,'The last bulge'],[62,'At the anchor']]
}
export const iceClimbLabels={
 'Ice climbing':'Cascade de glace','Cascade de Bérard · Vallorcine':'Cascade de Bérard · Vallorcine',
 'The frozen curtain':'Le rideau de glace','First swing':'Premier ancrage','Front points':'Les pointes avant',
 'On belay':'À l’assurage','The blue pillar':'Le pilier bleu','Above the torrent':'Au-dessus du torrent',
 'The last bulge':'Le dernier ressaut','At the anchor':'Au relais'
}
export const iceClimbProfile=Array.from({length:120},(_,i)=>Math.round(1406+climbPose(72*i/119).center))
const shift=(p,x,y,z)=>v(x,y,z).add(p)
export function iceShot(t,p=climbPose(t),b=partnerPose(t,p)){
 const {hip,center,shake}=p
 const track=v(.019*sin(2.87*t),center+.9,hip.z)
 const shot=(eye,target,fov,wide=1)=>{
  const handheld=.0019+.0012*sin(.78*t)
  eye.x+=handheld*sin(t*4.43)
  eye.y+=handheld*cos(t*4.11)+.004*shake
  return {eye,target,fov,wide}
 }
 if(t<6){
  const u=S(t,-.69,6.42),angle=lerp(-.556,.19,u)
  const d=lerp(3.21,6.17,u)
  return shot(shift(track,d*sin(angle),-.65+.67*u,-d*cos(angle)),shift(track,.68*u,.163+.27*u,-.24*u),51,1.08)
 }
 if(t<13){
  const u=S(t,6,13)
  return shot(shift(track,1.14-.54*u,.94+.263*u,-1.03-.35*u),shift(track,.045,.937,.188),48+4*u,1.12)
 }
 if(t<20){
  const u=S(t,13,20)
  return shot(shift(track,-1.11+.66*u,-.914+.54*u,-.743-.5*u),shift(track,.01,-.563,.139),41+4*u,1.09)
 }
 if(t<27){
  const u=S(t,20,27)
  return shot(shift(b.hip,-1.04-1.38*u,.18+1.96*u,1.76-2.42*u),shift(b.hip,-.128,.32+.099*u,.065),43+4*u,1.12)
 }
 if(t<39){
  const u=S(t,26.8,39.2),angle=lerp(-.665,.27,u),d=2.78+1.53*sin(PI*u)
  return shot(shift(track,d*sin(angle),-.828+1.92*u,-d*cos(angle)),shift(track,0,.178,.1),47+4*u,1.08)
 }
 if(t<51){
  const u=S(t,39,51)
  return shot(shift(track,-.43-.281*u,2.59+.69*u,-.735-.212*u),shift(track,0,-.04,-.102),58+4*u,1.15)
 }
 if(t<62){
  const u=S(t,51,62)
  return shot(shift(track,1.38+1.17*u,.462-1.47*u,-1.154-1.27*u),shift(track,.033,.589-.359*u,.091),50+3*u,1.15)
 }
 const u=S(t,65.48,72.87),s=S(t,62,66.1)
 return shot(shift(track,lerp(-1.42+.87*s,-4.73,u),lerp(.99+.53*s,1.46,u),lerp(-1.67,-3.14,u)),
  shift(track,.166+.023*s,1.07+.038*s-.666*u,.049),48+7*u,1.15)
}
export function iceClimbScene(height,grain,compact=false){
 const scene=new T.Scene(),lens=new T.PerspectiveCamera(45,1,.021,160)
 const origin=iceSite(height)
 const still=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
 let snow
 const fall=iceFall(scene,height,origin,grain,compact)
 const lead=climber(scene),belay=climber(scene,true),rope=rigging(scene)
 const sky=new T.HemisphereLight(0xd6e8ff,0xaac7db,1.53)
 const key=new T.DirectionalLight(0xfff1d8,2.61)
 const rim=new T.DirectionalLight(0x9bdcff,1.15)
 rim.position.set(-5,3,2)
 scene.add(sky,key,key.target,rim)
 key.castShadow=true;key.shadow.mapSize.setScalar(compact?1024:2048)
 key.shadow.bias=-.00015;key.shadow.normalBias=.006
 scene.fog=new T.FogExp2(0xc3e5ff,.0094)
 function frame(t,camera){
  const p=climbPose(t),b=partnerPose(t,p)
  const {eye,target,fov,wide}=iceShot(t,p,b)
  lead(p);belay(b);rope(t,p,b);fall(t,p)
  lens.aspect=camera.aspect
  lens.fov=Math.min(100,2*Math.atan(Math.tan(fov*PI/360)*Math.max(1,wide/lens.aspect))*180/PI)
  lens.position.copy(eye);lens.lookAt(target)
  lens.updateProjectionMatrix();lens.updateMatrixWorld()
  // The close cliff and climbers use a separate depth pass. Draw flakes
  // with the same lens so ice, rope and hands all occlude the weather.
  if(day.fall>0)snow??=createSnowfall(scene,lens,compact)
  snow?.update(t,day.fall,day.wind,still?.matches)
  camera.position.copy(origin).add(eye);camera.quaternion.copy(lens.quaternion)
  camera.fov=lens.fov;camera.updateProjectionMatrix();camera.updateMatrixWorld()
  const size=Math.max(2.32,eye.distanceTo(target)*.985)
  Object.assign(key.shadow.camera,{left:-size,right:size,bottom:-size,top:size,near:1,far:69})
  key.shadow.camera.updateProjectionMatrix()
  key.target.position.copy(target);key.position.copy(target).add(v(14,17,-22))
  return [origin.x+target.x,origin.y+target.y,origin.z+target.z,eye.distanceTo(target),Math.atan2(eye.x-target.x,target.z-eye.z),0]
 }
 function render(renderer){
  const {autoClear,shadowMap}=renderer,{enabled,type}=shadowMap
  try{
   renderer.autoClear=false;renderer.clearDepth()
   shadowMap.enabled=true;shadowMap.type=T.PCFSoftShadowMap
   renderer.render(scene,lens)
  }finally{renderer.autoClear=autoClear;shadowMap.enabled=enabled;shadowMap.type=type}
 }
 return {...iceClimbFilm,frameRescue:frame,render}
}
