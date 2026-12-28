import * as T from 'three'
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
  let load=0,turn=yaw,dx=0,dy=0,dz=0
  if(after<4.2){
   buttonRider(l,age,height,rider,next,prev)
   const {x:px,y:py,z:pz,yaw:a,pitch}=rider
   c.setRGB(cover*rider.cover,1+((l.id+3*n)%5+5)%5,1)
   pos.set(px,py,pz)
   put(set.ski,pos,rotate(a,pitch))
   // A small weight shift with the initial pull and with the slope.
   const lean=.035*Math.exp(-2*Math.abs(age-.35))+.013*Math.sin(age*3.1+n)
   c.b=smoothstep(age,-1.7,-.65)*(1-smoothstep(after,.025,.78))
   put(set.rider,pos,rotate(a,lean))
   load=rider.load
   turn+=Math.atan2(Math.sin(a-yaw),Math.cos(a-yaw))*load
   dx=px-.14*Math.sin(a);dy=py+.76;dz=pz-.14*Math.cos(a)
  }
  if(pole<=0)return
  c.setRGB(pole,0,1)
  put(set.grip,pos.set(x,y,z),rotate(yaw))
  const sway=after>0?.34*Math.sin(5.5*after)*Math.exp(-1.07*after)+.045*Math.sin(age*2.9):0
  const tail=.33+2.35*sway
  // Draw the disc round the hip as it lowers into the skier's hand
  // and lift it out to the side when they let go.
  const around=(after>0?-.48:.45)*Math.sin(Math.PI*load)
  pos.set(lerp(x+.216*cz-tail*sx,dx,load)+cz*around,lerp(y-2.64+.5*sway*sway,dy,load),
   lerp(z-.216*sx-tail*cz,dz,load)-sx*around)
  put(set.disk,pos,rotate(turn,(-.694+sway)*(1-load)))
  tip.set(0,.756,.831).applyQuaternion(q).add(pos)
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
