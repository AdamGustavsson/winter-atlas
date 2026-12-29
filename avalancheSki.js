import * as T from 'three'
import {skiContact} from './skiContact.js'
import {skiStance,skiSpine,skiGrip,trailPole} from './skier.js'
import {v} from './rescueModel.js'
import {snowAt,arc,searchLine} from './avalancheSnow.js'

const {sin,cos,atan,abs}=Math,{smoothstep:S,clamp}=T.MathUtils
const up=v(0,1,0),left=v(1,0,0),origin=v()

// Film paths are x(z). Sample on both sides of the binding so a seek
// gives exactly the same weight transfer and pole swing as playback.
export function avalancheSki(t,at,i){
 const searching=i!==undefined
 const line=searching?z=>searchLine(z,i):arc
 const speed=searching?(27.268-1.758*i)*.205*Math.max(0,1-(t-14)/8)**.64:7
 const moving=S(speed,.25,3)
 const heading=z=>atan((line(z+.1)-line(z-.1))*5)
 const yaw=heading(at.z)*moving
 const bankAt=z=>clamp(atan(speed*speed*(heading(z-.5)-heading(z+.5))/9.81),-.66,.66)
 const lean=bankAt(at.z)
 const rate=(bankAt(at.z+.55)-bankAt(at.z-.55))*speed/1.1
 const release=S(abs(rate),.26,1.4)*moving*(1-S(abs(lean),.08,.46))
 const X=sin(yaw),Z=cos(yaw)
 // The cast is posed in the skier's yaw frame, with gravity still vertical.
 const snow=(x,z)=>snowAt(at.x+Z*x+X*z,at.z-X*x+Z*z,t)-at.y
 const grade=clamp((snow(0,-1)-snow(0,1))/2,-.5,1.3)
 const cross=(snow(-1,0)-snow(1,0))/2
 const normal=v(0,1,grade).normalize(),tangent=v(0,-grade,1).normalize()
 const camber=atan(cross*normal.y)*moving
 const flex=Math.tanh((snow(0,-1.7)+snow(0,1.7))*1.6)*moving
 const stance=skiStance({lean,camber,moving,flex,release})
 const {bank,pressure,incline,legLength,setback,counter,bend}=stance
 const hip=normal.clone().multiplyScalar(.125+legLength*cos(incline)).addScaledVector(tangent,-setback)
 hip.x=-sin(incline)*(legLength+.105)
 const gaze=(heading(at.z+speed*.32)-yaw)*moving
 const face=counter+.17*gaze
 const forward=v(sin(face),0,cos(face))
 const spine=skiSpine(lean,left,forward,bend,normal)
 const chest=v(cos(face),sin(lean*.13),-sin(face))
 const front=v().crossVectors(chest,spine).normalize()
 chest.crossVectors(spine,front)
 const torso=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(chest,spine,front))
 const head=new T.Quaternion().setFromEuler(new T.Euler(searching?.49:atan(.1+.45*clamp(grade,-.2,.6)),
  face+.6*(gaze-face)-.24*bank,.18*lean,'YXZ'))
 const feet={},hands={},poles={}
 for(const s of [-1,1]){
  const x=s*stance.width,z=-s*stance.lead
  const {pitch,roll,y}=skiContact(snow,x,z,0,clamp(lean*1.29,-.95,.95),.054)
  const rotation=new T.Quaternion().setFromEuler(new T.Euler(pitch,0,roll,'YXZ'))
  const base=v(x,y,z),ankle=v(0,.125,-.045).applyQuaternion(rotation).add(base)
  const knee=tangent.clone().addScaledVector(left,s*(.08+.07*pressure)-.56*sin(incline)).addScaledVector(up,.1)
  feet[s]={base,rotation,knee,ankle}
  // Keep flex in the loaded leg when the other binding rides higher.
  const delta=hip.clone().addScaledVector(left,.1*s).sub(ankle),rise=delta.dot(normal)
  hip.addScaledVector(normal,Math.min(0,Math.sqrt(Math.max(0,.834**2-delta.lengthSq()+rise*rise))-rise))
 }
 for(const s of [-1,1]){
  const outside=s*bank
  const reach=S(-s*rate,.24,.92)*(1-S(abs(lean+.11*rate),.08,.4))*moving
  const shoulder=hip.clone().addScaledVector(spine,.44).addScaledVector(chest,s*.192)
  const hand=skiGrip(shoulder,forward,chest,s,outside,reach,stance)
  if(searching){
   // The transceiver stays in front of the chest, with the other arm free to balance.
   if(s>0)hand.copy(shoulder).add(v(-.067,-.207,.336))
  }else{
   // Lower the downhill wrist during the edge change on the steep face.
   // Keep the grip within reach as it moves down and back alongside the boot.
   const touch=S(-s*rate,.18,.58)*(1-S(abs(lean+.04*rate),.025,.32))
   hand.lerp(shoulder.clone().add(v(s*.178,-.532,.142)),touch)
   poles[s]=trailPole(hand,s,outside,touch,feet[s].ankle,{root:origin,snowAt:snow,normal,tangent,L:left,cross,pressure,pace:speed})
  }
  hands[s]=hand
 }
 const weight=searching?1-S(t,20.5,21.88):1-S(t,5.75,6.18)
 return {yaw,weight,hip,torso,head,feet,hands,poles}
}
