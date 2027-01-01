import * as T from 'three'
import {drawing,mountainMaterial,letter} from './architecture.js'
import {movingShadowLayer,localLight} from './shadows.js'
import {sunAim,sunUp} from './daylight.js'

const {min,max,sin,cos,PI,abs}=Math
const sides=[-1,1]
const red=0xcc1634,wine=0x8e1026,milk=0xf6f5f0,charcoal=0x192331,iron=0x444e5c,alloy=0xc3c8cc
const rubber=0x181b22,ochre=0xffac2c,black=0x11151c
const tail=244
function label(draw,labels,name,x,y,z,w,h,col=milk,lod=1){
 if(!labels.includes(name))labels.push(name)
 draw.face(x,y,z,w,h,col,letter+labels.indexOf(name),lod)
}
function wheelData(){
 const d=drawing([])
 // Axle at origin. One crowned tyre, machined rim, recessed centre,
 // ten wheel nuts and a separate row of ventilation holes.
 function ring(x,y,r,z,R,Z,col,n=24,lod=1){
  const at=(a,u,h)=>[x+cos(a)*u,y+sin(a)*u,h]
  for(let i=0;i<n;i++){
   const a=2*PI*i/n,b=2*PI*(i+1)/n
   d.quad(at(a,r,z),at(b,r,z),at(b,R,Z),at(a,R,Z),col,0,lod)
  }
 }
 ring(0,0,.448,-.158,.469,-.117,rubber,24,0)
 ring(0,0,.469,-.117,.469,.087,black,24,0)
 ring(0,0,.469,.087,.445,.13,rubber,24,0)
 ring(0,0,.445,.13,0,.13,rubber,24,0)
 ring(0,0,.332,.131,.299,.147,iron)
 ring(0,0,.298,.147,.289,.161,alloy)
 ring(0,0,.289,.161,.251,.12,iron)
 ring(0,0,.251,.12,.205,.135,alloy)
 ring(0,0,.205,.135,.17,.168,alloy)
 ring(0,0,.17,.168,0,.168,0x939ca5)
 ring(0,0,.089,.168,.073,.193,iron)
 ring(0,0,.073,.193,0,.193,0xd7d8d1)
 for(let i=0;i<10;i++){
  const a=2*PI*i/10
  ring(.22*cos(a),.22*sin(a),.025,.136,0,.136,black,8,2)
  ring(.126*cos(a+.31),.126*sin(a+.31),.019,.169,0,.175,black,6,2)
 }
 return d.geometry()
}

