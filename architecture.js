// Metre-scale architectural drawings. Local +Z is the principal façade.
// Four vertices per panel, one indexed batch per building including signs.
// The first two index ranges retain the silhouette and then the fenestration.
import * as T from 'three'
import {localLight} from './shadows.js'
import {sunAim,sunUp,lampTime} from './daylight.js'

export const stone=1,planks=2,boards=3,zinc=4,snow=5,glass=6,panel=7,letter=8
export const iron=0x32353a,wood=0x714732,oak=0x986039,umber=0x442d25,
 granite=0xa49788,slate=0x525861,cream=0xede0c5,red=0xa12725,white=0xf5f9ff
const sides=[-1,1]
export function drawing(labels){
 const xyz=[],uv=[],paint=[],ranges=[[],[],[]]
 let origin=[0,0,0],angle=0
 function point(x,y,z){
  const c=Math.cos(angle),s=Math.sin(angle)
  return [origin[0]+x*c-z*s,origin[1]+y,origin[2]+x*s+z*c]
 }
 function at(x,y,z,a,fn){
  const p=origin
  origin=point(x,y,z);angle+=a
  fn()
  angle-=a;origin=p
 }
 function quad(a,b,c,d,colour,kind=0,lod=0,coords){
  const i=xyz.length/3
  // Use one seed per pane, so the glow never changes halfway across it.
  if(kind===glass)colour=(colour&0xffff00)|(i/4%251)
  for(const p of [a,b,c,d]){
   xyz.push(...point(...p))
   paint.push(colour>>16,colour>>8&255,colour&255,kind)
  }
  if(coords)uv.push(...coords)
  else uv.push(0,0,1,0,1,1,0,1)
  ranges[lod].push(i,i+1,i+2,i,i+2,i+3)
 }
 function face(x,y,z,w,h,col,kind=0,lod=1){
  const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2
  quad([l,b,z],[r,b,z],[r,t,z],[l,t,z],col,kind,lod)
 }
 // Connect two horizontal rectangles. The upper one may narrow to a ridge.
 function loft(x,y,z,w,d,X,Y,Z,W,D,col,kind=0,lod=0){
  const loop=(u,v,t,a,b)=>[[-1,1],[1,1],[1,-1],[-1,-1]].map(([i,j])=>[u+i*a/2,v,t+j*b/2])
  const base=loop(x,y,z,w,d),cap=loop(X,Y,Z,W,D)
  for(let i=0;i<4;i++){
   const j=(i+1)%4
   quad(base[i],base[j],cap[j],cap[i],col,kind,lod)
  }
  quad(...base.reverse(),col,kind,lod)
  if(D*W)quad(...cap,col,kind,lod)
 }
 function box(x,y,z,w,h,d,col,kind=0,lod=0){
  loft(x,y-h/2,z,w,d,x,y+h/2,z,w,d,col,kind,lod)
 }
 function beam(a,b,r,col=iron,lod=2,kind=0){
  const u=new T.Vector3(...a),v=new T.Vector3(...b),dir=v.clone().sub(u).normalize()
  const e=dir.clone().cross(Math.abs(dir.y)>.9?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize().multiplyScalar(r/2)
  const f=dir.clone().cross(e)
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,t])=>e.clone().multiplyScalar(s).addScaledVector(f,t))
  const p=corners.map(c=>u.clone().add(c).toArray()),q=corners.map(c=>v.clone().add(c).toArray())
  for(let i=0;i<4;i++)quad(p[i],p[(i+1)%4],q[(i+1)%4],q[i],col,kind,lod)
 }
 function roof(x,y,z,w,d,rise,hip=0,depth=.26){
  // Thin slate under the snow, with a projecting lip all around.
  const ridge=w-2*hip
  for(const s of sides){
   const l=x-w/2,r=x+w/2,a=x-ridge/2,b=x+ridge/2,e=z+s*d/2
   const skin=(h,col,kind)=>{
    quad([l,y+h,e],[r,y+h,e],[b,y+rise+h,z],[a,y+rise+h,z],col,kind)
    if(hip)quad([x+s*w/2,y+h,z-d/2],[x+s*w/2,y+h,z+d/2],[x+s*ridge/2,y+rise+h,z],[x+s*ridge/2,y+rise+h,z],col,kind)
   }
   skin(-.13,umber,0);skin(depth,white,snow)
   box(x,y-.04,e,w,.19,.16,iron)
   box(x,y+depth/2+.03,e,w+.05,depth,.11,white,snow)
   if(!hip)for(const k of sides){
    const u=x+k*w/2
    quad([u,y-.13,e],[u,y+rise-.13,z],[u,y+rise+depth,z],[u,y+depth,e],slate)
    beam([u,y+depth,e],[u,y+rise+depth,z],.105,white,1)
   }
   if(hip){
    box(x+s*w/2,y-.04,z,.16,.19,d,iron)
    box(x+s*w/2,y+depth/2+.03,z,.11,depth,d,white,snow)
   }
  }
 }
 function chimney(x,y,z,w=.75){
  box(x,y-.65,z,w,2.7,w,slate,zinc,1)
  box(x,y+.67,z,w+.24,.15,w+.24,iron,0,1)
  box(x,y+.8,z,w+.21,.13,w+.21,white,snow,1)
 }
 function sign(name,x,y,z,w,h,col=cream,bg=umber,relief=.01){
  if(!labels.includes(name))labels.push(name)
  box(x,y,z,w,h,.09,bg,0,2)
  face(x,y,z+.045+relief,w*.96,h*.82,col,letter+labels.indexOf(name),2)
 }
 function windowBay(x,y,z,w,h,shutter=0,trim=cream){
  face(x,y-.025,z+.013,w+.29,h+.29,0x382d28)
  face(x,y,z+.028,w+.18,h+.18,trim)
  face(x,y,z+.053,w,h,0x293f53,glass)
  for(const s of sides)box(x+s*(w/2+.033),y,z+.072,.07,h+.08,.098,trim,0,2)
  box(x,y+h/2+.067,z+.085,w+.24,.115,.15,trim,0,2)
  box(x,y-h/2-.09,z+.105,w+.34,.13,.29,slate,0,2)
  box(x,y-h/2-.006,z+.133,w+.33,.075,.285,white,snow,2)
  if(shutter)for(const s of sides){
   const u=x+s*(w*.75+.13)
   face(u,y,z+.04,w*.49,h+.14,shutter,planks)
   if(shutter===red&&trim===iron){
    for(const j of sides)face(u,y+j*h*.25,z+.06,w*.37,h*.44,cream,0,1)
   }else for(const j of sides)face(u,y+j*h*.32,z+.065,w*.48,.074,iron,0,2)
  }
 }
 function door(x,y,z,col=umber){
  box(x,y+1.1,z+.08,1.42,2.32,.19,iron,0,1)
  face(x,y+1.07,z+.19,1.2,2.14,col,planks)
  face(x,y+1.51,z+.21,.85,.85,iron,glass)
  box(x+.4,y+1,z+.24,.24,.055,.12,cream,0,2)
  for(let i=0;i<3;i++)box(x,y-.11-i*.18,z+.3+i*.32,1.85,.22,.52,granite,stone,1)
 }
 function rail(x,y,z,w,col=iron,h=1.04){
  const count=Math.ceil(w/1.85)
  for(let i=0;i<=count;i++)box(x+w*(i/count-.5),y+h/2,z,.085,h,.085,col,0,2)
  for(const k of [.37,.7,1])box(x,y+h*k,z,w+.08,.075,.075,col,0,2)
  box(x,y+h+.055,z,w,.05,.083,white,snow,2)
 }
 function deck(x,y,z,w,d,col=iron,tables=0,braced=false){
  box(x,y-.22,z,w,.35,d,wood,boards,1)
  box(x,y-.025,z,w,.08,d,white,snow,1)
  rail(x,y,z+d/2,w,col)
  for(const s of sides)at(x+s*(w/2-.05),y,z,s*Math.PI/2,()=>rail(0,0,0,d,col))
  const n=Math.ceil(w/3.2)
  for(let i=0;i<=n;i++){
   const u=x+(w-.32)*(i/n-.5)
   if(!braced)box(u,y-3.06,z+d/2-.25,.18,6.12,.18,col,0,1)
   beam([u,y-2,z-d/2],[u,y-.34,z+d/2-.25],.15,col,1)
  }
  for(let i=0;i<tables;i++){
   const u=x+w*((i+.5)/tables-.5)
   box(u,y+.77,z,1.9,.12,.72,oak,0,2)
   for(const s of sides){
    box(u+s*.7,y+.36,z,.14,.72,1.63,wood,0,2)
    box(u,y+.46,z+s*.73,1.94,.11,.32,wood,0,2)
   }
  }
 }
 function geometry(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('paint',new T.Uint8BufferAttribute(paint,4))
  g.setIndex(ranges.flat())
  g.userData.counts=[ranges[0].length,ranges[0].length+ranges[1].length,g.index.count]
  g.computeBoundingBox();g.computeBoundingSphere()
  return g
 }
 return {at,quad,face,loft,box,beam,roof,chimney,sign,windowBay,door,rail,deck,geometry}
}

