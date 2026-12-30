import * as T from 'three'
import {v,mesh} from './rescueModel.js'

const {sin,cos,abs,min,max,hypot,exp,PI}=Math,{smoothstep:S,lerp}=T.MathUtils
// Local metres. +z runs downhill from a convex roll into the deposition zone.
// A single clock drives the fracture, flowing snow, settled bed and excavation.
export const release=3.1
export const front=t=>-57+13.8*S(t,release,5.8)+59*S(t,3.55,10.8)-3.8*S(t,5.8,9.3)
export const arc=z=>3.1*sin((z+46)*.226)
export function searchLine(z,i){
 const f=(z+29-2*i)/(27.268-1.758*i)
 return lerp(i?8.75:-7.9,i?2.16:-.19,f)+(1-2*i)*sin(PI*f)*(1.24+1.12*sin(3.5*PI*f))
}
// Leave navigable strips through the settled debris. Keep scattered
// small pieces in the tracks and the larger blocks on either side.
function clearance(x,z){
 if(z< -30||z>-.95)return 1
 const gap=min(abs(x-searchLine(z,0)),abs(x-searchLine(z,1)))
 return S(gap,.39,1.32)
}
const crown=x=>-60+.56*sin(x*1.6)+.19*sin(6*x)+.028*x*x
const edge=(x,z)=>12+.043*z-abs(x+.66*sin(z*.58)+.21*sin(z*2.7))
const roll=z=>(Math.tan(35*PI/180)-.055)*(max(0,-z-14)+max(0,6-abs(z+14))**2/24)
const rough=(x,z)=>.074*cos(x*4.4-z)*sin(3*z+x)+.045*sin(x*9-z*5)*cos(8*z)+.023*sin(x*18+z*13)
function sample(x,z){
 const d=hypot(x,z),border=edge(x,z),outside=S(abs(x),10,34)
 const mask=S(border,-.12,.24)*S(z-crown(x),-.12,.13)
 const deposit=mask*S(z,-21,-5)*(1-S(z,7,12))
 const slab=mask*(1-S(z,-36,-15))
 const relief=rough(x,z),bank=S(d,1.3,5)
 // Keep the 35° starting zone smooth. Confine the large undulations
 // to the flanks, the distant skyline and the runout.
 const lane=(1-S(abs(x),11,23))*S(z,-101,-74)*(1-S(z,-29,-19))
 const base=roll(z)-.055*z-1.08+outside*(.12*abs(x)+1.2*sin(x*.32+z*.13)+.29*sin(1.31*x-.2*z))
  +lane*.038*sin(z*.23+x*.38)+(1-lane)*(S(d,4,19)*(.095*sin(z*.74+x)*cos(x*.57)+.11*relief)+S(d,35,135)*(.043*d+2.6*sin(.08*z-.16*x)+1.4*cos(.32*x+.25*z)))
 // A broken ridge in the deposit between the probe and the first cut.
 // It arrives with the slide and is cut away in the second digging shot.
 const ridge=.243*S(z,.07,.33)*(1-S(z,.34,.63))*(1-S(abs(x),.87,1.18))*(1+relief+.05*sin(x*23))
 return {x,z,base,slab,mask,relief,ridge,deposit:deposit*(1.08+bank*(relief*(.19+.81*clearance(x,z))+.105*cos(x+z*.94))+.05*relief),
  delay:.12*abs(x)+.41*sin(x*1.5)+.28*sin(3*x+z)+.69}
}
// Both the cut and its blue shading trail the rolling front. The unbroken
// surface ahead of the snow must also support the skis on the approach.
const scour=travel=>S(travel,.4,4.6)
function height(p,t,head){
 const {x,z,base,slab,mask,deposit,delay,relief,ridge}=p
 if(t<=release)return base
 const slip=S(t,release+.034*abs(x),3.7+.034*abs(x))
 const travel=head-z-delay
 const wave=slip*S(travel,0,1.8)*(1-S(travel,3,17))*(1-S(t,9,11.8))
 return base-.88*slab*slip*scour(travel)+(deposit+(t<atScoop?ridge:0))*S(travel,0,4)+mask*wave*(.88+1.6*relief+.14*cos(travel*2+x))
}
// Cut a ramp from downhill. Preserve a cover over the skier until the
// lead rescuer reaches in by hand. Open the airway pocket first and
// widen the cut toward the shoulders, chest and hips in that order.
export const atScoop=45.12,atProbe=49.6,atHead=55.84,atChest=59.45
export const faceSweep=t=>S(t,55.88,57.02)
export const chestSweep=t=>S(t,57.65,atChest)
// The gloves split the crust at the centre, then push outward. The
// underlying field and the snow scattered by hand share this contact time.
function brushTime(dx,z){
 return 56.11+abs(dx)*2.12+.55*abs(z-.035)+.038*sin(55*z+18*dx)+.027*cos(83*dx-24*z)
}
function pit(x,z,t){
 if(t<atScoop)return 0
 // The shovel cuts change between shots. Only the crust touched by
 // the gloves breaks away during the close-up.
 const hands=Number(t>=atHead)
 const dug=hands?1:t>=atProbe?.93:.46
 const work=hands?1:S(dug,-.02,1.02)
 const lip=1.02-1.46*work-.14*hands
 const width=1.02+.164*work+.09*hands
 // Fixed fracture lines at several scales leave ledges and scallops
 // where consecutive shovel cuts meet. Preserve the ramp behind the cut.
 const ripple=.023*sin(z*21+4*x)+.018*cos(x*16+z*8)
 const chip=abs(sin(17*x+12*z)*cos(9*x-21*z))-.38
 const seam=ripple+.063*sin(z*9-3*x)+.077*chip+.024*sin(49*x+31*z)
 const edge=abs(x+.15*hands)+seam
 const side=1-S(edge,width-.092,width+.107+.087*hands)
 const rim=4*side*(1-side)
 const cut=S(z+seam,lip-.146,lip+.19)
 const ramp=1-S(z,.49,2.18)
 const ledge=1-S(abs(z-lip),.04,.38)
 const broken=(.115*chip+.042*cos(16*x+14*z)+.059*sin(10*z-11*x))*(rim+ledge*.68)
 const depth=max(0,min(.12+.69*work+.11*hands+.22*S(z,.36,.83),.91*ramp+.01*hands)+broken*ramp)*cut*side
 const arm=1-S(abs(x+.105),.07,.26)
 const cover=1-S(abs(z)+ripple+.135*S(z,0,.24)-.21*arm,.31,.53)
 // Keep one continuous snow mesh, grain, lighting and contact shadows
 // over the face. Break through locally as the hands pass each point.
 let face=0
 if(hands&&abs(x-.336)<.28&&abs(z)<.28){
  const dx=x-.336,start=brushTime(dx,z)
  face=(1-S(hypot(dx*.96,z)+.012*sin(39*x+22*z)+.009*cos(33*z),.133,.235))*S(t,start,start+.055)
 }
 // Stop at the upper thighs. The bank over the knees and boots stays
 // intact as the companions support the skier into a seated position.
 const chest=Number(t>=atChest)*S(x+ripple,-.76,-.38)
 const crust=(.047*chip+.024*sin(24*x-17*z)+.011*cos(39*z+9*x))
 const limit=.32-.117*S(-x,.22,.52)+.069*S(x,.12,.26)+crust
 const retained=max(0,depth-limit)*cover*(1-max(face,chest))
 const pile=.35*work*exp(-((abs(x)-1.43)**2*12+(z-2.28)**2*2.4))*(1+rough(x,z)*3)
 // The early throws land farther down the side banks. The last loads
 // build up beside the head of the trench as the rescuers advance.
 const flank=(.11*S(dug,.08,.51)*exp(-((z-.53)**2)*3)+.135*S(dug,.5,1)*exp(-((z+.46)**2)*6))
  *exp(-((abs(x)-1.64)**2)*24)*(1+chip*.53)
 return pile+flank-depth+retained
}
export function snowAt(x,z,t){
 return height(sample(x,z),t,front(t))+(t>41?pit(x,z,t):0)
}
// Each cell has the same diagonal. Accumulate the two unnormalised face
// normals in index order, as in computeVertexNormals, but visit only rows
// touched by the moving front. Include one ring of neighbours on both sides.
function updateNormals({position,normal},width,first,last){
 const p=position.array,n=normal.array,stride=3*width
 const start=max(0,Math.floor(first/width)-1)*stride,end=min(n.length,(Math.floor(last/width)+2)*stride)
 n.fill(0,start,end)
 function add(i,x,y,z){
  n[i]+=x;n[i+1]+=y;n[i+2]+=z
 }
 for(let row=max(0,start-stride);row<min(end,n.length-stride);row+=stride){
  const dz=p[row+stride+2]-p[row+2]
  for(let a=row;a<row+stride-3;a+=3){
   const b=a+stride,c=a+3,d=b+3,dx=p[c]-p[a]
   const x=(p[a+1]-p[c+1])*dz,y=dx*dz,z=(p[a+1]-p[b+1])*dx
   const u=(p[b+1]-p[d+1])*dz,w=(p[c+1]-p[d+1])*dx
   if(row>=start){add(a,x,y,z);add(c,x,y,z);add(c,u,y,w)}
   if(b<end){add(b,x,y,z);add(b,u,y,w);add(d,u,y,w)}
  }
 }
 for(let i=start;i<end;i+=3){
  const x=n[i],y=n[i+1],z=n[i+2],f=1/Math.sqrt(x*x+y*y+z*z)
  n[i]=x*f;n[i+1]=y*f;n[i+2]=z*f
 }
 normal.addUpdateRange(start,end-start);normal.needsUpdate=true
}
// Once the flow settles, each shovel cut is a fixed shape. The only
// continuous change is the small pocket under the gloves during the sweep.
function snowPhase(t){
 if(t<=release)return 0
 if(t<12)return t
 if(t<atScoop)return 12
 if(t<atProbe)return atScoop
 if(t<atHead)return atProbe
 if(t<atChest)return min(t,57.2)
 return atChest
}
export function snowfield(scene,grain){
 const mat=new T.MeshStandardMaterial({roughness:.88,vertexColors:true})
 const time={value:0}
 mat.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain};shader.uniforms.time=time
  shader.vertexShader='varying vec3 site;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n site=position;')
  shader.fragmentShader='varying vec3 site; uniform sampler2D grain; uniform float time;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=site.xz+site.y*vec2(.13,.21);
   vec3 drift=texture2D(grain,p*vec2(.087,.24)).rgb-.5;
   vec3 tooth=texture2D(grain,p*1.21+drift.xy*.04).rgb-.5;
   float light=.92+.23*drift.r+.23*drift.g+.18*tooth.g+.13*tooth.r;
   float path=3.1*sin((site.z+46.)*.226);
   float phase=(site.z+46.)*.226;
   float bank=min(1.,1.24*abs(sin(phase)));
   float track=abs(abs(site.x-path)-(.144+.043*bank)*length(vec2(1.,.7*cos(phase))));
   float cut=exp(-track*track*1460.)*(1.-smoothstep(-70.+7.*time,-69.8+7.*time,site.z))*(1.-smoothstep(3.4,5.7,time));
   if(time>=14. && site.z< -1.35){
    float advance=1.-pow(max(0.,1.-(time-14.)*.125),1.64);
    for(int i=0;i<2;i++){
     float side=float(i);
     float start=-29.+2.*side, dist=27.268-1.758*side;
     float f=clamp((site.z-start)/dist,0.,1.);
     float x=mix(-7.9+16.65*side,-.19+2.35*side,f)+(1.-2.*side)*sin(3.14159*f)*(1.24+1.12*sin(10.995574*f));
     float d=abs(abs(site.x-x)-.155);
     cut+=(.76*exp(-1360.*d*d)-.21*exp(-1800.*(d-.054)*(d-.054)))*
       smoothstep(start-.3,start,site.z)*(1.-smoothstep(start+dist*advance-.12,start+dist*advance,site.z));
    }
   }
   diffuseColor.rgb*=vec3(.88,.947,1.)*(light-.32*cut);
  `)
 }
 // Non-uniform sampling keeps the excavation sharp without tessellating
 // the entire slope at shovel scale.
 const axis=(ranges)=>{
  const a=[]
  for(const [lo,hi,n] of ranges)for(let i=0;i<n;i++)a.push(lerp(lo,hi,i/n))
  return a
 }
 const xs=axis([[-180,-16,48],[-16,-2,67],[-2,2,106],[2,16,67],[16,185,48]])
 const zs=axis([[-160,-63,35],[-63,-53,90],[-53,-2,153],[-2,3.5,145],[3.5,18,53],[18,160,50]])
 const g=new T.BufferGeometry(),pos=[],ix=[],colors=[],flow=[],dig=[],soles=[],face=[]
 for(const z of zs)for(const x of xs){
  const i=pos.length/3,n=xs.length,p=sample(x,z)
  pos.push(x,p.base,z);colors.push(1,1,1)
  if(x!==xs.at(-1)&&z!==zs.at(-1))ix.push(i,i+n,i+1,i+1,i+n,i+n+1)
  if(!p.mask)continue
  p.i=i;p.dim=0
  p.inPit=abs(x)<2&&z>=-2&&z<3.5
  flow.push(p)
  if(p.inPit)dig.push(p)
  if(abs(x-.336)<.28&&abs(z)<.28)face.push(p)
  if(z>.65&&z<3.4&&abs(x)<1.17)soles.push(p)
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(ix)
 mesh(scene,g,mat).castShadow=false
 const {position,color}=g.attributes
 g.setAttribute('normal',new T.BufferAttribute(new Float32Array(pos.length),3))
 let last,shaded=false
 return (t,feet=[])=>{
  time.value=t
  const phase=snowPhase(t),contact=feet.length>0
  if(phase===last&&!contact&&!shaded)return
  if(phase!==last){
   let first=position.count,end=-1
   const head=front(t),slope=last===undefined||last<12||phase<12
   const brushing=last>=atHead&&last<atChest&&phase>=atHead&&phase<atChest
   const vertices=slope?flow:brushing?face:dig
   for(const p of vertices){
    const {i,x,z}=p,cut=p.inPit?pit(x,z,t):0
    const y=Math.fround(height(p,t,head)+cut)
    if(position.getY(i)!==y){
     position.setY(i,y)
     first=min(first,i);end=i
    }
    const dim=max(0,-cut)*.53+.22*p.slab*S(t,release,4)*scour(head-z-p.delay)
    p.dim=dim
    color.setXYZ(i,1-dim,1-.74*dim,1-.32*dim)
   }
   color.addUpdateRange(vertices[0].i*3,(vertices.at(-1).i-vertices[0].i+1)*3)
   if(end>=first){
    position.addUpdateRange(first*3,(end-first+1)*3);position.needsUpdate=true
   }
   if(last===undefined)updateNormals(g.attributes,xs.length,0,position.count-1)
   else if(end>=first)updateNormals(g.attributes,xs.length,first,end)
   last=phase
  }
  // Sole shadows change colour only. Restore the unshaded trench on seek.
  if(contact||shaded)for(const {x,z,i,dim:base} of soles){
   let dim=base
   for(const boot of feet){
    const dx=abs(x-boot.x),dz=abs(z-boot.z)
    if(dx<.126&&dz<.235)dim+=boot.shade*(1-S(dx,.03,.126))*(1-S(dz,.098,.235))
   }
   color.setXYZ(i,1-dim,1-.74*dim,1-.32*dim)
  }
  if(contact||shaded)color.addUpdateRange(soles[0].i*3,(soles.at(-1).i-soles[0].i+1)*3)
  shaded=contact
  color.needsUpdate=true
 }
}
function randomSource(){
 let seed=38179
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
// Broken clods left on the two banks and in the spoil. Place the
// clusters once. Each emerges only as digging reaches that patch.
function banks(scene){
 const rand=randomSource(),chips=[]
 for(const side of [-1,1])for(let n=0;n<40;n++){
  const z=-.51+rand()*3.24
  const x=-.09+side*(1.24+.36*rand()+.135*sin(z*6))
  const start=41+10*max(0,1-z*.67)+rand()*2.6
  for(let j=0;j<6;j++){
   const u=x+(rand()-.5)*.29,w=z+(rand()-.5)*.37
   if(abs(u)<1.14&&w>.54)continue
   const r=.015+.104*rand()**3
   chips.push({u,w,r,start,a:rand()*6,b:rand()})
  }
 }
 // Each shovel cut also leaves smaller fragments on the exposed ledge.
 // The next cut removes the ones along the centre of the trench.
 for(let n=0;n<10;n++){
  const start=41+(n+.48)*1.44
  for(let j=0;j<28;j++){
   const u=rand()*1.22-.68,w=1.28-.094*n+.44*rand()
   const r=.012+.059*rand()**3
   const until=min(atHead,abs(u)>.5?start+4.4:start+1.93)
   chips.push({u,w,r,start:start+.22*rand(),until,a:rand()*6,b:rand()})
  }
 }
 const pieces=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshStandardMaterial({color:0xe6efff,flatShading:true}),chips.length)
 scene.add(pieces)
 pieces.frustumCulled=false
 pieces.castShadow=pieces.receiveShadow=true
 const o=new T.Object3D()
 let last
 return t=>{
  pieces.visible=t>41
  if(!pieces.visible||t===last)return
  last=t
  for(const [j,{u,w,r,start,until,a,b}] of chips.entries()){
   const size=r*S(t,start,start+.24)*(until?1-S(t,until-.32,until):1)
   if(!size){
    o.scale.setScalar(0);o.updateMatrix();pieces.setMatrixAt(j,o.matrix)
    continue
   }
   o.position.set(u,snowAt(u,w,t)+size*.11,w)
   o.rotation.set(.7*b,a,.4*sin(a))
   o.scale.set(size*(.8+b),size*.69,size*1.16)
   o.updateMatrix()
   pieces.setMatrixAt(j,o.matrix)
  }
  pieces.instanceMatrix.needsUpdate=true
 }
}
// Fragments leave the surface only on glove contact. Starting them
// inside the crust keeps the untouched snow continuous from every angle.
export function looseSnow(scene){
 const rand=randomSource(),chips=[]
 for(let j=-7;j<=7;j++)for(let k=-6;k<=6;k++){
  const dx=.027*(j+rand()*.8-.4),z=.026*(k+rand()*.8-.4)
  if(hypot(dx,z*1.12)>.175+.024*rand())continue
  const side=dx>0?1:-1,x=.336+dx
  const y=snowAt(x,z,atHead),start=brushTime(dx,z)-.028
  chips.push({x,z,y,start,side,a:rand()*6,r:.008+.011*rand(),speed:.16+.12*rand()})
 }
 const pieces=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({color:0xc9dcef,roughness:.88}),chips.length)
 pieces.frustumCulled=false
 pieces.receiveShadow=true
 scene.add(pieces)
 const o=new T.Object3D()
 return t=>{
  let count=0
  if(t>=atHead&&t<57.2)for(const {x,z,y,start,side,a,r,speed} of chips){
   const f=(t-start)/.42
   if(f<=0||f>=1)continue
   const size=r*(1-S(f,.62,1))
   o.position.set(x+side*speed*f,y-.033+f*(.36+.07*cos(a)-.61*f),z+f*(.2+.07*sin(a)))
   o.rotation.set(a+f*3,2*a+side*f,side*1.6*f+a)
   o.scale.set(size*1.31,size*.65,size*1.38)
   o.updateMatrix()
   pieces.setMatrixAt(count++,o.matrix)
  }
  pieces.visible=count>0
  pieces.count=count
  if(count)pieces.instanceMatrix.needsUpdate=true
 }
}
function plume(scene,rand){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128
 const ctx=canvas.getContext('2d')
 for(let i=0;i<220;i++){
  const a=rand()*PI*2,r=rand()**.7*43,x=64+cos(a)*r,y=64+sin(a)*r,size=5+rand()*18
  const b=ctx.createRadialGradient(x,y,0,x,y,size)
  b.addColorStop(0,'rgba(255,255,255,.55)');b.addColorStop(1,'rgba(255,255,255,0)')
  ctx.fillStyle=b;ctx.fillRect(x-size,y-size,size*2,size*2)
 }
 const map=new T.CanvasTexture(canvas)
 const clouds=Array.from({length:132},(_,i)=>{
  const m=new T.SpriteMaterial({map,depthWrite:false,rotation:rand()*6.28})
  const b=new T.Sprite(m);scene.add(b)
  return {b,m,x:rand()*2-1,k:rand(),phase:rand(),spray:i<19}
 })
 return (t,skier)=>{
  for(const {b,m,x,k,phase,spray} of clouds){
   const f=spray?1-S(t,5.1,6.1):S(t,3.7,5.3)*(1-S(t,9.3+k*1.9,13.8))
   b.visible=f>.001
   if(!b.visible)continue
   const age=spray?(phase+t*1.75)%1:(phase+t*.43)%1
   const z=spray?skier.z-age*3.4:front(t)-k*16+age*2.6-1.4*abs(x)-3.5*(1-S(t,6.42,7.27))
   // Powder kicks out of the loaded ski and drifts across the wake.
   const load=sin((z+46)*.226)
   const u=spray?arc(z)+Math.sign(x)*.15+age*(.53*x+.83*load):x*(9+3*age)
   const y=snowAt(u,z,t)
   b.position.set(u,y+(spray?.48:2.1)*age,z)
   b.scale.setScalar(spray?.2+age*(.59+.56*abs(load)):2.6+age*5.7)
   m.opacity=f*(spray?.4+.32*x*load:.62+.25*S(t,6.42,7.27))*sin(PI*age)
   m.color.setScalar(.66+.31*age)
  }
 }
}
// A fractured slab with chipped corners. Deform the actual vertices so
// the shadow silhouette agrees with the visible surface. Coincident
// corners use the same local coordinates, keeping the hull watertight.
function slabFragments(grain,count){
 const g=new T.DodecahedronGeometry(1),{position:p,normal:n}=g.attributes
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const r=.95+.15*sin(8*x+7*y+5*z)+.08*cos(4*z-7*x)
  p.setXYZ(i,r*x+.19*y,r*y-.12*x*z,r*z+.14*x*y)
 }
 g.computeVertexNormals()
 const a=new T.Vector3(),b=new T.Vector3()
 for(let i=0;i<n.count;i++){
  // Keep the broken planes legible under a softer rind of fresh snow.
  a.fromBufferAttribute(n,i).lerp(b.fromBufferAttribute(p,i).normalize(),.54).normalize()
  n.setXYZ(i,a.x,a.y,a.z)
 }
 const m=new T.MeshStandardMaterial({color:0xe5f0ff,roughness:.91})
 m.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain}
  // Grain travels with the fragment as it tumbles. Keep its metre scale
  // across different sizes and avoid a repeated patch on nearby blocks.
  shader.vertexShader='varying vec3 crust;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float radius=length(instanceMatrix[2].xyz)/1.33;
   crust=position*radius+fract(float(gl_InstanceID)*vec3(.713,.491,.329));
  `)
  shader.fragmentShader='varying vec3 crust;uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 q=vec2(crust.x+.69*crust.z,crust.y-.42*crust.z);
   vec3 shell=texture2D(grain,q*vec2(.7,1.9)).rgb-.5;
   vec3 grit=texture2D(grain,q*3.4+shell.xy*.09).rgb-.5;
   diffuseColor.rgb*=clamp(.94+.39*shell.b+.21*shell.r+.26*grit.g,.61,1.12);
  `)
 }
 return new T.InstancedMesh(g,m,count)
}
export function debris(scene,grain,compact){
 const field=snowfield(scene,grain),rand=randomSource(),clouds=plume(scene,rand),rubble=banks(scene),brush=looseSnow(scene)
 const count=compact?870:1750
 const blocks=slabFragments(grain,count)
 scene.add(blocks);blocks.castShadow=blocks.receiveShadow=true;blocks.frustumCulled=false
 const parts=Array.from({length:count},()=>{
  const x=rand()*2-1,k=rand(),r=.035+.49*rand()**3
  return {x,k,r,a:rand()*6,b:rand(),stop:rand()}
 })
 const o=new T.Object3D()
 let settled=false
 return (t,skier,feet)=>{
  field(t,feet);clouds(t,skier);rubble(t);brush(t)
  blocks.visible=t>release
  if(!blocks.visible||settled&&t>=11.5)return
  settled=t>=11.5
  const head=front(t)
  for(const [i,{x,k,r,a,b,stop}] of parts.entries()){
   const f=S(t,3.1+.44*b,5.1),end=11-stop*36
   const z=lerp(-59+k*2,max(-59+k*2,min(end,head-18*k-2*b)),f)
   const u=x*(9+2.6*f)+.55*sin(a+z*.4)
   const moving=f*(1-S(head-18*k-2*b,end-2,end))*(1-S(t,9.4,11.4))
   const clear=lerp(1,.055+.945*clearance(u,end),S(t,8,11.4))
   const size=r*clear*(1-.44*abs(sin(a)))*S(hypot(u,z*.66),1.85,4.2)*S(t,3.1+.44*b,3.88+.44*b)
   o.position.set(u,snowAt(u,z,t)+moving*b*abs(sin(t*4+a))*1.16-.24*size,z)
   o.rotation.set(a+z*.47,b*5+a,z*.31)
   o.scale.set(size*(.82+b),size*.63,size*1.33);o.updateMatrix()
   blocks.setMatrixAt(i,o.matrix)
  }
  blocks.instanceMatrix.needsUpdate=true
 }
}