export function busParts(film){
 const mini=film.number==='5',front=mini?3.89:5.76,side=mini?1.12:1.216
 const axle=mini?1.99:2.91,entry=front-.98,middle=mini?-.32:-.24
 const route=(+film.number>10?'SKI ':'')+film.number
 const destination=film.stops.at(-1).toUpperCase(),labels=[]
 const body=drawing(labels),windows=drawing(labels),leaf=drawing(labels)
 const {box,face,at,quad,beam,loft}=body
 const s=side,f=front
 function pane(x,y,z,w,h,angle=0){
  windows.at(x,y,z,angle,()=>windows.face(0,0,0,w,h,0x233d50,0,0))
 }
 // A continuous low floor, glazed passenger cabin, chamfered roof and
 // front bulkhead. Leave actual holes for the sliding doors and wheels.
 box(0,.485,0,2*f-.12,.31,2*s-.14,wine)
 box(0,.65,0,2*f-.22,.08,2*s-.15,iron)
 box(0,.815,0,2*f-.3,.29,2*s-.23,0x292f39)
 box(0,2.77,0,2*f-.1,.22,2*s-.05,red)
 loft(0,2.88,0,2*f-.1,2*s-.05,0,3.015,0,2*f-.36,2*s-.21,milk)
 box(-.57,3.05,0,mini?2.36:3.74,.16,1.52,0xc0c7ca,0,1)
 box(-.57,3.14,0,mini?2.24:3.65,.06,1.44,milk,0,1)
 for(const i of [-1,0,1])box(i*.64-.57,3.18,0,.49,.032,1.1,iron,0,2)
 for(let i=-6;i<=6;i++)box(-.57+i*.127,3.201,0,.033,.024,1.11,alloy,0,2)
 box(f-.93,3.068,0,.73,.11,1.12,milk,0,1)
 box(-f+.65,3.055,0,.62,.09,1.09,alloy,0,1)
 for(const k of sides){
  // Encapsulated corners and dark window gaskets.
  if(k<0)box(k*(f-.085),1.792,0,.125,1.78,s*2-.08,charcoal)
  for(const a of sides)box(k*(f-.105),1.84,a*(s-.065),.22,1.88,.127,red)
  const angle=k===1?-PI/2:PI/2
  at(k*f,0,0,angle,()=>{
   box(0,.695,-.06,2*s-.05,.78,.136,red)
   box(0,.33,-.034,2*s-.08,.122,.128,wine,0,1)
   box(0,.438,.015,2*s-.145,.073,.038,black,0,1)
   box(0,.507,.035,.568,.143,.024,0xfcf9f1,0,1)
   label(body,labels,'74 · ATLAS',0,.505,.052,.524,.105,charcoal,2)
   face(0,2.559,.02,s*2-.09,.397,black,0,0)
   label(body,labels,route+'   '+destination,0,2.556,.029,s*2-.19,.277,ochre)
   if(k===1){
    // The windscreen is a real pane in front of the driver, without a
    // shell behind it. The two resting wipers follow the bottom edge.
    box(0,1.01,-.02,2*s-.14,.172,.12,black,0,1)
    for(const a of sides){
     beam([a*.51,1.045,.055],[a*.34,1.258,.073],.031,black,2)
     beam([a*.34-.42,1.226,.07],[a*.34+.44,1.27,.07],.029,black,2)
     box(a*(s-.338),.675,.029,.51,.236,.065,black,0,1)
     box(a*(s-.319),.685,.066,.36,.113,.025,0xffedde,251,1)
     box(a*(s-.14),.677,.079,.077,.146,.018,ochre,0,2)
     box(a*(s-.26),.878,.03,.43,.037,.018,milk,0,1)
     beam([a*(s-.085),2.37,0],[a*(s+.179),2.31,.24],.046,charcoal,1)
     beam([a*(s+.179),2.31,.24],[a*(s+.204),2.067,.32],.039,charcoal,1)
     box(a*(s+.207),1.99,.321,.176,.344,.119,charcoal,0,1)
     box(a*(s+.207),1.99,.254,.151,.312,.019,0x6f8290,250,2)
    }
    for(let i=0;i<3;i++)box(0,.712+i*.073,.026,1.04,.034,.023,black,0,2)
   }else{
    for(const a of sides){
     box(a*(s-.154),.807,.028,.163,.61,.038,wine,0,1)
     for(const [j,col] of [0xe51e30,ochre,milk,0xe51e30].entries())
      box(a*(s-.154),.601+j*.126,.059,.127,.097,.025,col,j===3?tail:0,1)
    }
    for(let j=0;j<7;j++)box(0,.724+j*.057,.04,1.64,.025,.048,charcoal,0,2)
    face(0,1.29,.018,s*2-.14,.379,red)
    label(body,labels,'CHAMONIX',0,1.292,.035,1.63,.19)
    face(0,1.93,.014,s*2-.21,.887,0x18202d,250)
   }
  })
 }
 // Cut through the front block to the dashboard. Pillars surround the
 // window at both edges, with a top visor shielding the destination board.
 pane(f+.026,1.724,0,2*s-.196,1.282,-PI/2)
 box(f-.4,1.021,-.45,.62,.184,1.17,iron,0,1)
 box(f-.43,2.343,0,.87,.084,2*s-.19,black,0,1)
 for(const a of sides){
  const direct=a===1
  at(0,0,a*s,direct?0:PI,()=>{
   const left=-f+.074,right=f-.074
   box(0,2.696,0,2*f-.151,.172,.051,red)
   box(0,2.584,.02,2*f-.163,.055,.017,milk,0,1)
   box(0,2.473,-.031,2*f-.154,.163,.076,charcoal,0,1)
   const breaks=[left,right,-axle-.55,-axle+.55,axle-.55,axle+.55]
   if(direct)for(const d of [entry,middle])breaks.push(d-.59,d+.59)
   breaks.sort((u,v)=>u-v)
   for(let j=1;j<breaks.length;j++){
    const l=breaks[j-1],r=breaks[j],x=(l+r)/2,w=r-l
    const doorway=direct&&[entry,middle].some(d=>abs(x-d)<.59)
    if(doorway){
     for(const k of sides)box(x+k*.54,1.62,-.272,.046,1.92,.403,charcoal,0,1)
     for(let i=0;i<3;i++){
      box(x,.34+i*.124,-.086-i*.153,w,.12,.23,iron,0,1)
      box(x,.396+i*.124,.029-i*.153,w,.024,.024,ochre,0,2)
     }
     for(const k of sides)beam([x+.49*k,.47,-.143],[x+.49*k,2.154,-.143],.04,ochre,1)
     continue
    }
    const arch=abs(abs(x)-axle)<.542
    if(arch){
     for(let m=0;m<14;m++){
      const u=PI*m/14,v=PI*(m+1)/14
      const spot=(q,R,z)=>[x+cos(q)*R,.468+sin(q)*R,z]
      quad(spot(u,.539,0),spot(v,.539,0),[x+cos(v)*.539,1.102,0],[x+cos(u)*.539,1.102,0],milk)
      quad(spot(u,.553,.027),spot(v,.553,.027),spot(v,.497,.027),spot(u,.497,.027),charcoal,0,1)
     }
     box(x-.548,.324,0,.061,.284,.119,black,0,1)
    }else{
     face(x,.692,0,w,.82,milk,0,0)
     face(x,.341,.013,w,.127,wine)
     face(x,.44,.012,w,.068,red)
     // A hand-drawn double skyline. Its summits continue around service
     // covers while the red mountain feet pick up the skirt stripe.
     const count=Math.ceil(w/.48)
     for(let m=0;m<count;m++){
      const u=l+w*m/count,v=l+w*(m+1)/count
      const ridge=q=>.53+.31*abs(sin(q*1.982+.17))+.086*sin(q*3.13)
      const h=ridge(u),H=ridge(v)
      quad([u,.461,.015],[v,.461,.015],[v,H,.015],[u,h,.015],red,0,1)
      quad([u,.461,.019],[v,.461,.019],[v,.434+.11*(1+sin(2*v)),.019],[u,.434+.11*(1+sin(2*u)),.019],wine,0,1)
     }
     face(l+.018,.711,.024,.014,.672,iron,0,2)
     face(x,.562,.026,min(.136,w*.72),.042,ochre,0,2)
    }
    face(x,1.102,.005,w,.111,red,0,0)
    face(x,1.18,.011,w,.081,black,0,0)
    const bays=Math.ceil(w/1.94)
    for(let i=0;i<bays;i++){
     const u=l+(i+.5)*w/bays
     pane(a*u,1.83,a*(s-.01),w/bays-.036,1.263,direct?0:PI)
     for(const k of sides)box(u+k*(w/bays/2-.022),1.821,0,.056,1.297,.055,black,0,1)
     box(u,2.235,.008,w/bays,.029,.028,charcoal,0,2)
    }
   }
   const board=direct?middle+1.53:.05
   face(board,2.353,.044,1.785,.278,black)
   label(body,labels,route+'  '+destination,board,2.354,.056,1.681,.179,ochre)
   const brand=direct?-1.373:0
   face(brand,1.024,.018,mini?1.22:1.498,.23,milk)
   label(body,labels,'CHAMONIX',brand,1.021,.028,mini?1.18:1.41,.174,red)
   const vent=a*(-f+.72)
   for(let j=0;j<6;j++)face(vent,.672+j*.063,.027,.842,.027,charcoal,0,2)
   for(const k of sides)box(k*(f-.346),2.737,.024,.115,.045,.02,ochre,0,2)
  })
 }
 // Cloth high backs and passengers at differing seated heights. A short
 // row is left clear by the exit. The driver looks out over the left dash.
 const jackets=[0x006f7f,0x973334,0x17496c,0x927547,0x435969]
 function person(x,z,j,driver=false){
  const y=driver?1.26:1.20+sin(j*3.43)*.048
  const tone=j%3===0?0xa86643:0xd19a73,coat=driver?charcoal:jackets[j%5]
  loft(x,y-.23,z,.27,.39,x+.025,y+.282,z,.242,.394,coat,0,2)
  loft(x+.043,y+.253,z,.14,.153,x+.054,y+.445,z,.213,.178,tone,0,2)
  loft(x+.038,y+.414,z,.23,.198,x+.02,y+.544,z,.146,.144,driver?black:jackets[(j+3)%5],0,2)
  for(const k of sides){
   beam([x+.028,y+.186,z+k*.204],[x+.176,y-.027,z+k*.188],.106,coat,2)
   beam([x+.176,y-.027,z+k*.188],[x+.352,y+(driver?.045:-.095),z+k*.122],.087,coat,2)
  }
 }
 for(const a of sides)for(let j=0;j<(mini?7:11);j++){
  const x=f-2.41-j*.81
  if(a===1&&abs(x-middle)<.93)continue
  box(x-.16,1.226,a*.751,.118,.63,.742,0x1d3c54,0,2)
  box(x-.16,1.527,a*.751,.143,.044,.76,0x637687,0,2)
  if((j+2*a)%3)person(x,a*.82,j+(a+1)*3)
 }
 person(f-1.026,-.58,1,true)
 for(const q of [-1,1]){
  box(q*(axle-.66),1.536,.206,.037,2.12,.037,ochre,0,2)
  box(0,2.404,q*.422,2*f-.917,.045,.045,ochre,0,2)
 }
 // Rear ski basket. The contrasting binding toes and curled tips remain
 // visible under the chase camera, even with the shuttle in motion.
 box(-f-.209,.771,0,.287,.213,1.732,iron,0,1)
 for(const k of sides)box(-f-.237,1.389,k*.861,.102,1.323,.049,alloy,0,1)
 for(let i=0;i<7;i++){
  const z=(i-3)*.214,h=2.32+.128*sin(i*7)+.035*i,col=[0xd94928,0x1a4774,0xf5c11f,0xf0f0ef,0x188986,0xbc173a,0xf0a542][i]
  box(-f-.216,(h+.86)/2,z,.046,h-.86,.121,col,0,1)
  beam([-f-.216,h-.036,z],[-f-.284,h+.136,z],.114,col,1)
  box(-f-.263,1.49,z,.102,.107,.099,black,0,2)
  box(-f-.258,1.163,z,.102,.139,.118,alloy,0,2)
 }
 for(const y of [.93,1.838])box(-f-.342,y,0,.045,.062,1.813,charcoal,0,1)
 leaf.box(0,1.428,0,.581,2.229,.043,black,0,0)
 leaf.face(0,1.454,.029,.487,2.04,0x283740,250,0)
 leaf.box(0,1.099,.034,.54,.055,.036,red,0,1)
 leaf.box(0,.413,.023,.55,.084,.035,charcoal,0,1)
 leaf.face(0,1.382,.046,.169,.169,0x2182a9,0,2)
 leaf.face(0,1.382,.051,.033,.123,milk,0,2)
 const stops=film.stops.map(name=>{
  const d=drawing(labels)
  d.box(0,1.307,0,.069,2.914,.074,iron,0,0)
  d.box(0,2.592,0,.958,.585,.103,red,0,0)
  for(const a of sides)d.at(0,0,0,a===1?0:PI,()=>{
   label(d,labels,route,0,2.706,.062,.676,.202)
   d.face(0,2.462,.061,.929,.231,milk,0,0)
   label(d,labels,name.toUpperCase(),0,2.459,.069,.874,.145,charcoal)
   d.box(0,1.484,0,.331,.508,.1,iron,0,1)
   d.face(0,1.484,.053,.29,.473,milk,0,1)
   for(let i=0;i<6;i++)d.face(0,1.681-i*.068,.057,.237,.019,i?alloy:red,0,2)
  })
  return d.geometry()
 })
 return {labels,body:body.geometry(),leaf:leaf.geometry(),windows:windows.geometry(),wheel:wheelData(),
  stops,side,axle,front,entry,middle}
}

