// Aiguille du Midi cable car from Chamonix to the summit, built from dist/station.json (see tools/station.py)
import * as T from 'three'
import {highCabins} from './lifts.js'
import {LineSegments2} from 'three/addons/lines/LineSegments2.js'
import {LineSegmentsGeometry} from 'three/addons/lines/LineSegmentsGeometry.js'
import {LineMaterial} from 'three/addons/lines/LineMaterial.js'
const V=T.Vector3
// name: [colour, surface pattern]. Patterns: 0 plain, 1 cladding, 2 planks, 3 concrete, 4 ribbed roof, 5 metal, 6 snow, 7 glass
const mats={
 clad:['#553a33',1],dark:['#201c20',0],concrete:['#a39d94',3],plaster:['#d3cec4',3],deck:['#b39c7c',2],timber:['#a08a70',2],
 roof:['#694239',4],terracotta:['#92563f',4],glazed:['#76503f',8],steel:['#8f979d',5],redsteel:['#5f332b',0],zinc:['#c3cbd2',5],
 gold:['#b9782a',5],snow:['#f7fbff',6],glass:['#a9d3e6',7],loggia:['#67392e',8],cabin:['#3b4147',9],cabinroof:['#596067',0],skirt:['#b8261f',0],sign:['#d92c1d',0],soffit:['#8f3a2c',0],
 pylon:['#5b636a',0],band:['#b9c0c5',0],panel:['#b7b2a5',1],zincroof:['#a4a8aa',4],greyroof:['#7f8486',4],brownroof:['#7d6d5b',2],
 cream:['#c9b48d',3],chalet:['#7a5a40',2],slate:['#6d7276',11],tile:['#6b5145',11],tube:['#9aa3aa',10]
}
const color=new T.Color()
export function bucket(){
 const d={position:[],normal:[],color:[],info:[]}
 // info: u and v in metres along the face, pattern, window rows
 function tri(pts,n,m,uv,win=0){
 const [c,k]=mats[m];color.set(c).convertLinearToSRGB()
 pts.forEach((p,i)=>{d.position.push(...p);const q=n.isVector3?n:n[i];d.normal.push(q.x,q.y,q.z);d.color.push(color.r,color.g,color.b);d.info.push(uv[i][0],uv[i][1],k,win)})
 }
 function quad(a,b,c,e,m,win=0,n){
 const A=new V(...a),u=new V(...b).sub(A),v=new V(...e).sub(A),w=new V(...c).sub(A)
 n??=u.clone().cross(w).normalize()
 const L=u.length()||w.length(),H=v.length(),uv=[[0,0],[L,0],[L,H],[0,H]]
 tri([a,b,c],n,m,[uv[0],uv[1],uv[2]],win);tri([a,c,e],Array.isArray(n)?[n[0],n[2],n[3]]:n,m,[uv[0],uv[2],uv[3]],win)
 }
 function geometry(){
 const g=new T.BufferGeometry()
 for(const [k,a] of Object.entries(d))g.setAttribute(k,new T.Float32BufferAttribute(a,k==='info'?4:3))
 return g
 }
 return {tri,quad,geometry,d}
}
function beam(o,a,b,w,h,m){
 const A=new V(...a),B=new V(...b),dir=B.clone().sub(A).normalize()
 const s=Math.abs(dir.y)>.98?new V(1,0,0):new V(-dir.z,0,dir.x).normalize(),t=dir.clone().cross(s).normalize()
 const c=P=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>P.clone().addScaledVector(s,i*w/2).addScaledVector(t,j*h/2).toArray())
 const p=c(A),q=c(B)
 for(let i=0;i<4;i++){
 const j=(i+1)%4,n=new V(...p[i]).add(new V(...p[j])).multiplyScalar(.5).sub(A).normalize()
 o.quad(p[i],q[i],q[j],p[j],m,0,n)
 }
 o.quad(...p,m,0,dir.clone().negate());o.quad(...q,m,0,dir)
}
function rail(o,a,b){
 const A=new V(...a),B=new V(...b),L=A.distanceTo(B),n=Math.max(1,Math.round(L/1.8))
 for(let i=0;i<=n;i++){const p=A.clone().lerp(B,i/n);beam(o,p.toArray(),[p.x,p.y+1.1,p.z],.07,.07,'steel')}
 for(const y of [.4,.75,1.1])beam(o,[A.x,A.y+y,A.z],[B.x,B.y+y,B.z],.05,.05,'steel')
}
function prism(o,fine,p,glass){
 let P=p.p.map(([x,z],i)=>[x,z,p.y0[i]??p.y0,p.y1[i]??p.y1])
 // wind so that outward normals can be derived from edge direction
 const area=P.reduce((s,a,i)=>{const b=P[(i+1)%P.length];return s+a[0]*b[1]-b[0]*a[1]},0)
 if(area<0)P.reverse()
 const out=p.m==='glass'?glass:o
 P.forEach((a,i)=>{
 const b=P[(i+1)%P.length],n=new V(b[1]-a[1],0,a[0]-b[0]).normalize()
 const top=p.wall||0
 out.quad([a[0],a[2],a[1]],[b[0],b[2],b[1]],[b[0],b[3]+top,b[1]],[a[0],a[3]+top,a[1]],p.m,p.win||0,n)
 if(top){ // parapet inside face and coping
 const t=.22,ax=a[0]-n.x*t,az=a[1]-n.z*t,bx=b[0]-n.x*t,bz=b[1]-n.z*t
 o.quad([bx,b[3],bz],[ax,a[3],az],[ax,a[3]+top,az],[bx,b[3]+top,bz],p.m,0,n.clone().negate())
 o.quad([a[0],a[3]+top,a[1]],[b[0],b[3]+top,b[1]],[bx,b[3]+top,bz],[ax,a[3]+top,az],'roof',0,new V(0,1,0))
 }
 if(p.rail)rail(fine,[a[0]-n.x*.1,a[3],a[1]-n.z*.1],[b[0]-n.x*.1,b[3],b[1]-n.z*.1])
 })
 const tris=T.ShapeUtils.triangulateShape(P.map(a=>new T.Vector2(a[0],a[1])),[])
 for(const t of tris)for(const [k,s] of [[3,1],[2,-1]]){
 const q=t.map(i=>[P[i][0],P[i][k],P[i][1]])
 const n=new V(...q[1]).sub(new V(...q[0])).cross(new V(...q[2]).sub(new V(...q[0]))).normalize();if(n.y*s<0)n.negate()
 const [e,f]=P,l=Math.hypot(f[0]-e[0],f[1]-e[1]),ux=(f[0]-e[0])/l,uz=(f[1]-e[1])/l
 out.tri(q,n,s>0?p.r:p.m==='clad'?'dark':p.m,q.map(v=>[v[0]*ux+v[2]*uz,v[2]*ux-v[0]*uz]))
 }
}
function lathe(o,p){
 const N=36,[cx,cz]=p.c
 for(let k=0;k<p.prof.length-1;k++){
 const [r,y]=p.prof[k],[R,Y,m]=p.prof[k+1],l=Math.hypot(R-r,Y-y);if(l<1e-4)continue
 for(let i=0;i<N;i++){
 const f=(j,q,h)=>[cx+Math.cos(j*2*Math.PI/N)*q,h,cz+Math.sin(j*2*Math.PI/N)*q]
 const n=j=>new V(Math.cos(j*2*Math.PI/N)*(Y-y),r-R,Math.sin(j*2*Math.PI/N)*(Y-y)).normalize(),a=n(i),b=n(i+1)
 o.quad(f(i,r,y),f(i+1,r,y),f(i+1,R,Y),f(i,R,Y),m,0,[a,b,b,a])
 }}
}
function tube(o,p){
 const A=new V(...p.a),B=new V(...p.b),N=20,dir=B.clone().sub(A).normalize(),s=new V(-dir.z,0,dir.x),L=A.distanceTo(B),M=Math.round(L/2.4)
 const at=(P,i)=>{const t=i*2*Math.PI/N;return P.clone().addScaledVector(s,Math.cos(t)*p.r).add(new V(0,Math.sin(t)*p.r,0))}
 const n=i=>{const t=i*2*Math.PI/N;return s.clone().multiplyScalar(Math.cos(t)).add(new V(0,Math.sin(t),0))}
 for(let i=0;i<N;i++){
 // u runs along the tube, v around it, so that the shader can place frames and glazing
 const q=[at(A,i),at(B,i),at(B,i+1),at(A,i+1)].map(v=>v.toArray()),uv=[[0,i/N],[L,i/N],[L,(i+1)/N],[0,(i+1)/N]],m=[n(i),n(i),n(i+1),n(i+1)]
 for(const t of [[0,1,2],[0,2,3]])o.tri(t.map(k=>q[k]),t.map(k=>m[k]),'tube',t.map(k=>uv[k]))
 }
}
// surface shader for buildings and steelwork
export const structure=(uniforms,glsl,extra={})=>new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexColors:true,vertexShader:`
attribute vec4 info;varying vec4 face;varying vec3 world,nrm,tint;
void main(){world=position;nrm=normal;tint=color;face=info;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
 fragmentShader:`
