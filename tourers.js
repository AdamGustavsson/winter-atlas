import {partyRoles,reaction} from './conversation.js'
import {groomed} from './snowDay.js'
import {steepRun,steepPose} from './steepSki.js'
import {airApproach,planAirs,rideAir} from './airs.js'
import {requin,terraceFloor} from './requin.js'
import {detours} from './glacier.js'
import {sunWay} from './daylight.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {localLight,movingShadowLayer} from './shadows.js'
import {breventDistance,planeHeight} from './terrain.js'
import {looks,skier} from './skier.js'
import {draw as drawSkis} from './skis.js'
import {tourPose} from './motion.js'
import {arrival,arrivalPose} from './refugeClimb.js'
import {hesitation} from './muletsStory.js'
import {bootBearing} from './tourSupport.js'
import {bridge} from './outing.js'
import {trailGrooming} from './mottets.js'
import {KICK,STEP,kickTurn,uphill,wrap} from './kickturn.js'

// Ski tourers along the drawn routes: skinning up, bootpacking with skis on the
// pack, having lunch and skiing down. All of them are invented. They say nothing
// about real traffic, conditions or safe places to stop.
const V=T.Vector3,{lerp,clamp,smoothstep:ease}=T.MathUtils
const rest0=[0,0,0,0],unit=new V(0,1,0),signs=[-1,1]
// Colours above this value are looked up per person: jacket, trousers, helmet, skis, pack.
const COAT=0x1000000,LEGS=COAT+1,HAT=COAT+2,SKI=COAT+3,PACK=COAT+4
const outfits=[
 [0xd8402f,0x1d2b38,0xf2f4f5,0xf0c22e,0x39434e],[0x2787cf,0x2a3037,0xe3632b,0xe8ecef,0xc93a2c],
 [0xe9b72f,0x2b3c4c,0x3a8f63,0xd63a35,0x2c5f8a],[0x2f9a74,0x39424c,0xf2f4f5,0x2f7fc6,0xe08a2b],
 [0x8253a8,0x222b36,0xf1c13e,0x39c1b4,0x4a525c],[0xf07b2c,0x25405c,0x2b2f36,0xf5f6f7,0x2f7a5b]
]
// Far away, and on the rope, the party wears the same colours as close up.
const casual=outfits.length,cast=Object.keys(looks);for(const l of Object.values(looks))outfits.push([l.coat,l.navy,l.helmet,l.accent,l.pack])
const outfitFor=name=>casual+cast.indexOf(name)
const guideOutfit=outfitFor('guide')
const WEB=COAT+5,COIL=COAT+6
const skin=0xd9a184,dark=0x20272e,metal=0x9aa7b1,bread=0xd9a558
// A vertex carries how it moves: stride along the skis, foot lift, how far it
// follows the slope and how far it travels from lap to mouth.
function body(){
 const at=[],norm=[],tint=[],limb=[],ix=[]
 function add(g,c,place,way){
  const n=at.length/3,p=new V(),r=new T.Matrix3().getNormalMatrix(place)
  const {position:a,normal:b}=g.attributes
  for(let i=0;i<a.count;i++){
   p.fromBufferAttribute(a,i);const t=p.y+.5
   p.applyMatrix4(place);at.push(p.x,p.y,p.z);limb.push(...way(t,p))
   p.fromBufferAttribute(b,i).applyMatrix3(r).normalize();norm.push(p.x,p.y,p.z)
   if(c>=COAT)tint.push(-1,c-COAT,0);else tint.push((c>>16)/255,(c>>8&255)/255,(c&255)/255)
  }
  if(g.index)for(const i of g.index.array)ix.push(i+n);else for(let i=0;i<a.count;i++)ix.push(i+n)
 }
 const rest=[0,0,0,0],fixed=w=>()=>w
 const cone=new T.CylinderGeometry(1,1,1,8,1),ball=new T.SphereGeometry(1,12,9),cube=new T.BoxGeometry(1,1,1)
 return {
  // A limb with its own thickness and motion at each end.
  limb(c,a,b,ra,rb=ra,wa=rest,wb=wa){
   const A=new V(...a),B=new V(...b),d=B.clone().sub(A),l=d.length()
   const g=cone.clone(),p=g.attributes.position
   for(let i=0;i<p.count;i++){const r=p.getY(i)<0?ra:rb;p.setX(i,p.getX(i)*r);p.setZ(i,p.getZ(i)*r)}
   add(g,c,new T.Matrix4().compose(A.add(B).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(unit,d.divideScalar(l)),new V(1,l,1)),t=>wa.map((v,k)=>lerp(v,wb[k],t)))
  },
  thigh(a,b,ra,rb,wa=rest,wb=wa){
   this.limb(LEGS,a,b,ra,rb,wa,wb)
   const at=t=>a.map((v,i)=>lerp(v,b[i],t)),motion=t=>wa.map((v,i)=>lerp(v,wb[i],t))
   const r=lerp(ra,rb,.48)+.008
   this.limb(WEB,at(.42),at(.54),r,r,motion(.42),motion(.54))
  },
  ball(c,x,y,z,a,b,d,w=rest){add(ball,c,new T.Matrix4().compose(new V(x,y,z),new T.Quaternion(),new V(a,b,d)),fixed(w))},
  box(c,x,y,z,a,b,d,rot=[0,0,0],w=rest){add(cube,c,new T.Matrix4().compose(new V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(...rot)),new V(a,b,d)),fixed(w))},
  soft(c,x,y,z,a,b,d,r,rot=[0,0,0],w=rest){
   add(new RoundedBoxGeometry(a,b,d,2,r),c,new T.Matrix4().compose(new V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(...rot)),new V(1,1,1)),fixed(w))},
  done(){
   const g=new T.BufferGeometry()
   for(const [name,v,n] of [['position',at,3],['normal',norm,3],['tint',tint,3],['limb',limb,4]])g.setAttribute(name,new T.Float32BufferAttribute(v,n))
   g.setIndex(ix);return g
  }
 }
}
function head(m,x,y,z){
 m.ball(skin,x,y,z,.093,.115,.105);m.ball(HAT,x,y+.045,z-.012,.122,.112,.135)
 m.soft(dark,x,y+.012,z+.09,.165,.062,.05,.02);m.limb(COAT,[x,y-.2,z-.05],[x,y-.08,z-.02],.075,.066)
}
function torso(m,y,z,lean){
 // Hips at y, shoulders above them, bent forwards by lean.
 const c=Math.cos(lean),s=Math.sin(lean),p=(h,d=0)=>[y+h*c-d*s,z+h*s+d*c]
 m.soft(LEGS,0,y+.02,z,.33,.24,.24,.09,[lean,0,0])
 m.soft(COAT,0,...p(.3),.37,.5,.25,.1,[lean,0,0]);m.soft(COAT,0,...p(.45),.43,.2,.25,.095,[lean,0,0])
 m.soft(WEB,0,...p(.12),.393,.062,.27,.03,[lean,0,0])
 return p
}
function pack(m,p){
 const lean=Math.atan2(p(1)[1]-p(0)[1],p(1)[0]-p(0)[0])
 m.soft(PACK,0,...p(.31,-.22),.29,.5,.2,.075,[lean,0,0]);m.soft(PACK,0,...p(.55,-.2),.27,.13,.23,.05,[lean,0,0])
 for(const s of signs)m.limb(dark,[s*.12,...p(.56,-.05)],[s*.13,...p(.22,.13)],.02)
 for(const k of signs)m.limb(COIL,[0,...p(.56,-.33)],[k*.18,...p(.47,-.33)],.037,.044)
 return lean
}
function pose(kind){
 const m=body()
 if(kind==='skin'||kind==='boot'||kind==='kick'){
  // In a kick turn a vertex carries its side, how far it follows that foot
  // and how far it follows that pole.
  const kick=kind==='kick',boot=kind==='boot',p=torso(m,.93,0,boot?.3:.2)
  for(const s of signs){
   const x=s*.115,foot=kick?[s,1,0,0]:[s,boot?s:0,1,0],knee=kick?[s,.5,0,0]:[s*.6,boot?s*.75:0,.55,0],shin=kick?[s,.78,0,0]:[s*.8,boot?s*.9:0,.8,0]
   if(!boot){
    m.box(SKI,x,.028,.12,.098,.026,1.52,[0,0,0],foot);m.box(SKI,x,.075,.945,.09,.022,.2,[-.5,0,0],foot)
    m.box(dark,x,.058,.0,.07,.035,.4,[0,0,0],foot)
   }
   m.soft(dark,x,.13,.02,.115,.15,.31,.045,[0,0,0],foot);m.limb(dark,[x,.17,-.045],[x,.38,-.01],.066,.07,foot,shin)
   m.limb(LEGS,[x,.34,-.02],[x*1.04,.53,.075],.07,.078,shin,knee);m.thigh([x*1.04,.52,.075],[s*.09,.93,.0],.08,.105,knee,rest0)
   const swing=kick?[s,0,.6,0]:[-s*.75,0,0,0],half=kick?[s,0,.3,0]:[-s*.36,0,0,0],[Y,Z]=p(.47,.02),hand=[s*.3,1.08,boot?.42:.4]
   m.limb(COAT,[s*.2,Y,Z],[s*.29,1.13,.17],.068,.056,rest0,half);m.limb(COAT,[s*.29,1.13,.17],hand,.055,.046,half,swing)
   m.ball(dark,...hand,.055,.055,.06,swing)
   if(boot&&s>0){
    // An axe, held by its head and pushed into the snow.
    m.limb(metal,hand,[s*.33,.38,.5],.014,.014,swing,[-s*.75,0,.6,0]);m.box(metal,hand[0],hand[1]+.03,hand[2],.02,.03,.27,[0,0,0],swing)
   }else m.limb(metal,[hand[0],hand[1]+.07,hand[2]],[s*.36,.0,.17],.011,.008,swing,kick?[s,0,1,0]:[-s*.75,0,1,0])
  }
  const lean=pack(m,p);head(m,0,...p(.74,.05))
  if(boot)for(const s of signs){
   // Skis strapped to both sides of the pack, tips meeting overhead.
   m.box(SKI,s*.13,...p(.52,-.27),.09,1.62,.025,[lean,0,s*.13]);m.box(dark,s*.165,...p(.27,-.245),.07,.36,.05,[lean,0,s*.13])
  }
 }else if(kind==='ski'){
  const p=torso(m,.75,-.12,.55)
  for(const s of signs){
   const x=s*.15
   m.box(SKI,x,.03,.06,.1,.028,1.52);m.box(SKI,x,.08,.885,.092,.024,.2,[-.5,0,0])
   m.soft(dark,x,.13,-.02,.115,.15,.31,.045);m.limb(dark,[x,.17,-.08],[x,.4,.02],.066,.07)
   m.limb(LEGS,[x,.36,.0],[s*.17,.53,.17],.072,.082);m.thigh([s*.17,.52,.17],[s*.1,.76,-.13],.084,.11)
   const [Y,Z]=p(.46,.02),hand=[s*.38,.9,.52]
   m.limb(COAT,[s*.2,Y,Z],[s*.4,.95,.25],.068,.056);m.limb(COAT,[s*.4,.95,.25],hand,.055,.046)
   m.ball(dark,...hand,.055,.055,.06);m.limb(metal,[hand[0],hand[1]+.06,hand[2]+.05],[s*.5,.22,-.33],.011,.008)
  }
  pack(m,p);head(m,0,...p(.73,.11))
 }else if(kind==='rope'){
  // Facing the slope and leaning out, with the rope running to an anchor above.
  const p=torso(m,.86,-.34,-.34)
  for(const s of signs){
   const x=s*.17,foot=[0,s,1,0]
   m.soft(dark,x,.14,.1,.115,.15,.31,.045,[-.5,0,0],foot);m.limb(LEGS,[x,.18,.05],[x,.55,-.06],.072,.082,foot,[0,s*.5,.5,0])
   m.thigh([x,.55,-.06],[s*.1,.86,-.32],.084,.11,[0,s*.5,.5,0],rest0)
   const [Y,Z]=p(.46,.02);m.limb(COAT,[s*.2,Y,Z],[s*.27,1.05,-.2],.068,.056)
   const hand=s>0?[.1,1.12,.05]:[-.24,.78,-.3];m.limb(COAT,[s*.27,1.05,-.2],hand,.055,.046);m.ball(dark,...hand,.055,.055,.06)
  }
  pack(m,p);head(m,0,...p(.73,.06))
  m.limb(0xe2542f,[.1,1.12,.05],[-.24,.78,-.3],.014,.014)
  const lean=-.34;for(const s of signs)m.box(SKI,s*.13,...p(.52,-.27),.09,1.62,.025,[lean,0,s*.13])
 }else if(kind==='change'){
  // Bent over the bindings, with the skis flat on the snow.
  const p=torso(m,.82,-.2,1.12)
  for(const s of signs){
   const x=s*.14
   m.box(SKI,x,.028,.12,.098,.026,1.52,[0,0,0],[0,0,1,0]);m.box(SKI,x,.075,.945,.09,.022,.2,[-.5,0,0],[0,0,1,0])
   m.soft(dark,x,.13,.02,.115,.15,.31,.045,[0,0,0],[0,0,1,0]);m.limb(dark,[x,.17,-.045],[x,.4,.02],.066,.07,[0,0,1,0],[0,0,.6,0])
   m.limb(LEGS,[x,.36,.0],[s*.16,.55,.1],.072,.082,[0,0,.6,0],[0,0,.4,0]);m.thigh([s*.16,.54,.1],[s*.1,.83,-.2],.084,.11,[0,0,.4,0],rest0)
   const [Y,Z]=p(.46,.02),busy=s>0?[0,0,.5,.3]:[0,0,.5,0],hand=[s*.17,.3,.3]
   m.limb(COAT,[s*.2,Y,Z],[s*.27,.62,.3],.068,.056);m.limb(COAT,[s*.27,.62,.3],hand,.055,.046,rest0,busy);m.ball(dark,...hand,.055,.055,.06,busy)
  }
  pack(m,p);head(m,0,...p(.72,.1))
 }else if(kind==='sit'){
  const p=torso(m,.44,-.06,.17)
  m.soft(PACK,0,.16,-.1,.5,.3,.34,.09)
  for(const s of signs){
   const knee=[0,0,.4,0],foot=[0,0,1,0]
   m.thigh([s*.1,.43,-.02],[s*.16,.5,.4],.105,.082,rest0,knee)
   m.limb(LEGS,[s*.16,.5,.4],[s*.17,.22,.5],.08,.07,knee,foot)
   m.limb(dark,[s*.17,.3,.47],[s*.17,.12,.53],.07,.068,foot)
   m.soft(dark,s*.17,.08,.58,.115,.14,.31,.045,[0,0,0],foot)
   const eat=s>0?[0,0,0,1]:rest0,half=s>0?[0,0,0,.35]:rest0,hand=[s*.13,.67,.34],[Y,Z]=p(.46,.02)
   m.limb(COAT,[s*.2,Y,Z],[s*.29,.66,.1],.068,.056,rest0,half);m.limb(COAT,[s*.29,.66,.1],hand,.055,.046,half,eat)
   m.ball(skin,...hand,.045,.045,.05,eat)
   if(s>0)m.soft(bread,.1,.7,.37,.16,.06,.075,.025,[0,.3,0],eat);else m.limb(0xc8392e,[-.13,.6,.38],[-.13,.76,.38],.035)
  }
  head(m,0,...p(.74,.03))
 }else if(kind==='stand'){
  const p=torso(m,.95,0,.06)
  for(const s of signs){
   m.soft(dark,s*.14,.1,.03,.115,.17,.31,.045,[0,0,0],[0,0,1,0]);m.limb(dark,[s*.14,.15,-.03],[s*.14,.4,0],.068,.07)
   m.limb(LEGS,[s*.14,.37,0],[s*.13,.55,.05],.072,.08);m.thigh([s*.13,.55,.05],[s*.09,.96,0],.082,.108)
   const eat=s>0?[0,0,0,.8]:rest0,half=s>0?[0,0,0,.3]:rest0,hand=s>0?[.14,1.2,.33]:[-.26,.93,.12],[Y,Z]=p(.46,.02)
   m.limb(COAT,[s*.2,Y,Z],[s*.29,1.13,.04],.068,.056,rest0,half);m.limb(COAT,[s*.29,1.13,.04],hand,.055,.046,half,eat)
   m.ball(skin,...hand,.045,.045,.05,eat);if(s>0)m.limb(0x2f7fc6,[.12,1.18,.37],[.12,1.28,.37],.037,.042,eat)
  }
  pack(m,p);head(m,0,...p(.74,.03))
 }else{ // skis and poles planted in the snow
  for(const s of signs){
   m.box(SKI,s*.055,.62,0,.098,1.72,.026,[.06,0,s*.03]);m.box(SKI,s*.085,1.55,.075,.09,.2,.024,[.45,0,s*.03]);m.box(dark,s*.05,.62,.035,.07,.36,.05,[.06,0,s*.03])
   m.limb(metal,[s*.05+.32,-.1,.02],[s*.07+.33,1.12,-.03],.008,.011);m.limb(dark,[s*.07+.33,1.02,-.026],[s*.07+.33,1.16,-.032],.019)
  }
 }
 return m.done()
}

