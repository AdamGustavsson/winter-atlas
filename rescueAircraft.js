import * as T from 'three'
import {cabinClosed} from './rescueAudio.js'
import {v,group,mesh,box,oval,rod,line,ring,print,weld,glass,black,steel,white,yellow} from './rescueModel.js'

const red=0xe82019,ink=0x0b1621,pi=Math.PI
const stations=[ // nose section, half beam, centre, half height, roundness
 [-3.1,.26,.56,.27,.96],[-2.25,.63,.24,.63,.85],[-1.65,.88,.12,.87,.74],
 [-1.12,.99,.04,1,.69],[.45,1.02,.03,1.01,.68],[1.14,.99,.015,.984,.69],
 [1.54,.944,-.026,.93,.72],[1.91,.854,-.098,.81,.78],[2.28,.717,-.202,.647,.85],
 [2.55,.568,-.312,.478,.92],[2.76,.348,-.372,.32,.96],[2.86,.13,-.39,.141,1],[2.88,.006,-.39,.006,1]
]
const curves=[1,2,3,4].map(i=>new T.SplineCurve(stations.map(a=>new T.Vector2(a[0],a[i]))))
function hull(z,a,pad=0){
 let k=1
 while(k<stations.length-1&&stations[k][0]<z)k++
 const f=(k-1+(z-stations[k-1][0])/(stations[k][0]-stations[k-1][0]))/(stations.length-1)
 const [w,c,h,e]=curves.map(s=>s.getPoint(f).y)
 const q=r=>Math.sign(r)*Math.abs(r)**e
 return [q(Math.sin(a))*(w+pad),c+q(Math.cos(a))*(h+pad),z]
}
function skin(parent,m,z0,z1,a,b,pad=0){
 const pos=[],ix=[],n=48
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
  const z=T.MathUtils.lerp(z0,z1,j/n)
  pos.push(...hull(z,T.MathUtils.lerp(a,b,i/n),pad))
  const k=j*(n+1)+i
  if(j<n&&i<n)ix.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals()
 mesh(parent,g,m)
}
function beacon(parent,x,y,z,color){
 const m=new T.MeshBasicMaterial({color})
 oval(parent,m,x,y,z,.057,.058,.065)
 const sprite=new T.Sprite(new T.SpriteMaterial({color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 const c=document.createElement('canvas');c.width=c.height=64
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,1,32,32,32)
 g.addColorStop(0,'#fff');g.addColorStop(.24,'#ffffff8e');g.addColorStop(1,'#ffffff00')
 ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
 sprite.material.map=new T.CanvasTexture(c)
 parent.add(sprite);sprite.position.set(x,y,z);sprite.scale.setScalar(.85)
 return sprite
}
// The operator kneels just inside the starboard sill. Keep the legs planted
// while the shoulders lean out and the helmet follows the moving hook.
export function hoistOperator(body){
 const suit=0x345779,web=0x152333,trim=0xc6d8dd
 const base=group(body,.56,-.27,.044),torso=group(base),head=group(torso,0,.703,0)
 const control=group(torso,.398,.303,.05)
 oval(base,web,0,0,0,.149,.124,.198)
 rod(torso,suit,[0,.004,0],[0,.46,0],.172,.202).scale.z=1.09
 oval(torso,suit,0,.465,0,.156,.101,.242)
 oval(torso,web,0,.545,0,.134,.078,.147)
 oval(torso,web,0,.074,0,.19,.056,.209)
 for(const s of [-1,1]){
  const hip=[0,0,s*.105],knee=[.329,-.267,s*.156],ankle=[-.044,-.28,s*.141]
  rod(base,suit,hip,knee,.116,.094)
  oval(base,web,...knee,.103,.106,.094)
  rod(base,suit,knee,ankle,.091,.069)
  box(base,web,-.118,-.255,s*.141,.166,.223,.126,.05)
  // Wide shoulder webbing, narrow reflective tape and quick release.
  line(torso,web,[[-.12,.05,s*.099],[-.139,.475,s*.16],[0,.527,s*.155],
   [.148,.466,s*.133],[.162,.24,s*.112],[.138,.069,s*.083]],.037)
  box(torso,trim,.18,.293,s*.118,.022,.11,.041,.006)
  const shoulder=[0,.451,s*.21],elbow=[.088,.166,s*.286]
  const wrist=s>0?[.357,.249,.122]:[.399,.331,-.047]
  rod(torso,suit,shoulder,elbow,.092,.078)
  oval(torso,suit,...shoulder,.094,.093,.092)
  rod(torso,trim,[.034,.341,s*.239],[.046,.301,s*.25],.09)
  oval(torso,suit,...elbow,.081,.081,.08)
  rod(torso,suit,elbow,wrist,.081,.054)
  oval(torso,web,...wrist,.079,.066,.071)
  oval(head,web,-.011,-.008,s*.13,.066,.078,.028)
  oval(head,suit,-.01,-.006,s*.151,.045,.054,.014)
 }
 box(torso,steel,.188,.207,0,.031,.069,.069,.009)
 rod(torso,web,[.17,.209,-.104],[.17,.209,.104],.027)
 // White flight helmet, dark drop visor, ear cups and intercom boom.
 oval(head,white,0,.021,0,.151,.152,.145)
 oval(head,web,.066,-.051,0,.104,.09,.112)
 oval(head,ink,.092,.008,0,.09,.097,.149)
 oval(head,glass(0x0a2445),.107,.011,0,.081,.078,.147)
 box(head,suit,0,.171,0,.097,.01,.04,.005)
 line(head,black,[[.006,-.025,.156],[.101,-.096,.132],[.175,-.101,.027]],.009)
 oval(head,black,.175,-.101,.027,.02,.018,.034)
 box(control,yellow,0,0,0,.092,.173,.104,.022)
 box(control,ink,.047,0,0,.016,.115,.076,.006)
 for(const s of [-1,1])oval(control,s>0?red:trim,.058,s*.029,0,.012,.017,.017)
 line(torso,web,[[.398,.232,.05],[.382,.072,.077],[.245,.024,.15],[.114,.088,.128]],.009)
 for(const part of [base,torso,head,control])weld(part)
 return {base,head,control,update(t){
  const step=(a,b)=>T.MathUtils.smoothstep(t,a,b)
  // Move forward behind the sliding door and clear the sill on the
  // reverse shot before the pair are brought into the cabin.
  base.visible=t>=17.13&&t<59.88
  const lean=step(17.94,19.41)-step(57.9,59.86)
  const down=step(18.86,21.82)-step(55.84,59.68)
  const clear=step(58.52,59.72)
  torso.rotation.set(.144*clear,.35+.085*lean,-.09-.596*lean-.026*down,'YXZ')
  head.rotation.z=-.22-.39*down+.019*Math.sin(t*2.7)
  head.rotation.y=-.16+.10*down+.32*clear+.042*Math.sin(t*1.63)
 }}
}

export function aircraft(scene){
 const body=group(scene),rotor=group(body,0,1.82,-.21),fan=group(body,0,1.12,-7.12)
 const glazing=glass(0x163f54),door=group(body)
 // The sliding door rides outside the fuselage over a recessed black jamb.
 // Split the skin around the aperture so the pair remain visible inside.
 skin(body,red,-3.1,-1.04,-pi,pi)
 skin(body,red,.46,2.88,-pi,pi)
 skin(body,red,-1.04,.46,-pi,.65)
 skin(body,red,-1.04,.46,2.23,pi)
 box(body,ink,-.836,.04,-.29,.04,1.52,1.54)
 box(body,black,0,-.674,-.29,1.74,.06,1.56)
 box(body,black,0,.788,-.29,1.69,.06,1.56)
 for(const z of [-1.052,.472])box(body,ink,0,.06,z,1.69,1.45,.033)
 for(const z of [-.55,.085]){
  box(body,0x324760,-.174,-.379,z,.67,.129,.505,.06)
  box(body,0x22334b,-.539,-.031,z,.139,.81,.498,.063).rotation.z=.064
  for(let i=0;i<4;i++)box(body,black,-.467,.047+i*.076,z,.016,.026,.419,.01)
  box(body,black,-.51,.49,z,.163,.177,.299,.052)
  box(body,0xc3b172,-.136,-.524,z,.037,.199,.038)
 }
 const cabinLight=new T.PointLight(0xffecc8,.39,1.72)
 body.add(cabinLight);cabinLight.position.set(.56,.64,-.26)
 box(body,black,.924,.033,-.81,.046,1.22,.19,.014)
 box(body,yellow,.949,-.58,-.81,.04,.05,.22,.006)
 for(let i=0;i<5;i++)box(body,steel,.952,.18+i*.06,-.81,.012,.02,.139)
 box(body,ink,1.026,-.695,-.57,.108,.073,1.94,.014)
 for(const [m,a,b] of [[red,.65,1.77],[white,1.77,2.13],[yellow,2.13,2.23]])skin(door,m,-1.04,.46,a,b,.084)
 skin(door,ink,-.966,.435,.735,1.675,.097)
 skin(door,glazing,-.933,.402,.77,1.65,.112)
 for(const y of [-.643,.78])rod(body,steel,[.89,y,-2.36],[.94,y,.42],.023)
 const operator=hoistOperator(body)

 skin(body,ink,-1.75,2.65,2.33,2*pi-2.33,.012)
 for(const s of [-1,1]){
  const panel=(m,z,end,a,b,p)=>{
   if(s>0&&z<-1.04&&end>.46){
    skin(body,m,z,-1.04,a,b,p);skin(body,m,.46,end,a,b,p)
   }else skin(body,m,z,end,s>0?a:-b,s>0?b:-a,p)
  }
  panel(white,-2.36,2.71,1.77,2.13,.018)
  panel(yellow,-2.36,2.65,2.12,2.23,.019)
  // Cockpit glazing wraps over the nose. Pillars and wipers follow the skin.
  for(const [z,end,a,b] of [[1.53,2.756,.036,1.74],[.52,1.45,.65,1.71],[-.96,.435,.77,1.65],[1.62,2.52,1.84,2.15]]){
   if(s>0&&z<0)continue
   panel(ink,z,end,a-.025,b+.024,.032)
   panel(glazing,z+.033,end-.033,a,b,.052)
  }
  for(const [a,b] of [[.13,.8],[.8,1.25]]){
   line(body,ink,Array.from({length:10},(_,i)=>hull(2.64-.13*i/9,s*(a+(b-a)*i/9),.073)),.013)
  }
  for(const z of [-1.08,.476,1.486]){
   line(body,ink,Array.from({length:15},(_,i)=>hull(z,s*(.63+i*.117),.03)),.01)
  }
  for(const z of [-.66,.72]){
   const cabin=s>0&&z<0?door:body
   box(cabin,ink,s*(cabin===door?1.138:1.065),-.145,z,.032,.058,.21,.012)
   box(cabin,steel,s*(cabin===door?1.16:1.087),-.14,z,.03,.025,.146,.01)
  }
  const label=print(s>0?door:body,1.14,.213,ctx=>{
   ctx.fillStyle='#112336';ctx.font='900 94px sans-serif';ctx.textAlign='center'
   ctx.fillText('SECOURS',256,83)
  })
  label.position.set(s*(s>0?1.114:1.052),-.419,-.24);label.rotation.y=s*pi/2;label.rotateX(.27)
  for(let i=0;i<24;i++)oval(body,steel,...hull(-1.32+i*.115,s*2.28,.027),.011,.011,.011)
  const tail=print(body,1.115,.235,c=>{
   c.fillStyle='#fffcf3';c.font='bold 92px monospace';c.textAlign='center'
   c.fillText('ALP  74',256,86)
  })
  tail.position.set(s*.415,.545,-3.47);tail.rotation.y=s*pi/2;tail.rotateZ(.141*s)
  for(const [w,h] of [[.205,.068],[.068,.205]])box(body,white,s*.101,2.135,-7.534,.009,h,w).rotation.x=-.37
  // Twin turbine housings, screened intakes, hot exhaust pipes.
  // Flatten the hidden underside of the cowling at the cabin roof.
  const engine=oval(body,red,s*.387,.968,-.58,.42,.436,1.58)
  const shell=engine.geometry.attributes.position
  const roof=(.788-engine.position.y)/engine.scale.y
  for(let i=0;i<shell.count;i++)if(shell.getY(i)<roof)shell.setY(i,roof)
  oval(body,ink,s*.397,1.11,.553,.286,.203,.342)
  for(let j=-3;j<=3;j++)box(body,black,s*.397+j*.062,1.12,.762,.026,.29,.118,.012)
  rod(body,steel,[s*.41,1.08,-1.42],[s*.55,1.24,-2.13],.215,.175)
  rod(body,ink,[s*.55,1.24,-2.135],[s*.55,1.25,-2.15],.156)
  for(let i=0;i<8;i++)box(body,ink,s*.79,1,-.82+i*.089,.022,.196,.041,.009).rotation.x=.29
  // Skids and entry steps.
  line(body,ink,[[s*1.06,-1.382,-2.13],[s*1.06,-1.405,-1.7],[s*1.06,-1.405,1.5],[s*1.06,-1.38,1.97],[s*1.05,-1.22,2.28]],.062)
  for(const z of [-1.26,1.14]){
   line(body,black,[[s*.48,-.77,z],[s*.89,-.987,z],[s*1.06,-1.39,z]],.068)
   rod(body,steel,[s*1.06,-1.405,z-.1],[s*1.06,-1.405,z+.1],.067)
   rod(body,black,[s*.94,-1.1,z],[s*1.25,-1.12,z],.029)
  }
  box(body,black,s*1.25,-1.09,-.06,.166,.046,2.57,.02)
  for(let j=0;j<20;j++)box(body,steel,s*1.25,-1.06,-1.23+j*.122,.15,.01,.036)
  // Stabilizer, finlets and position lights.
  box(body,red,s*.86,.845,-5.7,1.61,.096,.61,.045).rotation.z=s*.07
  box(body,yellow,s*1.641,.925,-5.75,.065,.66,.48,.03).rotation.x=-.3
  beacon(body,s*1.648,.964,-5.51,s>0?0x22ffaa:0xff2211)
 }
 rod(body,red,[0,.36,-2.27],[0,1.09,-7.09],.46,.157)
 for(let i=0;i<3;i++)rod(body,i===1?white:yellow,[0,.686+i*.032,-4.42-i*.215],[0,.71+i*.032,-4.58-i*.215],.342-i*.013,.333-i*.013)
 // Open duct and stator, with the tail fan spinning inside.
 const duct=ring(body,red,0,1.12,-7.12,.711,.146)
 duct.rotation.y=pi/2;duct.scale.z=1.48
 ring(body,ink,0,1.12,-7.12,.572,.034).rotation.y=pi/2
 rod(body,black,[-.19,1.12,-7.12],[.19,1.12,-7.12],.126)
 for(let i=0;i<10;i++){
  const a=i*pi/5
  box(fan,steel,0,.313*Math.cos(a),.313*Math.sin(a),.044,.483,.077).rotation.x=a
 }
 box(body,red,0,2.01,-7.47,.182,1.14,.672,.084).rotation.x=-.37
 box(body,yellow,0,2.51,-7.655,.194,.23,.69,.08).rotation.x=-.37
 const flash=beacon(body,0,2.64,-7.76,0xff391e)
 box(body,red,0,.349,-7.22,.16,.53,.45,.06).rotation.x=.25
 // Mast, swashplate, blade grips and a short exposure arc behind each blade.
 for(const [h,r,m] of [[1.27,.34,black],[1.47,.155,steel],[1.62,.312,black],[1.79,.187,steel],[1.867,.286,red]]){
  rod(body,m,[0,h-.09,-.21],[0,h+.09,-.21],r)
 }
 for(let i=0;i<4;i++){
  const blade=group(rotor);blade.rotation.y=i*pi/2
  rod(blade,steel,[0,0,0],[.92,0,0],.07)
  rod(blade,steel,[.19,-.25,.08],[.57,0,.08],.019)
  box(blade,black,3.019,.044,0,4.87,.05,.255,.019).rotation.z=.018
  for(const x of [4.946,5.32])box(blade,yellow,x,.08,0,.136,.053,.26)
  const blur=mesh(blade,new T.RingGeometry(.68,5.46,32,1,0,.49),new T.MeshBasicMaterial({color:ink,opacity:.105,transparent:true,side:T.DoubleSide,depthWrite:false}))
  blur.rotation.x=pi/2;blur.castShadow=false
  weld(blade)
 }
 // Belly searchlight and starboard electric winch.
 oval(body,black,.355,-.925,1.56,.226,.221,.245)
 oval(body,new T.MeshBasicMaterial({color:0xfffae2}),.355,-1.026,1.692,.17,.126,.143)
 for(const z of [-.61,.22])rod(body,steel,[.49,1.062,z],[1.68,1.054,-.24],.045)
 rod(body,ink,[1.72,1.06,-.55],[1.72,1.06,.06],.176)
 box(body,yellow,1.72,1.094,-.25,.371,.298,.61,.093)
 rod(body,steel,[1.72,.97,-.25],[1.72,.79,-.25],.087)
 weld(body);weld(fan);weld(door)
 return {body,update(t,range){
  const open=T.MathUtils.smoothstep(t,17.13,18.75)-T.MathUtils.smoothstep(t,64.7,cabinClosed)
  door.position.z=-open*1.36
  operator.update(t)
  rotor.rotation.y=t*39.42
  fan.rotation.x=-t*219
  // Keep the brief anti-collision flash legible as the tail shrinks
  // below a pixel. Depth testing still masks it behind the ridge.
  const distant=T.MathUtils.smoothstep(range,65,330)
  flash.scale.setScalar(.85+.012*range*distant)
  flash.material.opacity=.08+.92*Math.pow(Math.max(0,Math.cos(t*7)),24-16*distant)
  body.updateMatrixWorld()
  return body.localToWorld(v(1.72,.79,-.25))
 }}
}
