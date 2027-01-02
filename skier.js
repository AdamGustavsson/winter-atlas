import {portrait as refugePortrait} from './portraits.js'
import {bootPlant,climbHeight,climbPole,climbStride} from './tourSupport.js'
import {day,sink} from './snowDay.js'
import {flexVertex,flexSki,flexGeometry} from './skiFlex.js'
import {changeover,gearCue,pivotStep,footfall,poleStroke} from './motion.js'
import {planeHeight} from './terrain.js'
import {skiContact} from './skiContact.js'
import {skiBalance} from './skiBalance.js'
import {settlePack,settleBraid} from './skiFallPack.js'
import {kickBody,kickHand,kickSki} from './kickAir.js'
import {sunWay} from './daylight.js'
import {skierShadow} from './skierShadow.js'
import * as T from 'three'
import {localLight} from './shadows.js'
import {snowSpray} from './spray.js'
import {summitFace} from './summitFace.js'
import {skiTop} from './skis.js'

// The one skier on a piste ride, drawn close up: jointed limbs that are posed
// again every frame, sewn clothing and wide freeride skis. Rides alternate
// between a man and a woman with a braid. Both are invented.
// Their skis, redrawn after real models, are in skis.js.
// On a tour two friends come along, drawn the same way in colours of their own.
const rgb=c=>[(c>>16)/255,(c>>8&255)/255,(c&255)/255]
export const looks={
 guide:{coat:0x55b82a,navy:0x102640,helmet:0xffcf19,accent:0xffcf19,pack:0x203649,hair:0xb0a294},
 her:{coat:0x14757c,navy:0x16333c,helmet:0x242b31,accent:0xf0662a,pack:0x2a3036,hair:0xd9a552},
 him:{coat:0xb83c26,navy:0x3d1a1a,helmet:0x242b31,accent:0xf0662a,pack:0x2a3036,hair:0x5a3a22}
}
const V=T.Vector3,{lerp,clamp,smoothstep:S}=T.MathUtils
const v=(x=0,y=0,z=0)=>new V(x,y,z),mix=(a,b,t)=>a.clone().lerp(b,t)
const sum=(...parts)=>{const o=v();for(const [p,k=1] of parts)o.addScaledVector(p,k);return o}
const turn=a=>Math.atan2(Math.sin(a),Math.cos(a))
// Surface kinds: cloth, hard shell, mirror lens, metal, ski top, rubber, leather.
const CLOTH=0,SHELL=1,LENS=2,METAL=3,TOP=4,RUBBER=5,LEATHER=6
const COAT=0x14757c,NAVY=0x16333c,PANTS=COAT,NECK=0x16333c,HAIR=0xd9a552,ORANGE=0xf0662a,PACK=0x2a3036,BOOT=0x30363d,BLACK=0x15191e,GLOVE=0x20262d,TAN=0xc08a52,STEEL=0xaab3ba,WHITE=0xf3f5f6
const signs=[-1,1]
// Keep the index on each box face. Small buckles only need one band of
// bevels. A pack, which spans much more of the picture, gets three.
function bevel(w,h,d,r){
 r=Math.min(w/2,h/2,d/2,r)
 const steps=r>.022?7:r>.008?5:3
 const g=new T.BoxGeometry(1,1,1,steps,steps,steps),{position:p,normal:n}=g.attributes
 const outside=v(),core=v(w/2-r,h/2-r,d/2-r)
 for(let i=0;i<p.count;i++){
  const sx=Math.sign(p.getX(i)),sy=Math.sign(p.getY(i)),sz=Math.sign(p.getZ(i))
  outside.set(p.getX(i)-sx*.5/steps,p.getY(i)-sy*.5/steps,p.getZ(i)-sz*.5/steps).normalize()
  n.setXYZ(i,outside.x,outside.y,outside.z)
  p.setXYZ(i,sx*core.x+r*outside.x,sy*core.y+r*outside.y,sz*core.z+r*outside.z)
 }
 return g
}
// Rigid equipment, merged into one shape per moving part.
function kit(part=0){
 const at=[],norm=[],tint=[],surf=[],ix=[]
 function add(g,color,kind,m=new T.Matrix4(),uv,wear=false){
  const n=at.length/3,p=new V(),r=new T.Matrix3().getNormalMatrix(m),{position:a,normal:b}=g.attributes
  for(let i=0;i<a.count;i++){
   p.fromBufferAttribute(a,i);const w=uv?.(p);p.applyMatrix4(m);at.push(p.x,p.y,p.z)
   // Stable grain coordinates for the assembled boot, pack and glove.
   // A bevel is polished first. Store its exposure in the fractional
   // portion of the part number, leaving the rescue material ID intact.
   const edge=wear?1-Math.max(Math.abs(b.getX(i)),Math.abs(b.getY(i)),Math.abs(b.getZ(i))):0
   surf.push(kind,w?w[0]:p.x+.47*p.z,w?w[1]:p.y-.62*p.z,part+Math.min(.43,edge*1.35))
   p.fromBufferAttribute(b,i).applyMatrix3(r).normalize();norm.push(p.x,p.y,p.z)
   tint.push((color>>16)/255,(color>>8&255)/255,(color&255)/255)
  }
  if(g.index)for(const i of g.index.array)ix.push(i+n);else for(let i=0;i<a.count;i++)ix.push(i+n)
 }
 const put=(x,y,z,rot=[0,0,0],s=[1,1,1])=>new T.Matrix4().compose(v(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(...rot)),v(...s))
 const k={
  add,
  ball(c,kind,x,y,z,a,b,d,rot){
   const span=Math.max(a,b,d),n=span>.08?28:span>.03?18:span>.014?14:10
   add(new T.SphereGeometry(1,n,Math.round(n*.65)),c,kind,put(x,y,z,rot,[a,b,d]))
  },
  soft:(c,kind,x,y,z,a,b,d,r,rot)=>add(bevel(a,b,d,r),c,kind,put(x,y,z,rot),undefined,part===0),
  rod(c,kind,a,b,ra,rb=ra,n=12){
   const A=v(...a),B=v(...b),d=B.clone().sub(A),l=d.length()
   add(new T.CylinderGeometry(rb,ra,l,n,1),c,kind,new T.Matrix4().compose(A.add(B).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(v(0,1,0),d.divideScalar(l)),v(1,1,1)))
  },
  bent(c,kind,points,r,n=10){add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>v(...p))),Math.max(8,3*points.length),r,n),c,kind)
   for(const p of [points[0],points.at(-1)])k.ball(c,kind,...p,r,r,r)},
  // A closed skin through a list of outlines with equally many points.
  loft(c,kind,rings,uv,finish){
   const n=rings[0].length,pos=[],index=[]
   for(const r of rings)for(const p of r)pos.push(...p)
   for(let j=0;j+1<rings.length;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;index.push(a,a+n,b,b,a+n,b+n)}
   for(const [j,flip] of [[0,0],[rings.length-1,1]])for(let i=1;i+1<n;i++){const o=j*n;index.push(o,o+(flip?i+1:i),o+(flip?i:i+1))}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(index);g.computeVertexNormals()
   const start=tint.length
   add(g,c,kind,undefined,uv)
   if(finish)for(let i=0;i<pos.length/3;i++){
    const color=finish(Math.floor(i/n),i%n),k=start+i*3
    if(color){tint[k]=(color>>16)/255;tint[k+1]=(color>>8&255)/255;tint[k+2]=(color&255)/255}
   }
  },
  taper(amount){
   for(let i=0;i<at.length;i+=3){
    const t=clamp((at[i+1]+.093)/.244,0,1)
    const w=1+amount*t*t*(3-2*t),slope=6*amount*t*(1-t)/.244
    // Inverse transpose of the local stretch, including its shear.
    const nx=norm[i]/w,ny=norm[i+1]-at[i]*slope*nx,nz=norm[i+2]
    const len=Math.hypot(nx,ny,nz)||1
    norm[i]=nx/len;norm[i+1]=ny/len;norm[i+2]=nz/len
    at[i]*=w
   }
  },
  done(){
   const g=new T.BufferGeometry()
   for(const [name,a,n] of [['position',at,3],['normal',norm,3],['tint',tint,3],['surf',surf,4]])g.setAttribute(name,new T.Float32BufferAttribute(a,n))
   g.setIndex(ix);return g
  }
 }
 return k
}
// A 1.84 m freeride ski: 138 mm at the tip, 108 mm underfoot, 128 mm at the
// tail, with a long rockered tip and a lower, turned-up tail.
const LENGTH=1.84,HEEL=-.86
const outline=t=>{
 const w=t<.12?lerp(.128,.128,t/.12):t<.47?lerp(.128,.108,S(t,.12,.47)):t<.86?lerp(.108,.138,S(t,.47,.86)):.138
 const nose=t>.86?Math.sqrt(Math.max(0,1-((t-.86)/.14)**2.3)):1,tail=t<.045?.62+.38*Math.sqrt(1-(1-t/.045)**2):1
 return w/2*Math.max(.03,nose)*tail
}
const rocker=t=>.135*Math.max(0,(t-.7)/.3)**2.4+.042*Math.max(0,(.16-t)/.16)**2
export const skiTail=v(outline(0)+.0008,rocker(0),HEEL)
function plank(){
 const m=kit(),n=72,top=[],edge=[],base=[]
 for(let i=0;i<=n;i++){
  const t=i/n,w=outline(t),y=rocker(t),z=HEEL+t*LENGTH,h=lerp(.007,.02,S(t,0,.3)*(1-S(t,.62,.95)))
  top.push([[-w,y+h-.002,z],[-w*.86,y+h,z],[0,y+h+.0015,z],[w*.86,y+h,z],[w,y+h-.002,z]])
  edge.push([[-w-.0008,y,z],[w+.0008,y,z],[w+.0004,y+h-.002,z],[-w-.0004,y+h-.002,z]]);base.push(w)
 }
 // The printed top is an open sheet with its own texture coordinates.
 const pos=[],index=[],uv=new Map()
 top.forEach((r,j)=>r.forEach((p,i)=>{pos.push(...p);if(j<n&&i<4){const a=j*5+i;index.push(a,a+5,a+1,a+1,a+5,a+6)}}))
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(index);g.computeVertexNormals()
 m.add(g,WHITE,TOP,undefined,p=>[.5-p.x/.142,(p.z-HEEL)/LENGTH])
 m.loft(0x2a2f35,RUBBER,edge)
 // Continuous steel, sharing each cross-section with the next segment.
 for(const s of signs)m.loft(STEEL,METAL,edge.slice(2,n-8).map(row=>{
  const [x,y,z]=row[s<0?0:1]
  return [[x+.0022,y+.0015,z],[x,y-.0007,z],[x-.0022,y+.0015,z],[x,y+.0037,z]]
 }))
 return m.done()
}
function ski(side){
 const m=kit(side<0?-3:-4)
 // Binding: toe piece, heel piece, brake arms and a riser plate.
 m.soft(BLACK,SHELL,0,.028,.0,.078,.016,.44,.006)
 m.soft(0x2b3138,SHELL,0,.05,.205,.082,.034,.085,.012);m.soft(ORANGE,SHELL,0,.071,.21,.05,.012,.055,.005)
 for(const s of signs)m.soft(BLACK,SHELL,s*.031,.068,.166,.02,.03,.034,.007,[0,s*.4,0])
 m.soft(0x2b3138,SHELL,0,.054,-.177,.07,.045,.1,.013);m.soft(BLACK,SHELL,0,.088,-.162,.058,.05,.045,.014,[.25,0,0]);m.soft(ORANGE,SHELL,0,.1,-.209,.036,.014,.075,.005,[-.42,0,0])
 for(const s of signs)m.bent(STEEL,METAL,[[s*.045,.035,-.12],[s*.066,.034,-.2],[s*.067,.036,-.3]],.0035,6)
 return m.done()
}
// Boot: tread, lower shell, instep, buckles. The heel can leave the ski.
function boot(side){
 const m=kit(side<0?-3:-4)
 // One bevelled tread with a shallow arch. Both contact patches rest on the riser.
 const sole=[[-.142,.022,.042],[-.13,.034,.037],[-.076,.039,.037],[-.032,.036,.042],[.021,.038,.043],[.079,.046,.037],[.138,.043,.037],[.16,.037,.039],[.171,.026,.045]]
 m.loft(BLACK,RUBBER,sole.map(([z,w,y])=>[
  [w,y+.012,z],[w,y+.003,z],[w-.004,y,z],[-w+.004,y,z],
  [-w,y+.003,z],[-w,y+.012,z],[-w+.003,y+.016,z],[w-.003,y+.016,z]
 ]))
 const shell=[[-.134,.088,.024,.025],[-.127,.106,.033,.047],[-.104,.118,.041,.059],[-.06,.128,.046,.066],[0,.12,.049,.06],[.06,.106,.052,.047],[.11,.095,.052,.036],[.15,.088,.044,.029],[.168,.084,.03,.02]]
 m.loft(BOOT,SHELL,shell.map(([z,y,w,h])=>Array.from({length:20},(_,i)=>{
  const a=-i/20*Math.PI*2,c=Math.cos(a),d=Math.sin(a)
  const rise=d>0?h:(y-.05)/.86
  return [w*Math.sign(c)*Math.abs(c)**.72,y+rise*Math.max(-.86,Math.sign(d)*Math.abs(d)**.72),z]
 })))
 m.soft(0x2f3a45,SHELL,0,.146,.055,.048,.02,.15,.009,[.3,0,0])
 for(const [z,y,r] of [[.04,.156,.33],[.095,.134,.24]]){
  m.soft(STEEL,METAL,side*.036,y-.006,z,.034,.008,.017,.003,[r,0,-side*.7]);m.soft(BLACK,SHELL,0,y+.002,z,.052,.007,.013,.003,[r,0,0])
  m.soft(STEEL,METAL,side*.052,y-.03,z,.008,.026,.02,.003)
 }
 return m.done()
}
// Boot cuff around the shin: y runs up the shaft, z points to the toes.
function cuff(side){
 const m=kit(side<0?-3:-4),rings=[]
 for(const [y,w,d,z] of [[-.02,.049,.066,-.002],[.03,.052,.07,0],[.1,.055,.071,.002],[.17,.059,.073,.004],[.2,.061,.075,.004]])rings.push(Array.from({length:24},(_,i)=>{const a=-i/24*Math.PI*2;return [w*Math.cos(a),y+(y>.18?.02*Math.sin(-a+Math.PI):0),z+d*Math.sin(a)*-1]}))
 m.loft(BOOT,SHELL,rings.map(r=>r.slice().reverse()))
 m.ball(BLACK,CLOTH,0,.2,.003,.054,.035,.066);m.soft(0x2f3a45,SHELL,0,.1,.068,.05,.17,.016,.007)
 for(const y of [.055,.115]){m.soft(y>.1?ORANGE:BLACK,SHELL,0,y,.077,.07,.013,.012,.004);m.soft(STEEL,METAL,side*.045,y,.058,.03,.018,.01,.003,[0,side*.8,0])}
 m.add(new T.TorusGeometry(1,.16,6,28),BLACK,CLOTH,new T.Matrix4().compose(v(0,.172,.004),new T.Quaternion().setFromAxisAngle(v(1,0,0),Math.PI/2),v(.06,.075,.09)))
 m.ball(STEEL,METAL,side*.056,.0,-.005,.008,.014,.014)
 return m.done()
}
// Helmet, goggles, face and neck warmer. Looks along z, eyes at the origin.
function head(woman,lowCollar=false,bib=0){
 const m=kit()
 if(lowCollar!=='summit')m.ball(0xd9a184,CLOTH,0,-.03,-.012,.076,.105,.088)
 if(lowCollar==='summit'){
  // Bunch the gaiter below the jaw. Keep its top edge behind the chin
  // so the jaw can move as the climber catches their breath.
  m.loft(NECK,CLOTH,[-.186,-.17,-.163,-.154,-.148,-.137,-.132,-.118,-.114].map((y,j)=>
   Array.from({length:36},(_,i)=>{
    const a=2*Math.PI*i/36,f=Math.cos(3*a+.9*j)
    const r=.092+.004*f+.005*(j%2)-.009*S(j,5,8)
    return [r*Math.cos(a),y+.004*f-.016*Math.sin(a),-.02+r*Math.sin(a)]
   })))
 }else if(lowCollar){
  m.ball(0xd39a7c,CLOTH,0,-.045,.077,.014,.022,.018)
  m.ball(0xd9a184,CLOTH,0,-.077,.026,.057,.049,.057)
  m.ball(0x753e33,CLOTH,0,-.079,.081,.017,.005,.003)
  m.ball(NECK,CLOTH,0,-.153,.004,.086,.048,.094)
 }else{
  // A shaped windproof gaiter tucks under the nose bridge. A higher
  // centre seam pulls the fabric off the mouth and down toward the chin.
  const rows=[[-.16,.088,.078,-.01],[-.139,.091,.087,-.005],[-.128,.087,.086,-.005],[-.119,.09,.092,0],[-.09,.085,.097,0],[-.06,.083,.101,0],[-.032,.081,.099,0],[-.012,.08,.096,0]]
  m.loft(NECK,CLOTH,rows.map(([y,w,d,z],j)=>Array.from({length:32},(_,i)=>{
   const a=i*Math.PI/16,nose=Math.max(0,Math.sin(a))**20
   // Stretch over the bridge of the nose, then gather where the
   // stretch fabric tucks into the collar.
   const loose=1-S(y,-.134,-.077),fold=.004*loose*Math.cos(a*4+j*1.6)
   return [(w+fold)*Math.cos(a),y+.009*nose*(j/7)+fold,z+(d+fold)*Math.sin(a)+.011*nose*S(y,-.089,-.038)]
  })))
  for(const s of signs)m.bent(BLACK,CLOTH,[[s*.063,-.043,.061],[s*.034,-.067,.094],[s*.018,-.102,.097]],.0022,6)
  // A perforated moisture panel below the nose.
  for(let j=0;j<3;j++)for(let i=-2;i<=2;i++){
   const x=.008*(i+j%2*.5),y=-.073-j*.007,z=.101-(.073+j*.007-.06)*.14-.00065*i*i
   m.rod(BLACK,RUBBER,[x,y,z-.002],[x,y,z+.0017],.0021,.0017,6)
  }
 }
 m.rod(NECK,CLOTH,[0,-.21,-.045],[0,lowCollar?-.136:-.09,-.012],.088,.082,24)
 if(woman){
  // Hair gathers from underneath the helmet liner into the first plait.
  m.loft(HAIR,CLOTH,[[-.093,.025,-.113,.018],[-.074,.042,-.098,.038],
   [-.055,.071,-.081,.052],[-.026,.082,-.073,.064],[.003,.071,-.068,.053]].map(([y,w,z,d])=>
   Array.from({length:24},(_,j)=>{
    const a=j*Math.PI/12,r=1+.033*Math.sin(a*8+y*36)
    return [w*Math.cos(a)*r,y,z+d*Math.sin(a)*r]
   })))
  for(const s of signs)m.ball(HAIR,CLOTH,s*.078,-.059,.02,.012,.051,.023,[.45,0,-s*.13])
 }
 // The shell flares a little above the ears and round the back.
 const g=new T.SphereGeometry(1,44,30,0,Math.PI*2,0,Math.PI*.62),p=g.attributes.position
 for(let i=0;i<p.count;i++){
  let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const low=S(-y,-.1,.36),front=S(z,.35,.9)
  y=Math.max(y,lerp(-1,.14,front));p.setXYZ(i,x*(1+.05*low),y,z*(1+.04*low))
 }
 g.computeVertexNormals();m.add(g,0x242b31,SHELL,new T.Matrix4().compose(v(0,.028,-.022),new T.Quaternion(),v(.112,.122,.134)))
 m.ball(BLACK,CLOTH,0,.018,-.024,.106,.108,.127)
 for(const s of signs){
  // Follow the shell curvature with recessed vent channels.
  for(const [z,l] of [[.035,.035],[-.022,.052],[-.083,.04]]){
   const curve=Math.sqrt(1-(.047/.112)**2-((z+.022)/.134)**2)
   m.soft(BLACK,RUBBER,s*.047,.024+.122*curve,z,.015,.013,l,.006,
    [Math.atan((z+.022)*.122/(.134**2*curve)),0,-s*.45])
  }
  m.soft(BLACK,CLOTH,s*.099,-.045,-.02,.026,.085,.085,.012,[0,0,s*.07]);m.rod(BLACK,CLOTH,[s*.094,-.075,-.005],[s*.03,-.142,.045],.007)
  m.soft(ORANGE,SHELL,s*.108,.03,-.04,.012,.018,.1,.005,[.12,0,s*-.05])
  m.soft(0x424e57,CLOTH,s*.11,-.043,-.021,.009,.057,.058,.004)
  m.rod(0x252e34,RUBBER,[s*.112,-.039,-.021],[s*.116,-.039,-.021],.019,.016,16)
  m.rod(0x758693,METAL,[s*.116,-.039,-.021],[s*.117,-.039,-.021],.006,.005,12)
 }
 m.rod(BLACK,CLOTH,[-.03,-.142,.045],[.03,-.142,.045],.007);m.soft(BLACK,RUBBER,0,-.03,-.146,.05,.032,.02,.008)
 // Goggle keeper, contrasting webbing tab and low-profile adjustment dial.
 m.soft(BLACK,RUBBER,0,.022,-.164,.028,.058,.009,.004,[.06,0,0])
 m.soft(0xb9c6c7,SHELL,0,.008,-.169,.018,.006,.003,.001)
 m.rod(BLACK,RUBBER,[0,-.028,-.137],[0,-.032,-.157],.019,.016,24)
 m.rod(0x54606b,METAL,[0,-.032,-.157],[0,-.032,-.159],.009,.009,20)
 // Goggles: frame, curved mirror lens and a strap around the helmet.
 const patch=(r,w,h)=>{const q=new T.SphereGeometry(r,36,18,Math.PI/2-w,w*2,Math.PI/2-h,h*2),a=q.attributes.position
  for(let i=0;i<a.count;i++){
   const u=Math.atan2(a.getX(i),a.getZ(i))/w,y=a.getY(i),e=1-.24*Math.abs(u)**5
   const nose=y<0?.032*Math.exp(-((u/.2)**2))*-y/(r*h):0
   // Keep the frame, foam and lens concentric. A flatter cylindrical
   // section holds a broad reflection. A toric one rolls it off the cheeks.
   if(bib){
    const height=bib===14?y*e+.006*u*u:bib===27?y*(1.07-.22*Math.abs(u)**9):y*(.963-.105*u*u)-.002*u*u
    // Cut the bridge out of the optical surface without bending its
    // normals along the cut. Cant the mirrors away from the jacket.
    const py=height+nose,curve=bib===27?.61:bib===14?.94:.85
    const radius=Math.sqrt(r*r-curve*py*py)-.056*py
    a.setXYZ(i,radius*Math.sin(u*w),py,radius*Math.cos(u*w)+(bib===36?.004*(1-u*u):0))
   }else a.setY(i,y*e+nose)
  }
  q.rotateY(0);q.computeVertexNormals();return q}
 const place=new T.Matrix4().makeTranslation(0,.0,.004)
 // Stack a soft gasket, a narrow satin rim and the mirror. Make the
 // underside deeper so the gaiter cannot poke through on the cheeks.
 m.add(patch(.115,1.105,.5),BLACK,RUBBER,place)
 m.add(patch(.117,1.045,.457),bib===14?0xd4e1e9:bib===27?BLACK:bib===36?0x9b5031:0x484c4e,SHELL,place)
 m.add(patch(.119,1,.426),0x3a7fb5,LENS,place)
 const width=bib===14?.037:bib===27?.052:bib===36?.045:.04
 const band=[];for(let j=0;j<=3;j++)for(let i=0;i<=40;i++){
  const a=lerp(.85,Math.PI*2-.85,i/40),b=1-Math.cos(a)
  band.push(Math.sin(a)*.1205,.016+(j/3-.5)*width+.004*b,-.022+Math.cos(a)*.1435)
 }
 const strap=new T.BufferGeometry(),ix=[];for(let j=0;j<3;j++)for(let i=0;i<40;i++){const a=j*41+i;ix.push(a,a+41,a+1,a+1,a+41,a+42)}
 strap.setAttribute('position',new T.Float32BufferAttribute(band,3));strap.setIndex(ix);strap.computeVertexNormals()
 const q=strap.attributes.normal,b=strap.attributes.position;for(let i=0;i<q.count;i++){const n=v(b.getX(i),0,b.getZ(i)+.022).normalize();q.setXYZ(i,n.x,0,n.z)}
 m.add(strap,bib===27?NAVY:ORANGE,CLOTH)
 if(bib){
  // Woven selvedge passing under the rear keeper and both adjusters.
  for(const s of signs){
   const line=[]
   for(let i=0;i<=24;i++){
    const a=lerp(.89,2*Math.PI-.89,i/24)
    line.push(v(Math.sin(a)*.121,.016+s*(width*.5-.004)+.004*(1-Math.cos(a)),-.022+Math.cos(a)*.144))
   }
   m.add(new T.TubeGeometry(new T.CatmullRomCurve3(line),40,.0018,5),bib===27?ORANGE:bib===36?NAVY:WHITE,CLOTH)
  }
  // An extended visor on the freeride shell shields the larger lens.
  if(bib===27)m.loft(0x242b31,SHELL,Array.from({length:25},(_,i)=>{
   const a=(i-12)*.086,t=Math.cos(a)
   return [[.111,.055],[.141,.053],[.147,.057],[.144,.061],[.11,.064]].map(([r,y])=>
    [Math.sin(a)*(.106+.49*(r-.11)),y-.012*(1-t),-.018+r*t])
  }))
 }
 for(const s of signs){
  m.soft(0x252729,RUBBER,s*.094,.005,.063,.021,.047,.021,.009,[0,s*.72,.05])
  m.soft(bib?ORANGE:0xf6a052,SHELL,s*.103,.008,.066,.007,.024,.021,.003,[0,s*.72,.05])
  m.soft(BLACK,RUBBER,s*.096,.019,-.108,.015,.049,.036,.007,[0,-s*.68,.03])
  m.soft(0x71777a,SHELL,s*.104,.019,-.112,.003,.035,.005,.001,[0,-s*.68,.03])
 }
 return m.done()
}
// Action camera on a helmet mount, in the head's own space. The shell's crown
// is at y .15, so the thumbscrew arm leaves a gap that reads in the shadow.
function gopro(){
 const m=kit()
 m.soft(BLACK,RUBBER,0,.15,.012,.05,.016,.06,.006);m.rod(BLACK,SHELL,[0,.15,.012],[0,.2,.02],.009)
 m.rod(BLACK,SHELL,[-.02,.178,.016],[.026,.178,.016],.007)
 m.soft(PACK,SHELL,0,.224,.022,.074,.054,.036,.006);m.rod(BLACK,SHELL,[.017,.232,.036],[.017,.232,.052],.014,.014,16)
 return m.done()
}
// A headlamp on its strap, over the edge of the helmet.
function headlamp(){
 const m=kit(),band=[]
 for(let i=0;i<=24;i++){const a=i/24*Math.PI*2;band.push([Math.sin(a)*.121,.062+.012*Math.cos(a),-.022+Math.cos(a)*.142])}
 m.bent(BLACK,CLOTH,band,.0055)
 m.soft(PACK,SHELL,0,.076,.128,.062,.036,.026,.008,[.18,0,0]);m.rod(0xfff6e0,SHELL,[0,.076,.138],[0,.074,.148],.0135,.0135,16)
 return m.done()
}
// A glove closed around the grip. The pole runs along y, knuckles face z.
function hand(side,open=false){
 const m=kit()
 // The insulated gauntlet narrows into the heel of the palm. The thumb
 // webbing sits between the pole and glove, visible in the helmet view.
 m.ball(0x2a333b,LEATHER,side*.025,.001,-.029,.035,.044,.037)
 m.soft(0x394550,CLOTH,side*.042,0,-.014,.031,.087,.078,.015,[0,side*.18,0])
 m.soft(0x283039,LEATHER,side*.054,.002,-.014,.012,.06,.052,.005,[0,side*.18,0])
 m.soft(0x966d42,LEATHER,side*.009,.005,-.033,.026,.073,.043,.012,[0,side*.32,0])
 for(const y of [-.018,0,.018])m.rod(0x566270,CLOTH,[side*.063,y,-.031],[side*.058,y+.006,-.001],.0018,.0018,6)
 // Each insulated finger wraps the pole in one continuous surface. Its
 // cross sections narrow at the flex creases and rotate into a suede pad.
 function digit(points,thumb=false){
  if(open&&!thumb){
   // Uncurl the same insulated finger, preserving the length between
   // adjacent rings. The tips still curve lightly around the pack.
   let length=0
   points=points.map(([x,y,z,r],i)=>{
    if(i)length+=Math.hypot(x-points[i-1][0],z-points[i-1][2])
    return [points[0][0]-.155*(1-Math.cos(length/.21)),y,points[0][2]+.21*Math.sin(length/.21),r]
   })
  }
  m.loft(GLOVE,LEATHER,points.map(([x,y,z,r],i)=>{
   const prev=points[Math.max(0,i-1)],next=points[Math.min(i+1,points.length-1)]
   const angle=Math.atan2(side*(next[0]-prev[0]),next[2]-prev[2])
   return Array.from({length:12},(_,j)=>{
    const a=j*Math.PI/6,w=r*Math.cos(a)
    return [side*x+w*Math.cos(angle),y-.88*r*Math.sin(a),z-w*Math.sin(angle)]
   })
  }),undefined,(i,j)=>{
   if(thumb)return j>6?0x323d49:j===6?0x775332:TAN
   if(i>=8)return i===8?0x835632:i===9?0xbc8954:0xa5784a
   if(i===4||i===7)return 0x20262d
   return j===3||j===9?0x171d24:0x394550
  })
 }
 for(const [y,b,l,r,slant] of [[.035,.004,.99,1,-.005],[.011,0,1.06,1.04,-.003],[-.012,-.003,.98,.98,.001],[-.032,-.01,.8,.86,.006]]){
  digit([[.042,0,-.018,.015],[.044,0,.005,.015],[.042,0,.021,.0155],[.035,.07,.032,.0145],
   [.027,.17,.036,.012],[.017,.23,.039,.014],[.001,.4,.039,.014],[-.012,.56,.035,.0122],
   [-.022,.67,.029,.013],[-.027,.81,.019,.013],[-.028,.93,.005,.012],[-.025,1,-.006,.011],
   [-.021,1,-.013,.008],[-.019,1,-.016,.004]].map(([x,t,z,w],j)=>[x+(j<4?b:0),y+t*slant,z*l,w*r]))
 }
 digit([[.029,.018,-.046,.023],[.013,.028,-.042,.022],[-.003,.037,-.036,.02],
   [-.017,.043,-.027,.018],[-.027,.046,-.016,.017],[-.032,.048,-.003,.018],
   [-.033,.048,.011,.016],[-.031,.047,.021,.012],[-.029,.046,.026,.006]],true)
 m.bent(0xf5c794,CLOTH,[[side*.021,.035,-.054],[-side*.009,.046,-.043],[-side*.031,.053,-.024],[-side*.041,.052,-.007]],.0013,5)
 return m.done()
}
// Only the two close-up rigs need movable fingers. Never mutate the
// cached geometry that all other skiers use to hold a pole.
function looseGlove(side,closed){
 const relaxed=once('relaxed'+side,()=>hand(side,true)),geometry=closed.clone()
 let previous=0
 return {geometry,pose(amount){
  if(amount===previous)return
  previous=amount
  for(const name of ['position','normal']){
   const attr=geometry.attributes[name],a=closed.attributes[name].array,b=relaxed.attributes[name].array
   for(let i=0;i<a.length;i++)attr.array[i]=lerp(a[i],b[i],amount)
   attr.needsUpdate=true
  }
 }}
}
function stick(side){
 const m=kit()
 // Pole: moulded grip, strap, two-part shaft and a powder basket.
 m.rod(BLACK,RUBBER,[0,-.075,0],[0,.075,0],.0135,.016,16);m.ball(0x323b42,RUBBER,0,.08,0,.021,.015,.021)
 m.rod(BLACK,RUBBER,[0,.081,0],[0,.093,0],.021,.018,20)
 m.rod(ORANGE,SHELL,[0,.093,0],[0,.096,0],.014,.013,20)
 m.rod(0x4d565f,METAL,[0,.096,0],[0,.097,0],.006,.006,12)
 m.rod(ORANGE,SHELL,[0,-.073,0],[0,-.07,0],.014,.014)
 for(let i=0;i<4;i++)m.rod(0x3c474f,RUBBER,[0,-.065+.005*i,0],[0,-.063+.005*i,0],.015,.015)
 m.bent(NAVY,CLOTH,[[0,.066,-.012],[side*.035,.05,-.055],[side*.03,-.02,-.075],[0,-.045,-.03]],.005,6)
 m.rod(0x2b3138,METAL,[0,-1.06,0],[0,-.07,0],.0058,.0085);m.rod(ORANGE,SHELL,[0,-.5,0],[0,-.3,0],.0084,.0089);m.rod(WHITE,SHELL,[0,-.29,0],[0,-.27,0],.0092)
 m.add(new T.TorusGeometry(.042,.0055,6,24),BLACK,RUBBER,new T.Matrix4().makeRotationX(Math.PI/2).setPosition(0,-1.03,0))
 for(let i=0;i<4;i++)m.rod(BLACK,RUBBER,[0,-1.02,0],[.042*Math.cos(i*Math.PI/2),-1.03,.042*Math.sin(i*Math.PI/2)],.004)
 m.rod(STEEL,METAL,[0,-1.1,0],[0,-1.05,0],.002,.005)
 return m.done()
}
// The hood trim and drawcords share their pattern with the upper
// storm flap. The lower part is sewn to a moving jacket instead.
function stormFlap(bib){
 const height=bib===14?.097:bib===27?.052:.114
 return (a,t,r)=>{
  const x=Math.sin(a),z=Math.cos(a),fold=.005*Math.cos(a*6+t*3)*x*x
  const top=height-.019*z-.008*x*x
  const gather=.008*(1-S(t,.18,.65))*z*z
  return [x*(.134-.017*t+r+fold),lerp(-.078,top,t),.035+z*(.126-.014*t+r+fold+gather)]
 }
}
// A roomy hood, cut to go over the helmet, hanging down the back.
function hood(bib=0){
 if(bib!==14&&bib!==27&&bib!==36)bib=0
 const m=kit()
 // Fold the shell back over itself around the neck. The inner lining
 // remains visible beneath the rim, and the loose centre sags over the lid.
 const profile=[[.018,0],[.026,.018],[.02,.032],[.002,.036],[-.014,.028],
  [-.021,.009],[-.018,-.028],[-.044,-.068],[-.039,-.1],[0,-.111],
  [.017,-.095],[.024,-.07],[.011,-.049],[.023,-.026]]
 const rim=[]
 const panels=Array.from({length:33},(_,i)=>{
  const a=lerp(-.79,Math.PI+.79,i/32),x=Math.cos(a),z=Math.sin(a)
  const roll=bib===14?.77:bib===27?1.32:1
  const lift=bib===14?.009:bib===27?-.021:bib===36?.024:0
  const rise=.037+.014*x*x-.018*z*z+.005*Math.cos(a*4+.4)+lift
  const tuck=.42+.58*S(Math.min(i,32-i),0,5)
  const edge=(r,h)=>[x*(.127+r*tuck*roll),rise+h*tuck*roll,-.028-z*(.104+r*tuck*roll)]
  if(i%3===1)rim.push(edge(.025,.022))
  return profile.map(([r,h],j)=>edge(r+.005*Math.sin(a*6+j*.61),h))
 })
 m.loft(COAT,CLOTH,panels,undefined,(_,j)=>j>=4&&j<=9?NAVY:null)
 m.add(new T.TubeGeometry(new T.CatmullRomCurve3(rim.map(p=>v(...p))),38,.0034,6),NAVY,CLOTH)
 if(bib){
  const shape=stormFlap(bib)
  // Bound top edge. The cord loops below remain accessible in gloves.
  const tape=Array.from({length:31},(_,i)=>v(...shape((i-15)*.126,.985,.003)))
  m.add(new T.TubeGeometry(new T.CatmullRomCurve3(tape),32,.002,5),BLACK,CLOTH)
  const at=t=>shape(-.07,t,.014)
  m.rod(STEEL,METAL,shape(0,.945,.009),at(.91),.006,.004,6)
  m.bent(ORANGE,CLOTH,[at(.92),at(.71),shape(-.14,.69,.014),at(.87)],.0026,5)
  for(const k of signs){
   const [x,y,z]=shape(k*.9,.76,.006)
   m.rod(BLACK,RUBBER,[x-.004*k,y,z-.004],[x+.003*k,y,z+.003],.007,.006,8)
   m.bent(NAVY,CLOTH,[[x,y,z],[x+.008*k,y-.019,z+.003],[x+.015*k,y-.016,z],[x+.007*k,y,z]],.0022,5)
  }
 }
 return m.done()
}
function addShovelHandle(m){
 m.rod(ORANGE,SHELL,[.085,.14,-.14],[.085,.335,-.115],.013,.013,14)
 m.rod(ORANGE,SHELL,[.045,.338,-.115],[.125,.338,-.115],.014,.014,14)
}
function packedShovel(){
 const m=kit()
 addShovelHandle(m)
 return m.done()
}
// Touring pack: y up the back, z towards the skier. Roll top, front pocket,
// side straps, and a shovel handle and probe showing.
function pack(guide,withShovel=true,bib=0){
 const m=kit()
 // Loose sides bulge between the compression straps. The pocket at the
 // rear tapers toward the base, leaving the stronger boot fabric exposed.
 const panel=(color,rows)=>m.loft(color,CLOTH,rows.map(([y,w,z,d])=>Array.from({length:24},(_,j)=>{
  const a=j*Math.PI/12,bias=t=>Math.sign(t)*Math.pow(Math.abs(t),.64)
  const ripple=Math.sin(a*5+y*21)*.0024+Math.cos(3*a-y*52)*.0021
  return [bias(Math.cos(a))*(w+ripple),y,z+bias(Math.sin(a))*(d+ripple)]
 })))
 panel(PACK,[[-.223,.087,-.069,.048],[-.205,.122,-.07,.072],[-.16,.135,-.074,.081],[-.102,.132,-.074,.08],[-.044,.139,-.075,.082],[.064,.14,-.072,.081],[.102,.133,-.071,.078],[.139,.137,-.07,.081],[.184,.131,-.065,.077],[.208,.108,-.056,.057]])
 panel(bib===14?COAT:bib===27?0x324265:bib===36?NAVY:0x42505e,[[-.19,.069,-.143,.016],[-.167,.091,-.15,.023],[-.109,.102,-.151,.026],[-.04,.111,-.15,.027],[.067,.112,-.148,.028],[.101,.093,-.144,.022],[.112,.074,-.134,.014]])
 // Roll-top cinched at the centre, with a folded lip above the buckle.
 panel(PACK,[[.158,.113,-.068,.064],[.172,.119,-.072,.069],
  [.207,.128,-.073,.075],[.221,.121,-.07,.068],[.24,.103,-.063,.052],[.248,.083,-.059,.038]])
 panel(bib===27?COAT:0x46525b,[[.185,.121,-.071,.071],[.192,.128,-.074,.076],[.198,.126,-.074,.076],[.202,.122,-.074,.071]])
 m.soft(0x1d2328,CLOTH,0,0,.005,.23,.4,.03,.014)
 m.bent(BLACK,CLOTH,[[-.044,.245,-.065],[-.033,.27,-.054],[.033,.27,-.054],[.044,.245,-.065]],.007,7)
 m.soft(BLACK,CLOTH,0,.157,-.152,.034,.07,.012,.004,[.18,0,0])
 m.soft(0x69717a,METAL,0,.146,-.161,.041,.028,.009,.003)
 m.soft(BLACK,RUBBER,0,.146,-.167,.03,.011,.005,.002)
 for(const s of signs){
  m.bent(BLACK,RUBBER,[[s*.077,-.168,-.168],[s*.101,-.067,-.17],[s*.107,.068,-.164],[s*.077,.1,-.162],[0,.105,-.161]],.005,6)
  // Reflective piping returns through the vertical gear loops.
  m.bent(0x98abba,CLOTH,[[s*.064,-.148,-.174],[s*.086,-.072,-.176],[s*.091,.058,-.173],[s*.07,.079,-.174]],.0033,6)
  m.soft(BLACK,CLOTH,s*.066,.017,-.179,.019,.106,.007,.002,[0,0,-s*.13])
  for(const y of [-.02,.02,.061])m.soft(0x677381,CLOTH,s*(.064+y*.13),y,-.184,.019,.005,.004,.001)
 }
 m.bent(ORANGE,CLOTH,[[.088,.097,-.165],[.094,.045,-.185],[.1,.046,-.18],[.093,.097,-.166]],.0036,6)
 if(bib===14){
  // A low-profile stretch pocket. Its reverse-coil zipper curves up
  // to a garage so the glove loop lies flat against the shell.
  const path=[[-.071,-.145,-.169],[-.046,-.093,-.178],[.003,-.041,-.18],[.039,.02,-.18],[.05,.075,-.173]]
  m.bent(NAVY,RUBBER,path,.008,7)
  m.bent(0xc3d2db,CLOTH,path.map(([x,y,z])=>[x,y,z-.007]),.0016,5)
  m.soft(BLACK,CLOTH,.048,.069,-.18,.027,.039,.014,.006,[0,0,-.17])
  m.bent(ORANGE,CLOTH,[[.039,.055,-.184],[.016,.005,-.19],[.029,.006,-.19],[.046,.055,-.184]],.004,6)
 }else if(bib===27){
  // Diagonal ski carry strap, wrapped around the pocket. The sides of
  // the reinforced ladder lock stand proud of the lower webbing.
  const path=[[-.079,.077,-.168],[-.062,.054,-.187],[-.029,.011,-.187],
   [.012,-.045,-.183],[.048,-.094,-.183],[.078,-.136,-.17],[.084,-.149,-.159]]
  m.loft(COAT,CLOTH,path.map(([x,y,z])=>
   [[-.018,0],[-.016,-.004],[.016,-.004],[.018,0],[.016,.004],[-.016,.004]]
   .map(([w,h])=>[x+.806*w,y+.592*w,z+h])),undefined,(_,j)=>j===1?0x93afcc:null)
  m.soft(BLACK,RUBBER,.028,-.067,-.188,.053,.046,.017,.007,[0,0,.634])
  for(const k of signs)m.soft(ORANGE,SHELL,.028+k*.007,-.067-k*.01,-.198,.039,.007,.006,.003,[0,0,.634])
  m.soft(PACK,CLOTH,-.074,.074,-.181,.047,.03,.013,.004,[0,0,.634])
 }else{
  // Two lengths of tensioned cord thread through reinforced loops.
  // The lower run goes under the upper one where they cross.
  for(const s of signs){
   m.bent(bib===36?ORANGE:0x151c24,RUBBER,[[s*.069,.008,-.181],[0,-.038,-.189-s*.003],[-s*.073,-.077,-.182]],.0034,6)
   m.soft(0x191f28,CLOTH,s*.072,-.075,-.178,.026,.021,.014,.006,[0,0,s*.4])
   m.soft(0x798692,SHELL,s*.073,-.075,-.186,.013,.006,.003,.001,[0,0,s*.4])
   m.bent(0x63707b,RUBBER,[[s*.075,-.139,-.168],[s*.049,-.158,-.174],[0,-.165,-.175]],.003,6)
  }
  m.soft(0x242b2d,RUBBER,.014,-.044,-.192,.027,.02,.014,.006,[0,0,.4])
  m.soft(ORANGE,SHELL,.014,-.044,-.2,.015,.007,.004,.002,[0,0,.4])
  m.soft(COAT,CLOTH,0,-.122,-.178,.067,.032,.005,.002)
  for(const k of signs)m.soft(0xd2dfe4,CLOTH,k*.009,-.122,-.182,.006,.025,.003,.001,[0,0,k*.73])
 }
 if(guide){
  // A hank of rope folded across the lid and held by the centre strap.
  for(let i=0;i<8;i++){
   const loop=new T.CatmullRomCurve3(Array.from({length:32},(_,j)=>{
    const a=j*Math.PI/16,x=Math.cos(a),y=Math.sin(a)
    return v(x*(.197+.006*(i%4)),.205+.047*y-.128*x*x+.012*(i%4),-.167-.012*Math.floor(i/4)-.016*x*x-.009*y)
   }),true)
   m.add(new T.TubeGeometry(loop,64,.006,7,true),i%3?0xff6515:0xff9a22,CLOTH)
  }
  m.soft(BLACK,CLOTH,0,.219,-.181,.036,.158,.043,.012)
  m.soft(STEEL,METAL,0,.204,-.204,.044,.026,.008,.003)
  // White GUIDE lettering on the rear pocket. Local -X reads right from behind.
  m.soft(0x102640,CLOTH,0,-.071,-.18,.196,.062,.006,.003)
  const rows=['1111 1001 111 1110 1111','1000 1001 010 1001 1000','1011 1001 010 1001 1110','1001 1001 010 1001 1000','1111 1111 111 1110 1111']
  rows.forEach((row,i)=>{
   for(const run of row.matchAll(/1+/g)){
    const w=run[0].length
    m.add(new T.PlaneGeometry(w*.0075,.0085),WHITE,CLOTH,new T.Matrix4().makeTranslation((row.length/2-run.index-w/2)*.0075,-.071+(2-i)*.0085,-.184))
   }
  })
 }
 // Compression straps wrap around the outer corners. Their stitching
 // catches the light on the turns even when the rear pocket faces away.
 for(const k of signs){
  for(const band of signs){
   const arc=[[.105,.007,.13],[.129,-.018,.116],[.139,-.047,.104],
    [.141,-.085,.095],[.134,-.119,.09],[.12,-.143,.085],[.092,-.163,.075],[.078,-.169,.072]]
   const loop=arc.map(([x,z,y],i)=>{
    const a=1.6*S(i,3,7),out=Math.cos(a),back=-Math.sin(a)
    return [[.004,-.009],[.004,.009],[.002,.012],[-.004,.012],[-.004,-.012],[.002,-.012]].map(([r,h])=>
     [k*(x+r*out),band*y+k*h,z+r*back])
   })
   m.loft(0x151d27,CLOTH,loop,undefined,(_,j)=>j===2?0x84949c:null)
   m.soft(0x7a8994,METAL,k*.144,.103*band,-.05,.009,.031,.028,.003,[band*.28,0,0])
   m.soft(BLACK,RUBBER,k*.149,.103*band,-.05,.004,.018,.016,.001,[band*.28,0,0])
  }
  // Padded load lifters sit astride the hood and disappear into the yoke.
  const yoke=[[.16,.155,-.013],[.126,.196,.015],[.122,.224,.056],
   [.116,.236,.093],[.103,.224,.129],[.098,.193,.161]]
  m.loft(BLACK,CLOTH,yoke.map(([x,y,z],i)=>{
   const a=1.1-.39*i
   return [[-.022,0],[-.019,.008],[-.012,.011],[.013,.011],[.022,.004],[.02,-.009],[-.019,-.009]]
    .map(([w,r])=>[k*x+w,y+r*Math.cos(a),z-r*Math.sin(a)])
  }),undefined,(_,j)=>j===1||j===4?0x55616d:null)
 }
 if(!bib&&withShovel)addShovelHandle(m)
 for(const k of signs)m.bent(ORANGE,CLOTH,[[k*.05,.21,-.125],[k*.052,.255,-.09],[k*.05,.245,-.02]],.005,6)
 panel(PACK,[[-.235,.117,-.025,.027],[-.225,.148,-.021,.034],
  [-.193,.153,-.018,.043],[-.17,.142,-.02,.035],[-.164,.109,-.022,.024]])
 // Narrow the upper pack with its compression straps, leaving both
 // the snow contact corners and the shovel in their original positions.
 const scale=bib===14?-.138:bib===27?.052:bib===36?-.045:0
 if(scale)m.taper(scale)
 if(bib&&withShovel)addShovelHandle(m)
 return m.done()
}
// Hardware rides on the same local frame as the jacket waist.
function rack(){
 const m=kit()
 m.soft(BLACK,CLOTH,0,0,.173,.089,.057,.022,.006)
 m.soft(STEEL,METAL,0,0,.187,.055,.034,.01,.004)
 m.soft(BLACK,CLOTH,0,0,.194,.035,.017,.007,.002)
 for(const k of signs){
  m.bent(0x282d34,CLOTH,[[k*.15,0,.126],[k*.222,-.063,.02],[k*.18,0,-.099]],.009)
  for(let i=0;i<2;i++){
   const x=k*(.224+i*.009),z=.049-i*.063
   m.bent(i?STEEL:0xff7721,METAL,[[x,-.045,z],[x,-.058,z+.023],[x,-.142,z+.006],[x,-.142,z-.017],[x,-.069,z-.016],[x,-.045,z]],.006)
   m.rod(STEEL,METAL,[x,-.085,z+.021],[x,-.117,z+.014],.009)
  }
 }
 m.bent(0xff6021,CLOTH,[[0,-.018,.183],[.022,-.078,.202],[0,-.128,.193],[-.022,-.078,.202],[0,-.018,.183]],.01)
 return m.done()
}
function hips(guide){const m=kit();m.ball(guide?NAVY:PANTS,CLOTH,0,-.02,.0,.158,.125,.112);return m.done()}
// Cloth is a grid of rings, bent into shape again every frame.
function sleeve(part,rows,sides,side=1){
 // One additional row of knitted liner spans from the wrist seam into
 // the glove, independently of the direction the pole is pointing.
 const last=rows+(part===2?1:0)
 const n=(last+1)*(sides+1),g=new T.BufferGeometry(),pos=new Float32Array(n*3),nor=new Float32Array(n*3),surf=[],tint=[],ix=[]
 for(let j=0;j<=last;j++)for(let i=0;i<=sides;i++){surf.push(CLOTH,i/sides,j/rows,part);tint.push(side,1,1);if(j<last&&i<sides){const a=j*(sides+1)+i;ix.push(a,a+1,a+sides+1,a+1,a+sides+2,a+sides+1)}}
 g.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));g.setAttribute('normal',new T.BufferAttribute(nor,3).setUsage(T.DynamicDrawUsage))
 g.setAttribute('surf',new T.Float32BufferAttribute(surf,4));g.setIndex(ix)
 const circleX=new Float64Array(sides+1),circleZ=new Float64Array(sides+1)
 for(let i=0;i<=sides;i++){
  const w=i/sides*Math.PI*2
  circleX[i]=Math.cos(w);circleZ[i]=Math.sin(w)
 }
 // Cut the cloth once in material coordinates. Long bias folds run into the
 // seams and the shorter pleats fan out from the joint. On flexion only
 // the compressed side of the sleeve gathers. The first and last rings
 // stay circular to meet the shoulder, glove and boot.
 const cut=new Float32Array(n),pleat=new Float32Array(n)
 const drapeBias=part===1||part===2?new Float32Array(n):null
 const hemLift=part===1?new Float32Array(n):null
 for(let j=0;j<=rows;j++)for(let i=0;i<=sides;i++){
  const u=(i%sides)/sides*2*Math.PI,t=j/rows,h=j*(sides+1)+i
  const x=circleX[i],z=circleZ[i],bias=Math.sin(u*2+part*1.6)
  const hem=S(t,.0,.08)*(1-S(t,.94,1)),a=part===1?.175:.5
  const joint=Math.exp(-(((t-a)/.145)**2)),cuff=Math.exp(-(((t-.83)/.095)**2))
  const fold=Math.sin(t*56+x*2.6+z*2+bias*.9)+.44*Math.cos(t*39-z*4)
  // Keep the sleeve centred on the two straight bones. Only the
  // articulated elbow gathers more cloth on the inside of the bend.
  const elbow=part===2?1-S(Math.abs(t-.5),.09,.15):1
  const drape=.021*Math.cos(u*6+t*3)+.019*Math.sin(u*4-t*8)+.012*Math.cos(t*31+bias*1.4)
  const ridge=lerp(Math.sin(t*56+bias*2),fold,elbow)
  // Two outer lobes of the plait alternately roll across the centre.
  const weave=part===4?S(t,.035,.15)*(1-S(t,.815,.87)):0
  cut[h]=part===4?1+weave*(.19*Math.sin(u)*Math.sin(t*56)+.1*Math.cos(2*u+t*52))
    +.045*Math.cos(5*u-t*16):
    1+hem*(drape+ridge*((part===1?.046:.022)*joint+.043*cuff))
  pleat[h]=part===4?0:.056*joint*fold*hem*elbow
  let profile=1
  if(part===1){
   // Cut the back longer. The drawcord rolls the fabric under the
   // edge, leaving a little more room across the seat than at the zip.
   const front=.5+.5*z,flank=x*x,sideSeam=flank*flank
   const roll=Math.exp(-(((t-.044)/.029)**2))
   const seam=Math.exp(-(((t-.112-.035*z)/.035)**2))
   const waist=Math.exp(-(((t-.22)/.154)**2))
   const biasLine=47*t-3.25*z+1.6*x+1.14*bias
   const diagonal=Math.cos(biasLine)-.32*Math.cos(2*biasLine)
   const ease=.015*Math.sin(u*9+1.9*z)+.011*Math.cos(u*6+2.7*x)
   const edge=1-S(t,.015,.32)
   hemLift[h]=edge*(.011*front+.009*flank+.006*Math.sin(3*u-.45))
   // Broad panel tension replaces the continuous radial ribs.
   cut[h]=1+hem*drape*.78+edge*(ease-.045*(1-S(t,0,.058)))+.024*roll-.022*seam
   const pocket=Math.sin(38*t+5.4*z-3.1*x+bias)
   drapeBias[h]=waist*(.052*diagonal*(.26+.74*front)+.031*pocket*sideSeam)
   // A diagonal gusset gathers below the sleeve. Leave the zipper flat.
   const underarm=Math.exp(-(((t-.626-.048*z)/.114)**2))*sideSeam
   cut[h]+=underarm*(.026*Math.cos(51*t+3.1*z)-.042)
   drapeBias[h]+=underarm*(.036*pocket-.014)
   tint[3*h+1]=1-.092*seam-.084*underarm-.11*(1-S(t,0,.04))
  }
  if(part===2){
   // A flattened shoulder cap tapers into the upper arm. Bias the
   // crease lines toward the elbow from each side of the sleeve.
   const cap=hem*(1-S(t,.16,.34))
   const fan=(t-.5)*(62+16*z)+x*1.65+bias*.8
   const tuck=Math.sin(fan)-.36*Math.cos(2*fan)
   profile+=cap*(.037*Math.cos(2*u)-.062)
   const tab=S(t,.83,.88)*(1-S(t,.92,.966))
   const gathers=Math.cos(8*u-6*t)*cuff*(1-S(t,.82,.875))
   cut[h]+=profile-1+.028*joint*elbow*tuck+.052*gathers+tab*(.055+.065*S(-x,.4,.92))
   pleat[h]=joint*elbow*(.038*fold+.053*tuck)
   const gusset=Math.exp(-(((t-.179)/.082)**2))*hem*(1-S(t,.25,.32))
   drapeBias[h]=gusset*(.069*Math.cos(49*t+2.4*x-1.6*z)-.074)
  }
  if(part===3){
   // The boot supports a roll of excess shell fabric. Interrupted
   // diagonal pleats bunch above it, one pattern for each trouser leg.
   const lean=side*x-.4*z
   const dip=(t-.85+.038*lean+.017*bias)/.034
   const roll=(t-.901+.026*lean-.012*bias)/.045
   cut[h]+=hem*(.087*Math.exp(-roll*roll)-.085*Math.exp(-dip*dip))
  }
  // Store the skylight lost in the narrow valleys of the cloth in the
  // spare green channel. Its coordinates stay attached during bending.
  if(part===2||part===3)tint[3*h+1]=1-.2*clamp((profile-.026-cut[h])*11,0,1)
 }
 g.setAttribute('tint',new T.Float32BufferAttribute(tint,3))
 // Fit each arm into the posed yoke. The shoulder surface is already
 // sampled in the coat pass, so transfer its tangent frame once per pose.
 const yoke=part===1?{center:v(),side:v(),front:v(),up:v()}:null
 function shape(ring,bend,palm,jacket,fit){
  const yokeFit=jacket?.yoke,reach=yokeFit?v():null
  for(let j=0;j<=rows;j++){
   const [c,a,b]=ring(j/rows)
   if(yoke&&j===Math.round(rows*.78)){
    yoke.center.copy(c);yoke.side.copy(a);yoke.front.copy(b)
    yoke.up.crossVectors(b,a).normalize()
   }
   const dx=bend?bend.dot(a)/(a.length()||1):0,dz=bend?bend.dot(b)/(b.length()||1):0
   // Carry the underarm seams into the body as the elbow comes in.
   // The top ring and bone landmarks are left exactly centred.
   const sleeveFit=yokeFit&&j>0&&j<rows*.32
   if(sleeveFit)reach.subVectors(yokeFit.center,c).normalize()
   const innerX=sleeveFit?reach.dot(a)/a.length():0,innerZ=sleeveFit?reach.dot(b)/b.length():0
   const lower=fit&&j<rows*.51
   const tension=lower?1-S(j/rows,.035,.30):0
   const belt=lower?1-S(j/rows,.225,.51):0
   for(let i=0;i<=sides;i++){
    const h=j*(sides+1)+i,k=h*3
    let f=cut[h]+pleat[h]*clamp(dx*circleX[i]+dz*circleZ[i],-.32,1.35)
    if(sleeveFit)f+=drapeBias[h]*S(innerX*circleX[i]+innerZ*circleZ[i],-.22,.76)
    if(fit)f+=drapeBias[h]*(fit.mean+fit.bias*circleX[i])
    const x=circleX[i]*f,z=circleZ[i]*f
    pos[k]=c.x+a.x*x+b.x*z;pos[k+1]=c.y+a.y*x+b.y*z;pos[k+2]=c.z+a.z*x+b.z*z
    if(lower)fit.drape(pos,k,hemLift[h],tension,belt,circleX[i],circleZ[i])
   }
  }
  const W=sides+1
  if(fit){
   // Share the tension along each ring, including across the UV seam.
   // The normal buffer is scratch space until the final surface pass.
   const influence=Math.min(.205,.205*(sides/40)**2)
   for(let j=0;j<rows*.51;j++){
    const start=j*W*3,end=start+sides*3
    for(let k=start;k<end;k++){
     const prev=k<start+3?k+3*sides-3:k-3
     nor[k]=pos[k]+influence*(pos[prev]+pos[k+3]-2*pos[k])
    }
    for(let k=start;k<end;k++)pos[k]=nor[k]
    for(let axis=0;axis<3;axis++)pos[end+axis]=nor[start+axis]
   }
  }
  if(palm){
   const first=rows*W*3,opposite=first+Math.round(sides/2)*3
   for(let axis=0;axis<3;axis++){
    const centre=(pos[first+axis]+pos[opposite+axis])*.5
    const origin=palm.getComponent(axis)-centre*.44
    for(let i=0;i<W;i++){
     const k=first+3*i+axis
     pos[k+3*W]=origin+pos[k]*.44
    }
   }
  }
  for(let j=0;j<=last;j++)for(let i=0;i<=sides;i++){
   const k=j*W+i,l=j*W+(i===0?sides-1:i-1),r=j*W+(i===sides?1:i+1),d=j?k-W:k,u=j<last?k+W:k
   const ax=pos[r*3]-pos[l*3],ay=pos[r*3+1]-pos[l*3+1],az=pos[r*3+2]-pos[l*3+2],bx=pos[u*3]-pos[d*3],by=pos[u*3+1]-pos[d*3+1],bz=pos[u*3+2]-pos[d*3+2]
   const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,q=Math.sqrt(x*x+y*y+z*z)||1
   nor[k*3]=x/q;nor[k*3+1]=y/q;nor[k*3+2]=z/q
  }
  if(jacket?.yoke){
   // Blend toward the normal of an ellipsoid fitted to the jacket.
   // The closest vertices inherit the slope of the shoulder panel,
   // then gradually peel away from it as the arm reaches outward.
   const {center,side,front,up}=jacket.yoke
   const lateral=side.clone().multiplyScalar(1/side.lengthSq())
   const depth=front.clone().multiplyScalar(1/front.lengthSq())
   const delta=v(),target=v(),n=v()
   for(let j=0;j<rows*.24;j++)for(let i=0;i<W;i++){
    const k=3*(j*W+i)
    delta.fromArray(pos,k).sub(center)
    const x=delta.dot(lateral),z=delta.dot(depth),h=Math.max(0,delta.dot(up)/.134)
    const stitch=(1-S(x*x+z*z+h*h,1,1.88))*(1-S(j/rows,.06,.24))
    if(stitch<=0)continue
    target.copy(lateral).multiplyScalar(x).addScaledVector(depth,z).addScaledVector(up,h/.134).normalize()
    n.fromArray(nor,k)
    n.lerp(target,.86*stitch*S(n.dot(target),-.64,.12)).normalize().toArray(nor,k)
   }
  }
  g.attributes.position.needsUpdate=g.attributes.normal.needsUpdate=true
 }
 return {g,shape,yoke,rows,sides}
}
// A pack suspension cut on the athlete’s jacket. Each vertex is pinned
// to one actual coat triangle. Store its three weights at fitting time
// so the tapes inherit folds, compression and twist without another solve.
// Append to the existing shell draw, including in the silhouette pass.
function suspension(coat,bib){
 const {g,rows,sides}=coat,base=g.attributes.position.count
 const index=Array.from(g.index.array),color=Array.from(g.attributes.tint.array),surf=Array.from(g.attributes.surf.array)
 const face=0x323d49,edge=0x192331,web=0x242c35
 const sternum=bib===14?.693:bib===27?.603:.648
 const span=bib===14?.017:bib===27?.018:.02
 const bindings=[]
 function pin(u,t,h,tone,x,y,kind=CLOTH,anchor=null,part=kind===CLOTH?5:0){
  const i=(u-Math.floor(u))*sides,j=t*rows
  const k=Math.floor(j)*(sides+1)+Math.floor(i)
  let a=i%1,b=j%1,o=k,step=1
  if(a+b>1){o=k+sides+2;step=-1;a=1-a;b=1-b}
  bindings.push({o:o*3,i:(o+step)*3,j:(o+step*(sides+1))*3,a,b,c:1-a-b,h,anchor})
  color.push(...rgb(tone))
  surf.push(kind,x,y,part)
 }
 // Sweep a closed, bevelled section along each sewn panel. The hidden
 // edges sink just inside the coat or the tape onto which they are sewn.
 function strip(rows,section,vertex){
  const start=base+bindings.length,w=section.length
  for(let i=0;i<rows;i++){
   for(let j=0;j<w;j++){
    vertex(i,...section[j])
    const a=start+i*w+j,b=start+i*w+(j+1)%w
    if(i>0)index.push(a-w,b-w,a,b-w,b,a)
   }
  }
  for(const end of [0,rows-1])for(let j=1;j<w-1;j++){
   const k=start+w*end
   if(end)index.push(k,k+j,k+j+1)
   else index.push(k,k+j+1,k+j)
  }
 }
 const pad=[[-.88,-.2,edge],[-1,.35,edge],[-.95,.72,web],[-.78,.9,face],[0,1,face],
  [.78,.9,face],[.95,.72,web],[1,.35,edge],[.88,-.2,edge]]
 // Wider foam over the shoulder, narrow adjustment tape near the hip.
 // The last rings run back to a real attachment on the moving pack.
 const lateral=t=>.087+.034*(1-S(t,.35,.64))+.05*S(t,.59,.893)
 const path=[]
 for(let j=12;j<=28;j++){
  const t=j/34
  path.push([lateral(t),t,.67+.33*S(t,.406,.535),0])
 }
 path.push([.141,.854,1,0],[.166,.878,1,0],[.201,.898,1,0],[.24,.91,1,0],
  [.284,.907,1,0],[.328,.889,.98,.12],[.364,.871,.89,.41],[.397,.853,.81,.76],[.41,.84,.72,1])
 for(const k of signs){
  strip(path.length,pad,(i,w,r,c)=>{
   const [x,t,width,tie]=path[i]
   // At the shoulder the strap turns from travelling up the body
   // to rolling over its top. Rotate its cross section with the bend.
   const angle=Math.atan2(1.7*(path[Math.min(i+1,path.length-1)][0]-path[Math.max(0,i-1)][0]),
    path[Math.min(i+1,path.length-1)][1]-path[Math.max(0,i-1)][1])
   // The coat rings taper sharply near the neck. Compensate for
   // their steeper slope there to keep the foam width consistent.
   const trim=bib===14?.12:bib===27?.24:.31
   const reach=w*span*width*(1-trim*S(i,16,19)*(1-S(i,21,24))),depth=.012*r*width
   const anchor=tie?{x:k*(.089+.019*w),y:.181+depth,z:-.038+depth,mix:tie}:null
   pin(.25-k*(x+reach*Math.cos(angle)),t-1.6*reach*Math.sin(angle),depth,c,w,i*.021,CLOTH,anchor)
  })
 }
 const tape=[[-.85,-.22,edge],[-1,.51,edge],[-.8,1,web],[.8,1,web],[1,.51,edge],[.85,-.22,edge]]
 // The hip belt wraps under both straps and around to the back pad.
 strip(33,tape,(i,w,r,c)=>pin(.25+(i-16)*.025,.36+.029*w,.0075*r,c,w,.026*i))
 // The narrow chest bridge rises onto a keeper on each shoulder pad.
 const bridge=lateral(sternum)
 strip(15,tape,(i,w,r,c)=>{
  const x=(i-7)/7
  pin(.25+x*bridge,sternum+.013*w,.006*r+.009*S(Math.abs(x),.62,.99),c,w,.016*i)
 })
 // Side-release buckles, two contrasting rails, thumb tab and retainers.
 function block(x,y,halfWidth,halfHeight,bottom,height,c,kind=SHELL){
  const q=[[-.86,0],[-1,.23],[-1,.71],[-.82,1],[.82,1],[1,.71],[1,.23],[.86,0]]
  strip(4,q,(i,w,r)=>{
   const along=[-1,-.84,.84,1][i],roll=i===1||i===2?1:.82
   pin(.25+x+along*halfWidth,y+w*halfHeight*roll,bottom+r*height*roll,c,w,along,kind)
  })
 }
 for(const k of signs){
  block(k*bridge,sternum,span*.88,.023,.007,.012,BLACK,RUBBER)
  for(const s of signs)block(k*bridge+span*.43*s,sternum,.0019,.016,.017,.005,0x647182)
 }
 for(const [x,y,a,b,h] of [[.023,sternum,.021,.022,.005],[0,.36,.027,.037,.006]]){
  block(x,y,a,b,h,.011,BLACK,RUBBER)
  for(const k of signs){
   block(x+k*a*.82,y,.0024,b*.8,h+.009,.005,0x697786)
   block(x-a*.09,y+b*.75*k,a*.51,b*.125,h+.01,.004,0x434d58)
  }
  block(x-a*.16,y,a*.42,b*.37,h+.01,.005,y===sternum?ORANGE:0x414d5c)
 }
 // The collar has a curved seam where the two shoulder panels meet.
 // From there the windproof cover and zip blend onto the stiff upper
 // rim. Sharing the seam coordinates prevents the zip from separating
 // when the skier folds over one leg.
 const shape=stormFlap(bib)
 function front(a,t,r,color,kind){
  const [x,y,z]=shape(a,t,r)
  const u=.25-a*.088,top=.762+.126*S(Math.abs(u-.25),0,.116)
  const anchor={x,y,z,hood:true,mix:S(t,0,.68)}
  pin(u,top+.1*t,Math.max(-.008,r+.0025),color,x,y,kind,anchor,0)
 }
 const flap=[[0,-.013],[0,0],[.22,.006],[.47,-.002],[.59,.004],[.84,.001],[.974,.004],[1,0],[1,-.005],[.94,-.01],[.47,-.012]]
 strip(21,flap,(i,t,r)=>front((i-10)*.189,t,r,r<=-.01?BLACK:bib===27?NAVY:COAT,CLOTH))
 const tooth=[[-.034,.001],[-.034,.009],[-.018,.012],[.018,.012],[.034,.009],[.034,.001]]
 const zip=[0,.1,.22,.33,.47,.59,.78,.955]
 strip(zip.length,tooth,(i,a,r)=>front(a,zip[i],r,BLACK,RUBBER))
 const surface=new T.BufferGeometry(),n=base+bindings.length
 const pos=new Float32Array(n*3),nor=new Float32Array(n*3)
 surface.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage))
 surface.setAttribute('normal',new T.BufferAttribute(nor,3).setUsage(T.DynamicDrawUsage))
 surface.setAttribute('surf',new T.Float32BufferAttribute(surf,4))
 surface.setAttribute('tint',new T.Float32BufferAttribute(color,3))
 surface.setIndex(index)
 const target=v()
 function fit(pack,hood){
  pos.set(g.attributes.position.array)
  nor.set(g.attributes.normal.array)
  for(let h=0;h<bindings.length;h++){
   const {i,j,o,a,b,c,h:height,anchor}=bindings[h]
   if(anchor)target.set(anchor.x,anchor.y,anchor.z).applyMatrix4(anchor.hood?hood:pack)
   for(let d=0;d<3;d++){
    const k=3*(base+h)+d
    // Jacket rings wind inward. Lift against their normals.
    const n=nor[i+d]*a+nor[j+d]*b+nor[o+d]*c
    const p=pos[i+d]*a+pos[j+d]*b+pos[o+d]*c-height*n
    pos[k]=anchor?lerp(p,target.getComponent(d),anchor.mix):p
   }
  }
  // The sewn-in bevels have their own surface directions.
  const triangles=surface.index.array
  nor.fill(0,base*3)
  for(let i=g.index.count;i<triangles.length;i+=3){
   const a=triangles[i]*3,b=triangles[i+1]*3,c=triangles[i+2]*3
   const x=pos[b]-pos[a],y=pos[b+1]-pos[a+1],z=pos[b+2]-pos[a+2]
   const u=pos[c]-pos[a],v=pos[c+1]-pos[a+1],w=pos[c+2]-pos[a+2]
   const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
   for(let j=i;j<i+3;j++){
    const k=triangles[j]*3
    nor[k]+=nx;nor[k+1]+=ny;nor[k+2]+=nz
   }
  }
  for(let i=base*3;i<nor.length;i+=3){
   const x=nor[i],y=nor[i+1],z=nor[i+2],s=1/(Math.sqrt(x*x+y*y+z*z)||1)
   nor[i]=x*s;nor[i+1]=y*s;nor[i+2]=z*s
  }
  surface.attributes.position.needsUpdate=surface.attributes.normal.needsUpdate=true
 }
 return {surface,fit}
}
function shapeLimb(surface,a,b,c,out,radius,flat=1,palm,jacket){
 // The bend is rounded, so cloth never creases to a point.
 const curve=t=>{
  const w=.3,s=t*2
  if(s<1-w)return mix(a,b,s)
  if(s>1+w)return mix(b,c,s-1)
  const k=(s-1+w)/(2*w),p=mix(a,b,1-w),q=mix(b,c,w)
  return mix(mix(p,b,k),mix(b,q,k),k)
 }
 const bend=c.clone().sub(b).normalize().sub(b.clone().sub(a).normalize())
 surface.shape(t=>{
  const p=curve(t),d=curve(Math.min(1,t+.02)).sub(curve(Math.max(0,t-.02))).normalize(),x=v().crossVectors(out,d).normalize(),z=v().crossVectors(d,x),r=radius(t)
  return [p,x.multiplyScalar(r),z.multiplyScalar(r*flat)]
 },bend,palm,jacket)
}
const braidRadius=t=>(.035-.018*t)*(1-.32*S(t,.81,.855)+.36*S(t,.88,.93))*(1-.92*S(t,.935,1))
function braid(){
 const surface=sleeve(4,64,16)
 return {g:surface.g,pose:(a,b,c,across)=>shapeLimb(surface,a,b,c,across,braidRadius)}
}
// close: your own arms start nearer than the camera can otherwise see.
function finish(extra,air,u,lamp,top,wear,close=false){
 // Opaque, but drawn with the transparent things, so after the shadow.
 return new T.ShaderMaterial({transparent:true,side:T.DoubleSide,uniforms:{...extra,mode:u.mode,grain:u.grain,top,lamp,...wear},
  vertexShader:`
   attribute vec3 tint;attribute vec4 surf;varying vec3 world,nrm,paint,offset;varying vec4 what;
   ${flexVertex}
   void main(){vec3 n=normal,p=flexBoard(position,n);world=(modelMatrix*vec4(p,1.)).xyz;offset=mat3(modelMatrix)*p+(modelMatrix[3].xyz-cameraPosition);nrm=mat3(modelMatrix)*n;paint=tint;what=surf;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);${close?'gl_Position.z=gl_Position.w*(-.999+.25*min(gl_Position.w,3.));':''}}`,
  fragmentShader:`
   uniform vec3 mode;uniform sampler2D grain,top;uniform float lamp,cliffBounce,raceBib;uniform bool harness;uniform vec3 coat,navy,helmet,accent,pack,hair;
   varying vec3 world,nrm,paint,offset;varying vec4 what;
   uniform vec4 body[9];
   uniform vec2 deposits;
   ${localLight}${air}
   float hash1(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4375.85);}
   float soft1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash1(i),hash1(i+vec2(1.,0.)),f.x),mix(hash1(i+vec2(0.,1.)),hash1(i+1.),f.x),f.y);}
   float line1(float d,float w){float a=max(.00001,.6*fwidth(d));return (1.-smoothstep(max(0.,w-a),w+a,abs(d)))*min(1.,1.45*w/a);}
   float over(float edge,float d){float a=max(.00001,.55*fwidth(d));return smoothstep(edge-a,edge+a,d);}
   // The mountain shadow grid misses objects the size of a knee. Solid
   // angles give the loss of diffuse skylight from nearby body volumes.
   // Project those same volumes along the sun for soft self-shadows.
   vec2 bodyLight(vec3 n,vec3 sun){
    float blocked=0.,shadow=0.;
    for(int i=0;i<9;i++){
     vec3 to=body[i].xyz-world;
     float r=body[i].w,d2=max(dot(to,to),r*r),inv=inversesqrt(d2);
     float facing=clamp(dot(to,n)*inv+.24,0.,1.),along=dot(to,sun);
     blocked+=facing*r*r/d2;
     float cover=1.-smoothstep(.48*r*r,1.63*r*r,d2-along*along);
     shadow=max(shadow,cover*smoothstep(.35*r,1.1*r,along)*min(facing*4.,1.));
    }
    return vec2(1./(1.+.62*blocked),1.-.84*shadow);
   }
   void main(){
    if(shadowView){gl_FragColor=encodeDepth();return;}
    vec3 ray=world-cameraPosition;float dist=length(ray);vec3 eye=-ray/dist,n=normalize(nrm);if(dot(n,eye)<0.)n=-n;
    float kind=floor(what.x+.5),part=floor(what.w+.5),gloss=.05,tight=24.,bump=0.;vec3 c=paint;
    vec2 q=what.yz;
    // Sewn-on parts carry the teal set's colours. Swap in the wearer's own.
    if(kind<.5&&part<.5){if(distance(c,vec3(.078,.459,.486))<.02)c=coat;else if(distance(c,vec3(.086,.2,.235))<.02)c=navy;}
    if(part<.5){if(distance(c,vec3(.141,.169,.192))<.005)c=helmet;else if(distance(c,vec3(.941,.4,.165))<.02)c=accent;else if(distance(c,vec3(.165,.188,.212))<.005)c=pack;else if(distance(c,vec3(.851,.647,.322))<.02)c=hair;}
    #ifdef GUIDE
     vec3 pants=navy;
    #else
     // Salopettes range from a dark fitted bib to a roomier two-tone
     // shell. Keep the abrasion panels darker than the stretch fabric.
     float dye=raceBib==14.?.68:raceBib==27.?.22:raceBib==36.?.56:.43;
     vec3 pants=mix(coat,navy,dye);
    #endif
    const vec3 pale=vec3(.95,.62,.2),ink=vec3(.05,.07,.08),web=vec3(.13,.15,.17);
    if(kind<.5){
     if(part>.5&&part<1.5){
      // Long shell jacket: dark shoulders, taped zips, big pockets, two-way zip.
      float back=abs(q.x-.75),front=abs(q.x-.25);
      float sidePanel=abs(cos(q.x*6.2832));
      float rise=q.y-.07*(1.-smoothstep(0.,.25,back))+.085*sidePanel*sidePanel-.036*line1(front,.093);
      if(raceBib==14.)rise-=.106*sidePanel+.046;
      if(raceBib==27.)rise+=.112-.083*sidePanel;
      if(raceBib==36.)rise+=.22*sidePanel*sidePanel-.031;
      c=mix(coat,navy,over(.7,rise));bump-=.003*line1(rise-.7,.004);
      c=mix(c,ink,line1(front,.0045));bump+=.005*line1(front-.016,.002);
      if(q.y>.5&&q.y<.66){float zip=abs(front-.075-.03*(q.y-.5));c=mix(c,pale,line1(zip,.0032));}
      float px1=abs(front-.115),py1=abs(q.y-.24);float pocket=max(px1/.062,py1/.085);
      bump+=.006*(1.-over(1.,pocket));c=mix(c,coat*.72,line1(pocket-1.,.035));c=mix(c,pale,line1(q.y-.318,.004)*step(px1,.05));
      c=mix(c,coat*.82,line1(q.y-.045,.003));bump-=.003*line1(q.y-.045,.006);
      if(raceBib>0.){
       // A little lost skylight along the contact edges of real webbing.
       float path=.087+.034*(1.-smoothstep(.35,.64,q.y))+.05*smoothstep(.59,.893,q.y);
       float width=raceBib==14.?.017:raceBib==36.?.020:.018;
       float strap=line1(front-path,width+.007)*smoothstep(.33,.38,q.y)*(1.-smoothstep(.803,.869,q.y));
       float sternum=raceBib==14.?.693:raceBib==27.?.603:.648;
       float band=line1(q.y-sternum,.018)*(1.-smoothstep(.082,.109,front));
       c*=1.-.28*max(max(strap,band),line1(q.y-.36,.035));
       // Match the storm flap with a curved triangular piece of the
       // same shell cloth. Its bias seam sits below the moving collar.
       float neck=q.y-.762-.126*smoothstep(.0,.116,front);
       float inset=(1.-smoothstep(.095,.135,front))*over(0.,neck);
       c=mix(c,raceBib==27.?navy:coat,inset);
       c=mix(c,ink,line1(front,.0045)*inset);
       float seam=line1(neck,.0024)*(1.-smoothstep(.074,.10,front));
       c*=1.-.33*seam;
       bump-=.0018*seam;
      }else{
       float strap=line1(front-.098+.035*smoothstep(.55,.9,q.y),.017)*step(.36,q.y)*step(.0,.25-front);
       strap=max(strap,line1(q.y-.66,.007)*step(front,.09));strap=max(strap,line1(q.y-.36,.02)*step(front,.24));
       c=mix(c,web,strap);bump+=.008*strap;
       c=mix(c,accent,line1(front-.098,.007)*line1(q.y-.6,.018)*step(q.x,.25));
      }
     }else if(part>1.5&&part<2.5){
      // Extend the dark yoke farther down the outside of the arm.
      float yoke=q.y-.196-.091*sin(q.x*6.2832)-.034*cos(q.x*12.5664);
      if(raceBib==14.)yoke+=.066;
      if(raceBib==27.)yoke-=.135-.055*cos(q.x*12.5664);
      if(raceBib==36.)yoke-=.075+.044*sin(q.x*6.2832);
      c=mix(navy,coat,over(0.,yoke));bump-=.003*line1(yoke,.004);
      c=mix(c,coat*.7,line1(yoke-.015,.0026));
      #ifdef GUIDE
       c=mix(c,vec3(.98),line1(q.y-.29,.046));
      #endif
      c=mix(c,coat*.72,over(.86,q.y));c=mix(c,ink,over(.925,q.y));
      c=mix(c,pale,line1(q.y-.33,.05)*line1(q.x-.5,.004));bump-=.002*line1(q.x-.5,.006);
      float panel=abs(q.x-.5);
      float guard=.805+.048*cos(panel*6.2832);
      if(raceBib==36.)guard-=.215*(1.-smoothstep(.05,.46,panel));
      c=mix(c,mix(coat,navy,.68),over(guard,q.y));
      c=mix(c,navy,line1(q.y-guard,.0035));
      c=mix(c,vec3(.69,.78,.81),line1(q.y-guard-.014,.004)*line1(panel,.115));
      c=mix(c,accent,line1(q.y-guard-.014,.004)*line1(panel-.142,.012));
      float vent=abs(panel-.146-.115*(q.y-.55));
      c=mix(c,navy,line1(vent,.009)*line1(q.y-.63,.112));
      c=mix(c,accent,line1(vent,.007)*line1(q.y-.73,.019));
      // Reinforced cuff and contrasting bartacks on the adjustment tab.
      float cuff=line1(q.y-.92,.043);
      float stitch=line1(abs(q.y-.92)-.031,.0018);
      float dash=.48+.52*smoothstep(-.4,.2,cos(q.x*251.33));
      c=mix(c,web,cuff*.86);
      c=mix(c,mix(ink,pale,.61),stitch*dash*.65);
      c=mix(c,accent,line1(q.y-.91,.014)*line1(abs(q.x-.5)-.24,.006));
      bump+=.002*cuff;
     }else if(part>4.5){
      // Narrow reflective edge stitching and a tight transverse weave.
      float stitch=line1(abs(q.x)-.73,.038);
      float detail=1.-smoothstep(.0012,.005,fwidth(q.y));
      float rib=cos(2100.*q.y)*detail;
      c*=1.+.082*rib;
      c=mix(c,vec3(.62,.68,.72),stitch*(.5+.25*detail*cos(q.y*982.)));
      bump+=.0002*rib+.0008*stitch;
     }else if(part>3.5){
      // Three strands, crossing over each other, and a band near the end.
      float s=abs(fract(q.x*2.)-.5)*2.,plait=abs(fract(q.y*9.+s*.55)-.5)*2.;
      float woven=smoothstep(.04,.14,q.y)*(1.-smoothstep(.8,.87,q.y));
      float lock=mix(.58,smoothstep(.04,.71,plait),woven);
      float fiber=soft1(vec2(q.x*71.+plait*2.*woven,q.y*8.));
      c=hair*(.62+.37*lock+.16*fiber);
      c=mix(c,ink,line1(q.y-.863,.031));
      c=mix(c,accent,line1(q.y-.862,.014));bump+=.0022*lock;
     }else if(part>2.5){
      // Loose bib trousers: side vents, thigh pockets, tough knees and hems.
      float side=min(q.x,1.-q.x);c=pants;c=mix(c,ink,line1(side,.0045)*step(.2,q.y));bump+=.004*line1(side-.018,.003);
      float px1=abs(side-.105),pocket=max(px1/.07,abs(q.y-.27)/.085);
      bump+=.006*(1.-over(1.,pocket));c=mix(c,pants*.7,line1(pocket-1.,.035));c=mix(c,pale,line1(q.y-.215,.004)*step(px1,.05));
      float knee=max(abs(q.x-.25)/.165,abs(q.y-.52+.034*cos(q.x*6.2832))/.14);
      c=mix(c,mix(pants,navy,.54),1.-over(1.,knee));bump-=.001*line1(knee-1.,.03);
      float gaiter=q.y+.1*sin(q.x*6.2832)+.052*cos(q.x*6.2832);
      c=mix(c,navy,over(.85,gaiter));
      c=mix(c,navy,line1(gaiter-.835,.004));c=mix(c,ink,over(.975,q.y));
     }
     // Webbing follows the cloth through flexion, even on a kick turn.
     if(harness&&part>.5&&part<3.5&&(part<1.5||part>2.5)){
      float d=q.y-(part<1.5?.34:.266),w=part<1.5?.048:.024;
      c=mix(c,vec3(.09,.12,.15),line1(d,w));
      c=mix(c,vec3(1.,.38,.055),line1(abs(d)-w*.73,.0045));
      bump+=.006*line1(d,w);
     }
     if(part>.5&&part<3.5){
      // Only fine highlights remain in the shader. The primary folds
      // affect the silhouette in the articulated mesh.
      float delta=part<1.5?(q.y-.16)/.16:(q.y-.5)/.2;
      float joint=exp(-delta*delta);
      vec2 w=vec2(cos(q.x*6.2832),sin(q.x*6.2832))*1.3;
      float a=soft1(vec2(q.y*17.+w.x*1.3,w.y*1.7+part*7.));
      float roll=soft1(vec2(q.y*30.+1.9*w.x+.46*a,w.y*.89+3.));
      bump+=(.0026*(roll-.5)+.0018*(a-.5))*(.65+.6*joint);
      c*=paint.g*(.95+.10*roll);
     }
     float weave=soft1(q*vec2(176.,248.));
     float detail=1.-smoothstep(.002,.012,length(fwidth(q)));
     c*=1.+.14*(weave-.5)*detail;
     gloss=.051+.033*weave*detail;tight=14.+8.*weave;
    }else if(kind<1.5){gloss=.27;tight=58.;}
    else if(kind<2.5){
     // Curved interference coating with a stylised distant ridge. Sample
     // in reflected directions so it stays still as the head turns.
     vec3 r=reflect(-eye,n);
     if(raceBib>0.){
      // A distant arête, its snowfields and a nearer belt of trees.
      // Anchor all three in the reflected direction as the head turns.
      float angle=atan(r.x,r.z)/6.2831853;
      float tooth=abs(fract(angle*8.+.31)-.5);
      float crest=.19-.48*tooth+.106*(soft1(r.xz*9.)-.5)+.063*(soft1(r.xz*31.)-.5);
      float alt=r.y-crest;
      float aa=clamp(.65*fwidth(alt),.007,.095);
      vec3 base=raceBib==14.?vec3(.99,.33,.41):raceBib==27.?vec3(.20,.82,.99):vec3(1.,.61,.12);
      vec3 shade=raceBib==14.?vec3(.24,.044,.21):raceBib==27.?vec3(.042,.11,.34):vec3(.35,.061,.018);
      vec3 zenith=raceBib==14.?vec3(.32,.23,.55):raceBib==27.?vec3(.064,.27,.68):vec3(.61,.17,.08);
      vec3 sky=mix(vec3(.94,.89,.83),zenith,smoothstep(.04,.62,r.y));
      float rib=soft1(r.xz*14.+r.y*2.);
      float neve=smoothstep(.22,.38,.38+alt*.94+.22*(rib-.5));
      vec3 rock=mix(shade,base,.38*neve+.22*rib);
      float forest=-.17+.075*(soft1(r.xz*6.)-.5);
      float tree=.078*(1.-2.*abs(fract(286.*angle)-.5))*smoothstep(.1,.8,soft1(r.xz*38.));
      float woods=smoothstep(-aa,aa,forest+tree-r.y);
      // Rolling banks in reflected space turn from a bright crest to
      // shaded foreground. Vary brightness across the mirror as it tips.
      float snowline=forest-r.y;
      float bank=soft1(vec2(14.*angle,3.8*r.y)+1.2*r.xz);
      float shoulder=smoothstep(.20,.42,snowline+.16*(bank-.5));
      vec3 snowfield=mix(base,vec3(.95,.94,1.),.26+.24*bank);
      vec3 ground=mix(base,shade,.13+.47*smoothstep(.38,.84,snowline));
      vec3 track=mix(shade,mix(snowfield,ground,shoulder),smoothstep(-.012,.195,snowline));
      c=mix(mix(rock,track,woods),sky,smoothstep(-aa,aa,alt));
     }else{
      float ridge=.11+.38*(soft1(r.xz*4.2)-.5)+.085*(soft1(r.xz*17.)-.5);
      float alt=r.y-ridge;
      vec3 ice=mix(vec3(.95,.45,.12),vec3(.49,.09,.18),smoothstep(-.63,.02,alt));
      ice=mix(ice,vec3(.14,.08,.2),smoothstep(-.17,-.05,alt));
      vec3 sky=mix(vec3(.72,.60,.49),vec3(.095,.29,.62),smoothstep(-.04,.45,alt));
      c=mix(ice,sky,smoothstep(-.09,.1,alt));
     }
     c=mix(c,vec3(.32,.68,.78),.52*pow(1.-clamp(dot(eye,n),0.,1.),2.));
     gloss=1.2;tight=210.;
    }else if(kind<3.5){vec3 r=reflect(-eye,n);c*=.45+.75*smoothstep(-.25,.35,abs(r.y));gloss=.8;tight=70.;}
    else if(kind<4.5){c=texture2D(top,vec2(q.x,1.-q.y)).rgb;gloss=.32;tight=110.;}
    else if(kind<5.5){gloss=.08;tight=20.;}
    else{
     float pebble=soft1(q*340.);
     float polish=soft1(q*68.);
     c*=.89+.10*pebble+.12*polish;bump+=.00048*pebble;
     gloss=.09+.10*polish;tight=16.+17.*polish;
    }
    if(part==0.&&kind!=2.){
     float rub=clamp(2.4*what.w,0.,1.)*(.44+.56*soft1(q*82.));
     c=mix(c,vec3(.69,.7,.68),rub*.19);gloss+=.095*rub;
    }
    // Grains cling to the ankle creases, the recesses beside the boot
    // and the top sheet. Keep this noise in the material's own frame.
    bool hem=part==3.&&q.y>.67,board=kind==4.;
    if(hem||board||part< -2.5){
     bool rightSide=hem?paint.x<0.:(part== -3.||part== -1.);
     float film=rightSide?deposits.x:deposits.y;
     float zone=hem?smoothstep(.67,.97,q.y):(.5+.5*max(0.,n.y));
     if(board)zone*=1.-smoothstep(.08,.38,abs(q.y-.47));
     vec2 cell=board?q*vec2(4.,59.):(hem?q*vec2(21.,28.):q*35.);
     if(rightSide)cell.x+=18.23;
     float crust=.68*soft1(cell+part)+.32*soft1(cell*3.1);
     float dust=film*zone*smoothstep(.53,.8,crust+.055*film);
     c=mix(c,vec3(.86,.91,.97),dust*.86);gloss*=1.-dust*.7;
    }
    // The first-person arms use a displaced skeleton. The shadow body's
    // location would cast false bands across those gloves.
    vec2 local=${close?'vec2(1.)':'bodyLight(n,sunDir())'};
    if(kind<.5||kind>5.5){
     // Lift the surface by the height of its seams and folds.
     vec3 px=dFdx(offset),py=dFdy(offset),r1=cross(py,n),r2=cross(n,px);float det=dot(px,r1),fade=1.-smoothstep(12.,34.,dist);
     vec3 grad=sign(det)*(dFdx(bump)*r1+dFdy(bump)*r2)/max(abs(det),1e-12);
     n=normalize(n-grad*fade*min(1.,.48/max(.001,length(grad))));
    }
    vec3 s=sunDir();float lit=lamp*occlusion(world+n*.03)*local.y;
    vec3 bounce=(skyLight()*.35+sunLight()*.34*lamp)*max(0.,.55-.45*n.y);
    vec3 shine=c*((skyLight()*(.65+.37*n.y)+bounce)*local.x+sunLight()*lit*pow(max(0.,dot(n,s)),.85)*1.1);
    if(kind>1.5&&kind<2.5)shine=c*(.6*skyLight()+vec3(.26)+.5*lamp*sunLight());
    // Broad return from the snow on dark gloves, trousers and sleeves.
    // Work in this shader's display-space palette and preserve night contrast.
    float darkCloth=(1.-smoothstep(.10,.42,max(c.r,max(c.g,c.b))))*(1.-step(1.5,kind));
    shine+=darkCloth*(.7-.3*n.y)*(.048*skyLight()+.055*sunLight()*lamp);
    float rim=pow(clamp(1.-dot(n,eye),0.,1.),4.);
    // Cool skylight reflected from the snowfield on a shaded rock step.
    shine+=cliffBounce*(1.-lit)*skyLight()*(c*(.46-.18*n.y)+.14*rim);
    shine+=sunLight()*lit*gloss*pow(max(0.,dot(reflect(-s,n),eye)),tight)+skyLight()*rim*(.09+gloss*.35)*local.x;
    gl_FragColor=vec4(atmosphere(shine,ray,dist,eye,s),1.);
   }`})
}
// Two bones from a to b with the joint pushed towards dir.
function joint(a,b,l1,l2,dir){
 const d=b.clone().sub(a),L=clamp(d.length(),.05,(l1+l2)*.998);d.normalize()
 const t=(l1*l1-l2*l2+L*L)/(2*L),h=Math.sqrt(Math.max(0,l1*l1-t*t)),o=dir.clone().addScaledVector(d,-dir.dot(d)).normalize()
 return sum([a],[d,t],[o,h])
}
// Shared by the continuous skier and the time-sampled rescue cast.
// Inputs describe the current turn, independent of playback speed.
const U=v(0,1,0)
import {competitorGrip,competitorMotion,competitorPole} from './competitorMotion.js'
export function skiStance({lean,camber,moving,flex,release,brake=0,tuck=0,ready=0,bendKnees=0,transfer=0}){
  const pressure=S(Math.abs(lean),.04,.59),bank=Math.sin(lean)
  // Camber points downhill. Keep the pelvis inside the uphill edges
  // on a traverse and let the turn take over as the skier banks.
  const traverse=moving*S(Math.abs(camber),.08,.44)*(1-S(Math.abs(lean),.15,.55))*(1-ready)*(1-brake)
  const uphill=clamp(camber,-.65,.65)*traverse
  const incline=clamp(lean-.58*camber+1.02*uphill,-.92,.92)
  const counter=clamp(camber*.42+bank*.16,-.32,.32)*moving*(1-tuck)
  // Retract at edge change, then reach out with the new outside ski.
  // Hinge at the hip in the snow frame, keeping the shins against the cuffs.
  const compress=.044*traverse+.067*flex*(1-ready)+.084*release+.073*brake
  const legLength=.77-.044*moving-.026*pressure-.14*tuck-compress-bendKnees+.032*transfer
  const setback=.12+.085*moving+.033*pressure+.12*tuck+.88*compress+.65*bendKnees-.067*transfer
  return {incline,uphill,counter,legLength,setback,pressure,bank,camber,release,tuck,
   bend:.54+.24*moving+1.04*tuck+.07*pressure+.98*compress,
   lead:bank*.115+.135*camber+.092*uphill,width:.13+.014*moving+.043*pressure+.024*brake}
}
export function skiSpine(lean,L,D,bend,normal,glide=1){
 return sum([sum([U,Math.cos(lean*.22)],[L,-Math.sin(lean*.22)]),.84],[D,bend],[normal,.36*glide],[U,-.36*glide]).normalize()
}
export function skiGrip(shoulder,A,B,k,outside,reachForTurn,{pressure,release,camber,tuck}){
 const advance=.15*outside+.105*reachForTurn
 const width=.215+.06*pressure+.04*release+.04*outside+.23*Math.max(0,-k*camber)
 return sum([shoulder],[A,lerp(.305+advance,.435,tuck)],[U,lerp(-.288-.08*outside+.028*reachForTurn,-.115,tuck)],
     [B,k*lerp(width,-.025,tuck)])
}
// Sweep a fixed-length pole back from the glove. For a touch, roll the
// wrist until the steel point just brushes the local snow. At speed the
// baskets fly higher, especially on the inside of a loaded turn.
export function trailPole(grip,k,outside,touch,ankle,{root,snowAt,normal,tangent,L,cross,pressure,pace,tuck=0}){
 const gap=lerp(.18+.21*tuck+.08*S(pace,9,20)-.1*outside,-.012,touch)
 // Give the uphill basket room to pass outside the boot. Solve the
 // remaining fore/aft swing in the ski's longitudinal plane.
 const boot=k*(ankle.dot(L)-grip.dot(L))
 const spread=clamp(Math.max(.19+.11*pressure+.14*touch,boot+.25),.19,.73)
 const span=Math.sqrt(1.1**2-spread**2)
 const axis=height=>{
  const drop=clamp(height,0,span*(.91+.09*touch))
  return sum([normal,drop],[tangent,Math.sqrt(Math.max(0,span*span-drop*drop))],[L,-k*spread]).multiplyScalar(1/1.1)
 }
 let height=grip.dot(normal)+(cross*k*spread-gap)*normal.y
 for(let i=0;i<2;i++){
  const tip=sum([root],[grip],[axis(height),-1.1])
  const error=(snowAt(tip.x,tip.z)+gap-tip.y)*normal.y
  if(Math.abs(error)<.004)break
  height-=error
 }
 return axis(height)
}
// Roll the elbow around the shoulder-to-wrist axis until the sleeve
// clears a plane. The wrist stays attached and both bones keep length.
function swivel(shoulder,wrist,elbow,N,gap){
 if(gap<=0)return
 const line=wrist.clone().sub(shoulder).normalize()
 const offset=elbow.clone().sub(shoulder)
 offset.addScaledVector(line,-offset.dot(line))
 const radius=offset.length()
 const up=N.clone().addScaledVector(line,-line.dot(N))
 const gain=up.length()
 if(gain<.01)return
 up.multiplyScalar(1/gain)
 const along=offset.dot(up),target=Math.min(radius,along+gap/gain)
 elbow.sub(offset)
 offset.addScaledVector(up,-along).setLength(Math.sqrt(Math.max(0,radius*radius-target*target)))
 elbow.addScaledVector(up,target).add(offset)
}
// Ease into a clearance constraint while there is still room to move.
function cushion(gap,room){
 return gap>=room?0:gap<=-room?-gap:(room-gap)**2/(4*room)
}
// The skis keep their two contact solves during a fall. Work in the
// plane of the slope so the same motion can land uphill or downhill.
function fallFrame(motion,root,snowAt,tangent,L,normal,cross){
 const {sign,weight,down,hit,brace,bounce,skid,plant,recovery}=motion
 const N=sum([normal],[L,cross*normal.y]).normalize()
 const side=v().crossVectors(N,tangent).normalize()
 const local=(out,height,forward)=>sum([side,sign*out],[N,height],[tangent,forward])
 const clear=(p,h)=>{
  const y=snowAt(root.x+p.x,root.z+p.z)-root.y+h/N.y
  p.y=Math.max(p.y,y)
  return p
 }
 // Catch an edge, buckle, then slide on the outside of the trousers.
 // The skier props up on the low arm and rocks the hips over the skis.
 // Roll over the supporting arm, then bring the jacket forward over
 // the knees before straightening. Keep the low hand still through
 // the first push and transfer the load to the far pole on the rise.
 const roll=S(recovery,-.08,.22)*(1-S(recovery,.23,.49))
 const rock=S(recovery,.16,.48)*(1-S(recovery,.49,.8))
 const press=S(recovery,-.27,-.025)*(1-S(recovery,.215,.425))
 const prop=S(recovery,.255,.515)*(1-S(recovery,.76,.95))
 const seat=local(.105+.45*down+.044*hit-.053*brace+.037*roll,
  .65-.443*down-.135*brace-.055*hit+.037*bounce,-.25-.084*down-.081*brace+.069*skid+.056*rock)
 clear(seat,.206)
 const back=local(.182+.92*down-.116*brace-.121*roll,.759-.555*down+.102*bounce+.082*roll,
  .68-.92*down+.14*brace+.18*skid+.17*rock).normalize()
 const width=v().crossVectors(back,tangent).normalize()
 const belt=sum([side,1-.67*down],[N,-sign*.69*down],[tangent,.081*sign]).normalize()
 return {
  N,side,local,clear,seat,back,width,belt,prop,press,
  raiseElbow(shoulder,wrist,elbow){
   const gap=clear(elbow.clone(),.095).y-elbow.y
   swivel(shoulder,wrist,elbow,N,gap*N.y)
  },
  // Reach toward the snow with the low hand. The other arm trails
  // behind the impact and sweeps forward to start the recovery.
  catchArm(k,anchor,grip,pole,fore){
   const low=k===sign,w=low?plant:down
   // The upper glove rides above the pelvis. Trail its basket nearly
   // along the slope so the shaft passes over the coat and thigh.
   const reach=low?local(.081,.022,.422):local(-.24,.215-.101*skid,.227+.109*skid)
   const hand=anchor.clone().add(reach)
   if(low)hand.y=snowAt(root.x+hand.x,root.z+hand.z)-root.y+(.072+.093*brace)/N.y
   grip.addScaledVector(side,k*(.121*hit+.074*weight))
    .addScaledVector(N,(low?-.082:.202)*hit+.086*brace)
    .addScaledVector(tangent,(low?.057:-.14)*hit)
   grip.lerp(hand,w)
   clear(grip,.082)
   fore.lerp(local(low?.3:-.39,.02,.89).normalize(),w).normalize()
   pole.lerp(local(low?-.58:.39,low?.041:.13,.83).normalize(),w).normalize()
   if(low&&press){
    const support=local(.924,0,.147)
    support.y=snowAt(root.x+support.x,root.z+support.z)-root.y+.056/N.y
    grip.lerp(support,press)
   }
   if(!low&&prop){
    const tip=local(-.57,0,-.31)
    tip.y=snowAt(root.x+tip.x,root.z+tip.z)-root.y-.028/N.y
    const push=grip.clone().sub(tip).normalize()
    pole.lerp(push,prop).normalize()
    grip.lerp(tip.addScaledVector(push,1.1),prop)
   }
  },
  knee:k=>local(k===sign?.09:-.095,k===sign?.086:.37,1),
  elbow:k=>k===sign?local(.81,.22,-.28):local(-.75,.65,-.67)
 }
}
// Skis, boots and the like never change shape, so all skiers share them.
const shared={},once=(name,make)=>shared[name]??=make()
// fine: how closely the clothes are woven. Friends further off need less.
export function skier({tracks,scene,u,extra,air,snow,grooming,fine=1,guide=false,topography}){
 const lamp={value:1},print=skiTop(),sheet={value:print.texture},wear=Object.fromEntries(Object.keys(looks.her).map(k=>[k,{value:new T.Color()}])),mat=finish(extra,air,u,lamp,sheet,wear),near=finish(extra,air,u,lamp,sheet,wear,true),group=new T.Group(),all={},shadows=[]
 const boardFlex={value:new T.Vector4()},bendBoard={'-1':flexSki(),1:flexSki()}
 const raceBib={value:0}
 mat.uniforms.raceBib=near.uniforms.raceBib=raceBib
 mat.uniforms.boardFlex=near.uniforms.boardFlex=boardFlex
 mat.uniforms.harness={value:false}
 near.uniforms.harness=mat.uniforms.harness
 const body=Array.from({length:9},()=>new T.Vector4()),centre=v()
 near.uniforms.body=mat.uniforms.body={value:body}
 const deposits=new T.Vector2()
 mat.uniforms.deposits=near.uniforms.deposits={value:deposits}
 // Two independent reservoirs. The loaded ski catches more spray.
 // Cool, stationary gear holds it until airflow scours the surface.
 function collect(dt,pace,lean,brake,contact,pressure,sink){
  const speed=S(pace,1,16),shed=.035+.45*speed+(contact?0:.65)
  for(const k of signs){
   const spray=contact?speed*(.85*Math.abs(lean)+1.85*brake+1.42*sink):0
   const gain=spray*clamp(.65+.44*k*lean,.2,1)*clamp(pressure,.25,1.8)
   const total=gain+shed,key=k<0?'x':'y'
   deposits[key]+=(gain/total-deposits[key])*(1-Math.exp(-dt*total))
  }
 }
 // Use each part's final transform, including a rotation in the air.
 function blocker(i,name,y,z,r){
  centre.set(0,y,z).applyMatrix4(all[name].matrix).applyQuaternion(group.quaternion).add(group.position)
  body[i].set(centre.x,centre.y,centre.z,r)
 }
 function updateShading(woman){
  blocker(0,woman?'headW':'head',.012,-.018,.117)
  blocker(1,'hips',.015,0,.148)
  blocker(2,'hood',-.112,.028,.138)
  blocker(3,'pack',-.09,-.077,.098)
  blocker(4,'pack',.109,-.077,.103)
  for(const k of signs){
   blocker(k<0?5:6,'cuff'+k,.416,0,.102)
   blocker(k<0?7:8,'cuff'+k,.207,0,.094)
  }
 }
 near.uniforms.cliffBounce=mat.uniforms.cliffBounce={value:0}
 if(guide)mat.defines.GUIDE=1
 const projected=skierShadow(group,u.mode,boardFlex,fine,extra,topography),plane=new T.Vector4(),sun=new T.Vector3()
 const own=(name,g)=>{const mesh=new T.Mesh(g,/^(view|grip)/.test(name)?near:mat);mesh.frustumCulled=false;mesh.renderOrder=25;mesh.matrixAutoUpdate=false;group.add(mesh)
  if(mesh.material!==near)shadows.push([projected.add(mesh),mesh])
  return all[name]=mesh
 }
 const cloth={},faces={},portraits={},palms={}
 const cover=(name,part,rows,sides)=>{cloth[name]=sleeve(part,Math.round(rows*fine),Math.round(sides*fine),name==='leg-1'?-1:1);own(name,cloth[name].g)}
 for(const k of signs){own('ski'+k,once('ski'+k,()=>ski(k)));own('boot'+k,once('boot'+k,()=>boot(k)));own('pole'+k,once('pole'+k,()=>stick(k)));own('skiPlank'+k,once('skiPlank'+k,()=>flexGeometry(plank(),k)));own('cuff'+k,once('cuff'+k,()=>cuff(k)));own('hand'+k,once('hand'+k,()=>hand(k)));cover('arm'+k,2,30,20);cover('view'+k,2,30,20);own('grip'+k,all['hand'+k].geometry);own('gripPole'+k,all['pole'+k].geometry);cover('leg'+k,3,34,24)}
 own('head',once('head',()=>head(false)));own('headW',once('headW',()=>head(true)));own('hood',once('hood',()=>hood()));own('gopro',once('gopro',()=>gopro()));own('headlamp',once('headlamp',()=>headlamp()));own('hips',once(guide?'guideHips':'hips',()=>hips(guide)));own('pack',once(guide?'guidePack':'pack',()=>pack(guide)));cover('braid',4,44,12);cover('coat',1,34,40)
 own('rack',once('rack',rack))
 for(const k of signs)own('web'+k,once('web',()=>{const m=kit();m.soft(0x363c42,CLOTH,0,0,0,.032,1,.012,.005);return m.done()}))
 // Contact occlusion survives in the shade, where a sun shadow vanishes.
 // Bend a small patch to the snow instead of projecting onto a level plane.
 const patches={}
 for(const k of signs){
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
   uniforms:{strength:{value:0}},polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
   vertexShader:`varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 p;uniform float strength;void main(){gl_FragColor=vec4(.08,.14,.26,strength*(1.-smoothstep(.0,1.,dot(p,p))));}`})
  const patch=new T.Mesh(new T.PlaneGeometry(1,1,2,4),mat)
  patch.renderOrder=23;patch.frustumCulled=false;group.add(patch);patches[k]=patch
 }
 group.visible=false;scene.add(group)
 const spray=snowSpray(scene,u,grooming)
 let wind=0,last=null,rate=0,lipCross=0,plant={'-1':0,1:0}
 const basis=new T.Matrix4(),plants={},touches={},balance=skiBalance()
 // Put a part at p with its y axis along up and its z axis near ahead.
 function put(name,p,up,ahead,scale=1){
  const y=up.clone().normalize(),x=v().crossVectors(y,ahead).normalize(),z=v().crossVectors(x,y),m=all[name]
  m.matrix.copy(basis.makeBasis(x,y,z).setPosition(p));if(scale!==1)m.matrix.scale(scale.isVector3?scale:v(scale,scale,scale))
 }
 function limb(name,a,b,c,out,radius){
  if(radius!==upper)return shapeLimb(cloth[name],a,b,c,out,radius)
  const own=name.startsWith('view'),side=Number(name.slice(own?4:3))
  const palm=v(side*.024,0,-.029).applyMatrix4(all[(own?'grip':'hand')+side].matrix)
  shapeLimb(cloth[name],a,b,c,out,radius,1,palm,own?null:cloth.coat)
 }
 const ladder=stops=>t=>{let i=1;while(i<stops.length-1&&t>stops[i][0])i++;const [a,b]=stops[i-1],[c,d]=stops[i];return lerp(b,d,S(t,a,c))}
 const legCut=ladder([[0,.117],[.12,.121],[.34,.111],[.5,.101],[.62,.103],[.8,.108],[.92,.108],[1,.096]]),armCut=ladder([[0,.052],[.065,.083],[.155,.095],[.35,.083],[.5,.077],[.75,.068],[.88,.057],[.945,.048],[.974,.043],[1,.029]])
 const waistCut=ladder([[0,.196],[.1,.205],[.3,.186],[.55,.182],[.74,.204],[.84,.198],[.91,.158],[.97,.108],[1,.092]]),chestCut=ladder([[0,.168],[.1,.176],[.3,.166],[.55,.153],[.74,.137],[.86,.127],[.94,.094],[1,.092]])
 const broad=ladder([[0,0],[.3,.014],[.55,.025],[.74,.021],[.86,.014],[.94,0],[1,0]])
 // Each pattern gives ease in metres over the base cuts. Keep the
 // socket, neck seam, glove liners and boot seals common to every rig.
 const patterns={
  14:{waist:-.014,shoulder:-.006,chest:-.005,arm:-.005,leg:-.005},
  27:{waist:.019,shoulder:.006,chest:.006,arm:.008,leg:.009},
  36:{waist:-.008,shoulder:.023,chest:.012,arm:.011,leg:.003}
 }
 let pattern
 const wide=t=>waistCut(t)+(pattern?(pattern.waist*S(t,.10,.41)*(1-S(t,.46,.74))
   +pattern.shoulder*S(t,.44,.74)*(1-S(t,.84,.97))):0)
 const deep=t=>chestCut(t)+(pattern?pattern.chest*S(t,.26,.54)*(1-S(t,.74,.94)):0)
 const upper=t=>armCut(t)+(pattern?pattern.arm*S(t,0,.14)*(1-S(t,.39,.87)):0)
 const thigh=t=>legCut(t)+(pattern?pattern.leg*S(t,.16,.34)*(1-S(t,.75,.93)):0)
 const tapes={}
 let straps
 const standard=Object.fromEntries(['head','headW','hood','pack','coat'].map(name=>[name,all[name].geometry]))
 function dress(bib){
  if(bib===raceBib.value)return
  raceBib.value=bib
  pattern=patterns[bib]
  straps=null
  for(const name in standard)all[name].geometry=standard[name]
  if(pattern){
   const woman=bib===14
   all[woman?'headW':'head'].geometry=once('head'+bib,()=>head(woman,false,bib))
   all.hood.geometry=once('hood'+bib,()=>hood(bib))
   all.pack.geometry=once('pack'+bib,()=>pack(false,true,bib))
   straps=tapes[bib]??=suspension(cloth.coat,bib)
   all.coat.geometry=straps.surface
  }
  for(const [caster,mesh] of shadows)caster.geometry=mesh.geometry
 }
 function update(r,eye,light,now,camera){
  const tour=r?.tour,act=tour?.portrait,secured=!!r?.harness
  mat.uniforms.harness.value=secured
  group.visible=!!r
  if(!r){if(last)spray.reset();last=null;return}
  // She wears teal, he wears rust red.
  const outfit=r.look||(r.woman?looks.her:looks.him)
  const bib=!guide&&!tour&&!secured?outfit.bib:0
  dress(bib===14||bib===27||bib===36?bib:0)
  for(const k in wear)wear[k].value.setRGB(...rgb(outfit[k]))
  lamp.value=light;const model=print.show(r.skis)
  // A tour crosses hidden crevasses on the level of the snow around them.
  // Contact-only poses can carry just a rail height or landing force.
  const jump=r.air&&r.air.extend==null?
   {load:0,extend:0,tuck:0,reach:0,hands:0,fold:0,...r.air}:r.air
  const flying=jump?.airborne
  const entry=r.crash?.hard?1-S(r.crash.time,0,.165):0
  const edgeCatch=entry*(r.crash?.slip||0)
  // Open the shoulders toward the landing line while the feet finish
  // the spin. Feed the residual yaw to the same edge and arm solves
  // used on snow, removing it from the whole-body rotation below.
  const airSlip=flying&&jump.spin&&r.pop!=null&&!r.stabilize&&jump.after!=null?
   turn(jump.spin)*S(Math.abs(jump.spin),Math.PI,4.7)*S(jump.after,-.29,-.035):0
  const preload=r.load||0,pop=r.pop||0,slip=(r.slip||0)+edgeCatch+airSlip
  const ready=Math.max(jump?.ready||0,Math.min(1,preload+pop))
  const grab=jump?.grab||0,scissors=jump?.scissors||0,tweak=jump?.tweak||0,kick=jump?.kick||0
  const grind=jump?.grind||0,press=jump?.press||0,pivotYaw=r.stabilize&&!grind?0:jump?.pivot||0
  const climb=tour?.climb
  const surface=climb&&!climb.rock?()=>climb.y:r.deck==null?(x,z)=>snow(x,z,eye):(x,z)=>Math.max(r.deck,snow(x,z,eye))
  const bed=climb?.y??surface(r.x,r.z)
  const dt=last?now-last.now:0,travelled=last?Math.hypot(r.x-last.x,r.z-last.z):0
  const cut=!last||dt<0||dt>.5||travelled>6,still=cut||dt===0
  // In flight the running surfaces follow the skis, independent of the
  // terrain passing below. Blend back to separate edge contacts at touchdown.
  const ground=flying?jump.y+.24*jump.tuck:bed
  // Carry the traverse's cant off the lip. Without it the downhill
  // leg springs up to the level of the high boot in a single frame.
  const releaseCant=jump?.float&&!press&&!grind?S(jump.extend,.35,1):0
  const leftX=Math.cos(r.yaw),leftZ=-Math.sin(r.yaw)
  if(releaseCant&&(cut||!flying||!last?.flying)){
   const offset=.55
   lipCross=(surface(r.x+leftX*offset,r.z+leftZ*offset)-surface(r.x-leftX*offset,r.z-leftZ*offset))/(2*offset)
  }
  const snowAt=jump?.float?(x,z)=>{
   const d=-(x-r.x)*leftZ+(z-r.z)*leftX,side=(x-r.x)*leftX+(z-r.z)*leftZ
   const plane=ground-d*jump.grade+side*lipCross*releaseCant
   if(jump.float===1&&jump.tuck>.05)return plane
   const h=surface(x,z)
   // The tips project beyond the lip while the tails are still loaded.
   const support=lerp(ground+h-bed,plane,jump.float)
   return Math.max(h,support)
  }:surface
  // At a rock step the toes meet the wall. Face into it even when the
  // track traverses, leaving room below the pack for the ski tails.
  const {kind:mode,travel,work:change,park,time}=changeover(tour)
  const bench=tour?.pause?.bench
  const rope=mode==='rope',packed=rope||mode==='boot',sit=tour?.sit||0,brace=tour?.brace||0
  const march=packed?travel:0,skin=mode==='skin'?travel:0,glide=mode==='ski'?travel:0
  const stand=1-travel-change,W=1-glide
  let wall=0,yaw=r.yaw+pivotYaw+edgeCatch+airSlip,slope=0
  if(packed&&travel&&!climb){
   const dx=snowAt(r.x+.5,r.z)-snowAt(r.x-.5,r.z),dz=snowAt(r.x,r.z+.5)-snowAt(r.x,r.z-.5)
   slope=Math.hypot(dx,dz)
   wall=travel*(rope?S(slope,.36,.95):S(slope,1.15,2.2))
   yaw+=wall*turn(Math.atan2(dx,dz)-yaw)
  }
  mat.uniforms.cliffBounce.value=wall
  const X=Math.sin(yaw),Z=Math.cos(yaw),F=v(X,0,Z),L=v(Z,0,-X),lean=r.lean
  const root=v(r.x,ground,r.z);group.position.copy(root);group.quaternion.identity()
  {
   // The plane that best carries the shadow, from here to where it falls.
   const m=u.mode.value,s=sunWay(m,sun),l=Math.hypot(s.x,s.z),ax=-s.x/l,az=-s.z/l,low=s.y/l<.45
   // Follow the sun past the helmet camera to the snow, further out downhill.
   // The low evening sun reaches beyond where the shadow fades, so stop short.
   let far=low?4:1.8
   if(!low)for(let i=0;i<5;i++)far=clamp((1.95+ground-snow(r.x+ax*far,r.z+az*far,eye))*l/s.y,1.8,5)
   const a=v(ax*far,snow(r.x+ax*far,r.z+az*far,eye)-bed,az*far),b=v(-az,(snow(r.x-az,r.z+ax,eye)-snow(r.x+az,r.z-ax,eye))/2,ax),n=v().crossVectors(b,a).normalize();if(n.y<0)n.negate()
   // Lift it over any bulge in between, or the snow would hide part of it.
   let over=0;for(const t of [.2,.4,.6,.8,1,1.1])for(const k of [-.35,0,.35]){const x=ax*far*t-az*k,z=az*far*t+ax*k;over=Math.max(over,snow(r.x+x,r.z+z,eye)-bed+(n.x*x+n.z*z)/n.y)}
   plane.set(n.x,n.y,n.z,n.dot(root)+(bed-ground+Math.min(.2,over))*n.y)
  }
  // Positive bank is a right turn. The left leg (+L) carries the load.
  // Read the release before the skis go flat so the next hand can lead.
  if(cut)wind=S(r.speed||0,1,17)
  else if(!still&&dt>.004)wind+=(S(travelled/dt,1,17)-wind)*(1-Math.exp(-dt*3))
  if(cut){
   rate=0;plant={'-1':0,1:0};touches[1]=touches[-1]=null
   spray.reset()
  }else if(dt>.004){
   rate+=(clamp((lean-last.lean)/dt,-3,3)-rate)*(1-Math.exp(-dt*12))
   for(const k of signs){
    const want=S(-k*rate,.24,.92)*(1-S(Math.abs(lean+.11*rate),.08,.4))
    plant[k]+=(want-plant[k])*(1-Math.exp(-dt*14))
   }
  }
  // The skis have already stopped against the obstacle. Keep the
  // approach stance until the weight comes forward over the knees.
  const pace=r.speed??0,brake=r.skid||0
  const approachPace=r.crash?lerp(r.crash.speed??pace,pace,S(r.crash.time,0,.165)):pace
  const moving=glide*S(approachPace,.8,4)
  const powder=glide*(1-(jump?.float||0))*day.cm/45
  const switching=S(Math.abs(rate),.26,1.4)*moving*(1-ready)
  const retraction=switching*(1-S(Math.abs(lean),.08,.46))
  const crouch=clamp(r.tuck||0,0,1)*(1-.68*powder)*(1-S(Math.abs(lean),.07,.52))*(1-.94*switching)*(1-brake)
  // Follow the snow in the direction of travel. On unfilmed lines sample
  // a few metres around the bindings in place of the film's compression.
  const alongSnow=d=>snowAt(r.x+X*d,r.z+Z*d)
  const fall=climb?(climb.rock?-.59:-.32):(alongSnow(-1)-alongSnow(1))/2,grade=clamp(fall,-.5,1.3)
  const flex=r.flex??(moving?Math.tanh((alongSnow(-2.6)+alongSnow(2.6)-2*ground)*2.1)*moving:0)
  const body=balance(r,dt>.004?dt:0,cut||!glide,moving,ready,flex,retraction,crouch)
  const {tuck,release,upper:shoulderBank,slide,landing,fall:falling}=body
  const planted=glide*S(Math.abs(slip),.16,.85)*(1-moving)
  const normal=sum([U],[F,grade]).normalize(),tangent=sum([F],[U,-grade]).normalize()
  const phase=tour?.phase||0,go=tour?.go||0,beat=Math.cos(phase)
  const stepLength=climbStride(tour),stride=footfall(phase,1).lead*stepLength,swing=stride*(skin+march)
  const blend=(ski,climb,walk,rest,work)=>ski*glide+climb*skin+walk*march+rest*stand+work*change
  const clock=tour?tour.elapsed:r.elapsed
  const low=1-S(pace,3.8,7.8)
  const cycle=r.stroke??((clock??0)/1.16%1)
  const start=1-S(clock??0,1.6,3.35)
  const flat=tour?.kind==='ski'?S(clock??0,3,5)*S(tour.left??0,4,8)*(1-S(pace,2.1,4.2)):0
  const power=r.stroke!=null?+(r.stroke<1):clock!=null&&!tour?.pause?Math.max(start*low,flat):0
  const stroke=poleStroke(cycle,glide*power*(1-ready)*(1-brake)*(1-S(Math.abs(lean),.13,.45)))
  const load=stroke?stroke.load*stroke.power:0,quiet=glide*(1-S(approachPace,.15,2.8))*(1-(stroke?.power||0))*(1-(falling?.weight||0))
  const style=raceBib.value?competitorMotion(r,jump,moving,ready,tuck,stroke,falling):null
  if(cut||!stroke||cycle<.19||cycle>.78){plants[1]=plants[-1]=null}
  const cues={'-1':gearCue(time,-1),1:gearCue(time,1)}
  const rackYaw=tour?.summit?yaw:tour?.pause?.rack??yaw,acrossRack=v(Math.cos(rackYaw),0,-Math.sin(rackYaw)),forwardRack=v(Math.sin(rackYaw),0,Math.cos(rackYaw))
  // After turning around the nearer ski may be the other one. Keep the
  // parked pair fixed in world space, pick each up with the nearer hand.
  const sideOfRack=tour?.pause?.sideOfRack??(L.dot(acrossRack)<0?-1:1)
  const handling=cues[1].reach+cues[-1].reach
  const sideReach=cues[1].lift*cues[1].reach-cues[-1].lift*cues[-1].reach
  const binding=packed?0:cues[1].reach-cues[-1].reach-sideReach
  // Follow the downhill binding with the near shoulder. Keep the far
  // hand braced against the other shin while the boot comes free.
  // Narrow the stance on a ledge so the boots stay within a step
  // of one another in height through the whole changeover.
  let narrow=0
  if(time>0){
   const rise=snowAt(r.x+L.x*.145,r.z+L.z*.145)-snowAt(r.x-L.x*.145,r.z-L.z*.145)
   narrow=.059*S(Math.abs(rise),.42,1)*(1-travel)
  }
  let dipToSki=0
  if(binding){
   const side=(.145-narrow)*Math.sign(binding)
   const level=snowAt(r.x+L.x*side+X*.22,r.z+L.z*side+Z*.22)
   dipToSki=clamp(ground-level,0,.32)*Math.abs(binding)
  }
  const embrace=tour?.embrace
  const idle=embrace?0:stand*(1-sit),breath=Math.sin((tour?.screenTime??now)*1.72+(tour?.pause?.seed||0)*2)*(embrace?.28:1)
  const lower=rope?march:0,weight=go*beat,drop=Math.cos(phase*2)
  const pivot=tour?.pause?.pivot??r.pivot
  // Keep the jacket facing more down the hill as the legs steer across
  // it. Look through the turn without dragging both shoulders along.
  const cross=moving||planted||falling?(snowAt(r.x-L.x,r.z-L.z)-snowAt(r.x+L.x,r.z+L.z))/2:0
  const crash=falling&&fallFrame(falling,root,snowAt,tangent,L,normal,cross)
  const camber=Math.atan(cross*normal.y)*(moving+planted)
  // The outside ski loads towards the shovel as the new edge engages.
  // Pressure migrates to the heel as the skier finishes the arc.
  const transfer=Math.tanh(3.8*lean*rate)*S(pace,8,11)*moving*(1-brake)*(1-ready)
  // Keep the shins against the cuffs as the legs drive off the lip.
  // The airborne extension takes over from the last push at full lift
  // and fades out before either hand takes hold of a ski.
  const pushOff=pop+(r.pop!=null?jump?.extend||0:0)
  const steep=glide*moving*S(fall,.48,1.06)*(1-ready)*(1-tuck)
  const compression=powder*moving*(.036+.056*Math.abs(lean))+steep*(.048+.036*brake)+(jump?.compression||0)+.215*preload-.105*pop+.044*pushOff+.07*Math.abs(grab)
  // When the skier lands on a held edge the boots roll immediately.
  // Let the hips follow between the boots and the damped shoulders.
  const slap=jump?.slap||0
  const hipLean=landing?lerp(lean,shoulderBank,.62*landing.brace):lean
  const ski=skiStance({lean:hipLean,camber,moving,flex:body.absorb,release,brake:.43*brake+.57*body.brace,
   tuck,ready,transfer,bendKnees:compression+(style?.sink||0)})
  // The shovel can already be over a cliff while the rider drives off
  // the tails. Align the rising torso with the same rearward tangent
  // used by launch(), leaving both running edges on their own contacts.
  let pushNormal=normal,pushTangent=tangent
  if(style&&pop&&!flying){
   const back=clamp((alongSnow(-2.5)-bed)/2.5,-.5,1.3)
   const pitch=lerp(grade,back,pop*style.free)
   pushNormal=sum([U],[F,pitch]).normalize()
   pushTangent=sum([F],[U,-pitch]).normalize()
  }
  // Transfer the torso towards the planned tangent as the legs unload.
  // Keep the camber and both independently solved ski contacts intact.
  if(style?.lift){
   const pitch=lerp(grade,jump.grade,style.lift)
   pushNormal=sum([U],[F,pitch]).normalize()
   pushTangent=sum([F],[U,-pitch]).normalize()
   ski.incline=lerp(ski.incline,hipLean,.8*style.lift)
   ski.counter*=1-.8*style.lift
  }
  const {incline,counter,legLength,setback,pressure,bank}=ski
  const windup=press*(jump?.sign||0)
  const gaze=act?yaw+act.look:r.gaze
  // Wind the shoulders against a loaded spin. Once airborne the
  // eyes lead the turn, settling on the landing before the skis.
  const coil=preload*(r.edge||0)+(jump?.trick==='360'||jump?.trick==='720'?jump.sign*jump.load:0)
  const angle=Math.abs(jump?.spin||0)
  // Spot the slope once per revolution, including the second turn of
  // the double. Leave the last part to the existing shoulder catch.
  const second=style&&jump?.trick==='720'&&angle>2*Math.PI
  const sight=second?angle-2*Math.PI:angle
  const spot=angle&&!r.stabilize?jump.sign*S(sight,0,1.35)*clamp(2*Math.PI-sight,0,1)*(1-(landing?.brace||0))*(second?style.free:1):0
  const unwind=.24*spot*(1-Math.max(Math.abs(grab),Math.abs(kick)))-.31*coil
  // The skis skid sideways first. Keep shoulders pointing closer to
  // the direction of travel while the hips turn with the bindings.
  const checkTurn=glide*(.53*slip-.18*slide)*moving
  const face=yaw+counter-checkTurn+unwind+(landing?.yaw||0)+.19*(lean-shoulderBank)*moving-.48*grind*pivotYaw-.36*tweak+.46*grab-.24*scissors+.32*windup+
   clamp(turn(gaze-yaw),-1,1)*(.68*(1-.8*W)+.21*stand-.51*moving)*(1-lower)
  const D=v(Math.sin(face),0,Math.cos(face)),E=v(Math.cos(face),0,-Math.sin(face))
  if(crash)D.lerp(tangent,falling.down).normalize()
  const hip=sum([U,blend(0,.92+.023*drop-.019*go*Math.sin(2*phase),.89+.02*drop,.95,.47)+.063*quiet-.105*load+.007*breath*stand],
   [F,blend(0,-.01,.02,-.01,-.21)+.085*quiet-.07*load],
   [pushNormal,glide*(.125+legLength*Math.cos(incline))],[pushTangent,-glide*setback],
   [L,-glide*Math.sin(incline)*(legLength+.105)+.014*swing-.046*weight*skin-.041*weight*march+.035*idle*Math.sin(now*.63)])
  // Squat over the binding, then transfer weight toward the planted
  // tail. This moves the shoulder with the chest rather than detaching it.
  hip.addScaledVector(acrossRack,.08*sideOfRack*sideReach)
  if(embrace){
   hip.addScaledVector(L,embrace.shift).addScaledVector(F,.083*embrace.close+.006*embrace.squeeze)
   hip.y-=embrace.dip
  }
  // Drive the shins forward over the cuffs as the pelvis lowers.
  // Extra absorption should shorten both legs, not just sit farther back.
  hip.addScaledVector(tangent,.98*(jump?.flex||0))
  if(landing)hip.addScaledVector(L,landing.shift)
  if(grind)hip.addScaledVector(tangent,.16*grind)
  if(press)hip.addScaledVector(tangent,.42*press).addScaledVector(normal,.075*press)
  hip.y-=.095*Math.abs(sideReach)+(packed?.055*handling:.55*dipToSki)
  if(pivot)for(const k of signs)hip.addScaledVector(L,-.063*k*pivotStep(pivot,k).lift)
  if(climb){
   hip.addScaledVector(F,climb.rock?-.21:-.05)
   hip.y-=climb.rock?.145:.062
  }
  if(wall){hip.addScaledVector(F,-.36*wall);hip.y-=.12*wall}
  if(lower){
   hip.lerp(sum([F,-.45-.27*wall+.047*drop],[U,.72-.19*wall+.044*drop],[L,-.042*weight]),lower)
  }
  // Sink back between the heels, transfer weight onto the snow, extend the
  // boots. Coming up, rock the shoulders over the knees before straightening.
  if(sit||brace){
   // The seat is uphill of the boots. Follow the snow under the hips
   // and shorten the reach on steep slopes to keep both knees bent.
   const back=bench?.41:lerp(.27,.115,S(fall,.15,.8))
   hip.addScaledVector(F,-back*sit-.14*brace*(1-sit))
   hip.y=lerp(hip.y,bench?.585:hip.y+snowAt(r.x+hip.x,r.z+hip.z)-ground-.772,sit)
  }
  const twist=sum([L,.55],[E,.45],[F,.32*scissors]).normalize(),pelvicTilt=.48*lean-.68*camber+.19*scissors+(landing?.tilt||0)
  const pelvis=sum([twist,Math.cos(pelvicTilt)],[normal,Math.sin(pelvicTilt)],[F,.13*swing]).normalize()
  const bow=lerp(Math.max(0,-fall),.32,wall)
  // Hips rise first. Delay the chest through the middle of the drive,
  // keeping a forward hinge even at the top of the extension.
  const heave=tour?.heave||0
  const bend=.75*heave+(embrace?.bow||0)+blend(ski.bend,.19+.42*bow+.054*go*Math.sin(2*phase-.64),.24+.35*bow,.03,2.2)
    -.6*(jump?.layout||jump?.spread||0)
    +(jump ? .42*jump.load-.46*jump.extend+.52*jump.tuck+.53*jump.fold:0)
    +.19*pushOff+.24*pop*(1-pop)
    +.42*preload-.46*pop+.54*load-.43*quiet+.66*brace+.09*sit+.014*breath*(stand+quiet)
    +.19*(body.brace-brake)*glide
  const spine=skiSpine(lerp(lean,shoulderBank,moving),L,D,bend+(style?.bend||0),pushNormal,glide)
  if(embrace)spine.addScaledVector(L,.072*embrace.tuck).normalize()
  if(landing)spine.addScaledVector(L,landing.sway).normalize()
  if(grab)spine.addScaledVector(U,-.42*Math.abs(grab)+.16*Math.abs(scissors)).normalize()
  if(sideReach)spine.addScaledVector(acrossRack,.22*sideOfRack*sideReach).normalize()
  if(lower)spine.lerp(sum([U],[F,-.31+.092*drop],[L,.054*weight]).normalize(),lower).normalize()
  const shoulderRoll=.13*shoulderBank+.14*(shoulderBank-lean)*moving+(landing?.roll||0)+(style?.roll||0)
  const chest=sum([E,Math.cos(shoulderRoll)],[U,Math.sin(shoulderRoll)],[D,-.24*swing-.05*beat*skin+.13*lower]).normalize()
  if(slap){
   const seat=sum([tangent,-.59],[normal,.205])
   seat.y=Math.max(seat.y,snowAt(r.x+seat.x,r.z+seat.z)-ground+.17)
   hip.lerp(seat,slap)
   // Pitch the shoulders back along the local snow, with space for
   // the pack. Rotate through upright instead of shortening the spine.
   const angle=Math.atan2(spine.dot(tangent),spine.dot(normal))
   spine.applyAxisAngle(L,(-1.38-angle)*slap)
   chest.lerp(L,slap).normalize()
   D.lerp(normal,slap).normalize()
  }
  if(kick)kickBody(kick,{spine,chest,L,tangent,normal})
  if(grab)chest.addScaledVector(U,.48*grab).normalize()
  if(dipToSki)chest.addScaledVector(U,-3*Math.sign(binding)*dipToSki).normalize()
  if(crash){
   const w=falling.weight
   hip.lerp(crash.seat,w)
   pelvis.lerp(crash.belt,w).normalize()
   spine.lerp(crash.back,w).normalize()
   chest.lerp(crash.width,w).normalize()
  }
  // Keep the parked binding placement through gear changes. Blend into
  // edge contact as a touring or free skier starts moving.
  const carving=r.flex!=null||r.pressure!=null?glide:moving+planted
  // Open the stance before a standing step so even a long board has
  // room to swing its tail. Do not widen a stationary supporting foot.
  const stepTurn=r.pressure==null?0:(1-S(pace,.4,1.4))*(1-S(Math.abs(slip),.1,.85))
  const pivotWidth=.086*model.length/184+.065*model.waist/108+.016
  const width=lerp(ski.width,Math.max(ski.width,pivotWidth),stepTurn)+(landing?.width||0)
  const lap=v(),stance={}
  const followPrint=tour?.kind==='boot'&&tour.walk?march*go*(1-wall):0
  for(const k of signs){
   // The inside ski leads on level snow. On a traverse, bring the uphill
   // foot forward too so its raised boot doesn't force the knee back.
   const step=tour?.kick?.feet[k],cue=cues[k],gait=footfall(phase,k)
   const on=packed?0:1-cue.release
   const floatLead=flying?.065*(jump.sign||1)*(jump.float||0)*(1-jump.extend)*(1-Math.abs(grab))*(1-grind):0
   // Follow the same leading boot into the contact solve. Keep the
   // entire stagger on the snow instead of offsetting a solved foot.
   const stagger=landing?floatLead*(1-landing.brace)+landing.lead:floatLead
   let lead=-k*(ski.lead+stagger)*glide+.29*gait.lead*stepLength*(skin+march)+sit*(bench?.11+k*.04:.42+k*.066)
   if(embrace)lead=embrace.feet[k].lead
   let side=k*(lerp(width,.115+.03*(stand+change),W)+.058*sit+.06*lower-narrow)
   let splay=0,hold=0,edgeLoad=0,setEdge=0
   if(crash){
    lead=lerp(lead,k*falling.sign*(.057+.066*falling.hit+.04*falling.skid),falling.weight)
    side=lerp(side,k*(.17-.044*falling.down),falling.weight)
    if(r.crash.hard){
     // The low edge bites first. As the hip hits the slope the loose
     // ski drags back and turns out. Draw that knee under the body
     // before releasing the supporting binding on the push to stand.
     const {time,severity,scrape=0}=r.crash
     const low=k===falling.sign,push=falling.recovery
     hold=low?S(time,.13,.47)*(1-S(push,.36,.83)):S(time,.20,.63)*(1-S(push,-.06,.48))
     lead=lerp(lead,low?.108+.024*severity:-.139-.043*severity-.025*falling.bounce,hold)
     side=lerp(side,k*(low?.143:.177),hold)
     // Reserve space for both steel edges at the tails, even on a
     // long powder ski. Turn the whole binding before fitting to snow.
     const room=(.32-.13*model.waist/108-.03)/(-HEEL*model.length/184)
     const spread=Math.min(room,.122+.038*severity+.023*scrape)
     splay=k*spread*(low?.18:.82)*hold
     edgeLoad=low?1:.76
     setEdge=-falling.sign*(low?.94-.71*S(push,.21,.53):.68-.08*falling.bounce)
    }
   }
   const foothold=followPrint?bootPlant(tour.walk,gait.lead):null
   const shuffle=pivot&&pivotStep(pivot,k),toes=step?.yaw??shuffle?.yaw??(foothold?yaw+turn(foothold.yaw-yaw)*followPrint:yaw+splay)
   const X=Math.sin(toes),Z=Math.cos(toes),F1=v(X,0,Z)
   const foot=step?v(step.at[0],0,step.at[1]):shuffle?v(Z*side,0,-X*side):sum([L,side],[F,lead])
   if(foothold)foot.lerp(v(foothold.x+Z*side,0,foothold.z-X*side),followPrint)
   const wx=r.x+foot.x,wz=r.z+foot.z
   let along,edge
   if(carving>0){
    // Outside ski cuts first. Lighten the inside edge a few degrees,
    // then retain an uphill bite as a check stop comes to rest.
    let bite=lean*1.29+.48*ski.uphill+body.tip+planted*(camber-.1*Math.sign(slip))
    if(crash)bite=lerp(bite-.16*entry*(r.crash.edge||0),-falling.sign*(.19+.78*falling.down+.18*falling.hit),falling.weight)
    if(hold)bite=lerp(bite,setEdge,hold)
    const edgeAngle=bite*(1-.095*Math.max(0,-k*bank))
    const contact=skiContact(snowAt,wx,wz,toes,clamp(edgeAngle,-.95,.95),model.waist/2000,.62+.16*(jump?.float||0))
    along=sum([F1,Math.cos(contact.pitch)],[U,-Math.sin(contact.pitch)])
    edge=contact.roll*carving
    foot.y=contact.y-ground
    if(shuffle){
     // Unweight one ski, clear the tail, then guide the tip around.
     foot.y+=.085*shuffle.lift
     along.applyAxisAngle(v(Z,0,-X),-.028*shuffle.lift)
    }
    if(carving<1){
     const front=snowAt(wx+X*.75,wz+Z*.75),back=snowAt(wx-X*.75,wz-Z*.75)
     along.lerp(sum([F1],[U,(front-back)/1.5]).normalize(),1-carving).normalize()
     foot.y=lerp(foot.y,Math.max(snowAt(wx,wz),(front+back)/2)-ground,1-carving)
    }
   }else{
    const span=lerp(.14,.75,on),front=snowAt(wx+X*span,wz+Z*span),back=snowAt(wx-X*span,wz-Z*span)
    along=sum([F1],[U,(front-back)/(2*span)+Math.tan(step?.tip||0)]).normalize()
    edge=clamp(lean*1.1,-.95,.95)
    foot.y=Math.max(snowAt(wx,wz),(front+back)/2)-ground+.054*Math.abs(Math.sin(edge))*.8+(step?.lift||0)+.018*skin*go*gait.lift+.084*(shuffle?.lift||0)+march*go*(.116+.066*S(-fall,.1,.6))*gait.lift-.034*(1-on)
   }
   if(embrace)foot.y+=embrace.feet[k].lift
   if(climb){
    const p=climb.feet[k]
    foot.set(p.x-r.x,p.y-ground-.037,p.z-r.z)
    along.copy(F1)
    if(climb.rock)along.addScaledVector(U,.25-.22*p.swing).normalize()
    else along.addScaledVector(U,-.085*p.swing).normalize()
   }
   if(lower){
    // Reach down to a new foothold while the other toe bears the load.
    // Probe each side of the wall separately on diagonal traverses.
    const toe=.17*k*stride/Math.max(1,slope),air=gait.lift*go
    const contact=sum([L,side],[F,toe])
    contact.y=clamp(snowAt(r.x+contact.x,r.z+contact.z)-ground,-.31,.31)
    contact.addScaledVector(F,-.16-.09*air).addScaledVector(U,-.034+.08*air)
    foot.lerp(contact,lower)
    along.lerp(sum([F],[U,.25+.35*wall]).normalize(),lower).normalize()
   }else if(wall){
    // Short, alternating toe placements. Keep the sole nearly level
    // and draw the free foot away from the face between footholds.
    const toe=.16*k*stride/slope,air=go*Math.max(0,k*beat)
    // A small vertical difference between a bilinear sample and the
    // near mesh matters when only the front lug touches the rock.
    const hold=planeHeight(r.x+L.x*side+F.x*toe,r.z+L.z*side+F.z*toe,25/64,snowAt)
    foot.lerp(sum([L,side],[F,toe-.157-.07*air],[U,hold-ground-.05+.1*air]),wall)
    along.lerp(sum([F],[U,.26]).normalize(),wall).normalize()
   }
   if(press){
    // Load the rockered shovels. Find the lowest support along the
    // actual curved base as pitch increases and the tails lift.
    along.applyAxisAngle(L,.31*press)
    const across=v().crossVectors(U,along).normalize(),up=v().crossVectors(along,across)
    let support=-Infinity
    for(let i=0;i<=12;i++){
     const f=.5+i/24,d=(HEEL+LENGTH*f)*model.length/184,h=rocker(f)
     const base=sum([along,d],[up,h])
     support=Math.max(support,snowAt(wx+base.x,wz+base.z)-ground-base.y)
    }
    foot.y=Math.max(foot.y,support+.003)
   }
   if(tweak){
    // Pivot both skis together. Stagger the boots and let the existing
    // knee solver take up the twist while the shoulders counter-rotate.
    foot.applyAxisAngle(U,.85*tweak).addScaledVector(F,k*.105*tweak)
    along.applyAxisAngle(U,.85*tweak)
    foot.y+=.115*Math.max(0,k*tweak)
    edge+=.32*tweak
   }
   if(jump?.spread){
    foot.addScaledVector(L,k*.41*jump.spread).addScaledVector(normal,.17*jump.spread)
    along.applyAxisAngle(normal,k*.42*jump.spread)
    edge+=k*.34*jump.spread
   }
   if(k*grab>0){
    // Pull the raised tip across the other ski. Turn in the plane
    // of the slope so the tips still clear each other on steep airs.
    foot.addScaledVector(normal,.21*k*grab).addScaledVector(L,.04*grab).addScaledVector(tangent,.1*k*scissors)
    along.applyAxisAngle(L,-.41*k*grab+.12*k*scissors).applyAxisAngle(normal,-.79*scissors)
    edge-=.27*grab+.14*scissors
   }else if(scissors){
    foot.addScaledVector(tangent,.08*k*scissors).addScaledVector(normal,.075*k*scissors)
    along.applyAxisAngle(normal,.13*scissors)
   }
   if(kick)edge=kickSki(k,kick,{foot,along,edge,L,tangent,normal,sweep:jump.sweep})
   const lat=v().crossVectors(U,along).normalize(),up=v().crossVectors(along,lat),roll=sum([up,Math.cos(edge)],[lat,-Math.sin(edge)])
   const weight=flying||grind?0:carving*(1-S(shuffle?.lift||0,0,.2))*clamp(.65+.25*((r.pressure??1)-1)+k*lean*.48,.18,1)
   bendBoard[k](boardFlex.value,k,dt,cut,lerp(weight,edgeLoad,hold),model,root,foot,along,roll,snowAt)
   const patch=patches[k],{position,uv}=patch.geometry.attributes
   patch.visible=!climb&&!flying&&Math.hypot(eye.x-wx,eye.z-wz)<40
   if(patch.visible){
    patch.material.uniforms.strength.value=.34*(1-S(foot.y+ground-snowAt(wx,wz),.04,.22))
    for(let j=0;j<position.count;j++){
     const a=(uv.getX(j)-.5)*.39,b=(uv.getY(j)-.5)*lerp(.58,1.86,on)
     const x=foot.x+Z*a+X*b,z=foot.z-X*a+Z*b
     position.setXYZ(j,x,snowAt(r.x+x,r.z+z)-ground+.013,z)
    }
    position.needsUpdate=true
   }
   put('ski'+k,foot,roll,along);put('skiPlank'+k,foot,roll,along,v(model.waist/108,1,model.length/184))
   // On skins the heel lifts off the ski as that leg trails behind, and a ski
   // hanging from the toes leaves the boot nearly level.
   const rollFoot=climb?0:go*gait.toe*(1-wall)+.5*S(-k*stride,.05,1)*wall
   const unclip=packed?0:cue.step
   // On a steep conversion the boot rides on the climbing riser.
   // Keep the cuff from folding the shin down into its own shovel.
   const riser=step?tour.kick.turning*.30*S(along.y,.32,.6):0
   const heel=step?Math.max(riser,step.heel):.5*S(-gait.lead*stepLength,.05,1)*skin+(rope?0:rollFoot*march)
   const hinge=sum([foot],[along,.15],[roll,.04])
   const sole=sum([along,Math.cos(heel)],[roll,-Math.sin(heel)]),shaft=sum([roll,Math.cos(heel)],[along,Math.sin(heel)]),boot=sum([hinge],[sole,-.15],[shaft,-.04])
   boot.addScaledVector(U,.124*unclip).addScaledVector(L,-k*.03*unclip)
   put('boot'+k,boot,shaft,sole)
   const ankle=sum([boot],[shaft,.125],[sole,-.045])
   stance[k]={foot,along,up,roll,X,Z,lat,cue,ankle,sole,step,shuffle,foothold}
   // A rut under one ski must not stretch the thigh. Lower both sockets
   // together before solving either knee, leaving some flex at full reach.
   if(glide===1){
    const delta=sum([hip],[pelvis,k*.095],[ankle,-1]),rise=delta.dot(normal)
    const limit=Math.sqrt(Math.max(0,.85**2-delta.lengthSq()+rise*rise))
    hip.addScaledVector(normal,Math.min(0,limit-rise))
   }
  }
  const stepping=tour?.kick?.turning||(skin+march)*go*(1-wall)*(1-lower)
  if(stepping)climbHeight(hip,pelvis,stance,stepping)
  // Hip height may have changed to accommodate a low ski. Build the
  // shoulders from the solved pelvis so the torso cannot stretch.
  const neck=sum([hip],[spine,.5],[D,-.02])
  for(const k of signs){
   const {ankle,sole,along,lat,step}=stance[k],socket=sum([hip],[pelvis,k*.095])
   // Keep the knees apart as the raised boot turns across the body.
   const outward=k*(.08+.07*pressure+Math.abs(scissors)*(k*scissors>0?.36:.13)+.21*Math.max(0,k*kick))
   const toward=sum([sole,1-sit],[U,sit],[L,-Math.sin(incline)*.56+outward],[U,.1],[lat,k*((step?.lift||0)*3+wall*1.35)])
   if(crash){
    toward.lerp(crash.knee(k),falling.down)
    // Let each rolled cuff guide its shin. The upper knee folds up
    // while the low one stays out of the sliding hip's path.
    toward.lerp(stance[k].roll,.67*falling.down)
   }
   const knee=joint(ankle,socket,.43,.45,toward)
   stance[k].knee=knee
   lap.addScaledVector(knee,.5).addScaledVector(socket,-.5)
   const shin=knee.clone().sub(ankle).normalize();put('cuff'+k,ankle,shin,sole)
   limb('leg'+k,sum([socket],[spine,.05]),knee,sum([ankle],[shin,.085]),along,thigh)
  }
  // The rolled knees fold independently of a grounded hip. The loose
  // hem can gather at the belt without following both thighs upward.
  if(falling?.down)lap.addScaledVector(crash.N,-falling.down*Math.max(0,lap.dot(crash.N)-.045))
  put('hips',hip,sum([spine],[U]),v().crossVectors(pelvis,U))
  const seat=sum([lap.normalize(),.62],[spine,-.5]).normalize(),base=sum([hip],[seat,.2],[D,-.01]),belly=sum([hip],[spine,.16],[D,-.012]),top=sum([neck],[D,.012],[U,.045])
  // The lower shell rests on two independently pitched thighs. A raised
  // knee shortens the zip side and pulls diagonal folds into that pocket.
  // Keep the drawcord loose enough to bridge the space between the legs.
  const support=1-(falling?.down||0)
  const panel=k=>{
   const root=sum([hip],[pelvis,k*.095],[spine,.05])
   const axis=stance[k].knee.clone().sub(root).normalize()
   const load=S(axis.dot(spine),-.98,.38)
   const out=pelvis.clone().addScaledVector(axis,-axis.dot(pelvis)).normalize().multiplyScalar(k)
   return {root,axis,load,out}
  }
  const left=panel(-1),right=panel(1)
  const skirtFlex=(left.load+right.load)*.5
  const point=v(),radial=v()
  const fit={
   mean:.45+.72*skirtFlex,
   bias:.37*(right.load-left.load),
   drape(buffer,index,lift,weight,belt,x,z){
    const {root,axis,load,out}=x<0?left:right
    const skirt=S(Math.abs(x),.01,.57)
    const front=.5+.5*z
    // Let the hem ride up over a bent thigh. The face of the rear
    // panel stays low against the lower back and gathers at the belt.
    const bow=lerp(skirtFlex,load,skirt)
    const rise=lift+weight*bow*(.011+.033*front*front)
    point.fromArray(buffer,index).addScaledVector(spine,support*rise)
    radial.subVectors(point,root)
    const along=clamp(radial.dot(axis),0,.28)
    radial.addScaledVector(axis,-along)
    const gap=radial.length()
    // Fold in excess fabric without snapping vertices inside the leg
    // onto its far side. Relax the constraint as we reach the waist.
    const shrink=clamp(gap-.132,0,.082)*weight*(.59+.27*load)
    const inflate=clamp(.127-gap,0,.032)*S(gap,.055,.116)*belt
    if(gap>0)point.addScaledVector(radial,support*skirt*(inflate-shrink)/gap)
    // Keep the side seams outside the broadest part of the trousers.
    // Round the unsupported rear edge back under the seat.
    const side=S(Math.abs(x),.66,.974)
    const clearance=clamp(.127-radial.dot(out)-inflate,0,.042)
    point.addScaledVector(out,support*side*belt*clearance)
    const rear=S(-z,.31,1)
    point.lerp(hip,support*weight*weight*rear*(.104+.086*bow))
    point.toArray(buffer,index)
   }
  }
  const coatRing=t=>{
   const a=mix(base,belly,t),b=mix(belly,top,t),c=mix(a,b,t),d=b.sub(a).normalize(),x=mix(pelvis,chest,S(t,.1,.7));x.addScaledVector(d,-x.dot(d)).normalize()
   return [c,x.clone().multiplyScalar(wide(t)+(r.woman?0:broad(t))),v().crossVectors(x,d).multiplyScalar(deep(t))]
  }
  cloth.coat.shape(coatRing,null,null,null,fit)
  if(secured){
   const [waist,side,front]=coatRing(.34),up=v().crossVectors(front,side).normalize()
   put('rack',waist,up,front)
   const tie=sum([waist],[front,1.18],[up,-.105])
   for(const k of signs){
    // Use the animated thigh ring for the lower end of each strap.
    const leg=all['leg'+k].geometry.attributes.position,cols=Math.round(24*fine)+1
    const row=Math.round(.266*Math.round(34*fine))*cols
    const end=v().fromBufferAttribute(leg,row+Math.round(.25*(cols-1)))
    const delta=end.clone().sub(tie)
    put('web'+k,mix(tie,end,.5),delta,front,v(1,delta.length()+.018,1))
   }
  }
  put('hood',sum([neck],[spine,-.02],[D,-.03]),spine,D)
  // The shoulder straps carry the top of the pack. Its lower mass lags
  // the shoulders and settles against the waist belt under compression.
  const packFace=v().crossVectors(chest,spine).normalize()
  const carry=glide*(1-(falling?.down||0)),swingPack=body.sway*carry
  const lift=clamp(body.bob*carry,-.015,.021)
  const packAt=sum([hip],[spine,.27+lift],[D,-.142],[chest,swingPack],[packFace,-.32*Math.abs(lift)])
  put('pack',packAt,
   sum([spine],[D,-.06+1.3*lift],[chest,-3.1*swingPack]),sum([packFace],[chest,-1.3*swingPack]))
  if(packed||time>0)for(const k of signs){
   const {cue,foot,along,up}=stance[k]
   if(!packed&&!cue.release)continue
   const t=cue.lift,arc=Math.sin(Math.PI*t),slot=k*sideOfRack
   // The skis lean against the back of the bench, clear of the seat.
   const parked=tour?.summit?sum([acrossRack,slot*.1],[forwardRack,-.68-(embrace?.forward||0)]):sum([acrossRack,slot*(bench?.39:.5)],[forwardRack,bench?-.815:-.025])
   parked.y=snowAt(r.x+parked.x,r.z+parked.z)-ground+(bench?.82:.69)
   // First clear the boot sideways. Pivot the tip up about the tail,
   // then lower the tail into the snow. The binding and plank stay rigid.
   const start=packed?sum([hip],[spine,.36],[D,-.24],[chest,k*.17]):sum([foot],[U,.034*cue.release])
   const axis=packed?sum([spine],[chest,-k*.1]).normalize():along
   const outer=packed?sum([chest,k],[D,-.25]).normalize():up
   const vertical=sum([U],[acrossRack,slot*.065],[forwardRack,.035]).normalize()
   const p=mix(start,parked,t).addScaledVector(L,k*(packed?.27:.22)*arc)
   const dir=mix(axis,vertical,t).normalize()
   if(!packed)p.y+=.32*arc
   const out=mix(outer,sum([acrossRack,slot],[forwardRack,-.15]),t).normalize()
   if(t>0)out.addScaledVector(dir,-out.dot(dir)).normalize()
   put('ski'+k,p,out,dir);put('skiPlank'+k,p,out,dir,v(model.waist/108,1,model.length/184))
  }
  // Spot the next arc with the eyes before the chest catches up.
  // Scan down the fall line again while catching a breath after a stop.
  const glance=quiet*(.115*Math.sin(now*1.14)+.058*Math.sin(now*2.7))
  const look=clamp(turn(gaze-face+(climb?.look||0)*(climb?.rock?-.17:.27)),-1.6,1.6)*.6+face-.24*bank*moving+glance-.095*moving*Math.tanh(rate)+.8*spot
  const dipHead=-.1-.35*heave-clamp(fall,-.2,.6)*.45-.055*body.brace+.028*quiet*breath
   +.19*Math.sin(Math.abs(jump?.flip||0))+.11*Math.abs(spot)-.09*(jump?.reach||0)+(landing?.chin||0)+(style?.chin||0)
  const H=v(Math.sin(look),act?act.nod:lerp(dipHead,-.12-.9*change-.3*brace+.145*sit-.23*lower-.55*(tour?.kick?.turning||0)*(1-(r.own?1:0))+(climb?-.23+.35*climb.look+.035*Math.sin(phase):0),W),Math.cos(look)).normalize()
  if(slap)H.lerp(sum([normal,.67],[tangent,.74]),slap).normalize()
  if(embrace)H.applyAxisAngle(U,.6*embrace.tuck).addScaledVector(U,-.19*embrace.settle+.14*embrace.phone).normalize()
  const crown=v().crossVectors(H,v().crossVectors(U,H).normalize())
  const headAxis=sum([crown,1],[L,-Math.sin(shoulderBank*.13)])
  if(slap)headAxis.lerp(spine,.72*slap).normalize()
  const headUp=slap?mix(U,spine,.55*slap).normalize():crash?mix(U,spine,.77*falling.down).normalize():U
  if(crash){
   headAxis.lerp(spine,.72*falling.down).normalize()
   H.lerp(crash.local(-.072,.19,1).normalize(),falling.down).normalize()
  }
  const headAt=sum([neck],[headUp,.195-.05*tuck],[H,.07+.05*tuck])
  if(embrace)headAt.addScaledVector(L,.063*embrace.tuck).addScaledVector(U,-.031*embrace.settle-.021*embrace.squeeze)
  if(crash)crash.clear(headAt,.18)
  for(const name of [r.woman?'headW':'head','gopro','headlamp'])put(name,headAt,headAxis,H)
  if(crash)settlePack(all.pack.matrix,falling,crash,guide,all[r.woman?'headW':'head'].matrix)
  if(straps)straps.fit(all.pack.matrix,all.hood.matrix)
  if(r.woman){
   // At rest the braid hangs over the pack. At speed it streams out and flutters.
   // Stay attached to the helmet even when spotting a spin. The plait
   // rides over the roll-top before falling across the rear pocket.
   const sway=wind*(.03*Math.sin(now*11)+.014*Math.sin(now*17.3))+body.trail+.09*spot
   const nape=v(0,-.074,-.112).applyMatrix4(all.headW.matrix)
   // Guide the plait over the free side of the lid, clear of the tool.
   const mid=v(-.052+sway*.045,.303,-.154).applyMatrix4(all.pack.matrix)
   const hang=v(sway*.45,-.003,-.225).applyMatrix4(all.pack.matrix)
   const fly=sum([mid],[D,-.286],[U,-.09+.03*Math.sin(now*13)+1.2*lift],[L,sway])
   const tip=mix(hang,fly,wind)
   // Pay out the remaining length behind the bend. As the helmet turns,
   // more of the plait is drawn over the shoulder and less trails behind.
   tip.sub(mid).setLength(clamp(.474-nape.distanceTo(mid),.16,.38)).add(mid)
   if(crash)settleBraid(all.pack.matrix,falling,crash,nape,mid,tip)
   shapeLimb(cloth.braid,nape,mid,tip,chest,braidRadius,.8)
  }
  // Arms. Through the skier's own eyes a second pair belongs to the view,
  // while the body's own pair only casts its shadow.
  const wallNormal=r.wall&&!flying?v(r.wall.nx,0,r.wall.nz):null
  for(const q of r.own?[null,eye.clone().sub(root)]:[null])for(const k of signs){
   const A=q?v(Math.sin(r.gaze+pivotYaw),0,Math.cos(r.gaze+pivotYaw)):D,B=q?v(A.z,0,-A.x):chest,dip=q?r.dip*.6:0
   const ahead=sum([A,Math.cos(dip)],[U,-Math.sin(dip)]),upward=sum([U,Math.cos(dip)],[A,Math.sin(dip)])
   const anchor=sum([neck],[spine,-.075],[chest,k*(r.woman?.16:.178)])
   const outside=k*bank,reachForTurn=S(plant[k],0,.87)*moving*(1-ready)*(1-brake)
   if(!reachForTurn||stroke)touches[k]=null
   const tap=touches[k],passed=tap?root.distanceTo(tap.origin):0
   const touch=reachForTurn*(1-S(pace,9,19))*(1-S(passed,.09,.55))
   // The wide helmet lens exaggerates a fully extended forearm. Keep
   // the glove on its viewing ray but bring it back within reach, with
   // room to extend the outside elbow while the inside one folds.
   const helmetFlex=q&&r.pop!=null&&!guide&&!tour?glide:0
   const shoulder=q?mix(sum([q],[upward,-.3],[B,k*.2],[ahead,-.08+.105*helmetFlex]),sum([q],[U,-.3],[B,k*.23],[A,-.2]),W):anchor
   // The uphill sibling ducks his right shoulder under Lou's arm.
   // Leave the upper sleeve clear while she lifts the phone.
   if(embrace&&r.woman&&k>0)shoulder.addScaledVector(L,.022*embrace.wrap*(1-embrace.phone))
   if(embrace&&!r.woman&&k<0)shoulder.addScaledVector(U,-.05*embrace.wrap).addScaledVector(F,-.029*embrace.wrap)
   const handlingSki=cues[k].reach
   if(q&&handlingSki)shoulder.lerp(anchor,handlingSki)
   const reach=q?lerp(.72,.59,handlingSki):.59,limit=reach*.975
   // Wide, bent elbows. Drive the outside fist through the arc while
   // the inside hand stays clear of the hip and ready for the next turn.
   let grip=q?sum([q],[ahead,.76+.15*outside+.105*reachForTurn],[upward,-.54+.075*tuck-.052*outside+.065*reachForTurn],
     [B,k*(lerp(.37+.05*pressure,.23,tuck)-.035*outside)]):
    skiGrip(shoulder,A,B,k,outside,reachForTurn,ski)
   if(steep&&!q)grip.addScaledVector(U,-steep*(.17+.052*outside)).addScaledVector(A,.046*steep)
   if(helmetFlex)grip.lerp(q,.195*helmetFlex)
   // Let the wrists trail the edge change, then lift with the rebound.
   // Opposing motion also avoids a rigid pair of gloves in helmet view.
   const lag=k*Math.tanh(.72*rate)*S(pace,8,11)*moving*(1-ready)*(1-brake)*(1-tuck)
   // The outside hand comes through, the inside hand reaches down
   // toward the snow. Bring both poles forward for a checked stop.
   const driveHand=k*shoulderBank*moving*(1-ready)*(1-tuck)
   grip.addScaledVector(ahead,.038*transfer-.046*lag+.046*driveHand-.08*preload-.15*k*unwind)
       .addScaledVector(upward,.035*lag-.04*body.absorb+.018*transfer+.074*driveHand+.2*pop)
       .addScaledVector(B,k*(.026*transfer-.033*lag-.056*driveHand)+.055*checkTurn+.36*unwind)
   let pole=sum([U,.66],[A,.75],[B,-k*.16]).normalize(),fore=sum([A],[B,-k*.3]).normalize()
   if(jump){
    // Throw the arms forward on release. Open for balance, then let
    // the wrists trail the chest as the legs take the landing.
    const tight=jump.tight||0
    grip.addScaledVector(upward,.2*jump.extend+.09*jump.reach-.075*jump.hands+.125*tight)
     .addScaledVector(B,k*(.16*jump.reach+.105*jump.hands-.12*jump.tuck-.12*tight))
     .addScaledVector(ahead,.095*jump.hands-.08*jump.load-.082*tight)
    if(jump.layout||jump.spread){
     const reach=jump.layout||jump.spread
     grip.addScaledVector(B,k*.46*reach).addScaledVector(U,.33*reach).addScaledVector(F,-.42*reach)
    }
    if(grind)grip.addScaledVector(B,k*.3*grind).addScaledVector(U,.26*grind)
    if(press)grip.addScaledVector(B,k*.25*press).addScaledVector(F,-.25*k*windup)
    if(landing){
     // Keep the glove on its pole. Each fist follows a different
     // recovery arc before the wrist, elbow and basket are solved.
     const side=k*landing.side
     const dip=side<0?landing.near:landing.far
     const sweep=side*(.064*landing.brace-.1*landing.rebound+.051*landing.reset)
     grip.addScaledVector(upward,sweep-.105*dip+.062*landing.rebound)
      .addScaledVector(ahead,.08*dip-sweep-.042*landing.reset)
      .addScaledVector(B,k*(.057*dip+.058*landing.rebound))
     fore.addScaledVector(U,.22*landing.brace-.44*dip+.13*landing.rebound).normalize()
    }
   }
   if(slap&&!q)grip.lerp(sum([shoulder],[L,k*.29],[tangent,.36],[normal,.13]),slap)
   if(style&&!q)competitorGrip(style,grip,shoulder,B,upward,ahead,k)
   if(brake)grip.addScaledVector(B,k*.12*brake).addScaledVector(U,.09*brake)
   if(!q&&(brake||unwind||jump?.tight)){
    // Both checking and winding up for a spin can bring a fist in
    // front of the knee. Sweep clear before solving wrist and basket.
    const gap=k*(grip.dot(L)-stance[k].knee.dot(L))
    const guard=S(jump?.tight||0,0,.4)
    grip.addScaledVector(L,k*Math.max(0,.1+.055*guard-gap)*Math.max(brake,S(Math.abs(unwind),0,.18),guard))
   }
   if(!q&&landing){
    // A check across the landing can pull an extended elbow back
    // through the knee. Reserve lateral clearance inside the actual
    // reach sphere before finding the pole angle and wrist target.
    const centre=sum([shoulder],[fore,.062],[B,-k*.022],[U,.004])
    const reach=grip.clone().sub(centre),x=k*reach.dot(L)
    const available=Math.min(1,limit/reach.length())
    const room=Math.min(.91*limit,k*(stance[k].knee.dot(L)-centre.dot(L))+.15)
    if(x*available<room){
     const plane=reach.addScaledVector(L,-k*x)
     plane.clampLength(0,Math.sqrt(Math.max(0,limit*limit-room*room)))
     // Once the shoulder has risen clear of the knee, release this
     // constraint before the ski swings back into the fall line.
     const clear=style?style.free*S(centre.y-stance[k].knee.y,.37,.48)*S(jump.after,.22,.46):0
     grip.lerp(centre.add(plane).addScaledVector(L,k*room),S(jump.reach+jump.sink+jump.hands,0,.4)*(1-clear))
    }
   }
   if(glide){
    if(q)pole=sum([upward,lerp(.68+.3*touch+.13*driveHand,.32,tuck)],[ahead,lerp(.77-.76*touch-.11*driveHand,.97,tuck)],[B,-k*(.2+.08*pressure)+.28*checkTurn]).normalize()
    else{
     // Drive the uphill fist forward over a high knee. Swing the
     // basket out too, so the shaft clears the same knee as the cuff.
     const lift=style?.guard?style.guard*(1-S(shoulder.y-stance[k].knee.y,.105,.47)):0
     if(lift)grip.addScaledVector(B,k*.196*lift).addScaledVector(U,.474*lift).addScaledVector(A,.351*lift)
     pole=trailPole(grip,k,outside,touch,stance[k].ankle,{root,snowAt,normal,tangent,L,cross,pressure,pace,tuck})
     if(lift)pole.addScaledVector(L,-k*.43*lift).normalize()
     // One brief purchase per swing. Pivot around a world-space point
     // until the skier passes it, then let the basket skip off the snow.
     if(!tap&&touch>.9&&!stroke){
      const tip=sum([root],[grip],[pole,-1.1])
      const y=snowAt(tip.x,tip.z)
      if(Math.abs(tip.y-y)<.025){
       tip.y=y-.008
       touches[k]={tip,origin:root}
      }
     }
     if(touches[k]&&passed<.55){
      const here=touches[k].tip.clone().sub(root),delta=grip.clone().sub(here)
      const hold=(1-S(passed,.14,.55))*(1-S(Math.abs(delta.length()-1.1),.065,.19))
      pole.lerp(delta.normalize(),hold).normalize()
      grip.lerp(here.addScaledVector(delta,1.1),hold)
     }
    }
   }
   if(stroke||quiet){
    const effort=stroke?.power||0,w=quiet+effort,drive=effort/(w||1)
    const extension=lerp(.35,stroke?.reach??0,drive),sweep=lerp(.08,stroke?.sweep??0,drive)
    // At rest on a traverse, plant beside the boots on the low side.
    // The uphill hand can reach forward, the downhill arm hangs lower.
    const lowSide=planted*S(k*camber,.03,.48)*(1-drive)
    const action=sum([F,extension-.096*lowSide],[L,k*(.33+.055*brake-.055*lowSide)])
    const shaft=sum([F,sweep],[L,-k*.078],[U,Math.sqrt(Math.max(.04,1-sweep*sweep-.078**2))])
    // Pivot over a planted basket. Swing its partner outside the
    // advancing shovel while the supporting ski stays on its edge.
    const shuffle=r.pivot&&stance[k].shuffle,lift=.081*(shuffle?.lift||0)*(1-drive)
    if(shuffle){
     const rotation=turn(shuffle.yaw-yaw)*(1-drive)
     action.addScaledVector(L,k*.55*lift).applyAxisAngle(U,rotation)
     shaft.applyAxisAngle(U,rotation)
    }
    const tx=action.x-1.1*shaft.x,tz=action.z-1.1*shaft.z
    action.y=lerp(.98-.17*load,snowAt(r.x+tx,r.z+tz)-ground+1.1*shaft.y-.022,lerp(1,stroke?.plant??0,drive))
      +drive*(stroke?.lift??0)+lift
    if(!q&&stroke&&cycle>=.19&&cycle<=.78){
     // Hold the steel tip still through the drive. At speed the skier
     // runs out of arm sooner, so release earlier rather than stretching.
     const fixed=plants[k]??=v(r.x+tx,ground+action.y-1.1*shaft.y,r.z+tz)
     const tip=fixed.clone().sub(root),delta=action.clone().sub(tip)
     const w=stroke.plant*(1-S(Math.hypot(delta.x,delta.z),.86,1.18))
     delta.y=Math.sqrt(Math.max(.04,1.21-delta.x**2-delta.z**2))
     shaft.lerp(delta.normalize(),w).normalize()
     action.lerp(tip.addScaledVector(shaft,1.1),w)
    }
    if(q){
     // The hands fall out of sight on the backswing. Don't let a
     // recovering pole sweep back through the helmet camera.
     action.copy(sum([q],[ahead,.38+.7*extension-.09*lowSide],[B,k*.33],
      [upward,-.43-.13*load-k*.12*camber*planted+.006*breath*quiet+lift]))
    }
    grip.lerp(action,w);pole.lerp(shaft,w).normalize()
   }
   if(W>0){
    // Opposite arm and leg. The pole is planted beside the front boot and stays
    // put while the body walks past it. Then the hand brings it forward again,
    // with the tip trailing just above the snow.
    const reachStep=footfall(phase,-k),sw=reachStep.lead*stepLength,back=reachStep.lift*go,near=q?.2:0,step=tour?.kick?.feet[k],t=tour?.kick?.turning||0,off=step?turn(step.yaw-r.yaw)*.45*t:0
    const P=sum([F,Math.cos(off)],[L,Math.sin(off)]),R=sum([L,Math.cos(off)],[F,-Math.sin(off)])
    const walk=sum([hip],[P,lerp(.28,.36,t)+.23*sw+.032*skin*back],[R,k*(.25+.17*t+.05*back*skin)])
    const tip=sum([P,lerp(-.06,.32,t)+.29*sw-.13*back],[R,k*(.3+.26*t+.075*back*skin)])
    if(followPrint){
     const {foothold,X,Z}=stance[-k],trail=.06+.13*back
     tip.lerp(v(foothold.x-X*trail+Z*k*.3,0,foothold.z-Z*trail-X*k*.3),followPrint)
    }
    if(step?.plant)tip.lerp(v(step.plant[0],0,step.plant[1]),t)
    tip.y=snowAt(r.x+tip.x,r.z+tip.z)-ground+(.08+.041*skin)*back+.10*Math.sin(t*Math.PI)
    // The length of the pole decides how high the hand is.
    walk.y=clamp(tip.y+Math.sqrt(Math.max(0,1.21-(walk.x-tip.x)**2-(walk.z-tip.z)**2)),hip.y-.04,hip.y+.27)
    if(stepping&&!q&&!climb)climbPole(walk,tip,shoulder,fore,B,k,limit,stepping)
    // One's own hands come into view as they reach forward.
    if(q){walk.copy(sum([hip],[U,.29+.07*sw+.05*t],[P,.57+.22*sw],[R,k*(.29+.12*t)]));tip.addScaledVector(P,.27)}
    const {foot,knee}=stance[k]
    const work=sum([foot],[U,.26+.033*Math.sin(now*5+k)],[F,(q?.37:.12)+.065*Math.sin(now*2.3+k*1.4)],[L,k*.04])
    const easy=sum([hip],[U,(q?.1:-.03)+.012*breath],[F,.1+near*1.3],[L,k*.25])
    // Use the knees as hand rests and push through them to stand.
    const rest=sum([knee],[U,.112],[L,k*.024],[F,.012+.025*breath])
    if(cues[-k].reach)work.lerp(mix(knee,foot,.3).addScaledVector(L,k*.12),cues[-k].reach)
    easy.lerp(rest,Math.max(sit,brace))
    if(embrace){
     // Opposite shoulders receive the high arm. Slide the other glove
     // under the elbow and around the far side of the pack.
     const {reach,wrap,pat,pocket,phone}=embrace
     const high=k>0
     const open=sum([L,k*.445],[F,.33],[U,high?(r.woman?1.59:1.43):1.14])
     const backHeight=high?(r.woman?1.5:1.328):(r.woman?1.105:1.038)+.065*pat
     const back=sum([L,high?.13:-.206-.064*pat],[F,.569],[U,backHeight])
     easy.lerp(open,reach).lerp(back,wrap)
     if(high&&pocket){
      // Draw the left hand back over Jules's sleeve to the shoulder
      // strap, then let the phone clear the jacket on the way up.
      const pouch=sum([hip],[spine,.452],[chest,.242],[D,-.018])
      easy.lerp(pouch,pocket).addScaledVector(L,.16*Math.sin(Math.PI*pocket)+.112*Math.sin(Math.PI*phone))
      easy.addScaledVector(U,.056*Math.sin(Math.PI*pocket))
     }
     fore.lerp(sum([F,.45],[L,-k*.89],[U,-.21]).normalize(),wrap*(1-(high?pocket:0))).normalize()
    }
    if(k>0&&tour?.phone){
     const phone=sum([headAt],[chest,.184],[H,.054],[U,-.039])
     const p=easy.clone().lerp(phone,tour.phone)
     p.addScaledVector(H,.057*Math.sin(Math.PI*tour.phone))
     if(!all.phone)own('phone',once('phone',()=>{
      const m=kit()
      m.soft(BLACK,RUBBER,0,0,0,.079,.157,.014,.006)
      m.soft(0x89aeb5,STEEL,.018,.052,-.007,.036,.034,.004,.002)
      return m.done()
     }))
     const reveal=S(tour.phone,0,.24)
     put('phone',sum([p],[chest,-.044*(1-reveal)],[U,-.021*(1-reveal)]),headUp,chest)
     easy.copy(p).addScaledVector(chest,.036*S(tour.phone,0,.24))
    }
    if(heave)easy.lerp(sum([F,.44],[L,k*.29],[U,1.08]),heave)
    if(k>0&&tour?.point)easy.lerp(sum([neck],[D,.56],[U,.036],[chest,.36]),tour.point)
    if(k>0&&tour?.shade){
     const visor=q?sum([q],[ahead,.29],[upward,.165],[B,.19]):sum([neck],[H,.238],[U,.256],[chest,.082])
     easy.lerp(visor,tour.shade)
    }
    if(wall){
     walk.lerp(sum([F,-.075+.05*sw],[R,k*.32],[U,1.12+.12*sw]),wall)
     tip.lerp(sum([F,-.06+.04*sw],[R,k*.35],[U,.05]),wall)
    }
    grip=sum([grip,glide],[walk,skin+march],[easy,stand],[work,change])
    pole=sum([pole,glide],[walk.clone().sub(tip).normalize(),skin+march],[U,(stand+change)*.6]).normalize()
    if(lower){
     // Upper hand slides along the loaded strand. The brake hand feeds
     // a short length at a time, then locks low beside the harness.
     const feed=.5+.5*Math.sin(phase*2-.55)
     const guide=sum([hip],[U,.52+.11*feed],[F,.215+.045*feed],[L,.1])
     const brakeHand=sum([hip],[U,-.16+.19*feed],[F,-.055+.16*feed],[L,-.306])
     if(q)brakeHand.copy(sum([q],[ahead,.59+.04*feed],[upward,-.365+.061*feed],[B,-.31]))
     grip.lerp(k>0?guide:brakeHand,lower)
     pole.lerp(sum([U],[F,k>0?.47:.12],[L,k>0?.1:.34]).normalize(),lower).normalize()
    }
    if(handlingSki){
     // Reach just above the toe piece. As the ski comes upright, slide
     // the hand toward shoulder height along the actual rigid plank.
     const m=all['ski'+k].matrix,axis=v().setFromMatrixColumn(m,2)
     const base=v().setFromMatrixPosition(m)
     const offset=shoulder.clone().sub(base),near=offset.dot(axis)
     // Intersect the ski with the sphere of arm reach. Leave room
     // to fold the elbow when the plank passes close to the jacket.
     const distanceSq=offset.lengthSq()-near*near
     const span=Math.sqrt(Math.max(0,(limit+.09)**2-distanceSq))
     const space=Math.sqrt(Math.max(0,.3**2-distanceSq))
     const desired=packed?Math.min(-.12,near-space):Math.max(lerp(.29,near,cues[k].lift),near+space)
     const target=base.addScaledVector(axis,clamp(clamp(desired,near-span,near+span),-.36,.68))
     const toward=shoulder.clone().sub(target).normalize()
     grip.lerp(target.addScaledVector(toward,.045),handlingSki)
     pole.lerp(axis,handlingSki).normalize()
    }
   }
   if(k*grab<0){
    // Reach across to the inside edge of the opposite ski, ahead of
    // the toe piece. Sweep the pole outside the free knee.
    const {foot,along,up,lat}=stance[-k],hold=-k*grab
    const target=sum([foot],[along,.34],[lat,k*(model.waist/2000+.027)],[up,.04])
    grip.lerp(target,hold)
    pole.lerp(sum([F,.56],[L,-k],[U,.08]).normalize(),hold).normalize()
    fore.lerp(sum([U,-1],[L,-k*.55],[F,.28]).normalize(),hold).normalize()
   }else if(grab||tweak){
    grip.addScaledVector(B,k*(.22*Math.abs(grab)+.17*Math.abs(tweak)))
     .addScaledVector(U,.18*Math.abs(grab)+.14*k*tweak)
     .addScaledVector(F,-.35*Math.abs(scissors))
   }
   if(kick)kickHand(k,kick,{grip,pole,fore,stance,L,tangent,normal,model,sweep:jump.sweep})
   if(crash){
    if(q){
     const low=k===falling.sign
     // Keep the near glove in sight during the catch. Its partner
     // recoils, then comes forward as the skier pushes upright.
     const h=low?-.23:.067
     grip.addScaledVector(upward,(low?-.13:.18)*falling.hit+h*falling.down)
      .addScaledVector(B,k*(.086*falling.hit+.18*falling.down))
      .addScaledVector(ahead,(low?.16:-.12)*falling.weight+.128*falling.brace)
     crash.clear(grip,.144)
     crash.clear(shoulder,.14)
     pole.lerp(crash.local(low?-.58:.49,low?.041:.31,.83).normalize(),falling.down).normalize()
    }else{
     crash.catchArm(k,anchor,grip,pole,fore)
     // Lift the baskets over both cuffs before planting for the stop.
     grip.y+=.5*quiet*(1-quiet)*(k===falling.sign?1:1-crash.prop)
    }
   }
   const poleMesh=(q?'gripPole':'pole')+k
   let stick=grip,shaft=pole
   if(climb){
    const p=climb.hands[k]
    grip=p?v(p.x-r.x,p.y-ground,p.z-r.z):sum([hip],[F,.15-.1*k*beat],[L,k*.29],[U,.035])
    pole=sum([U,.62],[F,.78]).normalize()
   }
   if(rope||climb){
    // Carry both poles under the side straps, baskets down.
    stick=sum([hip],[spine,.58],[D,-.28],[chest,k*.21])
    shaft=sum([spine],[chest,-k*.1]).normalize()
   }
   if(park){
    const here=tour?.summit?sum([L,k*.53],[F,.32-(embrace?.forward||0)]):sum([acrossRack,k*sideOfRack*.355],[forwardRack,bench?-.75:.275])
    here.y=snowAt(r.x+here.x,r.z+here.z)-ground+1.015
    const axis=sum([U],[acrossRack,-k*sideOfRack*.065],[forwardRack,-.07]).normalize()
    stick=mix(stick,here,park)
    shaft=mix(shaft,axis,park).normalize()
    const hold=tour?.hold??park*(1-S(time,1.45,2.1))
    grip.lerp(here,hold);pole.lerp(axis,hold).normalize()
   }
   const wrist=sum([grip],[fore,-.062],[B,k*.022],[U,-.004])
   // Extend the wrist as the heel of the glove takes weight. The
   // jacket cuff rides above it rather than digging into the snow.
   if(crash&&!q&&k===falling.sign)wrist.addScaledVector(crash.N,.031*crash.press)
   if(handlingSki)wrist.lerp(sum([grip],[shoulder.clone().sub(grip).normalize(),.062]),handlingSki)
   if(wallNormal){
    // Draw the near fist and cuff in together before the impact.
    const gap=r.wall.distance+Math.min(grip.dot(wallNormal)-.103,wrist.dot(wallNormal)-.082)
    const pull=cushion(gap,.18)
    grip.addScaledVector(wallNormal,pull)
    wrist.addScaledVector(wallNormal,pull)
   }
   // Fixed humerus and forearm. Keep a little flex even at full extension.
   const far=wrist.clone().sub(shoulder),distance=far.length()
   if(distance>limit||distance<.1){
    const correction=distance?far.multiplyScalar(clamp(distance,.1,limit)/distance-1):v(0,-.1,0)
    if(q){
     shoulder.addScaledVector(correction,handlingSki-1)
     correction.multiplyScalar(handlingSki)
    }
    wrist.add(correction)
    grip.add(correction)
   }
   if(wallNormal){
    // Steer the basket parallel to the obstacle as the shoulder
    // rebounds. Preserve shaft length and the grip's attachment.
    const out=pole.dot(wallNormal)
    const gap=r.wall.distance+grip.dot(wallNormal)-1.1*out-.054
    const turn=cushion(gap,.15)/1.1
    if(turn){
     const angle=clamp(out-turn,-.999,.999)
     pole.addScaledVector(wallNormal,-out).setLength(Math.sqrt(1-angle*angle)).addScaledVector(wallNormal,angle)
    }
   }
   if(crash||stroke&&glide&&!q){
    const N=crash?.N||normal
    // Let the basket skid over the changing snow plane as the
    // wrist swings through. Keep the pole at its original length.
    for(let i=0;i<3;i++){
     const tip=sum([grip],[pole,-1.1])
     const planted=crash&&!q&&k!==falling.sign?crash.prop:0
     const error=snowAt(root.x+tip.x,root.z+tip.z)-root.y-tip.y+(crash?.065-.101*planted:-.024)
     if(error<0)break
     const cosine=pole.dot(N),vertical=clamp(cosine-error*N.y/1.1*(crash?S(falling.weight,0,.2):1),-.999,.999)
     pole.addScaledVector(N,-cosine)
     if(pole.lengthSq()<1e-8)pole.copy(tangent)
     pole.setLength(Math.sqrt(1-vertical*vertical)).addScaledVector(N,vertical)
    }
   }
   // A pole almost parallel to the forearm makes wrist roll ambiguous.
   // Tip a level grip from vertical onto the shaft without twisting it.
   // The basis in put() already removes the component along the shaft.
   const parallel=fore.dot(pole)
   if(glide&&parallel>.45){
    const level=-(fore.x*pole.x+fore.z*pole.z)/Math.max(.5,1+pole.y)
    fore.y=lerp(fore.y,level,glide*S(parallel,.45,.84))
   }
   // Walking, the elbows stay close and point back.
   const w=skin+march
   const bendOut=sum([B,k*lerp(.75+.17*helmetFlex,q?.4:.2,w)],[U,-.75+.22*helmetFlex],[A,lerp(-.35,q?-.5:-.95,w)])
   if(embrace)bendOut.lerp(sum([L,k],[U,k>0?.2:r.woman?-.35:-1.24]),embrace.reach)
   if(k>0&&embrace?.pocket)bendOut.lerp(sum([L],[F,-.94],[U,.35]),embrace.pocket*(1-embrace.phone))
   if(crash&&!q){
    // Keep the elbow to the outside of its pole as a recovering
    // shoulder passes the hand. A downward guide alone can flip the
    // IK plane through 180 degrees during this crossing.
    bendOut.lerp(sum([L,k],[U,.12],[F,-.42]),S(falling.weight,0,.34))
    bendOut.lerp(crash.elbow(k),falling.plant)
   }
   const elbow=joint(shoulder,wrist,reach*.52,reach*.48,bendOut)
   if(wallNormal)swivel(shoulder,wrist,elbow,wallNormal,cushion(r.wall.distance+elbow.dot(wallNormal)-.094,.12))
   if(crash)crash.raiseElbow(shoulder,wrist,elbow)
   if(style&&!q)competitorPole(style,grip,wrist,elbow,pole,B,k,fore)
   put((q?'grip':'hand')+k,grip,pole,fore)
   put(poleMesh,stick,shaft,tour?.summit?forwardRack:fore)
   if(crash&&!q&&k===falling.sign)projected.contact.arm(shoulder,elbow)
   // Extend just the first-person sleeve past the lower frame edge.
   // Keep the solved elbow, wrist, pole and third-person pose unchanged.
   if(q&&camera){
    const half=camera.fov*Math.PI/360
    const inward=v(0,Math.cos(half),-Math.sin(half)).applyQuaternion(camera.quaternion)
    const inset=shoulder.clone().sub(q).dot(inward)
    shoulder.addScaledVector(inward,-Math.max(0,inset+.13)*(1-handlingSki))
    if(crash)crash.clear(shoulder,.126)
   }
   limb((q?'view':'arm')+k,shoulder,elbow,wrist,sum([B,k*.8],[U,.5],[A,.12]),upper)
  }
  if(flying&&(jump.spin||jump.flip)&&!r.stabilize){
   // Rotate the complete articulated figure about its mass, not its feet.
   const centre=sum([hip],[spine,.16])
   group.quaternion.setFromAxisAngle(jump.flip?L:U,jump.flip||jump.spin-airSlip)
   group.position.add(centre).sub(centre.applyQuaternion(group.quaternion))
  }
  // Roll the folded rider about the downhill axis. Lift the rig by
  // its lowest support as the helmet, shoulder and skis trade contact.
  const rollTime=r.crash?.tumble?S(r.crash.time,.27,1.14):0
  const rolling=rollTime>0&&rollTime<1
  if(rolling){
   const centre=sum([hip],[spine,.16])
   group.quaternion.setFromAxisAngle(tangent,2*Math.PI*rollTime*r.crash.sign)
   group.position.add(centre).sub(centre.applyQuaternion(group.quaternion))
   let lift=-Infinity
   const support=(name,radius,z=0)=>{
    const p=v(0,0,z).applyMatrix4(all[name].matrix).applyQuaternion(group.quaternion).add(group.position)
    lift=Math.max(lift,snowAt(p.x,p.z)+radius-p.y)
   }
   support(r.woman?'headW':'head',.17)
   support('hips',.17);support('hood',.16);support('pack',.18)
   for(const k of signs){
    support('hand'+k,.08);support('boot'+k,.11)
    for(const z of [-.78,0,.86])support('ski'+k,.04,z)
   }
   group.position.y+=lift*S(rollTime,0,.08)*(1-S(rollTime,.92,1))
  }
  if(powder&&!jump?.grind&&!r.crash)group.position.y-=glide*(1-(jump?.float||0))*sink(pace,pressure)
  const absent=r.woman?['head']:['headW','braid']
  for(const f of Object.values(faces))f.mesh.visible=false
  if(act&&!r.own){
   const key=r.woman?'headW':'head'
   absent.push(key,'headlamp')
   if(!faces[act.name]){
    const f=faces[act.name]=refugePortrait(act.name,u,extra,lamp)
    group.add(f.mesh)
   }
   const f=faces[act.name]
   // Use the same moving rim as the jacket mesh for the tucked knit.
   const [rim,right,front]=coatRing(1)
   const up=v().crossVectors(front,right).normalize()
   basis.makeBasis(right.normalize(),up,front.normalize()).setPosition(rim)
   f.mesh.visible=true;f.pose(all[key].matrix,act,basis)
  }
  // Build just the two faces used by the final close-ups, on demand.
  // Each has its own moving jaw and cheek mesh, including in shadows.
  const portrait=tour?.summit&&tour.screenTime!=null?(r.woman?'lou':'jules'):null
  if(portrait){
   const base=r.woman?'headW':'head'
   if(!portraits[portrait]){
    const face=portraits[portrait]=summitFace(r.woman)
    own(portrait,face.geometry)
    own(portrait+'Kit',once(portrait+'Kit',()=>head(r.woman,'summit')))
   }
   portraits[portrait].pose(tour.screenTime)
   all[portrait].matrix.copy(all[base].matrix)
   all[portrait+'Kit'].matrix.copy(all[base].matrix)
   absent.push(base)
  }
  for(const name in portraits)if(portrait!==name)absent.push(name,name+'Kit')
  for(const k of signs){
   const name='palm'+k,hand='hand'+k
   if(embrace){
    if(!palms[k]){
     palms[k]=looseGlove(k,all[hand].geometry)
     own(name,palms[k].geometry)
    }
    palms[k].pose(embrace.reach*(k===1?1-embrace.pocket:1))
    all[name].matrix.copy(all[hand].matrix)
    absent.push(hand)
   }else if(palms[k])absent.push(name)
  }
  // The skier's-eye view is the helmet camera's, so only its shadow is seen.
  if(!tour?.phone)absent.push('phone')
  if(!secured)absent.push('rack','web-1','web1')
  if(!r.own)absent.push('gopro')
  if(!r.lamp)absent.push('headlamp')
  for(const name in all)all[name].visible=!absent.includes(name)&&(/^(view|grip)/.test(name)?r.own:!r.own||/^(ski|boot)/.test(name)||!!tour&&/^(leg|cuff)/.test(name))
  if(r.own&&packed&&time<3.35)for(const k of signs){
   // The skis and poles on the wearer's back belong to the shadow only.
   all['ski'+k].visible=all['skiPlank'+k].visible=false
   if(rope)all['gripPole'+k].visible=false
  }
  projected.orient(root,plane,light,sun,!!bench)
  projected.contact.update(root,hip,falling,snowAt)
  for(const [flat,mesh] of shadows)flat.visible=!absent.some(name=>all[name]===mesh)
  updateShading(r.woman)
  const contact=glide>0&&!flying&&!grind&&!rolling
  if(cut)deposits.set(0,0)
  else if(dt>.004)collect(dt,pace,lean,brake,contact,r.pressure??1,jump?.sink||0)
  if(contact)tracks?.carve(group,root,stance,lean,brake,jump?.sink||0)
  if(cut||dt>.004)spray.update(cut?0:dt,root,stance,F,L,fall,cross,lean,brake,jump?.sink||0,contact,transfer)
  if(!last||dt>.004||still)last={x:r.x,z:r.z,lean,now,flying}
 }
 // Transform the eye by exactly the same motion as the gloves and skis.
 function helmet(camera,r){
  // The downward glance opens the frame past the knees. Keep both
  // boots connected to the folded legs, just as in a changeover.
  if(r.air.kick&&camera.zoom<1)for(const k of signs){
   all['leg'+k].visible=all['cuff'+k].visible=true
  }
  if(r.air.pivot&&!r.air.grind)camera.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(U,r.air.pivot))
  if(r.air.airborne){
   const origin=v(r.x,r.air.y+.24*r.air.tuck,r.z)
   camera.position.sub(origin).applyQuaternion(group.quaternion).add(group.position)
   camera.quaternion.premultiply(group.quaternion)
  }
  camera.updateMatrixWorld()
 }
 // Track the lens on the helmet, including the lowered head on skins
 // and the small pitch of the lamp barrel relative to its strap.
 function lampPose(){
  const m=all.headlamp.matrix
  const {x,y,z}=v(0,.074,.148).applyMatrix4(m).applyQuaternion(group.quaternion).add(group.position)
  const beam=v(0,-.002,.01).transformDirection(m).applyQuaternion(group.quaternion)
  return {x,y,z,yaw:Math.atan2(beam.x,beam.z),dip:Math.asin(clamp(beam.y,-1,1))}
 }
 return {update,group,parts:all,helmet,lampPose}
}

// Shared fittings for close-up scenes with a different skeleton and lighting.
export const skierKit={head,braid,headlamp,hand,hood,pack,emptyPack:()=>pack(false,false),packedShovel,rack,boot,cuff,plank,ski,stick,joint}
