import {stroke} from './nordicStroke.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {skierKit} from './skier.js'
import {skiContact} from './skiContact.js'

const {sin,cos,PI,max,min,abs,sqrt}=Math
const {smoothstep:S,lerp:L,clamp}=T.MathUtils
const v=(...p)=>new T.Vector3(...p)
const tau=2*PI,sides=[-1,1]
const navy=0x172844,ink=0x101a28,orange=0xfa5221,red=0xc4291b,white=0xfff7e6,blue=0x227fa3,gold=0xffad43
const pulse=(t,a,b,c,d)=>S(t,a,b)-S(t,c,d)
const cycle=t=>t-Math.floor(t)
// For the loaded part of a classic kick the grip zone stops moving
// relative to the snow. Lift the heel before lifting the ski.
const diagonal=[
 [0,.297, .38],[.071,.31,0],[.26,.224,-.94],[.343,.09,-4.44],
 [.422,-.26076,-4.44],[.468,-.347,0],[.58,-.30,.82],[.83,.133,1.67],[1,.297,.38]
]
function slide(t){
 const k=diagonal.findLastIndex(([u])=>t>=u)
 const [a,y,v]=diagonal[k],[b,w,s]=diagonal[k+1]
 const span=b-a,q=(t-a)/span
 return L(y,w,q*q*(3-2*q))+span*q*(1-q)*(v*(1-q)-s*q)
}
function group(root,x=0,y=0,z=0){
 const g=new T.Group()
 root.add(g);g.position.set(x,y,z);return g
}
function piece(parent,g,color,x=0,y=0,z=0){
 const b=new T.Mesh(g,color.isMaterial?color:new T.MeshStandardMaterial({color,roughness:.72}))
 parent.add(b);b.position.set(x,y,z)
 return b
}
function oval(root,c,x,y,z,w,h,d){
 const b=piece(root,new T.SphereGeometry(1,20,14),c,x,y,z)
 b.scale.set(w,h,d);return b
}
function block(root,c,x,y,z,w,h,d,r=0){
 return piece(root,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),c,x,y,z)
}

// Keep one draw per moving part. Bake piping, boot buckles, glove
// fingers and the braid into their local frames instead of traversing
// and drawing each detail twice in the colour and shadow passes.
function batch(group){
 const xyz=[],rgb=[],normals=[],ix=[],p=v(),c=new T.Color()
 for(const mesh of [...group.children]){
  if(!mesh.isMesh||mesh.material.metalness)continue
  const {geometry:g}=mesh,{position,normal,color}=g.attributes,offset=xyz.length/3
  mesh.updateMatrix()
  const n=new T.Matrix3().getNormalMatrix(mesh.matrix)
  for(let i=0;i<position.count;i++){
   p.fromBufferAttribute(position,i).applyMatrix4(mesh.matrix)
   xyz.push(p.x,p.y,p.z)
   p.fromBufferAttribute(normal,i).applyNormalMatrix(n)
   normals.push(p.x,p.y,p.z)
   if(color)c.fromBufferAttribute(color,i)
   else c.copy(mesh.material.color)
   rgb.push(c.r,c.g,c.b)
  }
  if(g.index)for(const i of g.index.array)ix.push(offset+i)
  else for(let j=0;j<position.count;j++)ix.push(offset+j)
  mesh.removeFromParent()
 }
 const geometry=new T.BufferGeometry()
 for(const [key,data] of [['position',xyz],['color',rgb],['normal',normals]]){
  geometry.setAttribute(key,new T.Float32BufferAttribute(data,3))
 }
 geometry.setIndex(ix)
 return piece(group,geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.8,side:T.DoubleSide}))
}

