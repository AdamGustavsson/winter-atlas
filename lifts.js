import {parkFixtures} from './parks.js'
import {replacesLodge} from './mountainHomes.js'
import {lampTime,sunUp} from './daylight.js'
import * as T from 'three'
import {barY,barZ,chairLayout,restraint} from './chairSpecs.js'
import {LineSegments2} from 'three/addons/lines/LineSegments2.js'
import {LineSegmentsGeometry} from 'three/addons/lines/LineSegmentsGeometry.js'
import {LineMaterial} from 'three/addons/lines/LineMaterial.js'
import {localLight,movingShadowLayer} from './shadows.js'
import {buttonLine} from './buttons.js'
import {buttonTraffic} from './buttonTraffic.js'
import {passingPose} from './pisteModels.js'
import {skiers} from './traffic.js'
export {skiers}
import {facadeKit,wallStride} from './facades.js'
import {shape} from './liftModels.js'
import {ropePhase,chairTowers,wheelCount,wheelOffset} from './sheaves.js'
import {fleet,cabinLettering} from './livery.js'
import {margins,aside,terminals} from './pistes.js'

const V=T.Vector3,lerp=T.MathUtils.lerp,clamp=T.MathUtils.clamp
const forward=new V(0,0,1),up=new V(0,1,0)
const colors=[0x1acd8e,0x2995ff,0xfb3641,0x1d192b]
const c=new T.Color(),w=new V(),v=new V(),m=new T.Matrix4(),q=new T.Quaternion(),scale=new V()
const frag=`
uniform vec3 mode;
uniform sampler2D grain,skiLight,lettering,farTex,skiGround;
varying vec3 modelPoint;varying vec2 decal;
uniform vec4 sector;
varying vec3 world,nrm;varying vec4 paint;
#ifdef SKIER
 varying float coverage;
#endif
`
// Piste chalets share a few unit meshes. Their map position is the seed and
// the instance scale sets the number of bays and storeys.
const homeVertex=`
   flat varying vec4 home;varying vec2 wallUV,roofUV;
   float pick(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   void house(mat3 B){
    vec3 size=vec3(length(B[0]),length(B[1]),length(B[2]));
    vec2 at=floor(instanceMatrix[3].xz*2.);
    float k=floor(pick(at)*254.99),r=pick(at+17.),h=size.y*.77,area=size.x*size.z;
    float levels=clamp(floor(h/2.95+.5),1.,10.);
    int choice=int(r*7.99);
    int skin=area<45.?(r<.55?6:r<.8?0:3):h>11.||area>700.?(r<.45?4:r<.7?1:7):int[8](0,0,1,1,3,7,6,1)[choice];
    bool gable=abs(normal.z)>.5;
    float width=gable?size.x:size.z,bays=width<2.2?0.:max(1.,floor(width/3.+.5));
    float face=(gable?0.:1.)+(normal.x+normal.z>0.?2.:0.);
    wallUV=vec2(bays<1.?-1.-((gable?position.x:position.z)+.5)*width/3.:((gable?position.x:position.z)+.5)*bays+face*${wallStride}.,position.y/.77*levels);
    roofUV=(B*vec3(position.x,0.,position.z)).xz;
    home=vec4(k,float(skin),levels,0.);
   }`
const homeFragment=`
   flat varying vec4 home;varying vec2 wallUV,roofUV;
   void finish(inout vec3 tint,inout vec3 glow,vec3 n,vec3 look,float dist){
    // The tint's small alpha codes mark the plain wall and roof blocks.
    int part=int(paint.a*100.+.5);
    if(part==1){
     vec3 along=normalize(cross(vec3(0.,1.,0.),n));
     if(dot(vec2(dFdx(wallUV.x),dFdy(wallUV.x)),vec2(dot(dFdx(world),along),dot(dFdy(world),along)))<0.)along=-along;
     houseWall(wallUV,home.z,int(home.y),home.x,dist,vec3(dot(look,along),look.y,-dot(look,n)),world.y,${lampTime},grain,tint,glow);
    }else if(part==2&&n.y>.3)houseRoof(roofUV,n,int(home.y),home.x,dist,${lampTime},grain,tint,glow);
    else if(part==3)tint=home.y>6.5?vec3(.1):timberTone(hash(vec2(home.x,1.7)))*.72;
   }`
