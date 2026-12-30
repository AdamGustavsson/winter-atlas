// Three fictional regulars. Each portrait uses the skier's existing neck joint.
// Dimensions below are millimetres in eye-level head space, facing +Z.
import * as T from 'three'
const {sin,cos,PI,exp,sqrt,abs,max,min}=Math
const mix=T.MathUtils.lerp,S=T.MathUtils.smoothstep
const bell=x=>exp(-x*x)
const profiles={
 // cheek width, jaw width, eye centres, brow, iris, hair, wool, stripe
 guide:[79,64,32,0x684d41,0x77989a,0xb0a294,0xc58a13,0x263542],
 her:  [73,54,31,0x704132,0x589583,0xb96b32,0x197479,0xf5c985],
 him:  [77,60,32,0x422624,0x976440,0x422623,0xa33725,0xf0b568]
}
const rgb=c=>[(c>>16)/255,(c>>8&255)/255,(c&255)/255]
const color=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t))

// Profile through chin, jaw, cheekbones and forehead. Sculpt the smaller
// features into the same surface so the silhouette survives a sideways look.
function sculpt(name){
 const [width,jaw,eye,brow,iris,hair,wool,stripe]=profiles[name]
 const old=name==='guide',her=name==='her'
 let seed=old?188:her?259:719
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const pos=[],tint=[],index=[],type=[]
 function sheet(nx,ny,kind,paint,sample){
  const first=pos.length/3
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   const u=i/nx,v=j/ny,k=first+j*(nx+1)+i
   pos.push(...sample(u,v));type.push(kind)
   tint.push(...(typeof paint==='function'?paint(u,v):rgb(paint)))
   if(i<nx&&j<ny)index.push(k,k+1,k+nx+1,k+1,k+nx+2,k+nx+1)
  }
 }
 function ball(c,kind,x,y,z,w,h,d){
  sheet(22,16,kind,c,(u,v)=>{
   const a=2*PI*u,b=PI*(v-.5)
   return [x+w*sin(a)*cos(b),y+h*sin(b),z+d*cos(a)*cos(b)]
  })
 }
 function lock(c,r,path,n=8,kind=2,end=.045){
  // Swept, tapered strands with a stable local frame along the curl.
  const points=Array.from({length:n+1},(_,i)=>new T.Vector3(...path(i/n)))
  let normal=new T.Vector3(0,0,1)
  const frames=points.map((p,i)=>{
   const d=points[min(n,i+1)].clone().sub(points[max(0,i-1)]).normalize()
   if(abs(d.dot(normal))>.98)normal.set(1,0,0)
   const side=d.clone().cross(normal).normalize()
   normal=side.clone().cross(d)
   return [p,normal,side]
  })
  sheet(r>2?9:4,n,kind,c,(u,v)=>{
   const [p,a,b]=frames[Math.round(v*n)],w=r*(1-(1-end)*v*v)
   return p.clone().addScaledVector(a,w*cos(2*PI*u)).addScaledVector(b,w*sin(2*PI*u)).toArray()
  })
 }
 const rings=[[-114,2,49,47],[-110,23,70,23],[-99,her?38:42,78,-24],[-83,jaw-4,79,-53],
  [-63,jaw+4,79,-81],[-35,width-3,81,-102],[-16,width,81,-109],[6,width-2,79,-110],
  [28,width-1,85,-106],[55,width-3,79,-99],[79,61,62,-76],[98,22,18,-34]]
 function section(y){
  let j=0
  while(j<rings.length-2&&y>rings[j+1][0])j++
  const a=rings[max(0,j-1)],b=rings[j],c=rings[j+1],d=rings[min(j+2,rings.length-1)]
  const t=(y-b[0])/(c[0]-b[0])
  return [1,2,3].map(i=>mix(b[i],c[i],t*t*(3-2*t))+t*(1-t)*((1-t)*(c[i]-a[i])-t*(d[i]-b[i]))*.5)
 }
 function relief(x,y){
  const a=abs(x),e=a-eye
  // Prominent zygoma, hollow below it and a heavier brow on Marcel.
  const age=old?3*bell((e-10)/22)*bell((y+24)/11)-6*bell((e-16)/15)*bell((y+52)/18)
   +3*bell(e/24)*bell((y-12)/9)-2*bell(e/17)*bell((y+12)/4):0
  return age-8*bell(e/22)*bell(y/13)+5*bell(e/26)*bell((y-14)/9)
   +7*bell((e-6)/21)*bell((y+25)/16)+5*bell(a/29)*bell((y+66)/17)
   +2*bell(a/23)*bell((y+94)/11)-bell(a/19)*bell((y+81)/5)
   +(old?21:her?15:18)*bell(x/11)*bell((y+18)/27)
   +(old?21:her?16:18)*bell(x/(her?10:12))*bell((y+35)/10)
   +11*bell((a-12)/7)*bell((y+41)/6)-3*bell((a-10)/4)*bell((y+44)/2)
   +2.8*bell(e/13)*bell(y/7)-2*bell((a-29)/5)*bell((y+59)/6)
 }
 function front(x,y){
  const [w,f,b]=section(y)
  return mix((f+b)/2,f,max(0,1-(x/w)**2)**.36)+relief(x,y)
 }
 sheet(180,154,0,old?0xbd7553:her?0xf2b292:0xd2916d,(u,v)=>{
  const y=mix(-114,98,v),[w,f,b]=section(y),a=(u-.5)*2*PI,x=w*sin(a),d=cos(a)
  return [x,y,mix((f+b)/2,f,Math.sign(d)*abs(d)**.72)+relief(x,y)*S(d,.05,.6)]
 })
 for(const k of [-1,1]){
  ball(0xc87c60,1,k*(width-1),-26,-8,13,31,16)
  ball(0x9b513e,1,k*(width+2),-25,2,7,18,8)
  ball(0xdf9075,1,k*width,-30,6,6,10,7)
  if(her)ball(0xf5bc54,3,k*(width+2),-52,2,4,5,4)
  // Brushed brows. Each hair follows the arch.
  for(let i=0;i<78;i++){
   const q=rnd(),h=rnd()*4,dy=old?5:3
   const c=color(rgb(brow),rgb(old?0xf5e2c6:0x9e603a),rnd()*(old?.68:.34))
   lock(()=>c,old?1.12:.9,t=>{
    const f=q+.18*t,x=k*(12+36*f),y=(old?10+3*sin(PI*f)+1.4*f:14+6*sin(PI*f)-4*f)+h+dy*t
    return [x,y,front(x,y)+1]
   },4)
  }
  // Wisps at the temples and a loose curl in front of each ear.
  for(let i=0;i<56;i++){
   const a=.94+rnd()*.94,h=her?65+rnd()*72:38+rnd()*28,off=4*rnd()
   const shade=.58+rnd()*.55,c=rgb(hair).map(x=>x*shade)
   lock(()=>c,2+rnd()*2.2,t=>{
    const b=a-.14*sin(6*t+off*.4)
    return [k*(width+off+2)*sin(b),43-h*t,-9+(97+off)*cos(b)]
   },10)
  }
 }
 // Locks tucked out from under the rolled brim.
 for(let i=0;i<82;i++){
  const root=(rnd()-.5)*138,h=8+rnd()*(old?10:her?18:23),d=rnd()*6
  const c=color(rgb(hair),rgb(her?0xffcc78:old?0xe5daca:0x8a523a),rnd()*.57)
  lock(()=>c,2+rnd()*3,t=>{
   const x=root+(her?16:-10)*t+4*sin(6*t),y=49-h*t+abs(root)*.035
   return [x,y,front(x,y)+d+3*sin(PI*t)]
  })
 }
 // Alpine knit cap with a folded cuff and two racing stripes.
 sheet(112,38,4,wool,(u,v)=>{
  const a=u*2*PI,b=v*PI/2
  return [(width+10)*sin(a)*cos(b)+9*v*v,55+83*sin(b),-14+108*cos(a)*cos(b)-12*v]
 })
 sheet(128,28,5,(u,v)=>rgb(v>.66&&v<.74||v>.81&&v<.86?stripe:wool),(u,v)=>{
  const a=2*PI*u,edge=powCuff(v)
  return [(width+15+edge)*sin(a),17+46*v+21*cos(a)-4*sin(a),-12+(110+edge)*cos(a)]
 })
 function powCuff(v){return 6*Math.pow(max(0,sin(v*PI)),.35)}
 // Woven mountain patch.
 sheet(16,12,6,0xf4ddae,(u,v)=>{
  const a=(u-.5)*.37-.39
  return [(width+22)*sin(a),45+21*v,-12+117*cos(a)]
 })
 // The gaiter hugs the neck. The top hem dips under the chin, a few
 // diagonal folds gather in front and the bottom disappears into the shell.
 ball(her?0xd29473:0x99573e,1,0,-133,-22,her?49:55,66,57)
 const cloth=rgb(old?0x233349:her?0x153844:0x462626)
 sheet(96,64,4,(u,v)=>cloth.map(c=>c*(.65+.35*S(v,.12,.55))),(u,v)=>{
  const a=2*PI*u,x=sin(a),z=cos(a),front=S(z,-.4,.95)
  const top=(her?-78:-86)-28*front+6*x+3*sin(3*a+.3)
  const y=mix(-196,top,v),tuck=1-S(y,-165,-112)
  const seam=3*bell((v-.96)/.03)-8*S(v,.975,1)
  const fold=5*bell((v-.78+.14*x)/.084)+6*bell((v-.52-.12*x)/.10)
   +3*bell((v-.32+.05*sin(3*a))/.07)
  const radius=60-5*tuck+fold*(.4+.6*front)+seam+1.6*sin(5*a+2*v)
  return [x*radius,y,-21-6*tuck+z*(radius+4+5*front)]
 })
 if(old){
  const stick=(a,b,r,c,kind)=>lock(c,r,t=>[17+(a+(b-a)*t)*.49,-64-(a+(b-a)*t)*.22,79+(a+(b-a)*t)*.84],2,kind,1)
  stick(0,24,4.2,0xc58b46,7);stick(24,78,4,0xfff6e8,7);stick(78,81,4.05,0xff6730,8);stick(81,87,3.8,0x675955,7)
  ball(0x736962,7,59.6,-84.1,152,3.9,3.9,3.9)
 }
 const g=new T.BufferGeometry()
 for(const [key,a,n] of [['position',pos,3],['pigment',tint,3],['part',type,1]])g.setAttribute(key,new T.Float32BufferAttribute(a,n))
 g.setIndex(index);g.computeVertexNormals()
 return g
}

