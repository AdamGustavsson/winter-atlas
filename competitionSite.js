import {startGate,endGate} from './competitionCourse.js'
import * as T from 'three'
import {drawing} from './architecture.js'
import {movingShadowLayer,localLight} from './shadows.js'
import {sunAim,sunUp} from './daylight.js'

// One indexed draw at each end of the run. Coordinates in the drawings
// are metres, +Z down the course. Footings, netting and boots independently
// meet the snow on a traverse. Neither arch requires a flat pad in the DEM.
const {sin,cos,hypot,min,max,PI,atan2,abs}=Math
const sides=[-1,1]
const red=0xf23920,oxblood=0x9b221b,ink=0x18202b,carbon=0x282e37,ice=0xf6f7f5
const steel=0x87919b,rope=0x3c4652,black=0x121924,amber=0xf3b12b
const title='AIGUILLES OPEN',place='CHAMONIX   /   LA FLÉGÈRE'
const words=[title,place,'DÉPART','ARRIVÉE','CHAMONIX','LA FLÉGÈRE','AIGUILLE POURRIE']
const net=201,wave=202,flag=203,cloth=204,mirror=205,canvasRoof=206
const type=name=>8+words.indexOf(name)
// Four front-row spectators. +X is on the skier's left. The two
// nearest the timing line carry the lower and higher bell respectively.
const ringers=[49,10,2,55]
const sleeve=207,grip=208,brass=209,clapper=210

