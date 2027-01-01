import * as T from 'three'
import {flexVertex} from './skiFlex.js'
import {shadowVisibility} from './shadows.js'
import {terrainSurface} from './terrain.js'

// Keep the light camera in the rig's local frame. Both projection and
// filtering stay stable even a dozen kilometres from the scene origin.
const half=2.1
const projection=`
 uniform vec3 horizontal,vertical,sun,centre;
 uniform vec4 plane;
 float travel(vec3 p){
  return (dot(plane.xyz,p)+plane.w)/max(.09,dot(plane.xyz,sun));
 }
`
const castVertex=`
 attribute vec4 surf;
 varying float away,sunward;
 ${flexVertex}
 ${projection}
 void main(){
  vec3 n=normal,q=(modelMatrix*vec4(flexBoard(position,n),1.)).xyz-centre;
  away=travel(q);
  sunward=dot(q,sun);
  gl_Position=vec4(dot(q,horizontal),dot(q,vertical),0.,${half});
 }`
const castFragment=`
 varying float away,sunward;
 void main(){
  // Maximum blending forms one opaque outline. In green, retain the
  // distance to the blocker closest to the snow for contact hardening.
  gl_FragColor=vec4(1.,1.-clamp(away/9.,0.,1.),.5+sunward/5.,1.);
 }`
const projectVertex=`
 varying vec2 at;
 varying float rayLength;
 varying vec3 receiver;
 ${projection}
 void main(){
  at=uv;
  vec3 q=horizontal*position.x+vertical*position.y;
  rayLength=travel(q);
  vec3 p=centre+q-sun*rayLength+plane.xyz*.012;
  receiver=(modelMatrix*vec4(p,1.)).xyz;
  vec4 eye=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*eye;
  if(eye.z<-.7){
   float near=min(-.7,eye.z+.05);
   gl_Position.z=(projectionMatrix[2][2]*near+projectionMatrix[3][2])/-near*gl_Position.w;
  }
 }`
// Reuse the terrain's morph and triangle diagonal in a small window. A
// plane through the skis can cut straight through a convex takeoff and
// leave the head and the skis casting two disconnected shadows. The
// silhouette now falls on exactly the snow drawn by the mountain pass.
const cells=40, spacing=25/64
const snowVertex=terrainSurface+`
 uniform vec3 castCentre,castRight,castUp,castSun;
 varying vec3 receiver;
 varying vec2 at;
 varying float rayLength;
 void main(){
  const float stepSize=${spacing};
  vec2 origin=round((castCentre.xz-3.8*castSun.xz)/stepSize);
  vec2 grid=round((vec2(uv.x,1.-uv.y)-.5)*${cells}.);
  receiver=morph((origin+grid)*stepSize,25.);
  vec3 p=receiver-castCentre;
  at=vec2(dot(p,castRight),dot(p,castUp))/${2*half}+.5;
  rayLength=-dot(p,castSun);
  gl_Position=projectionMatrix*viewMatrix*vec4(receiver,1.);
 }`
const projectFragment=`
 ${shadowVisibility}
 uniform sampler2D silhouette;
 uniform vec3 mode;
 uniform float strength;
 uniform bool timber;
 varying vec2 at;
 varying float rayLength;
 varying vec3 receiver;
 void main(){
  if(any(greaterThan(abs(at-.5),vec2(.5)))||rayLength>=9.)discard;
  // Estimate clearance over a small neighbourhood, including just beyond
  // the silhouette. Filter the union once, never the individual limbs.
  vec3 mask=textureLod(silhouette,at,1.7).rgb;
  if(mask.r<.001)discard;
  // The maximum blue channel is the sunward blocker. Do not project
  // onto a fold of snow between that blocker and the sun.
  #ifdef TERRAIN_RECEIVER
   float clearance=rayLength+5.*(mask.b/mask.r-.5);
   if(clearance<-.06)discard;
  #endif
  float metres=9.*clamp(1.-mask.g/mask.r,0.,1.);
  vec2 px=1./vec2(textureSize(silhouette,0));
  float radius=clamp(metres*.006/(${2*half}*px.x),.16,3.);
  float lod=max(0.,log2(radius));
  vec2 u=px*radius*.55,v=vec2(u.x,-u.y);
  float cover=.25*(textureLod(silhouette,at-u,lod).r+textureLod(silhouette,at+u,lod).r+
                   textureLod(silhouette,at-v,lod).r+textureLod(silhouette,at+v,lod).r);
  // Preserve the grooves in the snow through the shadow.
  vec3 tint=timber?vec3(.57,.53,.49):mix(vec3(.50,.60,.81),vec3(.44,.49,.70),mode.z);
  // Fade on the snow, independent of which part casts onto it. Beyond
  // this range the local ground plane is unreliable at low sun angles.
  // The sun shadow ends at the edge of a chalet or lift shadow.
  // Keep the separate contact patches even in full shade.
  cover*=occlusion(receiver+vec3(0.,.20,0.));
  gl_FragColor=vec4(mix(vec3(1.),tint,cover*strength*(1.-smoothstep(4.,9.,rayLength))),1.);
 }`

