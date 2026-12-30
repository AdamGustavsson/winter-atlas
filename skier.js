import {portrait} from './portraits.js'
import {changeover,gearCue,pivotStep,footfall,poleStroke} from './motion.js'
import {planeHeight} from './terrain.js'
import {skiContact} from './skiContact.js'
import {sunAim,sunWay} from './daylight.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {localLight} from './shadows.js'
import {snowSpray} from './spray.js'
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
// Surface kinds: cloth, hard shell, mirror lens, metal, ski top, rubber.
const CLOTH=0,SHELL=1,LENS=2,METAL=3,TOP=4,RUBBER=5
const COAT=0x14757c,NAVY=0x16333c,PANTS=COAT,NECK=0x16333c,HAIR=0xd9a552,ORANGE=0xf0662a,PACK=0x2a3036,BOOT=0x30363d,BLACK=0x15191e,GLOVE=0x20262d,TAN=0xc08a52,STEEL=0xaab3ba,WHITE=0xf3f5f6
const signs=[-1,1]
// Rigid equipment, merged into one shape per moving part.
function kit(){
 const at=[],norm=[],tint=[],surf=[],ix=[]
 function add(g,color,kind,m=new T.Matrix4(),uv){
  const n=at.length/3,p=new V(),r=new T.Matrix3().getNormalMatrix(m),{position:a,normal:b}=g.attributes
  for(let i=0;i<a.count;i++){
   p.fromBufferAttribute(a,i);const w=uv?uv(p):[0,0];p.applyMatrix4(m);at.push(p.x,p.y,p.z)
   p.fromBufferAttribute(b,i).applyMatrix3(r).normalize();norm.push(p.x,p.y,p.z)
   tint.push((color>>16)/255,(color>>8&255)/255,(color&255)/255);surf.push(kind,...w,0)
  }
  if(g.index)for(const i of g.index.array)ix.push(i+n);else for(let i=0;i<a.count;i++)ix.push(i+n)
 }
 const put=(x,y,z,rot=[0,0,0],s=[1,1,1])=>new T.Matrix4().compose(v(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(...rot)),v(...s))
 const k={
  add,
  ball:(c,kind,x,y,z,a,b,d,rot)=>add(new T.SphereGeometry(1,28,20),c,kind,put(x,y,z,rot,[a,b,d])),
  soft:(c,kind,x,y,z,a,b,d,r,rot)=>add(new RoundedBoxGeometry(a,b,d,3,r),c,kind,put(x,y,z,rot)),
  rod(c,kind,a,b,ra,rb=ra,n=12){
   const A=v(...a),B=v(...b),d=B.clone().sub(A),l=d.length()
   add(new T.CylinderGeometry(rb,ra,l,n,1),c,kind,new T.Matrix4().compose(A.add(B).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(v(0,1,0),d.divideScalar(l)),v(1,1,1)))
  },
  bent(c,kind,points,r,n=10){add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>v(...p))),16,r,n),c,kind)
   for(const p of [points[0],points.at(-1)])k.ball(c,kind,...p,r,r,r)},
  // A closed skin through a list of outlines with equally many points.
  loft(c,kind,rings,uv){
   const n=rings[0].length,pos=[],index=[]
   for(const r of rings)for(const p of r)pos.push(...p)
   for(let j=0;j+1<rings.length;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;index.push(a,a+n,b,b,a+n,b+n)}
   for(const [j,flip] of [[0,0],[rings.length-1,1]])for(let i=1;i+1<n;i++){const o=j*n;index.push(o,o+(flip?i+1:i),o+(flip?i:i+1))}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(index);g.computeVertexNormals();add(g,c,kind,undefined,uv)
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
 for(const s of signs)for(let i=2;i<n-9;i+=1){const a=edge[i][s<0?0:1],b=edge[i+1][s<0?0:1];m.rod(STEEL,METAL,[a[0],a[1]+.0015,a[2]],[b[0],b[1]+.0015,b[2]],.0022,.0022,4)}
 return m.done()
}
function ski(side){
 const m=kit()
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
 const m=kit()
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
 const m=kit(),rings=[]
 for(const [y,w,d,z] of [[-.02,.049,.066,-.002],[.03,.052,.07,0],[.1,.055,.071,.002],[.17,.059,.073,.004],[.2,.061,.075,.004]])rings.push(Array.from({length:24},(_,i)=>{const a=-i/24*Math.PI*2;return [w*Math.cos(a),y+(y>.18?.02*Math.sin(-a+Math.PI):0),z+d*Math.sin(a)*-1]}))
 m.loft(BOOT,SHELL,rings.map(r=>r.slice().reverse()))
 m.ball(BLACK,CLOTH,0,.2,.003,.054,.035,.066);m.soft(0x2f3a45,SHELL,0,.1,.068,.05,.17,.016,.007)
 for(const y of [.055,.115]){m.soft(y>.1?ORANGE:BLACK,SHELL,0,y,.077,.07,.013,.012,.004);m.soft(STEEL,METAL,side*.045,y,.058,.03,.018,.01,.003,[0,side*.8,0])}
 m.add(new T.TorusGeometry(1,.16,6,28),BLACK,CLOTH,new T.Matrix4().compose(v(0,.172,.004),new T.Quaternion().setFromAxisAngle(v(1,0,0),Math.PI/2),v(.06,.075,.09)))
 m.ball(STEEL,METAL,side*.056,.0,-.005,.008,.014,.014)
 return m.done()
}
// Helmet, goggles, face and neck warmer. Looks along z, eyes at the origin.
function head(woman,lowCollar=false){
 const m=kit()
 m.ball(0xd9a184,CLOTH,0,-.03,-.012,.076,.105,.088);m.ball(0xd39a7c,CLOTH,0,-.045,.077,.014,.022,.018)
 if(lowCollar){
  m.ball(0xd9a184,CLOTH,0,-.077,.026,.057,.049,.057)
  m.ball(0x753e33,CLOTH,0,-.079,.081,.017,.005,.003)
  m.ball(NECK,CLOTH,0,-.153,.004,.086,.048,.094)
 }else m.ball(NECK,CLOTH,0,-.092,.004,.086,.066,.094)
 m.rod(NECK,CLOTH,[0,-.21,-.045],[0,lowCollar?-.136:-.09,-.012],.088,.082,24)
 if(woman)m.ball(HAIR,CLOTH,0,-.062,-.075,.07,.05,.045);if(woman)for(const s of signs)m.ball(HAIR,CLOTH,s*.077,-.055,.02,.014,.05,.03)
 // The shell flares a little above the ears and round the back.
 const g=new T.SphereGeometry(1,44,30,0,Math.PI*2,0,Math.PI*.62),p=g.attributes.position
 for(let i=0;i<p.count;i++){
  let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const low=S(-y,-.1,.36),front=S(z,.35,.9)
  y=Math.max(y,lerp(-1,.14,front));p.setXYZ(i,x*(1+.05*low),y,z*(1+.04*low))
 }
 g.computeVertexNormals();m.add(g,0x242b31,SHELL,new T.Matrix4().compose(v(0,.028,-.022),new T.Quaternion(),v(.112,.122,.134)))
 m.ball(BLACK,CLOTH,0,.018,-.024,.106,.108,.127)
 for(const s of signs){
  for(const [z,l] of [[.03,.05],[-.03,.06],[-.085,.045]])m.soft(BLACK,RUBBER,s*.047,.137-Math.abs(z+.02)*.35,z,.012,.014,l,.005,[-(z+.02)*1.6,0,-s*.42])
  m.soft(BLACK,CLOTH,s*.099,-.045,-.02,.026,.085,.085,.012,[0,0,s*.07]);m.rod(BLACK,CLOTH,[s*.094,-.075,-.005],[s*.03,-.142,.045],.007)
  m.soft(ORANGE,SHELL,s*.108,.03,-.04,.012,.018,.1,.005,[.12,0,s*-.05])
 }
 m.rod(BLACK,CLOTH,[-.03,-.142,.045],[.03,-.142,.045],.007);m.soft(BLACK,RUBBER,0,-.03,-.146,.05,.032,.02,.008)
 // Goggles: frame, curved mirror lens and a strap around the helmet.
 const patch=(r,w,h)=>{const q=new T.SphereGeometry(r,36,18,Math.PI/2-w,w*2,Math.PI/2-h,h*2),a=q.attributes.position
  for(let i=0;i<a.count;i++){const u=Math.atan2(a.getX(i),a.getZ(i))/w,e=1-.24*Math.abs(u)**5,nose=a.getY(i)<0?.032*Math.exp(-((u/.2)**2))*-a.getY(i)/(r*h):0;a.setY(i,a.getY(i)*e+nose)}
  q.rotateY(0);q.computeVertexNormals();return q}
 const place=new T.Matrix4().makeTranslation(0,.0,-.004)
 m.add(patch(.104,.98,.47),BLACK,RUBBER,place);m.add(patch(.1095,.86,.37),0x3a7fb5,LENS,place)
 const band=[];for(let j=0;j<=3;j++)for(let i=0;i<=40;i++){const a=lerp(.85,Math.PI*2-.85,i/40),b=1-Math.cos(a);band.push(Math.sin(a)*.1205,.016+(j/3-.5)*.04+.004*b,-.022+Math.cos(a)*.1435)}
 const strap=new T.BufferGeometry(),ix=[];for(let j=0;j<3;j++)for(let i=0;i<40;i++){const a=j*41+i;ix.push(a,a+41,a+1,a+1,a+41,a+42)}
 strap.setAttribute('position',new T.Float32BufferAttribute(band,3));strap.setIndex(ix.concat(ix.slice().reverse()));strap.computeVertexNormals()
 const q=strap.attributes.normal,b=strap.attributes.position;for(let i=0;i<q.count;i++){const n=v(b.getX(i),0,b.getZ(i)+.022).normalize();q.setXYZ(i,n.x,0,n.z)}
 m.add(strap,ORANGE,CLOTH)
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
function hand(side){
 const m=kit()
 m.soft(GLOVE,CLOTH,side*.034,0,-.012,.034,.092,.085,.015,[0,side*.22,0]);m.soft(TAN,CLOTH,side*.05,.002,-.008,.012,.07,.06,.006,[0,side*.22,0])
 for(let i=0;i<4;i++){
  const y=.034-i*.0225,l=[.94,1.04,1,.86][i]
  m.bent(GLOVE,CLOTH,[[side*.036,y,.022],[side*.03,y,.043*l],[side*.004,y,.047*l],[-side*.024,y,.034*l],[-side*.03,y,.008]],.0125)
  m.ball(TAN,CLOTH,side*.033,y,.04*l,.009,.0085,.009)
 }
 m.bent(GLOVE,CLOTH,[[side*.024,.036,-.03],[side*.002,.05,-.028],[-side*.022,.05,-.004],[-side*.026,.042,.024]],.0145)
 return m.done()
}
function stick(side){
 const m=kit()
 // Pole: moulded grip, strap, two-part shaft and a powder basket.
 m.rod(BLACK,RUBBER,[0,-.075,0],[0,.075,0],.0135,.016,16);m.ball(BLACK,RUBBER,0,.08,0,.021,.015,.021);m.ball(ORANGE,SHELL,0,.09,0,.013,.008,.013)
 m.bent(NAVY,CLOTH,[[0,.066,-.012],[side*.035,.05,-.055],[side*.03,-.02,-.075],[0,-.045,-.03]],.005,6)
 m.rod(0x2b3138,METAL,[0,-1.06,0],[0,-.07,0],.0058,.0085);m.rod(ORANGE,SHELL,[0,-.5,0],[0,-.3,0],.0084,.0089);m.rod(WHITE,SHELL,[0,-.29,0],[0,-.27,0],.0092)
 m.add(new T.TorusGeometry(.042,.0055,6,24),BLACK,RUBBER,new T.Matrix4().makeRotationX(Math.PI/2).setPosition(0,-1.03,0))
 for(let i=0;i<4;i++)m.rod(BLACK,RUBBER,[0,-1.02,0],[.042*Math.cos(i*Math.PI/2),-1.03,.042*Math.sin(i*Math.PI/2)],.004)
 m.rod(STEEL,METAL,[0,-1.1,0],[0,-1.05,0],.002,.005)
 return m.done()
}
// A roomy hood, cut to go over the helmet, hanging down the back.
function hood(){
 const m=kit()
 m.ball(COAT,CLOTH,0,-.03,-.082,.15,.1,.074,[-.3,0,0]);m.ball(NAVY,CLOTH,0,.03,-.062,.128,.046,.064,[-.25,0,0])
 m.bent(COAT,CLOTH,[[-.105,.02,.05],[-.135,.045,-.03],[-.085,.05,-.115],[.085,.05,-.115],[.135,.045,-.03],[.105,.02,.05]],.021,10)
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
function pack(guide,withShovel=true){
 const m=kit()
 m.soft(PACK,CLOTH,0,0,-.075,.275,.44,.15,.06);m.soft(PACK,CLOTH,0,.2,-.06,.235,.1,.125,.045,[.18,0,0])
 m.soft(0x353d45,CLOTH,0,-.045,-.152,.215,.29,.05,.024);m.soft(0x1d2328,CLOTH,0,0,.005,.23,.4,.03,.014)
 m.soft(ORANGE,CLOTH,0,.247,-.06,.09,.012,.026,.005)
 for(const [y,w] of [[.075,.19],[-.02,.16]])m.soft(BLACK,RUBBER,0,y,-.179,w,.007,.005,.002)
 m.soft(ORANGE,CLOTH,.078,.055,-.183,.01,.04,.005,.002);m.soft(COAT,CLOTH,0,-.115,-.179,.07,.03,.004,.002)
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
 for(const k of signs)for(const y of [.1,-.1]){m.soft(BLACK,CLOTH,k*.139,y,-.08,.008,.02,.15,.003);m.soft(STEEL,METAL,k*.143,y,-.05,.008,.026,.022,.003)}
 if(withShovel)addShovelHandle(m)
 for(const k of signs)m.bent(ORANGE,CLOTH,[[k*.05,.21,-.125],[k*.052,.255,-.09],[k*.05,.245,-.02]],.005,6)
 m.soft(PACK,CLOTH,0,-.2,-.02,.3,.07,.08,.03)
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
function sleeve(part,rows,sides){
 const n=(rows+1)*(sides+1),g=new T.BufferGeometry(),pos=new Float32Array(n*3),nor=new Float32Array(n*3),surf=[],tint=[],ix=[]
 for(let j=0;j<=rows;j++)for(let i=0;i<=sides;i++){surf.push(CLOTH,i/sides,j/rows,part);tint.push(1,1,1);if(j<rows&&i<sides){const a=j*(sides+1)+i;ix.push(a,a+1,a+sides+1,a+1,a+sides+2,a+sides+1)}}
 g.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));g.setAttribute('normal',new T.BufferAttribute(nor,3).setUsage(T.DynamicDrawUsage))
 g.setAttribute('tint',new T.Float32BufferAttribute(tint,3));g.setAttribute('surf',new T.Float32BufferAttribute(surf,4));g.setIndex(ix)
 const circleX=new Float64Array(sides+1),circleZ=new Float64Array(sides+1)
 for(let i=0;i<=sides;i++){
  const w=i/sides*Math.PI*2
  circleX[i]=Math.cos(w);circleZ[i]=Math.sin(w)
 }
 // ring(t) gives centre, the two half axes and an optional outward ripple.
 function shape(ring){
  for(let j=0;j<=rows;j++){
   const [c,a,b]=ring(j/rows)
   for(let i=0;i<=sides;i++){
    const x=circleX[i],z=circleZ[i],k=(j*(sides+1)+i)*3
    pos[k]=c.x+a.x*x+b.x*z;pos[k+1]=c.y+a.y*x+b.y*z;pos[k+2]=c.z+a.z*x+b.z*z
   }
  }
  const W=sides+1
  for(let j=0;j<=rows;j++)for(let i=0;i<=sides;i++){
   const k=j*W+i,l=j*W+(i===0?sides-1:i-1),r=j*W+(i===sides?1:i+1),d=j?k-W:k,u=j<rows?k+W:k
   const ax=pos[r*3]-pos[l*3],ay=pos[r*3+1]-pos[l*3+1],az=pos[r*3+2]-pos[l*3+2],bx=pos[u*3]-pos[d*3],by=pos[u*3+1]-pos[d*3+1],bz=pos[u*3+2]-pos[d*3+2]
   const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,q=Math.sqrt(x*x+y*y+z*z)||1
   nor[k*3]=x/q;nor[k*3+1]=y/q;nor[k*3+2]=z/q
  }
  g.attributes.position.needsUpdate=g.attributes.normal.needsUpdate=true
 }
 return {g,shape}
}
function shapeLimb(surface,a,b,c,out,radius,flat=1){
 // The bend is rounded, so cloth never creases to a point.
 const curve=t=>{const w=.3,s=t*2;if(s<1-w)return mix(a,b,s);if(s>1+w)return mix(b,c,s-1);const k=(s-1+w)/(2*w),p=mix(a,b,1-w),q=mix(b,c,w);return mix(mix(p,b,k),mix(b,q,k),k)}
 surface.shape(t=>{
  const p=curve(t),d=curve(Math.min(1,t+.02)).sub(curve(Math.max(0,t-.02))).normalize(),x=v().crossVectors(out,d).normalize(),z=v().crossVectors(d,x),r=radius(t)
  return [p,x.multiplyScalar(r),z.multiplyScalar(r*flat)]
 })
}
const braidRadius=t=>.04*(1-.35*t)*(1+.14*Math.abs(Math.sin(t*28)))*(t>.86&&t<.89?.6:1)*(t>.97?.35:1)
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
   void main(){world=(modelMatrix*vec4(position,1.)).xyz;offset=mat3(modelMatrix)*position+(modelMatrix[3].xyz-cameraPosition);nrm=mat3(modelMatrix)*normal;paint=tint;what=surf;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);${close?'gl_Position.z=gl_Position.w*(-.999+.25*min(gl_Position.w,3.));':''}}`,
  fragmentShader:`
   uniform vec3 mode;uniform sampler2D grain,top;uniform float lamp,cliffBounce;uniform bool harness;uniform vec3 coat,navy,helmet,accent,pack,hair;
   varying vec3 world,nrm,paint,offset;varying vec4 what;
   ${localLight}${air}
   float hash1(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4375.85);}
   float soft1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash1(i),hash1(i+vec2(1.,0.)),f.x),mix(hash1(i+vec2(0.,1.)),hash1(i+1.),f.x),f.y);}
   float line1(float d,float w){float a=fwidth(d);return 1.-smoothstep(w,w+a,abs(d));}
   float over(float edge,float d){float a=fwidth(d);return smoothstep(edge-a,edge+a,d);}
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
     vec3 pants=coat;
    #endif
    const vec3 pale=vec3(.95,.62,.2),ink=vec3(.05,.07,.08),web=vec3(.13,.15,.17);
    if(kind<.5){
     if(part>.5&&part<1.5){
      // Long shell jacket: dark shoulders, taped zips, big pockets, two-way zip.
      float back=abs(q.x-.75),front=abs(q.x-.25),rise=q.y-.07*(1.-smoothstep(0.,.25,back));
      c=mix(coat,navy,over(.7,rise));bump-=.003*line1(rise-.7,.004);
      c=mix(c,ink,line1(front,.0045));bump+=.005*line1(front-.016,.002);
      if(q.y>.5&&q.y<.66){float zip=abs(front-.075-.03*(q.y-.5));c=mix(c,pale,line1(zip,.0032));}
      float px1=abs(front-.115),py1=abs(q.y-.24);float pocket=max(px1/.062,py1/.085);
      bump+=.006*(1.-over(1.,pocket));c=mix(c,coat*.72,line1(pocket-1.,.035));c=mix(c,pale,line1(q.y-.318,.004)*step(px1,.05));
      c=mix(c,coat*.82,line1(q.y-.045,.003));bump-=.003*line1(q.y-.045,.006);
      // Pack straps and hip belt.
      float strap=line1(front-.098+.035*smoothstep(.55,.9,q.y),.017)*step(.4,q.y)*step(.0,.25-front);
      strap=max(strap,line1(q.y-.66,.007)*step(front,.09));strap=max(strap,line1(q.y-.36,.02)*step(front,.24));
      c=mix(c,web,strap);bump+=.008*strap;
      c=mix(c,accent,line1(front-.098,.007)*line1(q.y-.6,.018)*step(q.x,.25));
     }else if(part>1.5&&part<2.5){
      c=mix(navy,coat,over(.2,q.y));bump-=.003*line1(q.y-.2,.004);
      #ifdef GUIDE
       c=mix(c,vec3(.98),line1(q.y-.29,.046));
      #endif
      c=mix(c,coat*.72,over(.86,q.y));c=mix(c,ink,over(.925,q.y));
      c=mix(c,pale,line1(q.y-.33,.05)*line1(q.x-.5,.004));bump-=.002*line1(q.x-.5,.006);
      // Reinforced cuff and contrasting bartacks on the adjustment tab.
      float cuff=line1(q.y-.92,.043);
      float stitch=line1(abs(q.y-.92)-.031,.0018);
      float dash=.48+.52*smoothstep(-.4,.2,cos(q.x*251.33));
      c=mix(c,web,cuff*.86);
      c=mix(c,mix(ink,pale,.61),stitch*dash*.65);
      c=mix(c,accent,line1(q.y-.91,.014)*line1(abs(q.x-.5)-.24,.006));
      bump+=.002*cuff;
     }else if(part>3.5){
      // Three strands, crossing over each other, and a band near the end.
      float s=abs(fract(q.x*2.)-.5)*2.,plait=abs(fract(q.y*9.+s*.55)-.5)*2.;
      c=mix(hair*.76,min(hair*1.2+.04,vec3(1.)),smoothstep(.1,.9,plait))*(.86+.2*soft1(vec2(q.x*60.,q.y*30.+q.x*20.)));
      c=mix(c,accent,line1(q.y-.87,.022));bump+=.004*plait;
     }else if(part>2.5){
      // Loose bib trousers: side vents, thigh pockets, tough knees and hems.
      float side=min(q.x,1.-q.x);c=pants;c=mix(c,ink,line1(side,.0045)*step(.2,q.y));bump+=.004*line1(side-.018,.003);
      float px1=abs(side-.105),pocket=max(px1/.07,abs(q.y-.27)/.085);
      bump+=.006*(1.-over(1.,pocket));c=mix(c,pants*.7,line1(pocket-1.,.035));c=mix(c,pale,line1(q.y-.215,.004)*step(px1,.05));
      float knee=max(abs(q.x-.25)/.14,abs(q.y-.53)/.13);c=mix(c,pants*.78,1.-over(1.,knee));bump-=.002*line1(knee-1.,.03);
      c=mix(c,navy,over(.9,q.y+.05*line1(q.x-.5,.2)));
     }
     // Webbing follows the cloth through flexion, even on a kick turn.
     if(harness&&part>.5&&part<3.5&&(part<1.5||part>2.5)){
      float d=q.y-(part<1.5?.34:.266),w=part<1.5?.048:.024;
      c=mix(c,vec3(.09,.12,.15),line1(d,w));
      c=mix(c,vec3(1.,.38,.055),line1(abs(d)-w*.73,.0045));
      bump+=.006*line1(d,w);
     }
     if(part>.5&&part<3.5){
      // Folds gather at the knee, the elbow and the waist, and run round the limb.
      float joint=part<1.5?exp(-pow((q.y-.16)/.16,2.)):exp(-pow((q.y-.5)/.2,2.))+.8*exp(-pow((q.y-.92)/.08,2.));
      vec2 w=vec2(cos(q.x*6.2832),sin(q.x*6.2832))*1.3;
      float a=soft1(vec2(q.y*(part<1.5?17.:26.)+w.x*1.1,w.y*1.7+part*7.)),b=soft1(vec2(q.y*52.+w.y*2.,w.x*3.+part*3.));
      if(part>1.5&&part<2.5){
       // Shallow oblique creases gather near the sleeve ends. Round the
       // fold crests to avoid sharp noisy edges on a close helmet camera.
       float roll=soft1(vec2(q.y*32.+1.9*w.x+.46*a,w.y*.89+3.));
       bump+=(.007*(roll-.5)+.003*(b-.5))*(.42+.85*joint);
       c*=.93+.13*roll;
      }else bump+=(.0105*abs(a-.5)*2.+.0026*b)*(.5+joint);
     }
     c*=.965+.07*soft1(q*vec2(180.,260.));gloss=.045;tight=14.;
    }else if(kind<1.5){gloss=.42;tight=90.;}
    else if(kind<2.5){
     // The lens mirrors the snow, the skyline and the sky.
     vec3 r=reflect(-eye,n);float sky=smoothstep(-.05,.09,r.y+.05*sin(atan(r.x,r.z)*9.));
     c=mix(vec3(.93,.52,.2),mix(vec3(.36,.62,.72),vec3(.09,.2,.5),smoothstep(0.,.75,r.y)),sky);gloss=1.3;tight=220.;
    }else if(kind<3.5){vec3 r=reflect(-eye,n);c*=.45+.75*smoothstep(-.25,.35,abs(r.y));gloss=.8;tight=70.;}
    else if(kind<4.5){c=texture2D(top,vec2(q.x,1.-q.y)).rgb;gloss=.32;tight=110.;}
    else{gloss=.08;tight=20.;}
    if(bump!=0.){
     // Lift the surface by the height of its seams and folds.
     vec3 px=dFdx(offset),py=dFdy(offset),r1=cross(py,n),r2=cross(n,px);float det=dot(px,r1),fade=1.-smoothstep(12.,34.,dist);
     vec3 grad=sign(det)*(dFdx(bump)*r1+dFdy(bump)*r2);n=normalize(max(abs(det),1e-12)*n-grad*fade*1.6);
    }
    vec3 s=sunDir();float lit=lamp*occlusion(world+n*.03);
    vec3 bounce=(skyLight()*.35+sunLight()*.34*lamp)*max(0.,.55-.45*n.y);
    vec3 shine=c*(skyLight()*(.6+.34*n.y)+bounce+sunLight()*lit*pow(max(0.,dot(n,s)),.85)*1.1);
    // Broad return from the snow on dark gloves, trousers and sleeves.
    // Work in this shader's display-space palette and preserve night contrast.
    float darkCloth=(1.-smoothstep(.10,.42,max(c.r,max(c.g,c.b))))*(1.-step(1.5,kind));
    shine+=darkCloth*(.7-.3*n.y)*(.048*skyLight()+.055*sunLight()*lamp);
    float rim=pow(clamp(1.-dot(n,eye),0.,1.),4.);
    // Cool skylight reflected from the snowfield on a shaded rock step.
    shine+=cliffBounce*(1.-lit)*skyLight()*(c*(.46-.18*n.y)+.14*rim);
    shine+=sunLight()*lit*gloss*pow(max(0.,dot(reflect(-s,n),eye)),tight)+skyLight()*rim*(.06+gloss*.35);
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
export function skiStance({lean,camber,moving,flex,release,brake=0,tuck=0,ready=0,bendKnees=0,transfer=0}){
  const pressure=S(Math.abs(lean),.04,.59),bank=Math.sin(lean)
  const incline=clamp(lean-.58*camber,-.92,.92)
  const counter=clamp(camber*.42+bank*.16,-.32,.32)*moving*(1-tuck)
  // Retract at edge change, then reach out with the new outside ski.
  // Hinge at the hip in the snow frame, keeping the shins against the cuffs.
  const compress=.067*flex*(1-ready)+.084*release+.073*brake
  const legLength=.77-.044*moving-.026*pressure-.14*tuck-compress-bendKnees+.032*transfer
  const setback=.12+.085*moving+.033*pressure+.12*tuck+.88*compress+.65*bendKnees-.067*transfer
  return {incline,counter,legLength,setback,pressure,bank,camber,release,tuck,
   bend:.54+.24*moving+1.04*tuck+.07*pressure+.98*compress,
   lead:bank*.115+.135*camber,width:.13+.014*moving+.043*pressure+.024*brake}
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
// Skis, boots and the like never change shape, so all skiers share them.
const shared={},once=(name,make)=>shared[name]??=make()
// fine: how closely the clothes are woven. Friends further off need less.
export function skier({tracks,scene,u,extra,air,snow,grooming,fine=1,guide=false}){
 const lamp={value:1},print=skiTop(),sheet={value:print.texture},wear=Object.fromEntries(Object.keys(looks.her).map(k=>[k,{value:new T.Color()}])),mat=finish(extra,air,u,lamp,sheet,wear),near=finish(extra,air,u,lamp,sheet,wear,true),group=new T.Group(),all={},shadows=[]
 mat.uniforms.harness={value:false}
 near.uniforms.harness=mat.uniforms.harness
 near.uniforms.cliffBounce=mat.uniforms.cliffBounce={value:0}
 if(guide)mat.defines.GUIDE=1
 // The shared shadow map is redrawn in steps, too slowly for someone at racing
 // speed. This skier is flattened onto the snow instead. Taking the darker of
 // two colours keeps overlapping parts from adding up.
 const plane={value:new T.Vector4(0,1,0,0)},shade=new T.ShaderMaterial({depthWrite:false,side:T.DoubleSide,transparent:true,blending:T.CustomBlending,blendEquation:T.MinEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6,
  uniforms:{mode:u.mode,grain:u.grain,lamp,plane,timber:{value:false}},
  vertexShader:`uniform vec3 mode;uniform vec4 plane;varying float away;void main(){vec3 p=(modelMatrix*vec4(position,1.)).xyz,s=${sunAim};float t=(dot(plane.xyz,p)-plane.w)/max(.12,dot(plane.xyz,s));away=t;p-=s*max(0.,t);p+=plane.xyz*.012;vec4 q=viewMatrix*vec4(p,1.),c=projectionMatrix*q;float near=min(-.7,q.z+.05);c.z=(projectionMatrix[2][2]*near+projectionMatrix[3][2])/-near*c.w;gl_Position=q.z<-.7?c:projectionMatrix*q;}`,
  fragmentShader:`uniform vec3 mode;uniform float lamp;uniform bool timber;varying float away;void main(){vec3 dark=timber?vec3(.21,.17,.15):mix(vec3(.40,.51,.74),vec3(.34,.40,.62),mode.z);gl_FragColor=vec4(mix(vec3(1.),dark,lamp*(1.-smoothstep(4.,9.,away))),1.);}`})
 const own=(name,g)=>{const mesh=new T.Mesh(g,/^(view|grip)/.test(name)?near:mat);mesh.frustumCulled=false;mesh.renderOrder=25;mesh.matrixAutoUpdate=false;group.add(mesh)
  const flat=new T.Mesh(g,shade);flat.frustumCulled=false;flat.renderOrder=24;flat.matrixAutoUpdate=false;flat.matrix=mesh.matrix;group.add(flat);shadows.push([flat,mesh])
  return all[name]=mesh
 }
 const cloth={},faces={}
 const cover=(name,part,rows,sides)=>{cloth[name]=sleeve(part,Math.round(rows*fine),Math.round(sides*fine));own(name,cloth[name].g)}
 for(const k of signs){own('ski'+k,once('ski'+k,()=>ski(k)));own('boot'+k,once('boot'+k,()=>boot(k)));own('pole'+k,once('pole'+k,()=>stick(k)));own('skiPlank'+k,once('skiPlank'+k,()=>plank()));own('cuff'+k,once('cuff'+k,()=>cuff(k)));own('hand'+k,once('hand'+k,()=>hand(k)));cover('arm'+k,2,30,20);cover('view'+k,2,30,20);own('grip'+k,all['hand'+k].geometry);own('gripPole'+k,all['pole'+k].geometry);cover('leg'+k,3,34,24)}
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
 let wind=0,last=null,rate=0,plant={'-1':0,1:0}
 const basis=new T.Matrix4(),plants={},touches={}
 // Put a part at p with its y axis along up and its z axis near ahead.
 function put(name,p,up,ahead,scale=1){
  const y=up.clone().normalize(),x=v().crossVectors(y,ahead).normalize(),z=v().crossVectors(x,y),m=all[name]
  m.matrix.copy(basis.makeBasis(x,y,z).setPosition(p));if(scale!==1)m.matrix.scale(scale.isVector3?scale:v(scale,scale,scale))
 }
 function limb(name,...args){
  shapeLimb(cloth[name],...args)
 }
 const ladder=stops=>t=>{let i=1;while(i<stops.length-1&&t>stops[i][0])i++;const [a,b]=stops[i-1],[c,d]=stops[i];return lerp(b,d,S(t,a,c))}
 const thigh=ladder([[0,.118],[.12,.125],[.34,.117],[.5,.107],[.62,.111],[.8,.112],[.92,.119],[1,.116]]),upper=ladder([[0,.014],[.035,.064],[.1,.093],[.35,.083],[.5,.077],[.75,.071],[.9,.062],[.95,.05],[1,.054]])
 const wide=ladder([[0,.196],[.1,.205],[.3,.186],[.55,.182],[.74,.199],[.86,.164],[.94,.098],[1,.092]]),deep=ladder([[0,.168],[.1,.176],[.3,.166],[.55,.153],[.74,.137],[.86,.114],[.94,.094],[1,.092]])
 const broad=ladder([[0,0],[.3,.014],[.55,.025],[.74,.021],[.86,.014],[.94,0],[1,0]])
 function update(r,eye,light,now,camera){
  const tour=r?.tour,act=tour?.portrait,secured=!!r?.harness
  mat.uniforms.harness.value=secured
  group.visible=!!r
  if(!r){if(last)spray.reset();last=null;return}
  // She wears teal, he wears rust red.
  const outfit=r.look||(r.woman?looks.her:looks.him)
  for(const k in wear)wear[k].value.setRGB(...rgb(outfit[k]))
  lamp.value=light;const model=print.show(r.skis)
  // A tour crosses hidden crevasses on the level of the snow around them.
  const jump=r.air,flying=jump?.airborne,ready=jump?.ready||0
  const grab=jump?.grab||0,scissors=jump?.scissors||0,tweak=jump?.tweak||0
  const grind=jump?.grind||0,press=jump?.press||0,pivotYaw=r.stabilize&&!grind?0:jump?.pivot||0
  const surface=r.deck==null?(x,z)=>snow(x,z,eye):(x,z)=>Math.max(r.deck,snow(x,z,eye))
  const bed=surface(r.x,r.z)
  // In flight the running surfaces follow the skis, independent of the
  // terrain passing below. Blend back to separate edge contacts at touchdown.
  const ground=flying?jump.y+.24*jump.tuck:bed
  const snowAt=jump?.float?(x,z)=>{
   const d=(x-r.x)*Math.sin(r.yaw)+(z-r.z)*Math.cos(r.yaw)
   const plane=ground-d*jump.grade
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
  shade.uniforms.timber.value=!!bench
  const rope=mode==='rope',packed=rope||mode==='boot',sit=tour?.sit||0,brace=tour?.brace||0
  const march=packed?travel:0,skin=mode==='skin'?travel:0,glide=mode==='ski'?travel:0
  const stand=1-travel-change,W=1-glide
  let wall=0,yaw=r.yaw+pivotYaw,slope=0
  if(packed&&travel){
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
   const m=u.mode.value,s=sunWay(m),l=Math.hypot(s.x,s.z),ax=-s.x/l,az=-s.z/l,low=s.y/l<.45
   // Follow the sun past the helmet camera to the snow, further out downhill.
   // The low evening sun reaches beyond where the shadow fades, so stop short.
   let far=low?4:1.8
   if(!low)for(let i=0;i<5;i++)far=clamp((1.95+ground-snow(r.x+ax*far,r.z+az*far,eye))*l/s.y,1.8,5)
   const a=v(ax*far,snow(r.x+ax*far,r.z+az*far,eye)-bed,az*far),b=v(-az,(snow(r.x-az,r.z+ax,eye)-snow(r.x+az,r.z-ax,eye))/2,ax),n=v().crossVectors(b,a).normalize();if(n.y<0)n.negate()
   // Lift it over any bulge in between, or the snow would hide part of it.
   let over=0;for(const t of [.2,.4,.6,.8,1,1.1])for(const k of [-.35,0,.35]){const x=ax*far*t-az*k,z=az*far*t+ax*k;over=Math.max(over,snow(r.x+x,r.z+z,eye)-bed+(n.x*x+n.z*z)/n.y)}
   plane.value.set(n.x,n.y,n.z,n.dot(root)+(bed-ground+Math.min(.2,over))*n.y)
  }
  // Positive bank is a right turn. The left leg (+L) carries the load.
  // Read the release before the skis go flat so the next hand can lead.
  const dt=last?now-last.now:0,travelled=last?Math.hypot(r.x-last.x,r.z-last.z):0
  const cut=!last||dt<0||dt>.5||travelled>6,still=cut||dt===0
  if(!last)wind=0;else if(!still&&dt>.004)wind+=(S(travelled/dt,1,17)-wind)*(1-Math.exp(-dt*3))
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
  const pace=r.speed??0,brake=r.skid||0,moving=glide*S(pace,.8,4)
  const switching=S(Math.abs(rate),.26,1.4)*moving*(1-ready)
  const release=switching*(1-S(Math.abs(lean),.08,.46))
  const tuck=(1-ready)*clamp(r.tuck||0,0,1)*(1-S(Math.abs(lean),.07,.52))*(1-.94*switching)*(1-brake)
  // Follow the snow in the direction of travel. On unfilmed lines sample
  // a few metres around the bindings in place of the film's compression.
  const alongSnow=d=>snowAt(r.x+X*d,r.z+Z*d)
  const fall=(alongSnow(-1)-alongSnow(1))/2,grade=clamp(fall,-.5,1.3)
  const flex=r.flex??(moving?Math.tanh((alongSnow(-2.6)+alongSnow(2.6)-2*ground)*2.1)*moving:0)
  const normal=sum([U],[F,grade]).normalize(),tangent=sum([F],[U,-grade]).normalize()
  const phase=tour?.phase||0,go=tour?.go||0,beat=Math.cos(phase)
  const stride=footfall(phase,1).lead*(tour?.stride??1),swing=stride*(skin+march)
  const blend=(ski,climb,walk,rest,work)=>ski*glide+climb*skin+walk*march+rest*stand+work*change
  const clock=tour?tour.elapsed:r.elapsed
  const low=1-S(pace,3.8,7.8)
  const cycle=r.stroke??((clock??0)/1.16%1)
  const start=1-S(clock??0,1.6,3.35)
  const flat=tour?.kind==='ski'?S(clock??0,3,5)*S(tour.left??0,4,8)*(1-S(pace,2.1,4.2)):0
  const power=r.stroke!=null?+(r.stroke<1):clock!=null&&!tour?.pause?Math.max(start*low,flat):0
  const stroke=poleStroke(cycle,glide*power*(1-ready)*(1-brake)*(1-S(Math.abs(lean),.13,.45)))
  const load=stroke?stroke.load*stroke.power:0,quiet=glide*(1-S(pace,.15,2.8))*(1-(stroke?.power||0))
  if(cut||!stroke||cycle<.19||cycle>.78){plants[1]=plants[-1]=null}
  const cues={'-1':gearCue(time,-1),1:gearCue(time,1)}
  const rackYaw=tour?.pause?.rack??yaw,acrossRack=v(Math.cos(rackYaw),0,-Math.sin(rackYaw)),forwardRack=v(Math.sin(rackYaw),0,Math.cos(rackYaw))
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
  const idle=stand*(1-sit),breath=Math.sin(now*1.72+(tour?.pause?.seed||0)*2)
  const lower=rope?march:0,weight=go*beat,drop=Math.cos(phase*2)
  const pivot=tour?.pause?.pivot
  // Keep the jacket facing more down the hill as the legs steer across
  // it. Look through the turn without dragging both shoulders along.
  const cross=moving?(snowAt(r.x-L.x,r.z-L.z)-snowAt(r.x+L.x,r.z+L.z))/2:0
  const camber=Math.atan(cross*normal.y)*moving
  // The outside ski loads towards the shovel as the new edge engages.
  // Pressure migrates to the heel as the skier finishes the arc.
  const transfer=Math.tanh(3.8*lean*rate)*S(pace,8,11)*moving*(1-brake)*(1-ready)
  const ski=skiStance({lean,camber,moving,flex,release,brake,tuck,ready,transfer,bendKnees:(jump?.compression||0)+.07*Math.abs(grab)})
  const {incline,counter,legLength,setback,pressure,bank}=ski
  const windup=press*(jump?.sign||0)
  const gaze=act?yaw+act.look:r.gaze
  const face=yaw+counter-.48*grind*pivotYaw-.36*tweak+.46*grab-.24*scissors+.32*windup+
   clamp(turn(gaze-yaw),-1,1)*(.68*(1-.8*W)+.21*stand-.51*moving)*(1-lower)
  const D=v(Math.sin(face),0,Math.cos(face)),E=v(Math.cos(face),0,-Math.sin(face))
  const hip=sum([U,blend(0,.93+.016*drop,.89+.02*drop,.95,.47)+.063*quiet-.105*load+.007*breath*stand],
   [F,blend(0,-.01,.02,-.01,-.21)+.085*quiet-.07*load],
   [normal,glide*(.125+legLength*Math.cos(incline))],[tangent,-glide*setback],
   [L,-glide*Math.sin(incline)*(legLength+.105)+.014*swing-.041*weight*march+.035*idle*Math.sin(now*.63)])
  // Squat over the binding, then transfer weight toward the planted
  // tail. This moves the shoulder with the chest rather than detaching it.
  hip.addScaledVector(acrossRack,.08*sideOfRack*sideReach)
  if(grind)hip.addScaledVector(tangent,.16*grind)
  if(press)hip.addScaledVector(tangent,.42*press).addScaledVector(normal,.075*press)
  hip.y-=.095*Math.abs(sideReach)+(packed?.055*handling:.55*dipToSki)
  if(pivot)for(const k of signs)hip.addScaledVector(L,-.063*k*pivotStep(pivot,k).lift)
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
  const twist=sum([L,.55],[E,.45],[F,.32*scissors]).normalize(),pelvicTilt=.48*lean-.68*camber+.19*scissors
  const pelvis=sum([twist,Math.cos(pelvicTilt)],[normal,Math.sin(pelvicTilt)],[F,.13*swing]).normalize()
  const bow=lerp(Math.max(0,-fall),.32,wall)
  const bend=blend(ski.bend,.16+.3*bow,.24+.35*bow,.03,2.2)
    +(jump ? .42*jump.load-.46*jump.extend+.52*jump.tuck+.53*jump.fold:0)
    +.54*load-.43*quiet+.66*brace+.09*sit+.014*breath*stand
  const spine=skiSpine(lean,L,D,bend,normal,glide)
  if(grab)spine.addScaledVector(U,-.42*Math.abs(grab)+.16*Math.abs(scissors)).normalize()
  if(sideReach)spine.addScaledVector(acrossRack,.22*sideOfRack*sideReach).normalize()
  if(lower)spine.lerp(sum([U],[F,-.31+.092*drop],[L,.054*weight]).normalize(),lower).normalize()
  const neck=sum([hip],[spine,.5],[D,-.02]),chest=sum([E,Math.cos(lean*.13)],[U,Math.sin(lean*.13)],[D,-.24*swing+.13*lower]).normalize()
  if(grab)chest.addScaledVector(U,.48*grab).normalize()
  if(dipToSki)chest.addScaledVector(U,-3*Math.sign(binding)*dipToSki).normalize()
  // Keep the parked binding placement through gear changes. Blend into
  // edge contact as a touring or free skier starts moving.
  const carving=r.flex!=null?glide:moving
  const lap=v(),stance={}
  for(const k of signs){
   // The inside ski leads on level snow. On a traverse, bring the uphill
   // foot forward too so its raised boot doesn't force the knee back.
   const step=tour?.kick?.feet[k],cue=cues[k],gait=footfall(phase,k)
   const on=packed?0:1-cue.release
   const floatLead=flying?.065*(jump.sign||1)*(jump.float||0)*(1-Math.abs(grab))*(1-grind):0
   const lead=-k*(ski.lead+floatLead)*glide+.29*k*swing+sit*(bench?.11+k*.04:.42+k*.066)
   const side=k*(lerp(ski.width,.115+.03*(stand+change),W)+.058*sit+.06*lower-narrow)
   const shuffle=pivot&&pivotStep(pivot,k),toes=step?.yaw??shuffle?.yaw??yaw
   const X=Math.sin(toes),Z=Math.cos(toes),F1=v(X,0,Z)
   const foot=step?v(step.at[0],0,step.at[1]):shuffle?v(Z*side,0,-X*side):sum([L,side],[F,lead])
   const wx=r.x+foot.x,wz=r.z+foot.z
   let along,edge
   if(carving>0){
    const contact=skiContact(snowAt,wx,wz,toes,clamp(lean*1.29,-.95,.95),model.waist/2000,.62+.16*(jump?.float||0))
    along=sum([F1,Math.cos(contact.pitch)],[U,-Math.sin(contact.pitch)])
    edge=contact.roll*carving
    foot.y=contact.y-ground
    if(carving<1){
     const front=snowAt(wx+X*.75,wz+Z*.75),back=snowAt(wx-X*.75,wz-Z*.75)
     along.lerp(sum([F1],[U,(front-back)/1.5]).normalize(),1-carving).normalize()
     foot.y=lerp(foot.y,Math.max(snowAt(wx,wz),(front+back)/2)-ground,1-carving)
    }
   }else{
    const span=lerp(.14,.75,on),front=snowAt(wx+X*span,wz+Z*span),back=snowAt(wx-X*span,wz-Z*span)
    along=sum([F1],[U,(front-back)/(2*span)+Math.tan(step?.tip||0)]).normalize()
    edge=clamp(lean*1.1,-.95,.95)
    foot.y=Math.max(snowAt(wx,wz),(front+back)/2)-ground+.054*Math.abs(Math.sin(edge))*.8+(step?.lift||0)+.084*(shuffle?.lift||0)+march*go*(.116+.066*S(-fall,.1,.6))*gait.lift-.034*(1-on)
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
   const lat=v().crossVectors(U,along).normalize(),up=v().crossVectors(along,lat),roll=sum([up,Math.cos(edge)],[lat,-Math.sin(edge)])
   const patch=patches[k],{position,uv}=patch.geometry.attributes
   patch.visible=!flying&&Math.hypot(eye.x-wx,eye.z-wz)<40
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
   const rollFoot=go*gait.toe*(1-wall)+.5*S(-k*stride,.05,1)*wall
   const unclip=packed?0:cue.step
   const heel=step?(step.heel??step.tip*.85):.5*S(-k*stride,.05,1)*skin+(rope?0:rollFoot*march),hinge=sum([foot],[along,.15],[roll,.04])
   const sole=sum([along,Math.cos(heel)],[roll,-Math.sin(heel)]),shaft=sum([roll,Math.cos(heel)],[along,Math.sin(heel)]),boot=sum([hinge],[sole,-.15],[shaft,-.04])
   boot.addScaledVector(U,.124*unclip).addScaledVector(L,-k*.03*unclip)
   put('boot'+k,boot,shaft,sole)
   const ankle=sum([boot],[shaft,.125],[sole,-.045])
   stance[k]={foot,along,up,X,Z,lat,cue,ankle,sole,step}
   // A rut under one ski must not stretch the thigh. Lower both sockets
   // together before solving either knee, leaving some flex at full reach.
   if(glide===1){
    const delta=sum([hip],[pelvis,k*.095],[ankle,-1]),rise=delta.dot(normal)
    const limit=Math.sqrt(Math.max(0,.85**2-delta.lengthSq()+rise*rise))
    hip.addScaledVector(normal,Math.min(0,limit-rise))
   }
  }
  for(const k of signs){
   const {ankle,sole,along,lat,step}=stance[k],socket=sum([hip],[pelvis,k*.095])
   // Keep the knees apart as the raised boot turns across the body.
   const outward=k*(.08+.07*pressure+Math.abs(scissors)*(k*scissors>0?.36:.13))
   const knee=joint(ankle,socket,.43,.45,sum([sole,1-sit],[U,sit],[L,-Math.sin(incline)*.56+outward],[U,.1],[lat,k*((step?.lift||0)*3+wall*1.35)]))
   stance[k].knee=knee
   lap.addScaledVector(knee,.5).addScaledVector(socket,-.5)
   const shin=knee.clone().sub(ankle).normalize();put('cuff'+k,ankle,shin,sole)
   limb('leg'+k,sum([socket],[spine,.05]),knee,sum([ankle],[shin,.085]),along,thigh)
  }
  put('hips',hip,sum([spine],[U]),v().crossVectors(pelvis,U))
  const seat=sum([lap.normalize(),.62],[spine,-.5]).normalize(),base=sum([hip],[seat,.2],[D,-.01]),belly=sum([hip],[spine,.16],[D,-.012]),top=sum([neck],[D,.012],[U,.045])
  const coatRing=t=>{
   const a=mix(base,belly,t),b=mix(belly,top,t),c=mix(a,b,t),d=b.sub(a).normalize(),x=mix(pelvis,chest,S(t,.1,.7));x.addScaledVector(d,-x.dot(d)).normalize()
   return [c,x.clone().multiplyScalar(wide(t)+(r.woman?0:broad(t))),v().crossVectors(x,d).multiplyScalar(deep(t))]
  }
  cloth.coat.shape(coatRing)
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
  put('pack',sum([hip],[spine,.27],[D,-.142]),sum([spine],[D,-.06]),v().crossVectors(chest,spine).normalize())
  if(packed||time>0)for(const k of signs){
   const {cue,foot,along,up}=stance[k]
   if(!packed&&!cue.release)continue
   const t=cue.lift,arc=Math.sin(Math.PI*t),slot=k*sideOfRack
   // The skis lean against the back of the bench, clear of the seat.
   const parked=sum([acrossRack,slot*(bench?.39:.5)],[forwardRack,bench?-.815:-.025])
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
  const look=clamp(turn(gaze-face),-1.6,1.6)*.6+face-.24*bank*moving,H=v(Math.sin(look),act?act.nod:lerp(-.1-clamp(fall,-.2,.6)*.45,-.12-.9*change-.3*brace+.145*sit-.23*lower-.55*(tour?.kick?.turning||0)*(1-(r.own?1:0)),W),Math.cos(look)).normalize(),crown=v().crossVectors(H,v().crossVectors(U,H).normalize())
  for(const name of [r.woman?'headW':'head','gopro','headlamp'])put(name,sum([neck],[U,.195-.05*tuck],[H,.07+.05*tuck]),sum([crown,1],[L,-Math.sin(lean*.18)]),H)
  if(r.woman){
   // At rest the braid hangs over the pack. At speed it streams out and flutters.
   const out=sum([D,-1],[spine,D.dot(spine)]).normalize(),sway=wind*(.05*Math.sin(now*11)+.03*Math.sin(now*17.3))-.14*lean
   const nape=sum([neck],[U,.1-.03*tuck],[out,.06]),mid=sum([hip],[spine,.545],[out,.3],[L,sway*.3])
   const hang=sum([hip],[spine,.2],[out,.35],[L,sway*.5]),fly=sum([mid],[D,-.24],[U,-.13+.03*Math.sin(now*13)],[L,sway]),tip=mix(hang,fly,wind)
   limb('braid',nape,mid,tip,L,braidRadius)
  }
  // Arms. Through the skier's own eyes a second pair belongs to the view,
  // while the body's own pair only casts its shadow.
  for(const q of r.own?[null,eye.clone().sub(root)]:[null])for(const k of signs){
   const A=q?v(Math.sin(r.gaze+pivotYaw),0,Math.cos(r.gaze+pivotYaw)):D,B=q?v(A.z,0,-A.x):chest,dip=q?r.dip*.6:0
   const ahead=sum([A,Math.cos(dip)],[U,-Math.sin(dip)]),upward=sum([U,Math.cos(dip)],[A,Math.sin(dip)])
   const anchor=sum([neck],[spine,-.075],[chest,k*(r.woman?.16:.178)])
   const outside=k*bank,reachForTurn=S(plant[k],0,.87)*moving*(1-ready)*(1-brake)
   if(!reachForTurn||stroke)touches[k]=null
   const tap=touches[k],passed=tap?root.distanceTo(tap.origin):0
   const touch=reachForTurn*(1-S(pace,9,19))*(1-S(passed,.09,.55))
   const shoulder=q?mix(sum([q],[upward,-.3],[B,k*.2],[ahead,-.08]),sum([q],[U,-.3],[B,k*.23],[A,-.2]),W):anchor
   const handlingSki=cues[k].reach
   if(q&&handlingSki)shoulder.lerp(anchor,handlingSki)
   const reach=q?lerp(.72,.59,handlingSki):.59,limit=reach*.975
   // Wide, bent elbows. Drive the outside fist through the arc while
   // the inside hand stays clear of the hip and ready for the next turn.
   let grip=q?sum([q],[ahead,.76+.15*outside+.105*reachForTurn],[upward,-.54+.075*tuck-.052*outside+.065*reachForTurn],
     [B,k*(lerp(.37+.05*pressure,.23,tuck)-.035*outside)]):
    skiGrip(shoulder,A,B,k,outside,reachForTurn,ski)
   // Let the wrists trail the edge change, then lift with the rebound.
   // Opposing motion also avoids a rigid pair of gloves in helmet view.
   const lag=k*Math.tanh(.72*rate)*S(pace,8,11)*moving*(1-ready)*(1-brake)*(1-tuck)
   grip.addScaledVector(ahead,.038*transfer-.046*lag)
       .addScaledVector(upward,.035*lag-.033*flex*moving+.018*transfer)
       .addScaledVector(B,k*(.026*transfer-.033*lag))
   let pole=sum([U,.66],[A,.75],[B,-k*.16]).normalize(),fore=sum([A],[B,-k*.3]).normalize()
   if(jump){
    // Throw the arms forward on release. Open for balance, then let
    // the wrists trail the chest as the legs take the landing.
    grip.addScaledVector(upward,.2*jump.extend+.09*jump.reach-.075*jump.hands)
     .addScaledVector(B,k*(.16*jump.reach+.105*jump.hands-.12*jump.tuck))
     .addScaledVector(ahead,.095*jump.hands-.08*jump.load)
    if(grind)grip.addScaledVector(B,k*.3*grind).addScaledVector(U,.26*grind)
    if(press)grip.addScaledVector(B,k*.25*press).addScaledVector(F,-.25*k*windup)
   }
   if(brake)grip.addScaledVector(B,k*.12*brake).addScaledVector(U,.09*brake)
   if(glide){
    if(q)pole=sum([upward,lerp(.68+.3*touch,.32,tuck)],[ahead,lerp(.77-.76*touch,.97,tuck)],[B,-k*(.2+.08*pressure)]).normalize()
    else{
     pole=trailPole(grip,k,outside,touch,stance[k].ankle,{root,snowAt,normal,tangent,L,cross,pressure,pace,tuck})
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
    const action=sum([F,extension],[L,k*(.33+.055*brake)])
    const shaft=sum([F,sweep],[L,-k*.078],[U,Math.sqrt(Math.max(.04,1-sweep*sweep-.078**2))])
    const tx=action.x-1.1*shaft.x,tz=action.z-1.1*shaft.z
    action.y=lerp(.98-.17*load,snowAt(r.x+tx,r.z+tz)-ground+1.1*shaft.y-.022,lerp(1,stroke?.plant??0,drive))
      +drive*(stroke?.lift??0)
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
     action.copy(sum([q],[ahead,.38+.7*extension],[B,k*.33],[upward,-.43-.13*load]))
    }
    grip.lerp(action,w);pole.lerp(shaft,w).normalize()
   }
   if(W>0){
    // Opposite arm and leg. The pole is planted beside the front boot and stays
    // put while the body walks past it. Then the hand brings it forward again,
    // with the tip trailing just above the snow.
    const sw=-k*stride,back=footfall(phase,-k).lift*go,near=q?.2:0,step=tour?.kick?.feet[k],t=tour?.kick?.turning||0,off=step?turn(step.yaw-r.yaw)*.45*t:0
    const P=sum([F,Math.cos(off)],[L,Math.sin(off)]),R=sum([L,Math.cos(off)],[F,-Math.sin(off)])
    const walk=sum([hip],[P,lerp(.28,.36,t)+.23*sw],[R,k*(.25+.17*t)])
    const tip=sum([P,lerp(-.06,.32,t)+.29*sw-.13*back],[R,k*(.3+.26*t)]);tip.y=snowAt(r.x+tip.x,r.z+tip.z)-ground+.08*back+(step?.lift||0)*.6
    // The length of the pole decides how high the hand is.
    walk.y=clamp(tip.y+Math.sqrt(Math.max(0,1.21-(walk.x-tip.x)**2-(walk.z-tip.z)**2)),hip.y-.04,hip.y+.27)
    // One's own hands come into view as they reach forward.
    if(q){walk.copy(sum([hip],[U,.29+.07*sw+.05*t],[P,.57+.22*sw],[R,k*(.29+.12*t)]));tip.addScaledVector(P,.27)}
    const {foot,knee}=stance[k]
    const work=sum([foot],[U,.26+.033*Math.sin(now*5+k)],[F,(q?.37:.12)+.065*Math.sin(now*2.3+k*1.4)],[L,k*.04])
    const easy=sum([hip],[U,(q?.1:-.03)+.012*breath],[F,.1+near*1.3],[L,k*.25])
    // Use the knees as hand rests and push through them to stand.
    const rest=sum([knee],[U,.112],[L,k*.024],[F,.012+.025*breath])
    if(cues[-k].reach)work.lerp(mix(knee,foot,.3).addScaledVector(L,k*.12),cues[-k].reach)
    easy.lerp(rest,Math.max(sit,brace))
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
   const own=(q?'gripPole':'pole')+k
   let stick=grip,shaft=pole
   if(rope){
    // Carry both poles under the side straps, baskets down.
    stick=sum([hip],[spine,.58],[D,-.28],[chest,k*.21])
    shaft=sum([spine],[chest,-k*.1]).normalize()
   }
   if(park){
    const here=sum([acrossRack,k*sideOfRack*.355],[forwardRack,bench?-.75:.275])
    here.y=snowAt(r.x+here.x,r.z+here.z)-ground+1.015
    const axis=sum([U],[acrossRack,-k*sideOfRack*.065],[forwardRack,-.07]).normalize()
    stick=mix(stick,here,park)
    shaft=mix(shaft,axis,park).normalize()
    const hold=park*(1-S(time,1.45,2.1))
    grip.lerp(here,hold);pole.lerp(axis,hold).normalize()
   }
   const wrist=sum([grip],[fore,-.062],[B,k*.022],[U,-.004])
   if(handlingSki)wrist.lerp(sum([grip],[shoulder.clone().sub(grip).normalize(),.062]),handlingSki)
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
   put((q?'grip':'hand')+k,grip,pole,fore)
   put(own,stick,shaft,fore)
   // Walking, the elbows stay close and point back.
   const w=skin+march,elbow=joint(shoulder,wrist,reach*.52,reach*.48,sum([B,k*lerp(.75,q?.4:.2,w)],[U,-.75],[A,lerp(-.35,q?-.5:-.95,w)]))
   // Extend just the first-person sleeve past the lower frame edge.
   // Keep the solved elbow, wrist, pole and third-person pose unchanged.
   if(q&&camera){
    const half=camera.fov*Math.PI/360
    const inward=v(0,Math.cos(half),-Math.sin(half)).applyQuaternion(camera.quaternion)
    const inset=shoulder.clone().sub(q).dot(inward)
    shoulder.addScaledVector(inward,-Math.max(0,inset+.13)*(1-handlingSki))
   }
   limb((q?'view':'arm')+k,shoulder,elbow,wrist,sum([B,k*.8],[U,.5],[A,.12]),upper)
  }
  if(flying&&(jump.spin||jump.flip)&&!r.stabilize){
   // Rotate the complete articulated figure about its mass, not its feet.
   const centre=sum([hip],[spine,.16])
   group.quaternion.setFromAxisAngle(jump.flip?L:U,jump.flip||jump.spin)
   group.position.add(centre).sub(centre.applyQuaternion(group.quaternion))
  }
  const absent=r.woman?['head']:['headW','braid']
  for(const f of Object.values(faces))f.mesh.visible=false
  if(act&&!r.own){
   const key=r.woman?'headW':'head'
   absent.push(key,'headlamp')
   if(!faces[act.name]){
    const f=faces[act.name]=portrait(act.name,u,extra,lamp)
    group.add(f.mesh)
   }
   const f=faces[act.name]
   // Use the same moving rim as the jacket mesh for the tucked knit.
   const [rim,right,front]=coatRing(1)
   const up=v().crossVectors(front,right).normalize()
   basis.makeBasis(right.normalize(),up,front.normalize()).setPosition(rim)
   f.mesh.visible=true;f.pose(all[key].matrix,act,basis)
  }
  // The skier's-eye view is the helmet camera's, so only its shadow is seen.
  if(!secured)absent.push('rack','web-1','web1')
  if(!r.own)absent.push('gopro')
  if(!r.lamp)absent.push('headlamp')
  for(const name in all)all[name].visible=!absent.includes(name)&&(/^(view|grip)/.test(name)?r.own:!r.own||/^(ski|boot)/.test(name)||!!tour&&/^(leg|cuff)/.test(name))
  if(r.own&&packed&&time<3.35)for(const k of signs){
   // The skis and poles on the wearer's back belong to the shadow only.
   all['ski'+k].visible=all['skiPlank'+k].visible=false
   if(rope)all['gripPole'+k].visible=false
  }
  for(const [flat,mesh] of shadows)flat.visible=light>.02&&mesh.material!==near&&!absent.some(name=>all[name]===mesh)
  const contact=glide>0&&!flying&&!grind
  if(contact)tracks?.carve(group,root,stance,lean,brake,jump?.sink||0)
  if(cut||dt>.004)spray.update(cut?0:dt,root,stance,F,L,fall,cross,lean,brake,jump?.sink||0,contact,transfer)
  if(!last||dt>.004||still)last={x:r.x,z:r.z,lean,now}
 }
 // Transform the eye by exactly the same motion as the gloves and skis.
 function helmet(camera,r){
  if(r.air.pivot&&!r.air.grind)camera.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(U,r.air.pivot))
  if(r.air.airborne){
   const origin=v(r.x,r.air.y+.24*r.air.tuck,r.z)
   camera.position.sub(origin).applyQuaternion(group.quaternion).add(group.position)
   camera.quaternion.premultiply(group.quaternion)
  }
  camera.updateMatrixWorld()
 }
 return {update,group,parts:all,helmet}
}

// Shared fittings for close-up scenes with a different skeleton and lighting.
export const skierKit={head,braid,headlamp,hand,hood,pack,emptyPack:()=>pack(false,false),packedShovel,rack,boot,cuff,plank,ski,stick,joint}