// A tapered racing suit. Rings carry separate colours at the shoulder yoke,
// zip and side seams so the stripes turn and flex with the athlete.
function suit(root,rows,paint){
 const n=32,xyz=[],rgb=[],ix=[]
 const c=new T.Color()
 for(const [j,[y,w,d,dz=0]] of rows.entries())for(let i=0;i<n;i++){
  const a=i*tau/n,x=cos(a),z=sin(a)
  xyz.push(w*x,y,d*z+dz)
  c.setHex(paint(y,x,z,i));rgb.push(c.r,c.g,c.b)
  const k=j*n+i,l=j*n+(i+1)%n
  if(j>0)ix.push(k-n,k,l-n,l-n,k,l)
 }
 const g=new T.BufferGeometry()
 for(const [key,data] of [['position',xyz],['color',rgb]])g.setAttribute(key,new T.Float32BufferAttribute(data,3))
 g.setIndex(ix);g.computeVertexNormals()
 return piece(root,g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94}))
}
function limb(root,leg,upper,{orange,red}){
 const r=leg?(upper?.097:.074):(upper?.067:.06)
 const profile=upper?[.82,1,1,.97,.9,.85,.82,.8,.76]:[.97,.94,1,.99,.96,.89,.81,.76,.72]
 const rings=[0,.125,.25,.375,.49,.5,.525,.535,.625,.635,.75,.834,.84,.875,.91,.92,1]
 const part=suit(root,rings.map(y=>{
  const a=min(7,Math.floor(y*8)),k=L(profile[a],profile[a+1],y*8-a)
  return [y,r*k,r*k*(leg?1.13:1)]
 }),(y,x,z)=>{
  if(leg){
   if(y>.83&&y<.91&&!upper)return red
   if(y>.91&&y<1&&!upper)return white
   if(abs(x)>.94)return upper?(y<.53?blue:white):blue
   return z>.62?0x1e3557:navy
  }
  if(upper)return y>.625?red:y>=.535?white:y>=.5?gold:orange
  return y>.91?ink:y>.83?white:y>.65?navy:z<-.5?orange:red
 })
 const d=v(),side=v(),normal=v(),basis=new T.Matrix4()
 function align(a,b,bootFrame){
  d.subVectors(b,a)
  part.position.copy(a).addScaledVector(d,-.04)
  part.scale.y=d.length()*1.08
  // A shortest rotation from +Y flips near a vertical, downward leg.
  // Pin the seam to the pelvis or boot across-axis as the joint flexes.
  d.normalize()
  side.set(1,0,0)
  if(bootFrame)side.applyQuaternion(bootFrame)
  side.addScaledVector(d,-side.dot(d)).normalize()
  normal.crossVectors(side,d)
  part.quaternion.setFromRotationMatrix(basis.makeBasis(side,d,normal))
 }
 return {mesh:part,align}
}
function jacket(root,{woman,orange,red}){
 const torso=group(root)
 suit(torso,[[-.073,.115,.096],[0,.152,.106],[.06,.153,.106],[.084,.146,.1],[.086,.146,.1],[.093,.146,.1],[.097,.147,.101],
  [.124,.143,.102],[.138,.146,.10],[.146,.143,.1],[.185,.135,.099],[.23,.14,.104],[.32,.161,.113],
  [.36,.174,.115],[.364,.175,.115],[.371,.178,.114],[.374,.179,.113],[.391,.187,.11],[.394,.188,.11],
  [.412,.193,.111],[.436,.195,.11],[.47,.171,.097],[.492,.119,.09],[.51,.075,.079]],
  (y,x,z,i)=>y<=.084?navy:y<.097?gold:abs(x)>.82&&y<.36?red:i===8?ink:
    y>=.374&&y<=.391?white:y>.36&&y<.374?gold:y>.411&&z<0?red:orange)
 oval(torso,navy,0,.49,0,.09,.081,.087)
 oval(torso,navy,0,.548,0,.077,.066,.071)
 // Insulated drink belt and reflective piping across the lower back.
 block(torso,ink,0,.063,-.108,.242,.11,.094,.035)
 block(torso,navy,0,.062,-.158,.215,.072,.014,.006)
 block(torso,white,0,.045,-.167,.16,.005,.003)
 for(const s of sides){
  block(torso,ink,s*.092,.064,-.166,.021,.075,.015,.006)
  block(torso,blue,s*.091,.07,-.173,.017,.041,.009)
  block(torso,gold,s*.02,.073,-.167,.045,.009,.006).rotation.z=-s*.51
 }
 block(torso,white,-.066,.412,.106,.056,.008,.008).rotation.z=.34
 block(torso,white,-.04,.412,.112,.028,.008,.008).rotation.z=-.66
 block(torso,0x44424c,0,.454,.104,.012,.039,.008,.003)
 block(torso,gold,0,.447,.113,.009,.018,.006)
 const head=group(torso,0,.63,.039)
 suit(head,[[-.113,.021,.018,.054],[-.103,.043,.039,.04],[-.069,.062,.064,.029],
  [-.038,.074,.082,.016],[-.011,.078,.086,.009],[.042,.078,.089,.009]],
  (y,x,z)=>y<-.104||z<-.5?0xa66953:y<-.06?0xc58569:abs(x)>.62?0xd4866e:0xe1a183)
 oval(head,0xd59a74,0,-.032,.094,.013,.021,.018).rotation.x=-.26
 oval(head,0x813e38,0,-.061,.093,.017,.003,.004)
 oval(head,0xcc6c5a,0,-.065,.092,.014,.003,.004)
 for(const s of sides)oval(head,0xc58261,s*.078,-.027,0,.017,.031,.019)
 oval(head,navy,0,.036,-.007,.095,.105,.108)
 suit(head,[[.025,.095,.107,-.007],[.029,.096,.109,-.007],[.033,.096,.109,-.007],
  [.046,.096,.109,-.007],[.05,.096,.108,-.007],[.059,.094,.106,-.007],[.061,.092,.106,-.007]],
  y=>y>.059?navy:y>.046?gold:y<.032?white:orange)
 oval(head,white,0,.137,-.029,.026,.025,.026)
 // Mould the curved racing lens around the temples. The narrow dark
 // horizon and cool lower half reflect the valley floor and sky.
 const lens=new T.PlaneGeometry(1,1,32,12),points=lens.attributes.position
 const colors=[],ref=new T.Color()
 for(let i=0;i<points.count;i++){
  const x=points.getX(i)*2,y=points.getY(i)*2
  const shape=1-.48*abs(x)**5-.16*Math.exp(-62*x*x)
  points.setXYZ(i,.094*sin(x*1.35),.003+.031*y*shape+.008*x*x,.119*cos(x*1.15))
  ref.setHex(abs(y)>.94||abs(x)>.964?ink:y<-.18?0x53adcb:y<.09?0x0e2b47:y<.44?0x176197:0xa5edf4)
  colors.push(ref.r,ref.g,ref.b)
 }
 lens.setAttribute('color',new T.Float32BufferAttribute(colors,3));lens.computeVertexNormals()
 piece(head,lens,new T.MeshStandardMaterial({vertexColors:true,metalness:.26,roughness:.16,side:T.DoubleSide}))
 for(const s of sides)block(head,white,s*.085,.011,.033,.011,.01,.084,.004)
 let braid
 if(woman){
  torso.scale.x=.94
  oval(head,0x68412a,0,-.035,-.069,.072,.062,.047)
  for(const s of sides)oval(head,0x70412a,s*.074,-.028,.002,.013,.043,.027)
  braid=group(head,0,-.033,-.099)
  for(let i=0;i<15;i++){
   const k=i/14,a=i%2?1:-1,r=.027-.011*k
   oval(braid,i===12?orange:i%2?0xa56534:0x814323,
    a*.009*(1-k),-i*.018,-.095*(1-Math.exp(-4*k)),r,.026,r).rotation.z=a*.52
  }
  oval(braid,white,0,-.016,-.007,.03,.01,.031)
 }
 batch(torso);batch(head)
 if(braid)batch(braid)
 return {torso,head,braid}
}