function windscreen(u){
 return new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,
  forceSinglePass:true,uniforms:{mode:u.mode},
  vertexShader:`
  varying vec3 world;
  void main(){
   world=(modelMatrix*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`,
  fragmentShader:`
  varying vec3 world;
  uniform vec3 mode;
  void main(){
   vec3 norm=normalize(cross(dFdx(world),dFdy(world)));
   vec3 view=normalize(cameraPosition-world);
   vec3 reflected=reflect(-view,norm);
   float rim=pow(1.-abs(dot(view,norm)),3.);
   float ridge=reflected.y+.081*sin(17.*reflected.x+3.*reflected.z)+.037*sin(42.*reflected.z);
   vec3 colour=mix(vec3(.06,.099,.149),vec3(.44,.637,.766),smoothstep(.0,.13,ridge));
   colour+=vec3(.4,.36,.33)*smoothstep(.16,.18,ridge)*(1.-smoothstep(.18,.22,ridge));
   colour+=.35*pow(max(0.,dot(${sunAim},reflected)),75.);
   gl_FragColor=vec4(colour*(.35+.65*${sunUp}),.49+.32*rim);
  }`})
}

export function busModel(film,u,extra){
 const parts=busParts(film),{labels,entry,middle,side,axle}=parts
 const lamp={value:0}
 const material=mountainMaterial(labels,u,extra,'Arial, sans-serif',`
  }else if(code==0&&abs(local.z)>.94&&length(vec2(abs(local.x)-${axle},max(0.,local.y-.47)))<.495){
   discard;
  }else if(code==244){
   glow=vec3(.24,.02,.004)+vec3(.83,.078,.018)*braking;
  `)
 material.uniforms.braking=lamp
 material.fragmentShader='uniform float braking;\n'+material.fragmentShader
 const root=new T.Group(),sprung=new T.Group(),wheels=[],doors=[]
 root.add(sprung)
 function fit(g,parent=sprung){
  const mesh=new T.Mesh(g,material)
  mesh.layers.enable(movingShadowLayer)
  parent.add(mesh)
  return mesh
 }
 fit(parts.body)
 const glass=windscreen(u)
 sprung.add(new T.Mesh(parts.windows,glass))
 for(const k of sides){
  for(const x of [entry,middle])doors.push({x,k,mesh:fit(parts.leaf)})
  for(const a of sides){
   const mesh=fit(parts.wheel,root)
   mesh.position.set(a*axle,.468,k*(side-.128))
   wheels.push({k,a,mesh})
  }
 }
 function place(p,range=0){
  const lod=range<85?2:range<250?1:0
  for(const g of [parts.leaf,parts.wheel,parts.body])g.setDrawRange(0,g.userData.counts[lod])
  root.position.set(p.x,p.y+.006,p.z)
  root.rotation.set(-p.roll,-p.head,p.pitch,'YZX')
  // Load the outside springs in bends and kneel toward the boarding step.
  const roll=T.MathUtils.clamp(p.curvature*p.speed*p.speed*.018,-.044,.044)
  sprung.rotation.set(.023*p.door-roll,0,p.accel*.0045)
  sprung.position.y=-.054*p.door
  lamp.value=p.speed<.24||p.accel<-.5?1:0
  for(const {a,k,mesh} of wheels){
   const steer=a<0?0:T.MathUtils.clamp(Math.atan2(-p.curvature*2*axle,1-k*p.curvature*(side-.128)),-.62,.62)
   mesh.rotation.set(0,steer+(k===1?0:PI),-k*p.d/.469,'YXZ')
  }
  for(const {x,k,mesh} of doors){
   mesh.position.set(x+k*(.296+.564*T.MathUtils.smoothstep(p.door,.18,1)),0,
    side+.043+.137*T.MathUtils.smoothstep(p.door,0,.26))
  }
 }
 function dispose(){
  for(const g of [parts.body,parts.leaf,parts.wheel,parts.windows,...parts.stops])g.dispose()
  material.uniforms.names.value.dispose();material.dispose();glass.dispose()
 }
 return {root,place,parts,material,dispose}
}

