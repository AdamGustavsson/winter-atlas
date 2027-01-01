import * as T from 'three'
import {nordicCourse} from './nordicCourse.js'
import {bouchet} from './nordicPath.js'
import {athlete} from './nordicAthlete.js'
import {nordicSnow} from './nordicSnow.js'
import {sunWay} from './daylight.js'
import {skiContact} from './skiAudio.js'

const {max,sin,cos,atan2}=Math
const {smoothstep:S}=T.MathUtils
export const nordicLabels={
 'Cross-country skiing':'Ski de fond','Bois du Bouchet':'Bois du Bouchet',
 'Maison Nordique':'Maison Nordique','The meadow':'La prairie',
 'Into the woods':'En forêt','High point':'Point haut','The return':'Le retour',
 'Classic':'Classique','Skating':'Patinage','Double poling':'Poussée simultanée',
 'Gliding':'Glisse','Braking':'Freinage','Push to start':'Pousser pour partir','Finish':'Arrivée'
}
export const nordicFilm={
 kind:'nordic',title:'Cross-country skiing',fr:nordicLabels['Cross-country skiing'],
 start:bouchet[0],area:'Bois du Bouchet',points:bouchet,duration:660,
 stages:[[0,'Maison Nordique'],[41,'Double poling'],[86,'Skating'],[177,'The meadow'],
  [246,'Into the woods'],[368,'High point'],[423,'The return'],[635,'Finish']]
}
// IGN survey samples taken along the playable line, from the same
// Brévent sector used by the renderer. The official trail is 2.8 km.
export const nordicProfile={
 metres:2728,up:20,down:20,peak:1057,
 heights:[1038.6,1038.1,1038.6,1038.8,1039.4,1039.8,1040.3,1041.2,1040.7,1041.1,1041.7,1042.1,1042.5,1042.6,1042.7,1042.9,1043,1043.1,1043.4,1043.9,1044.2,1044.5,1044.9,1045.2,1045.4,1046,1046.7,1047,1047,1047.3,1047.7,1048.3,1048.6,1048.8,1049.1,1049.5,1049.7,1050.1,1050.3,1050.7,1050.6,1050.4,1051,1051.3,1051.6,1052.2,1052.5,1053.1,1053.7,1054.3,1054.7,1055.1,1055.1,1055.1,1055.5,1056.1,1056.7,1057.3,1057.3,1056.7,1056.3,1055.7,1055.2,1054.6,1054.3,1054.2,1053.8,1053.2,1053,1052.5,1052,1051.6,1050.9,1050.6,1050.4,1050,1049.5,1049,1049,1048.4,1048.1,1048.5,1048.3,1047.7,1047.5,1047.2,1046.7,1046.6,1045.9,1045.3,1044.9,1044.5,1044.1,1044.1,1043.7,1043.2,1043.2,1042.5,1042.3,1042.1,1041.6,1041.1,1040.8,1040.6,1040.4,1039.8,1039.2,1039,1038.9,1038.8,1038.9]
}

function sounds(r,own,t){
 const {speed,lean,at,brake,effort,polePhase,poling,skate}=r
 const load=effort*(.55+.45*Math.cos(Math.PI*2*(polePhase||0)-.5))
 const turn=lean+load*.11*Math.sin(Math.PI*r.beat)
 const foot=skiContact({...at,speed,lean:turn,own,skid:brake},0,.86)
 return mix=>{
  mix.underfoot=foot
  const level=(own?1:.66)*S(speed,0,2)
  mix.edges={gain:level*(.048+.036*load+.086*brake),speed:.65+.055*speed,pan:-turn,cutoff:3700+speed*270}
  if(polePhase!=null){
   const pair=poling+skate>.5
   mix.contacts={kind:pair?'push':'pole',phase:pair?(polePhase+.19)%1:polePhase,elapsed:t,
    gain:level*.27*effort,width:own?.37:.16,pan:0}
  }
 }
}

