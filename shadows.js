import {sunWay} from './daylight.js'
import * as T from 'three'

// Layer 1 is the cached landscape. Layer 2 follows carriers and skiers on
// every rendered frame. The main camera still sees the normal layer 0.
export const movingShadowLayer=2
const movingScale=.625
export const shadowVisibility=`
uniform highp sampler2D detailDepth,movingDepth;
uniform mat4 lightVP;
uniform float localAmount;
uniform bool shadowView,hasMovingShadow;
uniform vec2 localDrift;
const float movingScale=${movingScale};
float unpackShadow(vec3 rgb){
 return dot(rgb,vec3(1024.,16.,1.)*(255./(4.*65535.)));
}
float visibility(vec3 q){
 // Quadratic B-spline on depth comparisons. A fractional silhouette
 // sample blocks only its covered fraction of the incoming sunlight.
 vec2 t=q.xy*vec2(textureSize(detailDepth,0)),off=fract(t)-.5;
 float blocked=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  ivec2 k=ivec2(i,j);
  vec2 r=abs(vec2(k)-off);
  vec2 weight=mix(.75-r*r,.5*(1.5-r)*(1.5-r),step(vec2(.5),r));
  vec4 raw=texelFetch(detailDepth,ivec2(t)+k,0);
  blocked+=weight.x*weight.y*raw.a*smoothstep(-.00016,.00016,q.z-unpackShadow(raw.rgb));
 }
 return 1.-blocked;
}
// Bilinear weights after depth comparison. Multisampling covers the
// fraction of each texel crossed by a moving edge between frames.
float movingVisibility(vec3 q){
 vec2 t=q.xy*vec2(textureSize(movingDepth,0))-.5;
 float blocked=0.;
 for(int i=0;i<2;i++)for(int j=0;j<2;j++){
  ivec2 k=ivec2(i,j);
  vec2 weight=1.-abs(vec2(k)-fract(t));
  vec4 raw=texelFetch(movingDepth,ivec2(t)+k,0);
  float covered=floor(raw.a*4.+.5)*.25;
  float h=unpackShadow(raw.rgb)/max(.25,covered);
  blocked+=weight.x*weight.y*covered*smoothstep(-.00016,.00016,q.z-h);
 }
 return 1.-blocked;
}
float occlusion(vec3 p,float outside){
 if(localAmount<=0.||shadowView)return outside;
 vec3 q=(lightVP*vec4(p,1.)).xyz*.5+.5;
 float radius=length(q.xy-.5-localDrift);
 float w=localAmount*(1.-smoothstep(.27,.43,radius));
 if(w<=0.||abs(q.z-.5)>.49)return outside;
 q.z-=.00021;
 float light=visibility(q);
 // This smaller footprint keeps the shadow of a cabin sharp. Leave room
 // for the shared projection to drift by up to 5% between recentres.
 if(hasMovingShadow&&radius<.255&&light>.001){
  vec3 closeQ=vec3((q.xy-.5)/movingScale+.5,q.z);
  float moving=movingVisibility(closeQ);
  light=mix(min(light,moving),light,smoothstep(.18,.255,radius));
 }
 return mix(outside,light,w);
}
float occlusion(vec3 p){return occlusion(p,1.);}`

// Only fragments writing the shadow map have gl_FragCoord.
export const localLight=shadowVisibility+`
vec4 encodeDepth(){
 // Store 16 bits in three multiples of four. With transparent black
 // behind the caster, a four-sample edge resolves to an exact sum.
 float d=floor(gl_FragCoord.z*65535.+.5);
 return vec4(vec3(floor(d/1024.),mod(floor(d/16.),64.),mod(d,16.))*(4./255.),1.);
}
`

