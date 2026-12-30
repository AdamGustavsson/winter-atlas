import {onRoad,roadHeight} from './blanche.js'
import {onTrack,railHeight} from './montenversTrack.js'
import {onTrail} from './mottets.js'
import {onBusRoad} from './skiBusPath.js'
import {onNordic} from './nordicPath.js'
import {sunAim} from './daylight.js'
import {localLight} from './shadows.js'
import * as T from 'three'

function random(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}

// Branch mask: each pinna has a woody centre, hanging dark needles and a
// separate load of snow. Draw once, then orient in 3D along each bough.
function evergreen(){
 const canvas=document.createElement('canvas'),n=512
 canvas.width=n;canvas.height=n
 const ctx=canvas.getContext('2d'),rng=random(9872)
 ctx.lineCap='round'
 function line(x,y,a,b,w,r,g,wood=0) {
  ctx.strokeStyle='rgb('+Math.floor(r)+','+Math.floor(g)+','+wood+')'
  ctx.lineWidth=w
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke()
 }
 for(let i=0;i<31;i++){
  const s=i%2?-1:1,t=i/31,y=508-470*t
  const length=(1-t)**.44*205*(.71+.29*rng())
  const endX=256+s*length,endY=y-length*(.27+.54*rng())-14
  const snow=rng(),shine=79+136*rng()
  for(let j=0;j<45;j++){
   const u=j/45,x=256+(endX-256)*u,b=y+(endY-y)*u
   const d=(1-u*.77)*(24+49*rng())
   const h=(j%2?.31:-.86)*d
   const g=255*Math.min(1,Math.max(0,snow+.47-.65*u+.36*rng()))
   line(x,b,x+s*d*.72,b+h,7+rng()*8,shine,g,j%4?0:180)
   for(let k=0;k<8;k++){
    const a=rng(),f=x+s*d*.72*a,v=b+h*a
    line(f,v,f+s*(rng()*14+5),v+(rng()-.64)*29,1.3+rng()*2,shine*(.68+.46*rng()),g*.88)
   }
  }
  line(256,y,endX,endY,4,66,8,255)
 }
 line(256,512,256,12,8,87,0,255)
 const tex=new T.CanvasTexture(canvas)
 tex.colorSpace=T.NoColorSpace;tex.anisotropy=4
 return tex
}

function spruce(level) {
 const pos=[],uv=[],index=[],rng=random(91)
 function point(x,y,z,u,v){pos.push(x,y,z);uv.push(u,v);return pos.length/3-1}
 function quad(a,b,c,d){index.push(a,b,c,c,b,d)}
 const tau=Math.PI*2
 if(level===2){
  // The distant crown is a view-dependent impostor of the same tree.
  quad(point(0,0,0,0,0),point(1,0,0,1,0),point(0,1,0,0,1),point(1,1,0,1,1))
 }else{
  const sides=level===0?8:4
  for(let i=0;i<=sides;i++){
   const x=Math.cos(i*tau/sides),z=Math.sin(i*tau/sides)
   const k=point(x*.011,-.17,z*.011,-2,i/sides)
   point(x*.002,.973,z*.002,-1,i/sides)
   if(i)quad(k-2,k-1,k,k+1)
  }
  const rings=level===0?17:12,branches=level===0?8:6
  for(let r=0;r<rings;r++)for(let j=0;j<branches;j++){
   const t=(r+rng()*.55)/rings,h=.158+.842*t
   const angle=tau*(j+.22*rng())/branches+r*2.39
   const length=(.026+.15*Math.pow(1-t,.77))*(.74+.34*rng())
   const reach=(level===0?.55:.98)*length,fall=(.27+.38*rng())*length
   const x=Math.cos(angle),z=Math.sin(angle)
   const parts=level===0?3:1, span=level===0?2:1
   for(let k=0;k<=parts;k++)for(let m=0;m<=span;m++){
    const a=k/parts,b=m/span*2-1,w=b*reach*(.62+.51*a)
    const sag=fall*(1-(1-a)**2)+Math.abs(b)*length*.19
    const v=point(x*a*length-z*w,h-sag+length*a**5*.16,z*a*length+x*w,m/span,a)
    if(k&&m)quad(v-span-2,v-span-1,v-1,v)
   }
  }
  for(let j=0;j<2;j++){
   const x=.027*Math.cos(j*tau/4),z=.027*Math.sin(j*tau/4)
   quad(point(-x,.865,-z,0,0),point(x,.865,z,1,0),point(-x*.35,1,-z,0,1),point(x*.35,1,z,1,1))
  }
 }
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(index)
 return g
}

