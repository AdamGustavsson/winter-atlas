import * as T from 'three'

// All three scales share the same world wind and camera shutter. Each
// periodically tiled cloud is shifted toward the gaze to spend more of
// the particle budget in the frustum. The shift cancels inside the wrap,
// so the flakes stay in world space as the camera moves or turns.
const bands=[
 // cube side, inner fade (metres), desktop and compact counts
 [112,15.4,14500,6730],
 [32,4.2,12600,5760],
 [9,0,8220,3830]
]
const vertexShader=`
 attribute vec4 seed;
 attribute vec2 variation;
 uniform vec3 wrap,forward,velocity;
 uniform vec2 pixels,advection;
 uniform vec4 cloud;
 uniform vec2 shutter;
 uniform float elapsed,limit,nearPlane;
 uniform sampler2D cover;
 uniform vec3 roof;
 varying vec2 offset;
 varying vec4 ice;
 varying vec2 profile;
 void main(){
  float span=cloud.x;
  float t=elapsed;
  float mass=seed.w,phase=variation.x*6.2831853;
  // Quantize cycles, not positions, for continuous motion through the
  // 4,096-second phase wrap. This also tolerates an absolute clock.
  float down=floor((.54+.97*mass)*4096./span+.5)*span/4096.;
  float unit=6.2831853/4096.;
  float spin=floor((1.64+.81*seed.y)/unit+.5)*unit;
  float curl=phase+t*spin;
  float swing=floor((1.22+.82*seed.x)/unit+.5)*unit;
  float sway=phase*.67+t*swing;
  float drift=.067+.156*seed.z;
  vec3 flutter=vec3(sin(curl),.29*cos(curl+sway),cos(sway))*drift;
  // A common advection plus small, independently phased, lateral eddies.
  // Distances are wrapped by layer before projection to keep millimetre
  // precision near a skier, even deep in the far corner of the map.
  vec3 flow=vec3(advection.x,-t*down,advection.y)+flutter;
  vec3 bias=.269*forward;
  vec3 cell=fract(seed.xyz-wrap-bias+flow/span)-.5;
  vec3 local=(cell+bias)*span;
  mat3 turn=mat3(viewMatrix);
  vec3 p=turn*local;
  float d=-p.z;
  vec4 q=projectionMatrix*vec4(p,1.);
  gl_Position=vec4(2.,2.,2.,1.);
  if(d<nearPlane || any(greaterThan(abs(q.xy),vec2(q.w*1.091))))return;
  float radius=length(local);
  float outer=max(max(abs(cell.x),abs(cell.y)),abs(cell.z));
  float life=(1.-smoothstep(.425,.5,outer))*(1.-smoothstep(.51*span,.685*span,radius));
  life*=smoothstep(cloud.y,cloud.y+span*.045,radius);
  life*=smoothstep(max(.52,nearPlane),max(1.34,nearPlane+.54),d);
  life*=1.-smoothstep(.965*limit,limit,variation.y);
  if(life<.001)return;
  // A local, nearest-neighbour height mask excludes flakes beneath nearby
  // roofs. Ordinary depth testing handles the distant slopes and buildings.
  vec2 ground=(local.xz+roof.xy)/17.+.5;
  if(roof.z>0. && all(lessThan(abs(ground-.5),vec2(.5)))){
   vec2 packedHeight=texture2D(cover,ground).rg;
   float surface=dot(packedHeight,vec2(6528.,25.5));
   life*=smoothstep(-.04,.16,local.y+roof.z-surface);
   if(life<.001)return;
  }
  float focal=.5*pixels.y*projectionMatrix[1][1];
  vec3 terminal=vec3(.832*shutter.x,-down,-.555*shutter.x)
   +drift*vec3(spin*cos(curl),-.29*(spin+swing)*sin(curl+sway),-swing*sin(sway));
  vec3 relative=turn*(terminal-velocity);
  vec2 delta=(relative.xy+p.xy*(relative.z/d))*(focal/d);
  float speed=length(delta);
  vec2 axis=speed>.001?delta/speed:vec2(0.,-1.);
  float grain=seed.x*seed.y;
  float defocus=1.-smoothstep(.78,2.77,d);
  float jitter=.83+.17*cos(curl+sway);
  float size=(.00221+.00586*mass*mass)*jitter*focal/d;
  float pixelScale=clamp(pixels.y/825.,.78,1.72);
  float r=min(6.7*pixelScale,max(size,cloud.z*pixelScale*(.72+.57*grain)))+1.65*defocus;
  float trail=min((.41+1.6*r)*pixelScale,speed*(.0028+.0023*seed.z))*shutter.y;
  float blur=1.-.34*defocus;
  float veil=.92+.08*sin(.48*local.x+.21*local.y-.31*local.z-241.*unit*t);
  float alpha=life*cloud.w*veil*blur*(.62+.38*jitter)*sqrt(r/(r+.64*trail));
  vec2 across=vec2(axis.y,-axis.x);
  vec2 xy=vec2((r+.61)*position.x,(r+trail+.61)*position.y);
  q.xy+=(across*xy.x+axis*xy.y)*(2./pixels)*q.w;
  gl_Position=q;
  offset=xy;
  profile=vec2(r,trail);
  // Looking down reveals the cool underside of some flakes against
  // snow. The upper facets stay bright against shaded firs and rock.
  float below=1.-smoothstep(-.64,.12,local.y/radius);
  float grey=below*(.13+.81*smoothstep(.15,.83,seed.y));
  ice=vec4(mix(vec3(1.,1.,1.),vec3(.461,.622,.774),grey),alpha);
 }`