// The shoulder and elbow catch the fall before the skier pushes upright.
// Measure ambient occlusion against the actual inclined snow, independently
// of the much longer silhouette from the sun.
function slideContact(group){
 const hip=new T.Vector3(),shoulder=new T.Vector3(),elbow=new T.Vector3(),amount={value:0}
 const material=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
  uniforms:{hip:{value:hip},shoulder:{value:shoulder},elbow:{value:elbow},amount},
  vertexShader:`varying vec3 at;
   void main(){at=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform vec3 hip,shoulder,elbow; uniform float amount; varying vec3 at;
   float shade(vec3 a,vec3 b,float radius){
    vec3 u=b-a,q=at-a;
    q-=u*clamp(dot(q,u)/max(.001,dot(u,u)),0.,1.);
    return 1.-smoothstep(.1,1.,dot(q,q)/(radius*radius));
   }
   void main(){
    float contact=max(shade(hip,shoulder,.405),shade(shoulder,elbow,.265));
    gl_FragColor=vec4(.08,.14,.26,amount*contact);
   }`})
 const mesh=new T.Mesh(new T.PlaneGeometry(1,1,5,5),material)
 mesh.renderOrder=23;mesh.frustumCulled=false;mesh.visible=false;group.add(mesh)
 const {position,uv}=mesh.geometry.attributes
 return {
  arm(a,b){shoulder.copy(a);elbow.copy(b)},
  update(root,seat,fall,snow){
   mesh.visible=!!fall&&fall.weight>.02
   if(!mesh.visible)return
   amount.value=.51*fall.weight
   hip.copy(seat)
   const x0=Math.min(hip.x,shoulder.x,elbow.x)-.425,x1=Math.max(hip.x,shoulder.x,elbow.x)+.425
   const z0=Math.min(hip.z,shoulder.z,elbow.z)-.425,z1=Math.max(hip.z,shoulder.z,elbow.z)+.425
   for(let i=0;i<position.count;i++){
    const x=x0+(x1-x0)*uv.getX(i),z=z0+(z1-z0)*uv.getY(i)
    position.setXYZ(i,x,snow(root.x+x,root.z+z)-root.y+.013,z)
   }
   position.needsUpdate=true
  }
 }
}

