import {day,sink} from './snowDay.js'
import * as T from 'three'
import {skiContact} from './skiContact.js'

// The passing skier is built from three instanced meshes. The upper body
// banks into the arc, while each boot and ski has its own snow contact.
const ink=0x172334,trim=0x354352,ice=0xdce9ee,amber=0xf08b26
export function passingSkier({block:b,oval:o,tube:t,loft,rod:r,roundBox:soft},part,coat,legs,hat,ski){
 if(part==='boot'){
  b(ink,0,.009,.05,.094,.018,1.58)
  b(ski,0,.021,.05,.094,.007,1.58)
  b(ski,0,.052,.916,.094,.022,.18,[-.39,0,0])
  for(const z of [-.65,.73])b(ice,0,.026,z,.093,.005,.034)
  for(const z of [-.19,.19])loft(trim,[[.026,.108,.082,.018,0,z],[.096,.106,.075,.018,0,z],[.122,.086,.055,.016,0,z]],0,0,1)
  soft(ink,0,.118,0,.128,.145,.31,.045,1)
  soft(trim,0,.203,-.03,.14,.196,.181,.044,1)
  for(const y of [.15,.218,.268])b(amber,0,y,y<.16?.075:-.022,.141,.02,y<.16?.081:.157)
  return
 }
 if(part==='leg'){
  // Unit length, from ankle to knee or knee to hip.
  loft(legs,[[0,.17,.17,.08],[.1,.204,.2,.092],[.21,.21,.206,.098],[.46,.201,.19,.09],[.8,.207,.214,.094],[1,.176,.185,.084]],0,0,3)
  o(legs,0,.99,0,.211,.46,.217)
  return
 }
 // Use the same hip-relative pattern for the articulated and rigid models.
 // The rigid model bakes the bend at build time, including the neck and pack.
 const mid=part==='mid',hip=mid?.86:0,back=mid?-.105:0
 const shell=(color,rings,shine=0)=>loft(color,rings.map(([y,w,d,r,x=0,z=0])=>
  [y+hip,w,d,r,x,z+back]),shine,0,mid?1:3)
 const lens=coat===0xd8402f||coat===0xe9b72f?0x45c6df:0xff8a30
 if(mid)shell(legs,[[-.09,.32,.216,.102],[.04,.42,.3,.14]])
 else o(legs,0,.015,0,.421,.243,.302)
 shell(coat,[[.032,.4,.32,.115],[.085,.467,.362,.14,0,.023],[.24,.425,.328,.13,0,.084],[.44,.464,.351,.127,0,.162],[.526,.386,.283,.102,0,.2],[.56,.25,.24,.1,0,.202]])
 shell(ink,[[.51,.27,.25,.11,0,.2],[.64,.245,.24,.11,0,.24],[.735,.27,.29,.12,0,.26]])
 shell(trim,[[.09,.24,.16,.07,0,-.17],[.17,.325,.216,.08,0,-.149],[.445,.315,.21,.08,0,-.046],[.507,.245,.15,.07,0,-.018]])
 b(ink,0,hip+.261,back-.212,.226,.255,.039,[.36,0,0])
 b(hat,0,hip+.315,back-.219,.175,.026,.015,[.36,0,0])
 shell(hat,[[.705,.303,.341,.13,0,.25],[.776,.294,.335,.14,0,.245],[.837,.226,.26,.11,0,.244],[.867,.115,.14,.055,0,.24]])
 shell(ink,[[.637,.246,.132,.061,0,.371],[.735,.302,.154,.072,0,.363]])
 shell(lens,[[.649,.192,.12,.055,0,.393],[.68,.256,.14,.069,0,.386],[.72,.274,.14,.069,0,.38]],.84)
 if(!mid){
  r(ink,[0,.084,.207],[0,.49,.35],.013)
  shell(trim,[[.685,.31,.351,.139,0,.25],[.725,.313,.353,.14,0,.25]])
  shell(coat,[[.437,.357,.22,.102,0,.05],[.538,.388,.253,.122,0,.072],[.582,.316,.21,.104,0,.09]])
  b(trim,0,.189,-.25,.184,.023,.02,[.36,0,0])
 }
 for(const s of [-1,1]){
  shell(coat,[[.153,.14,.163,.068,.328*s,.295],[.243,.183,.209,.09,.318*s,.272],[.442,.19,.199,.09,.236*s,.18],[.498,.159,.178,.076,.212*s,.163],[.527,.09,.118,.043,.202*s,.168]])
  o(coat,s*.329,hip+.214,back+.425,.155,.158,.383)
  if(mid)b(ink,s*.332,1.073,.422,.129,.125,.061)
  else shell(ink,[[.146,.092,.075,.036,s*.332,.527],[.18,.143,.084,.041,s*.332,.527],[.266,.138,.081,.039,s*.332,.527],[.282,.079,.063,.03,s*.332,.527]])
  const point=d=>[s*(.33+.113*d),hip+.208-.907*d,back+.601-.72*d]
  r(0x8195a5,point(.1),point(1),.015)
  if(mid){
   o(ink,s*.332,1.073,.493,.141,.161,.156)
   shell(legs,[[-.63,.118,.123,.056,s*.15,.094],[-.571,.187,.191,.09,s*.15,.125],[-.37,.19,.214,.09,s*.138,.306],[-.282,.204,.228,.094,s*.135,.297],[.026,.206,.225,.093,s*.097,0]])
   // Rounded toe and a narrower cuff pitched into the shin.
   loft(ink,[[.048,.139,.318,.041,s*.15,0],[.125,.144,.293,.059,s*.15,-.005],[.171,.143,.184,.052,s*.15,-.044],[.264,.148,.176,.051,s*.15,-.021]],0,0,1)
   b(ski,s*.15,.035,.08,.085,.03,1.62)
   b(ski,s*.15,.09,.93,.08,.03,.2,[-.55,0,0])
   continue
  }
  o(ink,.132*s,.664,.24,.06,.134,.125)
  r(ink,[s*.157,.498,.288],[s*.14,.16,.22],.034)
  r(ink,[s*.157,.498,.288],[s*.122,.472,-.041],.043)
  o(hat,s*.33,.214,.475,.158,.162,.062)
  o(ink,s*.332,.213,.598,.132,.155,.14)
  r(ink,point(-.087),point(.131),.038)
  t(ink,...point(.928),.102,.017,.102,[.68,0,0])
 }
}