export function mountainMaterial(labels,u,extra,font="Georgia, serif",surface=""){
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=64*labels.length
 const ctx=canvas.getContext('2d')
 ctx.font='bold 46px '+font;ctx.fillStyle='white';ctx.textAlign='center'
 labels.forEach((s,i)=>ctx.fillText(s,256,64*i+47,501))
 const names=new T.CanvasTexture(canvas);names.flipY=false;names.anisotropy=4
 return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...extra,mode:u.mode,sunMap:u.sunMap,grain:u.grain,names:{value:names}},
 vertexShader:`
 attribute vec4 paint;
 varying vec3 world,base,local;
 varying vec2 st;
 flat varying int code;
 void main(){
  local=position;
  world=(modelMatrix*vec4(position,1.)).xyz;
  base=paint.rgb/255.;code=int(paint.w);st=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`,
 fragmentShader:localLight+`
 varying vec3 world,base,local;
 varying vec2 st;
 flat varying int code;
 uniform sampler2D grain,names,sunMap;
 uniform vec3 mode;
 float randAt(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
 void main(){
  if(shadowView){gl_FragColor=encodeDepth();return;}
  vec3 n=normalize(cross(dFdx(world),dFdy(world))),v=cameraPosition-world;
  float d=length(v);
  if(d>3300.&&randAt(floor(gl_FragCoord.xy))<smoothstep(3300.,4350.,d))discard;
  // Compute the cladding coordinates in metres near the local origin.
  // Using world-space derivatives here makes the courses crawl at 15 km.
  vec3 wall=normalize(cross(dFdx(local),dFdy(local)));
  vec2 p=vec2(dot(local.xz,vec2(wall.z,-wall.x)),local.y);
  float aa=length(fwidth(p)),fine=1.-smoothstep(.05,.46,aa);
  float dust=texture2D(grain,(abs(n.y)>.65?world.xz:p)*.21).b-.5;
  vec3 c=base*(1.+dust*.23),glow=vec3(0.);
  if(code==1){
   vec2 q=p*vec2(1.26,2.77);
   q.x+=.51*floor(q.y);
   vec2 edge=abs(fract(q)-.5);
   c*=1.+fine*(.3*(randAt(floor(q))-.5)-.27*smoothstep(.398,.493,max(edge.x,edge.y))+dust*.39);
  }else if(code>=2&&code<=4){
   float t=(code==3?p.y:p.x)*(code==4?1.7:4.35);
   c*=1.+fine*(.26*(randAt(vec2(floor(t),.4))-.5)-.40*smoothstep(.39,.5,abs(fract(t)-.5)));
  }else if(code==5)c=base*(.993+dust*.083);
  else if(code==6||code==7){
   vec3 r=reflect(-v/d,n);
   float horizon=r.y+.105*sin(17.*r.x+6.*r.z)+.035*sin(51.*r.z);
   float sky=smoothstep(-.05,.29,horizon+.11*st.y);
   float peak=smoothstep(-.16,.02,horizon+.14*st.y);
   float room=randAt(vec2(base.b*255.,.742));
   float curtain=smoothstep(.21,.43,abs(st.x-.5))*(.5+.5*room);
   float dusting=smoothstep(.91,1.,1.-st.y+.05*dust);
   vec2 pane=code==6?vec2(2.,2.):vec2(1.,2.);
   vec2 line=abs(fract(st*pane)-.5);
   float mullion=smoothstep(.419,.489,max(line.x,line.y))*(1.-smoothstep(.09,.39,length(fwidth(st))));
   float lit=code==6?${lampTime}*step(.41,room):0.;
   vec3 tint=vec3(base.rg,.32);
   c=mix(tint*.8+vec3(.08,.07,.058)*curtain,tint*1.13+vec3(.21,.25,.27),sky);
   c+=vec3(.16,.18,.19)*peak*(1.-sky);
   if(code==7)c=base*(1.09+.19*st.y+.18*sky);
   c+=dusting*.18;
   c=mix(c,vec3(.96,.62,.27),lit);
   c=mix(c,code==7?base*.64:vec3(.095,.09,.08),mullion);
   glow=vec3(.75,.38,.115)*lit*(1.-mullion);
  ${surface}
  }else if(code==250){
   vec3 r=reflect(-v/d,n);
   c+=vec3(.29,.33,.36)*smoothstep(.01,.18,r.y+.08*sin(r.z*39.));
   c+=vec3(.09,.10,.12)*pow(1.-abs(dot(n,v/d)),2.);
  }else if(code==251){
   glow=vec3(.93,.73,.43);
  }else if(code>=8){
   if(texture2D(names,vec2(st.x,(float(code-8)+1.-st.y)/${labels.length}.0)).a<.45)discard;
  }
  vec2 mapUV=(world.xz+vec2(11000.,11600.))/25600.;
  float lit=all(equal(mapUV,clamp(mapUV,0.,1.)))?dot(mode,texture2D(sunMap,mapUV).rgb):${sunUp};
  float shadow=occlusion(world+n*.16);
  vec3 direct=mix(vec3(.73,.531,.355),vec3(1.14,.536,.32),mode.z)*lit*shadow*max(0.,dot(n,${sunAim}));
  vec3 ambient=mix(vec3(.54,.668,.82),vec3(.338,.405,.578),mode.z)*(.83+.17*n.y);
  c=c*(ambient+direct)*(.81+.19*shadow)+glow;
  c=mix(c,mix(vec3(.65,.8,.92),vec3(.55,.48,.59),mode.z),min(.32,d*.000072));
  gl_FragColor=vec4(c,1.-(1.-${sunUp})*clamp(1.6*dot(glow,vec3(.4)),0.,1.));
 }`})
}
