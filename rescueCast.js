import * as T from 'three'
import {skiTop} from './skis.js'
import {skierKit,looks} from './skier.js'
import {v,group,mesh,box,oval,rod,span,line,ring,print,weld,glass,black,steel,orange,white} from './rescueModel.js'

const {sin,cos,PI}=Math
export const bootHinge=v(0,.125,-.045)
const hinge=bootHinge,up=v(0,1,0),across=v(1,0,0)
// The cuff follows the shin even when the sole is locked into a binding.
export function poseBoot(hip,base,s,skis,foot,cuff,step,recline=0){
 const planted=step?.rotation??(step?new T.Quaternion().setFromAxisAngle(up,step.yaw*step.weight):null)
 // The excavation ramp has its own support plane under each sole.
 const sole=step?.pitch?planted.clone().multiply(new T.Quaternion().setFromAxisAngle(across,step.pitch*(step.overEdge?step.weight:1))):planted
 const pivot=sole?hinge.clone().applyQuaternion(sole):hinge
 const ankle=cuff.position.copy(base).add(pivot),bend=step?.knee??v(.07*s,recline,1-recline)
 if(planted&&!step.knee)bend.applyQuaternion(sole)
 let knee
 for(let i=0;i<5;i++){
  knee=skierKit.joint(hip,ankle,.427,.414,bend)
  const shin=knee.clone().sub(ankle).normalize()
  // Tilt from the binding's own up axis so edging the ski doesn't
  // apply a second roll to the cuff after solving the shin.
  if(planted)cuff.quaternion.setFromUnitVectors(up.clone().applyQuaternion(planted),shin).multiply(planted)
  else cuff.quaternion.setFromUnitVectors(up,shin)
  foot.quaternion.identity()
  if(skis){if(sole)foot.quaternion.copy(sole);break}
  // Allow some forward ankle flex before the heel starts to rise.
  const flex=T.MathUtils.clamp(Math.atan2(shin.z,shin.y),0,.17)
  foot.quaternion.copy(cuff.quaternion).multiply(new T.Quaternion().setFromAxisAngle(across,-flex))
  if(planted)foot.quaternion.slerp(sole,step.weight)
  // Keep the lower of the toe and heel on or above the ice. Re-solve
  // the knee as the heel lifts, especially when kneeling at the anchor.
  const localUp=up.clone().applyQuaternion(foot.quaternion.clone().invert())
  const floor=.035*Math.abs(localUp.x)+.088*localUp.y+Math.max(.097*localUp.z,-.216*localUp.z)
  if((step?.pitch&&!step.overEdge)||i===4||floor<=ankle.y+.0001)break
  // Once below the rim the boot is free to swing below the local plane.
  if(step?.overEdge&&step.weight>=.2)break
  ankle.y=T.MathUtils.lerp(ankle.y,floor,step?.overEdge?1-step.weight/.2:1)
 }
 foot.position.copy(ankle).sub(hinge.clone().applyQuaternion(foot.quaternion))
 return {knee,ankle}
}
function phone(parent){
 const g=group(parent,-.039,.042,0)
 g.rotation.set(-.34,PI-.18,0,'YXZ')
 box(g,orange,0,0,0,.088,.173,.018,.008)
 box(g,black,0,0,.006,.083,.167,.012,.006)
 const face=print(g,.076,.157,(c,w,h)=>{
  const grad=c.createLinearGradient(0,0,0,h)
  grad.addColorStop(0,'#32546f');grad.addColorStop(1,'#051c2f')
  c.fillStyle=grad;c.fillRect(0,0,w,h)
  c.textAlign='center';c.fillStyle='#fff'
  c.font='bold 33px sans-serif';c.fillText('SOS',67,62)
  for(let i=0;i<4;i++)c.fillRect(404+i*16,60-8*(i+1),11,8*(i+1))
  c.font='bold 127px sans-serif';c.fillText('112',256,295)
  c.font='34px sans-serif';c.fillText('•  •  •',256,377)
  for(const [x,y,r] of [[256,851,74],[256,577,56],[96,577,56],[416,577,56]]){
   c.fillStyle=y>600?'#fe3a42':'#ffffff36';c.beginPath();c.arc(x,y,r,0,PI*2);c.fill()
  }
  c.fillStyle='white'
  for(let i=0;i<9;i++){c.beginPath();c.arc(238+i%3*18,556+Math.floor(i/3)*18,5,0,PI*2);c.fill()}
  c.lineWidth=7;c.strokeStyle='#fff';c.lineCap='round'
  c.beginPath();c.moveTo(81,580);c.arc(96,580,15,PI,0,true);c.moveTo(96,596);c.lineTo(96,604);c.stroke()
  c.fillRect(90,552,12,34);c.fillRect(392,569,16,16)
  c.beginPath();c.moveTo(407,571);c.lineTo(423,555);c.lineTo(423,599);c.lineTo(407,583);c.fill()
  c.beginPath();c.arc(420,577,20,-.8,.8);c.stroke()
  c.lineWidth=16;c.beginPath();c.arc(256,897,62,-2.16,-.98);c.stroke()
  c.fillRect(216,848,18,16);c.fillRect(279,848,18,16)
  c.fillRect(179,h-31,154,7)
 })
 face.position.z=.0125
 oval(g,black,0,.07,.013,.004,.004,.002)
 return g
}
function topsheet(id){
 // One canvas per pair. The film frames three skiers together.
 const sheet=skiTop(256)
 sheet.show(id)
 sheet.texture.colorSpace=T.SRGBColorSpace
 return new T.MeshStandardMaterial({map:sheet.texture,roughness:.43})
}
export function kit(parent,name,side,colors,lowCollar,top){
 const g=name==='head'?skierKit.head(side,lowCollar):skierKit[name](side)
 const {tint,surf}=g.attributes,c=new T.Color(),paint=[]
 const map=new Map([[0x242b31,colors.helmet],[0x14757c,colors.coat],[0x2a3036,colors.pack]])
 if(colors.hair!==undefined)map.set(looks.her.hair,colors.hair)
 for(let i=0;i<tint.count;i++){
  const rgb=c.fromBufferAttribute(tint,i).getHex(T.LinearSRGBColorSpace)
  c.setHex(surf.getX(i)===4?colors.coat:map.get(rgb)??rgb)
  paint.push(c.r,c.g,c.b)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(paint,3))
 const b=mesh(parent,g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.58}))
 if(top){
  // The freeride shader packs the print coordinates into surf.yz.
  const uv=[]
  for(let i=0;i<surf.count;i++)uv.push(surf.getY(i),1-surf.getZ(i))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 }
 if(name==='head'||top){
  const kind=top?4:2
  let start=-1
  for(let i=0;i<g.index.count;i+=3){
   const on=surf.getX(g.index.getX(i))===kind
   if(on&&start<0){start=i;if(i)g.addGroup(0,i,0)}
   if(!on&&start>=0){
    g.addGroup(start,i-start,1);g.addGroup(i,g.index.count-i,0);break
   }
  }
  b.material=[b.material,top??glass(colors.lens)]
 }
 return b
}
// Relaxed fingers for brushing snow and cradling the helmet.
function openGlove(parent,s){
 const g=group(parent),cloth=0x20262d
 box(g,cloth,0,0,-.008,.097,.063,.104,.026)
 box(g,0x354956,0,.028,-.013,.071,.011,.068,.005)
 for(let j=0;j<4;j++){
  const x=s*(j-1.5)*.023,z=[.093,.101,.092,.078][j]
  line(g,cloth,[[x,.006,.02],[x*1.03,0,.056],[x*1.11,-.019,z]],.013)
  oval(g,cloth,x*1.11,-.019,z,.013,.013,.013)
 }
 line(g,cloth,[[-s*.032,-.004,-.027],[-s*.059,-.014,.005],[-s*.063,-.027,.04]],.018)
 oval(g,cloth,-s*.063,-.027,.04,.018,.018,.018)
 weld(g)
 g.visible=false
 return g
}
// Use the freeride skier's tapered, flexible braid. The rescue scene
// uses standard materials, so bake the crossing strands into its colours.
export function plait(body,head,flightPose,hairColor=looks.her.hair){
 const {g,pose}=skierKit.braid(),{surf}=g.attributes,colors=[]
 const hair=new T.Color(hairColor),tie=new T.Color(looks.her.accent)
 for(let i=0;i<surf.count;i++){
  const t=surf.getZ(i),w=Math.abs(surf.getY(i)*2%1-.5)*2
  const strand=Math.abs((t*9+w*.55)%1-.5)*2
  const c=Math.abs(t-.87)<.022?tie:hair.clone().multiplyScalar(.56+.84*strand)
  colors.push(c.r,c.g,c.b)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const b=mesh(body,g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.78}))
 b.name='braid'
 b.frustumCulled=false
 return (t,wind,braidBack)=>{
  const nape=v(-.042,-.067,-.104).applyQuaternion(head.quaternion).add(head.position)
  if(flightPose)return pose(nape,...flightPose(t),across)
  const sway=.013*sin(5*t)+.007*sin(8*t)
  if(braidBack){
   // The descent sweeps the braid behind the shoulder. Keep it on
   // the outside of the pack as she bends over the probe and shovel.
   const mid=v(-.093,.611,-.305)
   const tip=v(-.119+sway+.043*sin(body.rotation.z),.351,-.364)
   if(wind){
    const trail=v(-.032+2*sway,-.115,-.255).applyQuaternion(body.quaternion.clone().invert())
    tip.lerp(mid.clone().add(trail),wind)
    tip.z=Math.min(-.364,tip.z)
   }
   pose(nape,mid,tip,across)
  }else{
   // Inside the shoulder strap, clear of the raised sleeve as she points.
   const shoulder=v(-.106,.577,.144)
   const tip=v(-.061+sway,.316,.207)
   pose(nape,shoulder,tip,across)
  }
 }
}
// Use the same tail-to-tip coordinates as the downhill shader. Only the
// first surface is printed. The base, sidewalls and edges retain their tint.
function skiPlank(parent,colors,texture){
 const plank=kit(parent,'plank',undefined,colors)
 const g=plank.geometry,{surf}=g.attributes
 const uv=new T.BufferAttribute(new Float32Array(surf.count*2),2)
 for(let i=0;i<surf.count;i++)uv.setXY(i,surf.getY(i),1-surf.getZ(i))
 g.setAttribute('uv',uv)
 const end=g.index.array.findIndex(i=>surf.getX(i)!==4)
 g.addGroup(0,end,0)
 g.addGroup(end,g.index.count-end,1)
 plank.material=[new T.MeshStandardMaterial({map:texture,roughness:.36}),plank.material]
 return plank
}
export function person(scene,colors,{caller=false,crew=false,lowCollar=false,rescuer=false,woman=false,skiMap=null}={}){
 const {coat,pack}=colors
 const top=!crew&&colors.skis?topsheet(colors.skis):null
 const root=group(scene),body=group(root),head=group(body,0,.684,.045)
 const gear=(p,name,side)=>kit(p,name,side,colors)
 kit(head,'head',woman,colors,lowCollar)
 const mouth=lowCollar&&!rescuer?oval(head,0x431e21,0,-.079,.082,.016,.005,.003):null
 if(crew)gear(head,'headlamp')
 gear(body,'hood').position.set(0,.52,-.002)
 const backpack=gear(body,rescuer?'emptyPack':'pack',false)
 backpack.position.set(0,.33,-.141)
 gear(body,'rack').position.set(0,.067,0)
 box(body,coat,0,.26,0,woman?.354:.377,.588,.301,.138)
 oval(body,coat,0,.437,0,woman?.207:.227,.14,.139)
 box(body,black,0,.068,0,.404,.068,.328,.032)
 box(body,black,0,.306,.151,.012,.406,.008)
 box(body,black,0,.412,.153,.284,.026,.008)
 box(body,steel,0,.414,.161,.044,.031,.009)
 box(body,pack,0,.32,-.315,.169,.065,.016,.005)
 const clip=group(body,0,.044,.192)
 ring(clip,steel,0,0,0,.033,.007).scale.y=1.48
 if(crew){
  const badge=print(body,.243,.058,c=>{
   c.fillStyle='#132237';c.fillRect(0,0,512,122);c.fillStyle='#fff';c.font='900 96px sans-serif';c.fillText('SECOURS',11,96)
  })
  badge.position.set(0,.326,-.326);badge.rotation.y=PI
  for(const [w,h] of [[.095,.029],[.029,.095]])box(body,white,0,.415,-.324,w,h,.008)
  box(body,black,.16,.454,.16,.069,.118,.043,.009)
  rod(body,black,[.176,.508,.16],[.208,.653,.16],.005)
 }
 function segment(material,r,r2){
  const b=rod(root,material,[0,0,0],[0,1,0],r,r2)
  oval(b,material,0,-.5,0,r,.119,r)
  oval(b,material,0,.5,0,r2,.119,r2)
  return b
 }
 let device,plank
 const arms=[],legs=[]
 for(const s of [-1,1]){
  line(body,black,[[s*.127,.113,-.201],[s*.14,.525,-.122],[s*.13,.54,.093],[s*.135,.419,.146],[s*.132,.082,.131]],.023)
  box(body,steel,s*.135,.33,.15,.057,.044,.012,.004)
  box(body,black,s*.087,.265,.154,.072,.008,.007).rotation.z=s*.28
  box(body,orange,s*.116,.263,.165,.009,.048,.009).rotation.z=s*.21
  const arm=segment(coat,.087,.078),fore=segment(coat,.08,.056)
  arm.name='sleeve'+s
  fore.name='forearm'+s
  rod(arm,crew?white:pack,[0,.02,0],[0,.152,0],.084)
  rod(fore,black,[0,.327,0],[0,.47,0],.064,.06)
  const hand=group(root)
  const fist=gear(hand,'hand',s),palm=rescuer?openGlove(hand,s):null
  const pole=crew||caller?null:gear(root,'stick',s)
  if(caller&&s===1)device=phone(hand)
  arms.push({s,arm,fore,hand,pole,fist,palm})
  const thigh=segment(black,.112,.098),shin=segment(black,.093,.076),foot=group(root)
  rod(thigh,0x354956,[0,-.24,0],[0,-.12,0],.115)
  rod(shin,pack,[0,-.406,0],[0,-.034,0],.099)
  gear(foot,'boot',s)
  const cuff=gear(root,'cuff',s)
  const ski=group(foot)
  if(skiMap){
   if(plank)ski.add(plank.clone())
   else plank=skiPlank(ski,colors,skiMap)
   gear(ski,'ski',s)
  }else if(!crew){kit(ski,'plank',s,colors,false,top);gear(ski,'ski',s)}
  legs.push({s,thigh,shin,foot,cuff,ski})
 }
 weld(body)
 const braid=woman?plait(body,head):null
 // Keep removable gear out of the merged torso so its shadow goes with it.
 const packedShovel=rescuer?gear(body,'packedShovel'):null
 if(packedShovel)packedShovel.position.copy(backpack.position)
 function pose(t,{height=.915,bend=.14,twist=0,turn=0,dip=0,stride=0,lift=1,sit=0,skis=false,poles=false,kneel=0,bank=0,calling=t>=7.2&&t<18.32,hands,feet,glove,lean=0,ride,braidBack=false,gasp=0,recline=0,shield=0,shift=0}){
  if(mouth){
   mouth.visible=gasp>0
   mouth.scale.set(.016,.004+.009*gasp,.003)
   mouth.position.y=-.079-.004*gasp
  }
  if(device)device.visible=calling
  body.position.set(0,height,-.105-.23*sit+shift)
  body.rotation.set(bend,twist,lean,'YXZ')
  head.rotation.set(dip-bend+.014*cos(3*t),turn+.024*sin(t*2),0)
  if(ride){
   body.position.lerp(ride.hip,ride.weight)
   body.quaternion.slerp(ride.torso,ride.weight)
   head.quaternion.slerp(ride.torso.clone().invert().multiply(ride.head),ride.weight)
  }
  braid?.(t,ride?.weight??0,braidBack)
  for(const {s,thigh,shin,foot,cuff,ski} of legs){
   ski.visible=skis
   const base=v(s*.155,bank*s+Math.max(0,stride*s)*.56*lift+(skis?.001:-.037),s*stride+.42*sit)
   if(recline)base.lerp(v(s*.164,-.037,.578+.023*s),recline)
   let step=feet?.(s)
   if(ride){
    const target=ride.feet[s],weight=ride.weight
    step={base:target.base,weight,rotation:new T.Quaternion().slerp(target.rotation,weight),
     knee:v(.07*s,0,1).lerp(target.knee,weight)}
   }
   if(step)base.lerp(step.base,step.weight)
   const hip=body.position.clone().add(v(s*.1,0,0))
   const {knee,ankle}=poseBoot(hip,base,s,skis,foot,cuff,step,recline)
   if(kneel){
    // Roll onto the toe, keeping the cuff attached to the ankle.
    knee.lerp(v(s*.168,step?.kneeY??.11,.21),kneel)
    foot.quaternion.slerp(new T.Quaternion().setFromAxisAngle(across,1.23),kneel)
    foot.position.lerp(v(s*.164,.137,-.34),kneel)
    ankle.copy(hinge).applyQuaternion(foot.quaternion).add(foot.position)
    cuff.quaternion.setFromUnitVectors(up,knee.clone().sub(ankle).normalize())
   }
   span(thigh,hip,knee);span(shin,knee,ankle.clone().lerp(knee,.23))
  }
  for(const {s,arm,fore,hand,pole,fist,palm} of arms){
   hand.quaternion.identity()
   const grip=hands(s)
   const hold=glove?.(s)
   if(hold){
    hand.quaternion.identity()
    if(hold.weight)hand.quaternion.slerp(new T.Quaternion().setFromUnitVectors(up,hold.axis),hold.weight)
    const relaxed=T.MathUtils.smoothstep(hold.open,.14,.77)
    fist.visible=relaxed<1
    fist.scale.setScalar(1-relaxed)
    palm.visible=relaxed>0
    palm.scale.setScalar(relaxed)
    if(hold.gesture){
     palm.rotation.set(0,0,0)
     hand.quaternion.copy(hold.gesture)
    }else palm.rotation.set(.49,-s*.32,.24*s)
   }
   moveArm(s,arm,fore,hand,grip,hold,palm,recline,s>0?shield:0)

   if(pole){
    pole.visible=poles;pole.position.copy(grip);pole.rotation.set(.69,0,s*.14)
    if(ride?.poles[s]){
     pole.quaternion.slerp(new T.Quaternion().setFromUnitVectors(up,ride.poles[s]),ride.weight)
     hand.quaternion.copy(pole.quaternion)
    }else if(!hold)hand.quaternion.identity()
   }
  }
 }
 function moveArm(s,arm,fore,hand,grip,hold,palm,recline=0,shield=0,suspended=0,upper=false){
  const shoulder=v(s*.192,.44,0).applyQuaternion(body.quaternion).add(body.position)
  const wrist=v(.016*s,-.013,-.042)
  if(suspended)wrist.lerp(upper?v(.009*s,-.047,-.031):v(0,-.013,-.057),suspended)
  if(!hold)wrist.applyQuaternion(hand.quaternion)
  wrist.add(grip)
  const pole=hold?.elbow??v(s*(.54+.38*recline),-1+.37*recline,-.77+.61*recline)
  if(shield)pole.lerp(v(.69,-.54,.9),shield)
  // As the yoke shortens, counter the outward pull on the high elbow.
  // Leave the low elbow outside the ribcage as the hand reaches across.
  if(suspended)pole.lerp(upper?v(1.42*(s*.275-grip.x),-1,.02):v(s*1.1,-.9,.45),suspended)
  if(hold){
   if(hold.weight)pole.lerp(v(s*1.14,-.48,-.57),hold.weight)
   pole.lerp(v(s*.85,1.08,-.27),hold.open*(1-(hold.relax??0)))
  }
  if(hold?.tuck)pole.lerp(v(-s*.12,-.64,-1+.65*hold.withdraw),hold.tuck)
  const elbow=skierKit.joint(shoulder,wrist,.32,.298,pole)
  if(hold?.tuck&&hold.open){
   const fingers=v(0,0,1).applyQuaternion(palm.quaternion)
   const direction=grip.clone().sub(elbow).normalize()
   hand.quaternion.slerp(new T.Quaternion().setFromUnitVectors(fingers,direction),hold.tuck*hold.open*.87)
  }
  span(arm,shoulder,elbow);span(fore,elbow,wrist)
  hand.position.copy(grip)
 }
 function grasp(side,point,weight){
  const {s,arm,fore,hand}=arms[side===1?1:0]
  moveArm(s,arm,fore,hand,hand.position.lerp(root.worldToLocal(point),weight))
  return hand
 }
 function hold(start,end,distance,weight,side=1){
  if(!weight)return
  const point=start.clone().lerp(end,Math.min(.92,distance/start.distanceTo(end)))
  grasp(side,point,weight)
 }
 // The inside glove takes the higher grip. The opposite forearm folds
 // across the jacket, with both fists rolled to the same sling angle.
 function holdSling(end,inner,high,low,weight){
  const start=clip.position.clone().applyQuaternion(body.quaternion).add(body.position)
  const axis=root.worldToLocal(end.clone()).sub(start).normalize()
  const tilt=new T.Quaternion().setFromUnitVectors(v(0,1,0),axis)
  for(const {s,arm,fore,hand} of arms){
   const upper=s===inner
   const grip=start.clone().addScaledVector(axis,upper?high:low)
   const curl=new T.Quaternion().setFromAxisAngle(v(0,1,0),-s*(upper?.54:1.3))
   hand.quaternion.slerp(curl.premultiply(tilt),weight)
   moveArm(s,arm,fore,hand,hand.position.lerp(grip,weight),null,null,0,0,weight,upper)
  }
 }
 return {root,head,clip,pose,hold,grasp,holdSling,packedShovel,legs,arms,boots:legs.map(l=>l.foot),
  skis:legs.map(l=>l.ski),poles:arms.map(a=>a.pole)}
}