function equipment(root,s,palette){
 const {orange,red}=palette
 const ski=group(root),boot=group(ski,0,.028,.13)
 // Narrow cambered section, a single upturned tip and a free heel.
 const shape=new T.Shape()
 shape.moveTo(-.92,0);shape.lineTo(.79,0);shape.quadraticCurveTo(.935,.002,.965,.094)
 shape.lineTo(.955,.097);shape.quadraticCurveTo(.928,.023,.765,.015)
 shape.lineTo(.1,.022);shape.lineTo(-.9,.012);shape.closePath()
 const blade=new T.ExtrudeGeometry(shape,{depth:.046,bevelEnabled:false})
 blade.translate(0,0,-.023).rotateY(-PI/2)
 piece(ski,blade,navy)
 for(const [z,d,c] of [[.43,.46,orange],[.68,.034,white],[.736,.049,gold],[-.655,.38,blue],[-.865,.029,white],[-.434,.034,gold]]){
  const b=block(ski,c,0,.019-abs(z)*.006+(z>0?.006:0),z,.046,.006,d)
  b.rotation.x=z>0?.01:-.013
 }
 block(ski,ink,0,.029,.006,.045,.014,.365)
 block(ski,red,0,.045,.15,.05,.031,.051,.009)
 block(boot,ink,0,.021,-.11,.095,.032,.275,.013)
 block(boot,navy,0,.057,-.11,.095,.064,.276,.028)
 block(boot,orange,0,.091,-.19,.097,.12,.128,.03)
 block(boot,navy,0,.147,-.19,.101,.027,.123,.012)
 block(boot,navy,0,.086,-.113,.097,.04,.113,.016).rotation.x=.4
 for(const z of [-.132,-.105,-.078]){
  block(boot,white,0,.106-(z+.11)*.4,z,.096,.006,.009).rotation.x=.4
 }
 block(boot,ink,0,.099,-.19,.102,.026,.144,.009)
 block(boot,gold,s*.053,.097,-.162,.014,.023,.04,.006)
 const pole=group(root)
 const hand=skierKit.hand(s),colour=hand.attributes.tint
 const tint=new T.Color()
 for(let i=0;i<colour.count;i++){
  tint.fromBufferAttribute(colour,i).convertSRGBToLinear();colour.setXYZ(i,tint.r,tint.g,tint.b)
 }
 hand.setAttribute('color',colour)
 piece(pole,hand,new T.MeshStandardMaterial({vertexColors:true}))
 for(const [y,length,r,c] of [[.077,.018,.019,ink],[.064,.009,.016,gold],[-.012,.154,.015,0xb8895b],[-.15,.12,.009,red],[-.245,.07,.009,white],[-.78,1.00,.007,ink],[-1.35,.17,.006,orange],[-1.45,.063,.003,ink]]){
  piece(pole,new T.CylinderGeometry(r,r*.91,length,10),c,0,y,0)
 }
 piece(pole,new T.CylinderGeometry(.021,.039,.018,12),navy,0,-1.426,0)
 batch(ski);batch(boot);batch(pole)
 const hip=oval(root,navy,0,0,0,.099,.098,.098)
 const knee=oval(root,navy,0,0,0,.073,.073,.076)
 const shoulder=oval(root,orange,0,0,0,.069,.069,.069),elbow=oval(root,red,0,0,0,.055,.056,.055)
 return {s,ski,boot,pole,hip,knee,shoulder,elbow,thigh:limb(root,true,true,palette),calf:limb(root,true,false,palette),
  arm:limb(root,false,true,palette),forearm:limb(root,false,false,palette)}
}


