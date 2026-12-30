import {centre,ridgePass} from './ridgeLift.js'
import * as T from 'three'
import {sunWay} from './daylight.js'

export const cloudFilm={
 kind:'inversion',title:'Sea of clouds',sub:'Paragliding · Last light over Chamonix',duration:41,
 stages:[[0,'Over the inversion'],[11,'Follow the shadow'],[24,'The glory'],[32,'The last light']]
}
export const cloudProfile=Array.from({length:120},(_,i)=>{
 const t=cloudFilm.duration*i/119
 return Math.round(4+(1920-inversionCamera(t,ridgePass(t),1.6).eye.y)*.71)
})
export const cloudRide='sea-of-clouds-freeride'
export const isGlide=kind=>kind==='paraglide'||kind===cloudFilm.kind

// One continuous arc, in real time. At the middle of the turn, frame the
// antisolar point beside the harness. The shadow itself comes from the rig.
export function inversionCamera(t,r,aspect){
 const {smoothstep:S,lerp:L}=T.MathUtils
 const enter=S(t,0,15),exit=S(t,27,41),dip=S(t,7,21)-S(t,27,38)
 const a=L(-.52,1.506,enter)+2.7*exit+.007*t
 const radius=14.2+11*enter-9*exit
 const eye=r.at.clone().add(new T.Vector3(-radius*Math.sin(a),3.7+4.8*dip+1.25*exit,-radius*Math.cos(a)))
 const target=r.at.clone().add(new T.Vector3(2.6*dip,4.1-.45*dip,4.7*dip))
 const fov=2*Math.atan(Math.tan((25-3*dip+3*exit)*Math.PI/180)*Math.max(1,1.27/aspect))*180/Math.PI
 return {eye,target,fov,roll:-.031*Math.sin(t*.23)}
}

// A periodic height field with band-limited billows. Store the optical
// depth toward the setting sun alongside each column so only the view ray
// has to be marched at runtime. Generated once on entering this flight.
export function stratusField(n=512){
 let seed=81287
 const f=new Float32Array(n*n),out=new Uint8Array(4*n*n)
 const at=(x,y)=>(x&(n-1))+n*(y&(n-1))
 for(let m=4;m<=n;m*=2){
  const grid=Float32Array.from({length:m*m},()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296)
  const amp=(4/m)**.59
  for(let y=0;y<n;y++){
   const j=y*m/n|0,row=j*m,next=(j+1)%m*m,v=y*m/n-j,b=v*v*(3-2*v)
   for(let x=0;x<n;x++){
    const i=x*m/n|0,k=(i+1)%m,u=x*m/n-i,a=u*u*(3-2*u)
    const p=(grid[row+i]*(1-a)+grid[row+k]*a)*(1-b)+(grid[next+i]*(1-a)+grid[next+k]*a)*b
    f[x+n*y]+=amp*(.48-Math.abs(p-.62)*1.85)
   }
  }
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=x+n*y,h=f[i]
  let block=0
  for(let d=1;d<53;d=Math.ceil(d*1.52)){
   block=Math.max(block,f[at(x-d,y+Math.round(.32*d))]-h-.255*d*980/n/56)
  }
  out[4*i]=T.MathUtils.clamp(105+h*92,3,250)
  out[4*i+1]=Math.round(255*Math.exp(-block*4.4))
  out[4*i+2]=T.MathUtils.clamp(128+(h-f[at(x-2,y+1)])*440,0,255)
  out[4*i+3]=255
 }
 return out
}

// March west to east on a sheared lattice aligned with the baked sunset.
// A ridge can shadow thousands of columns. Keep the highest projected
// obstruction along each row, then soften the penumbra in the volume.
export function sunsetOcclusion(height,n=256){
 const data=new Uint8Array(n*n),pitch=16000/n
 for(let j=0;j<n;j++){
  let rim=0
  for(let i=0;i<n;i++){
   const x=(i+.5)*pitch-9000,z=(j+.5)*pitch-11500-.32*x
   rim=Math.max(rim-.255*pitch,height(x,z))
   data[j*n+i]=T.MathUtils.clamp((rim-1550)*.5,0,255)
  }
 }
 const map=new T.DataTexture(data,n,n,T.RedFormat)
 map.magFilter=map.minFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}

const vertexShader=`
varying vec2 uv0;
void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`

