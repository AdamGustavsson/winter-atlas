import * as T from 'three'
import {mesh,v} from './rescueModel.js'
import {iceDepth,impacts} from './iceClimbMotion.js'

const {sin,cos,abs,min,max,PI}=Math,{smoothstep:S,lerp}=T.MathUtils
// Illustrative winter flow on the right bank just below the waterfall.
// The 2 m terrain cells locate the approach and banks. They do not resolve
// the artificial ice, anchors or this line of ascent.
export const iceSite=height=>v(2532,height(2532,-14212)+.26,-14212)
function seeded(seed){
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
function panels(scene,material){
 const p=[],c=[],ix=[]
 const push=(x,y,z,shade)=>{
  p.push(x,y,z);c.push(shade.r,shade.g,shade.b)
 }
 function patch(cols,rows,sample,wrap=false){
  const first=p.length/3
  for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){
   sample(i,j,push)
   if(j===0||!wrap&&i===cols-1)continue
   const k=first+j*cols+i,l=first+j*cols+(i+1)%cols
   ix.push(k-cols,k,l,l,l-cols,k-cols)
  }
 }
 function finish(strips=0){
  const g=new T.BufferGeometry()
  g.setIndex(ix).setAttribute('position',new T.Float32BufferAttribute(p,3)).setAttribute('color',new T.Float32BufferAttribute(c,3))
  g.computeVertexNormals()
  if(!strips)return mesh(scene,g,material)
  // Cull distant bands independently in both shadow and colour passes.
  // Shared attributes retain the original normal across every band.
  const length=ix.length/strips,position=g.attributes.position
  for(let i=0;i<strips;i++){
   const h=new T.BufferGeometry(),box=new T.Box3(),point=v()
   for(const name in g.attributes)h.setAttribute(name,g.attributes[name])
   h.setIndex(g.index);h.setDrawRange(i*length,length)
   for(let j=i*length;j<(i+1)*length;j++)box.expandByPoint(point.fromBufferAttribute(position,ix[j]))
   h.boundingBox=box;h.boundingSphere=box.getBoundingSphere(new T.Sphere())
   mesh(scene,h,material)
  }
 }
 return {patch,finish}
}
function bubbles(){
 // Clouded bubbles in elongated pockets intersect fine radial fractures.
 const n=512,pixels=new Uint8Array(2*n*n),rand=seeded(9012)
 function stamp(x,y,r,channel,level){
  for(let j=Math.floor(y-r);j<=y+r+1;j++)for(let i=Math.floor(x-r);i<=x+r+1;i++){
   const k=2*((i&511)+(j&511)*n)+channel
   const d=Math.hypot(i-x,j-y)
   pixels[k]=max(pixels[k],level*min(1,r+.5-d))
  }
 }
 for(let i=0;i<131;i++){
  const x=rand()*n,y=rand()*n,w=rand()*33
  for(let j=0;j<68;j++)stamp(x+w*(rand()-.5),y+105*(rand()-.5),.32+1.26*rand()**7,0,234*rand())
  if(i<21){
   const angle=rand()*PI
   for(let j=0;j<4;j++){
    let a=angle+j*1.72,u=x,z=y
    const l=12+rand()**3*109
    for(let k=0;k<l;k++){
     if(rand()<.081)a+=rand()*.65-.32
     stamp(u,z,.58,1,190*(1-k/l))
     u+=cos(a);z+=sin(a)
    }
   }
  }
 }
 const tex=new T.DataTexture(pixels,n,n,T.RGFormat)
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.needsUpdate=true
 return tex
}
function flow(grain,contacts){
 const mat=new T.MeshStandardMaterial({roughness:.36,vertexColors:true,side:T.DoubleSide})
 const air=bubbles()
 mat.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain};shader.uniforms.airPockets={value:air}
  shader.uniforms.contact={value:contacts}
  shader.vertexShader='varying vec3 surfacePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n surfacePoint=position;')
  shader.fragmentShader='varying vec3 surfacePoint; uniform sampler2D grain, airPockets; uniform vec4 contact[6];\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 wall=surfacePoint.xy+surfacePoint.z*vec2(.17,.089);
   vec3 drift=texture2D(grain,wall*vec2(.053,.028),1.6).rgb-.5;
   vec2 runnel=wall+vec2(.037*sin(4.2*wall.y+wall.x),.099*sin(3.21*wall.x+.64*wall.y))+.153*drift.rg;
   vec3 shelf=texture2D(grain,runnel*vec2(.122,.032),.82).rgb-.5;
   vec3 mist=texture2D(grain,runnel*vec2(.33,.51)+.022*shelf.rg).rgb-.5;
   vec3 crust=texture2D(grain,wall*1.2+.013*mist.xy).rgb-.5;
   vec2 air=texture2D(airPockets,wall*.47+.014*drift.xy).rg;
   float cloud=smoothstep(-.35,.49,.79*shelf.b+.67*drift.r+.35*mist.g);
   float milk=smoothstep(-.076,.54,.74*drift.b+.56*shelf.g+.42*mist.r+.28*crust.r);
   float snow=smoothstep(24.4,26.8,surfacePoint.y+drift.g+.48*mist.b);
   float bubbly=clamp(.36*air.r+.69*air.g,0.,1.);
   float occlusion=0.;
   for(int i=0;i<6;i++){
    vec2 d=(surfacePoint.xy-contact[i].xy)*contact[i].z;
    occlusion+=contact[i].w*exp(-dot(d,d));
   }
   vec3 core=mix(vec3(.015,.17,.252),vec3(.43,.775,.822),cloud);
   vec3 frost=mix(core,vec3(.69,.901,.928),clamp(.99*milk+bubbly+snow,0.,1.));
   diffuseColor.rgb*=frost*(.99+.19*crust.g+.29*mist.b+.18*shelf.g);
   `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=clamp(.23+.17*milk+.13*mist.b+.36*snow+.18*bubbly,.16,.84);
   `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec3 cold=vec3(.53*mist.r+.46*crust.g,.16*mist.g+.31*crust.r,0.);
   normal=normalize(normal+mat3(viewMatrix)*cold*(.31-.16*snow));
   `).replace('#include <opaque_fragment>',`
   // Scatter blue sky through the cream edges and reflect the canopy in
   // grazing views. Keep transmission local to avoid a second scene pass.
   float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
   float sheen=pow(1.-facing,3.);
   vec3 eyeRay=reflect(-normalize(vViewPosition),normal);
   float top=(vec4(eyeRay,0.)*viewMatrix).y;
   vec3 reflection=mix(vec3(.042,.091,.13),vec3(.56,.78,.96),smoothstep(.06,.68,top));
   outgoingLight+=diffuseColor.rgb*vec3(.064,.139,.166)*(1.2-.63*milk);
   outgoingLight=mix(outgoingLight,reflection,(.039+.52*sheen)*(1.-snow));
   outgoingLight*=vec3(1.)-vec3(.99,.88,.71)*min(.69,occlusion);
   #include <opaque_fragment>
   `)
 }
 return mat
}
function curtain(scene,grain,compact,land,contacts){
 const ice=flow(grain,contacts)
 const wall=panels(scene,ice),icicles=panels(scene,ice),rand=seeded(170)
 const xSteps=compact?54:81,ySteps=compact?372:522
 const crest=x=>26.72+.214*sin(x*.84)+.119*sin(x*2.7)+.066*cos(x*3.86)
 const axes=[]
 for(let i=0;i<=xSteps*2;i++){
  const a=i/xSteps-1
  axes.push(a*(1.71+11.7*a*a))
 }
 const shade=new T.Color()
 wall.patch(axes.length,ySteps,(i,j,emit)=>{
  const x=axes[i],y=lerp(-1.32,crest(x),j/ySteps),z=iceDepth(x,y)
  const ao=.965-.14*(z-y*.113)+.068*cos(x*7.7-y*2.7)+.041*sin(3.6*x+1.1*y)
  const k=1-.18*(1-S(y,.1,.79))
  emit(x,y,z,shade.setScalar(ao*k))
 })
 wall.finish(6)
 // The drip line is sheltered under the bulges, with short, broken
 // columns as well as broad refrozen lobes. Keep the chosen line clear.
 for(let i=0;i<(compact?121:204);i++){
  const x=(.79+11.8*rand()**1.92)*(rand()<.5?-1:1),y=1+rand()*25.2
  const spread=.047+.173*rand(),l=spread*(1.41+4.79*rand())
  const n=3+Math.floor(rand()*7)
  for(let j=0;j<n;j++){
   const cx=x+(j-n*.51)*spread*.72,top=y+rand()*.13
   if(abs(cx)<.75||cx>0&&cx<1.53&&top>25.4)continue
   const r=spread*(.12+.55*rand()),depth=iceDepth(cx,top)-.92*r
   const length=min(top+.06,l*(1.06+1.63*rand()**2))
   const pale=.83+.41*rand()
   icicles.patch(7,7,(i,k,emit)=>{
    const f=k/7,a=i*PI*2/7,radius=r*(.05+f**.84)*(1+.18*sin(14*f+top+cos(a*3)))
    const z=depth+.018*cos(4*f+cx)+S(f,.74,1)*(2.4*r+.028)
    emit(cx+radius*cos(a),top-length*(1-f),z+radius*sin(a),shade.setScalar(pale*(1.22-.33*f)))
   },true)
  }
 }
 icicles.finish()
 const snow=new T.MeshStandardMaterial({color:0xe9f3fa,vertexColors:true,side:T.DoubleSide,roughness:.86})
 snow.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain}
  shader.vertexShader='varying vec3 bank;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n bank=position;')
  shader.fragmentShader='varying vec3 bank; uniform sampler2D grain;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 drift=texture2D(grain,bank.xz*.147).rgb-.5;
   vec3 grains=texture2D(grain,bank.xz*.91+.018*drift.rg).rgb-.5;
   float light=.985+.129*drift.g+.081*grains.g+.155*grains.b;
   diffuseColor.rgb*=light;
   if(bank.y<.85){
    vec2 shoe=bank.xz-vec2(1.64,-2.62);
    float contact=exp(-19.*dot(shoe,shoe));
    float path=shoe.y+.27*shoe.x+.09*sin(shoe.x*2.7);
    float walk=(1.-smoothstep(.2,.52,abs(path)))*smoothstep(-.8,1.3,shoe.x);
    diffuseColor.rgb*=1.-.31*contact-walk*(.069+.23*drift.g+.11*grains.b);
   }
   `)
 }
 const banks=panels(scene,snow)
 banks.patch(axes.length,36,(i,j,emit)=>{
  const x=axes[i],u=j/36,z=iceDepth(x,crest(x))+u*u*21
  const top=crest(x)+.27*S(u,0,.081)+1.51*u+.118*sin(2.4*x+z)*S(u,.01,.126)
  emit(x,lerp(top,land(x,z)-.35,S(u,.27,1)),z,shade.setScalar(.91+.14*sin(x+z*.74)))
 })
 banks.patch(151,96,(i,j,emit)=>{
  const x=(i-75)*.26,z=(j-87)*.24
  const dist=Math.hypot(x,z),edge=max(S(abs(x),5,17),S(-z,5,17))
  const ripple=.047*sin(x*3.68)*sin(z*2.15)+.061*cos(x*2.87+z*.54)+.099*cos(z+sin(2.4*x))
  const apron=S(dist,3.8,6)*ripple+.21*S(z,-.62,.08)*(.43+.15*cos(9*x+z))
  emit(x,lerp(apron,land(x,z)-.28,edge),z,shade.setScalar(.94-.21*S(z,-.38,.14)+.058*ripple))
 })
 banks.finish()
 // Dark, weathered side walls close the gap between the curtain and
 // the survey. An irregular overlap leaves isolated tongues of blue.
 const rock=panels(scene,new T.MeshStandardMaterial({vertexColors:true,roughness:.86,side:T.DoubleSide,flatShading:true}))
 for(const s of [-1,1])rock.patch(44,121,(i,j,emit)=>{
  const u=i/43,y=j*.25-2.1
  const x=s*(10.5+.46*sin(.64*y)+.74*cos(.28*y)+u*13)
  const z=iceDepth(x,y)+.28+u*6-1.57*S(u,0,.16)+.28*cos(3*u+1.9*y)+.12*sin(2*x)+.11*rand()
  const tone=.061+.127*rand()+.071*cos(x*2.7+1.85*y)
  shade.setRGB(tone*.84,tone*.94,tone*1.075).lerp(new T.Color(.76,.87,.98),S(y,24.3,27.7))
  emit(x,lerp(y,land(x,z),max(S(u,.37,1),S(y,26,28.5))),z,shade)
 })
 rock.finish()
}
function strikes(scene,compact){
 // A strike both throws fragments and leaves a scar on the selected
 // contact. Build scars once in strike order for reversible seeking.
 const scars=panels(scene,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.59}))
 const counts=[],rand=seeded(73312)
 let triangles=0
 const rgb=new T.Color()
 for(const {point:p,type} of impacts){
  const radius=type==='boot'?.021:.033
  scars.patch(13,2,(i,j,emit)=>{
   const a=2*PI*i/13,r=radius*[.091,.52,1.08][j]*(.54+1.17*rand())
   const x=p.x+r*cos(a),y=p.y+r*sin(a)
   const z=iceDepth(x,y)-[.006,.013,.001][j]
   const value=[.071,.69,.38][j]*(.62+.69*rand())
   emit(x,y,z,rgb.setRGB(value*.65,value*.95,value))
  },true)
  triangles+=52;counts.push(triangles*3)
 }
 const fixed=scars.finish();fixed.castShadow=false
 const particles=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({color:0xc2ecfa,flatShading:true,roughness:.31}),140)
 particles.frustumCulled=false;particles.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(particles)
 const shards=Array.from({length:compact?22:47},()=>({
  vx:(rand()-.5)*2.1,vy:.22+rand()*1.62,vz:-.18-rand()*1.56,scale:.003+.027*rand()**3,angle:rand()*8
 }))
 const tmp=new T.Object3D()
 return t=>{
  let count=0,draw=0
  for(const [i,{point:p,time,type}] of impacts.entries()){
   const dt=t-time
   if(dt<0)break
   draw=counts[i]
   if(dt>.839)continue
   for(const [j,{vx,vy,vz,scale,angle}] of shards.entries()){
    if(type==='boot'&&j%2)continue
    tmp.position.copy(p).add(v(vx*dt,vy*dt-4.905*dt*dt,vz*dt-.044))
    if(tmp.position.y<.024)continue
    tmp.rotation.set(dt*(13+angle),angle+dt*9,angle)
    const r=scale*(1-S(dt,.41,.83))*(type==='boot'?.68:1)
    tmp.scale.set(1.38*r,r,.66*r);tmp.updateMatrix()
    if(count<particles.instanceMatrix.count)particles.setMatrixAt(count++,tmp.matrix)
   }
  }
  particles.count=count;particles.instanceMatrix.needsUpdate=true
  fixed.geometry.setDrawRange(0,draw)
 }
}
export function iceFall(scene,height,origin,grain,compact){
 const land=(x,z)=>height(x+origin.x,z+origin.z)-origin.y
 const contacts=Array.from({length:6},()=>new T.Vector4())
 curtain(scene,grain,compact,land,contacts)
 const shatter=strikes(scene,compact)
 function occlude(index,point,r,force){
  const gap=max(0,iceDepth(point.x,point.y)-point.z)
  contacts[index].set(point.x,point.y,1/(r+.16*gap),force*(1-S(gap,.03,.69)))
 }
 return (t,p)=>{
  occlude(0,p.hip,.31,.32)
  occlude(1,p.headAt,.24,.31)
  for(const [i,{foot,hand}] of p.lifters.entries()){
   occlude(2+i,foot.tip,.131,.63)
   occlude(4+i,hand.tip,.067,.42)
  }
  shatter(t)
 }
}