// Solve both knees after any avoidance offset, so a passing skier can
// step across a camber without dragging a ski through it.
export function passingPose(o,height,meshes){
 const {x,z,yaw,lean,cover}=o,X=Math.sin(yaw),Z=Math.cos(yaw)
 const forward=new T.Vector3(X,0,Z),side=new T.Vector3(Z,0,-X)
 const rot=new T.Quaternion(),angles=new T.Euler(),matrix=new T.Matrix4(),color=new T.Color(cover,0,1)
 const up=new T.Vector3(0,1,0),size=new T.Vector3(1,1,1)
 function put(mesh,p,q,scale){
  mesh.setColorAt(mesh.count,color)
  mesh.setMatrixAt(mesh.count++,matrix.compose(p,q,scale??size))
 }
 function leg(a,b){
  const axis=b.clone().sub(a)
  put(meshes.leg,a,rot.setFromUnitVectors(up,axis.clone().normalize()),new T.Vector3(1,axis.length(),1))
 }
 const feet=[],tuck=(o.tuck||0)*(1-day.buried*.8)
 for(const k of [-1,1]){
  const foot=new T.Vector3(x,0,z).addScaledVector(side,k*.156).addScaledVector(forward,-k*.14*lean)
  const {pitch,roll,y}=skiContact(height,foot.x,foot.z,yaw,lean*1.25)
  foot.y=y-sink(10,Math.abs(lean))
  rot.setFromEuler(angles.set(pitch,yaw,roll,'YXZ'))
  put(meshes.boot,foot,rot)
  feet.push(new T.Vector3(0,.176,-.04).applyQuaternion(rot).add(foot))
 }
 const hips=feet[0].clone().lerp(feet[1],.5).addScaledVector(side,-.59*Math.sin(lean)).addScaledVector(forward,-.105+.32*Math.sin(o.pitch))
 hips.addScaledVector(forward,-.085*tuck)
 hips.y+=.645*Math.cos(lean)-.1*Math.abs(lean)-.134*tuck
 put(meshes.body,hips,rot.setFromEuler(angles.set(.42*o.pitch+.52*tuck,yaw,.58*lean,'YXZ')))
 for(const [j,ankle] of feet.entries()){
  const socket=hips.clone().addScaledVector(side,(2*j-1)*.097)
  const axis=socket.clone().sub(ankle),length=axis.length()
  axis.normalize()
  const bend=forward.clone().addScaledVector(side,-.42*lean).projectOnPlane(axis).normalize()
  const knee=ankle.clone().lerp(socket,.5).addScaledVector(bend,Math.sqrt(Math.max(.003,.405**2-length**2/4)))
  leg(ankle,knee);leg(socket,knee)
 }
}
