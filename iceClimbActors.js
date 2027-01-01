import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {v,group,mesh} from './rescueModel.js'
import {kit} from './rescueCast.js'
import {skierKit} from './skier.js'
import {anchor,redirect,belayBase,pickOffset,ropePath} from './iceClimbMotion.js'

const {sin,cos,PI}=Math,{smoothstep:S}=T.MathUtils
const black=0x172433,rubber=0x101d29,slate=0x364558,amber=0xf5a323,silver=0xcedade,brass=0xcbbb89,red=0xe65521
const axes=v(0,1,0),around=v(1,0,0)

// Bake rigid assemblies by finish instead of drawing each fastener, tooth
// and webbing loop separately. Only the glove, elbow and boot articulate.
function assembly(parent){
 const sets=[[],[]]
 function add(shape,tint,x,y,z,rotation,metal=false){
  const rgb=new T.Color(tint),c=new Float32Array(shape.attributes.position.count*3)
  for(let i=0;i<c.length;i+=3)rgb.toArray(c,i)
  shape.deleteAttribute('uv').setAttribute('color',new T.BufferAttribute(c,3))
  if(rotation)shape.applyQuaternion(rotation.isQuaternion?rotation:new T.Quaternion().setFromEuler(new T.Euler(...rotation)))
  shape.translate(x,y,z)
  sets[Number(metal)].push(shape.index?shape.toNonIndexed():shape)
 }
 function box(tint,x,y,z,w,h,d,r=0,q,metal=false){
  add(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),tint,x,y,z,q,metal)
 }
 function oval(tint,x,y,z,w,h,d,q){
  add(new T.SphereGeometry(1,18,12).scale(w,h,d),tint,x,y,z,q)
 }
 function bar(tint,a,b,r,end=r,metal=false){
  const delta=v(...b).sub(v(...a)),mid=v(...a).addScaledVector(delta,.5)
  add(new T.CylinderGeometry(end,r,delta.length(),9),tint,mid.x,mid.y,mid.z,new T.Quaternion().setFromUnitVectors(axes,delta.normalize()),metal)
 }
 function tube(tint,points,r,metal=false){
  add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>v(...p))),points.length*3,r,7),tint,0,0,0,null,metal)
 }
 function finish(){
  sets.forEach((g,i)=>{
   if(g.length)mesh(parent,mergeGeometries(g),new T.MeshStandardMaterial({vertexColors:true,metalness:i?.44:.015,roughness:i?.27:.71}))
  })
 }
 return {add,box,oval,bar,tube,finish}
}
function tool(parent){
 const {add,bar,tube,box,finish}=assembly(parent)
 // Serrations on the inside of a curved, tapered pick. Its last tooth
 // reaches the same point used for the moving hand and ice fracture.
 const outline=new T.Shape()
 outline.moveTo(-.081,.472);outline.lineTo(.033,.472)
 outline.quadraticCurveTo(.144,.465,pickOffset.z,pickOffset.y)
 outline.lineTo(.168,.407)
 for(let i=0;i<8;i++){
  const z=.167-.011*i,y=.409+.037*(1-(1-i/9)**2)
  outline.lineTo(z,y);outline.lineTo(z-.004,y-.006);outline.lineTo(z-.009,y)
 }
 outline.lineTo(.02,.441);outline.lineTo(-.081,.446);outline.closePath()
 add(new T.ExtrudeGeometry(outline,{depth:.006,bevelEnabled:false,curveSegments:9}),silver,.003,0,0,[0,-PI/2,0],true)
 box(slate,0,.457,-.074,.042,.042,.029,.005,null,true)
 tube(amber,[[0,.079,.001],[0,.145,-.013],[0,.279,-.048],[0,.386,-.042],[0,.452,-.008]],.014,true)
 tube(rubber,[[0,-.074,.003],[0,.061,.001],[0,.152,-.019],[0,.197,-.03]],.018)
 tube(black,[[0,.389,-.04],[0,.431,-.021],[0,.453,0],[0,.455,.027]],.022,true)
 for(const y of [-.066,.077]){
  box(black,0,y,.009,.038,.019,.071,.008,[.21,0,0])
  box(amber,0,y+.004,.038,.034,.014,.019,.005)
 }
 for(let i=0;i<5;i++)bar(slate,[0,.09+.013*i,-.002-.003*i],[0,.093+.013*i,-.002-.003*i],.019)
 for(const z of [-.019,.014])bar(silver,[-.024,.452,z],[.024,.452,z],.005,.005,true)
 for(const x of [-.014,.014])bar(silver,[x,.237,-.038],[x,.301,-.05],.0018,.0018,true)
 finish()
}
function mountaineeringBoot(parent,s){
 const {box,bar,oval,tube,finish}=assembly(parent)
 // Rigid heel welt, toe bail, double front points and folded steel side
 // rails. Coordinates are relative to the embedded tips of the crampon.
 box(rubber,0,.045,-.221,.128,.047,.317,.021)
 box(amber,0,.066,-.22,.127,.013,.302,.006)
 box(black,0,.101,-.226,.125,.088,.295,.043)
 box(amber,0,.169,-.273,.139,.164,.186,.047,[.03,0,0])
 oval(slate,0,.107,-.187,.061,.058,.103)
 box(black,0,.209,-.264,.147,.058,.181,.022)
 box(0xe84a22,0,.209,-.351,.093,.017,.019,.006)
 box(silver,0,.025,-.219,.094,.009,.291,0,null,true)
 box(amber,0,.016,-.263,.084,.013,.153,.004)
 tube(silver,[[-.062,.032,-.147],[-.062,.076,-.125],[0,.091,-.083],[.062,.076,-.125],[.062,.032,-.147]],.004,true)
 for(const k of [-1,1]){
  const x=k*.044
  bar(silver,[x,.026,-.355],[x,.026,-.069],.006,.006,true)
  for(const z of [-.104,-.158,-.282,-.343])bar(silver,[x,.026,z],[x+k*.011,-.014,z+.005],.009,.0009,true)
  bar(silver,[k*.029,.024,-.128],[k*.024,0,0],.011,.001,true)
  bar(black,[k*.064,.09,-.306],[k*.071,.036,-.268],.009)
  tube(silver,[[k*.06,.023,-.309],[k*.066,.097,-.354],[k*.021,.13,-.37]],.004,true)
  for(let i=0;i<4;i++)bar(black,[k*.043,.126+.014*i,-.15-.01*i],[-k*.043,.139+.012*i,-.154-.009*i],.003)
 }
 box(black,0,.123,-.366,.063,.071,.021,.005,[-.087,0,0])
 box(red,0,.139,-.381,.046,.023,.009,.004)
 box(black,s*.069,.186,-.246,.013,.03,.077,.005)
 finish()
}
function harness(body,coat,trim,belay){
 const {oval,tube,bar,box,finish}=assembly(body)
 // The shell flares over a narrower harness. Four curved darts and a
 // dropped rear hem break the straight line between waist and shoulders.
 const rows=[[-.061,.177,.14],[-.037,.196,.152],[.01,.193,.144],[.05,.179,.139],[.116,.178,.14],[.134,.197,.152],[.155,.187,.144],[.194,.197,.153],[.223,.188,.146],[.293,.195,.148],[.387,.21,.157],[.454,.216,.147],[.502,.213,.134],[.545,.171,.124],[.56,.092,.098]]
 const n=36,g=new T.BufferGeometry(),p=[],c=[],ix=[]
 for(const [j,[y,w,d]] of rows.entries())for(let i=0;i<n;i++){
  const a=2*PI*i/n,k=j*n+i,l=j*n+(i+1)%n,wrinkle=.0038*sin(7*a+j)+.0032*cos(12*a-j*.38)
  const panel=j>11||j>9&&sin(a)<-.58
  const shade=new T.Color(panel?trim:coat).multiplyScalar((j===6?.75:1)+wrinkle*16)
  p.push((w+wrinkle)*cos(a),y+.008*cos(4*a+j*.24)+.028*sin(a)*(1-S(y,.01,.16)),(d+wrinkle)*sin(a))
  c.push(shade.r,shade.g,shade.b)
  if(j)ix.push(k-n,k,l,l,l-n,k-n)
 }
 g.setIndex(ix).setAttribute('position',new T.Float32BufferAttribute(p,3)).setAttribute('color',new T.Float32BufferAttribute(c,3))
 g.computeVertexNormals()
 mesh(body,g,new T.MeshStandardMaterial({vertexColors:true,roughness:.72,side:T.DoubleSide}))
 const hood=kit(body,'hood',null,{coat,helmet:black,pack:trim})
 hood.position.set(0,.542,-.038);hood.scale.set(1.087,1.166,1.14)
 tube(trim,[[-.128,.48,-.113],[-.091,.477,-.149],[0,.471,-.164],[.091,.477,-.149],[.128,.48,-.113]],.0033)
 box(0xe4ecdb,-.115,.414,-.135,.069,.009,.006,.003,[.016,-.41,.03])
 box(0xe4ecdb,-.137,.404,-.123,.023,.004,.006,.002,[0,-.48,.03])
 oval(trim,0,.567,-.028,.116,.067,.117)
 oval(slate,0,.57,.003,.108,.075,.104)
 tube(black,[[0,.06,.148],[0,.2,.151],[0,.34,.155],[0,.47,.147],[0,.544,.125]],.0042)
 box(silver,.006,.492,.153,.014,.027,.008,.003)
 box(black,0,.072,0,.387,.076,.305,.037)
 box(0x41586c,0,.074,0,.394,.033,.309,.016)
 box(0xcee0e3,0,.067,-.157,.056,.024,.009,.003)
 box(black,0,.064,-.164,.036,.012,.007)
 box(amber,0,.082,.161,.043,.049,.019,.005)
 tube(amber,[[0,.059,.139],[.019,.083,.194],[.005,.116,.205],[-.009,.083,.177],[0,.063,.139]],.008)
 for(const k of [-1,1]){
  tube(trim,[[k*.152,.183,-.094],[k*.154,.31,-.096],[k*.169,.45,-.092],[k*.153,.494,-.092]],.006)
  tube(black,[[k*.088,.327,.137],[k*.115,.373,.133],[k*.133,.425,.12]],.0045)
  tube(slate,[[k*.122,.095,-.14],[k*.19,.01,-.145],[k*.219,.014,-.012],[k*.188,.087,.072]],.008)
  tube(black,[[k*.123,.065,-.127],[k*.125,-.024,-.139],[k*.137,-.098,-.111]],.013)
  for(let n=0;n<3;n++){
   const y=-n*.008,z=-.124+.046*n,x=k*(.201+n*.009)
   const color=[amber,silver,0x24b8e4][n]
   tube(color,[[x,y,z],[x,y+.022,z+.018],[x,y+.022,z+.032],[x,y-.041,z+.044],[x,y-.069,z+.04],[x,y-.075,z+.014],[x,y,z]],.0048,true)
   bar(silver,[x-k*.001,y-.061,z+.009],[x,y-.016,z+.003],.0042,.0042,true)
   if(!belay&&n!==1){
    bar(silver,[x,y-.065,z+.027],[x+k*.029,y-.2,z-.007],.009,.009,true)
    box(color,x,y-.086,z+.027,.02,.025,.023,.005)
    for(let i=0;i<5;i++)bar(brass,[x+k*(.02+i*.002),y-.16-i*.009,z+.004-i*.002],[x+k*(.02+i*.002),y-.163-i*.009,z+.003-i*.002],.011,.011,true)
   }
  }
 }
 finish()
}
// One continuous padded shell per limb. The frame is built from the
// anatomical bend plane. Rings bunch inside the joint on compression.
function limb(scene,arm,coat,trim){
 const around=16,rows=26,n=around*rows,g=new T.BufferGeometry()
 const p=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage),c=[],ix=[]
 for(let j=0;j<rows;j++)for(let i=0;i<around;i++){
  const a=2*PI*i/around,k=j*around+i,l=j*around+(i+1)%around
  const outside=cos(a)<-.3
  const armColor=j>21?black:j===20||j<4||outside&&j>10&&j<14?trim:j===7&&outside?0xdcac73:coat
  const legColor=j===4||j===5?rubber:j===6?slate:j===19?0x546476:j>18?rubber:j>=10&&j<=15&&outside?0x3c5060:0x203347
  const color=arm?armColor:legColor
  const shade=new T.Color(color).multiplyScalar(.951+.114*sin(3*a+.79*j)+.089*cos(7*a)+.074*sin(5*a+2.42*j))
  c.push(shade.r,shade.g,shade.b)
  if(j)ix.push(k-around,l-around,k,k,l-around,l)
 }
 g.setIndex(ix).setAttribute('position',p).setAttribute('color',new T.Float32BufferAttribute(c,3))
 const b=mesh(scene,g,new T.MeshStandardMaterial({vertexColors:true,roughness:.76,side:T.DoubleSide}))
 b.frustumCulled=false
 const direction=v(),normal=v(),mid=v(),point=v()
 return (a,joint,end)=>{
  const u=joint.clone().sub(a).normalize(),w=end.clone().sub(joint).normalize()
  const across=u.clone().cross(w).normalize(),bend=.5*(1-u.dot(w))
  for(let j=0;j<rows;j++){
   const t=(j-1)/12
   direction.lerpVectors(u,w,S(t,.63,1.37)).normalize()
   normal.crossVectors(across,direction)
   if(t<1)mid.lerpVectors(a,joint,t)
   else mid.lerpVectors(joint,end,t-1)
   if(j===0)mid.addScaledVector(u,-.024)
   const radius=arm?
    .088-.012*S(t,0,.94)-.026*S(t,1.27,1.95)+.007*S(t,1.67,1.78):
    .111-.012*S(t,.06,.86)-.026*S(t,.95,1.53)-.022*S(t,1.61,1.89)
   for(let i=0;i<around;i++){
    const angle=i*2*PI/around,y=cos(angle),x=sin(angle)
    const crease=bend*(1-S(Math.abs(t-1),.01,.47))
    const fold=.0052*sin(4*angle+1.07*j)+.0051*cos(2*angle-2.23*j)+crease*.013*sin(2.4*j+1.6*angle)
    const r=(radius+fold)*(j===0||j===rows-1?.69:1)
    point.copy(mid).addScaledVector(normal,r*y*(1-.37*crease*Math.max(0,y)))
     .addScaledVector(across,x*r*.95)
    p.setXYZ(j*around+i,point.x,point.y,point.z)
   }
  }
  p.needsUpdate=true
  g.computeVertexNormals()
 }
}
export function climber(scene,belay=false){
 const coat=belay?0x0d8096:0xec431a,trim=belay?0x12475b:0xaf2418
 const colors={coat,helmet:belay?amber:0xe9edef,lens:belay?0x46b1eb:0xed8330,pack:black}
 const body=group(scene),head=group(scene)
 kit(head,'head',false,colors)
 harness(body,coat,trim,belay)
 const gear=[-1,1].map(s=>{
  const hand=group(scene),foot=group(scene)
  kit(hand,'hand',s,colors)
  if(!belay)tool(hand)
  mountaineeringBoot(foot,s)
  return {hand,foot,arm:limb(scene,true,coat,trim),leg:limb(scene,false)}
 })
 return pose=>{
  body.position.copy(pose.hip);body.quaternion.copy(pose.chest)
  head.position.copy(pose.headAt);head.quaternion.copy(pose.head)
  for(const [i,{shoulder,socket,hand,foot,legBend,armBend}] of pose.lifters.entries()){
   const rig=gear[i]
   rig.hand.position.copy(hand.grip);rig.hand.quaternion.copy(hand.q)
   rig.foot.position.copy(foot.tip);rig.foot.quaternion.copy(foot.q)
   const elbow=skierKit.joint(shoulder,hand.grip,.331,.346,armBend)
   const knee=skierKit.joint(socket,foot.ankle,.438,.433,legBend)
   rig.arm(shoulder,elbow,hand.grip.clone().lerp(elbow,.087))
   rig.leg(socket,knee,foot.ankle)
  }
 }
}
// A continuous rope from the climber through two links at the station,
// down through the guide hand, device and brake hand, then onto the snow.
function cord(scene,segments){
 const n=8,g=new T.BufferGeometry(),ix=[],c=[]
 const p=new T.BufferAttribute(new Float32Array(3*n*(segments+1)),3).setUsage(T.DynamicDrawUsage)
 for(let j=0;j<=segments;j++)for(let i=0;i<n;i++){
  const k=j*n+i,l=j*n+(i+1)%n
  if(j)ix.push(k-n,l-n,k,k,l-n,l)
  c.push(.046,.62+.08*sin(.9*j+i),.37)
 }
 g.setIndex(ix).setAttribute('position',p).setAttribute('color',new T.Float32BufferAttribute(c,3))
 const rope=mesh(scene,g,new T.MeshStandardMaterial({vertexColors:true,roughness:.76,side:T.DoubleSide}))
 rope.frustumCulled=false
 const point=v(),tangent=v(),radial=v(),side=v()
 return points=>{
  const curve=new T.CatmullRomCurve3(points)
  for(let j=0;j<=segments;j++){
   curve.getPoint(j/segments,point);curve.getTangent(j/segments,tangent)
   side.crossVectors(tangent,Math.abs(tangent.x)>.95?axes:around).normalize()
   radial.crossVectors(side,tangent)
   for(let i=0;i<n;i++){
    const a=2*PI*i/n,r=.0069,y=r*cos(a),x=r*sin(a)
    p.setXYZ(j*n+i,point.x+x*side.x+y*radial.x,point.y+x*side.y+y*radial.y,point.z+x*side.z+y*radial.z)
   }
  }
  g.computeVertexNormals();p.needsUpdate=true
 }
}
export function rigging(scene){
 const anchorGroup=group(scene,...anchor.toArray()),{tube,bar,box,finish}=assembly(anchorGroup)
 for(const k of [-1,1]){
  bar(silver,[k*.246,.307,.375],[k*.246,.307,.116],.018,.021,true)
  box(slate,k*.246,.29,.118,.053,.066,.015,.006,null,true)
  // The site operator describes a chain belay. Alternate link planes.
  const a=v(k*.246,.287,.099),b=v(k*.031,.035,0)
  const frame=new T.Quaternion().setFromUnitVectors(axes,b.clone().sub(a).normalize())
  for(let i=0;i<9;i++){
   const center=a.clone().lerp(b,i/8),points=[]
   for(let j=0;j<=10;j++){
    const angle=j*.2*PI,w=.012*cos(angle)
    points.push(v(i%2?w:0,.031*sin(angle),i%2?0:w).applyQuaternion(frame).add(center).toArray())
   }
   tube(i%2?silver:0x9aa8b1,points,.0044,true)
  }
  tube(silver,[[k*.017,.046,.005],[k*.041,.053,0],[k*.052,-.007,0],[k*.031,-.04,-.005],[k*.013,-.024,-.005],[k*.017,.046,.005]],.005,true)
 }
 tube(0x31c89c,[[-.029,-.035,0],[-.029,-.023,-.01],[0,-.019,-.012],[.029,-.023,-.01],[.029,-.035,0]],.007)
 // The return strand is led to the right of the high axe. It changes
 // direction at a visible fixed guide above the helmet.
 const d=redirect.clone().sub(anchor),{x,y,z}=d
 tube(0x31c89c,[[.029,-.035,0],[x-.03,y+.019,z],[x,y,z],[x,y-.026,z]],.007)
 bar(silver,[x,y+.093,z+.273],[x,y+.093,z+.083],.014,.016,true)
 box(slate,x,y+.071,z+.076,.046,.069,.018,.006,null,true)
 tube(red,[[x,y+.089,z+.078],[x-.01,y+.035,z],[x+.013,y+.04,z],[x,y+.089,z+.078]],.009)
 tube(silver,[[x-.009,y+.045,z],[x-.022,y+.023,z-.007],[x-.008,y-.01,z-.012],[x+.02,y-.008,z],[x+.012,y+.042,z],[x-.009,y+.045,z]],.005,true)
 finish()
 const device=group(scene),metal=assembly(device)
 metal.box(0x446986,0,0,-.012,.045,.057,.044,.009,[0,0,.37],true)
 metal.bar(silver,[0,.012,-.043],[0,.023,.021],.008,.009,true)
 metal.finish()
 const coil=assembly(group(scene,...belayBase.toArray()))
 for(let j=0;j<9;j++){
  const points=[]
  for(let i=0;i<=24;i++){
   const a=i/24*2*PI+.93*j,r=.242+.036*sin(j*4+a)
   points.push([.63+cos(a)*r+.065*cos(1.63*j),.008+j*.009+.018*sin(a*2+j),-.08+.53*r*sin(a)])
  }
  coil.tube(0x31c89c,points,.006)
 }
 coil.finish()
 const ascent=cord(scene,48),descent=cord(scene,64),brake=cord(scene,24)
 const below=redirect.clone().add(v(0,-.026,0))
 return (t,p,b)=>{
  ascent(ropePath(p))
  const slack=b.guide.clone().lerp(below,.48)
  slack.x+=.018*cos(t*4.6)
  descent([below,slack,b.guide])
  brake([b.guide,b.tie,b.brake,b.brake.clone().add(v(.03,-.33,0)),belayBase.clone().add(v(.59,.072,.052))])
  device.position.copy(b.tie);device.quaternion.copy(b.chest)
 }
}
