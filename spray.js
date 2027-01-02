import * as T from 'three'
import {sunAim,snowIllumination} from './daylight.js'
import {shadowVisibility} from './shadows.js'
import {day} from './snowDay.js'

const {smoothstep:S,clamp,lerp}=T.MathUtils
// Keep particle sampling independent of the random choices in the route planner.
function generator(seed){
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}

// A seamless density field shared by all the skiers. The red channel holds
// five octaves of billows, the green channel the fine grains at their edges.
let density
function powderTexture(){
 if(density)return density
 const n=256,data=new Uint8Array(n*n*2),field=new Float32Array(n*n)
 const random=generator(873)
 for(let m=8;m<=128;m*=2){
  const grid=Float32Array.from({length:m*m},()=>random()-.5)
  const at=(x,y)=>grid[(x%m)+m*(y%m)]
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const u=x*m/n,v=y*m/n,i=u|0,j=v|0,f=S(u-i,0,1),g=S(v-j,0,1)
   field[x+y*n]+=lerp(lerp(at(i,j),at(i+1,j),f),lerp(at(i,j+1),at(i+1,j+1),f),g)*(8/m)**.64
  }
 }
 for(let i=0;i<field.length;i++){
  data[2*i]=clamp(128+field[i]*180,0,255)
  data[2*i+1]=random()*256
 }
 density=new T.DataTexture(data,n,n,T.RGFormat)
 density.wrapS=density.wrapT=T.RepeatWrapping
 density.magFilter=T.LinearFilter;density.minFilter=T.LinearMipmapLinearFilter
 density.generateMipmaps=true;density.needsUpdate=true
 return density
}

