import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {decalUV} from './livery.js'
import {approach} from './terminals.js'
import {carrier} from './carriers.js'
import {buttonModel,buttonStation} from './buttonModels.js'
import {chairStation,chairVehicle} from './chairs.js'
import {wheelOffset} from './sheaves.js'
import {montetsShape} from './montets.js'

// Local coordinates are metres, measured down from the grip. A model is
// indexed once and shared by every carrier of that type. No external models.
const steel=0x637585,light=0xb6c4ca,night=0x192934,rubber=0x12202b,glass=0x1d3c51,
 white=0xeaf0f4,red=0xd72e24,wood=0x8e5736,yellow=0xffac20,foot=0x83827e
const box=new T.BoxGeometry(1,1,1),round=new T.CylinderGeometry(.5,.5,1,12)
const plane=new T.PlaneGeometry(1,1)
const ball=new T.SphereGeometry(.5,10,7)
const unit=new T.Vector3(0,1,0)
const models=new Map()
function rig() {
 const pos=[],rgb=[],norm=[],idx=[],surface=[]
 let tilt=null
 function add(primitive,c,x,y,z,w,h,d,rot,shine=0,uv=null){
  const n=pos.length/3,att=primitive.attributes,k=new T.Vector3()
  const a=new T.Quaternion()
  if(rot?.isQuaternion)a.copy(rot)
  else if(rot)a.setFromEuler(new T.Euler(...rot))
  const transform=new T.Matrix4().compose(new T.Vector3(x,y,z),a,new T.Vector3(w,h,d))
  for(let i=0;i<att.position.count;i++){
   k.fromBufferAttribute(att.position,i).applyMatrix4(transform);pos.push(k.x,k.y,k.z)
   surface.push(uv?uv[0]+uv[2]*(.005+.99*att.uv.getX(i)):0,
     uv?uv[1]+uv[3]*(.012+.976*att.uv.getY(i)):0,tilt??(k.y>-.305?1:0))
   k.fromBufferAttribute(att.normal,i);k.set(k.x/w,k.y/h,k.z/d).normalize().applyQuaternion(a);norm.push(k.x,k.y,k.z)
   rgb.push((c>>16)/255,((c>>8)&255)/255,(c&255)/255,shine|| (c===glass?1:0))
  }
  if(primitive.index)for(const i of primitive.index.array)idx.push(i+n)
  else for(let i=0;i<att.position.count;i++)idx.push(i+n)
 }
 function transfer(key,x,y,z,w,h,yaw=0,slope=0){
  const rot=new T.Quaternion().setFromEuler(new T.Euler(slope,yaw,0,'YXZ'))
  add(plane,white,x,y,z,w,h,1,rot,2,decalUV(key))
 }
 function swivel(on){tilt=+on}
 function oval(...args){add(ball,...args)}
 function block(...args){add(box,...args)}
 function roundBox(c,x,y,z,w,h,d,r,detail=2,shine=0){
  const g=new RoundedBoxGeometry(w,h,d,detail,r)
  add(g,c,x,y,z,1,1,1,null,shine)
  g.dispose()
 }
 function tube(...args){add(round,...args)}
 function rod(c,a,b,width){
  const d=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)),l=d.length()
  if(l<.001)return
  block(c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,width,l,width,new T.Quaternion().setFromUnitVectors(unit,d.normalize()))
 }
 // Rounded shell through horizontal rings [y,width,depth,radius]. With posts,
 // only its corners are drawn, so windows can sit between them.
 function loft(c,rings,shine=0,posts=0,K=5){
  const outline=([y,w,d,r,x=0,z=0])=>{
   const p=[]
   for(let q=0;q<4;q++){
    const X=x+[1,-1,-1,1][q]*(w/2-r),Z=z+[1,1,-1,-1][q]*(d/2-r),from=q*Math.PI/2
    if(posts)p.push([X+Math.cos(from)*r+Math.sin(from)*posts,y,Z+Math.sin(from)*r-Math.cos(from)*posts])
    for(let k=0;k<=K;k++){const a=from+k/K*Math.PI/2;p.push([X+Math.cos(a)*r,y,Z+Math.sin(a)*r])}
    if(posts){const e=from+Math.PI/2;p.push([X+Math.cos(e)*r-Math.sin(e)*posts,y,Z+Math.sin(e)*r+Math.cos(e)*posts])}
   }
   return p
  }
  const all=rings.map(outline),n=all[0].length,span=n/4,at=[],ix=[]
  for(const p of all.flat())at.push(...p)
  for(let j=0;j<all.length-1;j++)for(let k=0;k<n;k++){
   if(posts&&k%span===span-1)continue
   const a=j*n+k,b=j*n+(k+1)%n;ix.push(a,a+n,b,b,a+n,b+n)
  }
  if(!posts)for(const [j,flip] of [[0,0],[all.length-1,1]]){
   const m=at.length/3
   for(const p of all[j])at.push(...p)
   for(let k=1;k<n-1;k++)flip?ix.push(m,m+k+1,m+k):ix.push(m,m+k,m+k+1)
  }
  mesh(c,at,ix,shine)
 }
 function mesh(c,at,ix,shine=0,flat=false){
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(at,3));g.setIndex(ix)
  if(flat)g=g.toNonIndexed()
  g.computeVertexNormals();add(g,c,0,0,0,1,1,1,null,shine);g.dispose()
 }
 // Convex or arched outline in x and y, drawn out along z.
 function prism(c,pts,z,depth,shine=0){
  const s=new T.Shape(pts.map(p=>new T.Vector2(...p))),g=new T.ExtrudeGeometry(s,{depth,bevelEnabled:false})
  add(g,c,0,0,z,1,1,1,null,shine);g.dispose()
 }
 // Eight corners: the near ring, then the far ring, both anticlockwise from +z.
 function hexa(c,p,shine=0){
  const ix=[];for(const [a,b,d,e] of [[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,6,7],[4,5,1,0]])ix.push(a,b,d,a,d,e)
  mesh(c,p.flat(),ix,shine,true)
 }
 function build(){
  const g=new T.BufferGeometry()
  for(const [name,v,n] of [['position',pos,3],['normal',norm,3],['tint',rgb,4],['surface',surface,3]])g.setAttribute(name,new T.Float32BufferAttribute(v,n))
  g.setIndex(idx);return g
 }
 return {swivel,transfer,oval,block,tube,rod,roundBox,loft,mesh,prism,hexa,build}
}
export function shape(name){
 if(models.has(name))return models.get(name)
 const tools=rig()
 drawLiftModel(name,tools)
 const g=tools.build();models.set(name,g)
 return g
}
// The terminal collision pass supplies a lightweight structural drawing
// kit here, so its posts and walls have exactly the dimensions on screen.
export function drawLiftModel(name,tools){
 const [part,type,version,level]=name.split(':')
 const {block:b,tube:t,rod:r,roundBox:soft}=tools,signs=[-1,1],fine=level==='1',big=type==='cable_car',gondola=type==='gondola',seat=type==='chair_lift'
 const accent=version==='gold'?yellow:version==='blue'||version==='joran'?0x29618a:version==='black'?0x344452:red
 if(part==='car'&&carrier(tools,version,level)||montetsShape(part,type,version,level,tools))return
 if(part==='button')buttonModel(tools,type,fine)
 else if(part==='chair')chairStation(tools,type,version==='top',fine)
 else if(part==='base'||part==='top')approach(tools,type,version,part==='top',fine)
 else if(part==='car'){
  if(seat)chairVehicle(tools,version,fine)
  else{
   b(steel,0,-.18,0,.115,.22,.33)
   r(night,[0,-.2,0],[0,-2.75,-.53],.046)
   t(red,0,-2.77,-.53,.32,.063,.32)
  }
 }else if(part==='rocker'){
  // One two-wheel rocker. Its local origin is on the cable between
  // wheel centres. Both faces are visible from the sides of the line.
  const roll=[0,0,Math.PI*.5]
  for(const s of signs){
   const z=s*wheelOffset(3)
   t(rubber,0,-.213,z,.38,.119,.38,roll)
   t(steel,0,-.213,z,.313,.13,.313,roll)
   t(light,0,-.213,z,.255,.143,.255,roll)
   t(night,0,-.213,z,.18,.146,.18,roll)
   t(steel,0,-.213,z,.111,.215,.111,roll)
   t(light,0,-.213,z,.065,.247,.065,roll)
   b(steel,s*.094,-.27,0,.026,.13,.512)
   b(light,s*.094,-.34,0,.049,.021,.496)
  }
  t(steel,0,-.309,0,.107,.301,.107,roll)
  t(yellow,0,-.309,0,.057,.31,.057,roll)
 }else if(part==='head'){
  const w=big?4.25:gondola?3.05:seat?2.85:1.22
  b(steel,0,-.51,0,seat?2*w-.43:2*w+.73,.35,.64)
  for(const s of signs){
   r(steel,[0,-1.86,0],[s*w*.83,-.53,0],.168)
   if(!seat||!fine)b(night,s*w,-.24,0,.195,.18,seat||gondola||big?2.82:1.1)
   if(fine){
    if(seat)b(steel,s*(w-.211),-.435,0,.125,.255,.32)
    else for(let j=0;j<(big||gondola?6:2);j++){
     const z=.435*(j-(big||gondola?2.5:.5))
     t(night,s*w,-.19,z,.38,.16,.38,[0,0,Math.PI*.5])
     t(light,s*w,-.19,z,.26,.18,.26,[0,0,Math.PI*.5])
    }
    b(light,s*w*.67,-.23,0,.58,.066,2.88)
    for(let j of [-1,0,1])b(light,s*w*.58,.22,j*1.35,.044,.91,.044)
    b(light,s*w*.58,.664,0,.042,.042,2.76)
   }
  }
  if(fine&&w>2){
   for(const s of signs)b(light,s*.49,.3,0,.068,1.56,.075)
   b(light,0,1.05,0,1.09,.067,.067);b(yellow,0,-.5,-.34,.4,.21,.045)
  }
 }else if(part==='station'){
  if(type==='inclined_lift'){
   // A through slot between the platforms leaves the tracks and the
   // undercarriage entirely visible. The track is higher at the uphill stop.
   const upper=version==='upper',deck=upper?-.112:1.602,roof=upper?deck:deck+1.6
   b(foot,0,deck-2.95,-1.82,6.53,5.6,3.01)
   b(night,0,deck-.13,-1.84,6.66,.25,3.31)
   b(steel,0,deck+.022,-1.84,6.69,.06,3.33)
   b(glass,0,deck+1.49,-2.91,6.39,2.95,.16)
   for(let j=-3;j<=3;j++)b(light,j*1.04,deck+1.5,-2.805,.071,3,.076)
   for(const a of signs){
    // Ribbed steel platform lip, buffer and a small heated waiting bay.
    b(steel,a*2.365,deck-.155,1.56,1.97,.30,3.65)
    b(foot,a*2.45,deck-3,2.64,.71,5.65,.77)
    b(night,a*2.45,deck-.435,1.47,.36,.45,3.88)
    b(yellow,a*1.48,deck+.016,1.54,.122,.043,3.63)
    b(night,a*.84,-.035,-.054,.45,.4,.38)
    b(red,a*.84,.20,-.062,.45,.29,.26)
    for(let i=0;i<15;i++)b(light,a*2.414,deck+.011,-.1+i*.24,1.71,.025,.039)
    for(let j=0;j<4;j++)b(steel,a*3.23,deck+.565,-.32+1.22*j,.066,1.15,.064)
    for(const dy of [.45,1.1]){
     b(light,a*3.23,deck+dy,1.51,.06,.065,3.77)
     b(light,a*2.38,deck+dy,3.32,1.78,.065,.065)
    }
    b(steel,a*1.51,deck+.55,3.32,.08,1.1,.08)
    for(const z of [-2.95,-.23,2.99]){
     b(night,a*2.96,(deck+roof)/2+1.5,z,.18,3.12+roof-deck,.19)
     b(light,a*2.865,(deck+roof)/2+1.5,z,.052,3.12+roof-deck,.215)
     b(red,a*2.96,deck+.86,z,.21,.23,.227)
     r(steel,[a*2.96,roof+2.28,z],[a*2.32,roof+3,z],.085)
    }
    for(let j=0;j<9;j++)b(j%2?wood:0x9a6544,a*3.05,deck+.16+.302*j,-1.68,.22,.266,2.69)
    b(rubber,a*2.14,deck+2.983,0,.29,.106,6.73)
    b(0xfaf1d9,a*2.14,deck+2.92,1.36,.171,.071,2.23)
    b(steel,a*2.28,deck+1.04,-.04,.245,2.09,.24)
    b(0xfbaf20,a*2.28,deck+1.28,.081,.255,.46,.165)
    b(night,a*2.28,deck+1.30,.172,.181,.225,.02)
   }
   b(steel,0,roof+3.15,.07,6.99,.29,7.19)
   b(0x263e50,0,roof+3.43,.07,7.13,.37,7.28)
   b(red,0,roof+3.22,.07,7.17,.071,7.33)
   b(white,0,roof+3.73,.07,7.32,.255,7.39)
   tools.transfer(upper?'funiTop':'funiBase',0,roof+3.424,3.757,4.52,.47)
   // Offload steps along the side, with a returned guardrail.
   for(let j=0;j<20;j++){
    const z=2.93-.29*j
    b(steel,4.01,deck-.18-j*.198,z,1.34,.14,.322)
    if(j%4===0)b(light,4.65,deck+.36-j*.198,z,.062,1.18,.062)
   }
   r(light,[4.65,deck+.96,2.96],[4.65,deck-2.81,-2.59],.089)
   for(const x of [3.53,4.51])r(night,[x,deck-.35,2.98],[x,deck-4.11,-2.55],.158)
  }else if(type==='rope_tow'){
   b(steel,0,-.8,0,.3,2.28,.32)
   t(night,0,0,0,1.14,.12,1.14)
   b(red,0,-.8,0,.61,.85,.67)
  }else if(type==='magic_carpet'){
   b(steel,0,.4,0,2.05,.82,1.12);b(red,0,.88,0,2.06,.16,1.15)
  }else if(type==='platter'||type==='drag_lift'){
   buttonStation(tools,version==='base',fine)
  }else throw Error('Unsupported generic terminal '+name)
 }else if(part==='chalet'){
  // The survey stores the long axis in X. Close the gable ends and keep
  // the roofline identical across the near/far switch. A broad hip, a
  // steep gable and a short clipped ridge give different snow profiles.
  const hip=[0,.29,.12][version],peak=[1.035,.967,1.008][version]
  b(foot,0,-.04,0,1,1.62,1,null,.01)
  b(wood,0,.743,0,1.013,.064,1.015,null,.03)
  const ridge=.54-hip
  for(const s of signs){
   const u=s*.54
   if(!hip)tools.mesh(wood,[u,.777,-.54,u,.777,.54,u,peak,0],s>0?[0,2,1]:[0,1,2],.03)
   b(wood,u,.75,0,.019,.056,1.08,null,.03)
   const z=s*.54
   tools.mesh(white,[-.54,.777,z,.54,.777,z,ridge,peak,0,-ridge,peak,0],
    s>0?[0,1,2,0,2,3]:[0,2,1,0,3,2],.02,true)
   if(hip)tools.mesh(white,[s*.54,.777,-.54,s*.54,.777,.54,s*ridge,peak,0],
    s>0?[0,2,1]:[0,1,2],.02,true)
   b(wood,0,.75,z,1.08,.056,.019,null,.03)
   if(fine){
    for(const x of [-.44,-.22,0,.22,.44])b(wood,x,.702,z*.941,.017,.065,.063,null,.03)
    b(wood,s*.49,.395,.497,.022,.7,.021,null,.03)
   }
  }
  if(fine){
   const x=version==='1'?-.17:.25
   b(foot,x,.962,-.16,.058,.27,.078)
   b(white,x,1.102,-.16,.075,.025,.095)
   if(version==='2'){
    b(wood,0,.41,.526,.79,.029,.094,null,.03)
    for(let i=-6;i<=6;i++)b(wood,i*.062,.475,.568,.009,.112,.009,null,.03)
    b(wood,0,.53,.568,.795,.017,.014,null,.03)
    b(white,0,.547,.568,.795,.017,.014)
   }
  }
 }else if(part==='pole'){
  const color=[0x087d46,0x1069bd,0xec3127,0x1c2837][Number(version)]
  b(color,0,.54,0,.059,2.59,.059)
  b(0xff9c18,0,1.48,0,.067,.45,.067)
  t(white,0,1.84,0,.38,.06,.38,[Math.PI*.5,0,0])
  t(color,0,1.84,0,.33,.079,.33,[Math.PI*.5,0,0])
 }else if(part==='gun'){
  b(0x224363,0,.36,0,1.34,.86,1.76)
  for(const s of signs)b(steel,s*.58,1.12,0,.11,1.68,.22)
  t(yellow,0,1.94,0,1.27,1.7,1.27,[1.17,0,0])
  for(const s of signs)t(night,0,1.94+.34*s,.78*s,1.34,.15,1.34,[1.17,0,0])
  t(steel,0,2.34,.935,.51,.28,.51,[1.17,0,0])
 }else if(part==='net'){
  for(let i=0;i<7;i++)b(0xe14528,0,i*.16-.48,0,.022,.056,1)
  for(let i=0;i<14;i++)b(0xd7351f,0,0,i/14-.5,.024,1.07,.009)
 }else if(part==='tube')t(white,0,0,0,1,1,1)
 else b(white,0,0,0,1,1,1)
}