// The manual camera stays behind the line so a lane change doesn't jerk
// the horizon. Film views travel around the skier in the open meadow.
function follow(camera,route,r,t,own,quiet){
 const {at:p,distance:d,grade,lean,beat,glide,effort}=r
 const yaw=route.yaw(d,5.4)
 const x=sin(yaw),z=cos(yaw),portrait=camera.aspect<.86
 const local=(u,h,w)=>new T.Vector3(p.x+u*z+w*x,p.y+h+grade*w,p.z+w*z-u*x)
 if(own){
  const swing=quiet?0:effort*Math.cos(beat*Math.PI)
  const h=1.5-.43*glide-.014*swing*swing-.12*r.poling*effort
  const forward=.118+.15*glide+(.118*r.poling+.086*r.skate)*effort
  camera.position.copy(local(-.18*lean-.034*swing,h,forward))
  camera.near=.088;camera.fov=portrait?91:86
  camera.updateProjectionMatrix()
  return [...p.toArray(),1,-yaw-.55*r.direction,.363-Math.atan(grade)+.04*glide]
 }
 const window=(a,b)=>S(t,a,a+5)-S(t,b-5,b)
 const chase=quiet?0:r.free?1-S(r.elapsed,0,1.8):1
 const orbit=chase*(2.47*(1-S(t,.7,9))-1.53*window(40,56)+1.55*window(83,101)-2.69*window(169,194)
  +1.25*window(306,322)-1.4*window(412,437)+1.48*window(607,628)-2.1*S(t,651,659))
 const angle=orbit+(portrait?.07:.23)*sin(.017*d+1.6)
 const side=sin(angle),rear=cos(angle)
 const range=portrait?4.78+.78*side*side:4.08-.72*S(Math.abs(angle),.5,1.5)
 const eye=local(range*side,1.63-.48*side*side,-range*rear)
 eye.y=max(eye.y,route.snow(eye.x,eye.z)+1.02)
 const target=local(-lean*.4,.80-.15*max(0,rear),.85*max(0,rear))
 camera.position.copy(eye)
 camera.near=.29;camera.fov=portrait?57:47
 camera.lookAt(target)
 camera.updateProjectionMatrix();camera.updateMatrixWorld()
 return [...target.toArray(),eye.distanceTo(target),atan2(eye.x-target.x,target.z-eye.z),0]
}

export function nordicScene(snow,u={mode:{value:new T.Vector3(1,0,0)}},reduced=()=>false){
 const scene=new T.Scene(),route=nordicCourse(snow,nordicFilm.duration)
 const runner=athlete(scene,snow),tracks=nordicSnow(scene,route,u.mode)
 const sun=new T.DirectionalLight(0xffeddb,2.1),sky=new T.HemisphereLight(0xf1f7ff,0xa7c1ed,2.05)
 sun.castShadow=true;sun.shadow.mapSize.setScalar(512)
 sun.shadow.bias=-.0002;sun.shadow.normalBias=.009
 Object.assign(sun.shadow.camera,{left:-3.7,right:3.7,top:3.7,bottom:-3.7,near:1,far:23})
 sun.shadow.camera.updateProjectionMatrix()
 scene.add(sun,sun.target,sky)
 runner.root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}})
 const light=new T.Vector3()
 let lens
 const film={...nordicFilm,view:'follow',takeOver:route.takeOver,frameRescue:frame,render,route,runner}
 function frame(t,camera,live){
  const r=live??route.sample(t),{at:p,distance:d,yaw,off}=r
  if(live)t+=r.elapsed
  const own=film.view==='ski'
  function plant(back,lateral){
   const q=route.at(d-back,off+lateral-back*r.side/max(2.5,r.speed))
   return q.sub(p).applyAxisAngle(up,-yaw)
  }
  const stance=runner.pose({...r,p,own,plant})
  tracks(r,stance,runner.both)
  sun.target.position.copy(p)
  sun.position.copy(p).addScaledVector(sunWay(u.mode.value,light),11)
  film.motion={...r,mix:sounds(r,own,t)}
  film.roll=own&&!reduced()?-.18*r.lean:0
  lens=camera
  return follow(camera,route,r,t,own,reduced())
 }
 function render(renderer){
  const {autoClear,shadowMap}=renderer,{enabled,type}=shadowMap
  try{
   renderer.autoClear=false;shadowMap.enabled=true;shadowMap.type=T.PCFSoftShadowMap
   renderer.render(scene,lens)
  }finally{renderer.autoClear=autoClear;shadowMap.enabled=enabled;shadowMap.type=type}
 }
 return film
}
const up=new T.Vector3(0,1,0)