function asphalt(u,extra){
 return new T.ShaderMaterial({side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
  uniforms:{...extra,mode:u.mode,sunMap:u.sunMap,grain:u.grain,centre:{value:new T.Vector3()},
   axis:{value:new T.Vector2()},wheelbase:{value:0},lengthRoad:{value:0}},
  vertexShader:`
   varying vec3 world;
   varying vec2 lane;
   void main(){
    lane=uv;world=position;
    gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
   }`,
  fragmentShader:localLight+`
   varying vec3 world;
   varying vec2 lane;
   uniform sampler2D grain,sunMap;
   uniform vec3 mode,centre;
   uniform vec2 axis;
   uniform float wheelbase;uniform float lengthRoad;
   void main(){
    vec3 n=normalize(cross(dFdx(world),dFdy(world)));
    vec2 p=world.xz;
    float x=abs(lane.x),d=lane.y;
    float aa=max(.017,fwidth(lane.x)*.65);
    float grit=texture2D(grain,p*.52).b-.5;
    float salt=texture2D(grain,lane*vec2(.31,.038)).b-.5;
    float dry=1.-smoothstep(.12,.43,abs(abs(x-1.6)-.804)+grit*.12);
    float snow=smoothstep(2.84,3.54,x+salt*.46+grit*.23);
    snow=max(snow,smoothstep(6.,15.,max(-d,d-lengthRoad)+grit*.8+salt*2.+abs(x)*.68));
    vec3 c=vec3(.281,.309,.341)+.129*grit+.151*salt-.073*dry;
    float line=1.-smoothstep(.063-aa,.063+aa,min(abs(x-2.946),x+step(3.,mod(d,10.))));
    c=mix(c,vec3(.83,.852,.839),line*(.738+salt*.27));
    c=mix(c,vec3(.83,.891,.947)+grit*.118,snow);
    if(x>3.625){
     float face=smoothstep(0.,.56,1.-abs(n.y));
     c=mix(c,vec3(.457,.483,.521)+grit*.19+salt*.14,face);
    }
    vec2 delta=p-centre.xz;
    float along=abs(dot(delta,axis)),across=abs(dot(delta,vec2(-axis.y,axis.x)));
    float contact=1.-smoothstep(.09,.54,length(vec2(abs(along-wheelbase),across-1.02)));
    float under=(1.-smoothstep(wheelbase+1.6,wheelbase+3.,along))*(1.-smoothstep(.48,1.66,across));
    c*=1.-.53*under-.31*contact;
    vec2 terrain=(p+vec2(11000.,11600.))/25600.;
    float light=all(equal(terrain,clamp(terrain,0.,1.)))?dot(mode,texture2D(sunMap,terrain).rgb):${sunUp};
    float shadow=occlusion(world+n*.19);
    vec3 direct=mix(vec3(.73,.531,.355),vec3(1.14,.536,.32),mode.z)*light*shadow*max(0.,dot(n,${sunAim}));
    vec3 ambient=mix(vec3(.54,.668,.82),vec3(.338,.405,.578),mode.z)*(.83+.17*n.y);
    gl_FragColor=vec4(c*(ambient+direct)*(.81+.19*shadow),1.);
   }`})
}

