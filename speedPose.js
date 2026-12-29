import * as T from 'three'
import {v} from './rescueModel.js'
import {skiTail} from './skier.js'
import {steering} from './speedSteering.js'
import {risers} from './speedWing.js'
import {bootHinge} from './rescueCast.js'

const {sin,cos,min,max,sqrt,abs,atan}=Math
const {lerp:L,smoothstep:S}=T.MathUtils

// Keep the airborne stance in the rider's frame. Only the local slope
// under each binding affects the pose. World clearance belongs to the rig.
export function speedPose(t,r,bed,calm=false){
 const {air,bank,carve,compression,pitch,yaw,stopped=0}=r
 const stand=S(stopped,.28,1.66),watch=S(stopped,1.3,3.24)-.55*S(stopped,4.2,5.92)
 const {angle,swing,tuck,lean,brake}=steering(t,r,calm)
 const {press=0,pop=0,age=0,side=0,tip,contactScale}=r.tap??{}
 let hip=.084*stand+L(.745-.095*abs(carve),.8,air)-.126*compression+.012*sin(t*4.4)-.06*press-.09*pop
 const feet={},stance={},X=sin(yaw),Z=cos(yaw)
 const centre=bed(0,0)
 const free=S(-centre,.025,.75)
 for(const s of [-1,1]){
  const x=s*L(.167,.137,air)+.30*lean-.19*swing
  const z=L(-.094*s*carve,.31+s*(.067*sin(t*1.67)-.12*bank),air)
  const angle=L(atan((bed(x,z-.62)-bed(x,z+.62))/1.24),pitch*.34-.025+.04*s*sin(t*2.31),air)
  const edge=L(.86*carve,.52*bank,air)
  const floor=bed(x,z)-centre+.018+.046*abs(edge)
  const y=L(floor,.205+.07*abs(bank)+s*.08*bank+.018*sin(3*t+s)+.105*tuck,air)
  const rotation=new T.Quaternion().setFromEuler(new T.Euler(angle,0,edge))
  const base=v(x,y,z)
  if(press||pop){
   // Roll the tips up and reach for the lip. Keep the two tail edges
   // independent on the cross slope, then flick the skis out to the side.
   base.lerp(v(.07*side+s*.17,.125,.20+s*.04),press)
   base.lerp(v(.20*side+s*.16,.41+.07*s*side,.28-.105*s*side),pop)
   rotation.slerp(new T.Quaternion().setFromEuler(new T.Euler(-tip,.22*side,0,'YXZ')),press)
   rotation.slerp(new T.Quaternion().setFromEuler(new T.Euler(-.11,.67*side,.23*side,'YXZ')),pop)
   const lock=S(age,-.07*contactScale,-.01)-S(age,.01,.049*contactScale)
   let limit=-Infinity
   for(const edge of [-1,0,1]){
    const q=v(edge*skiTail.x,skiTail.y,skiTail.z).applyQuaternion(rotation)
    limit=max(limit,bed(base.x+q.x,base.z+q.z)-q.y)
   }
   base.y=max(limit,L(base.y,limit,lock))
  }
  const ankle=bootHinge.clone().applyQuaternion(rotation).add(base)
  // Two rigid segments of .427 and .414 m. Reserve knee flexion even on
  // the outside ski. Settle the hips if planted, draw the boot up in air.
  const horizontal=(ankle.x-s*.1)**2+(ankle.z+.105)**2
  const reach=sqrt(max(0,.768**2-horizontal))
  const lift=max(0,hip-ankle.y-reach)*free
  base.y+=lift
  hip=min(hip,ankle.y+lift+reach)
  feet[s]={base,weight:1,rotation}
  const along=v(0,0,1).applyQuaternion(rotation)
  stance[s]={foot:v(base.x*Z+base.z*X,base.y,base.z*Z-base.x*X),X,Z,along:v(along.z*X+along.x*Z,along.y,along.z*Z-along.x*X)}
 }
 const bend=.39-.28*stand-.44*air+.13*compression+.16*tuck-.16*press+.30*pop
 const body=new T.Quaternion().setFromEuler(new T.Euler(bend,0,lean,'YXZ'))
 const frame=risers(r,hip,swing,body)
 function hand(s){
  const pull=brake(s)
  // Draw down and in. The free segment gets longer throughout the stroke,
  // even when a banking wing moves the guide toward the pilot.
  const direction=v(s*(.76-.58*pull),-.22-1.6*pull,.92-.26*pull).normalize()
  const grip=frame[s].guide.clone().addScaledVector(direction,.155+.34*pull)
  if(stopped)grip.lerp(v(.4*s,hip+.095,.14),S(stopped,.22,1.55))
  return grip
 }
 return {hip,brake,hand,stance,lean,watch,angle,swing,frame,pose:{skis:true,height:hip,bend,
  lean,twist:.42*watch,turn:.89*watch-.68*lean-.24*side*pop,dip:.17+.36*pitch+.18*press+.19*watch,hands:hand,feet:s=>feet[s]}}
}