// Bake a small atlas of the medium boughs, 12 snow loads and 4 leafless
// crowns, seen at six elevations. The shader below supplies both the real
// trees and the impostors, so a change of detail cannot change the species.
// Atlas cells include empty gutters even when a branch is seen in profile.
const columns=16,views=6
const vertex=`
uniform vec3 mode;
uniform sampler2D sunMap;
#ifndef BAKE
 attribute vec4 stem;
 attribute vec2 lod;
 varying vec2 fade;
 varying vec3 light;
 varying float sunlight;
 uniform vec3 eye;
 uniform float forestTime;
 varying float distanceToEye;
#endif
varying vec3 at;
varying vec2 st;
varying vec4 tint;
const vec2 span=vec2(1.02,1.32);
const float pitchStep=.523598776;
void main(){
 #ifdef BAKE
 float variant=mod(float(gl_InstanceID),16.);
 float row=floor(float(gl_InstanceID)/16.);
 #else
 float variant=stem.w<0.?12.+floor(lod.x*4.):floor(lod.x*12.);
 fade=lod;
 distanceToEye=length(stem.xyz-eye);
 #endif
 bool bare=variant>=12.;
 float r=fract(.179+variant*.618033989);
 float load=mix(.15,.86,fract((variant+.5)*.416666667));
 float a=6.283*r;
 mat2 rot=mat2(cos(a),-sin(a),sin(a),cos(a));
 vec3 p=position;
 st=uv;
 #if DETAIL == 2
 // The quad faces the camera. Blend view elevations instead of snapping
 // the silhouette when the camera rises past a treetop.
 #ifdef SUN_CROWN
 vec3 aim=${sunAim};
 #else
 vec3 aim=normalize(cameraPosition-stem.xyz-vec3(0.,abs(stem.w)*.46,0.));
 #endif
 vec3 right=normalize(vec3(aim.z,0.,-aim.x)+vec3(1e-6,0.,0.));
 vec3 up=cross(aim,right);
 float view=clamp(asin(clamp(aim.y,-1.,1.))/pitchStep+2.,0.,5.);
 float row=min(floor(view),4.);
 vec2 offset=(uv-.5)*span;
 p=vec3(0.,.46,0.)+right*offset.x+up*offset.y;
 tint=vec4((vec2(variant,row)+uv)/vec2(16.,6.),view-row,bare?1.:0.);
 #else
 if(uv.x>=0.){
   float spread=1.+.125*sin(40.*p.y+r*80.);
   p.xz*=(1.+.6*fract(r*39.96))*spread;
   p.y+=.36*length(p.xz)*(fract(r*14.)-.36);
   if(bare){
     p.xz*=mix(.51,variant>=14.?1.73:1.04,smoothstep(.03,.78,p.y));
     p.y=.19+.78*p.y+length(p.xz)*(.51+.11*r);
   }
 }
 p.xz=rot*p.xz;
 p.xz+=vec2(.042*(r-.5),.03*(fract(r*41.)-.5))*p.y;
 #ifndef BAKE
 // The trunk bends from its anchored base. A gust moves up the valley
 // across neighbouring crowns, with short, lighter boughs responding first.
 float exposure=smoothstep(.04,.97,p.y)*(1.-smoothstep(80.,160.,distanceToEye));
 float gust=sin(forestTime*1.41-dot(stem.xz,vec2(.126,-.048)));
 float tip=sin(forestTime*(2.5+r)+5.*lod.x+2.7*p.y);
 float shift=exposure*exposure*(.0057*gust+.0024*tip)*(1.12-.45*load);
 p.xz+=vec2(1.,-.39)*shift;
 #endif
 tint=vec4(clamp(p.y+.07,.05,1.),r,0.,bare?-load:load);
 #endif
 #ifdef BAKE
 float ang=(row-2.)*pitchStep;
 vec3 centered=p-vec3(0.,.46,0.);
 vec2 plane=vec2(centered.x,dot(centered.yz,vec2(cos(ang),-sin(ang))));
 vec2 ndc=(vec2(variant,row)+.5+plane/span)/vec2(16.,6.)*2.-1.;
 at=p*20.;
 gl_Position=vec4(ndc,-dot(centered.yz,vec2(sin(ang),cos(ang))),1.);
 #else
 vec3 sun=${sunAim};
 float sunlit=dot(mode,texture2D(sunMap,(stem.xz+vec2(11000.,11600.))/25600.).rgb);
 sunlight=sunlit;
 #if DETAIL == 2
 float direct=sunlit*clamp(.65+.25*dot(aim,sun)+.15*dot(right,sun)*(uv.x-.5),0.,1.);
 #else
 float direct=sunlit*clamp(.65+.49*dot(normalize(vec3(p.x,.032,p.z)),sun),0.,1.);
 #endif
 light=mix(vec3(.48,.62,.77),vec3(.31,.38,.55),mode.z)+mix(vec3(.67,.54,.42),vec3(1.,.52,.32),mode.z)*direct;
 at=stem.xyz+p*abs(stem.w);
 gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
 #endif
}`
const fragment=localLight+`
uniform sampler2D branch;
uniform vec3 mode;
#ifdef NEEDLE_COVERAGE
uniform bool softEdges;
#endif
varying vec3 at;
varying vec2 st;
varying vec4 tint;
#ifndef BAKE
 varying vec3 light;
 varying float sunlight;
 varying vec2 fade;
 varying float distanceToEye;
#endif
void main(){
 float coverage=1.;
 #ifdef BAKE
 float d=405.;
 #else
 float d=shadowView?120.:distanceToEye;
 // Adjacent levels cover complementary samples. Offset the noise per tree
 // so gaps in one crown do not cut holes through every tree behind it.
 float rand=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+fade.x*17.);
 if(fade.y>float(DETAIL)+rand||fade.y<=float(DETAIL)-1.+rand)discard;
 #endif
 vec3 color;
 #if DETAIL == 2
 // Transparent texels were cleared to black, so mips hold area-weighted
 // colour. Recover the branch colour before shading the coverage.
 vec4 lo=texture2D(branch,tint.xy,-.62);
 vec4 hi=texture2D(branch,tint.xy+vec2(0.,1./6.),-.62);
 vec4 crown=mix(lo,hi,smoothstep(.0,1.,tint.z));
 float threshold=mix(.32,.44,tint.w);
 #ifdef NEEDLE_COVERAGE
 coverage=smoothstep(threshold-.13,threshold+.13,crown.a);
 if(coverage<(softEdges?.01:.5))discard;
 #else
 if(crown.a<threshold)discard;
 #endif
 color=crown.rgb/crown.a;
 // Match the contrast of subpixel needles in the branch mesh. At a
 // distance the atlas filters the snow before the alpha test.
 float loss=mix(.095,.147,smoothstep(290.,620.,d));
 color=max(vec3(.043),color*1.08-loss*mix(1.,.39,tint.w));
 #else
 if(st.x<0.){
   vec3 norm=normalize(cross(dFdx(at),dFdy(at)));
   float bark=fract(52.982*fract(dot(floor(vec2(st.y*43.,st.x*97.)),vec2(.06711056,.00583715))));
   float groove=sin(st.y*144.+bark*2.+4.*sin(18.*st.x+st.y))*.5+.5;
   float lightSide=clamp(.65+.37*norm.x+.13*norm.z,0.,1.);
   color=mix(vec3(.16,.104,.074),vec3(.37,.274,.206),.66*bark+.34*groove)*(.48+lightSide);
   color=mix(color,vec3(.78,.85,.96),.54*smoothstep(.72,1.,bark)*lightSide);
 }else{
   vec4 tex=texture2D(branch,st);
   #ifdef NEEDLE_COVERAGE
   coverage=smoothstep(.16,.48,tex.a);
   if(coverage<(softEdges?.01:.5))discard;
   #else
   if(tex.a<.32)discard;
   #endif
   bool bare=tint.w<0.;
   if(bare && tex.b<mix(.5,.285,smoothstep(35.,340.,d)))discard;
   // Snow gathers in the crook and on the spine, with a much thinner
   // layer on unsupported needle tips. Reuse the same mask in the bake.
   float spine=1.-smoothstep(.03,.46,abs(st.x-.5));
   float cushion=spine*(1.-smoothstep(.65,.94,st.y));
   float snow=smoothstep(.26,.88,tex.g+.65*tint.w+.17*tint.x-.48+.21*cushion);
   float tips=smoothstep(.21,.88,st.y);
   snow*=1.-.31*smoothstep(.88,1.,tint.x);
   snow*=.72+.28*tips;
   vec3 fir=vec3(.086,.162,.148)+vec3(.088,.09,.062)*tint.y;
   if(bare){fir=vec3(.29,.215,.165)+.11*tint.y;snow=.21*tex.g;}
   vec3 mantle=mix(vec3(.69,.78,.91),vec3(.995,1.,1.),.52*cushion+.48*tex.r);
   color=mix(fir,mantle,snow)*(.64+.46*tex.r)*(.87+.22*tips);
 }
 color*=mix(.48,1.04,sqrt(tint.x));
 #endif
 #ifdef BAKE
 gl_FragColor=vec4(color,coverage);
 #else
 if(shadowView){gl_FragColor=encodeDepth();return;}
 // Tree shadows need sun. MEAN is the average inside the shadow map, so a crown
 // keeps its brightness when the edge of the map passes over it.
 const float MEAN=.45;
 float shadow=occlusion(at+vec3(0.,.33,0.),MEAN);
 color*=(1.+.32*(shadow-MEAN)*sunlight)*light;
 color=mix(color,mix(vec3(.66,.8,.93),vec3(.55,.48,.59),mode.z),min(.32,d*.000076));
 gl_FragColor=vec4(color,coverage);
 #endif
}`

