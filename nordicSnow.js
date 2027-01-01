import * as T from 'three'
import {lane} from './nordicCourse.js'
const {cos,sin,ceil,abs}=Math

// One continuous groomer pass. Pigment here is a translucent overlay, so
// the underlying terrain retains its sunlight, grain and forest shadows.
function surface(route,mode){
 const {snow}=route
 const g=new T.BufferGeometry(),xyz=[],uv=[],ix=[]
 const cols=12,count=ceil((route.length+7)/.85)
 for(let row=0;row<=count;row++){
  const d=row*(route.length+7)/count-3.5,p=route.at(d),angle=route.yaw(d)
  const X=cos(angle),Z=-sin(angle)
  for(let col=0;col<=cols;col++){
   const k=col+row*(cols+1),off=col*.5-3
   const x=p.x+X*off,z=p.z+Z*off
   xyz.push(x,snow(x,z)+.014,z);uv.push(off,d)
   if(row&&col)ix.push(k-1,k,k-cols-2,k,k-cols-1,k-cols-2)
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(ix)
 const mat=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,polygonOffset:true,forceSinglePass:true,
  polygonOffsetFactor:-2,polygonOffsetUnits:-2,uniforms:{mode,lane:{value:lane},finish:{value:route.length}},
  vertexShader:`varying vec2 q; varying vec3 local;
  void main(){ q=uv; local=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
  fragmentShader:`varying vec2 q; varying vec3 local; uniform vec3 mode; uniform float lane,finish;
  void main(){
   float d=distance(cameraPosition,local);
   float ends=smoothstep(-3.48,-.6,min(q.y,finish-q.y));
   float edge=1.-smoothstep(2.46,2.95,abs(q.x)+.05*sin(q.y*.91));
   float line=abs(abs(q.x)-lane)-.104;
   float aa=min(.14,fwidth(line)*.55+.004);
   float trough=1.-smoothstep(.032-aa,.032+aa,abs(line));
   float lip=1.-smoothstep(.017,.036+aa,abs(abs(line)-.042));
   float cord=(.5+.5*cos(q.x*151.))*(1.-smoothstep(.005,.037,fwidth(q.x)));
   float night=1.-smoothstep(.4,.83,mode.x+mode.y+mode.z);
   vec3 tint=mix(vec3(.65,.778,.92),vec3(.11,.19,.32),night);
   vec3 col=mix(tint,vec3(.23,.365,.54)*(1.-.7*night),trough);
   col+=lip*.25+.095*cord;
   float alpha=edge*(.17+.28*trough+.10*lip+.12*cord);
   gl_FragColor=vec4(col,alpha*ends*(1.-smoothstep(33.,132.,d)));
  }`})
 // One shared set of GPU buffers. Draw short ranges around the athlete,
 // including the other half of the lap across the meadow.
 const parts=[]
 const size=140
 for(let row=0;row<count;row+=size){
  const section=new T.BufferGeometry()
  section.setAttribute('position',g.attributes.position)
  section.setAttribute('uv',g.attributes.uv)
  section.setIndex(g.index)
  section.setDrawRange(row*6*cols,Math.min(size,count-row)*6*cols)
  const strip=new T.Mesh(section,mat)
  strip.renderOrder=10;strip.frustumCulled=false
  const d=(row+Math.min(size,count-row)*.5)*(route.length+7)/count-3.5
  parts.push({strip,centre:route.at(d)})
 }
 return parts
}

function furniture(route){
 const {snow}=route
 const poles=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),ceil(route.length/60+4)*7)
 const place=new T.Object3D()
 poles.count=0
 const posts=[]
 for(let d=30;d<route.length-16;d+=60)posts.push([d,(d-30)%120===0?-1:1])
 for(const side of [-1,1])posts.push([2.6,side,true],[route.length-2.6,side,true])
 const line=Array.from({length:ceil(route.length/2)},(_,i)=>route.at(i*2))
 for(const [d,side,gate] of posts){
  const q=route.at(d),angle=route.yaw(d)
  const x=q.x+cos(angle)*3.35*side,z=q.z-sin(angle)*3.35*side,y=snow(x,z)
  // At a hairpin another part of the track can come back close to the
  // same post. Leave both skiing lanes free, including the camera boom.
  if(line.some(p=>(x-p.x)**2+(z-p.z)**2<3.12**2))continue
  function box(c,lift,w,h,depth,inset=0,angleZ=0){
   place.position.set(x-side*inset*cos(angle),y+lift,z+side*inset*sin(angle))
   place.rotation.set(0,angle,angleZ);place.scale.set(w,h,depth);place.updateMatrix()
   poles.setColorAt(poles.count,new T.Color(c))
   poles.setMatrixAt(poles.count++,place.matrix)
  }
  const height=gate?1.98:1.55
  box(0x544335,height*.5-.24,.085,height+.49,.085)
  box(0xfaf7ef,height,.093,.027,.093)
  box(0x088552,height-.18,.28,.32,.108)
  box(0xfffaf4,height-.16,.14,.041,.115,.055,.62*side)
  box(0xfffaf4,height-.16,.14,.041,.115,-.055,-.62*side)
  if(gate){
   box(0x087954,.81,.29,1.21,.1)
   box(0xfff7f0,1.24,.3,.087,.11)
  }
 }
 return poles
}

// Two independent strips. Skip the recovery foot instead of joining
// across it, and record a pinprick wherever a pole grips the track.
function cuts(parent,snow){
 const size=1200,position=new T.BufferAttribute(new Float32Array(size*12),3).setUsage(T.DynamicDrawUsage)
 const g=new T.BufferGeometry(),ix=[]
 for(let i=0;i<4*size;i+=4)ix.push(i,i+1,i+2,i+1,i+3,i+2)
 g.setIndex(ix);g.setAttribute('position',position);g.setDrawRange(0,0)
 const mesh=new T.Mesh(g,new T.MeshBasicMaterial({color:0x516f90,transparent:true,opacity:.34,
  side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3}))
 mesh.frustumCulled=false;mesh.renderOrder=13;parent.add(mesh)
 let last={},cursor=0
 function mark(a,b,r){
  const first=(cursor++%size)*4
  let k=first
  for(const end of [a,b])for(const side of [-1,1]){
   const x=end.x+end.u*side*r,z=end.z+end.v*side*r
   position.setXYZ(k++,x,snow(x,z)+.021,z)
  }
  position.addUpdateRange(first*3,12)
  g.setDrawRange(0,6*Math.min(cursor,size));position.needsUpdate=true
 }
 function update(p,stance,both,heading){
  for(const {s,tip} of both){
   const {foot,lat,lift}=stance[s]
   const end={x:p.x+foot.x,z:p.z+foot.z,u:lat.x,v:lat.z}
   const start=last[s]
   if(lift>.012)last[s]=null
   else if(!start)last[s]=end
   else{
    const d=Math.hypot(end.x-start.x,end.z-start.z)
    if(d>.105){
     if(d<1.6)mark(start,end,.024)
     last[s]=end
    }
   }
   const u=cos(heading),v=-sin(heading)
   const x=p.x+tip.x*u-tip.z*v,z=p.z+tip.z*u+tip.x*v
   const key='pole'+s
   const touching=abs(p.y+tip.y-snow(x,z))<.021
   if(touching&&!last[key])mark({x,z,u,v},{x:x-.056*v,z:z+.056*u,u,v},.021)
   last[key]=touching
  }
 }
 return {update,clear(){cursor=0;last={};g.setDrawRange(0,0)}}
}

// A small patch receives the skier shadow. Keep vertices on a fixed
// world grid and only rewrite them when the athlete moves to a new cell.
export function nordicSnow(scene,route,mode){
 const trail=surface(route,mode),marks=cuts(scene,route.snow)
 const g=new T.PlaneGeometry(12,12,24,24).rotateX(-Math.PI/2)
 const shadow=new T.ShadowMaterial({opacity:.34,color:0x172b53,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3})
 const receiver=new T.Mesh(g,shadow)
 receiver.receiveShadow=true;receiver.renderOrder=14;receiver.frustumCulled=false
 scene.add(receiver,furniture(route),...trail.map(part=>part.strip))
 let last
 return (run,stance,both)=>{
  const {at:p,distance:d,yaw}=run
  for(const {strip,centre} of trail)strip.visible=centre.distanceToSquared(p)<205*205
  const centre=receiver.position
  if(Math.abs(centre.x-p.x)>1||Math.abs(centre.z-p.z)>1){
   centre.set(Math.round(p.x),0,Math.round(p.z))
   const a=g.attributes.position
   for(let i=0;i<a.count;i++)a.setY(i,route.snow(centre.x+a.getX(i),centre.z+a.getZ(i))+.019)
   a.needsUpdate=true
  }
  if(last!=null&&(d<last||d-last>2.65))marks.clear()
  marks.update(p,stance,both,yaw);last=d
 }
}
