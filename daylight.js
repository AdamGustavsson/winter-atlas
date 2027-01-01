import * as T from 'three'

// Where the sun stands and how bright it is, for the still pictures of the map
// and for a day that passes. The three numbers of "mode" weigh the morning,
// afternoon and alpenglow light, which are also baked into the shadow maps.
// Together they are 1 by day and fall to 0 when the sun is down.
const {min,max}=Math
const S=(x,a,b)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const total='(mode.x+mode.y+mode.z)'
// Low in the east at sunrise, across the south at noon, then into the west.
export const sunAim=`normalize((mode.x*vec3(1.,.74,.34)+mode.y*vec3(-1.,.57,0.)+mode.z*vec3(-1.,.255,.32)+4.*mode.x*mode.y*vec3(0.,-.1,1.))*vec3(1.,mix(.25,1.,min(1.,${total})),1.)+vec3(1e-5,3e-6,0.))`
export const sunUp=`min(1.,${total})`
// The first light of the day is warm.
export const sunTint=`(mix(vec3(.715,.535,.361),vec3(1.13,.554,.298),mode.z)*mix(vec3(1.),vec3(1.35,.72,.42),clamp(4.*mode.x*(1.-${total}),0.,1.)))`
// Nearby snow and airborne powder use the same display-space light.
export const snowIllumination=`
vec2 localUV(vec2 p){return (p+vec2(11000.,11600.))/25600.;}
vec3 snowBeam(){return mix(vec3(.495,.443,.337),vec3(.98,.50,.26),mode.z);}
vec3 snowShade(){return mix(vec3(.36,.455,.592),vec3(.37,.405,.63),mode.z);}
float snowExposure(float light,float facing){return light*smoothstep(-.02,.2,facing);}
`
// Lamps and windows come on as the light goes.
export const lampTime=`max(mode.z,1.-${sunUp})`
export function sunWay(m,out=new T.Vector3()){
 const k=min(1,m.x+m.y+m.z),noon=4*m.x*m.y
 return out.set(m.x-m.y-m.z+1e-5,(.74*m.x+.57*m.y+.255*m.z-.1*noon)*(.25+.75*k)+3e-6,.34*m.x+.32*m.z+noon).normalize()
}
// The light at an hour of the day, 0 to 24.
export function daylight(hour,mode){
 const up=S(hour,6.3,7.9),down=S(hour,18.3,19.3),noon=min(1,max(0,(hour-8.5)/6)),dusk=S(hour,15.6,17.5)
 // A half moon stands in the west until dawn, so that the slopes keep their shape.
 const moon=.4*(1-S(hour,4.3,5.6)+S(hour,19.6,20.6))
 const sun=up*(1-down)
 mode.set(sun*(1-noon),sun*noon*(1-dusk)+moon,sun*noon*dusk)
 return {night:max(1-S(hour,5,7.1),S(hour,18.4,19.9)),dawn:S(hour,4.7,6.2)*(1-S(hour,6.7,7.9)),
  name:hour<4.7||hour>=19.6?'Night':hour<7.9?'Dawn':hour<11.5?'Morning':hour<16.6?'Afternoon':'Alpenglow'}
}