function bakeCrowns(renderer,bough){
 const atlas=new T.WebGLRenderTarget(columns*128,views*192,{
   minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true
 })
 const stage=new T.Scene(),camera=new T.Camera()
 const geo=spruce(1)
 geo.instanceCount=columns*views
 const mat=new T.ShaderMaterial({defines:{BAKE:1,DETAIL:1},side:T.DoubleSide,
   uniforms:{branch:{value:bough}},vertexShader:vertex,fragmentShader:fragment})
 const mesh=new T.Mesh(geo,mat)
 mesh.frustumCulled=false;stage.add(mesh)
 const prev=renderer.getRenderTarget(),clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
 renderer.setRenderTarget(atlas);renderer.setClearColor(0,0)
 renderer.render(stage,camera)
 renderer.setRenderTarget(prev);renderer.setClearColor(clear,alpha)
 mat.dispose();geo.dispose()
 return atlas.texture
}
// Scale ranges with the projected size of each tree and stagger neighbouring
// crowns. The seed belongs to the stem and never changes as the camera moves.
function variance(x,z){
 let seed=Math.imul(x,73856093)^Math.imul(z,19349663)
 seed=Math.imul(seed^(seed>>>16),0x7feb352d)
 return (seed^(seed>>>15))>>>0
}
export function forestLevel(d,scale,reach=1){
 // Shift only the expensive branch meshes. Keep the distant silhouettes,
 // falloff and dither pattern stable as the workload changes.
 const t=d/(scale*reach)
 if(t<160)return T.MathUtils.smoothstep(t,82,160)
 if(t<535)return 1+T.MathUtils.smoothstep(t,285,535)
 return 2+T.MathUtils.smoothstep(d,1160,1740)
}