export function sunlight(renderer,scene,camera,uniforms,N=1536){
 const span=232
 const sunCamera=new T.OrthographicCamera(-span,span,span,-span,1,1600)
 const options={minFilter:T.NearestFilter,magFilter:T.NearestFilter}
 const target=new T.WebGLRenderTarget(N,N,options)
 const size=N*movingScale
 // Allocate this buffer only on the first frame with nearby moving geometry.
 const moving=new T.WebGLRenderTarget(size,size,{...options,samples:4,resolveDepthBuffer:false})
 const view=new T.Matrix4(),center=new T.Vector3(),focus=new T.Vector3(),light=new T.Vector3(),drawn=new T.Vector3()
 const mode=uniforms.mode.value
 const extra={eye:{value:camera.position},detailDepth:{value:target.texture},movingDepth:{value:null},
  hasMovingShadow:{value:false},lightVP:{value:view},localAmount:{value:0},shadowView:{value:false},localDrift:{value:new T.Vector2()}}
 Object.assign(uniforms,extra)
 const passes={fixed:0,moving:0}
 let last=-1,previousSpan=span,lastStatic=0
 const right=new T.Vector3(),up=new T.Vector3(),clear=new T.Color()
 function project(extent){
  sunCamera.left=sunCamera.bottom=-extent
  sunCamera.right=sunCamera.top=extent
  sunCamera.updateProjectionMatrix()
  center.copy(focus)
  sunWay(mode,light);drawn.copy(light)
  sunCamera.position.copy(center).addScaledVector(light,800)
  sunCamera.lookAt(center);sunCamera.updateMatrixWorld()
  // Align to absolute light-space texels. The moving map spans 5/8 of
  // this extent with the same centre and depth projection.
  right.setFromMatrixColumn(sunCamera.matrixWorld,0)
  up.setFromMatrixColumn(sunCamera.matrixWorld,1)
  const step=2*extent/N
  for(const axis of [right,up]){
   const at=sunCamera.position.dot(axis)
   sunCamera.position.addScaledVector(axis,Math.round(at/step)*step-at)
  }
  sunCamera.updateMatrixWorld()
  view.multiplyMatrices(sunCamera.projectionMatrix,sunCamera.matrixWorldInverse)
 }
 function update(orbit,passing,clearance,casters,shadowMs=92,refresh=false){
  const range=orbit[3]
  const amount=passing?(1-T.MathUtils.smoothstep(clearance,145,250))*(1-T.MathUtils.smoothstep(camera.position.y,2000,2210)):1-T.MathUtils.smoothstep(range,260,620)
  extra.localAmount.value=amount
  if(!amount){last=-1;extra.hasMovingShadow.value=false;return}
  camera.getWorldDirection(focus).multiplyScalar(Math.min(110,range)).add(camera.position)
  // The sun creeps on during a tour. Redraw once it has moved a quarter degree.
  const turned=sunWay(mode,light).dot(drawn)<.99999
  const extent=!passing&&range<75?76:span
  const now=performance.now(),shift=focus.distanceTo(center)
  const redraw=refresh||turned||last<0||previousSpan!==extent||shift>=extent*.10||
   (shift>extent*.035&&now-lastStatic>=shadowMs)
  extra.hasMovingShadow.value=casters
  if(redraw||casters){
   const prev=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
   renderer.getClearColor(clear)
   // No sampler may refer to a currently attached render target.
   extra.detailDepth.value=null;extra.movingDepth.value=null;extra.shadowView.value=true
   renderer.setClearColor(0,0)
   try{
    if(redraw){
     project(extent)
     sunCamera.layers.set(1)
     renderer.setRenderTarget(target);renderer.render(scene,sunCamera);passes.fixed++
     last=1;previousSpan=extent;lastStatic=now
    }
    if(casters){
     sunCamera.zoom=1/movingScale;sunCamera.updateProjectionMatrix()
     sunCamera.layers.set(movingShadowLayer)
     renderer.setRenderTarget(moving);renderer.render(scene,sunCamera);passes.moving++
    }
   }finally{
    sunCamera.zoom=1
    renderer.setRenderTarget(prev);renderer.setClearColor(clear,alpha)
    extra.shadowView.value=false;extra.detailDepth.value=target.texture
    extra.movingDepth.value=casters?moving.texture:null
   }
  }
  light.copy(focus).applyMatrix4(view);extra.localDrift.value.set(light.x*.5,light.y*.5)
 }
 return {extra,update,passes}
}