function skiMaterial(u,extra,air,clear=false,home=false){
 return new T.ShaderMaterial({transparent:clear,depthWrite:!clear,uniforms:{...extra,lettering:{value:cabinLettering()},mode:u.mode,grain:u.grain,sector:u.sector,skiLight:u.skiLight,farTex:u.farTex,skiGround:u.skiGround},
  vertexShader:`
   attribute vec4 tint;attribute vec3 surface;
   ${home?homeVertex:''}
   varying vec3 modelPoint;varying vec2 decal;
   varying vec3 world,nrm;varying vec4 paint;
#ifdef SKIER
 varying float coverage;
#endif
   void main(){
    mat3 B=mat3(instanceMatrix);
    modelPoint=position;decal=surface.xy;
    // Rotate the running gear onto the rope. Its hanger stays vertical.
    vec3 local=position;
    float pitch=instanceColor.b>1.5?instanceColor.r-1.:0.;
    vec3 N=normal;
    if(surface.z>.5&&abs(pitch)>.001){
     mat2 R=mat2(cos(pitch),-sin(pitch),sin(pitch),cos(pitch));
     local.yz=R*local.yz;N.yz=R*N.yz;
    #ifndef SKIER
    }else if(surface.z<-.5){
     float lift=instanceColor.g-1.;
     vec2 pivot=vec2(${barY},${barZ});
     mat2 R=mat2(cos(lift),-sin(lift),sin(lift),cos(lift));
     local.yz=pivot+R*(local.yz-pivot);N.yz=R*N.yz;
    #endif
    }
    world=(instanceMatrix*vec4(local,1.)).xyz;
    nrm=normalize(B*(N/vec3(dot(B[0],B[0]),dot(B[1],B[1]),dot(B[2],B[2]))));
    #ifdef SKIER
    coverage=instanceColor.r;
    paint=tint;
    if(instanceColor.g>=1.&&tint.r>.99&&tint.g>.99&&tint.b>.99){
     float k=instanceColor.g;
     paint.rgb=(k<1.5?vec3(216,64,47):k<2.5?vec3(39,135,207):k<3.5?vec3(233,183,47):k<4.5?vec3(47,154,116):vec3(130,83,168))/255.;
    }
    #else
    paint=vec4(tint.rgb*(instanceColor.b>1.5?vec3(1.):instanceColor),tint.a);
    #endif
    ${home?'house(B);':''}
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:frag+localLight+air+(home?facadeKit+homeFragment:'')+`
   // Trace the landscape only for nearby glazing. Use the actual pistes
   // below the car, then the regional terrain for the opposite skyline.
   float ridgeHeight(vec2 p){
    vec2 uv=(p-sector.xy)/sector.z;
    if(all(greaterThan(uv,vec2(.001)))&&all(lessThan(uv,vec2(.999))))
     return dot(textureLod(skiGround,uv+1./sector.z,0.).rg,vec2(6528.,25.5));
    return dot(textureLod(farTex,(p+vec2(36625.,37225.))/76800.,0.).rg,vec2(6528.,25.5));
   }
   vec3 mountainGlass(vec3 r,vec3 sun){
    vec3 sky=mix(vec3(.74,.862,.985),vec3(.132,.34,.62),smoothstep(.0,.69,r.y));
    sky=mix(sky,vec3(.85,.51,.44),mode.z*.56);
    if(r.y>.8)return sky;
    float t=10.,prev=0.;
    for(int i=0;i<24;i++){
     vec3 q=world+r*t;
     if(ridgeHeight(q.xz)>q.y){
      for(int j=0;j<5;j++){
       float k=.5*(prev+t);q=world+r*k;
       if(ridgeHeight(q.xz)>q.y)t=k;else prev=k;
      }
      vec2 p=q.xz;
      float ds=mix(4.,57.,smoothstep(250.,3700.,t));
      vec2 d=vec2(ds,0.);
      vec3 n=normalize(vec3(ridgeHeight(p-d)-ridgeHeight(p+d),2.*ds,ridgeHeight(p-d.yx)-ridgeHeight(p+d.yx)));
      float fleck=textureLod(grain,p/830.,1.3).r-.5;
      float snowy=smoothstep(.55,.79,n.y+.39*fleck)*smoothstep(1250.,1910.,q.y+550.*fleck);
      vec3 shade=mix(vec3(.10,.18,.24),vec3(.78,.89,1.),snowy)*(.86+.33*fleck);
      vec3 light=skyLight()*.76+sunLight()*max(0.,dot(n,sun));
      return mix(shade*light,vec3(.62,.77,.95),smoothstep(1400.,23000.,t)*.65);
     }
     prev=t;t=t*1.325+6.;
    }
    return sky;
   }
   void main(){
    #ifdef SKIER
    // Screen-door fade at terminals, including the moving shadow pass.
    if(coverage<1.&&coverage<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;
    #endif
    if(shadowView){gl_FragColor=encodeDepth();return;}
    vec3 n=normalize(nrm),s=sunDir(),ray=world-cameraPosition;
    float dist=length(ray),angle=max(0.,dot(n,s));vec3 eye=-ray/dist;
    vec4 shadow=texture2D(skiLight,(world.xz-sector.xy+4.)/sector.z);
    float lit=dot(mode,shadow.rgb)*occlusion(world+n*.16);
    vec3 tint=paint.rgb${home?',glow=vec3(0.);finish(tint,glow,n,ray/dist,dist)':''};
    vec3 color=tint*(skyLight()*(.56+.34*n.y)*shadow.a+sunLight()*lit*pow(angle,.66));
    // Snow bounce lights downward-facing metalwork and the shaded undersides.
    if(dist<220.&&paint.a<.25)color+=tint*vec3(.167,.152,.126)*(.72-.44*n.y)*(1.-mode.z*.56)*(1.-smoothstep(74.,220.,dist));
    float spec=pow(max(0.,dot(reflect(-s,n),eye)),43.);
    color+=spec*lit*(.067+.37*min(paint.a,1.));
    if(paint.a>1.5){
     vec4 ink=texture2D(lettering,decal);
     if(ink.a<.45)discard;
     color=ink.rgb*(vec3(.78,.82,.86)+sunLight()*lit*angle*.36);
    }else if(paint.a>.25){
     vec3 r=reflect(-eye,n);
     float horizon=r.y+.12+sin(28.*r.z+6.*r.x)*.067+sin(71.*r.z-37.*r.x)*.029;
     vec3 ridge=mix(vec3(.09,.145,.20),vec3(.56,.68,.77),smoothstep(-.21,-.05,horizon)*(.78+.18*sin(109.*r.x+41.*r.z)));
     vec3 sky=mix(vec3(.29,.48,.68),vec3(.145,.245,.35),smoothstep(-.1,.38,r.y));
     vec3 reflected=mix(ridge,sky,smoothstep(-.02,.024,horizon));
     if(dist<95.){
      // A slight curvature in each pane breaks up a perfectly flat mirror.
      vec3 rr=normalize(r+vec3(.003*sin(6.7*modelPoint.z),.057+.003*sin(7.*modelPoint.x+7.*modelPoint.z),.004*sin(6.3*modelPoint.x)));
      reflected=mix(mountainGlass(rr,s)*vec3(.78,.92,.99),reflected,.19+.81*smoothstep(42.,95.,dist));
     }
     float f=pow(1.-abs(dot(eye,n)),3.);
     if(paint.a>1.16){
      // Smoked safety glass. Keep the sky gradient continuous around the
      // bow, show reflected snow at glancing angles and shade the interior.
      vec3 silver=reflected*vec3(.67,.77,.91);
      color=mix(color*.49,silver,.57+.33*f);
     }else color=mix(color,reflected,.49+.44*f);
     color+=sunLight()*pow(max(0.,dot(r,s)),77.)*lit;
    }
    if(dist<72.&&paint.a<.25){
     float grit=texture2D(grain,(modelPoint.xy+modelPoint.z*vec2(.73,.38))*.48).r;
     color*=1.+(grit-.5)*.084*(1.-smoothstep(20.,72.,dist));
     if(paint.a>.05)color+=paint.a*(.22+.6*pow(1.-abs(dot(eye,n)),3.))*max(.2,n.y*.5+.5);
    }
    ${home?'color+=glow;':''}
    float alpha=1.;
    ${clear?`alpha=mix(paint.a>1.16?.683:.20,.95,pow(1.-abs(dot(eye,n)),2.6));
    alpha=clamp(alpha+.5*pow(max(0.,dot(reflect(-eye,n),s)),77.)*lit,0.,1.);
    alpha=mix(alpha,.62,smoothstep(160.,1100.,dist));`:''}
    ${home?`alpha=1.-(1.-${sunUp})*clamp(1.6*dot(glow,vec3(.4)),0.,1.);`:''}
    gl_FragColor=vec4(atmosphere(color,ray,dist,eye,s),alpha);
   }`})
}

// Fixed study positions. The Panoramic is a summer service, shown here
// on the winter model without an operating timetable or simulated motion.
export function highCabins(group,poses,u,extra,air){
 const region={...u,sector:{value:new T.Vector4(-11000,-11600,25600,1)},skiGround:u.alps,skiLight:u.sunMap}
 const solid=skiMaterial(region,extra,air),windows=skiMaterial(region,extra,air,true)
 const sets=[]
 for(const key of new Set(poses.map(p=>p[0]))){
  const small=key==='panoramic'
  const frames=poses.filter(p=>p[0]===key).map(([,x,y,z,a,pitch])=>{
   const matrix=new T.Matrix4().makeRotationY(a).setPosition(x,y,z)
   return {anchor:new V(x,y,z),matrix,code:new T.Color().setRGB(1+pitch,1,2)}
  })
  const meshes=['0','1','clear'].map(level=>{
   const clear=level==='clear',model=shape('car:'+(small?'gondola':'cable_car')+':'+key+':'+level)
   const obj=new T.InstancedMesh(model,clear?windows:solid,frames.length)
   obj.frustumCulled=false
   if(clear)obj.renderOrder=4;else obj.layers.enable(1)
   group.add(obj)
   return obj
  })
  sets.push({frames,meshes,small})
 }
 const last=new V(Infinity,0,0)
 return pos=>{
  if(last.distanceToSquared(pos)<1)return
  last.copy(pos)
  for(const {frames,meshes,small} of sets){
   for(const obj of meshes)obj.count=0
   for(const {anchor,matrix,code} of frames){
    const d=anchor.distanceToSquared(pos)
    if(d>(small?1800:3500)**2)continue
    for(const obj of (d<(small?155:270)**2?[meshes[1],meshes[2]]:[meshes[0]])){
     obj.setColorAt(obj.count,code);obj.setMatrixAt(obj.count++,matrix)
    }
   }
   for(const obj of meshes){
    obj.visible=!!obj.count
    if(obj.count){obj.instanceMatrix.needsUpdate=true;obj.instanceColor.needsUpdate=true}
   }
  }
 }
}

// Along a parabolic span the horizontal derivative is constant and the
// vertical derivative changes linearly. Integrate their combined speed
// once, then invert that distance for each grip or camera sample.
function spanCurve(a,b,dip,start,yaw){
 const h=Math.hypot(b[0]-a[0],b[2]-a[2]),v=b[1]-a[1]-4*dip,k=8*dip
 const primitive=u=>(u*Math.hypot(h,u)+(h?h*h*Math.asinh(u/h):0))*.5
 const offset=primitive(v)
 const arc=t=>k?(primitive(v+k*t)-offset)/k:t*Math.hypot(h,v)
 const L=arc(1)
 function fraction(m){
  if(m<=0)return 0
  if(m>=L)return 1
  let t=m/L
  if(k)for(let i=0;i<3;i++)t-=(arc(t)-m)/Math.hypot(h,v+k*t)
  return t
 }
 return {a,b,dip,start,end:start+L,L,yaw,arc,fraction}
}

// The same suspended curve determines the drawing, the moving grips and the ride camera.
export function liftPath([id,name,type,seats,gauge,pts,sags]){
 const big=type==='cable_car',tri=type==='tricable',gondola=type==='gondola',seat=type==='chair_lift',belt=type==='magic_carpet',rail=type==='inclined_lift',tow=type==='rope_tow'
 // Keep parallel passenger ropes at a fixed separation. On surface tows
 // that turn corners, both adjoining spans share the same pylon head.
 const axis=Math.atan2(pts.at(-1)[0]-pts[0][0],pts.at(-1)[2]-pts[0][2])
 let length=0
 // The last sheaves guide the rope onto a level rail at each portal.
 // Keep the actual supports unchanged. The drawing, animation and ride
 // camera all use the same extra spans and the same distance clock.
 const spans=[],guides=[],passenger=big||tri||gondola||seat
 function append(a,b,dip,yaw){
  const seg=spanCurve(a,b,dip,length,yaw)
  length=seg.end
  spans.push(seg)
 }
 for(const [i,dip] of sags.entries()){
  const a=pts[i],b=pts[i+1],h=Math.hypot(b[0]-a[0],b[2]-a[2])
  const yaw=passenger?axis:Math.atan2(b[0]-a[0],b[2]-a[2])
  if(!passenger||i>0&&i<sags.length-1){append(a,b,dip,yaw);continue}
  const head=i===0?Math.min(tri?34:big?3.5:seat?4.4:5.8,h*.67):0
  const tail=i===sags.length-1?Math.min(tri?15.3:big?3.5:seat?4.4:5.8,(h-head)*.67):0
  const pointAt=(d,y)=>[lerp(a[0],b[0],d/h),y,lerp(a[2],b[2],d/h)]
  const free=h-head-tail
  const sag=dip*(free/h)**2
  // Round the change of pitch over a short bank of sheaves. Trim the
  // free parabola at both ends, preserving its curvature and sag.
  function bank(start){
   const d=start?head:tail,anchor=start?a:b
   if(!d)return [anchor]
   const width=Math.min(d*.28,free*.14,tri?2.45:1.55)
   const endHeight=((start?b[1]-a[1]:a[1]-b[1])-4*sag*(1-width/free))*width/free
   const curve=Array.from({length:6},(_,k)=>{
    const m=d+width*(k*.4-1)
    return pointAt(start?m:h-m,anchor[1]+endHeight*(k/5)**2)
   })
   guides.push({anchor,curve,yaw})
   return [anchor,...curve]
  }
  const infeed=bank(true),exit=bank(false).reverse()
  for(let j=1;j<infeed.length;j++)append(infeed[j-1],infeed[j],0,yaw)
  const from=infeed.at(-1),to=exit[0]
  append(from,to,dip*(Math.hypot(to[0]-from[0],to[2]-from[2])/h)**2,yaw)
  for(let j=1;j<exit.length;j++)append(exit[j-1],exit[j],0,yaw)
 }
 for(let i=0;i<spans.length;i++){
  const s=spans[i],next=spans[i+1]||s
  s.x0=Math.cos(s.yaw);s.z0=-Math.sin(s.yaw)
  s.x1=Math.cos(next.yaw);s.z1=-Math.sin(next.yaw)
 }
 const chair=seat?chairLayout(id,false):null
 if(chair)seats=chair.chairs
 const speed=rail?2.45:tri?7.3:id===4821092?12:big?9:gondola?5.4:seat?(chair.fixed?2.35:4.3):2.55
 const pitch=tri?2*length/9:gondola?69:seat?(chair.fixed?21:34):27
 const skin=fleet[id]||'red'
 const batch='car:'+type+':'+(seat?seats+'@'+(chair.pad??0x2d475d).toString(16):skin)
 function point(metres,side=0,out={}){
  const s=spans.find(s=>s.end>=metres)||spans.at(-1)
  return at(s,s.fraction(metres-s.start),side,out)
 }
 function at(s,t,side,out){
  const {a,b,dip,yaw}=s
  out.x=lerp(a[0],b[0],t)+lerp(s.x0,s.x1,t)*side
  out.y=lerp(a[1],b[1],t)-4*dip*t*(1-t)
  out.z=lerp(a[2],b[2],t)+lerp(s.z0,s.z1,t)*side
  out.yaw=yaw
  return out
 }
 // The inner and outer ropes of a turning platter have different
 // lengths. Share one clock all the way around both sides of the loop.
 function lane(side){
  let cursor=0
  return spans.map(s=>{
   const a=[s.a[0]+s.x0*side,s.a[1],s.a[2]+s.z0*side]
   const b=[s.b[0]+s.x1*side,s.b[1],s.b[2]+s.z1*side]
   const curve=spanCurve(a,b,s.dip,cursor,s.yaw)
   cursor=curve.end
   return curve
  })
 }
 const bends=type==='platter'||type==='drag_lift'
 const up=bends?lane(gauge):spans,down=bends?lane(-gauge):spans
 const climb=up.at(-1).end,descent=down.at(-1).end
 function laneDistance(m,side){
  if(!bends)return m
  const i=spans.findIndex(s=>m<=s.end)
  const path=side>0?up:down
  if(i<0)return path.at(-1).end
  return path[i].start+path[i].arc(spans[i].fraction(m-spans[i].start))
 }
 // Distance measured in line-speed seconds times line speed. On entering
 // a station the grip releases and the tyres carry the car around a U rail.
 const straight=chair?.straight??6.15,arc=gauge*Math.PI,slow=chair?(chair.fixed?1:3.85):5
 const loop=gondola||seat,route=(climb+descent)/2+(loop?(straight*2+arc)*slow:0)
 // Loop count is per direction. Montenvers has 16 cabins in total.
 const count=id===1183440386?8:tri?9:big||rail?1:Math.ceil(route/pitch)
 function travel(d,side,out={}){
  if(bends){
   const path=side>0?up:down,f=side>0?d:descent-d
   const i=path.findIndex(s=>s.end>=f)
   const j=i<0?path.length-1:i,t=path[j].fraction(f-path[j].start)
   at(spans[j],t,side*gauge,out)
   out.yaw+=side<0?Math.PI:0
   out.metres=spans[j].start+spans[j].arc(t)
   return out
  }
  if(!loop||d<=length){
   const f=side>0?d:length-d
   point(f,rail?0:side*gauge,out)
   out.yaw+=side<0?Math.PI:0
   out.metres=f
   return out
  }
  const p=side>0?pts.at(-1):pts[0],yaw=side>0?spans.at(-1).yaw:spans[0].yaw+Math.PI
  const v=(d-length)/slow,turn=clamp((v-straight)/gauge,0,Math.PI)
  const dx=gauge*Math.cos(turn),dz=v<straight?v:v>straight+arc?2*straight+arc-v:straight+gauge*Math.sin(turn)
  out.x=p[0]+Math.cos(yaw)*dx+Math.sin(yaw)*dz
  out.y=p[1]
  out.z=p[2]-Math.sin(yaw)*dx+Math.cos(yaw)*dz
  out.yaw=yaw-turn;out.metres=null
  return out
 }
 const lift={id,name,type,seats,rail,tow,gauge,pts,spans,guides,loop,slow,length,point,speed,pitch,big,tri,gondola,seat,belt,skin,batch,route,count,travel,bends,climb,descent,laneDistance}
 if(seat)lift.towers=chairTowers(lift)
 if(bends)lift.button=buttonLine(lift)
 return lift
}

function wires(paths,u){
 const a=[],d=[],ix=[],indices=[]
 for(const [index,l] of paths.entries()){
  if(l.belt||l.rail)continue
  for(const s of [-1,1])for(const extra of (l.tri?[-.4,.4,0]:l.big?[-.25,.25,0]:[0])){
   let previous
   for(const seg of l.spans){
    // Keep a vertex just beyond the wheel bank so the first long chord
    // of a sagging span doesn't visibly cut through the outer sheave.
    const edge=l.seat&&seg.L>12?1.35:0
    const steps=Math.max(5,Math.ceil(seg.L/14))+(edge?2:0)
    for(let i=0;i<=steps;i++){
     if(i===0&&previous)continue
     const along=edge&&i&&i<steps?edge+(seg.L-2*edge)*(i-1)/(steps-2):seg.L*i/steps
     const m=seg.start+along,p=l.point(m,l.gauge*s+extra)
     if((l.big||l.tri)&&!extra)p.y-=l.tri?.12:.19
     const delta=l.point(m+1),t=l.point(m-1),k=a.length/3
     for(const side of [-1,1]){
      a.push(p.x,p.y,p.z);d.push(delta.x-t.x,delta.y-t.y,delta.z-t.z,side);indices.push(index)
     }
     if(previous)ix.push(k-2,k-1,k,k,k-1,k+1)
     previous=p
    }
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(a,3))
 g.setAttribute('rope',new T.Float32BufferAttribute(d,4));g.setIndex(ix)
 g.setAttribute('lineNumber',new T.Float32BufferAttribute(indices,1))
 const mat=new T.ShaderMaterial({uniforms:{featured:{value:-1},sector:u.sector},transparent:true,side:T.DoubleSide,depthWrite:false,
  vertexShader:`attribute vec4 rope;attribute float lineNumber;
  uniform float featured;varying float opacity,focus,across;
  void main(){
   vec3 line=cameraPosition-position;
   float range=length(line);
   // Keep the selected wire readable against both snow and dark forest.
   // Preserve the actual sag, terrain depth test and normal close-up width.
   focus=(lineNumber==featured?1.:0.)*smoothstep(190.,810.,range);
   across=rope.w;
   float radius=max(.024,mix(.00058,.00196,focus)*range);
   opacity=mix(min(.96,.026/radius+.29)*(1.-smoothstep(600.,2300.,range)),.73*(1.-smoothstep(4800.,6800.,range)),focus);
   vec3 w=position+normalize(cross(line,rope.xyz))*rope.w*radius;
   gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
  }`,
  fragmentShader:`uniform vec4 sector;varying float opacity,focus,across;
  void main(){
   float edge=focus*smoothstep(.22,.74,abs(across));
   vec3 tint=mix(vec3(.07,.1,.132),vec3(.85,.91,.97),edge);
   gl_FragColor=vec4(tint,opacity*sector.w*(1.-.72*edge)*(1.-focus*smoothstep(.74,1.,abs(across))));
  }`})
 mat.forceSinglePass=true
 return new T.Mesh(g,mat)
}

function mapLines(runs,paths,height){
 const points=[],tints=[],col=new T.Color()
 function edge(a,b,k){
  points.push(...a,...b)
  col.set(k);tints.push(col.r,col.g,col.b,col.r,col.g,col.b)
 }
 for(const [id,name,lvl,width,c] of runs){
  let a
  for(let i=1;i<c.length;i++){
   const [x,z]=c[i-1],[X,Z]=c[i],N=Math.ceil(Math.hypot(x-X,z-Z)/9)
   for(let j=i===1?0:1;j<=N;j++){
    const u=lerp(x,X,j/N),v=lerp(z,Z,j/N),b=[u,height(u,v)+3.6,v]
    if(a)edge(a,b,colors[lvl]);a=b
   }
  }
 }
 for(const l of paths){
  for(const seg of l.spans)edge(seg.a.slice(0,3),seg.b.slice(0,3),0xffbd36)
 }
 const g=new LineSegmentsGeometry().setPositions(points).setColors(tints)
 const m=new LineMaterial({vertexColors:true,transparent:true,linewidth:2.55,opacity:.94,depthWrite:false})
 m.onBeforeCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('#include <logdepthbuf_vertex>','gl_Position.z-=.00017*gl_Position.w;\n#include <logdepthbuf_vertex>')}
 const mesh=new LineSegments2(g,m)
 mesh.renderOrder=19;return mesh
}
// Skiers link turns down the mapped pistes. Each one follows the drawn line
// and the snow under it; nothing here describes real traffic.
const turn=new T.Euler()
// The same parts define the visible model, the clear area around its
// doors and the volume tested by the terminal clearance checks.
export function stationParts(l,top){
 const end=top?'top':'base'
 const both=(key,split,far=6000)=>[[key+':0',far,split],[key+':1',split]]
 if(l.button)return both('station:'+l.type+':'+end,165,1600)
 if(l.seat)return both('chair:'+l.id+':'+end,228,4150)
 if(l.tri||l.skin==='lognan'){
  const name=l.tri?top?'summit':'lognan':end
  return [...both('hall:'+name+':',l.tri?430:330,l.tri?9000:6000),['panes:'+name,l.tri?5200:4200]]
 }
 if(l.skin==='joran'||l.skin==='bochard')return both('hall:'+l.skin+':'+end,330)
 if(l.big||l.gondola)return both(end+':'+l.type+':'+l.skin,310)
 return [['station:'+l.type+':'+(l.rail?top?'upper':'lower':l.skin),1600]]
}
// Markers, nets and snow guns are inferred from the piste edges. Keep
// their full width outside the lift approaches, operator huts and garages.
export function pisteFixtures(runs,paths,height,add){
 const zones=[],supports=[]
 for(const l of paths){
  const large=l.tri||l.big||l.gondola
  for(const top of [false,true]){
   const [x,,z]=l.pts.at(top?-1:0),angle=l.spans.at(top?-1:0).yaw+(top?Math.PI:0)
   const open=large||l.seat
   const box=new T.Box3()
   for(const [key] of stationParts(l,top)){
    const g=shape(key)
    if(!g.boundingBox)g.computeBoundingBox()
    box.union(g.boundingBox)
   }
   box.expandByScalar(open?4:2)
   const left=Math.min(box.min.x,open?-10:-5),right=Math.max(box.max.x,open?10:5)
   const rear=Math.min(box.min.z,open?-19:-10),front=Math.max(box.max.z,open?19:9)
   zones.push({x,z,c:Math.cos(angle),s:Math.sin(angle),left,right,front,rear})
  }
  if(!l.belt)for(const [x,,z] of l.pts.slice(1,-1))supports.push({x,z,r:l.tri?9:2})
 }
 function occupied(x,z,pad=0){
  for(const q of zones){
   const dx=x-q.x,dz=z-q.z
   const u=dx*q.c-dz*q.s
   if(u<q.left-pad||u>q.right+pad)continue
   const v=dx*q.s+dz*q.c
   if(v>q.rear-pad&&v<q.front+pad)return true
  }
  return supports.some(p=>(x-p.x)**2+(z-p.z)**2<(p.r+pad)**2)
 }
 // Share the exact same fixtures between rendering and the skier's
 // collision queries. Exclude both lift space and adjacent piste branches.
 const edges=margins(runs)
 edges.poles=edges.poles.filter(p=>!occupied(p.x,p.z,.35))
 edges.guns=edges.guns.filter(p=>height(p.x,p.z)<2100&&!occupied(p.x,p.z,1.8))
 edges.nets=edges.nets.filter(n=>n.posts.every(([x,z])=>!occupied(x,z,2.1)))
 if(!add)return edges
 for(const {x,z,yaw,level} of edges.poles)add('pole::'+level,x,height(x,z),z,yaw,325)
 for(const {x,z,yaw} of edges.guns)add('gun',x,height(x,z),z,yaw,575)
 for(const {yaw,posts} of edges.nets){
  let last
  for(const [x,z] of posts){
   const p=new V(x,height(x,z)+.61,z)
   add('block',x,p.y-.15,z,yaw,350,.063,2.14,.063,0xf56632)
   if(last){
    const d=p.clone().sub(last)
    add('net',(p.x+last.x)*.5,(p.y+last.y)*.5,(p.z+last.z)*.5,q.setFromUnitVectors(forward,d.clone().normalize()),226,1,1.2,d.length())
   }
   last=p
  }
 }
 return edges
}
// Place the fixed equipment once in the same coordinate system for the
// instanced drawing and for the skier's structural collision index.
export function fixedLifts(paths,height,add,beam,{select,structureOnly=false}={}){
 // Four raking legs with crossed ties, set on separate footings.
 function trestle(x,y,z,h,yaw){
  const top=y-1.6,X=Math.cos(yaw),Z=-Math.sin(yaw),leg=(a,b,t)=>{
   const w=lerp(1.9,5.6,t),d=lerp(1.05,4.6,t)
   return new V(x+X*a*w-Z*b*d,lerp(top,h-.6,t),z+Z*a*w+X*b*d)
  }
  const n=Math.max(4,Math.round((top-h)/5.4)),corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
  for(const [a,b] of corners){
   const foot=leg(a,b,1),floor=height(foot.x,foot.z)
   foot.y=Math.min(foot.y,floor+.5)
   beam(leg(a,b,0),foot,.46,.46,0xd3dbe0,6500)
   add('block',foot.x,floor-.9,foot.z,yaw,2600,2.2,3.4,2.2,0x9b9b97)
  }
  for(let k=0;k<n;k++)for(let c=0;c<4;c++){
   const [a,b]=corners[c],[e,f]=corners[(c+1)%4],t=k/n,s=(k+1)/n
   if(k)beam(leg(a,b,t),leg(e,f,t),.2,.2,0xc3cdd3,3200)
   beam(leg(a,b,t),leg(e,f,s),.15,.15,0xc3cdd3,2300);beam(leg(e,f,t),leg(a,b,s),.15,.15,0xc3cdd3,2300)
  }
  add('head:tricable::0',x,y,z,yaw,6500,1,1,1,0xffffff,420);add('head:tricable::1',x,y,z,yaw,420)
 }
 for(const l of paths){
  select?.(l)
  const {pts,big,tri,seat,gondola,belt,type,skin,spans}=l
  for(let i=0;i<pts.length;i++){
   const [x,y,z,h]=pts[i],end=i===pts.length-1,yaw=spans[end?spans.length-1:i].yaw
   if(!i||end){
    for(const [key,limit,near] of stationParts(l,end))add(key,x,y,z,yaw+(end?Math.PI:0),limit,1,1,1,0xffffff,near)
    if(big||gondola||seat){
     const dir=end?-1:1,baseY=y-(skin==='brevent'?6.6:big?5.1:gondola?4.03:3.45)
     const depth=big?21:gondola?19:14.5,width=big?14.1:gondola?11.8:10.55
     const fwd=new V(Math.sin(yaw)*dir,0,Math.cos(yaw)*dir),side=new V(fwd.z,0,-fwd.x)
     // Bedrock footings follow the actual cliff. The Brévent upper
     // terminal stands on the old station and its steel approach portal.
     for(const a of [-1,1])for(const d of [-.39,0,.39]){
      const P=new V(x,0,z).addScaledVector(fwd,depth*d-4.25).addScaledVector(side,width*.42*a)
      const floor=height(P.x,P.z)-3.5,H=baseY-floor
      if(H>3)add('block',P.x,baseY-H*.5,P.z,yaw,3800,1.52,H,1.65,0x83827f)
      if(H>9){
       const R=P.clone().addScaledVector(side,-width*.84*a)
       beam(new V(P.x,baseY-6,P.z),new V(R.x,Math.max(floor,height(R.x,R.z)),R.z),.33,.36,0x64473c,2600)
      }
     }
     if(skin==='brevent'){
      const bx=x-fwd.x*6,bz=z-fwd.z*6,deep=Math.max(9,baseY-height(bx,bz)+3.6)
      add('block',bx,baseY-deep*.5,bz,yaw,4100,13.2,deep,13.8,0x7d7770)
      for(let k=0;k<3&&k*3+9<deep;k++)add('block',bx,baseY-7-k*3,bz,yaw,1600,13.5,1.38,14,0x263e50)
      for(const a of [-1,1]){
       const P=new V(x,baseY,z).addScaledVector(fwd,7.5).addScaledVector(side,6.1*a)
       const foot=P.clone().addScaledVector(fwd,-7.2)
       foot.y-=Math.min(7.5,deep-.8)
       const lower=P.clone();lower.y-=2.9
       add('block',P.x,baseY+2.35,P.z,yaw,2000,.36,10.5,.51,0x7b4035)
       beam(lower,foot,.38,.38,0x744337,2300)
       beam(lower,new V(P.x,baseY-.4,P.z).addScaledVector(fwd,-5.7),.26,.32,0x874238,2200)
       beam(P,new V(P.x,baseY+7,P.z).addScaledVector(fwd,-2.36),.24,.26,0x954839,2100)
      }
     }
    }
   }else if(tri){
    // The first inner point is the ramp, drawn with the Lognan hall.
    if(i>1)trestle(x,y,z,h,yaw)
   }else if(l.tow){
    add('tube',x,(h+y)*.5-.22,z,0,490,.14,y-h+.5,.14,0xe18426)
    add('block',x,y-.08,z,yaw,490,1.29,.1,.14,0x44484b)
   }else if(!belt){
    const high=y-h,diam=big?1.54:gondola?.96:seat?.84:.38
    const base=big||gondola||seat
    add('tube',x,(h+y)*.5-.94,z,yaw,2400,diam,high+1.1,diam,0x91a4ad)
    add('block',x,h-.55,z,yaw,800,diam*1.65,2.4,diam*1.65,0x88857f)
    add('tube',x,h+1.25,z,yaw,600,diam*1.35,2.42,diam*1.35,base?0xe45a23:0x3577ae)
    if(structureOnly)continue
    add('head:'+type+'::0',x,y,z,yaw,2450,1,1,1,0xffffff,260)
    add('head:'+type+'::1',x,y,z,yaw,260)
    const X=Math.cos(yaw),Z=-Math.sin(yaw)
    if(seat)for(const lane of l.towers[i-1].lanes){
     // Pitch the wheel pairs to the actual incoming / outgoing spans.
     // Each pair shares one instance, including its loaded axles.
     const support=new V(x+X*lane.side*(l.gauge-.21),y-.49,z+Z*lane.side*(l.gauge-.21))
     for(let k=0;k<wheelCount;k+=2){
      const contact=j=>l.point(l.towers[i-1].metres+wheelOffset(j),lane.side*l.gauge)
      const a=contact(k),b=contact(k+1),mid=new V(a.x+b.x,a.y+b.y,a.z+b.z).multiplyScalar(.5)
      const tilt=-Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z))
      const turn=q.setFromEuler(new T.Euler(tilt,Math.atan2(b.x-a.x,b.z-a.z),0,'YXZ'))
      add('rocker:::1',mid.x,mid.y,mid.z,turn,260)
      const pivot=new V(-lane.side*.155,-.309,0).applyQuaternion(turn).add(mid)
      beam(support,pivot,.089,.092,0x697984,260)
     }
    }
    if(base){
     for(const s of [-1,1])add('block',x+X*diam*.62+Z*s*.182,(h+y)*.5,z+Z*diam*.62-X*s*.182,yaw,145,.045,high-.62,.045,0xbbc5c6)
     for(let j=2.2;j<high-.48;j+=.365)add('block',x+X*diam*.62,h+j,z+Z*diam*.62,yaw,125,.048,.045,.41,0xa7b0b7)
    }
   }
  }
  // A pair of cantilevers carries the rollers beside each moving grip.
  if(!structureOnly)for(const {anchor,curve,yaw} of l.guides)for(const side of [-1,1]){
   const axis=new V(Math.cos(yaw),0,-Math.sin(yaw))
   const at=(p,offset,rise)=>new V(p[0],p[1]+rise,p[2]).addScaledVector(axis,(l.gauge+offset)*side)
   const reach=tri?.81:.38
   beam(at(anchor,reach,.51),at(curve[0],reach,.51),.18,.23,0x535f68,650)
   for(let j=0;j<curve.length;j++){
    const p=curve[j]
    if(j)beam(at(curve[j-1],reach,.51),at(p,reach,.51),.18,.23,0x535f68,530)
    const wheel=at(p,reach,.195)
    add('tube',wheel.x,wheel.y,wheel.z,q.setFromUnitVectors(up,axis),275,.35,.155,.35,0x242d34)
   }
  }
  if(l.rail){
   if(!structureOnly)for(const x of [-l.gauge,l.gauge]){
    const p=l.point(0,x),q=l.point(l.length,x)
    beam(new V(p.x,p.y,p.z),new V(q.x,q.y,q.z),.14,.23,0x384353,1750)
   }
   for(let j=0;j<=l.length;j+=2){
    const p=l.point(j),lo=height(p.x,p.z)-.76
    add('block',p.x,p.y-.12,p.z,p.yaw,1200,2.34,.14,.21,0x8a959a)
    if(j%6===0)add('block',p.x,(p.y+lo)*.5,p.z,p.yaw,1200,1.52,p.y-lo,.38,0x7d848a)
   }
  }
  if(belt&&!structureOnly)for(const {a,b} of spans){
   const N=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/3)
   let last
   for(let i=0;i<=N;i++){
    const x=lerp(a[0],b[0],i/N),z=lerp(a[2],b[2],i/N),p=new V(x,height(x,z)+.11,z)
    if(last)beam(last,p,1.42,.22,0x273b4d,900)
    last=p
   }
  }
 }
}
export function equipment(data,raw,paths,u,extra,air,height,parks=[],tracks){
 const group=new T.Group()
 const mat=skiMaterial(u,extra,air),glazing=skiMaterial(u,extra,air,true),houses=skiMaterial(u,extra,air,false,true),batches=new Map(),moving=new Map()
 const cable=wires(paths,u),pistes=mapLines([...raw.runs,...parks.flatMap(p=>p.parts)],paths,height)
 group.add(cable,pistes)
 let trace=null,current=null
 function mark(run){
  if(current===run)return
  if(trace){
   trace.removeFromParent();trace.geometry.dispose();trace.material.dispose()
   trace=null
  }
  current=run
  if(!run)return
  trace=mapLines(run.parts,[],height)
  group.add(trace)
 }
 const xyz=new V(),size=new V()
 let owner=null
 function add(key,x,y,z,yaw,range,sx=1,sy=1,sz=1,color=0xffffff,from=0){
  if(!batches.has(key))batches.set(key,[])
  const rot=yaw?.isQuaternion?yaw:q.setFromAxisAngle(up,yaw)
  const matrix=new T.Matrix4().compose(xyz.set(x,y,z),rot,size.set(sx,sy,sz))
  batches.get(key).push({x,y,z,range:range*range,from:from*from,matrix,color,owner})
 }
 function beam(a,b,width,h,color,range){
  v.subVectors(b,a)
  add('block',(a.x+b.x)*.5,(a.y+b.y)*.5,(a.z+b.z)*.5,q.setFromUnitVectors(forward,v.clone().normalize()),range,width,h,v.length(),color)
 }
 fixedLifts(paths,height,add,beam,{select(l){
  owner=l
  if(!l.belt&&!l.tow&&!l.button)moving.set(l.batch,(moving.get(l.batch)||0)+(l.tri||l.rail?l.count:2*l.count))
 }})
 owner=null
 for(const [x,h,z,w,d,a,y] of data.lodges){
  if(replacesLodge(x,z))continue
  const kind=(Math.abs(Math.round(x*13+z))%3)
  add('chalet::'+kind+':0',x,h,z,-a,4200,w,y,d,0xffffff,185)
  add('chalet::'+kind+':1',x,h,z,-a,185,w,y,d)
 }
 const edges=pisteFixtures(raw.runs,paths,height,add)
 parkFixtures(parks,height,add,edges)
 const staticSets=[],dynamicSets=new Map()
 function make(name,n,layer=1){
  const clear=name.startsWith('panes')||name.endsWith(':clear')
  const mesh=new T.InstancedMesh(shape(name),clear?glazing:name.startsWith('chalet')?houses:mat,n)
  mesh.setColorAt(0,c.setRGB(1,1,1))
  mesh.frustumCulled=false;if(clear)mesh.renderOrder=4;else mesh.layers.enable(layer);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(mesh);return mesh
 }
 for(const [key,items] of batches){
  const mesh=make(key,items.length)
  mesh.geometry.computeBoundingSphere()
  for(const item of items){
   item.bounds=mesh.geometry.boundingSphere.clone().applyMatrix4(item.matrix)
   // Include a guard band for the camera's small movements between updates.
   item.bounds.radius+=8
  }
  staticSets.push([mesh,items])
 }
 for(const [key,n] of moving){
  // Reuse the closed low-poly body as the shadow silhouette at any
  // distance. The detailed frame, glass and decals stay in the eye pass.
  const shadow=make(key+':0',n,0)
  shadow.layers.set(movingShadowLayer)
  const set={far:make(key+':0',n,0),near:make(key+':1',n,0),shadow}
  if(Object.values(fleet).includes(key.split(':')[2]))set.glass=make(key+':clear',n)
  dynamicSets.set(key,set)
 }
 const movingMeshes=Array.from(dynamicSets.values()).flatMap(set=>Object.values(set))
 const crowd=skiers(raw.runs,height,u.reach,terminals(paths))
 const skierMat=crowd.length||paths.some(l=>l.button)?skiMaterial(u,extra,air):null
 if(skierMat)skierMat.defines={SKIER:1}
 const skierMesh=(key,n)=>{
  const mesh=make(key,n,movingShadowLayer)
  mesh.material=skierMat
  mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  return mesh
 }
 const colors=crowd.length?[0,1,2,3,4]:[],capacity=Math.ceil(crowd.length/5)
 const people=colors.map(k=>skierMesh('skier::'+k,capacity))
 if(crowd.length)people.push(skierMesh('skier::0:far',crowd.length))
 const close=colors.map(k=>({
  body:skierMesh('skier::'+k+':body',capacity),
  leg:skierMesh('skier::'+k+':leg',capacity*4),
  boot:skierMesh('skier::'+k+':boot',capacity*2)
 }))
 // Only one transform per skier should contribute to the soundscape.
 people.push(...close.map(set=>set.body))
 const figures=[...people,...close.flatMap(set=>[set.leg,set.boot])]
 const updateButtons=buttonTraffic(paths,height,skierMesh)
 const poses=crowd.map((_,i)=>({i,shift:[0,0]})),near=[],shown=[]
 const p={},sc=new V(1,1,1)
 const cone=new T.Frustum(),vp=new T.Matrix4(),bounds=new T.Sphere(),rotation=new T.Quaternion()
 const result={moving:false,casts:false}
 let last=new V(1e8,1e8,1e8),at=-1,aspect=0,fov=0
 function update(camera,time,show,incline=null,line=null,clock=time,film=null){
  const pos=camera.position
  const coverage=u.sector.value.w
  cone.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const featured=cable.material.uniforms.featured,index=paths.indexOf(line)
  const change=featured.value!==index||last.distanceToSquared(pos)>9||at!==coverage||rotation.angleTo(camera.quaternion)>.001||aspect!==camera.aspect||fov!==camera.fov
  if(change){
   featured.value=index
   for(const [mesh,items] of staticSets){
    let k=0
    for(const obj of items){
     const d=(pos.x-obj.x)**2+(pos.y-obj.y)**2+(pos.z-obj.z)**2
     const range=line&&obj.owner===line&&obj.range>=1500**2?Math.max(5200**2,obj.range):obj.range
     if(d>range*coverage*coverage||d<obj.from*coverage*coverage)continue
     if(d>365**2&&!cone.intersectsSphere(obj.bounds))continue
     mesh.setMatrixAt(k,obj.matrix)
     c.setHex(obj.color,T.SRGBColorSpace).convertLinearToSRGB()
     mesh.setColorAt(k++,c)
    }
    mesh.count=k;mesh.visible=!!k
    if(k){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
   }
   at=coverage;last.copy(pos);rotation.copy(camera.quaternion);aspect=camera.aspect;fov=camera.fov
  }
  pistes.visible=show&&!trace;pistes.material.opacity=.93*coverage
  if(trace){trace.visible=show;trace.material.opacity=.93*coverage}
  result.moving=result.casts=false
  const visible=(distance,radius,point=p)=>{
   bounds.center.set(point.x,point.y,point.z);bounds.radius=radius
   const seen=cone.intersectsSphere(bounds)
   if(seen&&distance<1150**2)result.moving=true
   if(distance<290**2)result.casts=true
   return seen
  }
  updateButtons(time,pos,visible,coverage)
  for(const mesh of movingMeshes)mesh.count=0
  for(const l of paths){
   if(l.belt||l.tow||l.button)continue
   const set=dynamicSets.get(l.batch)
   const phase=ropePhase(l,time)
   const n=l.count
   const limit=l===line?5200:l.big||l.tri?3300:l.seat||l.gondola?1510:380
   for(const strand of l.rail||l.tri?[1]:[-1,1])for(let i=0;i<n;i++){
    let side=strand
    // The nine 3S cabins share one loop, so they are spaced around both sides.
    const lap=l.tri?(phase+2*i/9)%2:0
    if(l.tri)side=lap<1?1:-1
    const f=l.tri?lap%1:l.rail?(incline??(.5-.477*Math.cos(phase*Math.PI))):l.big?.5-.4994*Math.cos(phase*Math.PI):((i+phase*n)%n)/n
    l.travel(l.route*f,side,p)
    const dd=(p.x-pos.x)**2+(p.y-pos.y)**2+(p.z-pos.z)**2
    if(dd>(limit*coverage)**2)continue
    const seen=visible(dd,12)
    if(!seen&&dd>=290**2)continue
    const near=dd<(l.tri?240:166)**2,mesh=near?set.near:set.far
    let pitch=0
    if(!l.rail&&p.metres!=null){
     const pt=l.point(p.metres+1),prev=l.point(p.metres-1)
     pitch=side*Math.atan2(pt.y-prev.y,Math.max(.01,Math.hypot(pt.x-prev.x,pt.z-prev.z)))
     if(l.loop)pitch*=T.MathUtils.smoothstep(Math.min(p.metres,l.length-p.metres),0,1.8)
    }
    c.setRGB(1+pitch,l.seat?1+restraint(p.metres,l.length):1,2)
    m.compose(w.set(p.x,p.y,p.z),q.setFromAxisAngle(up,p.yaw),sc)
    if(dd<290**2){
     const shadow=set.shadow
     shadow.setColorAt(shadow.count,c);shadow.setMatrixAt(shadow.count++,m)
    }
    if(!seen)continue
    mesh.setColorAt(mesh.count,c)
    if(near&&set.glass){set.glass.setColorAt(mesh.count,c);set.glass.setMatrixAt(mesh.count,m);set.glass.count=mesh.count+1}
    mesh.setMatrixAt(mesh.count++,m)
   }
  }
  for(const mesh of figures)mesh.count=0
  near.length=shown.length=0
  for(let i=0;i<crowd.length;i++){
   const s=crowd[i]
   if(film?.reserved?.has(s))continue
   if((s.x-pos.x)**2+(s.z-pos.z)**2>(s.size+850*coverage)**2)continue
   const o=s.at(clock,poses[i])
   if(!o.cover||(o.x-pos.x)**2+(o.z-pos.z)**2>(850*coverage)**2)continue
   o.y=s.snow(o.x,o.z,pos)
   const far=(o.x-pos.x)**2+(o.y-pos.y)**2+(o.z-pos.z)**2
   if(far>(850*coverage)**2||!visible(far,6,o)&&far>=290**2)continue
   o.shift[0]=o.shift[1]=0
   if(film)aside(film,i,clock,o.shift)
   if(far<250**2){
    for(const other of near){
     const dx=o.x-other.x,dz=o.z-other.z,d2=dx*dx+dz*dz
     if(d2>2.4**2||d2<1e-6)continue
     const k=1.2/Math.sqrt(d2)-.5
     o.shift[0]+=dx*k;o.shift[1]+=dz*k;other.shift[0]-=dx*k;other.shift[1]-=dz*k
    }
    near.push(o)
   }
   o.far=far>155**2
   shown.push(o)
  }
  for(const o of shown){
   const mesh=people[o.far?5:o.i%5]
   crowd[o.i].pose(o,pos)
   const [dx,dz]=o.shift
   if(dx||dz){o.x+=dx;o.z+=dz;o.y=crowd[o.i].snow(o.x,o.z,pos)+.025}
   tracks?.pass(o,o)
   if((o.x-pos.x)**2+(o.y-pos.y)**2+(o.z-pos.z)**2<32**2){
    passingPose(o,height,close[o.i%5])
    continue
   }
   q.setFromEuler(turn.set(o.pitch,o.yaw,o.lean,'YXZ'))
   mesh.setColorAt(mesh.count,c.setRGB(o.cover,o.far?1+o.i%5:0,1))
   mesh.setMatrixAt(mesh.count++,m.compose(w.set(o.x,o.y,o.z),q,sc))
  }
  for(const mesh of figures){
   mesh.visible=mesh.count>0
   if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
  }
  for(const mesh of movingMeshes){
   mesh.visible=mesh.count>0
   if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
  }
  return result
 }
 function dispose(){
  mark(null)
  group.removeFromParent()
  for(const mesh of group.children)if(mesh.isInstancedMesh)mesh.dispose()
  for(const mesh of [cable,pistes]){mesh.geometry.dispose();mesh.material.dispose()}
  mat.dispose();glazing.dispose();houses.dispose();skierMat?.dispose()
 }
 return {group,paths,people,crowd,edges,update,dispose,mark}
}