const fragmentShader=`
varying vec2 uv0;
uniform sampler2D field,worldDepth,worldImage,silhouette,ridge;
uniform float time;
uniform vec2 span,lens;
uniform mat3 turn;
uniform vec3 origin,sun,rig,rising;
uniform mat4 lightSpace;
float bell(float r,float w){float f=r/w;return exp(-f*f);}
vec4 column(vec2 q,float distanceToEye){
 vec2 axis=(q+time*vec2(2.55,-.77)-rising.xz)/61.;
 float wave=13.*exp(-dot(axis,axis));
 float lod=max(0.,log2(max(.01,distanceToEye*.0055)));
 vec3 a=textureLod(field,q/980.,lod).rgb;
 vec3 b=textureLod(field,vec2(q.x*.92-q.y*.39,q.x*.39+q.y*.92)/3446.,max(0.,lod-1.6)).rgb;
 return vec4(mix(a,b,.30),1759.+wave+a.r*98.+b.r*55.);
}
void main(){
 float raw=texture2D(worldDepth,uv0).r;
 gl_FragDepth=raw;
 vec3 base=texture2D(worldImage,uv0).rgb;
 gl_FragColor=vec4(base,1.);
 vec3 ray=turn*vec3((uv0*2.-1.)*lens,-1.);
 float limit=length(ray)*span.x*span.y/(span.y*(1.-raw)+span.x*raw);
 vec3 d=normalize(ray);
 // Inside the cloud, upward and horizontal rays also pass through mist.
 // Clip to the actual exit face or terrain, whichever is closer.
 const vec2 slab=vec2(1720.,1888.);
 float start=0.,end=min(14500.,limit);
 if(abs(d.y)>1.e-7){
  vec2 hit=(slab-origin.y)/d.y;
  start=max(0.,min(hit.x,hit.y));
  end=min(end,max(hit.x,hit.y));
 }else if(origin.y<=slab.x||origin.y>=slab.y)return;
 if(end<=start)return;
 // Integrate continuously through the bank. Use longer steps in the
 // distance and widen the soft edge by the ray's footprint. Near a billow
 // the step falls to a few metres. This also resolves multiple crossings.
 vec2 drift=time*vec2(2.55,-.77);
 float mu=max(0.,dot(d,sun)),forward=pow(mu,10.);
 vec3 colour=vec3(0.);
 float trans=1.,range=0.,direct=0.;
 // Anchor samples on concentric shells. Starting a new sequence at the
 // slab intersection produces stripes as the viewing angle approaches
 // the horizon. Keep adjacent rays on the same shells and integrate the
 // partial segments against both terrain depth and the near boundary.
 float radius=58.;
 float scale=exp(log(1.+14500./radius)/float(STEPS));
 float cursor=radius*(pow(scale,floor(log(1.+start/radius)/log(scale)))-1.);
 for(int i=0;i<STEPS;i++){
  if(cursor>=end)break;
  float next=(cursor+radius)*scale-radius;
  float begin=max(cursor,start);
  float stride=min(next,end)-begin;
  float t=begin+.5*stride;
  cursor=next;
  vec3 p=origin+d*t;
  vec2 q=p.xz-drift;
  vec4 a=column(q,t);
  float edge=min(16.,stride*.32);
  if(p.y>a.w+10.+edge)continue;
  float detail=max(0.,log2(max(.01,t*.011)));
  vec3 fine=textureLod(field,(q+p.y*vec2(.51,-.39)+time*.58)/124.,detail).rgb;
  float gap=a.w+10.*(fine.r-.5)-p.y;
  // Fade the last wisps before the volume ends, including grazing views.
  float rho=smoothstep(-5.-edge,8.+edge,gap)*(1.-smoothstep(slab.y-10.,slab.y,p.y));
  float mass=trans*(1.-exp(-.142*rho*stride));
  vec2 xy=vec2(p.x+9000.,p.z+.32*p.x+11500.)/16000.;
  float obstacle=1550.+510.*textureLod(ridge,xy,0.).r;
  float light=smoothstep(-48.,48.,p.y-obstacle);
  float exposed=clamp(.05+.76*a.g+.18*fine.g+.32*(a.b-.5)+.37*(fine.b-.5),.05,1.);
  float beam=exposed*exp(-.047*max(0.,gap))*mix(.2,1.,light);
  vec3 lit=mix(vec3(.295,.334,.493),vec3(1.045,.814,.649),beam)+forward*vec3(.29,.175,.064);
  lit+=vec3(.12,.10,.082)*(a.r-.53)+.07*(fine.b-.5);
  vec2 st=(lightSpace*vec4(p,1.)).xy*.5+.5;
  if(max(abs(st.x-.5),abs(st.y-.5))<.5){
   float size=length(rig-p);
   float shadow=textureLod(silhouette,st,clamp(log2(max(1.,size*.034)),0.,6.)).r;
   lit*=1.-shadow*light*vec3(.65,.61,.54);
  }
  colour+=mass*lit;
  range+=mass*t;direct+=mass*light;
  trans-=mass;
  if(trans<.01)break;
 }
 // Backscatter peaks around the observer's antisolar direction, independent
 // of where the wing casts its shadow. The outside of each ring is red.
 float angle=length(d+sun);
 float rim=bell(angle-.083,.018);
 vec3 glow=vec3(bell(angle-.094,.009),bell(angle-.081,.008),bell(angle-.069,.009));
 glow+=.42*vec3(bell(angle-.157,.012),bell(angle-.14,.011),bell(angle-.125,.011));
 colour+=direct*(.112*glow+vec3(.096,.092,.084)*bell(angle,.052)-.038*rim);
 // Retain the drift and colour of distant banks while suppressing
 // subpixel relief at grazing angles.
 float distant=smoothstep(510.,2800.,range);
 colour=mix(colour,(1.-trans)*vec3(.812,.644,.6),1.-exp(-range*.00029-.7*distant));
 // Ease out the whole bank as the pilot descends through it. Keep the
 // terrain visible during the crossing, without a screen-space mask.
 float veil=smoothstep(1770.,slab.y,origin.y);
 gl_FragColor=vec4(mix(base,colour+base*trans,veil*veil),1.);
}`