// Positions are evaluated from the instant each grain left the ski. Integrate
// linear drag and gravity analytically so low frame rates don't shorten arcs.
// slope.xy gives the downhill gradient at launch, slope.z the surface height.
const vertexShader=`
uniform float clock;
uniform float snowWind;
uniform vec3 mode;
uniform sampler2D sunMap;
${snowIllumination}
${shadowVisibility}
attribute vec4 origin,velocity,slope,shape;
varying vec2 p;
varying vec3 state;
varying vec3 light;
void main(){
 float t=clock-origin.w,age=t/max(.001,velocity.w);
 if(t<0.||age>=1.||velocity.w<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
 float drag=shape.x,seed=shape.y,radius=shape.z;
 float decay=exp(-drag*t),travel=(1.-decay)/drag;
 vec3 sun=${sunAim};
 vec3 world=origin.xyz+velocity.xyz*travel;
 #ifdef CHIPS
  world.y-=9.81*(t-travel)/drag;
 #else
  // Fine crystals decelerate rapidly, roll in the wake and settle slowly.
  float curl=seed*43.+t*5.;
  world+=vec3(.69+.26*cos(curl),-1.08+.18*sin(curl),-.48+.27*sin(curl))*(t-travel);
  // Fine snow joins the same crosswind as the falling flakes after
  // shedding its initial momentum. Heavy fragments stay ballistic.
  world.xz+=vec2(.832,-.555)*snowWind*(t-travel);
  radius*=1.+3.15*t;
 #endif
 float h=world.y-slope.z+dot(world.xz-origin.xz,slope.xy);
 float opacity=shape.w*smoothstep(0.,.024,t)*(1.-smoothstep(.09,.96,age));
 // Sample the moving cloud before billboard expansion or projection.
 // A trail straddling a shadow edge should keep two different exposures.
 vec3 normal=normalize(vec3(slope.x,1.,slope.y));
 float direct=dot(mode,textureLod(sunMap,localUV(world.xz),0.).rgb);
 float lamp=snowExposure(direct,dot(normal,sun));
 if(lamp>.001)lamp*=occlusion(world+vec3(0.,max(.0,.20-h),0.));
 p=position.xy*2.;
 #ifndef CHIPS
  opacity*=smoothstep(-radius*.6,.035,h);
 #endif
 #ifdef SHADOW
  float rise=sun.y+dot(sun.xz,slope.xy);
  float ray=max(0.,h)/max(.18,rise);
  vec2 offset=vec2(p.x,-p.y)*radius*(1.17+.54*ray)-sun.xz*ray;
  world+=vec3(offset.x,.02-h-dot(offset,slope.xy),offset.y);
  opacity*=lamp*.067*smoothstep(.04,.28,rise)*(1.-smoothstep(.2,2.,ray));
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 #else
  vec4 q=viewMatrix*vec4(world,1.);
  if(q.z>-.55){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 dir=normalize(world-cameraPosition);
  // Scattered skylight lifts the plume a little above the blue snow bed.
  // Reserve warm rims, facet flashes and cast shadows for direct sun.
  float through=pow(max(0.,dot(dir,sun)),4.);
  vec3 sky=snowShade()+vec3(.095,.085,.065);
  // Fine, exposed crystals catch more skylight than packed snow.
  light=sky*(1.+slope.w)+snowBeam()*lamp*(1.+.14*through);
  opacity*=smoothstep(.55,1.35,-q.z);
  #ifdef CHIPS
   opacity*=smoothstep(-.012,.025,h);
   vec3 speed=mat3(viewMatrix)*(velocity.xyz*decay-vec3(0.,9.81*travel,0.));
   vec2 drift=speed.xy-speed.z*q.xy/min(-.1,q.z);
   vec2 axis=normalize(drift+vec2(.0001));
   // Short exposure streaks with a small minimum footprint at chase distance.
   float r=max(radius,-q.z*.00135);
   q.xy+=axis*p.x*(r+.0014*length(drift))+vec2(-axis.y,axis.x)*p.y*r;
   opacity*=min(1.,1.35*radius/r);
   float spin=79.*seed+t*(17.+seed*21.);
   float facet=pow(max(0.,sin(spin)),12.);
   // Turn the tumbling face through the light independently of its streak.
   vec2 s=(mat3(viewMatrix)*sun).xy;
   light*=1.+lamp*.19*dot(s,axis*p.x+vec2(-axis.y,axis.x)*p.y)*cos(spin);
   light*=.77+.28*seed+lamp*.54*facet;
  #else
   // Stretch fresh powder into a sheet along its projected motion.
   opacity*=smoothstep(.72,3.55,-q.z);
   vec3 speed=mat3(viewMatrix)*velocity.xyz;
   vec2 axis=normalize(speed.xy-speed.z*q.xy/min(-.1,q.z)+vec2(.0001));
   float shear=decay*(.36+.54*seed);
   q.xy+=radius*(p+shear*dot(axis,p)*axis);
   opacity*=.41+.59*decay;
   vec3 s=mat3(viewMatrix)*sun;
   light*=.84+.16*smoothstep(.03,.46,h)+.14*dot(p,s.xy)*lamp;
  #endif
  gl_Position=projectionMatrix*q;
 #endif
 state=vec3(opacity,seed,t);
}`
const fragmentShader=`
uniform sampler2D powder;
varying vec2 p;
varying vec3 state;
varying vec3 light;
void main(){
 float r=dot(p,p),seed=state.y,t=state.z;
 #ifdef SHADOW
  gl_FragColor=vec4(.23,.29,.39,state.x*(1.-smoothstep(.02,1.,r)));
 #elif defined(CHIPS)
  vec2 q=vec2(p.x+(.84*seed-.42)*p.y,p.y);
  float d=mix(length(q),abs(q.x)+abs(q.y),.28+.5*seed)+.105*sin(6.*p.x+12.*seed)*cos(8.*p.y);
  gl_FragColor=vec4(light*(1.-.06*p.y),state.x*(1.-smoothstep(.34,1.,d)));
 #else
  // Advect two scales past each other as the cloud expands. Mipmaps keep
  // subpixel detail stable during playback and camera changes.
  vec2 uv=vec2(seed,fract(seed*43.))+.225*p;
  vec2 a=texture2D(powder,uv+vec2(.04,-.08)*t).rg;
  vec2 b=texture2D(powder,uv*2.21+vec2(-.10,.05)*t).rg;
  float billow=.63*a.r+.37*b.r;
  float depth=1.-1.55*r+2.55*(billow-.5);
  float mass=smoothstep(.0,1.3,depth)*(1.-smoothstep(.2,1.,r));
  float flecks=(a.g-.5)*1.26+(b.g-.5)*.51;
  float alpha=state.x*mass*max(.0,.43+billow+flecks);
  vec3 c=light*(1.17-.31*billow+.14*flecks+.095*(1.-mass));
  gl_FragColor=vec4(c,alpha);
 #endif
}`