uniform sampler2D grain,midi,sunMap;uniform vec3 mode;uniform vec4 place;
varying vec4 face;varying vec3 world,nrm,tint;
${glsl}
float surface(vec2 p){
 vec2 q=(p-place.xy)/place.z;
 if(max(abs(q.x-.5),abs(q.y-.5))>.499)return 0.;
 return dot(texture2D(midi,q+.5/vec2(textureSize(midi,0))).rgb,vec3(6528.,25.5,25.5));
}
float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
// antialiased line of width w at the start of each period
float seam(float x,float period,float w){
 float f=fwidth(x)+1e-4,d=abs(fract(x/period+.5)-.5)*period;
 return (1.-smoothstep(w*.5,w*.5+f,d))*min(1.,w/f);
}
float box(vec2 p,vec2 half_){vec2 f=fwidth(p)+1e-4,d=smoothstep(half_+f*.5,half_-f*.5,abs(p));return d.x*d.y;}
void main(){
 vec3 ray=world-cameraPosition;float dist=length(ray);vec3 v=-ray/dist;
 vec3 n=normalize(nrm);if(dot(n,v)<0.)n=-n;
 vec3 sun=sunDir();
 float u=face.x,w=face.y,kind=floor(face.z+.5),glassy=0.,snowy=0.;
 vec3 c=tint;
 vec3 g=texture2D(grain,vec2(u,w)/9.+world.xz/37.).rgb,big=texture2D(grain,(world.xz+world.y)/61.).rgb;
 c*=.86+.28*g.b;
 if(kind==1.){ // weathered brown sheet with standing seams
 c*=1.-.35*seam(u,.62,.05);c*=1.-.22*seam(w,3.1,.07);c*=.84+.32*big.b;
 }else if(kind==2.){
 float id=floor(w/.3);c*=.82+.3*hash(vec2(id,2.));c*=1.-.38*seam(w,.3,.035);
 snowy=.72*smoothstep(.46,.68,big.b)*step(.5,n.y);
 }else if(kind==3.){
 c*=1.-.16*seam(w,1.25,.05)-.1*seam(u,2.5,.05);c*=.78+.38*big.b;
 c=mix(c,c*vec3(.74,.56,.42),.5*smoothstep(.5,.75,texture2D(grain,vec2(u/6.,w/70.)).b));
 snowy=step(.7,n.y)*.8;
 }else if(kind==4.){
 c*=1.-.33*seam(u,.55,.06);snowy=.5*smoothstep(.5,.62,big.b)*step(.4,n.y);
 }else if(kind==11.){ // snow-covered pitched roof, blown clear in places
 c*=1.-.25*seam(w,.4,.05);snowy=smoothstep(.3,.42,big.b+.25*g.b)*.95;
 }else if(kind==5.){
 c*=1.-.25*seam(w,1.85,.06);c*=.8+.4*big.b;
 }else if(kind==6.){snowy=1.;
 }else if(kind==8.){ // glazed gallery: strip window above a solid sill
 float band=smoothstep(1.1,1.16,w)*(1.-smoothstep(2.5,2.56,w))*(1.-seam(u,1.3,.13));glassy=band;c*=1.-.25*seam(u,.5,.04);
 }else if(kind==9.){
 glassy=smoothstep(.62,.66,w)*(1.-smoothstep(1.78,1.82,w))*(1.-seam(u,1.28,.1));
 }else if(kind==10.){ // Le Tube: steel hoops, glazed upper flanks
 float a=w<.5?abs(w-.25):1.;glassy=smoothstep(.085,.095,a)*(1.-smoothstep(.225,.235,a))*(1.-seam(u,2.4,.28));
 c*=1.-.3*seam(u,1.2,.05);snowy=(1.-smoothstep(.05,.08,a))*.8;
 }
 if(face.w>.5&&face.w<1.5&&kind!=4.){ // windows on a 3.1 m storey grid
 vec2 cell=floor(vec2(u/2.7,w/3.1)),q=vec2((fract(u/2.7)-.5)*2.7,(fract(w/3.1)-.55)*3.1);
 float on=step(.5,hash(cell+floor(tint.rg*50.)))*step(.7,abs(1.-abs(n.y)));
 float frame=box(q,vec2(.72,.78))*on;glassy=box(q,vec2(.6,.66))*on;
 c=mix(c,vec3(.2,.15,.14),frame);
 }
 // march towards the sun through the baked surface plus structure heights
 float light=1.,t=.5;vec3 o=world+n*.55;
 for(int i=0;i<26;i++){
 vec3 p=o+sun*t;light=min(light,smoothstep(-.35-.02*t,.15,p.y-surface(p.xz)));t*=1.235;
 }
 if(place.w<.5)light*=dot(mode,texture2D(sunMap,(world.xz+vec2(11000.,11600.))/25600.).rgb); // shade of the mountains
 float nd=max(dot(n,sun),0.);
 // sky visibility estimated from surrounding heights
 float open_=0.;
 for(int i=0;i<6;i++){
 float a=float(i)*1.0472;vec3 p=world+n*1.2+vec3(cos(a)*3.5,1.6,sin(a)*3.5);
 open_+=smoothstep(-3.,1.,p.y-surface(p.xz))/6.;
 }
 c=mix(c,vec3(.95,.975,1.),snowy);
 vec3 ambient=skyLight()*(.72+.28*n.y)*mix(.5,1.,open_);
 vec3 lit=c*(ambient+sunLight()*light*pow(nd,.72));
 vec3 r=reflect(-v,n);
 float fres=pow(1.-max(dot(n,v),0.),4.);
 vec3 sky=mix(vec3(.60,.72,.84),vec3(.16,.33,.55),smoothstep(-.1,.7,r.y));sky=mix(sky,vec3(.88,.63,.55),mode.z*(1.-max(r.y,0.)));
 float glint=pow(max(dot(r,sun),0.),90.)*light;
 lit=mix(lit,mix(vec3(.05,.07,.09),sky,.28+.6*fres)+sunLight()*glint*1.4,glassy);
 if(kind==5.)lit=lit*.78+sky*c*.3+sunLight()*pow(max(dot(r,sun),0.),22.)*light*.5*c;
 lit-=max(lit-.89,vec3(0.))*.68;
 float alpha=1.;
 if(kind==7.){lit=mix(vec3(.55,.75,.85)*(.5+.5*light),sky,.5)+glint;alpha=.26+.5*fres+glint+.5*max(seam(u,2.6,.09),seam(w,2.6,.09));}
 gl_FragColor=vec4(atmosphere(lit,ray,dist,v,sun),alpha);
}`,...extra})
export function loadStation(){
 return fetch('station.json?v=carriages1').then(r=>{if(!r.ok)throw Error('station.json '+r.status);return r.json()})
}
export function station(spec,scene,uniforms,glsl,extra,onCables){
 onCables?.(spec.cables)
 // Cull the distant Panoramic steelwork independently from the Midi.
 uniforms=[...uniforms,uniforms[0]]
 const sets=uniforms.map(()=>({solid:bucket(),fine:bucket(),glass:bucket(),box:new T.Box3()}))
 for(const p of spec.parts){
 const {solid,fine,glass,box}=sets[p.s||0]
 if(p.t==='prism'){prism(solid,fine,p,glass);box.expandByPoint(new V(p.p[0][0],p.y1[0]??p.y1,p.p[0][1]))}
 else if(p.t==='lathe')lathe(solid,p)
 else if(p.t==='tube')tube(solid,p)
 else{
 beam(p.fine?fine:solid,p.a,p.b,p.w,p.h,p.m)
 if(p.rail){
 const [ax,ay,az]=p.a,[bx,by,bz]=p.b,l=Math.hypot(bx-ax,bz-az),sx=-(bz-az)/l*p.w/2,sz=(bx-ax)/l*p.w/2
 for(const s of [-1,1])rail(fine,[ax+sx*s,ay+.1,az+sz*s],[bx+sx*s,by+.1,bz+sz*s])
 }}
 }
 const material=(uniforms,extra)=>structure(uniforms,glsl,extra)
 const group=new T.Group(),mesh=(b,m)=>{const x=new T.Mesh(b.geometry(),m);group.add(x);return x}
 const details=sets.map((s,i)=>{
 const m=material(uniforms[i]);mesh(s.solid,m)
 if(s.glass.d.position.length)mesh(s.glass,material(uniforms[i],{transparent:true,depthWrite:false})).renderOrder=20
 return {fine:mesh(s.fine,m),box:s.box}
 })
 // cables: 0 Panoramic and its supports, 1 upper section, 2 lower section, 3 service line
 const wires=[0,1,2,3].map(g=>{
 const seg=[],path=[]
 for(const [k,...c] of spec.cables)if(k===g)for(let i=1;i<c.length;i++){seg.push(...c[i-1],...c[i]);path.push(new V(...c[i]))}
 const wire=new LineMaterial({color:0x2a3440,linewidth:g===3?.8:1.15,transparent:true,opacity:.8,depthWrite:false})
 // Attenuate sub-pixel wires against distant bright snow.
 wire.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('float alpha = opacity;',
   'float alpha = opacity*(.11+.89/(1.+pow(.0033/max(.000001,gl_FragCoord.w),1.25)));')
 }
 const line=new LineSegments2(new LineSegmentsGeometry().setPositions(seg),wire);line.renderOrder=9;group.add(line)
 return {line,wire,path,far:g===3?3500:7500}
 })
 const vehicles=highCabins(group,spec.cabins,uniforms[0],extra,glsl)
 scene.add(group)
 return camera=>{ // railings, lattice and wires shimmer below a pixel, so drop them with distance
 vehicles(camera.position)
 for(const {fine,box} of details)fine.visible=box.distanceToPoint(camera.position)<1000
 for(const {line,wire,path,far} of wires){
 const d=Math.sqrt(path.reduce((m,p)=>Math.min(m,p.distanceToSquared(camera.position)),1e12))
 line.visible=d<far;wire.opacity=.8*Math.min(1,Math.max(0,(far-d)/(far*.6)))
 }
 }
}

// The Plan de l’Aiguille model is separate from the ski area obstacles.
// Include the platform and the upper terminal in the outing camera check.
export function planStation(solid){
 return (x,z,r)=>x>1064-r&&x<1091.5+r&&z>-960-r&&z< -932+r?2322:solid(x,z,r)
}

// Clip isolated survey spikes on the level snow apron just east of the
// platform. Both the rendered grid and the foot sampler read these bytes.
export function planApron(bytes,n){
 const s=840/n
 for(let j=Math.floor(722/s);j<=733/s;j++)for(let i=Math.floor(625/s);i<=637/s;i++){
  const r=Math.hypot((470+i*s-1101)/5,(-1670+j*s+943)/4.2)
  if(r>=1)continue
  const p=4*(i+n*j),h=bytes[p]*256+bytes[p+1]
  const y=Math.round(h-Math.max(0,h-23065)*(1-T.MathUtils.smoothstep(r,.5,1)))
  bytes[p]=y>>8;bytes[p+1]=y&255
 }
}
