import * as T from 'three'
import {field,launch,steps,landingSteps,landingPosition,route,foot,S,L} from './flightPath.js'
import {v} from './rescueModel.js'

// Survey the two patches once. Shadows use the same positions as the
// prints and boot contacts, even on a seek straight to the last chapter.
export function snowEffects(snow,compact){
 const group=new T.Group(),size=80,pitch=.4
 const patches=[launch,field].map(([x,z])=>{
  const g=new T.PlaneGeometry(size*pitch,size*pitch,size,size).rotateX(-Math.PI/2)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++)p.setY(i,snow(x+p.getX(i),z+p.getZ(i)))
  g.computeVertexNormals()
  const b=new T.Mesh(g,new T.ShadowMaterial({opacity:.34,color:0x182b48,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
  b.receiveShadow=true;b.position.set(x,.032,z);group.add(b)
  return {x,z,b,p}
 })
 function height(x,z){
  const q=patches[x<0?0:1],i=(x-q.x)/pitch+size/2,j=(z-q.z)/pitch+size/2
  if(i<0||j<0||i>=size||j>=size)return snow(x,z)
  const k=Math.floor(j)*(size+1)+Math.floor(i),f=i%1,a=q.p
  return L(L(a.getY(k),a.getY(k+1),f),L(a.getY(k+size+1),a.getY(k+size+2),f),j%1)
 }
 function light(sun){
  sun.shadow.mapSize.setScalar(compact?512:1024)
  sun.shadow.bias=-.00015;sun.shadow.normalBias=.007
  Object.assign(sun.shadow.camera,{left:-10,right:10,bottom:-10,top:10,near:1,far:65})
  sun.shadow.camera.updateProjectionMatrix()
 }
 function print(t,s,r,mark){
  const {x,z}=foot(t,s,r,height).base
  const p=r.at.clone().add(v(x,0,z).applyAxisAngle(v(0,1,0),r.yaw))
  p.y=height(p.x,p.z)+.018
  mark??=new T.Mesh(new T.CircleGeometry(1,16),new T.MeshBasicMaterial({color:0x456082,opacity:.35,transparent:true,depthWrite:false}))
  mark.position.copy(p);mark.scale.set(.07,.162,1)
  mark.rotation.set(-Math.PI/2+Math.atan((height(p.x,p.z-.14)-height(p.x,p.z+.14))/.28),0,0)
  mark.rotateZ(r.yaw)
  if(!mark.parent)group.add(mark)
  return {p,t,mark,yaw:r.yaw}
 }
 const marks=steps.map(([t,s])=>print(t,s,route(t,height)))
 let lastTouch,prints=[]
 function placePrints(touchdown){
  if(lastTouch===touchdown)return
  lastTouch=touchdown
  prints=landingSteps.map(([t,s],i)=>{
   const r={...landingPosition(touchdown,t,height),touchdown,seat:0,air:0}
   return print(t,s,r,prints[i]?.mark)
  })
 }
 // A small moving receiver follows a free landing away from the film marks.
 const mobile=new T.Mesh(new T.PlaneGeometry(20,20,24,24).rotateX(-Math.PI/2),patches[0].b.material)
 mobile.receiveShadow=true;mobile.frustumCulled=false
 group.add(mobile)
 const spray=new T.InstancedMesh(new T.IcosahedronGeometry(.009,0),new T.MeshBasicMaterial({color:0xf2f9ff}),100)
 spray.frustumCulled=false;group.add(spray)
 const m=new T.Matrix4()
 function update(t,r,sun){
  const active=r.free?r.gap<14:t<24||t>=158
  sun.castShadow=group.visible=active
  sun.target.position.copy(r.at)
  sun.position.copy(r.at).add(v(20,14.8,6.8))
  if(!active)return
  patches[0].b.visible=!r.free&&t<64;patches[1].b.visible=!r.free&&t>142
  spray.count=0
  mobile.visible=!!r.free
  for(const {mark} of prints)mark.visible=false
  if(r.free){
   for(const {mark} of marks)mark.visible=false
   const {x,z}=r.at,p=mobile.geometry.attributes.position
   mobile.position.set(x,.034,z)
   for(let i=0;i<p.count;i++)p.setY(i,height(x+p.getX(i),z+p.getZ(i)))
   p.needsUpdate=true
   mobile.geometry.computeVertexNormals()
   if(!r.touchdown)return
   placePrints(r.touchdown)
   t=r.landingTime
  }
  for(const {p,t:start,mark,yaw} of r.free?prints:marks){
   mark.visible=t>=start
   const age=t-start
   if(age<0||age>.48)continue
   for(let i=0;i<42;i++){
    const u=age/(.14+.31*(.5+.5*Math.sin(i*3.2)))
    if(u>=1)continue
    const scale=(1-u)*(.8+.55*Math.cos(i*13))
    const b=v(.06*Math.sin(i)+.29*u*Math.cos(i*4.4),.018+u*(1-u)*(.49+.33*Math.sin(i*23)),.05-u*(.34+.31*Math.cos(i*8))).applyAxisAngle(v(0,1,0),yaw)
    b.add(p)
    spray.setMatrixAt(spray.count++,m.makeScale(scale,scale,scale).setPosition(b))
   }
  }
  spray.instanceMatrix.needsUpdate=true
 }
 return {height,group,light,update}
}