// Fixed rings. Only new launches need uploading. The shadow reuses the
// powder instances and projects them back along the sun onto the slope.
function layer(scene,uniforms,count,chips){
 const quad=new T.PlaneGeometry(),geometry=new T.InstancedBufferGeometry()
 geometry.setIndex(quad.index);geometry.setAttribute('position',quad.attributes.position)
 const attr=()=>new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage)
 const origin=attr(),velocity=attr(),slope=attr(),shape=attr()
 for(const [key,a] of Object.entries({origin,velocity,slope,shape}))geometry.setAttribute(key,a)
 function draw(name,defines,order){
  const m=new T.Mesh(geometry,new T.ShaderMaterial({defines,uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false}))
  m.name=name;m.renderOrder=order;m.frustumCulled=false;m.visible=false;scene.add(m)
  return m
 }
 const snow=draw(chips?'Snow fragments':'Powder',chips?{CHIPS:1}:{},chips?27:26)
 const shadow=chips?null:draw('Powder shadow',{SHADOW:1},22)
 let next=0,end=0,uploaded=0
 geometry.instanceCount=0
 function launch(time,x,y,z,vx,vy,vz,gx,gz,life,drag,seed,radius,opacity,sky=0){
  const i=next++%count
  origin.setXYZW(i,x,y,z,time)
  velocity.setXYZW(i,vx,vy,vz,life)
  slope.setXYZW(i,gx,gz,y-.025,sky)
  shape.setXYZW(i,drag,seed,radius,opacity)
  end=Math.max(end,time+life)
 }
 function update(time){
  if(time>=end){next=uploaded=end=0}
  geometry.instanceCount=Math.min(next,count)
  snow.visible=next>0
  if(shadow)shadow.visible=snow.visible
  if(next===uploaded)return
  const start=uploaded%count,n=Math.min(count,next-uploaded)
  for(const a of [origin,velocity,slope,shape]){
   a.addUpdateRange(start*4,Math.min(n,count-start)*4)
   if(start+n>count)a.addUpdateRange(0,(start+n-count)*4)
   a.needsUpdate=true
  }
  uploaded=next
 }
 return {launch,update}
}