export function inversion(compact,height){
 const ridge=sunsetOcclusion(height)
 const n=compact?256:512,field=new T.DataTexture(stratusField(n),n,n)
 field.wrapS=field.wrapT=T.RepeatWrapping
 field.magFilter=T.LinearFilter;field.minFilter=T.LinearMipmapLinearFilter;field.generateMipmaps=true
 field.needsUpdate=true
 const light=new T.OrthographicCamera(-9,9,9,-9,.1,65)
 const silhouette=new T.WebGLRenderTarget(128,128,{generateMipmaps:true,minFilter:T.LinearMipMapLinearFilter})
 const white=new T.MeshBasicMaterial({side:T.DoubleSide,color:0xffffff})
 const sun=sunWay(new T.Vector3(0,0,1))
 const uniforms={rising:{value:centre},ridge:{value:ridge},field:{value:field},sun:{value:sun},lightSpace:{value:new T.Matrix4()},silhouette:{value:silhouette.texture},
  rig:{value:new T.Vector3()},worldDepth:{value:null},worldImage:{value:null},time:{value:0},origin:{value:null},
  turn:{value:new T.Matrix3()},span:{value:new T.Vector2()},lens:{value:new T.Vector2()}}
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,defines:{STEPS:compact?96:156},depthFunc:T.AlwaysDepth}))
 plane.frustumCulled=false
 const flat=new T.Camera(),size=new T.Vector2(),oldColour=new T.Color()
 let target
 function render(renderer,scene,camera,actors,at,time){
  if(camera.position.y<=1770){renderer.render(scene,camera);return}
  renderer.getDrawingBufferSize(size)
  target??=new T.WebGLRenderTarget(size.x,size.y,{depthTexture:new T.DepthTexture(size.x,size.y,T.UnsignedIntType)})
  target.setSize(size.x,size.y)
  light.position.copy(at).addScaledVector(sun,28);light.position.y+=4.5
  light.lookAt(at.x,at.y+4.5,at.z)
  const oldAlpha=renderer.getClearAlpha(),prior=actors.overrideMaterial
  renderer.getClearColor(oldColour)
  try{
   renderer.setClearColor(0,1)
   actors.overrideMaterial=white
   renderer.setRenderTarget(silhouette)
   renderer.render(actors,light)
  }finally{
   actors.overrideMaterial=prior
   renderer.setClearColor(oldColour,oldAlpha)
   renderer.setRenderTarget(null)
  }
  try{
   renderer.setRenderTarget(target);renderer.render(scene,camera)
  }finally{renderer.setRenderTarget(null)}
  uniforms.worldImage.value=target.texture;uniforms.worldDepth.value=target.depthTexture
  uniforms.time.value=time;uniforms.rig.value.copy(at)
  uniforms.lightSpace.value.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse)
  uniforms.origin.value=camera.position
  uniforms.turn.value.setFromMatrix4(camera.matrixWorld)
  uniforms.span.value.set(camera.near,camera.far)
  const f=Math.tan(camera.fov*Math.PI/360)/camera.zoom
  uniforms.lens.value.set(camera.aspect*f,f)
  renderer.render(plane,flat)
 }
 return {render,release(){target?.dispose();target=null;silhouette.dispose();field.dispose();ridge.dispose();uniforms.worldDepth.value=uniforms.worldImage.value=null}}
}