export function skierShadow(group,mode,boardFlex,fine=1,extra={},topography){
 const size=fine<1?128:256
 const target=new T.WebGLRenderTarget(size,size,{samples:4,depthBuffer:false,
  generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const scene=new T.Scene(),camera=new T.Camera()
 scene.background=new T.Color(0)
 const horizontal=new T.Vector3(),vertical=new T.Vector3(),sun=new T.Vector3(),plane=new T.Vector4()
 const centre=new T.Vector3(0,.74,0),strength={value:0},timber={value:false}
 const common={horizontal:{value:horizontal},vertical:{value:vertical},sun:{value:sun},centre:{value:centre},plane:{value:plane}}
 const caster=new T.ShaderMaterial({side:T.DoubleSide,depthTest:false,depthWrite:false,
  blending:T.CustomBlending,blendEquation:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,
  uniforms:{...common,boardFlex},vertexShader:castVertex,fragmentShader:castFragment})
 const projection=new T.ShaderMaterial({side:T.DoubleSide,depthWrite:false,transparent:true,blending:T.MultiplyBlending,
  polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6,
  uniforms:{...extra,...common,strength,timber,mode,silhouette:{value:target.texture}},vertexShader:projectVertex,fragmentShader:projectFragment})
 const flat=new T.PlaneGeometry(2*half,2*half,8,8)
 const patch=new T.Mesh(flat,projection)
 patch.frustumCulled=false;patch.renderOrder=24;group.add(patch)
 const castCentre=new T.Vector3(),castRight=new T.Vector3(),castUp=new T.Vector3(),castSun=new T.Vector3()
 let ground,grid,source
 function receiver(root,toward){
  // The detailed resort field owns these uniforms. A field gets new
  // textures whenever it streams back in. Other surfaces (including the
  // glacial insets and huts) retain the local plane.
  const area=topography?.sectors.find(s=>s.amount>0&&root.x>s.x+14&&root.z>s.z+14&&
      root.x<s.x+s.w-14&&root.z<s.z+s.w-14)
  if(!area){
   patch.geometry=flat;patch.material=projection
   return
  }
  if(!grid){
   grid=new T.PlaneGeometry(1,1,cells,cells)
   ground=new T.ShaderMaterial({side:T.DoubleSide,depthWrite:false,transparent:true,blending:T.MultiplyBlending,
    polygonOffset:true,polygonOffsetFactor:-.25,polygonOffsetUnits:-2,
    defines:{TERRAIN_RECEIVER:1},vertexShader:topography.shared+snowVertex,fragmentShader:projectFragment})
  }
  if(source!==area.mat.uniforms){
   source=area.mat.uniforms
   Object.assign(ground.uniforms,source,extra,{strength,timber,mode,silhouette:{value:target.texture},
    castCentre:{value:castCentre},castRight:{value:castRight},castUp:{value:castUp},castSun:{value:castSun}})
  }
  castCentre.copy(centre).applyQuaternion(group.quaternion).add(group.position)
  castSun.copy(toward)
  castRight.set(-toward.z,0,toward.x).normalize()
  castUp.crossVectors(toward,castRight)
  patch.geometry=grid;patch.material=ground
 }
 const inverse=new T.Quaternion(),offset=new T.Vector3(),normal=new T.Vector3()
 function orient(root,axis,light,toward,onWood=false){
  timber.value=onWood
  inverse.copy(group.quaternion).invert()
  horizontal.set(-toward.z,0,toward.x).normalize().applyQuaternion(inverse)
  sun.copy(toward).applyQuaternion(inverse)
  vertical.crossVectors(sun,horizontal)
  normal.set(axis.x,axis.y,axis.z)
  const incidence=normal.dot(toward)
  const gap=normal.dot(root)-axis.w
  const height=normal.dot(offset.copy(centre).applyQuaternion(group.quaternion).add(group.position))-axis.w
  normal.applyQuaternion(inverse)
  plane.set(normal.x,normal.y,normal.z,height)
  const distance=gap/Math.max(.09,incidence),smooth=T.MathUtils.smoothstep
  strength.value=light*smooth(incidence,.03,.13)*(1-.16*smooth(distance,.1,4))
  patch.visible=strength.value>.02&&distance<11
  if(patch.visible)receiver(root,toward)
 }
 function add(mesh){
  const copy=new T.Mesh(mesh.geometry,caster)
  copy.frustumCulled=false;copy.matrixAutoUpdate=false;copy.matrix=mesh.matrix
  scene.add(copy)
  return copy
 }
 // Reuse the existing caster draws. Only the small receiver is new.
 patch.onBeforeRender=renderer=>{
  const previous=renderer.getRenderTarget(),reset=renderer.info.autoReset
  try{
   renderer.info.autoReset=false
   renderer.setRenderTarget(target)
   renderer.render(scene,camera)
  }finally{
   renderer.setRenderTarget(previous)
   renderer.info.autoReset=reset
  }
 }
 return {add,orient,contact:slideContact(group)}
}