const fragmentShader=`
 varying vec2 offset;
 varying vec4 ice;
 varying vec2 profile;
 void main(){
  float radius=profile.x,trail=profile.y;
  vec2 point=vec2(offset.x,max(0.,abs(offset.y)-trail));
  // Rounded aggregates show a little asymmetry at close focus. Far
  // crystals share one filtered core to avoid a shimmer at pixel scale.
  float d=length(point);
  if(radius>1.91){
   vec2 lobe=point+vec2(.24,-.26)*radius;
   d=mix(d,min(d,length(lobe)*1.32),smoothstep(1.91,3.8,radius)*.66);
  }
  float soft=.42+.224*radius;
  float cover=1.-smoothstep(max(0.,radius*.64-soft),radius+.57,d);
  float taper=1.-.35*smoothstep(-radius,trail+radius,-offset.y);
  float alpha=ice.a*cover*taper;
  if(alpha<.005)discard;
  float shade=smoothstep(radius*.22,radius+.51,d);
  gl_FragColor=vec4(ice.rgb*(1.-.29*shade),alpha);
 }`

// Coarse, camera-centred surface cache. The caller supplies an optional
// roof/terrain query in atlas metres. Refresh only after a short move or
// a survey update, and skip it entirely during high overflights.
const width=17,half=(width-1)/2
function coverMask(surface){
 const data=new Uint8Array(width*width*2)
 const texture=new T.DataTexture(data,width,width,T.RGFormat)
 texture.needsUpdate=true
 const roof=new T.Vector3()
 let x0,z0,stamp
 function refresh(eye,t){
  if(!surface)return 1
  const {x,y,z}=eye
  const ground=surface(x,z)
  const open=T.MathUtils.smoothstep(y-ground,-.02,.52)
  roof.z=0
  if(!open||y-ground>28)return open
  if(x0===undefined||Math.abs(x-x0)>2.9||Math.abs(z-z0)>2.9||Math.abs(t-stamp)>1.35){
   x0=Math.round(x);z0=Math.round(z);stamp=t
   for(let j=0,k=0;j<width;j++)for(let i=0;i<width;i++){
    const h=T.MathUtils.clamp(Math.round(surface(x0+i-half,z0+j-half)*10),0,65535)
    data[k++]=h>>8;data[k++]=h&255
   }
   texture.needsUpdate=true
  }
  roof.set(x-x0,z-z0,y)
  return open
 }
 return {texture,roof,refresh}
}