// A single indexed route strip draped over the surveyed terrain. The outer
// shoulders taper into the snow. Limit the submitted span around the bus,
// independent of the total length of the route.
export function busRoad(film,deck,height,u,extra,bus){
 const {n,cx,cz,tx,tz,arc,calls}=film.track
 const {bed,tilt,from,to}=deck
 const root=new T.Group(),g=new T.BufferGeometry(),mat=asphalt(u,extra)
 const points=[],uv=[],faces=[],posts=[]
 mat.uniforms.lengthRoad.value=arc[to]-arc[from]
 const widths=[-4.81,-3.596,-2.496,0,2.496,3.596,4.81],W=widths.length
 const per=(W-1)*6
 for(let i=from-6;i<=to+6;i++){
  const k=max(from,min(i,to)),extend=(i-k)*2.5
  for(const [j,w] of widths.entries()){
   const x=cx[k]-w*tz[k]+tx[k]*extend,z=cz[k]+w*tx[k]+tz[k]*extend
   const outer=abs(w)>3.62
   let y=bed[k]+tilt[k]*w
   if(extend||abs(w)>2.4)y=max(height(x,z)+.073,y-abs(extend)*.112)
   if(abs(extend)>=15)y=height(x,z)-.13
   if(outer)y=min(y-.15,height(x,z)-.06)
   const a=points.length/3
   points.push(x,y,z);uv.push(w,arc[k]-arc[from]+extend)
   if(i>from-6&&j)faces.push(a-W-1,a-1,a,a-W-1,a,a-W)
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(faces);g.computeBoundingSphere()
 const road=new T.Mesh(g,mat)
 root.add(road)
 for(const [j,k] of calls.entries()){
  if(k<from||k>to)continue
  const m=new T.Mesh(bus.parts.stops[j],bus.material)
  const along=j?bus.parts.front+1.44:-bus.parts.front-1.10
  const x=cx[k]-4.03*tz[k]+tx[k]*along,z=cz[k]+4.03*tx[k]+tz[k]*along
  m.position.set(x,height(x,z),z)
  m.rotation.y=-Math.atan2(tz[k],tx[k])+PI*.25
  m.layers.enable(movingShadowLayer)
  root.add(m)
  posts.push([k,m])
 }
 function show(p){
  const first=max(0,(p.at|0)-from-280),end=min(to-from+12,(p.at|0)-from+282)
  g.setDrawRange(first*per,(end-first)*per)
  mat.uniforms.centre.value.set(p.x,p.y,p.z)
  mat.uniforms.axis.value.set(p.dx,p.dz)
  mat.uniforms.wheelbase.value=bus.parts.axle
  for(const [k,m] of posts)m.visible=abs(k-p.at)<146
 }
 function dispose(){g.dispose();mat.dispose()}
 return {root,deck,show,dispose}
}