export function athlete(parent,snow,woman=true){
 const palette=woman?{woman,orange:0xe84235,red:0x9b233a}:{woman,orange,red}
 const root=group(parent),{torso,head,braid}=jacket(root,palette)
 const both=sides.map(s=>equipment(root,s,palette))
 const upper=[]
 torso.traverse(o=>{if(o.isMesh)upper.push(o.material)})
 function pose({p,yaw,beat,speed,effort,glide:descent=0,skate,poling=0,grade,lean,own,plant,brake,step}){
  root.position.copy(p);root.rotation.y=yaw
  const X=sin(yaw),Z=cos(yaw)
  const ground=(x,z)=>snow(p.x+x*Z+z*X,p.z+z*Z-x*X)-p.y
  const t=beat*PI,phase=cycle(.5*beat),stride=effort*(1-poling)
  const sway=stride*cos(t-.65)*L(-.062,-.142,skate)
  const tuck=max(descent,S(speed,4.9,8.4)*(1-effort))
  const drive=pulse(phase,.005,.292,.315,.79)*effort
  const load=(.42*skate+poling)*drive
  const centre=v(sway-.15*lean,.864-.029*stride*cos(2*t)-.091*load-.216*tuck-.07*brake,
   -.07-.125*tuck+poling*(.089-.157*drive)*(1-tuck))
  // Both skis run forward together as the skier compresses over the
  // poles. Rise onto both forefeet just before the catch. Only turning
  // and a small balance correction introduce an offset between bindings.
  const glide=poling*S(speed,.1,1.3)*(1-tuck)
  const surge=glide*effort*(.054*sin(tau*(phase-.166))+.01*sin(tau*(phase-.25)*2))
  const stagger=glide*clamp(.056*lean+.011*sin(beat*.83)*effort,-.011,.011)
  const heels=glide*effort*pulse(phase,.68,.91,.93,1.07)
   +glide*effort*(1-S(phase+1,.93,1.07))
  const stance={}
  for(const a of both){
   const {s,ski,boot}=a
   const phase=cycle(beat*.5+(s>0?.5:0)),free=pulse(phase,.419,.578,.602,.88)
   const kick=pulse(phase,.32,.49,.53,.80)
   const edge=skate*effort
   const open=L(.104,.145+.27*pulse(phase,.024,.40,.48,.85),edge)
   const x=s*(open+.125*brake)
   const z=L(slide(phase),.22*cos(tau*(phase-.054)),skate)*stride+surge+s*stagger
   const angle=s*(min(.38,open*.92)*edge-.178*brake)
   const wx=p.x+x*Z+z*X,wz=p.z+z*Z-x*X
   const contact=skiContact(snow,wx,wz,yaw+angle,s*(.15*edge+.24*brake)+glide*(.12*lean+s*.018*drive),.023,.91)
   const lift=stride*free*L(.045,.109,skate)
   ski.position.set(x,contact.y-p.y+lift,z)
   ski.rotation.set(contact.pitch-.036*free*stride,angle,contact.roll,'YXZ')
   boot.rotation.x=stride*kick*L(.58,.42,skate)+.098*heels
   const ankle=v(0,.091,-.179).applyQuaternion(boot.quaternion).add(boot.position).applyQuaternion(ski.quaternion).add(ski.position)
   const limit=sqrt(max(.05,.812**2-(centre.x+s*.088-ankle.x)**2-(centre.z-ankle.z)**2))
   centre.y=min(centre.y,ankle.y+limit)
   a.ankle=ankle
   stance[s]={foot:v(wx-p.x,ski.position.y,wz-p.z),lat:v(cos(yaw+angle),0,-sin(yaw+angle)),lift}
  }
  torso.position.copy(centre)
  // The head and torso still cast onto the track in the skier's view.
  for(const mat of upper)mat.colorWrite=mat.depthWrite=!own
  const bow=L(.33-.16*poling+.78*load-.057*cos(2*t)*stride,1.24,tuck)+clamp(grade,-.09,.18)
  torso.rotation.set(bow,-.21*cos(t-.1)*stride*(1-skate)+.16*skate*sin(t-.76)*effort,lean*(1-.82*tuck)-.24*sway,'YXZ')
  // Lift the chin and let the braid rest along the back in the tuck.
  head.position.z=.039-.077*tuck
  head.rotation.x=.14-bow
  if(braid){
   braid.position.y=-.033+.05*tuck
   braid.rotation.set(.19+.24*tuck+.28*bow+.025*min(speed,6)+.053*cos(2*t)*effort,0,.16*sin(t-.76)*effort-.28*lean)
  }

  for(const a of both){
   const {s,hip,shoulder,knee,ankle}=a
   hip.position.copy(centre).x+=s*.086
   knee.position.copy(skierKit.joint(hip.position,ankle,.414,.406,v(.1*s,0,1)))
   a.thigh.align(hip.position,knee.position)
   a.calf.align(knee.position,ankle,a.ski.quaternion)
   shoulder.position.set((woman?.163:.174)*s,.422,0).applyQuaternion(torso.quaternion).add(centre)
   a.tip=stroke(a,beat,step,effort,skate,poling,shoulder.position,ground,plant,tuck)
  }
  return stance
 }
 return {pose,root,both,torso,head}
}
