import {sunAim,lampTime,sunUp} from './daylight.js'
import {localLight} from './shadows.js'
import * as T from 'three'
import {dress,eachBuilding,facadeKit} from './facades.js'
import {layFronts,frontTable,drawSigns,frontKit} from './realFronts.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Coordinates and wall distances are quantized independently. Each cell has
// one draw range into the same GPU buffers, including snow overhangs.
const villageVertex=`
attribute vec3 surface;
varying vec3 world;
varying vec3 facade;
varying vec2 surfaceUV;
void main(){
 surfaceUV=surface.xy;
 world=position/vec3(4.,6.,4.);
 facade=vec3(surface.xy*.125,surface.z);
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
const fragment=localLight+`
varying vec3 world;
varying vec3 facade;
varying vec2 surfaceUV;
uniform vec3 mode;
uniform sampler2D sunMap;
uniform sampler2D grain;
${facadeKit}
${frontKit}
void main(){
 if(shadowView){gl_FragColor=encodeDepth();return;}
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 vec3 v=cameraPosition-world;
 float d=length(v);
 if(d>3300. && hash(floor(gl_FragCoord.xy))<smoothstep(3300.,4350.,d))discard;
 vec2 p=facade.xy;
 float style=floor((facade.z+.3)/256.),r=(facade.z-style*256.)/255.;
 float dist=length(fwidth(p));
 float aa=max(.012,dist*.4);
 vec3 sun=${sunAim};
 float sunlit=dot(mode,texture2D(sunMap,(world.xz+vec2(11000.,11600.))/25600.).rgb);
 float visibilitySun=occlusion(world+n*.34);
 float direct=sunlit*visibilitySun*max(0.,dot(n,sun));
 vec3 glow=vec3(0.);
 vec3 albedo;

 if(style<0.){
   int code=-int(style),k=int(floor(r*255.+.5));
   if(code<=32){
     vec2 s=surfaceUV/vec2(64.,256.);
     vec3 along=normalize(cross(vec3(0.,1.,0.),n));
     if(dot(vec2(dFdx(s.x),dFdy(s.x)),vec2(dot(dFdx(world),along),dot(dFdy(world),along)))<0.)along=-along;
     vec3 ray=vec3(dot(-v,along),-v.y,dot(v,n))/d;
     frontWall(s,float((code-1)%16+1),code>16,k,d,ray,${lampTime},grain,albedo,glow);
   }else if(code==40)houseRoof(p,n.y<0.?-n:n,frontRow(k,0).a>.5?4:2,float(k),d,${lampTime},grain,albedo,glow);
   else if(code==41)albedo=mix(frontRow(k,4).rgb*.8,vec3(.86,.917,.96),1.-smoothstep(.18,.29,p.y));
   else frontFitting(code,surfaceUV,k,${lampTime},albedo,glow);
 }else if(style>=16.){
   int code=int(style)-16,k=int(floor(r*255.+.5));
   if(code<80){
     // Follow the direction in which the bays are numbered along the wall.
     vec2 s=surfaceUV/vec2(64.,256.);
     vec3 along=normalize(cross(vec3(0.,1.,0.),n));
     if(dot(vec2(dFdx(s.x),dFdy(s.x)),vec2(dot(dFdx(world),along),dot(dFdy(world),along)))<0.)along=-along;
     vec3 ray=vec3(dot(-v,along),-v.y,dot(v,n))/d;
     houseWall(s,float(code%10+1),code/10,float(k),d,ray,world.y,${lampTime},grain,albedo,glow);
   }else if(code<88){
     houseRoof(p,n.y<0.?-n:n,code-80,float(k),d,${lampTime},grain,albedo,glow);
   }else{
     vec3 board=code-88==7?vec3(.10,.10,.10):code-88==2?vec3(.80,.77,.70):timberTone(hash(vec2(float(k),1.7)))*.72;
     albedo=mix(board,vec3(.86,.917,.96),1.-smoothstep(.18,.29,p.y));
   }
 }else if(style==1.){
   float powder=texture2D(grain,p/11.).b;
   albedo=vec3(.943,.97,1.)*(.96+powder*.064);
 }else if(style==2.){
   albedo=mix(vec3(.23,.18,.15),vec3(.86,.917,.96),1.-smoothstep(.18,.29,p.y));
 }else if(style==3.){
   albedo=vec3(.29,.25,.23);
 }else if(style==10.){
   // A high shelter has one inhabited floor over a stone foundation.
   vec2 courses=p*vec2(1.3,3.8);
   courses.x+=.43*floor(courses.y);
   float stone=.88+.16*hash(floor(courses))-.18*step(.91,max(fract(courses.x),fract(courses.y)));
   albedo=vec3(.39,.36,.33)*stone;
   if(p.y>0.){
    float seam=smoothstep(.35,.47,abs(fract(p.x*4.)-.5));
    albedo=vec3(.42,.28,.19)*(.88+.21*texture2D(grain,p/6.).b-.26*seam);
    // Timber shutters, a mullion and a snow-covered sill.
    vec2 cell=vec2((fract(p.x/2.5)-.5)*2.5,p.y-1.36);
    albedo=mix(albedo,vec3(.56,.17,.095),rect(vec2(abs(cell.x)-.72,cell.y),vec2(.16,.55),aa));
    albedo=mix(albedo,vec3(.84,.78,.68),rect(cell,vec2(.55,.53),aa));
    albedo=mix(albedo,vec3(.18,.29,.37),rect(cell,vec2(.46,.43),aa));
    albedo=mix(albedo,vec3(.77,.79,.78),rect(cell,vec2(.03,.46),aa));
    albedo=mix(albedo,vec3(.91,.95,.98),rect(cell+vec2(0.,.51),vec2(.6,.063),aa));
   }
 }else if(style>=6.){
   albedo=style==6.?vec3(.226,.246,.254):style==7.?vec3(.71,.23,.093):style==8.?vec3(.76,.8,.81):vec3(.14,.28,.35);
 }else{
   bool lift=style==4.,hut=style==5.;
   bool hotel=all(lessThan(abs(world.xz-vec2(3408.,-4607.)),vec2(13.,17.)));
   vec3 timber=mix(vec3(.25,.135,.077),vec3(.59,.359,.213),r);
   vec3 plaster=mix(vec3(.71,.67,.59),vec3(.92,.887,.80),r);
   if(lift)timber=vec3(.405,.389,.362);
   if(lift&&world.y<2600.)timber=vec3(.545,.431,.304);
   if(hut)timber=vec3(.36,.31,.267);
   float lower=(lift||hut)?0.:mix(smoothstep(3.+r*3.,3.1+r*3.,p.y),r>.52?1.:0.,step(.54,fract(r*47.)));
   if(r<.14&&!hut&&!lift)plaster=vec3(.765,.593,.475);
   if(lift && p.y>7.)timber=vec3(.255,.235,.22);
   albedo=mix(timber,plaster,lower);
   if(d<700.){
     float dust=texture2D(grain,p*vec2(.14,.64)).b;
     float slat=lift||hut?p.x*2.7:p.y*5.;
     float line=smoothstep(.35,.47,abs(fract(slat)-.5));
     albedo*=(.87+.22*dust-.27*line*(1.-lower)*(1.-smoothstep(.012,.19,aa)));
     if((hut && p.y>6.)||(lift&&p.y>9.)){
       vec2 course=p*vec2(1.7,3.8);
       course.x+=.43*floor(course.y);
       albedo=vec3(.42,.397,.38)*(.87+.22*hash(floor(course))-.26*step(.91,max(fract(course.x),fract(course.y))));
     }
   }
   if(hotel){
     vec2 granite=p*vec2(1.75,3.5);
     granite.x+=.45*floor(granite.y);
     albedo=vec3(.59,.536,.494)*(.85+.26*hash(floor(granite))+.12*texture2D(grain,p/9.).b);
   }
   vec2 panel=hotel?vec2(2.94,3.31):lift?vec2(2.26,4.7):hut?vec2(2.16,2.95):vec2(2.35+r*1.6,2.88+fract(72.*r)*.64);
   vec2 tile=floor(p/panel),cell=(fract(p/panel)-.5)*panel;
   vec2 halfSize=hotel?vec2(.52,.97):lift?vec2(1.,.85):hut?vec2(.57,.60):vec2(.61,.74);
   float windows=p.y>0. && (!hut||p.y<6.) && (!lift||p.y<9.)?1.-smoothstep(.43,1.9,aa):0.;
   if(windows>0.){
     float random=hash(tile+r);
     float pane=rect(cell,halfSize,aa);
     vec3 frame=lift?vec3(.13,.14,.15):mix(vec3(.84,.80,.71),vec3(.22,.15,.096),step(.51,fract(7.*r)));
     vec3 glass=vec3(.116,.191,.248)+vec3(.19,.242,.28)*random;
     float warm=${lampTime}*step(.64,random);
     glass=mix(glass,vec3(1.,.65,.27),warm);
     if(!lift && (!hut||p.y<6.)){
       vec2 shutters=vec2(abs(cell.x)-.927,cell.y);
       vec3 finish=hut?vec3(.57,.131,.054):r<.54?vec3(.33,.145,.09):vec3(.092,.226,.194);
       if(hotel){
         shutters=vec2(abs(cell.x)-.836,cell.y);
         finish=mix(vec3(.59,.091,.045),vec3(.94,.92,.876),step(.74,abs(shutters.y)));
       }
       if(hotel||hut||r>.3)albedo=mix(albedo,finish,rect(shutters,hotel?vec2(.21,1.):vec2(.186,.76),aa)*windows);
     }
     albedo=mix(albedo,frame,windows*rect(cell,halfSize+.076,aa));
     albedo=mix(albedo,glass,windows*pane);
     glow=vec3(.77,.42,.13)*warm*pane*windows;
     float trim=rect(cell,vec2(.026,halfSize.y),aa);
     albedo=mix(albedo,frame,trim*windows);
     albedo=mix(albedo,vec3(.91,.967,1.),rect(cell-vec2(0.,halfSize.y+.05),vec2(halfSize.x+.142,.069),aa)*windows);
   }
   if(!lift && !hut && !hotel && r>.44 && p.y>1.){
    float rail=smoothstep(.08,.14,fract(p.x*5.))*(1.-smoothstep(.19,.28,fract(p.x*5.)));
    float band=rect(vec2(0.,cell.y-.54),vec2(1.,.51),aa);
    float slat=rect(vec2(0.,cell.y-.12),vec2(1.,.056),aa);
    float ledge=rect(vec2(0.,cell.y-1.),vec2(1.,.082),aa);
    albedo=mix(albedo,vec3(.26,.168,.115),max(max(rail*band*(1.-smoothstep(.03,.17,aa)),slat),ledge)*windows);
   }
   albedo*=mix(.53,1.,smoothstep(.08,.81,p.y));
 }
 vec3 light=mix(vec3(.54,.668,.82),vec3(.338,.405,.578),mode.z)*(.83+.17*n.y)+mix(vec3(.73,.531,.355),vec3(1.14,.536,.32),mode.z)*direct;
 vec3 c=albedo*light*(.81+.19*visibilitySun)+glow;
 c=mix(c,mix(vec3(.65,.8,.92),vec3(.55,.48,.59),mode.z),min(.32,d*.000072));
 // Alpha marks light of its own, which the night leaves alone.
 gl_FragColor=vec4(c,1.-(1.-${sunUp})*clamp(1.6*dot(glow,vec3(.4)),0.,1.));
}`

// Architectural details are illustrative. Site locations and exterior
// envelopes come from the BD TOPO polygons and the IGN elevation grids.
function landmarks(scene,mat) {
 const shapes=[]
 function beam(a,b,w,m){
  const A=new T.Vector3(...a),B=new T.Vector3(...b),dir=B.clone().sub(A)
  const g=new T.BoxGeometry(w,dir.length(),w).toNonIndexed()
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()))
  g.translate(...A.lerp(B,.5).toArray());append(g,m)
 }
 function block(x,y,z,w,h,d,m,rot=0){
  const g=new T.BoxGeometry(w,h,d).toNonIndexed()
  g.rotateY(rot);g.translate(x,y,z);append(g,m)
 }
 function append(g,m){
  const p=g.attributes.position
  const attr=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){
   p.setXYZ(i,p.getX(i)*4,p.getY(i)*6,p.getZ(i)*4)
   attr[3*i+2]=m*256+51
  }
  g.setAttribute('surface',new T.BufferAttribute(attr,3));shapes.push(g)
 }
 function rail(a,b){
  const n=Math.ceil(Math.hypot(a[0]-b[0],a[2]-b[2])/2.3)
  for(let j=0;j<=n;j++){
   const p=a.map((v,k)=>v+(b[k]-v)*j/n)
   beam(p,[p[0],p[1]+1.08,p[2]],.075,6)
  }
  for(const h of [.48,1.07])beam([a[0],a[1]+h,a[2]],[b[0],b[1]+h,b[2]],.064,6)
 }
 // Grands Mulets balcony and outcrop braces
 const hut=(x,y,z)=>[-563.1+.914*x-.406*z,y,3020.6+.406*x+.914*z]
 block(-563.1,3039.2,3020.6,7.8,14.4,19.5,3,-.418)
 for(let s of [-1,1]){
  const a=hut(4.95*s,3049.35,0)
  block(...a,1.95,.26,19.5,6,-.418)
  rail(hut(5.85*s,3049.45,-9.6),hut(5.85*s,3049.45,9.6))
  for(let i=-9;i<10;i+=3)beam(hut(4*s,3047.7,i),hut(5.7*s,3049.35,i),.14,6)
 }
 const mesh=new T.Mesh(mergeGeometries(shapes),mat)
 mesh.frustumCulled=false;mesh.layers.enable(1);scene.add(mesh)
}

// Each façade and its roof share a building seed. Share the roof envelopes
// with the ride cameras so they clear the town buildings as well as the trees.
export function buildings(vertices){
 const shells=[]
 eachBuilding(vertices,(a,b)=>{
  let x=Infinity,z=x,X=-x,Z=X,top=-Infinity
  for(let i=a;i<b;i+=6){
   x=Math.min(x,vertices[i]);X=Math.max(X,vertices[i]);z=Math.min(z,vertices[i+2]);Z=Math.max(Z,vertices[i+2])
   top=Math.max(top,vertices[i+1])
  }
  if(X-x<247&&Z-z<247)shells.push({x:(x+X)/8,z:(z+Z)/8,w:(X-x)/8,d:(Z-z)/8,top:top/6,a,b})
 })
 return shells
}
export function stationModel(obj,paths){
 for(const lift of paths){
  // The 3S also clears the shell of the old summit station beside it.
  const radius=lift.tri?48:lift.big||lift.gondola?16:lift.seat?12:lift.rail?7:4
  for(const at of [0,-1]){
   const [x,y,z]=lift.pts.at(at)
   if(obj.top<y-8)continue
   if(Math.hypot(x-obj.x,z-obj.z)<=radius)return true
   // Some survey footprints include the workshop as well as a chairlift
   // terminal. Their centres miss the radius even though the station
   // anchor sits inside the original building (Index and Col Cornu).
   if(lift.seat&&Math.abs(x-obj.x)<obj.w&&Math.abs(z-obj.z)<obj.d)return true
  }
 }
 return false
}
// Two mapped roofs on the Abri Simond shoulder. The survey stores V
// down from the eaves, including several metres of buried wall. Move
// each roof and its gables together, keeping the original footprint.
export function ridgeShelters(vertices,shells,ground){
 const taken=new Set()
 for(const shell of shells){
  const {a,b,x,z,top}=shell
  if(top<3500||Math.hypot(x-1220,z-2002)>16)continue
  let eave=Infinity,high=-Infinity,scale=1
  const footing=new Map(),key=i=>vertices[i]*65536+vertices[i+2]
  // Each pair of wall triangles starts with its two upper corners.
  // Sample the intervening snow too, so no gap opens under a long wall.
  for(let i=a;i<b&&vertices[i+5]>>8===0;i+=36){
   const j=i+6,X=vertices[i]/4,Z=vertices[i+2]/4
   const dx=vertices[j]/4-X,dz=vertices[j+2]/4-Z
   const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)*4))
   // Fit whole windows to each face, including split gable ends.
   if(vertices[i+3]===0){
    let end=i+36
    while(end<b&&vertices[end+5]>>8===0&&vertices[end+3]>0)end+=36
    const width=vertices[end-36+6+3]
    scale=20*Math.max(1,Math.round(width/20))/Math.max(width,1)
   }
   for(let v=i;v<i+36;v+=6)vertices[v+3]=Math.round(vertices[v+3]*scale)
   eave=Math.min(eave,vertices[i+1],vertices[j+1])
   let low=Infinity
   for(let k=0;k<=n;k++){
    const y=ground(X+dx*k/n,Z+dz*k/n)
    low=Math.min(low,y);high=Math.max(high,y)
   }
   for(const at of [i,j])footing.set(key(at),Math.min(footing.get(key(at))??Infinity,Math.floor((low-1)*6)))
  }
  if(!Number.isFinite(eave))continue
  // 17 sixths of a metre from the level floor to the eaves.
  const floor=Math.round(high*6),shift=floor+17-eave
  shell.top+=shift/6
  taken.add(a)
  for(let i=a;i<b;i+=6){
   vertices[i+1]+=shift
   if(vertices[i+5]>>8!==0)continue
   if(vertices[i+4]>0)vertices[i+1]=footing.get(key(i))
   vertices[i+4]=Math.round((vertices[i+1]-floor)*8/6)
   vertices[i+5]=10*256+(vertices[i+5]&255)
  }
 }
 return taken
}
export function structures(scene,camera,uniforms,buf,cells,extra,shells,ground) {
 const vertices=new Int16Array(buf)
 // The Montenvers hotel keeps its own granite front.
 const real=layFronts(vertices,ground)
 const shelters=ridgeShelters(vertices,shells,ground)
 dress(vertices,o=>shelters.has(o.a)||real.taken.has(o.a)||Math.abs(o.x-3408)<13&&Math.abs(o.z+4607)<17)
 const stream=new T.InterleavedBuffer(vertices,6)
 // Restore the original buildings when the detailed station is evicted.
 let signature='',removed=[]
 function stations(areas){
  const visible=areas.filter(s=>s.data&&s.amount>.60)
  const next=visible.map(s=>s.key).join()
  if(next===signature)return
  signature=next
  stream.clearUpdateRanges()
  for(const [a,src] of removed){
   vertices.set(src,a);stream.addUpdateRange(a,src.length)
  }
  removed=[]
  for(const s of visible){
   if(!s.hiddenBuildings)s.hiddenBuildings=shells.filter(obj=>stationModel(obj,s.scene.paths))
   for(const {a,b} of s.hiddenBuildings){
    if(vertices[a+1]===0)continue
    removed.push([a,vertices.slice(a,b)])
    for(let i=a+1;i<b;i+=6)vertices[i]=0
    stream.addUpdateRange(a,b-a)
   }
  }
  if(stream.updateRanges.length)stream.needsUpdate=true
 }
 const {data,width,height}=frontTable(real.pitches)
 const table=new T.DataTexture(data,width,height,T.RGBAFormat,T.FloatType);table.needsUpdate=true
 const signs=new T.CanvasTexture(drawSigns(document.createElement('canvas')));signs.flipY=false;signs.anisotropy=8
 const mat=new T.ShaderMaterial({uniforms:{...extra,frontTable:{value:table},signs:{value:signs},mode:uniforms.mode,sunMap:uniforms.sunMap,grain:uniforms.grain},vertexShader:villageVertex,fragmentShader:fragment,side:T.DoubleSide})
 const parts=cells.map(([x,z,lo,hi,first,n])=>{
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.InterleavedBufferAttribute(stream,3,0))
  g.setAttribute('surface',new T.InterleavedBufferAttribute(stream,3,3))
  g.setDrawRange(first,n)
  const box=new T.Box3(new T.Vector3(x-304,lo-1,z-304),new T.Vector3(x+304,hi+1,z+304))
  g.boundingSphere=box.getBoundingSphere(new T.Sphere())
  const m=new T.Mesh(g,mat);m.frustumCulled=false;m.layers.enable(1);scene.add(m)
  return {m,box}
 })
 landmarks(scene,mat)
 const extras=new T.BufferGeometry()
 extras.setAttribute('position',new T.BufferAttribute(real.position,3))
 extras.setAttribute('surface',new T.BufferAttribute(real.surface,3))
 const fittings=new T.Mesh(extras,mat);fittings.frustumCulled=false;fittings.layers.enable(1);scene.add(fittings)
 const centre=new T.Vector3(-250,1050,-3150)
 return (frustum,areas)=>{
  stations(areas)
  // Railings are thinner than a pixel from the far side of the valley.
  fittings.visible=camera.position.distanceTo(centre)<2600
  for(const {m,box} of parts)m.visible=box.distanceToPoint(camera.position)<4350&&(frustum.intersectsBox(box)||box.distanceToPoint(camera.position)<430)
 }
}
