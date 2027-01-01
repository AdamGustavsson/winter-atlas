import {day,sink} from './snowDay.js'
import * as T from 'three'
import {skiContact} from './skiContact.js'

// The passing skier is built in four instanced pieces. The upper body
// banks into the arc, while each boot and ski has its own snow contact.
const ink=0x172334,trim=0x354352,ice=0xdce9ee,amber=0xf08b26
export function passingSkier({block:b,oval:o,tube:t,loft,rod:r,roundBox:soft},part,coat,legs,hat,ski){
 if(part==='boot'){
  b(ink,0,.009,.05,.094,.018,1.58)
  b(ski,0,.021,.05,.094,.007,1.58)
  b(ski,0,.052,.916,.094,.022,.18,[-.39,0,0])
  for(const z of [-.65,.73])b(ice,0,.026,z,.093,.005,.034)
  for(const z of [-.19,.19])soft(trim,0,.074,z,.106,.096,.075,.016,1)
  soft(ink,0,.118,0,.128,.145,.31,.045,1)
  soft(trim,0,.203,-.03,.14,.196,.181,.044,1)
  for(const y of [.15,.218,.268])b(amber,0,y,y<.16?.075:-.022,.141,.02,y<.16?.081:.157)
  return
 }
 if(part==='leg'){
  // Unit length, from ankle to knee or knee to hip.
  loft(legs,[[0,.17,.17,.08],[.1,.204,.2,.092],[.21,.21,.206,.098],[.46,.201,.19,.09],[.8,.207,.214,.094],[1,.176,.185,.084]])
  o(legs,0,.99,0,.203,.44,.207)
  return
 }
 // Jacket, hem, hood and the seams of a small day pack. Origin at hips.
 o(legs,0,.015,0,.421,.243,.302)
 loft(coat,[[.032,.4,.32,.115],[.085,.467,.362,.14,0,.023],[.24,.425,.328,.13,0,.084],[.44,.464,.351,.127,0,.162],[.526,.386,.283,.102,0,.2],[.56,.25,.24,.1,0,.202]])
 o(coat,0,.494,.059,.391,.198,.28)
 o(ink,0,.567,.211,.251,.19,.245)
 r(ink,[0,.084,.207],[0,.49,.35],.013)
 o(trim,0,.288,-.117,.343,.464,.199,[.34,0,0])
 o(ink,0,.247,-.164,.303,.325,.135,[.34,0,0])
 b(amber,0,.246,-.233,.099,.026,.015,[.34,0,0])
 // Helmet shell over a balaclava, contrasting goggle strap and lens.
 o(ink,0,.683,.26,.267,.302,.308)
 o(hat,0,.757,.25,.309,.227,.346)
 o(trim,0,.721,.25,.317,.059,.357)
 o(ink,0,.685,.365,.316,.145,.167)
 o(0xf47923,0,.69,.38,.29,.111,.169,null,.84)
 for(const s of [-1,1]){
  o(ink,.132*s,.664,.24,.06,.134,.125)
  r(ink,[s*.164,.502,.284],[s*.14,.16,.22],.034)
  r(ink,[s*.164,.502,.284],[s*.12,.481,-.042],.043)
  o(coat,s*.252,.353,.229,.173,.398,.176,[.46,0,.39*s])
  o(coat,s*.321,.211,.302,.165,.178,.174)
  o(coat,s*.329,.214,.445,.141,.147,.372)
  o(ink,s*.332,.213,.598,.132,.155,.14)
  const point=d=>[s*(.33+.113*d),.208-.907*d,.601-.72*d]
  r(ink,point(-.087),point(.131),.038)
  r(0xb7c7cf,point(.1),point(1),.015)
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