function material(u,extra){
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=words.length*108
 const ctx=canvas.getContext('2d')
 ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.font='900 89px "Arial Black","Helvetica Neue",Arial,sans-serif'
 ctx.fillStyle='white'
 for(const [i,name] of words.entries()){
  ctx.save()
  ctx.translate(512,(i+.5)*108+2)
  ctx.scale(995/ctx.measureText(name).width,1.12)
  ctx.transform(1,0,-.074,1,0,0)
  ctx.lineWidth=2;ctx.strokeStyle='white'
  ctx.strokeText(name,0,0);ctx.fillText(name,0,0)
  ctx.restore()
 }
 const lettering=new T.CanvasTexture(canvas)
 lettering.flipY=false;lettering.anisotropy=4
 return new T.ShaderMaterial({side:T.DoubleSide,
  uniforms:{...extra,mode:u.mode,sunMap:u.sunMap,grain:u.grain,words:{value:lettering},eventTime:{value:0},cheer:{value:0}},
  vertexShader:`
   attribute vec4 paint;
   varying vec3 world,base,local;
   varying vec2 st;
   flat varying int code;
   uniform float eventTime,cheer;
   void main(){
    local=position;st=uv;
    base=paint.rgb/255.;code=int(paint.w);
    if(code==${wave}){
     float a=st.y+eventTime*3.4;
     float f=st.x*(.72+.28*sin(.43*eventTime+st.y));
     local.x+=f*.165*sin(a);
     local.y+=f*.052*cos(a*2.);
     local.z+=f*.063*cos(a);
    }
    if(code>=${sleeve}){
     // The sleeve carries a shoulder-to-wrist weight. The fist and
     // bell carry their signed offset from the same pivot in gate space.
     int fan=(code-${sleeve})/4;
     code-=fan*4;
     float f=float(fan),side=local.x>0.?1.:-1.;
     float rate=fan==0?2.6:fan==1?3.25:fan==2?2.89:2.33;
     float beat=eventTime*(6.2831853*rate)+f*1.93+.26*sin(eventTime*4.4+f);
     float lift=cheer*(.85+.15*cos(eventTime*4.1+f*2.7));
     float w=code==${sleeve}?st.x:1.;
     if(code!=${sleeve}){
      float a=lift*(.54*sin(beat)-.093*cos(2.*beat))+.04;
      vec2 p=st;
      if(code==${clapper}){
       // The iron swings from the crown inside the bell, trailing
       // the wrist before touching the near side of the flared mouth.
       float swing=lift*.31*sin(beat-1.42);
       float c=cos(swing),s=sin(swing);
       vec2 hinge=vec2(-.006,.14);
       p=hinge+mat2(c,s,-s,c)*(p-hinge);
      }
      float c=cos(a),s=sin(a);
      local.zy+=mat2(c,s,-s,c)*p-st;
     }
     local+=w*vec3(-side*.045*lift*cos(beat*.5),.113*(lift-1.)+.043*lift*cos(beat),-.062*lift*sin(beat+.71));
    }
    if(code==${flag}){
     float loose=st.x*(.53+.47*st.y);
     float phase=eventTime*4.8-local.x*.52+5.*st.y;
     local.z+=loose*(.12*sin(phase)+.047*cos(phase*1.77));
     local.x+=.067*loose*cos(phase);
    }
    world=(modelMatrix*vec4(local,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:localLight+`
   varying vec3 world,base,local;
   varying vec2 st;
   flat varying int code;
   uniform mat4 modelMatrix;
   uniform sampler2D words,sunMap,grain;
   uniform vec3 mode;
   float labelAt(int i,vec2 v){
    return texture2D(words,vec2(v.x,(float(i)+1.-v.y)/${words.length}.0)).a;
   }
   void main(){
    if(code>=8&&code<100&&labelAt(code-8,st)<.4)discard;
    if(code==${net}){
     vec2 q=vec2(st.x+st.y,st.x-st.y)*7.2;
     vec2 a=abs(fract(q)-.5);
     if(max(a.x,a.y)<.437||shadowView)discard;
    }
    if(shadowView){gl_FragColor=encodeDepth();return;}
    vec3 n=normalize(cross(dFdx(local),dFdy(local)));
    n=mat3(modelMatrix)*n;
    vec3 view=normalize(cameraPosition-world);
    vec3 c=base;
    float grit=texture2D(grain,local.xy*.93+local.z*.31).b-.5;
    if(code==${flag}){
     vec2 q=vec2(st.y,(gl_FrontFacing?1.-st.x:st.x));
     float printMask=labelAt(0,clamp((q-vec2(.13,.12))/vec2(.74,.76),0.,1.));
     c=mix(c,vec3(.98),smoothstep(.2,.72,printMask));
     c*=.93+.055*cos(29.*st.x+5.*st.y);
     if(st.y<.073||st.y>.95)c=vec3(.11,.125,.165);
    }
    if(code==${canvasRoof}){
     // The race mark is printed on the curved membrane. One set of
     // panel coordinates serves both the outside and the underside.
     vec2 q=clamp(1.-st,0.,1.);
     float rib=min(q.x,1.-q.x);
     float stripe=rib-.061-.119*pow(q.y,4.)-.075*pow(1.-q.y,6.);
     vec3 scarlet=vec3(.902,.092,.081),gold=vec3(.985,.64,.067);
     c=mix(scarlet,c,smoothstep(-.012,.012,stripe));
     c=mix(c,gold,1.-smoothstep(.008,.025,abs(stripe-.018)));
     c=mix(c,scarlet,1.-smoothstep(.022,.042,q.y));
     c=mix(c,gold,smoothstep(.854,.87,q.y));
     // Three rising strokes, following the same pitch as the gate.
     vec2 m=(q-vec2(.5,.488))/vec2(.56,.383);
     m.x-=m.y*.163;
     float symbol=max(abs(m.x)-.099,abs(m.y)-.41);
     symbol=min(symbol,max(abs(m.x+.28)-.099,abs(m.y+.156)-.254));
     symbol=min(symbol,max(abs(m.x-.28)-.099,abs(m.y+.096)-.314));
     c=mix(c,gold,1.-smoothstep(-.015,.016,symbol));
     // Compensate for the arched hem. Mask the edge of the atlas
     // row so mipmapped text cannot bleed onto the rest of the tent.
     vec2 textUV=(q-vec2(.133,.086+.45*(q.x-.5)*(q.x-.5)))/vec2(.734,.185);
     float bounds=max(abs(textUV.x-.5),abs(textUV.y-.5));
     float printMask=labelAt(0,clamp(textUV,0.,1.))*(1.-smoothstep(.465,.5,bounds));
     c=mix(c,vec3(.986),smoothstep(.18,.58,printMask));
     float seam=1.-smoothstep(.001,.008,abs(rib-.008));
     c*=1.-.36*seam+.065*grit+.035*cos(89.*q.x+5.*q.y)*pow(1.-q.y,3.);
    }
    if(code==${cloth}||code==${flag}){
     c*=1.+.093*grit+.035*cos(local.x*16.+sin(7.*local.z));
    }
    vec2 uvMap=(world.xz+vec2(11000.,11600.))/25600.;
    float light=dot(mode,texture2D(sunMap,uvMap).rgb);
    float shadow=occlusion(world+n*.11);
    float facing=max(0.,dot(n,${sunAim}));
    vec3 direct=mix(vec3(.73,.531,.355),vec3(1.14,.536,.32),mode.z)*light*shadow*facing;
    vec3 ambient=mix(vec3(.54,.668,.82),vec3(.338,.405,.578),mode.z)*(.83+.17*n.y);
    c*=ambient+direct;
    if(code==${canvasRoof})c*=1.1+.087*facing;
    if(code==${brass}){
     // Amber reflections from the flared face, a cold strip from the
     // sky and a hard glint on the turned lip.
     vec3 bounce=reflect(-view,n);
     float glint=pow(max(0.,dot(bounce,${sunAim})),24.)*shadow*light;
     c=base*(.54+.34*abs(bounce.y)+.24*facing+.07*grit)
       +vec3(.39,.248,.082)*smoothstep(.76,.98,bounce.y)+vec3(.93,.73,.32)*glint;
    }
    if(code==${mirror})c+=vec3(.42,.52,.57)*smoothstep(-.05,.42,reflect(-view,n).y);
    if(code==${flag}||code==${cloth})c+=base*.104*light;
    float dist=length(world-cameraPosition);
    c=mix(c,vec3(.65,.8,.92),min(.32,dist*.000105));
    gl_FragColor=vec4(c,1.);
   }`})
}

// Three rising strokes. Keep a gap of sky between each pair of peaks.
function mark(d,x,y,z,size,col=ice,lod=1){
 for(let j=0;j<3;j++){
  const u=x+size*(j*.267-.44),v=y-.381*size
  const w=size*.158,h=size*[.43,.78,.57][j],a=h*.325
  d.quad([u,v,z],[u+w,v,z],[u+w+a,v+h,z],[u+a,v+h,z],col,0,lod)
 }
}
function column(d,x,z,low,top,r,col,lod=0){
 const steps=12
 for(let j=0;j<steps;j++){
  const a=PI*(j/6+.083),b=a+PI/6
  const p=(angle,y)=>[x+r*cos(angle),y,z+r*sin(angle)]
  d.quad(p(a,low),p(b,low),p(b,top),p(a,top),col,cloth,lod)
 }
}
function feather(d,x,y,z,h,k){
 const w=h*.207
 d.box(x,y+.425*h,z,.041,h*1.08,.041,rope,0,1)
 d.box(x,y+.31,z,.092,.68,.092,red,0,1)
 const p=(u,v)=>{
  const crown=Math.sqrt(max(0,1-(max(0,(v-.78)/.22))**2))
  const tip=v**7*.38
  return [x+k*(tip+u*crown)*w,y+h*(.183+.794*v),z+.12*sin(v*4+u*1.4)]
 }
 for(let j=0;j<12;j++)for(let i=0;i<3;i++){
  const a=i/3,b=(i+1)/3,l=j/12,t=(j+1)/12
  d.quad(p(a,l),p(b,l),p(b,t),p(a,t),k===1?red:ink,flag,0,[a,l,b,l,b,t,a,t])
 }
}

function arch(d,h,finish){
 const {span,z,r}=finish?endGate:startGate
 const height=finish?4.65:2.96,band=finish?1.55:1.04
 const deck=max(h(0,z),h(-span,z)-.63,h(span,z)-.63)+height
 for(const sign of sides){
  const x=sign*span,base=h(x,z)
  column(d,x,z,base-1.42,deck+.48*band,r,red)
  column(d,x,z,base-.821,min(deck-.65,base+1.06),r+.022,ink)
  column(d,x,z,deck-.51,deck-.42,r+.012,ice,1)
  column(d,x,z,deck-.38,deck-.32,r+.012,oxblood,1)
  for(const a of sides){
   const u=x+sign*(finish?2.45:1.32),v=z+a*(finish?2.1:1.52)
   const f=h(u,v)
   d.beam([x,deck-.21,z+a*r],[u,f+.12,v],.024,rope,1)
   d.box(u,f+.032,v,.091,.411,.094,steel,0,1)
   d.box(u,f+.229,v,.101,.056,.104,red,0,1)
   d.at(x,base+.568,z,a===1?0:PI,()=>mark(d,0,0,r+.037,r*1.26))
  }
  if(!finish){
   d.box(x-sign*r,base+.9,z,.135,.225,.178,black,0,1)
   d.box(x-sign*(r+.069),base+.92,z,.03,.067,.067,amber,0,2)
  }
 }
 const W=2*span+r*1.84,D=r*2.08
 // Bevelled fabric casing, mitred gussets and a tensioned header.
 d.loft(0,deck,z,W-.22,D-.12,0,deck+.13,z,W,D,ink)
 d.box(0,deck+.50*band,z,W,band-.25,D,red,cloth)
 d.loft(0,deck+band-.13,z,W,D,0,deck+band,z,W-.26,D-.234,red,cloth)
 for(const a of sides)d.at(0,deck,z,a===1?0:PI,()=>{
  const front=D*.5+.013
  d.face(0,.195*band,front,W-.04,.263*band,ink,cloth,0)
  d.face(0,.62*band,front+.011,W*.655,.594*band,ice,type(title),0)
  d.face(0,.199*band,front+.013,W*.374,.222*band,ice,type(place),1)
  d.face(W*.397,.196*band,front+.013,W*.143,.223*band,ice,type(finish?'ARRIVÉE':'DÉPART'),1)
  mark(d,-W*.413,band*.631,front+.013,.71*band,ice,0)
  mark(d,W*.419,band*.631,front+.013,.71*band,ice,0)
  for(const k of sides){
   const w=finish?1.12:.521
   d.quad([k*span,0,0],[k*(span-w),0,0],[k*span,-w,0],[k*span,-w,0],ink,cloth,0)
  }
 })
 // A pair of narrow dye stripes follows the actual snow between the pads.
 for(let j=-12;j<12;j++){
  const q=(span-r)*j/12,v=(span-r)*(j+1)/12
  const p=(x,z)=>[x,h(x,z)+.038,z]
  d.quad(p(q,z-.097),p(v,z-.097),p(v,z+.097),p(q,z+.097),red,0,1)
 }
}

function fence(d,h,a,b,c,e,n,solid){
 const step=hypot(a-c,b-e)/n
 const p=(i,t)=>{
  const f=i/n,x=a+(c-a)*f,z=b+(e-b)*f
  return [x,h(x,z)+t,z]
 }
 for(let i=0;i<=n;i++){
  const [x,y,z]=p(i,0)
  d.box(x,y+.486,z,.069,1.559,.064,red,0,1)
  d.box(x,y+1.26,z,.081,.099,.085,ice,0,1)
  if(i===n)continue
  const lo=.209,hi=1.09
  const A=p(i,lo),B=p(i+1,lo),C=p(i+1,hi),D=p(i,hi)
  d.beam(D,C,.041,red,1)
  const colour=i%3===0?red:ink
  if(!solid){
   d.quad(A,B,C,D,red,net,1,[0,0,step,0,step,1,0,1])
   continue
  }
  d.quad(A,B,C,D,colour,cloth)
  const sign=a<0?1:-1
  const panel=(f,t)=>{
   const [u,v,w]=p(i+f,t)
   return [u+sign*.026,v,w]
  }
  const u=sign>0?.89:.11,v=1-u
  d.quad(panel(u,.36),panel(v,.36),panel(v,.928),panel(u,.928),ice,type(i%3===2?'CHAMONIX':title),1)
 }
}

// The crowd stays in the gate batch. A sleeve carries distance from the
// shoulder and a phase, so the two sections and the glove move together.
function limb(d,a,b,r,R,col,lod=1,phase=0,q=0,t=0,count=6,kind=t?wave:0){
 const axis=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
 const e=new T.Vector3(0,0,1)
 if(abs(axis.z)>.94)e.set(1,0,0)
 const u=axis.clone().cross(e).normalize(),v=axis.clone().cross(u)
 const p=(pt,i,w)=>{
  const theta=i*2*PI/count,x=cos(theta)*w,y=sin(theta)*w
  return [pt[0]+x*u.x+y*v.x,pt[1]+x*u.y+y*v.y,pt[2]+x*u.z+y*v.z]
 }
 const uv=[q,phase,q,phase,t,phase,t,phase]
 for(let i=0;i<count;i++)d.quad(p(a,i,r),p(a,i+1,r),p(b,i+1,R),p(b,i,R),col,kind,lod,uv)
}
// A pressed Alpine bell with a flattened waist, raised ribs, a folded
// brass rim and a dark iron clapper. Hold it mouth up by its leather loop.
function handbell(d,A,H,k,col,turn,i){
 const size=[1.06,.96,.91,.98][i]
 const B=[k*.291,H+.411,.139],W=[k*.315,H+.696,.247]
 const step=i*4
 limb(d,A,B,.104,.083,col,1,0,0,.42,8,sleeve+step)
 limb(d,B,W,.089,.061,col,1,0,.42,1,8,sleeve+step)
 // Pack the wrist position into the existing UVs. No new attributes,
 // meshes or per-frame geometry uploads, including for the shadows.
 const moving={quad(a,b,c,e,color,kind,lod){
  const pts=[a,b,c,e]
  const uv=pts.flatMap(([x,y,z])=>[sin(turn)*x+cos(turn)*z,y])
  const fixed=pts.map(([x,y,z])=>[W[0]+x,W[1]+y,W[2]+z])
  d.quad(...fixed,color,kind+step,lod,uv)
 }}
 const section=(a,b,r,R,color,kind=grip,n=8,lod=1)=>limb(moving,a,b,r,R,color,lod,0,0,0,n,kind)
 section([0,-.055,-.02],[0,.008,0],.075,.079,carbon)
 section([0,-.016,-.006],[0,-.006,-.002],.079,.081,ice)
 section([0,0,0],[0,.072,.009],.081,.067,black)
 section([0,.072,.009],[0,.087,.009],.067,.01,black)
 section([-k*.055,.006,.02],[-k*.051,.048,.045],.033,.027,black)
 // The leather handle passes through the fist and a riveted saddle.
 for(const s of sides){
  section([s*.061,.028,.007],[s*.049,.141,.014],.019,.016,oxblood)
  section([s*.048,.109,.002],[s*.048,.109,.029],.009,.009,amber,brass,6,2)
 }
 section([-.065,.132,.011],[.065,.132,.011],.022,.022,0xd18c27,brass)
 const n=12,ring=(i,y,r)=>{
  const a=i*PI*2/n
  return [r*size*cos(a),.13+y*size,.012+.81*r*size*sin(a)]
 }
 const wall=(low,r0,high,r1,color,metal=brass)=>{
  for(let j=0;j<n;j++)moving.quad(ring(j,low,r0),ring(j+1,low,r0),ring(j+1,high,r1),ring(j,high,r1),color,metal,1)
 }
 wall(0,.01,.015,.079,0xcf8526)
 wall(.015,.079,.062,.105,0xffcb55)
 wall(.062,.105,.157,.109,0xf5b22f)
 wall(.157,.109,.17,.114,0xb97826)
 wall(.17,.114,.216,.135,0xffcd52)
 wall(.216,.135,.232,.137,0xffe08b)
 wall(.232,.137,.232,.123,0xea9b2d)
 wall(.232,.123,.082,.087,0x714323,grip)
 wall(.082,.087,.079,.001,0x382820,grip)
 section([0,.14,.012],[0,.13+.219*size,.012],.013,.011,carbon,clapper)
 section([0,.13+.2*size,.012],[0,.13+.239*size,.012],.027,.023,steel,clapper)
 section([0,.13+.239*size,.012],[0,.13+.248*size,.012],.023,.001,ink,clapper)
}
const coats=[0xe29223,0x29354a,0x338194,0xe04428,0x585a73,0x175c88,0x297266,0xb52135,0x393e4c,0xccdae3]
const pants=[0x243044,0x323845,0x322c34,0x202935,0xa37c45]
function fan(d,h,x,z,orientation,id,staff=false,bell=-1){
 const see=(p)=>h(x+cos(orientation)*p,z+sin(orientation)*p)
 const a=see(-.14),b=see(.14),y=(a+b)*.5
 const col=staff?red:coats[id%coats.length],leg=pants[(id*7)%pants.length]
 const scarf=coats[(id+3)%coats.length],tall=.953+.067*sin(id*1.35)
 const hat=(id*7)%10
 const skin=[0xb77751,0xefaf87,0x946140,0xe1a57e][id%4]
 const cheers=!staff&&id%7!==1
 d.at(x,y,z,orientation,()=>{
  const mid=tall*.852,H=tall*1.202,Y=tall*1.548
  for(const s of sides){
   const foot=(s<0?a:b)-y
   const knee=[s*.123,.421*tall,.055]
   d.box(s*.14,foot+.09,.028,.141,.182,.301,ink,0,1)
   limb(d,[s*.14,foot+.102,0],knee,.103,.086,leg,1)
   limb(d,knee,[s*.089,mid+.046,-.035],.097,.119,leg,1)
   d.box(s*.14,foot+.168,.061,.142,.054,.181,carbon,0,2)
  }
  d.loft(0,mid-.085,-.037,.402,.289,0,H+.201,.008,.439,.282,col,0,1)
  d.loft(0,H+.179,.008,.454,.286,0,H+.305,.028,.204,.195,staff?carbon:col,0,1)
  limb(d,[0,H+.235,.023],[0,Y+.058,.039],.129,.105,staff?ice:scarf,1)
  d.box(0,H-.124,.139,.016,.546,.022,carbon,0,2)
  if(staff){
   d.box(0,H-.043,.161,.334,.279,.018,ice,0,1)
   mark(d,0,H-.032,.175,.25,red,1)
   d.box(0,H-.051,-.18,.371,.282,.024,ice,0,1)
   d.at(0,H-.051,-.2,PI,()=>mark(d,0,0,0,.231,red))
  }
  const face=[0,Y+.014,.049],top=[0,Y+.191,.049]
  limb(d,face,top,.09,.116,skin,1,0,0,0,8)
  d.box(0,Y+.161,.147,.216,.087,.063,black,0,1)
  d.face(0,Y+.164,.185,.193,.058,id%2?0xd7751c:0x36688a,mirror,2)
  limb(d,[0,Y+.184,.041],[0,Y+.303,.034],.134,.099,staff?ink:coats[hat],1,0,0,0,8)
  limb(d,[0,Y+.302,.034],[0,Y+.33,.032],.101,.003,staff?ink:coats[hat],1)
  if(!staff&&id%3===0)d.box(0,Y+.352,.029,.081,.083,.086,ice,0,2)
  for(const s of sides){
   const handUp=cheers&&(id%2===0||s===1||bell>=0)
   if(bell>=0&&s===1){
    handbell(d,[s*.19,H+.13,.009],H,s,col,orientation,bell)
    continue
   }
   const phase=id*.859+s*.9
   const A=[s*.19,H+.13,.009],B=[s*(handUp?.365:.29),H+(handUp?.316:-.133),.118]
   const C=[s*(handUp?.27+.088*cos(id):.189),H+(handUp?.585+.046*sin(id):staff?-.303:.055),.288]
   const D=[C[0],C[1]+(handUp?.081:-.048),C[2]+.051]
   const t=handUp?1:0
   limb(d,A,B,.104,.083,col,1,phase,0,t*.32)
   limb(d,B,C,.085,.064,col,1,phase,t*.32,t)
   limb(d,C,D,.071,.061,black,1,phase,t,t)
   limb(d,D,[D[0],D[1]+(handUp?.042:-.024),D[2]+.021],.064,.006,black,1,phase,t,t)
  }
 })
}
function tripod(d,h,x,z,turn){
 const y=h(x,z)
 for(let i=0;i<3;i++){
  const a=i*PI*2/3,X=x+.51*cos(a),Z=z+.51*sin(a)
  d.beam([X,h(X,Z),Z],[x,y+1.274,z],.05,carbon,1)
 }
 d.at(x,y,z,turn,()=>{
  d.box(0,1.43,0,.201,.313,.476,black,0,1)
  d.box(0,1.624,0,.074,.066,.32,steel,0,1)
  d.box(-.162,1.476,-.145,.147,.118,.043,carbon,0,1)
  d.box(0,1.44,.285,.157,.151,.22,carbon,0,1)
  d.box(0,1.44,.411,.254,.215,.126,black,0,1)
  d.face(0,1.44,.48,.171,.132,0x26415d,mirror,1)
 })
}
// Six arched openings stretch between snow anchors and one central mast.
// Keep the same silhouette in all three distance ranges.
function canopy(d,h,x,z,r,bearing){
 const y=h(x,z),peak=y+r*1.12,navy=0x12235b
 const foot=(a,k)=>[x+k*cos(a),z+k*sin(a)]
 for(let wing=0;wing<6;wing++){
  const start=bearing+(wing-.5)*PI/3
  const grid=[]
  for(let i=0;i<=6;i++){
   const u=i/6,angle=start+PI/3*u
   const arch=Math.sqrt(4*u*(1-u))
   const [a,b]=foot(angle,r*(1-.285*arch))
   const drop=peak-h(a,b)-.28-arch*r*.325
   grid[i]=[.25,.5,.75,1].map(v=>{
    const [X,Z]=foot(angle,r*v*(1-.285*arch*v))
    return [X,peak-drop*v*(1+.433*(1-v)),Z]
   })
  }
  for(let i=0;i<6;i++){
   const a=i/6,b=(i+1)/6
   // Two crown triangles share the same peak and middle point. This
   // leaves more of the far batch available for shaping the scallops.
   if(i%2===0)d.quad([x,peak,z],grid[i][0],grid[i+1][0],grid[i+2][0],navy,canvasRoof,0,
    [b,0,a,.25,b,.25,b+1/6,.25])
   for(let j=0;j<3;j++){
    const c=(j+1)/4,e=(j+2)/4,l=grid[i],m=grid[i+1]
    d.quad(l[j],m[j],m[j+1],l[j+1],navy,canvasRoof,0,[a,c,b,c,b,e,a,e])
   }
  }
  const [X,Z]=foot(start,r),Y=h(X,Z)
  d.beam([X,Y+.28,Z],[X,Y-.24,Z],.097,rope,1)
  d.box(X,Y+.12,Z,.18,.16,.18,red,0,1)
  d.box(X,Y+.214,Z,.147,.061,.147,steel,0,2)
  // Load webbing wraps the metal foot at the end of each reinforced rib.
  d.beam(grid[0][2],[X,Y+.17,Z],.086,red,1)
 }
 column(d,x,z,y-.24,peak,.094,steel,1)
 column(d,x,z,y-.19,y+1.97,.201,red,1)
 column(d,x,z,peak-.22,peak+.096,.124,amber,1)
 // Timing desk faces back up the course. Its legs meet the snow on
 // either side independently, including on the steep downhill edge.
 const u=x-.67*Math.sign(x),v=z-1.42,w=min(4.4,r*.58)
 const desk=max(h(u-w*.5,v),h(u+w*.5,v))+.98
 d.box(u,desk,v,w,.132,.69,ink,0,1)
 for(const side of sides){
  const X=u+side*(w*.5-.13)
  for(const a of sides){
   const Z=v+.25*a,Y=h(X,Z)
   d.box(X,(desk+Y)/2-.09,Z,.071,desk-Y+.18,.071,steel,0,1)
  }
  d.box(u+side*w*.26,desk+.28,v,.65,.422,.096,ink,0,1)
  d.face(u+side*w*.26,desk+.28,v+.054,.59,.369,0x395770,mirror,2)
 }
 d.box(u,desk-.353,v-.301,w-.056,.61,.038,red,cloth,1)
 d.at(u,desk-.35,v-.333,PI,()=>d.face(0,0,0,w*.84,.44,ice,type(title),1))
}
export function eventGeometry(start,height,finish=false){
 const [x,z,yaw]=start,y=height(x,z),dx=sin(yaw),dz=cos(yaw)
 const h=(a,b)=>height(x+dz*a+dx*b,z-dx*a+dz*b)-y
 const d=drawing(words)
 arch(d,h,finish)
 if(finish){
  // Two working lanes beyond the gate keep photographers and marshals
  // outside the course. Neither side of the run-out closes across the skis.
  for(const s of sides){
   for(const [a,b,c,z,n,cloth] of endGate.nets)fence(d,h,s*a,b,s*c,z,n,cloth)
   for(const [a,b,size] of [[15,-31,5.51],[11.93,-16,5.82],[8.93,4,6.61],[9.63,14,6.02]]){
    feather(d,s*a,h(s*a,b),b,size,s)
   }
   for(let j=0;j<39;j++){
    const row=j>=23?1:0,id=(s>0?43:2)+j
    const Z=-3.6+(j%23)*1.51+sin(id*37.81)*.347
    if(abs(Z)<2.78||s>0&&row&&abs(Z-9)<3.7)continue
    const X=s*(8.806+max(0,Z-13)*.224+.931*row+.173*cos(3.44*id))
    const turn=s*(PI*.5+.61+.29*sin(id*.34))
    fan(d,h,X,Z,turn,id,false,ringers.indexOf(id))
   }
   for(const j of [0,1,2,3]){
    const Z=-13+j*2.03
    fan(d,h,s*(9.75+.212*(-4-Z)),Z,s*1.87,j+7,true)
   }
   tripod(d,h,s*13.4,-19,s*2.5)
   fan(d,h,s*13.81,-18.45,s*2.5,12,true)
  }
  // The main tent takes the last flag's place on camera right. The
  // smaller timing station and far flag frame the opposite crowd.
  feather(d,13.31,h(13.31,29),29,5.61,1)
  canopy(d,h,17.1,8.3,6.45,-2.46)
  fan(d,h,16.01,7.61,2.43,9,true)
  canopy(d,h,-21.5,50,11.3,-1.12)
  fan(d,h,-20.33,49.29,-2.14,12,true)
 }else{
  for(const s of sides){
   for(const [a,b,c,z,n,cloth] of startGate.nets)fence(d,h,s*a,b,s*c,z,n,cloth)
   feather(d,s*3.13,h(s*3.13,1.78),1.78,4.27,s)
   feather(d,s*4.721,h(s*4.721,7.74),7.74,3.54,s)
   fan(d,h,s*3.086,-.59,s*1.36,11,true)
   fan(d,h,s*3.46,2.99,s*2.104,s>0?5:3,true)
  }
  tripod(d,h,4.316,4.618,2.31)
  fan(d,h,4.696,5.236,2.31,6)
 }
 return d.geometry()
}
export function createSite(scene,camera,height,u,extra){
 let site=null,paint
 const gates=[]
 function dispose(){
  for(const mesh of gates){scene.remove(mesh);mesh.geometry.dispose()}
  gates.length=0
  if(paint){
   paint.uniforms.words.value.dispose()
   paint.dispose()
  }
  paint=site=null
 }
 function set(line){
  if(line===site)return
  dispose()
  if(!line)return
  site=line
  paint=material(u,extra)
  for(const [finish,point] of [line.start,line.finish].entries()){
   const [x,z,yaw]=point
   const mesh=new T.Mesh(eventGeometry(point,height,!!finish),paint)
   mesh.position.set(x,height(x,z),z);mesh.rotation.y=yaw
   mesh.userData.footing={point,finish:!!finish,base:mesh.position.y}
   mesh.layers.enable(movingShadowLayer)
   mesh.name=finish?'Aiguilles Open · Arrivée':'Aiguilles Open · Départ'
   gates.push(mesh);scene.add(mesh)
  }
 }
 function update(sceneTime,rider){
  if(!site)return false
  paint.uniforms.eventTime.value=sceneTime
  // Deterministic on seek and pause. Stop shaking if the skier passes
  // far outside the course or clears the far end of the run-out.
  const [x,z,yaw]=site.finish
  const dx=sin(yaw),dz=cos(yaw),u=rider?rider.x-x:0,v=rider?rider.z-z:0
  const along=u*dx+v*dz,side=u*dz-v*dx,S=T.MathUtils.smoothstep
  paint.uniforms.cheer.value=rider?S(along,-35,0)*(1-S(along,12,30))*(1-S(abs(side),10,14)):0
  let moving=false
  for(const mesh of gates){
   const footing=mesh.userData.footing
   const y=height(mesh.position.x,mesh.position.z)
   // During a cold direct link the fine survey can replace the regional
   // map beneath us. Follow its lift, then re-fit once it has settled.
   if(abs(mesh.position.y-y)<.003&&abs(footing.base-y)>.093){
    mesh.geometry.dispose()
    mesh.geometry=eventGeometry(footing.point,height,footing.finish)
    footing.base=y
   }
   mesh.position.y=y
   const distance=camera.position.distanceTo(mesh.position)
   mesh.visible=distance<1830
   if(mesh.visible){
    const g=mesh.geometry
    g.setDrawRange(0,g.userData.counts[distance<105?2:distance<313?1:0])
    moving ||= distance<310
   }
  }
  return moving
 }
 return {set,update,dispose}
}
