import * as T from 'three'
import {buttonHand,buttonTip} from './buttonModels.js'
import {buttonGrip,buttonRider,queueTime} from './buttons.js'

// Body, skis, rigid lower pole, sliding stem and grip are instanced
// separately. The sliding part connects the two actual attachment points.
const up=new T.Vector3(0,0,1),one=new T.Vector3(1,1,1)
const {lerp,smoothstep}=T.MathUtils
export function buttonTraffic(paths,height,make){
 const lines=paths.filter(l=>l.button)
 if(!lines.length)return ()=>{}
 const capacity=lines.reduce((n,l)=>n+Math.ceil((l.button.end+queueTime)/l.button.step)+1,0)
 const parts=['rider','ski','disk','stem','grip']
 const sets=[0,1].map(level=>Object.fromEntries(parts.map(k=>[k,make('button:'+k+'::'+level,capacity)])))
 sets[1].sleeve=make('button:sleeve::1',2*capacity)
 sets[1].glove=make('button:glove::1',capacity)
 const meshes=sets.flatMap(s=>Object.values(s))
 const grip={},rider={},next={},prev={}
 const c=new T.Color(),m=new T.Matrix4(),e=new T.Euler(),q=new T.Quaternion()
 const pos=new T.Vector3(),tip=new T.Vector3(),direction=new T.Vector3(),scale=new T.Vector3()
 function rotate(yaw,pitch=0){
  return q.setFromEuler(e.set(pitch,yaw,0,'YXZ'))
 }
 function put(mesh,origin,rot,size=one){
  mesh.setColorAt(mesh.count,c)
  mesh.setMatrixAt(mesh.count++,m.compose(origin,rot,size))
 }
 const hand=new T.Vector3(),elbow=new T.Vector3(),shoulder=new T.Vector3(),disc=new T.Vector3()
 const body=new T.Quaternion(),bend=new T.Quaternion(),lower=new T.Quaternion()
 function sleeve(set,a,b){
  direction.subVectors(b,a)
  scale.set(1,1,direction.length())
  put(set.sleeve,a,q.setFromUnitVectors(up,direction.normalize()),scale)
 }
 function draw(l,n,age,eye,visible,reach){
  buttonGrip(l,age,grip)
  const {x,y,z,yaw}=grip
  const dd=(eye.x-x)**2+(eye.y-y)**2+(eye.z-z)**2
  if(dd>reach*reach)return
  if(!visible(dd,12,grip)&&dd>=290**2)return
  const set=sets[dd<96**2?1:0],sx=Math.sin(yaw),cz=Math.cos(yaw)
  const b=l.button,after=age-b.release
  const cover=1-smoothstep(Math.sqrt(dd),.76*reach,reach)
  // Slide out from the last parked pole. Settle into the opposite end
  // of the stack on return, rather than recirculating an empty pole.
  const pole=cover*smoothstep(age,-2.36,-1.92)*(1-smoothstep(age,b.rack,b.end))
  const sway=after>0?.34*Math.sin(5.5*after)*Math.exp(-1.07*after)+.045*Math.sin(age*2.9):0
  const tail=.33+2.35*sway
  disc.set(x+.216*cz-tail*sx,y-2.64+.5*sway*sway,z-.216*sx-tail*cz)
  lower.copy(rotate(yaw,-.77+sway))
  if(after<4.2){
   buttonRider(l,age,height,rider,next,prev)
   const {x:px,y:py,z:pz,yaw:a,pitch,load}=rider
   c.setRGB(cover*rider.cover,1+((l.id+3*n)%5+5)%5,1)
   pos.set(px,py,pz)
   put(set.ski,pos,rotate(a,pitch))
   const lean=.035*Math.exp(-2*Math.abs(age-.35))+.013*Math.sin(age*3.1+n)
   body.copy(rotate(a,lean))
   put(set.rider,pos,body)
   // Reach out first, then guide the disc back below the seat. On
   // release it clears the knees before the stem retracts overhead.
   const catchUp=smoothstep(load,0,.41),seat=smoothstep(load,.41,1)
   const reaching=smoothstep(age,-1.62,-.91)*(1-smoothstep(after,.63,1.17))
   hand.set(-.285*(1-reaching),lerp(.89,1.194,reaching)-.028*seat,lerp(.152,.584,reaching)-.224*seat)
   hand.applyQuaternion(body).add(pos)
   if(set.glove){
    shoulder.set(-.198,1.332,.042).applyQuaternion(body).add(pos)
    direction.subVectors(hand,shoulder)
    const length=direction.length()
    direction.normalize()
    elbow.set(-.75,-1,-.28).applyQuaternion(body).projectOnPlane(direction).normalize()
    elbow.multiplyScalar(Math.sqrt(Math.max(.003,.306**2-length**2*.25))).add(shoulder).addScaledVector(direction,length*.5)
    sleeve(set,shoulder,elbow);sleeve(set,elbow,hand)
    put(set.glove,hand,body)
   }
   if(catchUp>0){
    q.copy(body).multiply(bend.setFromAxisAngle(direction.set(1,0,0),-.43*(1-seat)))
    lower.slerp(q,catchUp)
    disc.lerp(tip.fromArray(buttonHand).applyQuaternion(lower).negate().add(hand),catchUp)
   }
  }
  if(pole<=0)return
  c.setRGB(pole,0,1)
  put(set.grip,pos.set(x,y,z),rotate(yaw))
  put(set.disk,disc,lower)
  tip.fromArray(buttonTip).applyQuaternion(lower).add(disc)
  direction.set(x+.216*cz,y-.189,z-.216*sx).sub(tip)
  scale.set(1,1,direction.length())
  put(set.stem,tip,q.setFromUnitVectors(up,direction.normalize()),scale)
 }
 return (time,eye,visible,coverage)=>{
  for(const mesh of meshes)mesh.count=0
  const reach=430*coverage
  for(const l of lines){
   const b=l.button
   if(Math.hypot(eye.x-l.pts[0][0],eye.z-l.pts[0][2])>l.length+reach+3)continue
   // Keep the gate ticking even if every moving skier is out of shot.
   const p=b.events[0].point,d=(p.x-eye.x)**2+(p.y-eye.y)**2+(p.z-eye.z)**2
   if(d<80**2)visible(d,13,p)
   const first=Math.ceil((time+b.epoch-b.end)/b.step),last=Math.floor((time+b.epoch+queueTime)/b.step)
   for(let n=first;n<=last;n++)if(b.occupied(n))draw(l,n,time-b.departure(n),eye,visible,reach)
  }
  for(const mesh of meshes){
   mesh.visible=mesh.count>0
   if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
  }
 }
}