const geometry={}
const fragment=`
 varying vec3 p,n,base;varying float id;
 uniform vec3 iris,mode;
 uniform float role,blink,smile,glance,light,clock,inhale;
 uniform bool smoking,shadowView;
 float sq(float x){return x*x;}
 float spot(vec2 v){return exp(-dot(v,v));}
 float rnd(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float ink(float d,float w){float f=max(.24,fwidth(d)*.62);return 1.-smoothstep(w-f,w+f,abs(d));}
 float mottling(vec2 q){
  vec2 i=floor(q),w=smoothstep(vec2(0.),vec2(1.),fract(q));
  return mix(mix(rnd(i),rnd(i+vec2(1.,0.)),w.x),
             mix(rnd(i+vec2(0.,1.)),rnd(i+1.),w.x),w.y);
 }
 // A fine groove with a lit edge, tapering into the surrounding skin.
 float crease(float d,float width){
  return ink(d,width)-.39*ink(d+1.35*width,width*.82);
 }
 void main(){
  if(shadowView||(!smoking&&id>6.5))discard;
  bool old=role<.5,her=abs(role-1.)<.1;
  vec3 c=base,N=normalize(n);
  float x=p.x,y=p.y,a=abs(x),grain=rnd(floor(p.xy*1.6)+floor(p.z*.4));
  float shine=.04,lit=1.;
  if(id<.5&&p.z>10.){
   vec2 e=vec2(a-(her?31.:32.),y);
   float cheeks=spot((e+vec2(-7.,28.))/vec2(23.,18.)),nose=spot(vec2(x/18.,(y+36.)/15.));
   float mask=smoothstep(-27.,-18.,y)*(1.-smoothstep(15.,27.,y))*(1.-smoothstep(55.,69.,a));
   c+=vec3(.09,.105,.093)*mask*(old?1.:.44);
   c=mix(c,vec3(.85,.24,.185),min(1.,cheeks+nose)*(old?.54:her?.36:.28));
   c*=1.-.085*spot(e/vec2(25.,14.))-.16*spot(vec2(x/23.,(y+46.)/6.));
   c=mix(c,vec3(.22,.072,.054),.88*spot(vec2((a-10.)/4.,(y+44.-.09*(a-10.))/1.85)));
   c+=.055*spot(vec2(x/5.,(y+21.)/21.));
   // Pigment stays on the skin, including through a camera cut.
   vec2 f=p.xy*.29;
   float freckles=spot((fract(f)-.5)*5.)*step(.69,rnd(floor(f)));
   c*=1.-(her?.39:.18)*freckles*min(1.,cheeks+nose+.15);
   if(!her&&!old){
    float stubble=smoothstep(-.8,.4,(abs(x)*.64-y-81.)/14.)+.62*spot(vec2(x/30.,(y+55.)/6.));
    c=mix(c,vec3(.215,.15,.125),clamp(stubble,0.,1.)*(.44+.4*grain));
   }
   if(old){
    // Uneven exposure below the goggles, sun spots and wind-chapped skin.
    vec2 skin=p.xy+vec2(.13,.25)*p.z;
    float blotch=mottling(skin*.18),fine=mottling(skin*.69);
    float exposed=(1.-mask)*(.42+.58*min(1.,cheeks+nose));
    float wear=(1.-.57*mask)*(.26+.74*smoothstep(-81.,-33.,y));
    c+=vec3(.075,-.021,-.016)*exposed+vec3(.032,.025,.019)*mask;
    c*=1.+(.14*(blotch-.5)+.16*(fine-.5)+.05*(grain-.5))*wear;
    c-=vec3(.115,.092,.063)*smoothstep(.75,.95,mottling(skin*.31))*wear;
    float side=sign(x),wobble=.41*sin(x*.32)+.28*side;
    float bag=y+14.2-.014*sq(e.x)+wobble;
    c*=1.-.30*crease(bag,.62)*spot(vec2(e.x/18.,0.))-.16*spot(vec2(e.x/17.,(bag-2.)/3.));
    c*=1.-.19*crease(a-5.-.15*(y-16.)+.55*sin(.41*y+side),.58)*spot(vec2(0.,(y-18.)/9.));
    c*=1.-.21*crease(a-33.+.42*(y+59.)+wobble,.76)*spot(vec2(0.,(y+58.)/13.));
    c*=1.-.19*spot(vec2((a-27.+(y+65.)*.26)/1.6,(y+69.)/9.));
    c*=1.-.13*spot(vec2(x/15.,(y+77.)/2.1));
    for(int i=0;i<3;i++){
     float b=float(i);
     c*=1.-.29*crease(y-24.-b*5.+cos(x*.13+b)+.002*x*x+wobble,.53)*spot(vec2(x/36.,0.));
     c*=1.-.39*crease(y+3.+(e.x-15.)*(-.09+.39*b)+sin(e.x*.44+side)*.62,.57)*spot(vec2((e.x-25.)/10.,0.));
    }
   }
   // Cheek fold, lower lid and outer corner.
   c*=1.-(old?.27:.1)*spot(vec2((a-28.+.52*(y+57.)+sq((y+57.)*.13))/1.8,(y+57.)/16.));
   c*=1.-(old?.25:.12)*ink(y+10.-.012*e.x*e.x-smile*2.,.54)*spot(vec2(e.x/15.,0.));
   float w=her?16.:15.,u=e.x/w,B=max(0.,1.-u*u);
   float mid=.9*u+1.6*smile-1.,opening=(1.-blink)*(old?.60:1.)*(1.-.25*smile);
   float hi=mid+(6.*opening+1.)*B,lo=mid+(1.-4.7*opening)*B;
   float extent=1.-smoothstep(.94,1.05,abs(u));
   c*=1.-.2*ink(y-hi-3.5,old?.84:.55)*extent;
   if(abs(u)<1.&&y>lo&&y<hi){
    vec2 l=vec2(x-sign(x)*(her?31.:32.)-glance*3.,y-.6);
    float r=length(l),b=atan(l.y,l.x);
    vec3 glass=iris*(.85+.13*sin(b*54.)+.14*sin(b*23.+r)-.052*l.y);
    glass=mix(glass,vec3(.074,.05,.04),.91*smoothstep(4.6,6.1,r));
    glass=mix(vec3(.042,.027,.02),glass,smoothstep(2.42,3.,r));
    c=mix(glass,vec3(.99,.88,.79)-.19*abs(u),smoothstep(5.7,6.2,r));
    c*=.98-.43*exp(-abs(y-hi)*.6);
    c+=vec3(1.,.98,.93)*spot((l-vec2(-1.9,1.8))/1.22)+.42*spot((l-vec2(2.2,-1.7))/.81);
    lit=1.02;
   }
   c=mix(c,vec3(.14,.059,.044),.93*extent*ink(y-hi,her?1.18:.86));
   c*=1.-.24*extent*ink(y-lo,.55);
   // Lift the mouth corners before showing a sliver of upper teeth.
   float m=x/(old?25.:22.+5.7*smile),lip=max(0.,1.-m*m);
   float line=old?-66.-1.55*m*m+.65*m+.36*cos(.37*x)+1.9*spot(vec2((x-17.)/6.,0.)):
     -66.+(1.7+5.9*smile)*m*m+1.2*m;
   float h=y-line,open=(her?3.5:2.9)*smile*lip;
   vec3 lips=old?vec3(.53,.235,.168)+.08*(grain-.5):her?vec3(.74,.306,.27):vec3(.59,.225,.18);
   c=mix(c,lips,.95*(1.-smoothstep(-.6,1.,abs(h+1.)-((old?3.4-.8*inhale:5.2)+open-.9*cos(x*.35))*lip))*step(abs(m),1.));
   if(abs(m)<1.){
    c=mix(c,vec3(.19,.048,.045),ink(h,open+(old?.93:.65)*sqrt(lip)));
    if(h<open-.27&&h>-.36*open&&open>1.3)c=vec3(.95,.86,.75)*(.96-.09*ink(mod(x,7.),.3));
    c+=.11*spot(vec2(x/13.,(h+open+3.1)/1.1));
   }
   c*=1.-.24*spot(vec2((abs(m)-1.)/.11,h/2.5));
   c*=1.-.29*smoothstep(13.,42.,y)-.15*smoothstep(48.,78.,a);
   c+=.038*(grain-.5);
   shine=.08+.2*nose+.08*cheeks;
  }
  if(id>1.5&&id<2.5){c*=.9+.19*grain;shine=.16;}
  if(id>3.5&&id<5.5){
   float a=atan(p.x,p.z+12.)*145.,v=p.y*2.;
   float stitch=cos(a+abs(sin(v)));
   c*=.94+.14*stitch+.065*cos(a*.5)+.12*sin(v+abs(cos(a)))+.29*(grain-.5);
   if(y<0.){
    c*=.81+.12*smoothstep(-160.,-116.,y)+.09*sin(.28*y+.046*x);
    c*=1.-.33*smoothstep(-132.,-106.,y);
   }
   shine=.018;
  }
  if(id>5.5&&id<6.5){
   vec2 q=vec2((atan(p.x,p.z+12.)+.39)*105.,y-54.);
   if(q.y<7.-1.1*abs(q.x+4.)||q.y<3.-abs(q.x-6.))c=vec3(.12,.22,.25);
   if(length(q-vec2(8.,5.))<3.)c=vec3(.89,.29,.12);
   c*=.93+.13*grain;
  }
  vec3 key=normalize(vec3(-.64,.72,.54)),V=vec3(0.,0.,1.);
  float sun=clamp(dot(N,key)*.62+.42,0.,1.);
  vec3 fill=vec3(.55,.604,.70)+vec3(.09,.07,.07)*N.y;
  if(id>.5&&id<1.5&&p.y< -70.)c*=.6;
  vec3 rgb=c*(fill+vec3(.59,.49,.37)*sun*(.68+.32*light))*lit;
  rgb+=shine*pow(max(0.,dot(N,normalize(key+V))),24.);
  rgb+=vec3(.22,.18,.13)*pow(1.-abs(N.z),3.)*max(0.,N.y+.35);
  rgb*=mix(vec3(.46,.51,.7),vec3(1.),min(1.,mode.x+mode.y+mode.z));
  if(id>7.5)rgb=mix(vec3(.74,.16,.045),vec3(1.,.63+.05*sin(clock*26.),.16),inhale);
  if(id>6.5&&id<7.5&&p.z>145.)rgb+=vec3(.5,.16,.025)*inhale;
  gl_FragColor=vec4(rgb,1.);
 }`

