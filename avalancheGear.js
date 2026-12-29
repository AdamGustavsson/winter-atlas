import * as T from 'three'
import {v,group,mesh,box,rod,oval,print,weld,black,orange,steel,yellow} from './rescueModel.js'
import {snowAt} from './avalancheSnow.js'

const {sin,cos,PI,max,min,hypot}=Math,{smoothstep:S}=T.MathUtils
export const cycle=1.44
export const depth=.55
export const probeLock=31.14
export const shovelLock=39.27
export function beacon(scene){
 const g=group(scene)
 box(g,black,0,0,0,.089,.036,.145,.016)
 box(g,orange,0,.003,0,.084,.035,.14,.012)
 box(g,black,0,.02,.006,.081,.008,.113,.004)
 box(g,0xe6421b,.021,.022,-.059,.024,.009,.011,.003)
 for(let i=0;i<5;i++)box(g,black,-.029+i*.007,.021,-.058,.003,.002,.013)
 oval(g,0x68ffbe,-.029,.025,.054,.003,.002,.003)
 let c
 const face=print(g,.069,.081,ctx=>{c=ctx})
 face.position.set(0,.0243,.004);face.rotation.set(-PI/2,0,PI)
 weld(g)
 let last
 return (position,yaw,visible)=>{
  g.visible=visible
  if(!visible)return
  g.position.copy(position);g.rotation.y=yaw
  const {x,y,z}=position,d=hypot(x,z,y+depth)
  const reading=d>10?Math.round(d).toString():d.toFixed(1)
  const angle=Math.round((Math.atan2(-x,-z)-yaw)*8)/8
  const key=reading+' '+(d<3?0:angle)
  if(key===last)return
  last=key
  c.fillStyle='#b8e4ba';c.fillRect(0,0,512,610)
  c.fillStyle='#10292a';c.textAlign='center'
  c.font='bold 54px monospace';c.fillText('SEARCH',142,66)
  c.fillRect(390,27,83,36);c.fillRect(475,33,8,24)
  c.save();c.translate(256,210)
  if(d>=3){
   c.rotate(angle);c.beginPath();c.moveTo(0,-110);c.lineTo(120,60);c.lineTo(0,12);c.lineTo(-120,60);c.fill()
  }else{
   c.strokeStyle=c.fillStyle;c.lineWidth=15
   for(const r of [36,82]){c.beginPath();c.arc(0,0,r,0,PI*2);c.stroke()}
   c.fillRect(-104,-5,208,10);c.fillRect(-5,-104,10,208)
  }
  c.restore();c.font='bold 230px monospace';c.fillText(reading,231,515,425)
  c.font='bold 58px monospace';c.fillText('m',461,516)
  for(let i=0;i<min(16,2+14/(1+d*.4));i++)c.fillRect(23+i*29,544,22,32)
  face.material.map.needsUpdate=true
 }
}
export function probe(scene){
 const g=group(scene),segments=[]
 // Six linked sections straighten under tension. The tip first touches
 // the fine-search minimum and stops on the top of the torso.
 for(let i=0;i<6;i++){
  const shaft=group(g)
  segments.push(shaft)
  rod(shaft,i%2?orange:black,[0,0,0],[0,.397,0],.011)
  rod(shaft,steel,[0,.37,0],[0,.4,0],.012)
  for(let k=1;k<4;k++)rod(shaft,yellow,[0,k*.1,0],[0,k*.1+.014,0],.0115)
  weld(shaft)
 }
 rod(segments[0],steel,[0,-.045,0],[0,0,0],.002,.013)
 rod(segments[5],orange,[0,.21,0],[0,.42,0],.017)
 return t=>{
  g.visible=t>=31
  // Cut in mid-flick. Keep the centre of the shaft between the gloves
  // as the sections snap into line, then pivot the rigid probe to aim.
  const fold=.68*(1-S(t,31,probeLock))
  const aim=1-S(t,probeLock,32.83),drop=S(t,32.32,34.61)
  const lower=S(t,34.93,35.64)*depth
  // Keep the marker until the chest is clear. The second rescuer lifts
  // the probe out, then swings it away to the side of the excavation.
  const pull=S(t,59.49,60.39),away=S(t,60.34,61.38)
  g.rotation.set(.055*(1-pull)-.105*aim,0,1.58*away-.265*aim)
  g.position.set(-.138*aim,.235*(1-drop)+.045-lower-.072*aim,-.055*lower-.08*aim)
  if(aim){
   const centre=v(-.2*sin(fold),1.2*cos(fold),0).applyQuaternion(g.quaternion)
   g.position.add(v(0,1.2*cos(.055),1.2*sin(.055)).sub(centre))
  }
  g.position.add(v(-.123*pull-1.42*away,.59*pull,.055*lower*pull+.32*away))
  if(away)g.position.y+=away*(snowAt(g.position.x,g.position.z,t)+.015-g.position.y)
  const end=v()
  for(const [i,s] of segments.entries()){
   s.position.copy(end)
   s.rotation.z=fold*(i%2?1:-1)
   end.add(v(0,.4,0).applyQuaternion(s.quaternion))
  }
  const grip=(i,h)=>v(0,h,0).applyQuaternion(segments[i].quaternion)
   .add(segments[i].position).applyQuaternion(g.quaternion).add(g.position)
  return [grip(3,.19-.065*fold),grip(2,.38-.19*aim),grip(0,.38-.26*pull)]
 }
}
// The blade follows a curved section with raised side walls and a tapered
// socket. Shaft length changes at the locking pin, leaving the blade rigid.
function shovel(scene){
 const g=group(scene),handle=group(g),p=[],ix=[]
 const blue=0x0076c6
 for(let j=0;j<=10;j++)for(let i=0;i<=16;i++){
  const x=i/8-1,y=j/10,k=p.length/3
  p.push(.133*x*(1-.31*y**5),y*.318-.012*x*x,.013+.04*(1-y)**2+.066*x**8*S(y,0,.45))
  if(i<16&&j<10)ix.push(k,k+1,k+17,k+17,k+1,k+18)
 }
 const shape=new T.BufferGeometry()
 shape.setAttribute('position',new T.Float32BufferAttribute(p,3));shape.setIndex(ix);shape.computeVertexNormals()
 mesh(g,shape,new T.MeshStandardMaterial({color:orange,side:T.DoubleSide,roughness:.36,metalness:.18}))
 for(const s of [-1,1]){
  rod(g,orange,[s*.066,.048,.045],[s*.049,.293,.01],.008)
  rod(g,orange,[s*.13,.02,.05],[s*.101,.29,.081],.005)
  rod(handle,black,[0,-.098,0],[s*.079,0,0],.013)
 }
 rod(g,steel,[-.132,-.011,.052],[.132,-.011,.052],.005)
 rod(g,orange,[0,.2,0],[0,.39,0],.022,.025)
 rod(g,black,[0,.37,0],[0,.665,0],.021)
 rod(g,blue,[0,.44,0],[0,.567,0],.022)
 rod(g,orange,[0,.625,0],[0,.666,0],.024)
 rod(handle,steel,[0,-.325,0],[0,-.083,0],.017)
 rod(handle,black,[-.091,0,0],[.091,0,0],.021)
 rod(handle,orange,[-.053,0,0],[.053,0,0],.022)
 weld(handle);weld(g)
 return (tip,dir,extended,visible)=>{
  g.visible=visible
  const length=.738+.198*extended
  g.position.copy(tip);handle.position.y=length
  // Keep the scoop facing up as the shaft swings sideways.
  dir.normalize()
  const across=v().crossVectors(dir,v(0,1,0)).normalize()
  g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(across,dir,v().crossVectors(across,dir)))
  return [tip.clone().addScaledVector(dir,length),tip.clone().addScaledVector(dir,.54)]
 }
}
export function stroke(t,index){
 const k=(t-41)/cycle-index*.43
 const f=k-Math.floor(k)
 return {k,f,active:k>=0&&k<10}
}
export const bite=.20,toss=.61
const up=v(0,1,0)
// Wait facing the probe until the cut to their digging positions.
export const digYaw=(t,i)=>i&&t<37?PI+1.23:PI+(i?-1:1)*(.87+.36*S(t,41,49))
// Work on the outside of the stance. The near hand guides the shaft
// while the opposite hand levers the T grip down and across the chest.
export function motion(t,index,pos){
 const {f,active}=stroke(t,index)
 const p=active?f:0,side=index?-1:1
 const cut=S(p,.015,.27),draw=S(p,.24,.51),swing=S(p,.42,.67),back=S(p,.68,1)
 const load=cut-draw,carry=draw-back,cast=swing-back
 const reach=.72-.104*S(t,46,49.8)
 const angle=digYaw(t,index)-PI
 const tip=v(side*(.376+.015*load+.035*carry+.345*cast),0,-reach+.065*load+.18*carry+.18*cast)
 tip.applyAxisAngle(up,angle).add(pos)
 const ground=snowAt(tip.x,tip.z,t)-pos.y
 const y=.235-.289*load+.135*carry+.145*cast+T.MathUtils.clamp(ground,-.128-.112*load,.29)*(1-carry)
 tip.y+=y
 const dx=-side*(.587+.042*load+.086*carry+.149*cast)
 const dz=.204*reach/.77-.096*load-.09*carry-.196*cast
 const dir=v(dx,Math.sqrt(.936**2-dx**2-dz**2),dz).normalize().applyAxisAngle(up,angle)
 return {tip,dir,load,cast,carry}
}
// Measure the last part of the outward swing before the wrists brake.
// The load keeps that heading as the blade stops and starts coming back.
function snowLaunch(t,index,at){
 const {tip,dir}=motion(t,index,at(t,index))
 const prior=t-.07
 const velocity=tip.clone().sub(motion(prior,index,at(prior,index)).tip).divideScalar(t-prior)
 const lift=velocity.y
 velocity.y=0
 velocity.setLength(1.34+.98*velocity.length())
 // Deeper cuts need extra lift to clear the lip.
 velocity.y=1.68+.72*lift+.64*S(-tip.y,0,.32)
 return {tip,dir,velocity}
}
export function setDown(t,index){
 const end=index?56.06:55.02
 return S(t,end,end+.78)
}
export const shovelStart=index=>index?28:37
export function shovelTeam(scene,index,at,packedShovel){
 const tool=shovel(scene)
 const bits=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshStandardMaterial({color:0xe6f3ff,flatShading:true}),44)
 bits.castShadow=bits.receiveShadow=true;bits.frustumCulled=false;scene.add(bits)
 const o=new T.Object3D()
 return (t,pos,pose=motion(t,index,pos))=>{
  const side=index?-1:1
  const {tip,dir}=pose
  const start=shovelStart(index)
  packedShovel.visible=t<start
  const raise=S(t,start,start+1.17)
  // Brace the lower glove, yank the grip to its stop in six frames at
  // 24 fps, then let the locked tool recoil as she goes into the cut.
  const pull=S(t,shovelLock-.24,shovelLock)
  const lock=index?S(t,start+1.33,start+2.35):pull
  const brace=index?0:S(t,38.34,38.97)-pull
  const kick=index?0:pull-S(t,shovelLock,shovelLock+.19)
  const work=S(t,index?40.52:39.46,41+index*.5),release=setDown(t,index)
  const angle=digYaw(t,index)-PI
  const carry=v(side*.305,.008+.35*raise,-.565).applyAxisAngle(up,angle).add(pos)
  tip.lerp(carry,1-work)
  dir.lerp(v(-side*.54,.76,.112).applyAxisAngle(up,angle),1-work)
  tip.addScaledVector(dir,.056*brace-.018*kick)
  // Lay both shovels flat outside the working area, downhill from the
  // patient. The shaft no longer lines up with the vertical probe.
  const x=side*1.59,z=index?1.71:1.67
  const dx=side*.79,dz=.5
  const ground=snowAt(x,z,t)
  tip.lerp(v(x,ground+.046,z),release)
  tip.y+=.39*sin(PI*release)
  dir.lerp(v(dx,snowAt(x+dx,z+dz,t)-ground,dz),release)
  const grips=tool(tip,dir,lock,t>=start)
  const {f,active}=stroke(t,index)
  bits.visible=active&&f>=bite
  if(bits.visible){
   const launch=t-(f-toss)*cycle
   // Three small groups peel away from the scoop, from lip to shaft.
   const across=v(),normal=v()
   for(let band=0;band<3;band++){
    const when=launch+(band-1)*.025,dt=max(0,t-when)
    const source=dt?snowLaunch(when,index,at):pose
    across.crossVectors(source.dir,up).normalize()
    normal.crossVectors(across,source.dir)
    for(let i=band;i<bits.count;i+=3){
     const a=sin(i*24.83),b=cos(i*124.89),c=cos(i*8)
     // Feed full-sized clumps over the cutting edge from beneath the
     // snow surface. The front row settles before the back of the load.
     const scoop=S(f,bite+.012*band,.316+.019*band)
     o.position.copy(source.tip).addScaledVector(source.dir,(.056+.058*band+.029*b)*scoop)
      .addScaledVector(across,.096*a).addScaledVector(normal,.075+.026*c)
     let size=.016+.037*cos(i*5)**6
     if(scoop<1){
      const bed=snowAt(o.position.x,o.position.z,t)-size*1.35
      o.position.y-=max(0,o.position.y-bed)*(1-scoop)
     }
     if(dt){
      o.position.addScaledVector(source.velocity,dt*(1+.1*b)).addScaledVector(across,.34*a*dt)
      o.position.y+=dt*(.24*c-4.905*dt)
      const {x,y,z}=o.position
      size*=S(y-snowAt(x,z,t),-.02,.055)*(1-S(f,.955,1))
     }
     o.rotation.set(a+dt*6,b,dt*3)
     o.scale.set(size,size*.74,size*1.22);o.updateMatrix()
     bits.setMatrixAt(i,o.matrix)
    }
   }
   bits.instanceMatrix.needsUpdate=true
  }
  return grips
 }
}