const kinds=['skin','kick','boot','ski','rope','sit','stand','kit','change']
function finish(u,extra,air,kick=false){
 const palette=outfits.flat().map(c=>new V((c>>16)/255,(c>>8&255)/255,(c&255)/255))
 // Drawn after the route lines, so a line on the snow never crosses a person.
 return new T.ShaderMaterial({transparent:true,defines:kick?{KICK:1}:{},uniforms:{...extra,mode:u.mode,grain:u.grain,palette:{value:palette}},
  vertexShader:`
   attribute vec3 tint;attribute vec4 limb,who;attribute vec3 tilt;
   uniform vec3 palette[${palette.length}];
   varying vec3 world,nrm,paint;varying vec2 sun;varying float cover;
   #ifdef KICK
   // Where each foot is, relative to the body, and which way it points.
   attribute vec4 left,right;
   vec3 swivel(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c+v.z*s,v.y,v.z*c-v.x*s);}
   vec3 tipped(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,v.y*c+v.z*s,v.z*c-v.y*s);}
   #endif
   void main(){
    cover=who.w;
    vec3 p=position,facing=normal;
    #ifdef KICK
    vec4 foot=limb.x>0.?left:right;
    float w=limb.y,tip=limb.x>0.?tilt.x:tilt.y;
    if(w>0.){
     vec3 pivot=vec3(sign(limb.x)*.115,0.,0.),q=tipped(p-pivot,tip*w);
     // A lifted leg bends at the knee.
     q.z+=.7*max(0.,foot.y)*4.*w*(1.-w);
     p=pivot+swivel(q,foot.w*w)+(foot.xyz-pivot)*w;
     facing=swivel(tipped(normal,tip*w),foot.w*w);
    }else if(limb.z>0.){
     p=swivel(p,foot.w*.6*limb.z);p.y+=max(0.,foot.y)*.5*limb.z;
     facing=swivel(normal,foot.w*.6*limb.z);
    }
    #else
    float s=sin(who.x);
    p.z+=limb.x*.29*(.5+(who.y-floor(who.y+.5))/.8)*s;
    // The foot leaves the snow only on its way forwards.
    p.y+=max(0.,limb.y*cos(who.x))*.17;
    p.xyz+=limb.w*vec3(-.1,.36,-.16)*smoothstep(.35,.95,sin(who.x*.37));
    p.y+=limb.z*dot(tilt.xy,vec2(p.z,p.x));
    p.y+=(1.-limb.z)*.018*cos(2.*who.x);
    #endif
    world=(instanceMatrix*vec4(p,1.)).xyz;
    nrm=normalize(mat3(instanceMatrix)*facing);
    int outfit=int(who.y+.5);
    // Optional gear uses separate triangles. Collapse it for unequipped instances.
    if(tint.r<0.&&tint.g>=5.){
     bool coil=tint.g>5.5;
     if(coil?outfit!=${guideOutfit}:tilt.z<.5)world=instanceMatrix[3].xyz;
     paint=coil?vec3(1.,.38,.06):vec3(.14,.16,.19);
    }else paint=tint.r<0.?palette[outfit*5+int(tint.g+.5)]:tint;
    sun=vec2(who.z,position.y);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   uniform vec3 mode;uniform sampler2D grain;
   varying vec3 world,nrm,paint;varying vec2 sun;varying float cover;
   ${localLight}${air}
   void main(){
    // Two poses share the pixels while one replaces the other. A negative
    // cover takes exactly those that the other pose has given up.
    float grit=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
    if(cover<0.?grit<1.+cover:grit>=cover)discard;
    if(shadowView){gl_FragColor=encodeDepth();return;}
    vec3 n=normalize(nrm),s=sunDir(),ray=world-cameraPosition;
    float dist=length(ray);vec3 eye=-ray/dist;
    float lit=sun.x*occlusion(world+n*.05);
    // Snow throws light back up at everyone standing on it.
    vec3 bounce=(skyLight()*.35+sunLight()*.34*sun.x)*max(0.,.55-.45*n.y);
    vec3 c=paint*(skyLight()*(.6+.34*n.y)*mix(.72,1.,smoothstep(0.,.6,sun.y))+bounce+sunLight()*lit*pow(max(0.,dot(n,s)),.8)*1.1);
    c+=lit*.09*pow(max(0.,dot(reflect(-s,n),eye)),28.);
    gl_FragColor=vec4(atmosphere(c,ray,dist,eye,s),1.);
   }`})
}
const SHARP=1.05
const corner=(a,b,c)=>wrap(Math.atan2(c[0]-b[0],c[1]-b[1])-Math.atan2(b[0]-a[0],b[1]-a[1]))
// Cut a drawn line into stretches by how people travel on it.
function stretches(points,kind,height,step=3){
 const xs=[points[0][0]],zs=[points[0][1]]
 const line=points.filter((p,i)=>!i||Math.hypot(p[0]-points[i-1][0],p[1]-points[i-1][1])>1e-6)
 // Sample every 3 m or so, always hitting the corners of the switchbacks.
 let from=0
 for(let i=1;i<line.length;i++){
  if(i<line.length-1&&Math.abs(corner(line[i-1],line[i],line[i+1]))<SHARP)continue
  const ways=[0];for(let j=from+1;j<=i;j++)ways.push(ways.at(-1)+Math.hypot(line[j][0]-line[j-1][0],line[j][1]-line[j-1][1]))
  const L=ways.at(-1),n=Math.max(1,Math.round(L/step))
  for(let k=1,j=0;k<=n;k++){
   const d=k/n*L;while(j<ways.length-2&&ways[j+1]<d)j++
   const f=(d-ways[j])/(ways[j+1]-ways[j]),[x,z]=line[from+j],[X,Z]=line[from+j+1]
   xs.push(lerp(x,X,f));zs.push(lerp(z,Z,f))
  }
  from=i
 }
 const n=xs.length,h=xs.map((x,i)=>height(x,zs[i])),r=Math.round(42/step)
 const grade=h.map((_,i)=>{const a=Math.max(0,i-r),b=Math.min(n-1,i+r);return b>a?(h[b]-h[a])/((b-a)*step):0})
 const type=grade.map(g=>kind==='foot'?'boot':kind==='rope'?'rope':kind==='skin'?'skin':kind==='ski'?'ski':g<-.035?'ski':'skin')
 // The mapped glacier lines cross open crevasses. Nobody is drawn inside one.
 const gone=h.map((v,i)=>{let sum=0,n=0;for(let j=Math.max(0,i-6);j<=Math.min(h.length-1,i+6);j++){sum+=h[j];n++}return sum/n-v>2.6||Math.abs((h[Math.min(h.length-1,i+1)]??v)-v)/step>1.25?1:0})
 const open=gone.map((_,i)=>Math.max(...gone.slice(Math.max(0,i-3),i+4)))
 const out=[];let a=0
 for(let i=1;i<=n;i++)if(i===n||type[i]!==type[a]&&!type.slice(i,i+(kind?14:40)).includes(type[a])){
  // Neighbours share a point, so a person carries on where the last stretch ended.
  const b=Math.max(0,a-1)
  out.push({kind:type[a],xs:xs.slice(b,i),zs:zs.slice(b,i),grade:grade.slice(b,i),open:kind==='ski'||kind==='rope'||kind==='foot'?open.slice(b,i).fill(0):open.slice(b,i),step})
  a=i
 }
 return out
}
const S=T.MathUtils.smoothstep
// Seconds for a metre of track, by how steep and how high it is. Fit people
// with packs gain some 340 metres of height an hour, and far less in the thin
// air near 4,800 m. Going down on foot is quicker.
const effort=(kind,g,h)=>{
 if(kind==='rope')return 1
 const air=1-.4*clamp((h-2400)/2400,0,1)
 return ((kind==='boot'?g<0?1/.7-g/.35:1/.8+g/.085:1/.95+Math.max(0,g)/.095))/air
}
// Seconds to get going or stop, and seconds between two people.
const ramp={skin:1.5,boot:1,rope:1.5},gap={skin:11,boot:9,ski:2.8,rope:96}
const onSkis={skin:true,ski:true},CROWD=4,SWAP=.7
// Seconds from one left turn to the next. Faster skiing makes larger turns.
const RHYTHM=7.4,WIDE=11,SKID=1.35
const smooth=(a,r)=>{let v=a;for(let k=0;k<2;k++){const sum=[0];for(const x of v)sum.push(sum.at(-1)+x);v=v.map((_,i)=>{const e=Math.min(r,i,v.length-1-i);return (sum[i+e+1]-sum[i-e])/(2*e+1)})}return v}
// Speed and room for a descent: fast where it is steep, wide where it is open.
function descent(s,height,solid){
 const n=s.xs.length,{step}=s
 // A flowing line cuts the corners of the drawn one, by a few metres at most.
 const soft=[smooth(s.xs,7),smooth(s.zs,7)],stray=s.xs.map((x,i)=>Math.min(1,(s.fixed?.45:4)/Math.max(.01,Math.hypot(soft[0][i]-x,soft[1][i]-s.zs[i])))),keep=smooth(stray.map((_,i)=>Math.min(...stray.slice(Math.max(0,i-4),i+5))),4)
 // Keep the fitted line where rounding a corner would cut into a hollow.
 const bed=s.xs.map((x,i)=>height(x,s.zs[i]))
 const lip=bed.map((y,i)=>height(lerp(s.xs[i],soft[0][i],keep[i]),lerp(s.zs[i],soft[1][i],keep[i]))<y-.55?0:1)
 const round=smooth(lip.map((_,i)=>Math.min(...lip.slice(Math.max(0,i-3),i+4))),2)
 s.xs=s.xs.map((x,i)=>lerp(x,soft[0][i],keep[i]*round[i]));s.zs=s.zs.map((z,i)=>lerp(z,soft[1][i],keep[i]*round[i]))
 s.narrow=detours(s,height,solid)
 const {xs,zs}=s,h=xs.map((x,i)=>height(x,zs[i])),drop=smooth(s.grade.map(g=>-g),5)
 // Bring the chase camera back over the skier's trail in the trees.
 // Ease in before the first stem and hold until the lens has passed.
 const wooded=xs.map((x,i)=>solid(x,zs[i],9)>h[i]+.45?1:0)
 if(wooded.includes(1)){
  const r=Math.ceil(12/step)
  s.woods=smooth(wooded.map((_,i)=>Math.max(...wooded.slice(Math.max(0,i-4*r),i+2*r+1))),r)
 }
 const course=(i,r)=>{const a=Math.max(0,i-r),b=Math.min(n-1,i+r);return Math.atan2(xs[b]-xs[a],zs[b]-zs[a])}
 // How far the snow is open to both sides, and how much it falls across.
 const room=[],across=[]
 for(let i=0;i<n;i++){
  if(i%2){room.push(room.at(-1));across.push(across.at(-1));continue}
  const A=course(i,4),X=Math.cos(A),Z=-Math.sin(A);let free=WIDE+3
  for(const k of signs){
   let last=h[i]
   for(let d=1.75;d<=WIDE+3;d+=1.75){
    const x=xs[i]+k*d*X,z=zs[i]+k*d*Z,y=height(x,z),rough=(height(x+9*Z,z-9*X)+height(x-9*Z,z+9*X))/2-y
    if(Math.abs(y-last)/1.75>.85||Math.abs(rough)>1.65||(height(x+3*Z,z-3*X)+height(x-3*Z,z+3*X))/2-y>.54||solid(x,z,1.5)>y+1){free=Math.min(free,Math.max(0,d-1.75));break}
    last=y
   }
  }
  room.push(free);across.push(Math.abs(height(xs[i]+6*X,zs[i]+6*Z)-height(xs[i]-6*X,zs[i]-6*Z))/12)
 }
 const bend=xs.map((_,i)=>i<3||i>n-4?0:Math.abs(wrap(Math.atan2(xs[i+3]-xs[i],zs[i+3]-zs[i])-Math.atan2(xs[i]-xs[i-3],zs[i]-zs[i-3])))/(3*step))
 const tight=room.map((_,i)=>Math.min(...room.slice(Math.max(0,i-7),i+8)))
 let v=smooth(drop.map((g,i)=>Math.min(clamp(7.5+36*g,6,20),7+1.5*tight[i],Math.max(5,Math.sqrt(8/Math.max(.004,Math.max(...bend.slice(Math.max(0,i-4),i+10))))))),6)
 // A short rise consumes the approach glide. Ease down to pushing speed
 // on flat snow, then let the skier accelerate as the slope rolls over.
 if(s.fixed&&drop.some(g=>g<-.015)){
  const pace=smooth(drop.map((g,i)=>Math.min(v[i],2.2+6*S(g,-.06,.09))),3)
  v=v.map((speed,i)=>lerp(speed,pace[i],1-S(drop[i],.02,.12)))
 }
 // Double-pole across the level run-in, releasing into a glide on rolls.
 if(s.runIn)v=v.map((speed,i)=>{
  const left=(n-1-i)*step
  if(left>=s.runIn)return speed
  const r=Math.ceil(22/step),a=Math.max(0,i-r),b=Math.min(n-1,i+r)
  const fall=lerp(drop[i],(h[a]-h[b])/((b-a)*step),.45)
  return lerp(speed,Math.min(speed,2.45+5*S(fall,-.015,.085)),S(s.runIn-left,0,45))
 })
 // Turning uphill costs all the speed, so a traverse is skied with small turns.
 const lateral=2*Math.PI/RHYTHM
 s.wide=smooth(tight.map((r,i)=>Math.min(WIDE,Math.max(0,r-1.5),v[i]/lateral*Math.min(.8,1.1*drop[i]/Math.max(.02,across[i])))*S(drop[i],.035,.16)),8)
 // Check both edges of the smoothed turn against the snow under the line.
 const clear=s.wide.map((width,i)=>{
  if(s.fixed&&Math.abs(s.grade[i])>.6)return 0
  if(width<.1)return 1
  const a=course(i,4),X=Math.cos(a),Z=-Math.sin(a)
  for(const sign of signs)for(let d=width;d>0;d-=1.5){
   const x=xs[i]+sign*d*X,z=zs[i]+sign*d*Z,bed=height(x,z)
   if(bed<h[i]-1.25||(height(x+3*Z,z-3*X)+height(x-3*Z,z+3*X))*.5-bed>.55)return 0
  }
  return 1
 })
 const taper=smooth(clear.map((_,i)=>Math.min(...clear.slice(Math.max(0,i-5),i+6))),3)
 s.wide=s.wide.map((w,i)=>Math.min(s.turnLimit??WIDE,w*taper[i])*(1-(s.narrow?.[i]||0)))
 if(s.steep){
  s.headwall=steepRun(v,drop,bend,tight,step,{xs,zs,h,wide:s.wide,narrow:s.narrow,height})
  v=s.headwall.v
 }
 // Push off, and finish with one hard turn across the slope.
 v=v.map((v,i)=>Math.min(v,Math.sqrt(4.4*i*step)));s.brake=v.map((v,i)=>Math.sqrt(9*(n-1-i)*step)<v)
 v=v.map((v,i)=>Math.min(v,Math.sqrt(9*(n-1-i)*step)))
 s.v=v;s.tau=[0];for(let i=1;i<n;i++)s.tau.push(s.tau[i-1]+2*Math.max(.3,Math.hypot(xs[i]-xs[i-1],zs[i]-zs[i-1]))/Math.max(.6,v[i-1]+v[i]))
 const stop=s.brake.indexOf(true);s.stop=stop<0?s.L:stop*step;s.brisk=stop<0?0:S(v[stop],4,9)
 s.time=s.tau.at(-1);s.legs=[{a:0,b:s.L,r:1.5,time:s.time,from:0,strides:1}]
}
// Distance along a descent after so many seconds.
function glide(s,time){
 const {tau,v,step}=s;let a=0,b=tau.length-1
 while(b-a>1){const m=a+b>>1;if(tau[m]<=time)a=m;else b=m}
 const x=clamp((time-tau[a])/(tau[b]-tau[a]),0,1),sum=v[a]+v[b]
 return (a+(sum>.6?(2*v[a]*x+(v[b]-v[a])*x*x)/sum:x))*step
}
// Plan in route metres, not just seconds. On slow traverses a fixed
// delay bunches the party up. Keep the rear skier's chapter clock and
// work forward one skier at a time, easing back together at each stop.
function glacierClocks(s){
 // Allow a margin for the curve of a turn and for smoothing the pace.
 const ski=s.kind==='ski',target=ski?38:12
 const n=Math.ceil(s.time/(ski?.25:1)),dt=s.time/n
 let j=0
 const distance=Array.from({length:n+1},(_,i)=>{
  const t=i*dt
  if(ski)return glide(s,t)
  while(j+1<s.legs.length&&t>=s.legs[j+1].from)j++
  return climbDistance(s.legs[j],t)
 })
 // An S bend can put two skiers much closer than their distance
 // along the line. Measure the chord on the fitted route as well.
 const sample=axis=>distance.map(d=>{
  const u=clamp(d/s.step,0,axis.length-1),k=Math.floor(u)
  return lerp(axis[k],axis[k+1]??axis[k],u-k)
 })
 const x=sample(s.xs),z=sample(s.zs),clearance=ski?36:6
 const clocks=[new Float32Array(n+1)]
 for(let rank=1;rank<CROWD;rank++){
  const behind=clocks.at(-1),lead=new Float32Array(n+1)
  const delay=Math.floor(s.gap/dt)
  let k=0
  for(let i=delay;i<=n;i++){
   const h=i-delay
   const back=Math.min(n,h+Math.ceil(behind[h]/dt))
   while(k<n&&(distance[k]<distance[back]+target||
    Math.hypot(x[k]-x[back],z[k]-z[back])<clearance))k++
   lead[i]=Math.max(behind[i],(k-i)*dt)
  }
  // Limit changes in pace and look ahead through the next slow patch.
  // A short stretch may never reach full spacing before regrouping.
  const rate=ski?.38:.30
  for(let i=n-1;i>=0;i--){
   // More time in hand on flats where everyone is pushing on poles.
   const k=Math.min(n,i+1+Math.round(lead[i+1]/dt))
   const pace=ski?(distance[k]-distance[k-1])/dt:20
   lead[i]=Math.max(lead[i],lead[i+1]-(rate+3*(1-S(pace,2,8)))*dt)
  }
  for(let i=1;i<=n;i++)lead[i]=Math.max(lead[i],lead[i-1]-rate*dt)
  const eased=smooth(Array.from(lead),ski?6:5)
  for(let i=0;i<=n;i++)lead[i]=Math.min(eased[i],(ski?.22:.16)*rank*dt*Math.min(i,n-i))
  clocks.push(lead)
 }
 return clocks
}
function climbDistance(leg,t){
 const {a,b,r,v,time,from}=leg,run=Math.min(time,t-from)
 return run<r?a+v*run*run/(2*r):run>time-r?b-v*(time-run)**2/(2*r):a+v*(run-r/2)
}
function glacierAdvance(s,rank,t){
 if(!rank||t>=s.time)return 0
 const clock=s.clocks[rank],x=t/s.time*(clock.length-1),i=Math.floor(x)
 return lerp(clock[i],clock[i+1]??0,x-i)
}
// Join the pieces of a route into one trip with a timetable: every stretch
// starts when the group is together again and has changed its equipment.
// The best view from a place: the ground falls away and peaks stand beyond it.
function lookout(x,z,height){
 const eye=height(x,z)+1.6,N=36,rays=[]
 for(let k=0;k<N;k++){
  const A=k/N*Math.PI*2,X=Math.sin(A),Z=Math.cos(A);let near=-1,far=-1
  for(let r=8;r<12000;r*=1.4){const e=(height(x+X*r,z+Z*r)-eye)/r;if(r<1300)near=Math.max(near,e);else far=Math.max(far,e)}
  rays.push(-near+.7*clamp(far-near,0,.4))
 }
 let best={score:-9}
 for(let k=0;k<N;k++){let score=0;const ray=j=>rays[(k+j+N)%N];for(let j=-4;j<=4;j++)score+=ray(j)/9;if(score>best.score)best={score,yaw:k/N*Math.PI*2,side:ray(2)+ray(3)+ray(4)>ray(-2)+ray(-3)+ray(-4)?1:-1}}
 return best
}
// At the top everyone rests before the way down, wherever the view is best
// on the nearly level ground around the changeover.
function rests(list,height){
 // Descents on the way do not count, and one rest is enough for each climb.
 let climb=0
 for(let i=1;i<list.length;i++){
  const a=list[i-1],b=list[i],n=a.xs.length-1
  const down=height(b.xs[0],b.zs[0])-height(b.xs.at(-1),b.zs.at(-1)),up=height(b.xs[0],b.zs[0])-height(a.xs[0],a.zs[0])
  climb=a.kind==='ski'||a.kind==='rope'?0:up<-20?climb:climb+n*a.step
  // The normal boot changeover already includes time to sit and repack.
  // Leave three seconds after the last portrait before Marcel rises.
  if(b.terrace){climb=0;b.view=-requin.angle;b.side=1;b.rest=14;continue}
  if(b.night){climb=0;b.view=Math.atan2(b.night[0]-b.xs[0],b.night[1]-b.zs[0]);b.side=1;b.rest=130;continue}
  if(b.kind==='skin'||climb<250||b.kind!=='rope'&&down<80)continue
  climb=0
  let best={...lookout(b.xs[0],b.zs[0],height),move:0}
  if(a.kind==='skin'&&b.kind==='ski')for(const way of [-1,1])for(let m=3;m<=18;m+=3){
   const s=way<0?a:b,at=way<0?n-m:m
   if(way<0&&a.fixed||at<20||at>s.xs.length-20||s.grade.slice(...(way<0?[at,n]:[0,at])).some(g=>way<0?g>.02:g<-.12)||s.open[at])break
   const o=lookout(s.xs[at],s.zs[at],height);if(o.score>best.score+.02+m*.002)best={...o,move:way*m}
  }
  const m=best.move
  for(const k of ['xs','zs','grade','open'])if(m>0){a[k]=a[k].concat(b[k].slice(1,m+1));b[k]=b[k].slice(m)}
   else if(m<0){b[k]=a[k].slice(n+m,n).concat(b[k]);a[k]=a[k].slice(0,n+m+1)}
  b.view=best.yaw;b.side=best.side;b.rest=best.score>.2?95:55
 }
}
// The final segment runs from the lip of the notch to the snow apron.
export function puiseux(points){
 return [{kind:'foot',points:points.slice(0,-1)},{kind:'rope',points:points.slice(-2)}]
}
function journey(pieces,height,solid,onIce=false){
 const list=[],cuts=pieces.flatMap(({points,kind,night,terrace,steep,turnLimit,runIn,step,glacier=onIce})=>stretches(points,kind,height,step).filter(s=>s.xs.length>1).map((s,i)=>({...s,glacier,steep,turnLimit,runIn,fixed:!!kind,terrace:!i&&terrace,night:!i&&night})))
 // Nobody takes skins on or off for a few metres. They push along or walk down.
 for(let i=0;i<cuts.length;i++){
  const s=cuts[i],near=[cuts[i-1],cuts[i+1]].filter(n=>onSkis[n?.kind]).sort((a,b)=>b.xs.length-a.xs.length)[0]
  if(!s.fixed&&near&&s.xs.length*s.step<100)s.kind=near.kind
 }
 for(const s of cuts){
  const last=list.at(-1)
  // Where the way turns back on itself, people stop and turn round.
  // On skins that is a kick turn, further down.
  const n=last?.xs.length-1,m=Math.min(4,n,s.xs.length-1),p=n>0&&!onSkis[s.kind]&&
   (last.xs[n]-last.xs[n-m])*(s.xs[m]-s.xs[0])+(last.zs[n]-last.zs[n-m])*(s.zs[m]-s.zs[0])<-.5*(m*s.step)**2
  if(last?.kind===s.kind&&last.step===s.step&&last.glacier===s.glacier&&!p&&!s.night&&!s.terrace){
   for(const k of ['xs','zs','grade','open'])last[k]=last[k].slice(0,-1).concat(s[k])
  }else list.push(s)
 }
 rests(list,height)
 let clock=0,groups=0
 for(const [index,s] of list.entries()){
  // The hand-drawn walks share a narrow ramp. Fitting each direction
  // separately to the snow can send a walker into the railing.
  if(s.kind!=='ski'&&!s.terrace&&!list[index+1]?.terrace)detours(s,height,solid)
  s.L=(s.xs.length-1)*s.step;s.r=ramp[s.kind]
  // Skinning runs from one kick turn to the next, with a stop at each.
  s.turns=[];s.legs=[]
  if(s.kind==='skin')for(let i=2,last=0;i<s.xs.length-2;i++){
   const at=j=>[s.xs[j],s.zs[j]],delta=corner(at(i-1),at(i),at(i+1))
   if(Math.abs(delta)<SHARP||i-last<2)continue
   s.turns.push({d:i*s.step,yaw:Math.atan2(s.xs[i]-s.xs[i-1],s.zs[i]-s.zs[i-1]),delta,x:s.xs[i],z:s.zs[i]});last=i
  }
  s.time=0
  if(s.kind==='ski')descent(s,height,solid)
  else for(const b of [...s.turns.map(t=>t.d),s.L]){
   const a=s.legs.at(-1)?.b??0,from=Math.round(a/s.step),to=Math.max(from+1,Math.round(b/s.step));let sum=0
   for(let i=from;i<to;i++)sum+=effort(s.kind,s.grade[i],height(s.xs[i],s.zs[i]))
   // Steep ground takes shorter steps.
   const v=(to-from)/sum,stride=clamp(v/.6,.5,1),r=Math.min(s.r,(b-a)/v),time=(b-a)/v+r
   if(s.legs.length)s.time+=KICK
   s.legs.push({a,b,r,v,stride,time,from:s.time,strides:Math.max(1,Math.round((b-a)/(Math.PI*.185*stride)))});s.time+=time
  }
  // Leave the bench in quick succession, still single file on the ramp.
  clock+=s.rest||0;s.from=clock;s.gap=s.terrace?4.5:gap[s.kind]
  if(s.glacier&&onSkis[s.kind])s.clocks=glacierClocks(s)
  clock+=s.time+34+(CROWD-1)*s.gap
  groups+=s.L/{skin:270,boot:110,ski:430,rope:1e9}[s.kind]
 }
 // Both Floria itineraries have their map pin on the padded return post.
 // Stage the party on the open side of each outgoing track, away from
 // the tow lane. Ease back onto the line without moving chapter times.
 const first=list[0]
 if(Math.hypot(first.xs[0]+76.2,first.zs[0]+8944.3)<1){
  const {xs,zs,step}=first,down=first.kind==='ski'
  const dx=xs[1]-xs[0],dz=zs[1]-zs[0],length=Math.hypot(dx,dz)||1
  const clear=down?18:6
  for(let i=0;i<xs.length&&i*step<clear+21;i++){
   const shift=(down?-4.2:3)*(1-S(i*step,clear,clear+21))/length
   xs[i]-=dz*shift;zs[i]+=dx*shift
  }
 }
 const every=list.some(s=>s.kind==='rope')?310:clamp(clock/groups,75,240)
 return {list,night:list.findIndex(s=>s.night),length:clock,groups:Math.max(2,Math.round(clock/every))}
}
export function tourers({tracks,scene,camera,u,extra,air,height,lane,drift,solid,still,routes,draw,topography}){
 const mat=finish(u,extra,air),kickMat=finish(u,extra,air,true),people=[],picnics=[]
 let seed=7
 const rnd=()=>{seed=(seed*48271)%2147483647;return seed/2147483647}
 // Keep the entire party equipped between glacier stretches and on rappels.
 const equipped=new Set(routes.filter(r=>r.glacier||r.pieces?.some(p=>p.kind==='rope')).flatMap(r=>r.ids))
 for(const {ids,pieces,lunch,glacier} of routes){
  const harness=ids.some(id=>equipped.has(id))
  if(pieces){
   const trip=journey(pieces,height,solid,glacier)
   for(let g=0;g<trip.groups;g++){
    // Space the three Vallée Blanche departures across the shared Z.
    const phase=.6*rnd(),interval=trip.length/trip.groups
    const start=g*interval+(ids[0]<3&&pieces[0].step===.5?54+ids[0]*73:phase*interval),size=2+Math.floor(rnd()*2.7),group={ids,harness,people:[]}
    for(let k=0;k<size;k++){
     // At a changeover everyone steps out of the track to a place of their own.
     const one={group,trip,start,k,spot:(k+1>>1)*(k%2?1.3:-1.3)+(g%2)*.65,outfit:Math.floor(rnd()*casual),seed:rnd()*40,off:(rnd()-.5)*5,wave:.92+.16*rnd(),shade:null}
     // Keep the random sequence for positions and timing unchanged.
     if(k===0)one.outfit=guideOutfit
     one.previous=group.people.at(-1)
     group.people.push(one);people.push(one)
    }
   }
  }
  for(const [x,z,clear=5] of lunch||[])picnics.push({ids,harness,x,z,clear,seats:3+Math.floor(rnd()*2),turn:rnd()*6,seed:Math.floor(rnd()*casual),rev:-1})
 }
 const meshes={}
 for(const kind of kinds){
  const n=kind==='sit'||kind==='kick'?64:140,g=pose(kind)
  g.setAttribute('who',new T.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage))
  g.setAttribute('tilt',new T.InstancedBufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage))
  if(kind==='kick')for(const side of ['left','right'])g.setAttribute(side,new T.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage))
  const mesh=new T.InstancedMesh(g,kind==='kick'?kickMat:mat,n)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.renderOrder=25;mesh.layers.enable(movingShadowLayer);mesh.count=0
  scene.add(mesh);meshes[kind]=mesh
 }
 // The snow as drawn: the same wind drifts and the same coarser grid with distance
 // as the terrain shader. Otherwise boots sink into the snow or float above it.
 function surface(x,z,wind){
  const h=height(x,z)
  if(Math.abs(x-requin.x)<18&&Math.abs(z-requin.z)<18){
   const floor=terraceFloor(x,z,null)
   if(floor!==null)return floor
  }
  if(h<=1650||wind<=0)return h
  const e=x>4300&&x<5836&&z>776&&z<2312?3:8,X=clamp(x,-10980,14580),Z=clamp(z,-11580,13980)
  const a=(height(X+e,Z)-height(X-e,Z))/(2*e),b=(height(X,Z+e)-height(X,Z-e))/(2*e),g=Math.hypot(a,b)
  const w=(1-S(g/Math.sqrt(1+g*g),.34,.79))*S(h,1650,2500)*wind
  return w>.01?h+.73*drift(x,z)*w*(1-.94*lane(x,z)):h
 }
 function snow(x,z,eye){
  const D=Math.hypot(x-eye.x,z-eye.z),wind=1-S(D,290,670)
  const serac=1-S(Math.hypot(x-4820,z-1245),525,858)
  const brevent=breventDistance(x,z)
  const boost=u.reach.value*(1+.91*(1-S(brevent,70,265))+1.24*(1-S(Math.hypot(x-882,z-2040),415,680))+
   .9*(1-S(Math.hypot(x+74,z-6762),480,760))+serac*lerp(.74,1.10,S(D,80,315)))
  const lattice=m=>planeHeight(x,z,m,(a,b)=>surface(a,b,wind))
  let w=25
  while(D>w*3.2*boost)w*=2
  const t=S(D/(w*boost),1.62,3.04),near=w<=50?surface(x,z,wind):lattice(w/64)
  return t>0&&w>25?lerp(near,lattice(w/32),t):near
 }
 // The distant skyline can be uphill at the exact spot where someone
 // stops. Use the close snow surface, independent of camera distance.
 function seatAt(x,z,view){
  const h=(dx,dz)=>surface(x+dx,z+dz,1)
  const dx=h(-.5,0)-h(.5,0),dz=h(0,-.5)-h(0,.5)
  const yaw=Math.hypot(dx,dz)>.025?Math.atan2(dx,dz):view
  const X=Math.sin(yaw),Z=Math.cos(yaw),bed=(d,k=0)=>h(X*d+Z*k,Z*d-X*k)
  // At a crest the fall line can be ambiguous. Check the actual seat,
  // both boots and the ground beyond them. Stand on a ledge or steep lip.
  const level=bed(0),drop=level-bed(1)
  if(!(drop>.015&&drop<1&&bed(-.2)>=level-.01))return null
  for(const k of signs){
   const foot=bed(.42+k*.066,k*.203)
   if(!(foot<level&&level-foot<.5))return null
  }
  return {yaw,drop}
 }
 // On steep ground plant both tails along the contour, within reach
 // of the skier even when the approach cuts across a rock step.
 function rackAt(x,z,yaw){
  const dx=height(x+.5,z)-height(x-.5,z),dz=height(x,z+.5)-height(x,z-.5)
  if(Math.abs(Math.cos(yaw)*dx-Math.sin(yaw)*dz)<.7)return yaw
  const a=Math.atan2(dx,dz)
  return Math.cos(a-yaw)<0?a+Math.PI:a
 }
 const d=new V()
 // Is the mountain between this person and the sun?
 function sunlit(x,y,z){
  const m=u.mode.value;let open=Math.min(1,m.x+m.y+m.z);sunWay(m,d)
  for(let r=9;r<9000&&open>0;r*=1.33)open=Math.min(open,clamp(.5+(y+1.3+d.y*r-height(x+d.x*r,z+d.z*r))/(r*.02+1.5),0,1))
  return open
 }
 function shade(one,x,y,z,now){
  // A new light at the press of a button, or the sun moving on slowly.
  const {x:X,y:Y}=u.mode.value,key=one.light&&Math.abs(one.light[0]-X)+Math.abs(one.light[1]-Y)<.2?one.light:[X,Y]
  const jump=one.shade===null||one.light!==key||Math.abs(x-one.lightX)+Math.abs(z-one.lightZ)>30
  if(jump||now>one.next){
   one.lightX=x;one.lightZ=z
   const v=sunlit(x,y,z);one.aim=v;if(jump)one.shade=v
   one.light=[X,Y];one.next=now+1.2+rnd()
  }
  return one.shade+=(one.aim-one.shade)*.08
 }
 const at=(s,d,o)=>{
  const i=clamp(d/s.step,0,s.xs.length-1.001),k=i|0,t=i-k
  o.x=lerp(s.xs[k],s.xs[k+1],t);o.z=lerp(s.zs[k],s.zs[k+1],t);o.g=lerp(s.grade[k],s.grade[k+1],t);return o
 }
 const a={},b={},e={},out={}
 // The centre line and its local cross-slope axis, including the tighter
 // fit used next to glacier detours. Shared by planning and playback.
 function centre(s,d,o){
  const u=d/s.step,i=Math.floor(u),pin=s.narrow?lerp(s.narrow[i],s.narrow[i+1]??0,u-i):0
  const e=Math.min(lerp(s.fixed?2:8,1.3,pin),d,s.L-d);at(s,d-e,a);at(s,d+e,b);at(s,d,o)
  o.x=(a.x+o.x+b.x)/3;o.z=(a.z+o.z+b.z)/3
  if(e<1.5){at(s,d-1.5,a);at(s,d+1.5,b)}
  const l=Math.hypot(b.x-a.x,b.z-a.z)||1
  o.crossX=(b.z-a.z)/l;o.crossZ=-(b.x-a.x)/l
 }
 // No room for a full linked turn doesn't mean everyone needs to use
 // the same two grooves. Probe each side separately for a shorter line.
 function shoulders(s){
  const half=s.step/2,n=2*s.xs.length-1,rows=[]
  for(let i=0;i<n;i++){
   const p={}
   centre(s,i*half,p)
   p.y=height(p.x,p.z)
   rows.push(p)
  }
  return signs.map(sign=>{
   const room=rows.map(({x,z,y,crossX:X,crossZ:Z},i)=>{
    const k=Math.round(i/2)
    const tight=s.narrow?.[k]>0
    if(s.open[k])return 0
    if(s.wide[k]>=3.6)return 3.6
    let free=0,last=y
    for(let j=1;j<=(tight?3:8);j++){
     const d=j*.45
     const u=x+sign*d*X,v=z+sign*d*Z,h=height(u,v)
     // Reject cliffs, slots, obstacles and abrupt changes of fall line.
     if(Math.abs(h-last)>.39||Math.abs(h-y)>1.25||solid(u,v,3)>h+.45)break
     const ahead=height(u-2*Z,v+2*X),behind=height(u+2*Z,v-2*X)
     if(Math.max(Math.abs(h-ahead),Math.abs(h-behind))>1.92||(ahead+behind)/2-h>.46)break
     free=d;last=h
    }
    return free
   })
   // Begin closing the turn several metres before a pinch.
   // Erode before smoothing so a blocked sample stays blocked.
   const r=Math.max(1,Math.round(3/half))
   const envelope=room.map((_,i)=>Math.min(...room.slice(Math.max(0,i-2*r),i+2*r+1)))
   for(let i=1;i<n;i++)envelope[i]=Math.min(envelope[i],envelope[i-1]+half*.17)
   for(let i=n-2;i>=0;i--)envelope[i]=Math.min(envelope[i],envelope[i+1]+half*.17)
   const fit=smooth(envelope,r)
   return s.xs.map((_,i)=>Math.min(s.turnLimit??WIDE,Math.max(s.wide[i],fit[2*i])))
  })
 }
 // Keep jump approaches and runouts on the same detours as ordinary turns.
 const singleFile=.75
 // Sample the preceding skier at the same distance down the route.
 // This preserves bends around slots even after a seek.
 function turnOffset(one,time,wide,glacier){
  const own=wide*(one.off*.09+(1-Math.abs(one.off)*.09)*Math.sin(time/(RHYTHM*one.wave)*Math.PI*2+one.seed))
  if(!glacier||!one.previous)return own
  const ahead=turnOffset(one.previous,time,wide,true)
  const freedom=S(wide,singleFile,8)*(.075+.045*Math.sin(time*.41+one.seed))
  return lerp(ahead,own,freedom)
 }
 function ski(one,s,d,o,mapped=false){
  centre(s,d,o)
  const j=clamp(d/s.step,0,s.wide.length-1.001),k=j|0,f=j-k
  const calm=S(d,4,50)*S(s.stop-d,-4,30),wide=lerp(s.wide[k],s.wide[k+1],f)*calm
  const time=lerp(s.tau[k],s.tau[k+1],f)
  let side=turnOffset(one,time,wide,s.glacier)
  if(s.headwall){
   const {phase,pitch}=s.headwall
   const power=lerp(pitch[k],pitch[k+1],f)
   const arc=lerp(phase[k],phase[k+1],f)
   side=lerp(side,-Math.min(wide,1.9)*Math.cos(arc),power)
  }
  if(!s.glacier&&one.lines&&!mapped){
   const guide=one.k===0,[left,right]=one.lines.get(s)
   const ease=S(d,3,26)*(1-S(d,s.stop-23,s.stop+2))
   const lo=lerp(left[k],left[k+1],f)*ease,hi=lerp(right[k],right[k+1],f)*ease
   // The guide carries a long arc. The second skier links shorter,
   // quicker turns. Vary their rhythm and reach over successive pitches.
   const phase=time*2*Math.PI/(guide?9.3:6.25)+one.seed+.51*Math.sin(time*.39+one.seed)
   const open=S(Math.min(lo,hi),1.6,6)
   const swing=(guide?.41:.34)+.20*open+.075*Math.sin(time*.58+one.seed)
   const bias=(guide?-1:1)*(.50-.27*open)
   const free=(hi-lo)*.5+(lo+hi)*.5*(bias+swing*Math.sin(phase))
   // Keep each skier's fitted takeoffs and runouts. Ease onto
   // the checked line before the launch solver begins its own blend.
   let blend=1
   for(const j of one.targets.get(s)??[]){
    // Leave room for the bank solver's five-metre samples on either
    // side of the full carve, including closely spaced cliff drops.
    const margin=Math.max(j.time-time,time-j.time-j.duration)
    const hold=j.cliff||j.peak>=1.8?3.9:airApproach(j)+.05
    blend=Math.min(blend,S(margin,hold,hold+1.65))
   }
   side=lerp(side,free,blend)
  }
  o.x+=side*o.crossX;o.z+=side*o.crossZ;o.wide=wide;return o
 }
 // Leave the mapped track and chapter times intact. Each skier has
 // their own approach, takeoff and runout on the loaded snow surface.
 function track(one,s,t,mapped=false){
  const d=glide(s,t),i=Math.round(d/s.step)
  const p=ski(one,s,d,{},mapped)
  p.d=d;p.left=s.stop-d;p.open=!s.open[i]&&!s.narrow?.[i]&&(!s.glacier||p.wide>singleFile)
  return p
 }
 // Where the person steps aside between stretch i-1 and i.
 function aside(one,i,o){
  const {list}=one.trip
  // A party also ends side by side.
  if(i<1||i>=list.length&&one.followed===undefined){o.u=o.w=0;return o}
  const s=list[i-1],view=list[i]?.view
  if(list[i]?.terrace){
   const spot=[-1.55,1.55,0][one.k]??one.spot
   o.u=spot*Math.cos(view);o.w=-spot*Math.sin(view);return o
  }
  // Side by side, facing the view.
  if(list[i]?.kind==='boot'&&one.followed!==undefined){
   // Stand along the contour at a rock step. Lateral offsets perpendicular
   // to the approach can put a climber several metres down a cliff.
   const x=s.xs.at(-1),z=s.zs.at(-1)
   const dx=height(x+.8,z)-height(x-.8,z),dz=height(x,z+.8)-height(x,z-.8)
   const g=Math.hypot(dx,dz)
   if(g>1.5){o.u=one.spot*dz/g;o.w=-one.spot*dx/g;return o}
  }
  if(view!==undefined){
   // Leave room between the resting party, their parked skis and the
   // first-person lens. Keep the followed skier's position unchanged.
   const spot=one.followed===false?(one.k===0?-.8:-3.2):one.spot
   o.u=spot*Math.cos(view);o.w=-spot*Math.sin(view);return o
  }
  if(list[i]?.kind==='rope'){ // Queue in the track above the abseil.
   at(s,s.L-1.4*one.k,a);at(s,s.L,b);o.u=a.x-b.x;o.w=a.z-b.z;return o
  }
  at(s,s.L-4,a);at(s,s.L,b)
  const l=Math.hypot(b.x-a.x,b.z-a.z)||1
  o.u=one.spot*(b.z-a.z)/l;o.w=-one.spot*(b.x-a.x)/l;return o
 }
 const heading=(s,d,leg)=>{
  if(s.kind==='boot')return bootBearing(s,d)
  const r=s.kind==='skin'?1.1:1.6
  at(s,Math.max(leg?.a??0,d-r),a);at(s,Math.min(leg?.b??s.L,d+r),b)
  return Math.atan2(b.x-a.x,b.z-a.z)+(s.kind==='rope'?Math.PI:0)
 }
 // Everyone uses the same traverse, including the step up into the
 // next switchback. Only their progress and changeover positions differ.
 function traverse(s,i,d,o){
  const leg=s.legs[i],lower=s.turns[i-1],bend=s.turns[i]
  at(s,d,o);o.yaw=heading(s,d,leg)
  const p=lower?STEP*(1-S(d-leg.a,0,2.5)):0,q=bend?STEP*(1-S(leg.b-d,0,2.5)):0
  if(p>0){const [x,z]=uphill(lower.yaw,lower.delta);o.x+=p*x;o.z+=p*z}
  if(q>0){const [x,z]=uphill(bend.yaw,bend.delta);o.x-=q*x;o.z-=q*z}
 }
 const c1={},c2={},step={}
 // Use the same changeover offsets for the feet and the prints they leave.
 function spread(one,i,o,near,far){
  if(near>0){aside(one,i,step);o.x+=step.u*near;o.z+=step.w*near}
  if(far>0){aside(one,i+1,step);o.x+=step.u*far;o.z+=step.w*far}
 }
 function foothold(one,s,d,p){
  traverse(s,0,d,p)
  if(d<7||s.L-d<7)spread(one,one.trip.list.indexOf(s),p,1-S(d,0,7),1-S(s.L-d,0,7))
 }
 // The stop carries on from the last turn, to the same side.
 function across(one,i,s){
  const sides=one.sides??=[]
  if(!sides[i]){const d=Math.max(5,s.stop-8);ski(one,s,d-5,c1);ski(one,s,d+5,c2);const p={...ski(one,s,d,{})};sides[i]=wrap(Math.atan2(c2.x-p.x,c2.z-p.z)-Math.atan2(p.x-c1.x,p.z-c1.z))<0?-1:1}
  return sides[i]
 }
 // Leave the changeover in single file on a slow boot track. Keep the
 // followed skier's clock (and every chapter boundary) unchanged.
 const longWalk=(one,s)=>one.followed===false&&s.kind==='boot'&&!s.terrace&&s.from>0&&s.time>120
 function startOf(one,s){
  const early=longWalk(one,s)?(2-one.k)*14:0
  return s.from+one.k*s.gap-early
 }
 function place(one,time,o){
  const {list,length}=one.trip,t=((one.start+time)%length+length)%length
  o.air=null;o.pause=null;o.elapsed=0;o.speed=0;o.slip=0;o.cover=0;o.lean=0;o.mix=1;o.last=null;o.kick=null;o.soon=Infinity;o.phase=0;o.go=0;o.tuck=0;o.skid=0;o.view=undefined;o.rest=false;o.stride=1;o.dark=0;o.night=false
  // Chapter seeks can be a few ulps before the computed start after
  // wrapping the trip clock. Compare and subtract the same boundary.
  let i=0
  while(i<list.length-1&&t+1e-8>=startOf(one,list[i+1]))i++
  const s=list[i],elapsed=Math.max(0,t-startOf(one,s)),wait=elapsed-s.time
  // On other tours, space the leaders beyond a tight switchback.
  // Ease back into their own slots for the stop at the top.
  const advance=s.clocks?glacierAdvance(s,(one.followed===undefined?one.group.people.length:3)-1-one.k,elapsed):
   one.followed===false&&s.kind==='skin'&&s.turns.length>3&&s.time>360?
    (2-one.k)*25*S(elapsed,0,150)*(1-S(elapsed,s.time-150,s.time)):0
  // A fixed delay alone can give less than a metre on steep rock.
  // Aim for roughly four metres per climber, increasing the lead as
  // they step out of the changeover, then regroup on the upper apron.
  const extra=longWalk(one,s)?
   Math.min(s.time*.12,Math.max(0,4/s.legs[0].v-23))*(2-one.k)*
   S(elapsed,0,23*(2-one.k))*(1-S(elapsed,.5*s.time,s.time)):0
  const now=elapsed+advance+extra
  o.stretch=null;o.climb=null
  if(t+1e-8<one.k*list[0].gap||wait>0&&i===list.length-1)return o
  o.stretch=s
  o.hour=9+t/3600
  if(one.trip.night>0){
   const p=list[one.trip.night-1],n=list[one.trip.night],E=p.from+one.k*p.gap+p.time,late=.58*(n.from+one.k*n.gap-E)
   // Alpenglow at the hut, then off again long before dawn.
   o.hour=t<E+late?17.7+(t-E)/3600:1.25+(t-E-late)/3600
  }
  if(wait<=0){
   // Get going gently and slow down before the next stop.
   const {L}=s,j0=s.legs.findLastIndex(l=>now>=l.from),leg=s.legs[Math.max(0,j0)],bend=s.turns[Math.max(0,j0)],{r}=leg
   o.stride=leg.stride??1
   const run=Math.min(leg.time,now-leg.from),span=leg.b-leg.a
   const d=s.kind==='ski'?glide(s,run):climbDistance(leg,now),gone=d-leg.a
   o.elapsed=now;o.d=d;o.kind=s.kind;o.left=s.time-now;o.go=clamp(Math.min(run,leg.time-run)/r,0,1)
   o.phase=gone/span*leg.strides*Math.PI
   // On rope, feed and check alternately. The rate varies within a step
   // but the foot placements, landings and chapter times stay fixed.
   if(s.kind==='rope'){
    o.phase-=.32*Math.sin(o.phase*2)
    o.d=leg.a+span*o.phase/(leg.strides*Math.PI)
   }
   if(bend)o.soon=leg.from+leg.time-now
   if(s.kind==='ski'){
    // Lean against the pull of the turn, positive to the right.
    const e=Math.min(5,d,L-d),f=Math.max(e,.5),j=clamp(d/s.step,0,s.v.length-1.001),v=lerp(s.v[j|0],s.v[(j|0)+1],j%1)
    ski(one,s,Math.max(0,d-f),c1);ski(one,s,Math.min(L,d+f),c2);ski(one,s,d,o)
    const p=Math.atan2(o.x-c1.x,o.z-c1.z),q=Math.atan2(c2.x-o.x,c2.z-o.z),l=(Math.hypot(o.x-c1.x,o.z-c1.z)+Math.hypot(c2.x-o.x,c2.z-o.z))/2
    o.yaw=e<.5?heading(s,d):p+wrap(q-p)/2
    o.lean=clamp(-1.05*Math.atan(wrap(q-p)/Math.max(1,l)*(v*l/f)**2/9.81),-.78,.78)*S(e,.5,5)
    o.speed=v
    o.tuck=S(v,12,16)*(1-S(o.wide,1,4))*S(s.stop-d,5,40)
    if(s.headwall){
     const stance=steepPose(s.headwall,j|0,j%1,v,Math.min(d,s.stop-d))
     o.slip=stance.slip
     o.yaw+=stance.slip
     o.lean=clamp(o.lean-stance.bank,-.85,.85)
     o.skid=stance.brake
     o.tuck*=1-stance.power
    }
    if(one.airs)rideAir(one.airs.get(s),now,o,t=>track(one,s,t))
    // Skis across and edges in for the stop, as at the end of a piste.
    const skid=s.brisk*S(d,s.stop-9,s.stop+6)
    if(skid>0){const c=across(one,i,s);o.yaw+=c*SKID*skid;o.lean=lerp(o.lean,-c*.62*S(v,.3,4.5),skid);o.skid=skid*S(v,1,4)}
   }else if(bend&&now>leg.from+leg.time){
    o.kind='kick';o.turned=clamp((now-leg.from-leg.time)/KICK,0,1)
    if(bend.rise==null){
     const {x,z}=bend,[a,b]=uphill(bend.yaw,bend.delta)
     bend.rise=height(x+.5*a,z+.5*b)-height(x-.5*a,z-.5*b)
    }
    o.kick=kickTurn(o.turned,bend.yaw,bend.delta,bend.rise)
    o.x=bend.x+o.kick.hip[0];o.z=bend.z+o.kick.hip[1];o.g=0;o.yaw=o.kick.yaw
   }else traverse(s,Math.max(0,j0),o.d,o)
   const reach=s.kind==='ski'?22:7
   let near=1-S(d,0,reach),far=1-S(L-d,0,reach)
   // Waiting positions are off the fall line. Return to the fixed anchor
   // before lowering, and step aside only on reaching the snow apron.
   if(s.kind==='rope'){
    near=1-S(now,0,1.3)
    far=1-S(s.time-now,0,1.3)
   }
   spread(one,i,o,near,far)
   // The rope pose already carries the skis. Drawing a second stance
   // here also draws a loose pair through the climber at the anchor.
   if(i&&now<SWAP&&s.kind!=='rope'){o.last=onSkis[s.kind]?'change':'stand';o.mix=now/SWAP}
   const j=clamp(d/s.step,0,s.open.length-1.001),k=j|0
   o.cover=1-clamp(1.4*lerp(s.open[k],s.open[k+1],j-k),0,1)
   if(i===0)o.cover*=clamp(now/2,0,1)
   if(i===list.length-1)o.cover*=clamp((s.time-now)/2,0,1)
  }else{
   const next=list[i+1],all=startOf(one,next)-startOf(one,s)-s.time
   // On the way out the boots are still on and the skis are within reach.
   // Preserve the full arrival sequence and shorten only the pickup.
   const part=next.terrace&&wait>=all*.5?7:Math.min(11,all*.36)
   at(s,s.L,o);aside(one,i+1,step);o.x+=step.u;o.z+=step.w;o.d=s.L;o.left=all-wait;o.until=all-wait
   const from=heading(s,s.L),to=heading(next,0)
   // Even if there is a long queue for the rope, turning round only
   // takes a few steps. Keep the same phase for the torso and boots.
   const half=Math.min(2.25,all*.1)
   let base=from,delta=wrap(to-from),turning=S(wait,all*.5-half,all*.5+half)
   let seat=null
   if(next.view!==undefined){
    if(next.terrace)seat={yaw:next.view}
    else if(one.k!==0&&!next.night){
     if(one.stop?.next!==next||one.stop.rev!==revision)one.stop={next,rev:revision,seat:seatAt(o.x,o.z,next.view)}
     seat=one.stop.seat
    }
    const facing=seat?.yaw??next.view
    if(wait<all*.5){
     delta=wrap(facing-from);turning=S(wait,part,part+4.5)
    }else{
     base=facing;delta=wrap(to-base);turning=1-S(all-part-wait,.5,next.terrace?2:5)
    }
    if(wait<all-part){o.view=next.view;o.side=next.side}
    o.rest=wait>=part&&wait<all-part
    if(next.night){
     const late=all*.58
     o.night=true;o.dark=S(wait,late-3,late)*(1-S(wait,late+4,late+7))
    }
   }
   o.yaw=base+delta*turning
   // Give each person their own timing. Keep the parked kit in a fixed
   // compass direction while they turn to face the view.
   if(one.rack?.next!==next||one.rack.rev!==revision){
    one.rack={next,rev:revision,yaw:rackAt(o.x,o.z,seat?.yaw??next.view??(from+.5*wrap(to-from)))}
   }
   o.pause={wait,remaining:all-wait,part,from:s.kind,to:next.kind,seed:one.k,gathered:wait-(2-one.k)*s.gap,
    bench:next.terrace,rack:next.terrace?next.view:one.rack.yaw,seat:o.rest&&!!seat}
   o.pause.sideOfRack=Math.cos((wait<all*.5?from:to)-o.pause.rack)<0?-1:1
   if(turning>0&&turning<1&&Math.abs(delta)>.14)o.pause.pivot={base,delta,turning}
   if(next.kind==='rope'&&all-wait<1.6)o.pause.line={stretch:next,d:0}
   if(s.kind==='rope'&&wait<1.6)o.pause.line={stretch:s,d:s.L}
   // Step round again after a stop with the skis across.
   if(s.brisk)o.yaw+=across(one,i,s)*SKID*s.brisk*(1-S(wait,.5,3))
   // Skis off or on, then a rest beside them until the others are ready.
   {
    const phases=[[0,onSkis[s.kind]?'change':'stand'],[part,'stand'],[all-part,onSkis[next.kind]?'change':'stand']]
    const p=phases.findLastIndex(([at])=>wait>=at);o.kind=phases[p][1]
    const before=p?phases[p-1][1]:s.kind,since=wait-phases[p][0]
    if(before!==o.kind&&since<SWAP){o.last=before;o.mix=since/SWAP}
   }
   o.cover=1
  }
  return o
 }
 const m=new T.Matrix4(),q=new T.Quaternion(),turn=new T.Euler(),size=new V(1,1,1),pos=new V()
 function show(harness,kind,x,y,z,yaw,pitch,lean,phase,outfit,lit,fore=0,side=0,cover=1,feet=null){
  const mesh=meshes[kind],i=mesh.count
  if(i>=mesh.instanceMatrix.count)return
  q.setFromEuler(turn.set(pitch,yaw,lean,'YXZ'))
  mesh.setMatrixAt(i,m.compose(pos.set(x,y,z),q,size))
  mesh.geometry.attributes.who.setXYZW(i,phase,outfit,lit,cover);mesh.geometry.attributes.tilt.setXYZ(i,fore,side,+harness);mesh.count++
  if(feet)for(const [name,f] of [['left',feet[1]],['right',feet[-1]]])mesh.geometry.attributes[name].setXYZW(i,...f)
 }
 // The flattest patch near a hut, a lake or a pass.
 function settle(p){
  let best=Infinity
  p.at=[p.x,p.z];p.places=[]
  for(let r=p.clear;r<p.clear+90;r+=5)for(let k=0;k<14;k++){
   const A=k/14*Math.PI*2,x=p.x+Math.sin(A)*r,z=p.z+Math.cos(A)*r,h=height(x,z);let rough=0
   for(let j=0;j<8;j++)for(const R of [1.6,3.2])rough=Math.max(rough,Math.abs(height(x+Math.sin(j*.785)*R,z+Math.cos(j*.785)*R)-h)/(R*.6+1))
   if(solid(x,z,4)>h)continue
   const score=rough+r*.0025
   if(score<best){best=score;p.at=[x,z]}
  }
 }
 // Distant people are drawn larger, like figures on a panorama map.
 const RANGE=980
 const cone=new T.Frustum(),vp=new T.Matrix4(),bounds=new T.Sphere(new V(),14)
 function inRange(x,z,eye){
  bounds.center.set(x,height(x,z)+3,z)
  const d=eye.distanceToSquared(bounds.center)
  return d<280**2||d<RANGE**2&&cone.intersectsSphere(bounds)
 }
 let revision=0,held=null,cycle=0
 function lunch(p,eye,time,now){
  if(p.rev!==revision){settle(p);p.rev=revision}
  const [X,Z]=p.at,D=Math.hypot(X-eye.x,Z-eye.z)
  if(D>RANGE||!inRange(X,Z,eye))return false
  if(party&&(D<11||rider&&Math.hypot(X-rider.x,Z-rider.z)<12))return false
  const lit=shade(p.lamp??={shade:null},X,snow(X,Z,eye),Z,now)
  for(let k=0;k<p.seats;k++){
   const A=p.turn+k/p.seats*Math.PI*1.5,sit=k<p.seats-1,r=sit?1.25:1.5
   const x=X+Math.sin(A)*r,z=Z+Math.cos(A)*r,outfit=k===p.seats-1?guideOutfit:(p.seed+k*(p.seed%2?1:casual-1))%casual
   const view=A+Math.PI+.25*Math.sin(k*4+p.turn)
   if(!(k in p.places))p.places[k]=sit?seatAt(x,z,view):null
   const seat=p.places[k]
   show(p.harness,seat?'sit':'stand',x,snow(x,z,eye),z,seat?.yaw??view,0,0,time*1.7+k*2.6+p.turn,outfit,lit,-(seat?.drop??0))
   const B=A+.12,s=x+Math.sin(B)*1.45,t=z+Math.cos(B)*1.45
   show(p.harness,'kit',s,snow(s,t,eye),t,A+k,0,.06*Math.sin(k*5),0,outfit,lit)
  }
  return true
 }
 // The person on a piste ride: x, z, yaw, lean and whether the view is their own.
 let rider=null
 const riderLight={shade:null}
 const grooming=(x,z)=>groomed(Math.max(lane(x,z),trailGrooming(x,z)))
 const guest=skier({tracks,scene,u,extra,air,snow,grooming,topography}),friends=[],mate={}
 // Meet and the ski cameras share the same guide, two guests and three rigs.
 function makeTeam(group,trip,start){
  const team=[0,1,2].map(k=>({group,trip,start,k,spot:[0,-1.5,1.6][k],seed:7+k*11,off:(k-1)*1.6,wave:.96+k*.03,shade:null}))
  group.people=team
  team.forEach((p,k)=>p.previous=team[k-1])
  return team
 }
 function equipTeam(team,woman=false,filming=false){
  const who=partyRoles(woman)
  team.forEach((p,k)=>{
   if(filming)p.followed=k===2
   const guide=k===0,name=who[k]
   p.look=looks[name];p.outfit=outfitFor(name);p.woman=name==='her'
   if(k<2||!filming)p.skis=drawSkis(p.woman)
   if(k<2)friends[k]??=skier({tracks,scene,u,extra,air,snow,grooming,fine:.66,guide})
  })
 }
 // A chapter can open in the middle of a descent. Reconstruct the
 // part of each skier's own line visible between the guide and the
 // chase camera, including the snow behind the last pair of bindings.
 function restoreDescent(sceneTime){
  const rear=place(party[2],sceneTime,{})
  for(const one of party){
   const o=one===party[2]?rear:place(one,sceneTime,{})
   if(o.stretch?.kind!=='ski')continue
   const from=rear.stretch===o.stretch?Math.max(0,rear.d-26):0
   tracks.descent(o.stretch,sceneTime,(time,p)=>place(one,time,p),from)
  }
 }
 // Friends of the one being followed, as finely drawn, as long as they are near.
 function join(one,sceneTime,now){
  const figure=friends[one.k],s=one.trip.list.at(-1),end=s.from+one.k*s.gap+s.time-.05
  // Whoever arrives first waits for the others.
  const delay=one.story?hesitation(rider?.storyTime):0
  const o=place(one,Math.min(sceneTime-delay,end-one.start),mate)
  const paired=one.story&&rider?.jules
  if(paired){o.x=paired.x;o.z=paired.z}
  const climb=one.story&&arrival(rider?.storyTime,true,height)
  if(climb)arrivalPose(o,climb)
  const D=Math.hypot(o.x-camera.position.x,o.z-camera.position.z)
  if(o.stretch?.kind==='boot')tracks?.boot(o.stretch,o.d,one,foothold)
  if(o.stretch?.kind==='skin')tracks?.skin(o.stretch,o.d,traverse)
  if(one.k===0&&(rider?.storyTime>=110||rider?.storyTime>=34&&rider.storyTime<52)){figure.update(null);return true}
  if(!figure||!o.stretch&&!climb||D>(one.near?170:150)||one.start+sceneTime<0){one.near=false;return false}
  one.near=true
  // Don't put the lens inside a companion when the track doubles back.
  if(!paired&&(D<2&&!rider?.scene||rider&&Math.hypot(o.x-rider.x,o.z-rider.z)<1.1)){figure.update(null);return true}
  const over=one.start+sceneTime-end
  if(over>0){
   o.pause={wait:over,remaining:Infinity,part:11,from:s.kind,to:s.kind,seed:one.k,rack:o.yaw}
   o.kind=over<11&&onSkis[s.kind]?'change':'stand'
  }
  drawMember(figure,one,o,sceneTime,now)
  return true
 }
 // One person at a time reaches the bench. Follow the actual gear
 // loop at the waist, including on the two skiers ahead of the camera.
 function benchGear(figure,tour){
  const p=tour?.pause
  if(!rider?.harness||!p?.bench||!p.seat||p.wait>=p.remaining||p.wait>=rider.gear?.wait)return
  const waist=figure.parts.rack.matrix.elements,root=figure.group.position
  rider.gear={member:p.seed,wait:p.wait,sit:tour.sit,x:root.x+waist[12],y:root.y+waist[13],z:root.z+waist[14]}
 }
 function drawMember(figure,one,o,sceneTime,now){
  const y=height(o.x,o.z),lamp=shade(one,o.x,y,o.z,now);one.next=Math.min(one.next,now+.3)
  const tour=tourPose(o)
  let face=o.yaw+(tour.scan??.25*Math.sin(sceneTime/9+one.k*2))
  if(one.story&&rider){
   const t=rider.storyTime
   if(t>=52&&t<65){
    const stop=S(t,54.5,55.5)*(1-S(t,59.25,60.25))
    tour.go*=1-stop
    tour.heave=stop*(.56+.18*Math.sin(t*3))
    face+=1.72*S(t,55,57.8)*(1-S(t,59.5,61.55))
   }
   if(t>=115){
    const toward=Math.atan2(rider.x-o.x,rider.z-o.z)
    tour.summit=true
    tour.screenTime=t
    tour.embrace=rider.jules.pose
    tour.hold=S(t,115.13,116.75)*(1-S(t,122.25,123.8))
    // Let the shoulders rise on the intake and tip over the grips
    // again on the slower exhalation. Both gestures follow film time.
    const lift=p=>S(p,0,1.32)*(1-S(p,1.72,2.96))
    const intake=lift((t-117.15)*.96)
    tour.heave=S(t,115.5,117.35)*(1-S(t,121.5,123.7))*(.88-.125*intake)
    tour.sit=tour.brace=tour.shade=tour.point=0
    tour.scan=0
    o.yaw=toward
   }
  }
  if(rider?.scene&&one.followed===false)tour.portrait=reaction(rider.scene,one.k)
  figure.update({air:o.air,x:o.x,z:o.z,yaw:o.yaw,lean:o.lean,tuck:o.tuck,slip:o.slip,skid:o.skid,speed:o.speed,deck:bridge(o,height),gaze:one.story&&rider?.storyTime>=115?o.yaw:face,lamp:sunk>.3,
   dip:0,own:false,harness:one.group.harness,woman:one.woman,look:one.look,skis:one.skis,tour},camera.position,lamp,sceneTime)
  if(one.followed===false)benchGear(figure,tour)
  if(sunk>.3)lit24.push(figure.lampPose())
  if(tour.line)thread(figure,tour.line,camera.position)
 }
 // Keep the selected stretch and its clock without starting film playback.
 function drawMeeting(time,now){
  for(const one of held.team){
   const figure=one.k===2?guest:friends[one.k]
   const o=one.trip?place(one,time,mate):one.rest
   if((one.trip&&!o.stretch)||Math.hypot(o.x-camera.position.x,o.z-camera.position.z)<1){
    figure.update(null);continue
   }
   if(o.stretch?.kind==='boot')tracks?.boot(o.stretch,o.d,one,foothold)
   if(o.stretch?.kind==='skin')tracks?.skin(o.stretch,o.d,traverse)
   if(!one.trip)o.pause.wait=time+30
   drawMember(figure,one,o,time,now)
  }
 }
 function ride(r){
  // Keep the lighting cache, never a previous ride's pose or pole stroke.
  rider=r?{...r,harness:!!party?.[0].group.harness}:null
 }
 // Run the two visible strands through the hands. Each straight span
 // touches the highest intervening rib instead of passing through it.
 const cords=new T.InstancedMesh(new T.CylinderGeometry(.014,.014,1,6),new T.MeshBasicMaterial({color:0xf05a23}),512)
 cords.frustumCulled=false;cords.count=0;scene.add(cords)
 const vertical=new V(0,1,0),delta=new V(),scale=new V(),middle=new V()
 function span(a,b){
  if(cords.count>=512)return
  delta.subVectors(b,a)
  const length=delta.length()
  if(length<.01)return
  q.setFromUnitVectors(vertical,delta.normalize())
  cords.setMatrixAt(cords.count++,m.compose(middle.lerpVectors(a,b,.5),q,scale.set(1,length+.01,1)))
 }
 function thread(figure,line,eye){
  const {parts,group}=figure
  const world=(name,y=0,z=0)=>new V(0,y,z).applyMatrix4(parts[name].matrix).add(group.position)
  const tie=world('rack',-.076,.21),top=world('hand1'),brake=world(parts['grip-1'].visible?'grip-1':'hand-1')
  span(top,tie);span(tie,brake)
  rope(line,0,eye,[top,brake])
 }
 function rope(o,y,eye,hands){
  const s=o.stretch,X=Math.sin(o.yaw??0),Z=Math.cos(o.yaw??0)
  for(const upper of [true,false]){
   const hand=hands?hands[upper?0:1]:upper?new V(o.x+.1*Z+.05*X,y+1.12,o.z-.1*X+.05*Z):new V(o.x-.24*Z-.3*X,y+.78,o.z+.24*X-.3*Z)
   // The waiting party stands above the start of the descending track.
   // Continue the upper strand uphill past that queue, including at d=0.
   let anchor
   if(upper){
    const x=s.xs[0],z=s.zs[0]
    const a=Math.atan2(height(x+2,z)-height(x-2,z),height(x,z+2)-height(x,z-2))
    anchor=new V(x+5*Math.sin(a),0,z+5*Math.cos(a))
   }
   const length=upper?Math.hypot(anchor.x-hand.x,anchor.z-hand.z):s.L-o.d,n=Math.max(1,Math.ceil(length/(upper?.75:1.5)))
   const line=[hand]
   for(let j=1;j<=n;j++){
    // The taut strand takes a direct line in plan, bearing on rock
    // ribs only. The tail follows the track below the climber.
    const p=upper?new V().lerpVectors(hand,anchor,j/n):at(s,o.d+length*j/n,{})
    const point=new V(p.x,snow(p.x,p.z,eye)+(upper&&j===n?-.03:.12),p.z)
    // Keep the upper envelope of the wall profile under a tensioned line.
    while(line.length>1){
     const a=line.at(-2),b=line.at(-1)
     const t=Math.hypot(b.x-a.x,b.z-a.z)/Math.max(.01,Math.hypot(point.x-a.x,point.z-a.z))
     if(b.y>lerp(a.y,point.y,t)||Math.hypot(b.x-lerp(a.x,point.x,t),b.z-lerp(a.z,point.z,t))>.45)break
     line.pop()
    }
    line.push(point)
   }
   // The tail hangs loose below the brake hand. Keep the loaded
   // strand straight, and put the moving slack only on the free end.
   if(!upper&&hands&&line.length>1){
    const mid=hand.clone().lerp(line[1],.46)
    mid.y-=Math.min(.24,.06*hand.distanceTo(line[1]))
    mid.y=Math.max(mid.y,snow(mid.x,mid.z,eye)+.085)
    line.splice(1,0,mid)
   }
   for(let j=1;j<line.length;j++)span(line[j-1],line[j])
  }
 }
 let casting=false,lit24=[],sunk=0
 // Everyone out before dawn wears a headlamp.
 const torch=(x,y,z,yaw,dip=-.3,own=false)=>lit24.push({x:x+Math.sin(yaw)*.2,y:y+1.66,z:z+Math.cos(yaw)*.2,yaw,dip,own})
 function update(shown,sceneTime=performance.now()*.001,following=false){
  const now=performance.now()*.001,time=still.matches?37:sceneTime,eye=camera.position
  cone.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  let moving=false;const light=u.mode.value;sunk=1-Math.min(1,light.x+light.y+light.z);lit24=[]
  const night=sunk>.3
  const meeting=following&&held&&!party&&!rider&&held.ids.some(shown)
  const everyone=meeting?[]:participants??people
  if(rider)rider.gear=null
  if(party&&tracks?.cut)restoreDescent(sceneTime)
  if(!party&&!meeting)for(const f of friends)f.update(null)
  cords.count=0
  for(const k of kinds)meshes[k].count=0
  for(const one of everyone){
   if(!one.group.ids.some(shown))continue
   if(one.followed&&rider){
    const walk=rider.tour?.walk
    if(walk)tracks?.boot(walk.stretch,walk.d,one,foothold)
    continue
   }
   if(one.followed===false){if(join(one,sceneTime,now)){moving=true;continue}friends[one.k]?.update(null)}
   const o=place(one,one.followed===undefined?time:sceneTime,out)
   // Keep independent groups out of the filmed party and chase camera.
   if(party&&one.followed===undefined&&o.cover>0){
    const fromEye=Math.hypot(o.x-eye.x,o.z-eye.z)
    const fromSkier=rider?Math.hypot(o.x-rider.x,o.z-rider.z):Infinity
    o.cover*=S(Math.min(fromEye,fromSkier),10,23)
   }
   // Nobody skis down in the dark.
   if(night&&o.kind==='ski')continue
   if(night&&o.cover>.5)torch(o.x,height(o.x,o.z),o.z,o.yaw+.2*Math.sin(time/5+one.seed))
   if((o.x-eye.x)**2+(o.z-eye.z)**2>RANGE*RANGE||o.cover<=0||!inRange(o.x,o.z,eye))continue
   const D=Math.hypot(o.x-eye.x,o.z-eye.z)
   // A diagonal rappel still faces the local wall. Keep the toes on
   // the surveyed line and the hips, pack and brake hand out in space.
   let toe=0
   if(o.kind==='rope'&&D<190){
    const dx=height(o.x+.75,o.z)-height(o.x-.75,o.z)
    const dz=height(o.x,o.z+.75)-height(o.x,o.z-.75)
    const slope=Math.hypot(dx,dz)/1.5
    o.yaw+=wrap(Math.atan2(dx,dz)-o.yaw)*S(slope,.36,.95)
    toe=.18*S(slope,.25,1)
   }
   const X=Math.sin(o.yaw),Z=Math.cos(o.yaw),r=o.kind==='ski'?.8:.5,cover=o.cover*(1-S(D,RANGE-90,RANGE))
   if(cover<=0)continue
   // A figure a few pixels tall needs its height, not the exact tilt of its skis.
   const far=D>240,mid=snow(o.x,o.z,eye),front=far?mid+o.g*r:snow(o.x+X*r,o.z+Z*r,eye),back=far?mid-o.g*r:snow(o.x-X*r,o.z-Z*r,eye)
   const fore=(front-back)/(2*r)
   if(o.kind==='ski'&&Math.abs(fore)>1.15)continue
   if(o.kind==='ski')tracks?.pass(one,o)
   if(o.kind==='boot'&&D<110)tracks?.boot(o.stretch,o.d,one,foothold)
   if(o.kind==='skin'&&D<110)tracks?.skin(o.stretch,o.d,traverse)
   const lit=shade(one,o.x,mid,o.z,now),y=Math.max(mid,(front+back)/2)+.01
   const right=far?0:snow(o.x+Z*.2,o.z-X*.2,eye),leftSide=far?0:snow(o.x-Z*.2,o.z+X*.2,eye)
   const up=clamp(fore,-1.1,1.1),across=clamp((right-leftSide)/.4,-.8,.8)
   if(o.kind==='rope'&&D<190){
    o.x-=X*toe;o.z-=Z*toe
    rope(o,y,eye)
    // Keep the rope in view but never render the camera wearer's head
    // or the outgoing standing pose around the first-person lens.
    if(one.followed&&D<2)continue
   }
   const sitting=o.pause?.seat?tourPose(o).sit:0
   const draw=(kind,cover)=>{
    if(kind==='kick'){
     if(far){show(one.group.harness,'skin',o.x,y,o.z,o.yaw,0,0,0,one.outfit,lit,up,across,cover);return}
     const feet={},tips=[1,-1].map(k=>{
      const f=o.kick.feet[k],[dx,dz]=f.at,x=o.x+dx,z=o.z+dz,A=Math.sin(f.yaw)*.7,B=Math.cos(f.yaw)*.7
      const ahead=snow(x+A,z+B,eye),behind=snow(x-A,z-B,eye)
      feet[k]=[dx*Z-dz*X,Math.max(snow(x,z,eye),(ahead+behind)/2)-y+f.lift,dx*X+dz*Z,wrap(f.yaw-o.yaw)]
      return Math.atan((ahead-behind)/1.4+Math.tan(f.tip))
     })
     show(one.group.harness,kind,o.x,y,o.z,o.yaw,0,0,0,one.outfit,lit,...tips,cover,feet);return
    }
    if(kind==='ski'){show(one.group.harness,kind,o.x,y,o.z,o.yaw,-Math.atan(fore),o.lean,one.seed,one.outfit,lit,0,0,cover);return}
    // One stride covers four times the swing, so a planted ski stays put.
    const phase=kind==='stand'||kind==='sit'||kind==='change'?time*1.7+one.seed:o.phase
    show(one.group.harness,kind,o.x,y,o.z,o.yaw,0,0,phase,one.outfit+(o.stride-.5)*.8,lit,up,across,cover)
    if(kind==='stand'||kind==='sit'){
     const a=o.pause?.rack??o.yaw,x=o.x+.5*Math.cos(a)+.35*Math.sin(a),z=o.z+.35*Math.cos(a)-.5*Math.sin(a)
     show(one.group.harness,'kit',x,snow(x,z,eye),z,a+.4,0,.04,0,one.outfit,lit,0,0,cover)
    }
   }
   const blend=(a,b,t)=>{draw(a,Math.min(cover,1-t)||.001);draw(b,cover<1?cover*t||.001:-Math.max(.001,t))}
   if(o.last)blend(o.last,o.kind,o.mix)
   else if(sitting>0&&sitting<1)blend('stand','sit',sitting)
   else draw(sitting?'sit':o.kind,cover)
   moving=true
  }
  if(rider){
   const {x,z}=rider,y=snow(x,z,eye)
   // On the move, so look for shadows several times a second.
   const lamp=shade(riderLight,x,y,z,now)
   rider.lamp=night&&!!rider.tour
   riderLight.next=Math.min(riderLight.next,now+.2)
   rider.stabilize=rider.own&&still.matches
   guest.update(rider,eye,lamp,sceneTime,camera)
   benchGear(guest,rider.tour)
   if(rider.lamp){
    if(rider.own)torch(x,y,z,rider.gaze??rider.yaw,Math.min(-.16,-rider.dip),true)
    else lit24.push(guest.lampPose())
   }
   if(rider.tour?.line)thread(guest,rider.tour.line,eye)
  }else if(meeting){
   drawMeeting(time,now);moving=true
  }else guest.update(null)
  if(!meeting)for(const p of picnics)if(p.ids.some(shown)&&(p.x-eye.x)**2+(p.z-eye.z)**2<(RANGE+60)**2)moving=lunch(p,eye,time,now)||moving
  for(const k of kinds){
   const mesh=meshes[k];mesh.visible=mesh.count>0
   if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;mesh.geometry.attributes.who.needsUpdate=true;mesh.geometry.attributes.tilt.needsUpdate=true
    if(k==='kick')mesh.geometry.attributes.left.needsUpdate=mesh.geometry.attributes.right.needsUpdate=true}
  }
  cords.visible=cords.count>0
  if(cords.visible)cords.instanceMatrix.needsUpdate=true
  if(rider?.own&&(rider.air?.airborne||rider.air?.pivot)&&!rider.stabilize)guest.helmet(camera,rider)
  if(rider?.scene){
   const {who}=rider.scene,actor=who===2?guest:friends[who],head=actor.parts[party[who].woman?'headW':'head']
   // Track a little below the eyes so the mouth, collar and hat stay in frame.
   const target=new V().setFromMatrixPosition(head.matrix).add(actor.group.position)
   target.y-=.036
   // The viewer can orbit or dolly while the film clock is paused.
   camera.focus=camera.position.distanceTo(target)
   camera.lookAt(target);camera.updateMatrixWorld()
  }
  casting=moving
  return moving&&!still.matches
 }
 // Go along on one route from the first step to the last. Three people set out
 // together and the last of them is the one to follow. Time runs from zero.
 let party=null,participants=null
 function depart(route,epoch,woman=false,pieces,story=false){
  const found=people.find(p=>p.group.ids.includes(route));if(!found)return null
  // Re-evaluate the turns against the loaded fine survey, including nearby drops.
  const glacier=routes.some(r=>r.glacier&&r.ids.includes(route)),lines=new Map()
  const trip=pieces?journey(pieces,height,solid,glacier):found.trip,group={ids:[route],harness:equipped.has(route)},last=trip.list.at(-1),lag=2*gap[trip.list[0].kind]+.5
  for(const s of trip.list)if(s.kind==='ski'&&!s.glacier)lines.set(s,shoulders(s))
  // Departure order also sets the track to follow. The guide breaks
  // trail, the middle skier follows, the camera skier brings up the rear.
  party=makeTeam(group,trip,lag-epoch)
  equipTeam(party,woman,true)
  if(story){
   const jules=party[1]
   jules.story=true
   jules.woman=false
   jules.look=looks.herFriend
   jules.outfit=outfitFor('herFriend')
   jules.skis=drawSkis(false)
  }
  for(const one of party){
   if(!one.followed){one.lines=lines;one.targets=new Map()}
   if(one.k===0)continue
   one.airs=new Map()
   for(const s of trip.list)if(s.kind==='ski'&&!s.steep&&s.turnLimit==null){
    const plan=mapped=>planAirs(s.time,t=>track(one,s,t,mapped),height,(x,z)=>surface(x,z,1),solid,one.k,glacier)
    // Keep the rare lips with room for a grab or rotation. Find the other
    // jumps along each new line, leaving six seconds between landings
    // and the next takeoff, just as in the original jump planner.
    const targets=glacier||one.followed?[]:plan(true).filter(j=>j.cliff||j.peak>=1.8||j.trick==='grab'||j.trick==='360'||j.trick==='backflip')
    if(targets.length)one.targets.set(s,targets)
    const jumps=plan(false).filter(j=>(!targets.length||!j.cliff&&j.peak<1.8)&&targets.every(t=>j.time>=t.time+t.duration+6||j.time+j.duration+6<=t.time))
    if(jumps.length||targets.length)one.airs.set(s,jumps.concat(targets).sort((a,b)=>a.time-b.time))
   }
  }
  const team=party,hero=team[2]
  // Nobody else sets out at nearly the same time: they would share the track
  // and the places to rest.
  const others=people.filter(p=>{
   const d=Math.abs(((p.start-hero.start)%trip.length+1.5*trip.length)%trip.length-trip.length/2)
   return !p.group.ids.includes(route)||d>=240
  })
  // Other parties on this route share the fine survey and its skin
  // track. Keep the overview's earlier fit intact for the return.
  participants=others.map(p=>p.trip===found.trip?{...p,trip,sides:null,rack:null}:p).concat(team)
  const chapters=[]
  trip.list.forEach((s,i)=>{
   const t=Math.max(0,s.from+2*s.gap-lag)
   if(s.rest){
    const p=trip.list[i-1],arrived=p.from+2*p.gap+p.time-lag
    if(s.terrace)chapters.push([arrived+21,'rest','requin'])
    else chapters.push([arrived+11.5,s.night?'night':'rest'])
   }
   if(s.kind==='boot'&&height(s.xs[0],s.zs[0])-height(s.xs.at(-1),s.zs.at(-1))>5)s.activity='downhill'
   chapters.push([t,s.kind,s.activity])
   // A long row of kick turns gets an entry of its own, just before the first.
   const first=s.turns.findIndex((_,j)=>s.legs[j].from+s.legs[j].time>30)
   if(first>=0&&s.turns.length-first>3)chapters.push([t+s.legs[first].from+s.legs[first].time-9,'kick'])
  })
  // The line as a whole, to see which way the journey goes.
  // Keep the camera bearing in metres even on the half-metre boot track.
  const xs=[],zs=[]
  for(const s of trip.list){
   s.base=xs.length
   for(let i=0;i<s.xs.length;i+=3/s.step){xs.push(s.xs[i]);zs.push(s.zs[i])}
  }
  const way=(o,reach)=>{
   const c=o.stretch.base+o.d/3,p=clamp(Math.round(c-reach/3),0,xs.length-1),q=clamp(Math.round(c+reach/3),0,xs.length-1)
   return [xs[q]-xs[p],zs[q]-zs[p]]
  }
  const course=o=>({xs,zs,index:Math.round(o.stretch.base+o.d/3)})
  return {course,glacier,woman,chapters,duration:last.from+2*last.gap+last.time-lag-.1,at:(t,o={},member=2)=>place(team[member],t+epoch,o),way}
 }
 function arrive(){party=null;participants=null;rider=null}
 // Step through the ways of travelling, changeovers included, each time to the nearest group.
 function meet(x,z,shown){
  const time=still.matches?37:performance.now()*.001,order=['skin','kick','change','boot','sit','ski']
  for(let tries=0;tries<order.length;tries++){
   const kind=order[cycle++%order.length];let best=null
   const offer=(X,Z,data,penalty=0)=>{
    const score=Math.hypot(X-x,Z-z)+penalty
    if(!best||score<best.score)best={score,x:X,z:Z,...data}
   }
   if(kind==='sit'){
    for(const p of picnics)if(p.ids.some(shown)){
     if(p.rev!==revision){settle(p);p.rev=revision}
     offer(...p.at,{kind,ids:p.ids,yaw:p.turn+.7,range:7,picnic:p})
    }
   }else for(const lead of people)if(lead.k===0&&lead.group.ids.some(shown)){
    // Sample the actual trio on each available departure clock. Only
    // dress the selected team, so browsing doesn't deal extra skis.
    const {ids,harness}=lead.group
    const team=makeTeam({ids,harness},lead.trip,lead.start),one=team[2]
    const o=place(one,time,{})
    if(kind==='kick'){
     if(o.kind==='skin'&&o.cover>=1&&o.soon>1.5&&o.soon<14)offer(o.x,o.z,{kind:'skin',one,team,ids,yaw:o.yaw,range:8})
     continue
    }
    if(o.kind!==kind||o.cover<1||o.left<=(kind==='change'?7:20))continue
    // Prefer a straight traverse with no snow bank between the three.
    // The next visit deliberately catches a switchback.
    let penalty=0
    if(kind==='skin'){
     const guide=place(team[0],time,{})
     if(guide.stretch!==o.stretch||guide.kind!=='skin'||guide.soon<25||
        Math.abs(wrap(guide.yaw-o.yaw))>.48||o.soon<60)penalty=3000
     for(const member of team.slice(0,2)){
      const p=place(member,time,{})
      if(!p.stretch){penalty+=5000;continue}
      const h=height(o.x,o.z),end=height(p.x,p.z)
      for(let t=.1;t<1;t+=.1){
       if(height(lerp(o.x,p.x,t),lerp(o.z,p.z,t))>lerp(h,end,t)+.45){penalty+=5000;break}
      }
     }
    }
    offer(o.x,o.z,{kind,one,team,ids,yaw:o.yaw,range:kind==='ski'?26:kind==='boot'?10:kind==='change'?9:13},penalty)
   }
   if(!best)continue
   const {one,picnic,ids}=best
   if(picnic)best.team=makeTeam({ids,harness:picnic.harness})
   equipTeam(best.team)
   if(one){
    const o=place(one,time,{})
    if(o.kind==='skin'||o.kind==='boot'||o.kind==='ski'){
     const next=place(best.team[1],time,{})
     if(next.stretch===o.stretch){
      const dx=next.x-o.x,dz=next.z-o.z,span=Math.hypot(dx,dz)
      if(span>1){
       best.yaw=Math.atan2(dx,dz)
       best.slope=Math.atan2(height(next.x,next.z)-height(o.x,o.z),span)
       best.range=o.kind==='ski'?11:7.5
      }
     }
    }
   }else{
    // At lunch the guide stands with the guests on either side.
    for(const member of best.team){
     const k=member.k,a=picnic.turn+k*Math.PI*2/3
     const x=best.x+Math.sin(a)*1.5,z=best.z+Math.cos(a)*1.5
     const seat=k&&seatAt(x,z,a+Math.PI),yaw=seat?.yaw??a+Math.PI
     member.rest={x,z,yaw,kind:'stand',rest:true,speed:0,lean:0,tuck:0,skid:0,
      pause:{remaining:Infinity,part:11,from:'skin',to:'skin',seat:!!seat,seed:k,rack:rackAt(x,z,yaw)}}
    }
   }
   return held=best
  }
  return null
 }
 function where(activity){
  if(!held)return null
  if(!held.one)return [held.x,height(held.x,held.z)+.8,held.z]
  const o=place(held.one,still.matches?37:performance.now()*.001,{})
  if(!o.stretch)return null
  if(activity&&o.kind!==held.kind){held.kind=o.kind;activity(o.kind)}
  return [o.x,(bridge(o,height)??height(o.x,o.z))+.9,o.z]
 }
 return {update,ride,depart,arrive,get rider(){return rider},meet,where,lamps:()=>lit24,get casting(){return casting},refresh(){revision++},people,picnics,snow,meshes}
}