export function snowSpray(scene,u,grooming=()=>1){
 const clock={value:0},snowWind={value:0},uniforms={...u,clock,snowWind,powder:{value:powderTexture()}}
 const mist=layer(scene,uniforms,960,false),ice=layer(scene,uniforms,3072,true)
 let previous=null,debt=0,random=generator(173)
 function reset(){
  previous=null;debt=0;random=generator(173);clock.value=0
  mist.update(Infinity);ice.update(Infinity)
 }
 function update(dt,root,stance,F,L,fall,cross,lean,brake,impact,contact,transfer=0){
  const last=previous
  // The grooming grid is two metres across. Blend each edge over the
  // last metre of travel, but sample the landing surface immediately.
  const blend=last?.contact?1-Math.exp(-root.distanceTo(last.root)):1
  const loose={}
  if(contact)for(const k of [-1,1]){
   const {foot}=stance[k]
   const depth=1-grooming(root.x+foot.x,root.z+foot.z)
   loose[k]=lerp(last?.loose[k]??depth,depth,blend)
  }
  previous={root,stance,contact,loose}
  if(!last||dt<=0)return
  clock.value+=dt
  const dx=root.x-last.root.x,dz=root.z-last.root.z,go=Math.hypot(dx,dz)/dt
  const pace=S(go,1,7),load=S(Math.abs(lean),.07,.59)
  const stop=clamp(brake,0,1)*pace,hit=impact**2*pace
  const carve=load*(1-stop)*S(go,2,12)
  // A light tail wash even on flat skis. Strong compression throws snow
  // from both skis, a carve favours the weighted outside foot.
  const depth=contact?(loose[1]+loose[-1])*.5:0
  const fresh=S(day.cm,0,45)*pace
  snowWind.value=.49*day.wind
  const extra=depth*(155*S(go,1.5,11)+145*carve+85*stop+150*hit)
  const rate=contact?45*S(go,4,14)+335*carve+410*stop+710*hit+extra:0
  const acrossX=dz/Math.max(.001,go*dt),acrossZ=-dx/Math.max(.001,go*dt)
  const gx=F.x*fall+L.x*cross,gz=F.z*fall+L.z*cross
  const amount=dt*rate
  debt+=amount
  while(debt>=1){
   debt--
   const t=dt*debt/amount,time=clock.value-t
   const burst=random()*(carve+stop+hit)
   const landing=burst<hit,skid=!landing&&burst<hit+stop
   const side=random()<.5?1:-1
   const k=landing||skid||random()>.5+.44*load?side:(Math.sign(lean)||side)
   // Don't interpolate from a tucked or spinning ski on the first
   // frame of a landing. All new snow must come off the ground.
   const a=stance[k],b=last.stance[k],f=last.contact?t/dt:0
   const d=skid||landing?random()*1.55-.76:clamp(-.77+(.85+.69*loose[k])*random()**2+.23*transfer,-.78,.84)
   const x=root.x-dx*f+lerp(a.foot.x+d*a.along.x,b.foot.x+d*b.along.x,f)+.046*k*L.x
   const z=root.z-dz*f+lerp(a.foot.z+d*a.along.z,b.foot.z+d*b.along.z,f)+.046*k*L.z
   const y=lerp(root.y+a.foot.y+d*a.along.y,last.root.y+b.foot.y+d*b.along.y,f)+.025
   // Tips displace loose snow even on a straight glide. Edge pressure
   // throws it higher and farther, with more fine powder than chunks.
   const powder=loose[k]*pace
   const force=skid?stop:landing?impact:carve
   const pulse=1+.14*Math.sin(23*time+3*d)+.09*Math.sin(49*time)
   const jet=(.38+.62*random())*pulse*(1-.14*transfer)
   // The shovels push up a low bow wave. On edge the outside ski
   // redirects it into a taller sheet. Reuse the same number of
   // particles and change the displaced volume per launch.
   const bank=fresh*powder*(.4+.6*force)*(.72+.28*S(d,-.68,.7))*(skid?.8:1)
   const spread=(skid?3.7:landing?6.4:1+5.9*carve)*jet*(1+.21*powder)+(1.45*powder+bank)*jet
   const lift=(.48+force*(skid?4.65:landing?4.7:3.72)+powder*(1.55+.72*force)+3.5*bank)*(.26+.84*random())*jet
   // A check pushes a low bow wave along the path of travel. Snow does
   // not overtake the skier at almost double the skier's own speed.
   const carry=skid?.59+.58*random():landing?.54+.35*random():.15+.36*random()
   const vx=dx/dt*carry+spread*(skid?acrossX*side:L.x*k)
   const vz=dz/dt*carry+spread*(skid?acrossZ*side:L.z*k)
   const vy=lift-vx*gx-vz*gz
   const fine=random()
   mist.launch(time,x,y,z,vx,vy,vz,gx,gz,.48+.68*fine+.20*force+.16*powder,1.58+1.61*fine,random(),
    (.043+.071*random())*(.68+(skid?.72:1.04)*force+.28*powder+1.6*bank),.34+.17*force+.12*force*powder+.26*bank,.09*bank)
   // Each tuft starts with a small family of grains. Chunks travel farther
   // through the air, fine dust opens up around the foot of the fan.
   const n=2+Math.floor(5*force+random())
   for(let j=0;j<n;j++){
    const size=random()**3,w=.72+.59*random()
    const u=vx*w+(random()-.5)*1.9,v=vz*w+(random()-.5)*1.9
    const up=lift*(.72+.65*random())+.72*random()
    ice.launch(time,x,y,z,u,up-u*gx-v*gz,v,gx,gz,.18+up*.18,.58+1.33*(1-size),random(),.004+.016*size,.99)
   }
  }
  mist.update(clock.value);ice.update(clock.value)
 }
 return {reset,update}
}

// The two short jets share the normal snow shaders. Use a film clock and
// fixed launches so a paused replay always shows the same grains in flight.
export function tailSpray(scene,u){
 const clock={value:0},uniforms={...u,clock,snowWind:{value:0},powder:{value:powderTexture()}}
 const mist=layer(scene,uniforms,96,false),ice=layer(scene,uniforms,384,true)
 let active
 return (tap,strike)=>{
  const {age,time,contactScale}=tap??{}
  if(active!==undefined&&(time!==active||age<-.024||age>1.2)){
   mist.update(Infinity);ice.update(Infinity);active=undefined
  }
  if(!tap||age<-.024||age>1.2)return
  if(active===undefined){
   const random=generator(874)
   for(const dt of [-.024,-.008,.008,.024])
   for(const {s,x,y,z,X,Z,gx,gz} of strike(time+dt*contactScale))for(let i=0;i<60;i++){
    const chip=i>=12,side=s*(.8+random()*5),carry=10+random()*11
    const vx=X*carry+Z*side,vz=Z*carry-X*side
    const vy=2+random()*5-.85*(gx*vx+gz*vz)
    const size=random()**2
    const jet=chip?ice:mist
    jet.launch(dt*contactScale,x,y+.025,z,vx,vy,vz,gx,gz,
     .4+.68*random(),chip?.65+random():2.45,random(),chip?.007+.014*size:.082+.13*size,
     chip?.94:.47,chip?.12+.25*random():.08)
   }
   // Keep the buffers intact for backwards seeks within this shot.
   mist.update(0);ice.update(0)
   active=time
  }
  clock.value=age
 }
}
