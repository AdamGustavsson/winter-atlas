import {circle} from './ridgeLift.js'
import * as T from 'three'
import {v,group,oval,mesh,rod,weld} from './rescueModel.js'
import {route,S} from './flightPath.js'

const {sin,cos,PI}=Math
const black=0x121722
// Feather coordinates run from the shoulder along local X. The primaries
// spread beyond the wrist, which lags the shoulder on the recovery stroke.
function wing(parent,side){
 const shoulder=group(parent,side*.024,0,.026)
 const wrist=group(shoulder,side*.185,0,.026)
 const plumage=new T.MeshStandardMaterial({color:black,side:T.DoubleSide})
 const shape=new T.Shape()
 shape.moveTo(0,.045)
 shape.quadraticCurveTo(.12,.06,.20,.058)
 shape.lineTo(.215,-.076)
 shape.quadraticCurveTo(.11,-.108,0,-.08)
 const inner=mesh(shoulder,new T.ShapeGeometry(shape),plumage)
 inner.rotation.x=PI/2;inner.scale.x=side
 for(let k=0;k<8;k++){
  const length=.112-.0019*(k-2)**2
  const feather=oval(wrist,black,side*(length-.014),-.002*k,.018-.021*k,length,.006,.02)
  feather.rotation.y=side*(.04+k*.071)
 }
 weld(wrist)
 return (beat,power)=>{
  shoulder.rotation.z=side*(.105+power*.54*sin(beat))
  wrist.rotation.z=side*(-.08+power*(.35*sin(beat-.91)-.21))
  wrist.rotation.y=side*(.08+power*.31*(1+cos(beat)))
 }
}
function chough(scene,i){
 const bird=group(scene)
 bird.name='chough'+i
 oval(bird,black,0,0,0,.054,.052,.126)
 oval(bird,black,0,.031,.104,.044,.044,.055)
 rod(bird,0xffb92b,[0,.034,.14],[0,.023,.196],.013,.002)
 const tail=group(bird,0,-.006,-.074)
 for(let j=-2;j<=2;j++){
  const feather=oval(tail,black,j*.019,0,-.074,.022,.008,.089-.003*j*j)
  feather.rotation.y=-j*.106
 }
 const wings=[wing(bird,-1),wing(bird,1)]
 weld(tail);weld(bird)
 const direction=v()
 return {bird,pose(t,next,soaring=false){
  const cycle=t*1.95+i*2.39
  const power=S(cos(cycle),.18,.92)
  const beat=2*PI*(3.74+.12*i)*t+2*i
  for(const move of wings)move(beat,power)
  direction.subVectors(next,bird.position)
  bird.rotation.set(-Math.atan2(direction.y,Math.hypot(direction.x,direction.z)),Math.atan2(direction.x,direction.z),
    soaring?-.39+.09*sin(cycle*.58):(.63+.14*sin(cycle*.61))*S(t,47,51)*(1-S(t,59,63)),'YXZ')
  tail.rotation.x=.08*sin(cycle)+.1*power*sin(beat-.6)
 }}
}

// Circle the moving glider on staggered tracks. Fan out laterally at
// both ends so the birds fly in and out of view even on a wide screen.
function place(out,i,t,r){
 const u=t-54,angle=.86-i*.49+(1.15-.04*i)*u
 const rad=10.4+i*1.45
 const x=-rad*cos(angle),z=-rad*sin(angle)
 const height=9.7-2.4*sin(angle)+.27*i+.65*sin(u*1.34+i*2.2)
 const entry=Math.max(0,49.75-t),exit=Math.max(0,t-59.25)
 const offset=exit*exit-entry*entry
 const dx=x+offset*4,dz=z-.8*offset
 out.set(dx*cos(r.yaw)+dz*sin(r.yaw),height+.58*(entry*entry+exit*exit),dz*cos(r.yaw)-dx*sin(r.yaw)).add(r.at)
}
export function choughs(scene,h){
 const flock=group(scene)
 const birds=[0,1,2].map(i=>chough(flock,i)),next=v()
 const positions=birds.map(({bird})=>bird.position)
 function update(t,r,evening=false){
  if(evening){
   const clock=t-64
   birds.forEach(({bird,pose},i)=>{
    circle(bird.position,clock,i)
    circle(next,clock+.01,i)
    pose(clock,next,true)
   })
   flock.visible=positions[0].distanceToSquared(r.at)<500*500
   return
  }
  flock.visible=t>=44&&t<64
  if(!flock.visible)return
  const ahead=r.free?r:route(Math.min(t+.01,63.99999),h)
  birds.forEach(({bird,pose},i)=>{
   place(bird.position,i,t,r)
   place(next,i,t+.01,ahead)
   pose(t,next)
  })
 }
 return {positions,update}
}