// A thin plume above the ember. Each ring drifts further as it cools.
function smoke(uniforms){
 const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`
   varying vec2 q;
   void main(){
    q=uv;
    vec4 center=modelViewMatrix*vec4(60.,-84.,152.,1.);
    center.xy+=vec2((uv.x-.5)*.14,uv.y*.31);
    gl_Position=projectionMatrix*center;
   }`,
  fragmentShader:`
   uniform float clock;varying vec2 q;
   void main(){
    float h=q.y,t=clock*2.7-h*10.,d=q.x-.5-h*(.21+.085*sin(t)+.15*cos(t*2.3));
    float w=.01+.128*h,alpha=.5*(1.-smoothstep(.0,1.,h));
    float curl=exp(-d*d/(w*w))+.58*exp(-pow(abs(d+sin(t)*w*1.6)/w,2.));
    gl_FragColor=vec4(.8,.87,.94,alpha*curl);
   }`})
 const plume=new T.Mesh(new T.PlaneGeometry(1,1),material)
 plume.renderOrder=31;plume.frustumCulled=false
 return plume
}
export function portrait(name,u,extra,lamp){
 const uniforms={collar:{value:new T.Matrix4()},mode:u.mode,light:lamp,shadowView:extra.shadowView??{value:false},
  role:{value:Object.keys(profiles).indexOf(name)},iris:{value:new T.Vector3(...rgb(profiles[name][4]))},
  clock:{value:0},inhale:{value:0},blink:{value:0},smile:{value:0},glance:{value:0},smoking:{value:false}}
 const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:`
  attribute vec3 pigment;attribute float part;uniform float smile,role;uniform mat4 collar;
  varying vec3 p,n,base;varying float id;
  void main(){
   p=position;n=normal;base=pigment;id=part;
   vec3 face=position;
   // Keep the painted features in sculpt space as Léa’s jaw curves up.
   if(role==1.&&part<.5){
    float lower=max(0.,-p.y-5.);
    face.y+=.00175*lower*lower;
    n.y/=1.-.0035*lower;
   }
   if(part<3.){
    float cheek=exp(-dot((vec2(abs(p.x),p.y)-vec2(31.,-42.))/26.,(vec2(abs(p.x),p.y)-vec2(31.,-42.))/26.));
    face.y+=smile*(cheek*2.7-2.*(1.-smoothstep(-117.,-72.,p.y)));
    face.z+=smile*2.*cheek;
   }
   // The neck and knit bend between two joints. Seat the lower folds
   // inside the rim and let just the upper edge move with the jaw.
   if(p.y< -62.&&(part==1.||part==4.)){
    float head=smoothstep(-139.,-80.,p.y);
    vec3 tucked=(collar*vec4(p+vec3(0.,150.,25.),1.)).xyz;
    face=mix(tucked,face,head);
    n=mix(mat3(collar)*n,n,head);
   }
   gl_Position=projectionMatrix*modelViewMatrix*vec4(face,1.);
  }`,fragmentShader:fragment})
 const mesh=new T.Mesh(geometry[name]??=sculpt(name),mat)
 mesh.matrixAutoUpdate=false;mesh.renderOrder=26;mesh.frustumCulled=false
 const plume=name==='guide'?smoke(uniforms):null
 if(plume)mesh.add(plume)
 const scale=new T.Vector3(.001,.001,.001)
 return {mesh,pose(matrix,action,rim){
  mesh.matrix.copy(matrix).scale(scale)
  // Convert the collar frame to millimetres in the head's local space.
  uniforms.collar.value.copy(mesh.matrix).invert().multiply(rim).scale(scale)
  mesh.matrixWorldNeedsUpdate=true
  const {time,smile,glance,smoking}=action
  const beat=(time+uniforms.role.value*1.28)%4.13
  uniforms.blink.value=1-S(abs(beat-.87),.016,.115)
  uniforms.smile.value=smile;uniforms.glance.value=glance
  uniforms.inhale.value=action.inhale
  uniforms.clock.value=time;uniforms.smoking.value=smoking
  if(plume)plume.visible=smoking
 }}
}