const LAMPS=6,DOTS=64
const screen=`varying vec2 at;void main(){at=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`
const distance=`
uniform highp sampler2D depth;uniform vec2 span;uniform vec4 lens;
float away(vec2 q){return 2.*span.x*span.y/(span.y+span.x-(texture2D(depth,q).r*2.-1.)*(span.y-span.x));}`
// Darkens the finished picture and lights it again where the headlamps point.
// Daylight renders directly to screen except for the portrait lens.
export function nightlight(renderer,camera,houses){
 let target=null
 const offs=new T.Vector3(),turn=new T.Matrix3()
 const uniforms={focusDistance:{value:0},image:{value:null},depth:{value:null},span:{value:new T.Vector2()},lens:{value:new T.Vector4()},turn:{value:turn},
  night:{value:0},dawn:{value:0},moon:{value:new T.Vector3(0,1,0)},count:{value:0},
  lamp:{value:Array.from({length:LAMPS},()=>new T.Vector4())},beam:{value:Array.from({length:LAMPS},()=>new T.Vector3())}}
 const veil=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms,vertexShader:screen,fragmentShader:`
 varying vec2 at;uniform sampler2D image;uniform mat3 turn;uniform float night,dawn;uniform vec3 moon;uniform int count;uniform vec4 lamp[${LAMPS}];uniform vec3 beam[${LAMPS}];${distance}
 vec3 view(vec2 q,float d){return vec3((q*2.-1.)*lens.xy*d,-d);}
 float speck(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.55);}
 vec3 heaven(vec3 d){
  float y=max(0.,d.y),east=.5+.5*dot(normalize(d.xz+1e-4),vec2(.947,.32));
  vec3 c=mix(vec3(.052,.075,.135),vec3(.008,.014,.036),smoothstep(0.,.55,y));
  c+=dawn*(vec3(.98,.40,.14)*exp(-y*11.)*pow(east,3.)+vec3(.42,.27,.38)*exp(-y*4.5)*(.25+.75*east)+vec3(.05,.10,.22)*exp(-y*1.2));
  // Stars on a grid over the six sides of a cube, one in some of the cells.
  vec3 a=abs(d),q=d/max(a.x,max(a.y,a.z));vec3 g=q*70.,cell=floor(g+.5);float r=speck(cell);
  if(r>.955){
   vec3 o=normalize(cell+.6*(vec3(speck(cell+3.),speck(cell+5.),speck(cell+7.))-.5));
   float wide=max(.0009,.8*length(fwidth(d))),m=length(d-o);
   c+=mix(vec3(.75,.86,1.),vec3(1.,.88,.72),speck(cell+9.))*pow(speck(cell+11.),4.)*1.5*(1.-smoothstep(.3*wide,1.5*wide,m))*smoothstep(.0,.2,y)*(1.-.92*dawn);
  }
  float m=dot(d,moon),dark=1.-dawn;
  c+=dark*vec3(.55,.66,.86)*(.10*pow(max(0.,m),60.)+.22*pow(max(0.,m),900.));
  c=mix(c,vec3(.95,.96,.92),dark*smoothstep(.99995,.99997,m));
  return c;
 }
 void main(){
  vec4 seen=texture2D(image,at);float raw=texture2D(depth,at).r,d=away(at);
  vec3 p=view(at,d),dir=turn*normalize(p);
  if(raw>=.9999999){gl_FragColor=vec4(mix(seen.rgb,heaven(dir),night),1.);return;}
  vec3 dim=pow(mix(vec3(.115,.15,.255),vec3(.37,.29,.36),dawn),vec3(night));
  vec3 c=seen.rgb*dim;
  // Snow seen from afar takes up the colour of the sky above it.
  c+=seen.rgb*dawn*night*vec3(.10,.045,.05)*smoothstep(2000.,20000.,d);
  // The slope of the ground from the nearer neighbour on each side, which
  // keeps outlines clean.
  vec2 px=1./vec2(textureSize(depth,0));
  vec3 n=vec3(0.);
  if(d<160.&&count>0){
   vec2 X=vec2(px.x,0.),Y=vec2(0.,px.y);float a=away(at+X),b=away(at-X),e=away(at+Y),f=away(at-Y);
   vec3 dx=abs(a-d)<abs(b-d)?view(at+X,a)-p:p-view(at-X,b),dy=abs(e-d)<abs(f-d)?view(at+Y,e)-p:p-view(at-Y,f);
   n=cross(dx,dy);
  }
  n=length(n)>0.?normalize(n):vec3(0.,0.,1.);if(dot(n,p)>0.)n=-n;
  vec3 glow=vec3(0.);
  if(d<160.)for(int i=0;i<${LAMPS};i++){
   if(i>=count)break;
   vec3 to=p-lamp[i].xyz;float r=length(to);vec3 l=to/max(r,.001);
   float hit=dot(l,beam[i]);if(hit<.5)continue;
   // A bright middle, a soft edge and a little stray light.
   float cone=.12*smoothstep(.5,.75,hit)+.33*smoothstep(.68,.93,hit)+.62*smoothstep(.90,.99,hit);
   float light=lamp[i].w*cone/(1.+r*r/58.)*(.18+.82*max(0.,dot(n,-l)));
   if(light<.004)continue;
   // March back to the lamp for the shadows of people and poles.
   // The wearer's own head and arms, close to the lamp, do not count.
   float reach=min(r-.75,4.2);
   if(reach>.1&&length(lamp[i].xyz)>.6){
    float shade=1.,jitter=.6*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
    for(int j=0;j<44;j++){
     vec3 q=p+n*.06-l*reach*(float(j)+.3+jitter)/44.;if(q.z>-.3)break;
     vec2 s=q.xy/(-q.z*lens.xy)*.5+.5;if(any(lessThan(s,vec2(0.)))||any(greaterThan(s,vec2(1.))))break;
     float gap=-q.z-away(s);shade=min(shade,1.-.85*smoothstep(.05,.12,gap)*(1.-smoothstep(.22,.42,gap)));if(shade<.2)break;
    }
    light*=shade;
   }
   glow+=light*vec3(1.,.95,.86);
  }
  vec3 bare=seen.rgb/vec3(.62,.72,.88);
  c+=(1.-exp(-1.9*glow))*bare*night;
  // Lit windows keep their own light.
  c=mix(c,seen.rgb,(1.-seen.a)*night);
  gl_FragColor=vec4(c,1.);
 }`}))
 veil.frustumCulled=false
 // Small lights: the lamps themselves, and the houses down in the valley.
 const lights=houses.filter((_,i)=>i%2===0),N=DOTS+lights.length,where=new Float32Array(N*3),kind=new Float32Array(N*2)
 lights.forEach((h,i)=>{where.set([h.x,h.top-1.5,h.z],3*(DOTS+i));kind.set([1,(i*.618)%1],2*(DOTS+i))})
 const g=new T.BufferGeometry(),pos=new T.BufferAttribute(where,3).setUsage(T.DynamicDrawUsage),what=new T.BufferAttribute(kind,2).setUsage(T.DynamicDrawUsage)
 g.setAttribute('position',pos);g.setAttribute('kind',what)
 const dots=new T.Points(g,new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,uniforms:{...uniforms,tall:{value:1}},vertexShader:`
 attribute vec2 kind;uniform float night,tall;varying vec4 tone;${distance}
 void main(){
  vec4 p=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;float d=-p.z;bool house=kind.x>.5;
  vec2 q=gl_Position.xy/gl_Position.w*.5+.5;
  bool open=d>.4&&kind.y>0.&&all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))&&away(q)>d-(house?30.+.01*d:.22);
  float power=house?.75*smoothstep(500.,1500.,d)*(.4+.6*kind.y):kind.y/(1.+d*d/9e6);
  tone=vec4(house?mix(vec3(1.,.62,.28),vec3(1.,.84,.62),step(.7,kind.y)):vec3(1.,.96,.88),power*night);
  gl_PointSize=tall*(house?max(.0021,.9/d):max(.0052,.34/d+.004));
  if(!open)gl_Position=vec4(9.,9.,9.,1.);
 }`,fragmentShader:`
 varying vec4 tone;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(tone.rgb,tone.a*(.45*exp(-5.*r*r)*(1.-smoothstep(.7,1.,r))+smoothstep(.34,.1,r)));}`}))
 dots.frustumCulled=false
 const over=new T.Scene(),flat=new T.Camera(),points=new T.Scene();over.add(veil);points.add(dots)
 const size=new T.Vector2(),eyes=new T.Matrix4()
 let staged=false
 function prepare(){
  if(staged||target)return
  staged=true
  // Compile the two lamp passes while daylight is still on screen.
  renderer.compileAsync(over,flat)
  renderer.compileAsync(points,camera)
 }
 // Use the existing depth target only during a close-up. Reject samples
 // in front of the focal plane so the wool, hair and face keep clean edges.
 const portrait=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  depthTest:false,depthWrite:false,uniforms,vertexShader:screen,fragmentShader:`
  varying vec2 at;uniform sampler2D image;uniform float focusDistance;${distance}
  void main(){
   vec3 col=texture2D(image,at).rgb;
   // Keep the head sharp. As the camera pulls back, depth of field
   // grows and distant points spread over fewer pixels.
   float blur=smoothstep(1.14,2.57,away(at)/focusDistance)*min(1.,1.48/focusDistance);
   if(blur>.01){
    vec2 stepUV=vec2(lens.y/lens.x,1.)*.011*blur;
    float weight=1.;
    vec2 arm=vec2(1.,0.);
    for(int i=1;i<=24;i++){
     arm=mat2(-.73737,.67549,-.67549,-.73737)*arm;
     vec2 q=at+stepUV*arm*sqrt(float(i)/24.);
     float w=smoothstep(1.14,1.42,away(q)/focusDistance);
     col+=w*texture2D(image,q).rgb;weight+=w;
    }
    col/=weight;
   }
   vec2 r=at-.5;
   gl_FragColor=vec4(col*(1.-.39*dot(r,r)),1.);
  }`}))
 portrait.frustumCulled=false
 function render(scene,{night,dawn},lamps,moon,samples,close=false){
  if(!(night>0)&&!close){if(target){target.depthTexture.dispose();target.dispose();target=null}renderer.render(scene,camera);return}
  renderer.getDrawingBufferSize(size)
  if(!target){
   target=new T.WebGLRenderTarget(size.x,size.y,{samples,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthTexture:new T.DepthTexture(size.x,size.y,T.UnsignedIntType)})
  }else if(target.width!==size.x||target.height!==size.y)target.setSize(size.x,size.y)
  uniforms.image.value=uniforms.depth.value=null
  renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(null)
  uniforms.image.value=target.texture;uniforms.depth.value=target.depthTexture
  uniforms.span.value.set(camera.near,camera.far)
  const t=Math.tan(camera.fov*Math.PI/360)/camera.zoom;uniforms.lens.value.set(t*camera.aspect,t,0,0)
  if(close&&!(night>0)){
   uniforms.focusDistance.value=camera.focus
   renderer.render(portrait,flat);return
  }
  turn.setFromMatrix4(camera.matrixWorld);uniforms.night.value=night;uniforms.dawn.value=dawn;uniforms.moon.value.copy(moon)
  const on=S(night,.12,.5);eyes.copy(camera.matrixWorld).invert()
  // The nearest lamps light the snow. The rest are only seen.
  const near=lamps.map(l=>[l,Math.hypot(l.x-camera.position.x,l.y-camera.position.y,l.z-camera.position.z)]).sort((a,b)=>a[1]-b[1])
  uniforms.count.value=on?min(LAMPS,near.length):0
  for(let i=0;i<uniforms.count.value;i++){
   const l=near[i][0];offs.set(l.x,l.y,l.z).applyMatrix4(eyes);uniforms.lamp.value[i].set(offs.x,offs.y,offs.z,1.7*on)
   uniforms.beam.value[i].set(Math.sin(l.yaw)*Math.cos(l.dip),Math.sin(l.dip),Math.cos(l.yaw)*Math.cos(l.dip)).transformDirection(eyes)
  }
  for(let i=0;i<DOTS;i++){
   const l=near[i]?.[0];if(!l||l.own){kind[2*i+1]=0;continue}
   where.set([l.x,l.y,l.z],3*i);kind[2*i]=0
   // Brightest for whoever the lamp is pointing at.
   const d=near[i][1],ahead=Math.sin(l.yaw)*(camera.position.x-l.x)+Math.cos(l.yaw)*(camera.position.z-l.z)
   const face=(ahead*Math.cos(l.dip)+(camera.position.y-l.y)*Math.sin(l.dip))/max(d,.1)
   const scatter=S(d,35,80)*.35
   kind[2*i+1]=on*(scatter+(1-scatter)*S(face,.08,.97))
  }
  pos.needsUpdate=what.needsUpdate=true
  dots.material.uniforms.tall.value=size.y
  const auto=renderer.autoClear
  renderer.autoClear=false
  try{renderer.render(over,flat);renderer.render(points,camera)}finally{renderer.autoClear=auto}
 }
 return {render,prepare}
}
