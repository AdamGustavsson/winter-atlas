import * as T from 'three'
import {v,mesh} from './rescueModel.js'

const {sin,cos,abs,PI}=Math,{smoothstep:S}=T.MathUtils
export const breakTime=4.8
export function approachZ(t){
 const lead=breakTime-t
 return -.45-(lead>1.6?5.36+(lead-1.6)*4.8:lead*(1.9+.90625*lead))
}
function lip(x){
 const worn=S(abs(x),1.8,2.4)
 return 1.53+(.085*sin(3*x)+.047*sin(12*x))*(1-worn)
  +worn*(.09*sin(1.1*x)+.035*cos(2.3*x+.6*sin(1.5*x)))+.4*sin(.67*x)*S(abs(x),shoulder,6)
}
// Interpolate the actual snow mesh along the near edge of the opening.
export function rimZ(x){
 const i=Math.floor(x/.15)
 return -T.MathUtils.lerp(lip(.15*i),lip(.15*(i+1)),x/.15-i)
}
function bend(x){
 return 4.2*S(abs(x),shoulder,8)*Math.sign(x)
}
// A gentle run-in blends into the level snow around the bridge. Use
// this same surface and tangent for the skis, even on the first frame.
export function runIn(z){
 const distance=Math.max(0,-z-7)
 return {height:.0021*distance**2,pitch:Math.atan(.0042*distance)}
}
// A wind-carved recess at either end of the bridge. Measure the cap
// and both banks from the same curved lip so the drift wraps the corner.
const shoulder=3.75,innerEdge=1.95
function radius(side,t){
 return 1.14+.15*side+.26*t+.105*sin(4*t+side)+.035*sin(9*t-2*side)
}
function snow(x,z){
 const a=abs(x),d=Math.hypot(x,z),t=z/lip(x)
 const rim=Math.hypot(Math.max(0,shoulder-a)/radius(Math.sign(x),T.MathUtils.clamp(t,-1,1)),t)
 const inset=(rim-1)*1.5
 const flow=z+.29*x+.28*sin(.85*x+.46*z)+.12*sin(1.86*z-.38*x)
 const drift=S(a,innerEdge,2.48)*(1-S(inset,1.1,3.8))
 const crest=.17+.055*sin(1.85*x-.9*z)+.044*cos(3.2*flow)
 const roll=crest*Math.exp(-((inset-.39)**2)/.53)-.28*(1-S(inset,-.12,.42))
 const rough=.008*sin(x*3+z)*sin(z*1.6)*S(abs(z),1.7,3)
  +drift*(roll+.024*sin(flow*6+.83*sin(x*2.7))+.011*cos(12*flow+.71*x))
  +S(a,2.7,8)*(.19*sin(x+.6*z+.65*cos(flow))+.11*cos(2.5*x-z*.3+.58*sin(.64*z)))
  +S(d,10,52)*(1.6*sin(.21*x+.05*z)+.88*cos(.42*x+.18*z+.47*sin(.35*z))+.34*sin(x*.95-z*.22+.92*cos(.52*flow)))
  +S(d,20,110)*(.075*d+3*sin(.07*x+.13*z))
 const trail=(1-S(a,.45,3.8))*S(z,-34,-24)*(1-S(z,-3,-1.7))
 return T.MathUtils.lerp(rough,runIn(z).height,trail)
}
function geometry(pos,ix){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setIndex(ix);g.computeVertexNormals()
 return g
}
function grid(scene,m,w,h,point,flip){
 const pos=[],ix=[]
 for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
  pos.push(...point(i,j))
  const a=j*(w+1)+i
  if(j<h&&i<w)ix.push(a,a+w+1,a+1,a+1,a+w+1,a+w+2)
 }
 const b=mesh(scene,geometry(pos,flip?ix.reverse():ix),m)
 b.castShadow=false
 return b
}
// One tile of stress fractures with tapered branches and pockets of air.
// The two channels can be lit independently at different depths in the ice.
function inclusions(){
 const n=1024,data=new Uint8Array(n*n*2)
 let state=57434
 const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 function dab(x,y,r,value,channel){
  for(let j=Math.floor(y-r);j<=y+r+1;j++)for(let i=Math.floor(x-r);i<=x+r+1;i++){
   const k=2*((i&(n-1))+(j&(n-1))*n)+channel
   const coverage=Math.min(1,r+.5-Math.hypot(i-x,j-y))
   if(coverage>0)data[k]=Math.max(data[k],255*value*coverage)
  }
 }
 function split(x,y,angle,length,width,order){
  let a=angle
  for(let d=0;d<length;d++){
   const fade=Math.sin(PI*(.03+.94*d/length))**.45
   dab(x,y,width*fade,fade,0)
   if(order&&rand()<.012)split(x,y,a+(rand()<.5?1:-1)*(.33+.9*rand()),length*(.12+.32*rand()),width*.54,order-1)
   if(rand()<.062)a=angle+(rand()-.5)*.88
   x+=cos(a)+(rand()-.5)*.53;y+=sin(a)+(rand()-.5)*.53
  }
 }
 for(let i=0;i<25;i++)split(rand()*n,rand()*n,rand()*PI,90+rand()*520,.64+rand()*1.41,2)
 for(let i=0;i<95;i++){
  const x=rand()*n,y=rand()*n,a=rand()*PI
  for(let j=0;j<110;j++){
   const u=(rand()-.5)*155,w=(rand()-.5)*rand()*50
   dab(x+u*cos(a)-w*sin(a),y+u*sin(a)+w*cos(a),.28+rand()**5*1.25,rand(),1)
  }
 }
 const tex=new T.DataTexture(data,n,n,T.RGFormat)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
 tex.generateMipmaps=true;tex.needsUpdate=true
 return tex
}
function surface(grain,time,contacts){
 const mat=new T.MeshStandardMaterial({roughness:.79,side:T.DoubleSide})
 const detail=inclusions()
 mat.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain};shader.uniforms.approach=time
  shader.uniforms.inclusions={value:detail}
  shader.uniforms.contacts={value:contacts}
  shader.vertexShader='varying vec3 crustPoint; varying vec3 site; varying vec2 icePlane;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n site=(modelMatrix*vec4(position,1.)).xyz; crustPoint=position+vec3(uv.x,0.,uv.y); icePlane=site.xy+vec2(site.z*.087,site.z*.095)+uv;')
  shader.fragmentShader='varying vec3 crustPoint; varying vec3 site; varying vec2 icePlane; uniform sampler2D grain, inclusions; uniform float approach; uniform vec3 contacts[5];\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   float depth=max(0.,-site.y);
   #ifdef SNOW_CAP
    vec2 p=crustPoint.xz;
   #else
    vec2 p=site.xz;
   #endif
   // Streamers of wind-packed snow bend around the raised shoulders.
   vec2 sweep=vec2(p.x-.28*p.y,p.y+.28*p.x);
   sweep.y+=.21*sin(.83*p.x+.47*p.y)+.11*sin(1.9*p.y-.37*p.x);
   vec3 drift=texture2D(grain,sweep*vec2(.028,.116)).rgb-.5;
   vec3 wind=texture2D(grain,sweep*vec2(.066,.32)+.018*drift.bg).rgb-.5;
   vec3 grain2=texture2D(grain,p*.57+wind.xy*.02).rgb-.5;
   float light=.89+.19*wind.g+.14*wind.r+.12*grain2.g+.09*grain2.r+.12*drift.b+.13*drift.g;
   float z=min(-.3,approach);
   float ski=abs(abs(p.x)-.155);
   float grooves=(.26*exp(-ski*ski*1250.)-.1*exp(-pow(abs(ski-.064)*34.,2.)))*(1.-smoothstep(z-.12,z+.12,p.y));
   grooves*=1.-smoothstep(-2.,-.3,p.y);
   // The blue skylight already cools shaded snow. Keep the sunlit
   // crust close to neutral, including the breakaway bridge slabs.
   vec3 frost=vec3(.952,.966,.98)*(light-grooves);
   // Broad wind deposits break up the bright rim against the massif.
   frost*=1.-smoothstep(20.,95.,length(p))*(.043+.078*drift.b);
   vec2 wall=icePlane;
   vec3 folds=texture2D(grain,wall*.017,2.7).rgb-.5;
   vec2 warped=wall+vec2(.08*sin(wall.y*1.5),.13*sin(wall.x*1.8)+wall.x*.14)+folds.gb*.093;
   vec3 pockets=texture2D(grain,warped*vec2(.045,.03),1.9).rgb-.5;
   vec3 layers=texture2D(grain,warped*vec2(.023,.16)+pockets.gb*.004).rgb-.5;
   float cloud=smoothstep(-.28,.35,folds.b+.57*pockets.g+.15*layers.b);
   float milk=smoothstep(.075,.52,pockets.b+.4*layers.g+.55*folds.g);
   float deep=smoothstep(.2,8.5,depth);
   vec3 clearIce=mix(vec3(.057,.34,.54),vec3(.003,.052,.13),deep);
   vec3 blueIce=mix(vec3(.36,.88,.94),vec3(.013,.29,.41),deep);
   vec3 ice=mix(clearIce,blueIce,cloud);
   ice=mix(ice,vec3(.62,.95,1.)*(1.-deep*.63),milk*.6);
   vec2 uvIce=wall*.163+folds.gb*.003;
   vec2 flaws=texture2D(inclusions,uvIce).rg;
   vec2 buried=texture2D(inclusions,wall.yx*.273+pockets.bg*.004+.31).rg;
   float fissure=flaws.r*(.58+.42*cloud)+buried.r*.34;
   float bubbles=flaws.g+buried.g*.49;
   ice*=1.-.61*texture2D(inclusions,uvIce+vec2(.002,-.001)).r;
   ice+=vec3(.59,.9,1.)*(.69*fissure+.6*bubbles+.083*layers.g)*(1.-deep*.51);
   float face=smoothstep(.14,.86,depth+layers.b*.4);
   float transmission=1.-.97*smoothstep(8.,15.,depth);
   diffuseColor.rgb=mix(frost,max(ice*transmission,vec3(.003,.014,.032)),face);
   #ifdef SNOW_CAP
    // Keep the snow and ski grooves attached to a moving slab. Fresh
    // fracture faces darken towards the denser underside, then into shade.
    float crust=smoothstep(.0,.32,-crustPoint.y+.045*grain2.g);
    vec3 packed=mix(frost,vec3(.39,.61,.78)*light,crust);
    diffuseColor.rgb=packed*mix(vec3(1.),vec3(.13,.31,.44),smoothstep(.0,6.8,depth));
    face=0.;
   #else
   if(depth>7.){
    // Broader contact shadow from the prone skier. Fade as the head rises.
    vec3 heels=(contacts[0]+contacts[1])*.5;
    vec3 axis=contacts[4]-heels;
    float along=clamp(dot(site-heels,axis)/max(.001,dot(axis,axis)),.0,1.);
    vec2 gap=site.xz-(heels+axis*along).xz;
    float shade=exp(-dot(gap,gap)*11.)*(1.-smoothstep(.42,1.04,contacts[4].y-site.y));
    diffuseColor.rgb*=1.-.77*shade;
    for(int i=0;i<4;i++){
     vec3 offset=(site-contacts[i])*vec3(1.,1.4,1.);
     float d=dot(offset,offset);
     diffuseColor.rgb*=1.-.62*exp(-53.*d)-.23*exp(-6.*d);
    }
   }
   #endif
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=mix(roughnessFactor,.32+.29*milk+.11*cloud,face);
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec3 ripple=vec3(pockets.g+layers.b,folds.b+pockets.b,layers.g);
   normal=normalize(normal+mat3(viewMatrix)*ripple*(.28-.12*milk)*face);
   float glint=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);
   totalEmissiveRadiance+=face*transmission*vec3(.16,.61,.85)*(.15*glint+.069*fissure+.044*cloud*cloud);
  `)
 }
 return mat
}
// The rotor jet spreads at the surface and curls upward at the outer
// edge. A slow, rolling sheet carries much faster streaks of spindrift.
// Derive each particle from film time so scrubbing never resets a plume.
function rotorWash(scene,grain,rand){
 const uniforms={grain:{value:grain},clock:{value:0},hub:{value:v()},strength:{value:0}}
 function layer(fine,count){
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
  g.instanceCount=count
  g.setAttribute('seed',new T.InstancedBufferAttribute(Float32Array.from({length:count*4},rand),4))
  const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms,defines:fine?{FLAKES:1}:{},
   vertexShader:`
    attribute vec4 seed;
    uniform vec3 hub;
    uniform float clock,strength;
    varying float alpha;
    varying vec2 local,flow;
    void main(){
     #ifdef FLAKES
      float speed=.59+.43*seed.w;
     #else
      float speed=.33+.24*seed.w;
     #endif
     // Fine powder caught in the outer vortex rises back towards
     // the disk. Its arc is slower than the outgoing surface blast.
     float lift=smoothstep(.71,.99,seed.z);
     float u=fract(seed.y+clock*speed*(1.-.56*lift));
     float phase=6.283185*seed.x;
     float a=phase+.31*u+.07*sin(3.*clock+phase*4.+u*4.);
     float r=1.35+u*(11.+6.*seed.w);
     float curl=sin(3.141593*u);
     float gust=.5+.5*sin(5.*phase-1.8*clock+4.*u);
     float h=seed.z*seed.z*(.6+3.9*u+1.6*gust);
     float y=.08+curl*(.26+h)+u*seed.z;
     float arc=2.57*u;
     float altitude=10.+3.*seed.w;
     y+=lift*altitude*pow(sin(arc*.79),2.);
     r=mix(r,(6.4+3.1*seed.w)*sin(arc)+1.35,lift);
     vec3 dir=vec3(cos(a),0.,sin(a));
     vec3 centre=hub+dir*r+vec3(3.4*u*u,y,1.3*u*u);
     vec4 eye=modelViewMatrix*vec4(centre,1.);
     local=position.xy*2.;
     flow=seed.xz+local*vec2(.16,.091)+vec2(-.18*u,-.09*u);
     alpha=strength*smoothstep(0.,.19,u)*(1.-smoothstep(.59,1.,u));
     #ifdef FLAKES
      vec3 velocity=dir+vec3(.39*u,.22*seed.z*cos(4.*u)+.09*sin(phase*7.+clock*4.),.12*u);
      velocity+=lift*(dir*(1.34*cos(arc)-1.)+vec3(0.,1.4*sin(1.58*arc),0.));
      vec2 axis=(mat3(modelViewMatrix)*velocity).xy;
      float len=length(axis);
      axis/=max(.001,len);
      vec2 size=vec2(.022+.111*len,.009+.019*seed.z)*(.53+.63*seed.w);
      eye.xy+=mat2(axis,vec2(-axis.y,axis.x))*position.xy*size;
      alpha*=.87*smoothstep(.55,1.65,-eye.z);
     #else
      vec2 size=vec2(2.7+3.9*u,1.1+u*2.7)*(.72+.42*seed.w);
      eye.xy+=position.xy*size;
      alpha*=(.24+.44*gust)*(1.-.55*lift)*smoothstep(1.,4.8,-eye.z);
     #endif
     gl_Position=projectionMatrix*eye;
    }
   `,
   fragmentShader:`
    uniform sampler2D grain;
    varying float alpha;
    varying vec2 local,flow;
    void main(){
     float d=dot(local,local);
     #ifdef FLAKES
      gl_FragColor=vec4(.94,.985,1.,alpha*(1.-smoothstep(.08,1.,d)));
     #else
      vec3 wind=texture2D(grain,flow).rgb-.5;
      float veil=texture2D(grain,flow*2.1+wind.bg*.074).b;
      float density=smoothstep(.14,.81,veil+.73*wind.g+.48*wind.b);
      vec3 tint=mix(vec3(.58,.73,.92),vec3(1.),smoothstep(-.72,.47,local.y+wind.g));
      gl_FragColor=vec4(tint,alpha*density*pow(max(0.,1.-d),2.));
     #endif
     #include <colorspace_fragment>
    }
   `
  })
  const plume=new T.Mesh(g,mat)
  plume.name=fine?'Spindrift':'Powder veil'
  plume.frustumCulled=false
  scene.add(plume)
  return plume
 }
 const mist=layer(false,260),flakes=layer(true,5200)
 return (t,air)=>{
  const wash=(1-S(air.y,12,22))*(1-S(Math.hypot(air.x,air.z),9,26))
  mist.visible=flakes.visible=wash>.001&&t<68
  uniforms.clock.value=t
  uniforms.strength.value=wash
  uniforms.hub.value.set(air.x,0,air.z)
 }
}
// The surface rim and the outer vertices of the bridge use the same samples.
// Each slab has a ragged underside and a separate centre of mass.
export function iceField(scene,grain,boots=[],head){
 const contacts=Array.from({length:5},()=>v(0,20,0))
 const time={value:0},m=surface(grain,time,contacts)
 let seed=835
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(const s of [-1,1]){
  const X=i=>{
   const a=i-112
   return a*.15+Math.sign(a)*.021*Math.max(0,abs(a)-42)**2
  }
  grid(scene,m,224,104,(i,j)=>{
   const x=X(i),z=s*(lip(x)+j*.134+.015*Math.max(0,j-14)**2)
   return [x,snow(x,z),z+bend(x)]
  },s<0)
  grid(scene,m,224,54,(i,j)=>{
   const x=X(i),d=.085*j+.005*j*j
   const z=bend(x)+s*(lip(x)+S(d,0,1.3)*(.29+1.57*S(d,1,3.8)*S(4-abs(x),0,2)+.27*sin(x*2+.56*d)+.18*cos(x*3.58-d*.21)+.12*sin(8*x+d*.83)+.115*rand())+.12*sin(4*d))
   return [x,snow(x,s*lip(x))-d,z]
  },s<0)
 }
 const shelf=grid(scene,m,240,44,(i,j)=>{
  const x=(i-120)*.17+Math.sign(i-120)*.019*Math.max(0,abs(i-120)-41)**2,z=(j-22)*.21
  return [x,-8.22+.33*sin(2*x+z)*S(abs(x),1.1,3)+.032*rand()-.18*z*z*S(abs(z),.82,1.5)-5*S(abs(x),1.5,6),z+bend(x)]
 },false)
 // Project onto the ledge from above so the texture stays sharp underfoot.
 const pos=shelf.geometry.attributes.position,uv=[]
 for(let i=0;i<pos.count;i++)uv.push(0,pos.getZ(i)-pos.getY(i))
 shelf.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 // The margins stay attached. Trace four irregular tears from bank to
 // bank and share their exact vertices so the unbroken cap is seamless.
 const slabs=[]
 const cap=m.clone()
 cap.defines={...m.defines,SNOW_CAP:1}
 cap.onBeforeCompile=m.onBeforeCompile
 const seams=[
  Array(7).fill(-13),
  [-11,-9.6,-10.4,-9.3,-11.2,-10.8,-12],
  [-9,-7.2,-6.9,-4.1,-4.5,-2.6,-1],
  [-2,-.81,.23,-.33,2.4,3.8,6],
  [10,9.3,11.4,10.8,9.1,10.2,9],
  Array(7).fill(13)
 ].map(line=>Array.from({length:37},(_,j)=>{
  const i=Math.min(5,Math.floor(j/6))
  const x=.15*T.MathUtils.lerp(line[i],line[i+1],j/6-i)+(j%6&&abs(line[i])!==13?.086*(rand()-.5):0)
  return v(x,0,(1-j/18)*rimZ(x))
 }))
 // Include every snow-grid sample where each slab meets a bank.
 function bank(left,right,side){
  const points=[]
  for(let k=Math.round(left.x/.15)+1;k<Math.round(right.x/.15);k++){
   points.push(v(.15*k,0,side*lip(.15*k)))
  }
  return points
 }
 for(let i=0;i<seams.length-1;i++){
  const l=seams[i],r=seams[i+1],falls=i>0&&i<4
  const cell=[...l,...bank(l.at(-1),r.at(-1),1),...r.slice().reverse(),...bank(l[0],r[0],-1).reverse()]
  const n=cell.length,center=v().lerpVectors(l[18],r[18],.5)
  const pos=[],ix=[]
  for(const p of cell)pos.push(...p.clone().sub(center).toArray())
  for(const p of cell){
   // The underside is visible from the ledge. Keep the two narrow
   // overhangs continuous so the long triangles cannot fold over.
   const taper=.96-.033*rand(),base=-.245-.095*rand()-.065*cos(3*p.z+2*p.x)
   const q=p.clone().sub(center).multiplyScalar(falls?taper:.97)
   pos.push(q.x,falls?base:-.31+.027*p.z,q.z)
  }
  // The tears make concave silhouettes, so triangulate the top rather
  // than fanning triangles from the centre through the broken edges.
  const triangles=T.ShapeUtils.triangulateShape(cell.map(p=>new T.Vector2(p.x,p.z)),[])
  for(const [a,b,c] of triangles)ix.push(a,c,b,n+a,n+b,n+c)
  for(let k=0;k<n;k++){
   const j=(k+1)%n
   ix.push(k,j,k+n,j,j+n,k+n)
  }
  const g=geometry(pos,ix).toNonIndexed();g.computeVertexNormals()
  const offset=[]
  for(let k=0;k<g.attributes.position.count;k++)offset.push(center.x,center.z)
  g.setAttribute('uv',new T.Float32BufferAttribute(offset,2))
  const slab=mesh(scene,g,cap)
  slab.position.copy(center)
  if(falls)slabs.push({slab,center,delay:[.23,-.072,-.034][i-1],roll:[-.58,-.93,.74][i-1],pitch:[-.54,.18,-.16][i-1]})
 }
 // Ease the outside of each stationary margin into the banks. Use the
 // same spacing as the bank mesh at both ends, with extra rows below
 // the rim for the overhanging curl and its shaded underside.
 for(const side of [-1,1]){
  const edge=side<0?seams[0]:seams[5]
  const drift=grid(scene,m,18,36,(i,j)=>{
   const u=Math.min(i/12,1),k=j/18-1
   const t=T.MathUtils.lerp(k,sin(k*PI/2),u)
   const arc=radius(side,t)*Math.sqrt(1-t*t)
   const x=side*(innerEdge+u*(shoulder-innerEdge-arc))
   const z=t*lip(x),y=snow(x,z)
   if(i===0)return edge[j].toArray()
   if(i<=12)return [x,y,z]
   const f=(i-12)/6
   return [x-side*f*f*.39,y-f*(.44+.065*sin(3*z)),z*(1-.055*f*f)]
  },side<0)
  drift.name='Wind lip'
 }
 // A light spill of loose snow follows the tears.
 const dust=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xe9f9ff,transparent:true,opacity:.73,depthWrite:false}),195)
 scene.add(dust);dust.frustumCulled=false
 const particles=Array.from({length:dust.count},()=>[rand()*2*PI,rand(),rand(),rand()])
 const o=new T.Object3D()
 // Broken snow left at the edge of the ledge after the bridge comes down.
 const crust=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshStandardMaterial({roughness:.72,flatShading:true}),190)
 scene.add(crust)
 crust.receiveShadow=true
 const tint=new T.Color(),snowTint=new T.Color(0xbde2f1)
 for(let i=0;i<crust.count;i++){
  const radius=.012+.081*rand()**4,x=(rand()-.5)*2.65
  const z=(rand()<.52?-1:1)*(.78+rand()*.65+.16*rand())
  // Sample the same two triangles as the ledge, including its steep ends.
  const row=z/.21+22,col=x/.17+120,k=Math.floor(row)*241+Math.floor(col)
  const u=col%1,w=row%1
  const y=u+w<1?pos.getY(k)*(1-u-w)+pos.getY(k+1)*u+pos.getY(k+241)*w:
   pos.getY(k+242)*(u+w-1)+pos.getY(k+1)*(1-w)+pos.getY(k+241)*(1-u)
  o.position.set(x,y,z)
  o.rotation.set(rand(),rand()*PI,rand())
  o.scale.set(radius*1.35,radius*.61,radius)
  crust.setMatrixAt(i,o.matrix.compose(o.position,o.quaternion,o.scale))
  crust.setColorAt(i,tint.set(0x417fa9).lerp(snowTint,rand()))
 }
 const wash=rotorWash(scene,grain,rand)
 return (t,air)=>{
  wash(t,air)
  time.value=approachZ(Math.min(t,breakTime))
  crust.visible=t>6.4
  boots.forEach((foot,i)=>foot.localToWorld(contacts[i].set(0,.045,-.093)))
  if(head)head.getWorldPosition(contacts[4])
  for(const {slab,center,delay,roll,pitch} of slabs){
   const d=Math.max(0,t-breakTime-delay)
   slab.visible=d<1.6
   const tip=d*S(d,0,.51)
   slab.position.copy(center)
   slab.position.y=-4.905*d*d
   slab.position.x+=.39*roll*tip
   slab.rotation.set(pitch*tip,.085*roll*tip,roll*tip)
  }
  const fall=t-breakTime
  dust.visible=fall>0&&fall<1.66
  if(!dust.visible)return
  for(let i=0;i<dust.count;i++){
   const [a,k,h,r]=particles[i]
   const edge=seams[1+i%4][Math.floor(k*36)]
   const d=Math.max(0,fall-.24*h)
   o.position.set(edge.x+.52*cos(a)*d,.65*h*d-4.905*d*d,edge.z+.57*sin(a)*d)
   const size=(.006+.026*r**3)*S(d,0,.04)
   o.scale.set(size,.55*size,size*1.25);o.rotation.set(a,d*5,k)
   dust.setMatrixAt(i,o.matrix.compose(o.position,o.quaternion,o.scale))
  }
  dust.instanceMatrix.needsUpdate=true
 }
}