export function createSnowfall(scene,camera,compact=false,surface){
 const mask=coverMask(surface)
 const shared={
  forward:{value:new T.Vector3()},velocity:{value:new T.Vector3()},
  pixels:{value:new T.Vector2(1280,800)},nearPlane:{value:.1},
  elapsed:{value:0},shutter:{value:new T.Vector2()},limit:{value:1},
  cover:{value:mask.texture},roof:{value:mask.roof}
 }
 let state=0x9b4726
 const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 const viewport=new T.Vector4()
 const layers=bands.map(([side,inner,normal,small],i)=>{
  const count=compact?small:normal
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  g.setIndex([0,1,2,0,2,3])
  const seeds=new Float32Array(count*4),variation=new Float32Array(count*2)
  for(let j=0;j<count;j++){
   for(let k=0;k<4;k++)seeds[j*4+k]=random()
   variation[j*2]=random();variation[j*2+1]=(j+.25)/count
  }
  g.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4))
  g.setAttribute('variation',new T.InstancedBufferAttribute(variation,2))
  const wrap={value:new T.Vector3()},advection={value:new T.Vector2()},cloud={value:new T.Vector4(side,inner,[1.32,1.78,2.18][i],0)}
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,toneMapped:false,
   uniforms:{...shared,wrap,cloud,advection},vertexShader,fragmentShader})
  const mesh=new T.Mesh(g,m)
  mesh.name='Snowfall '+['far','middle','near'][i]
  mesh.visible=false
  mesh.frustumCulled=false
  mesh.renderOrder=7+i
  mesh.onBeforeRender=renderer=>{
   renderer.getCurrentViewport(viewport)
   shared.pixels.value.set(viewport.z,viewport.w)
  }
  scene.add(mesh)
  return {mesh,wrap,cloud,side,count,advection,opacity:[.58,.85,1.01][i]}
 })
 const eye=new T.Vector3(),lastEye=new T.Vector3(),delta=new T.Vector3()
 let exposure=1,last,windTravel=0,lastWind=0,previousFlow=0,dead=false
 function shelter(fraction){exposure=1-T.MathUtils.clamp(fraction,0,1)}
 function update(time,rate,wind=0,reduced=false){
  if(dead)return false
  eye.setFromMatrixPosition(camera.matrixWorld)
  let amount=T.MathUtils.clamp(rate,0,1)*exposure
  if(amount>.001)amount*=mask.refresh(eye,time)
  if(amount<=.001){
   for(const {mesh} of layers)mesh.visible=false
   last=undefined
   return false
  }
  const dt=time-last,drift=T.MathUtils.clamp(wind,-38,38)
  const continuous=dt>=0&&dt<.32&&delta.subVectors(eye,lastEye).lengthSq()<Math.pow(.75+dt*76,2)
  const velocity=shared.velocity.value
  // Integral of the shutter velocity. Preserve advection when wind
  // changes direction, and reset camera motion on seeks and cuts.
  const flow=time+.124*(1-Math.cos(.91*time))/.91+.076*(1-Math.cos(1.77*time))/1.77
  if(!continuous){
   velocity.set(0,0,0)
   windTravel=flow*drift
  }else if(dt>0){
   velocity.lerp(delta.multiplyScalar(1/dt).clampLength(0,63),1-Math.exp(-14*dt))
   windTravel+=(flow-previousFlow)*(lastWind+drift)*.5
  }
  last=time;lastWind=drift;previousFlow=flow;lastEye.copy(eye)
  const frozen=reduced?0:1
  const density=(reduced?.19:1)*Math.pow(amount,.77)
  const gust=drift*(1+.124*Math.sin(time*.91)+.076*Math.sin(time*1.77))
  shared.elapsed.value=(time%4096)*frozen
  shared.shutter.value.set(gust*frozen,frozen)
  shared.nearPlane.value=Math.max(.08,camera.near+.015)
  shared.limit.value=density
  shared.forward.value.setFromMatrixColumn(camera.matrixWorld,2).negate().normalize()
  for(const {mesh,wrap,cloud,side,count,opacity,advection} of layers){
   const enabled=!reduced||side>9
   mesh.visible=enabled
   mesh.geometry.instanceCount=enabled?Math.ceil(count*density):0
   wrap.value.set((eye.x%side)/side,(eye.y%side)/side,(eye.z%side)/side)
   advection.value.set((windTravel*.832%side)*frozen,(-windTravel*.555%side)*frozen)
   cloud.value.w=opacity*(compact?1.14:1)*Math.pow(amount,.29)*(reduced?.63:1)
  }
  return !reduced
 }
 function dispose(){
  if(dead)return
  dead=true
  for(const {mesh} of layers){
   mesh.removeFromParent()
   mesh.geometry.dispose();mesh.material.dispose()
  }
  mask.texture.dispose()
 }
 return {update,shelter,dispose}
}