// Cells span 160 m. On a forest run an entire cell can be behind the
// rider except for a single corner. A close spruce costs 1,652 triangles.
// Check the near meshes and their crossfading crowns together. The
// billboard half diagonal is .834 times tree height, centred at .46.
// Leave space for the below-ground trunk and all 16 distorted silhouettes.
export function treeInView(planes,x,y,z,height){
 const h=Math.abs(height),r=h+.1
 y+=.46*h
 for(let i=0;i<planes.length;i++){
  const {normal:n,constant}=planes[i]
  if(n.x*x+n.y*y+n.z*z+constant < -r)return false
 }
 return true
}

export function plant(renderer,scene,camera,uniforms,height,buf,extra){
 const raw=new Uint16Array(buf),cells=[]
 let last,cell
 for(let k=0;k<raw.length;k+=3){
  const x=raw[k]/3-6000,z=raw[k+1]/3-8000,h=(raw[k+2]&32767)/20
  const i=Math.floor(x/160),j=Math.floor(z/160),key=i*1000+j
  if(onTrail(x,z)||onTrack(x,z)||onRoad(x,z)||onNordic(x,z)||onBusRoad(x,z))continue
  const y=height(x,z)-.57
  if(last!==key){
   cell={x:i*160+80,z:j*160+80,lo:y,hi:y+h,data:[]}
   cells.push(cell);last=key
  }
  cell.lo=Math.min(cell.lo,y);cell.hi=Math.max(cell.hi,y+h)
  const hash=variance(raw[k],raw[k+1])
  const scale=T.MathUtils.clamp(.79+.011*h+((hash>>>16)/65536-.5)*.39,.68,1.3)
  cell.data.push(x,y,z,(raw[k+2]&32768)?-h:h,(hash&65535)/65536,scale)
 }
 for(const c of cells){
  c.data=new Float32Array(c.data)
  c.box=new T.Box3(new T.Vector3(c.x-91,c.lo-10,c.z-91),new T.Vector3(c.x+91,c.hi+10,c.z+91))
 }
 const bough=evergreen(),crown=bakeCrowns(renderer,bough)
 const coverage=!!renderer.getContext?.().getContextAttributes()?.antialias
 // Project the baked branch silhouette along the sun for every nearby
 // tree, independent of the visible LOD or the camera-facing billboard.
 const levels=[2100,14000,115000,24000].map((cap,slot)=>{
  const i=slot===3?2:slot
  const geometry=spruce(i)
  const attr=new T.InstancedInterleavedBuffer(new Float32Array(cap*6),6).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('stem',new T.InterleavedBufferAttribute(attr,4,0))
  geometry.setAttribute('lod',new T.InterleavedBufferAttribute(attr,2,4))
  const defines={DETAIL:i}
  if(slot===3)defines.SUN_CROWN=1
  else if(coverage)defines.NEEDLE_COVERAGE=1
  const softEdges={value:!!defines.NEEDLE_COVERAGE}
  const mat=new T.ShaderMaterial({defines,side:T.DoubleSide,alphaToCoverage:softEdges.value,
    uniforms:{...extra,mode:uniforms.mode,sunMap:uniforms.sunMap,forestTime:uniforms.windClock,softEdges,branch:{value:i===2?crown:bough}},vertexShader:vertex,fragmentShader:fragment})
  // The inversion compositing pass uses a single-sample depth texture
  // even when the canvas uses MSAA. Restore the original cutoff there.
  if(softEdges.value)mat.onBeforeRender=renderer=>{
   const target=renderer.getRenderTarget()
   softEdges.value=!target||target.samples>1
  }
  const m=new T.Mesh(geometry,mat);m.frustumCulled=false
  if(slot===3)m.layers.set(1)
  scene.add(m)
  return {attr,m,n:0,cap}
 })
 function insert(level,a,i,fade){
  const l=levels[level]
  if(l.n>=l.cap)return
  const k=l.n++*6,v=l.attr.array
  v[k]=a[i];v[k+1]=a[i+1];v[k+2]=a[i+2];v[k+3]=a[i+3]
  v[k+4]=a[i+4];v[k+5]=fade
 }
 // Sector stems stay in the compact worker buffer and share the same LOD
 // and shadow passes as the original forest. Crossfade at persistent stem seeds.
 const box=new T.Box3()
 const stem=new Float32Array(6)
 return (frustum,sectors=[],reach=1)=>{
  const pos=camera.position
  for(const l of levels)l.n=0
  if(pos.y<4050)for(const c of cells){
   if(Math.abs(pos.x-c.x)>1840||Math.abs(pos.z-c.z)>1840||pos.y-c.hi>1750)continue
   const seen=frustum.intersectsBox(c.box)
   if(!seen&&c.box.distanceToPoint(pos)>320)continue
   const s=sectors.find(s=>s.amount>0&&c.x>=s.x+80&&c.z>=s.z+80&&c.x<s.x+s.w-80&&c.z<s.z+s.w-80)
   if(s&&s.amount>=1)continue
   const a=c.data
   for(let i=0;i<a.length;i+=6){
    if(s&&a[i+4]<s.amount)continue
    const dx=a[i]-pos.x,dy=a[i+1]-pos.y,dz=a[i+2]-pos.z,d2=dx*dx+dy*dy+dz*dz
    if(d2>1740**2)continue
    if(d2<320**2)insert(3,a,i,2)
    if(!seen)continue
    const fade=forestLevel(Math.sqrt(d2),a[i+5],reach)
    if(fade<2&&!treeInView(frustum.planes,a[i],a[i+1],a[i+2],a[i+3]))continue
    if(fade<1)insert(0,a,i,fade)
    if(fade>0&&fade<2)insert(1,a,i,fade)
    if(fade>1&&fade<3)insert(2,a,i,fade)
   }
  }
  if(pos.y<4050)for(const sec of sectors){
   if(!sec.data||sec.amount<=0)continue
   const {cells,n,stems,field}=sec.data
   for(const [x,z,lo,hi,start,end] of cells){
    if(Math.abs(pos.x-x)>1840||Math.abs(pos.z-z)>1840||pos.y-hi>1750)continue
    box.min.set(x-91,lo-8,z-91);box.max.set(x+91,hi+8,z+91)
    const seen=frustum.intersectsBox(box)
    if(!seen&&box.distanceToPoint(pos)>320)continue
    for(let i=start;i<end;i+=3){
     const u=stems[i],v=stems[i+1],at=(v*n+u)*4
     const X=sec.x+u*2,Z=sec.z+v*2,Y=(field[at]*256+field[at+1])*.1
     if(onTrail(X,Z)||onTrack(X,Z)||onRoad(X,Z)||onNordic(X,Z)||onBusRoad(X,Z))continue
     const d2=(X-pos.x)**2+(Y-pos.y)**2+(Z-pos.z)**2
     if(d2>=1740**2)continue
     const hash=variance(X,Z),seed=(hash&65535)/65536
     if(seed>sec.amount)continue
     const h=stems[i+2]/20
     stem[0]=X;stem[1]=railHeight(X,Z,roadHeight(X,Z,Y))-.7;stem[2]=Z;stem[3]=(seed<.12&&Y<1610)?-h:h;stem[4]=seed
     if(d2<320**2)insert(3,stem,0,2)
     if(!seen)continue
     const scale=T.MathUtils.clamp(.79+.011*h+((hash>>>16)/65536-.5)*.39,.68,1.3)
     const fade=forestLevel(Math.sqrt(d2),scale,reach)
     if(fade<2&&!treeInView(frustum.planes,X,stem[1],Z,h))continue
     if(fade<1)insert(0,stem,0,fade)
     if(fade>0&&fade<2)insert(1,stem,0,fade)
     if(fade>1&&fade<3)insert(2,stem,0,fade)
    }
   }
  }
  for(const {m,n,attr} of levels){
   m.visible=n>0;m.geometry.instanceCount=n
   if(n){attr.clearUpdateRanges();attr.addUpdateRange(0,n*6);attr.needsUpdate=true}
  }
 }
}
