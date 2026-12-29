import * as T from 'three'
import {v,yellow,white} from './rescueModel.js'
import {person} from './rescueCast.js'
import {firstBreath} from './avalancheAudio.js'
import {avalancheSki} from './avalancheSki.js'
import {arc,searchLine,front,release,snowAt,debris,atScoop,atProbe,atHead,atChest,faceSweep,chestSweep} from './avalancheSnow.js'
import {beacon,probe,shovelTeam,shovelStart,shovelLock,motion,setDown,stroke,digYaw} from './avalancheGear.js'

const {sin,cos,min,max,PI,atan2}=Math,{smoothstep:S,lerp}=T.MathUtils
export const avalancheFilm={
 kind:'avalanche',title:'Avalanche rescue',sub:'Companion rescue · Dramatization',duration:67,
 stages:[[0,'One at a time'],[release,'Slab release'],[5.9,'Caught in the slide'],[10.6,'Scene check · 112'],
  [14,'Beacon search'],[20.5,'Following the signal'],[24,'Fine search'],[31,'Probing'],[37,'Shovels out'],
  [41,'Excavation'],[atHead,'Clearing the face'],[61,'First aid']]
}
const add=(p,x,y,z)=>v(x,y,z).add(p)
export function descent(t){
 const entrained=S(t,5.78,7.23),land=S(t,8,9.82)
 const z=lerp(lerp(-70+7*t,front(t)-2.84,entrained),0,land)
 const x=lerp(arc(z),-1.24+.52*sin(5*t)*(1-land),entrained)
 const y=lerp(snowAt(x,z,t),-.59,S(t,6.45,9.15))
 return v(x,y,z)
}
// Keep the hips fixed in the trench. Clear room for the shoulders first,
// then let the skier push up, catch his breath and turn to his companions.
function recovery(t){
 const brace=S(t,61.78,62.76)
 const rise=S(t,62.53,64.63)
 const bend=1.425*rise-.091*S(t,64.44,65.06)
 const tuck=.24*(S(t,62.27,63.14)-S(t,63.23,64.69))
 const shake=-.57*S(t,64.68,65.04)+.81*S(t,65.04,65.48)-.59*S(t,65.48,65.89)+.31*S(t,65.89,66.32)
 return {brace,rise,bend,tuck,shake}
}
export function poseSkier(p,t,at){
 const spill=S(t,5.75,7.52),land=S(t,7.8,9.68),panic=sin(PI*spill)
 p.root.position.copy(at)
 const ride=t<6.18?avalancheSki(t,at):null
 p.root.rotation.set(lerp(.60-.4*spill+spill*PI*1.35,-PI/2,land),
  lerp(atan2(.7*cos((at.z+46)*.226),1),-PI/2,spill),
  panic*1.83,'YXZ')
 if(ride)p.root.quaternion.slerp(new T.Quaternion().setFromAxisAngle(v(0,1,0),ride.yaw),ride.weight)
 const {brace,rise,bend,tuck,shake}=recovery(t)
 // The intake catches, holds, then releases with the softer breath out.
 const air=t-firstBreath
 const chest=S(air,0,1.04)-S(air,1.79,3.23)
 const gasp=S(air,-.075,.25)-S(air,.81,1.48)+.51*(S(air,1.7,1.98)-S(air,2.52,3.27))
 p.pose(t,{ride,gasp,skis:t<6.45,poles:t<6.28,height:.717+.17*spill+.038*sin(3.1*t)*(1-spill),
  bend:.29*(1-spill)+.027*chest+.013*sin(t*3)*S(t,60,62)+bend,
  dip:-.32*(1-spill)-.048*gasp+.04*spill+bend+tuck+.18*rise+.06*sin(t*5)*rise,
  turn:.19*S(t,60,64)+shake,hands:s=>{
   const hand=v(s*(.339+.34*panic-.049*land),.97+.54*panic+.075*sin(t*4+s)*(1-spill),.35-.26*land)
   if(ride)return hand.lerp(ride.hands[s],ride.weight)
   hand.lerp(v(s*.31,.91,-.037),S(t,58.4,59.45))
   hand.lerp(v(s*.304,.86,-.135),brace)
   // Bring his gloves over the lip and rest them on the snow above
   // his thighs. Local y points along the legs and local z is up.
   const reach=S(t,63.58+.14*s,65+.14*s)
   if(reach){
    const x=-.722,z=s*.16
    hand.lerp(v(z,x-at.x,snowAt(x,z,t)-at.y+.055),reach)
    hand.z+=.109*sin(PI*reach)
   }
   return hand
  }})
}
// Two short advances and a closing step over the last metre. Keep the
// weighted boot fixed on the snow instead of pedalling during the crouch.
export function approachBoot(t,s){
 const advance=s<0?.36*S(t,22,22.58)+.36*S(t,23.21,23.75):.72*S(t,22.61,23.18)
 const swing=s<0?sin(PI*S(t,22,22.58))+sin(PI*S(t,23.21,23.75)):sin(PI*S(t,22.61,23.18))
 const x=-.19+s*.155,z=-1.732+advance
 return v(x,snowAt(x,z,t)-.037+.038*swing,z)
}
// Keep the receiver parallel to the snow and bracket the minimum on
// two axes. Only the upper body and beacon hand follow this path.
export function fineSweep(t){
 const z=-.214+.324*S(t,24.5,25.9)-.11*S(t,25.9,26.94)
 const x=-.305*S(t,26.94,27.56)+.61*S(t,27.56,29.13)-.305*S(t,29.13,30.18)
 return v(x,snowAt(x,z,t)+.072,z)
}
// Move one boot during recovery, after the load has left the blade.
// The two stances face inward from opposite flanks of the downhill cut.
const advances=[.321,.384,.365]
export function digBoot(t,i,s){
 const {k}=stroke(t,i)
 const side=i?-1:1
 let z=1.976+s*side*.084,lift=0
 for(let n=s===side?0:1;n<6;n+=2){
  const u=S(k,n+.66,n+.97)
  z-=advances[n>>1]*u
  lift+=.055*sin(PI*u)
 }
 return v(side*.83-s*.146,lift,z)
}
const kneelAtHead=(t,i)=>i?S(t,56.78,58.52):S(t,55.18,56.05)
// Each shot can be sought directly. The cut to the debris skips the traverse
// from the shoulder. The lead receiver remains on two fixed axes when low.
export function position(t,i){
 let x,z
 if(t<14){
  x=4.36+1.98*i;z=-68.6-.32*i
 }else if(t<24){
  const u=min(1,(t-14)/8),f=1-(1-u)**1.64
  z=lerp(-29+i*2,i?-1.49:-1.732,f)+1.08*S(t,22,24)
  x=searchLine(min(z,i?-1.49:-1.732),i)
 }else if(t<31){
  x=i?2.16+.38*S(t,24,25.39)-1.12*S(t,27,30.74):-.19
  z=i?-.41+1.67*S(t,24,27):-.652
 }else if(t<37){
  x=i?1.42:-.159;z=i?1.26:-.422
 }else{
  const stance=digBoot(t,i,-1).lerp(digBoot(t,i,1),.5)
  const care=kneelAtHead(t,i)
  x=lerp(stance.x,i?-.413:.41,care)
  z=lerp(stance.z,i?.712:.7,care)
 }
 return v(x,snowAt(x,z,t),z)
}
// The goggles hide their eyes. Let the head lead the shoulders as
// they lose sight of the skier, look to each other, then split tasks.
export function reaction(t,i){
 const beat=t-.115*i
 const watch=S(t,9.21,9.94)-S(t,9.94,10.64)
 const shock=S(beat,10.55,10.83)-S(beat,10.92,11.37)
 const scan=S(beat,10.86,11.21)-S(beat,11.32,11.62)
 const glance=S(beat,11.38,11.87)-S(beat,12.27,12.68)
 const shoulders=S(beat,11.52,11.99)-S(beat,12.32,12.82)
 const nod=S(t,12.15,12.29)-S(t,12.29,12.48)
 const point=S(t,12.5,12.85)-S(t,13.43,13.88)
 const check=S(t,12.26,12.57)-S(t,12.65,13.03)
 const call=i?S(t,12.65,13.1):0
 const ready=S(t,13.52,14)
 const twist=i?.64-.58*shoulders-.42*check:.72+.74*shoulders+.39*point
 const look=i?1.36-.61*scan-1.23*glance-.84*check-.44*call:
  1.47+.49*scan+1.31*glance-.19*point-.16*ready
 const height=.837-.082*shock+.038*shoulders-.124*ready+.009*sin(11*beat)
 const bend=.16-.21*shock+.12*scan-.13*shoulders+.11*point+.22*ready
 const dip=.43-.29*shock+.17*scan-(i?.31:.54)*glance+.13*ready+(i?.23*nod+.49*check-.25*call:0)
 const gasp=S(beat,10.56,10.86)-S(beat,11.4,11.91)
 const up=v(0,1,0)
 const gesture=(yaw,pitch,roll)=>new T.Quaternion().setFromEuler(new T.Euler(pitch,twist+yaw,roll,'YXZ'))
 function glove(s){
  const elbow=v(.73*s,-1,.08+.58*call).applyAxisAngle(up,twist)
  if(i&&s>0)return {open:0,elbow,gesture:gesture(.36+.89*call,0,-.08*call)}
  const open=i?max(gasp,shoulders):1-ready
  const palm=s>0?gesture(.54-1.26*gasp,-.18-.29*gasp,2.4-1.09*gasp):
   gesture(-.66+.68*point,.04+.34*point-(i?1.38*gasp:0),2.56*shoulders+.6*shock)
  return {open,elbow,relax:1,gesture:palm}
 }
 function hands(s){
  const h=v(.32*s,1.02,.29)
  if(i){
   if(s>0){
    h.lerp(v(.16,1.135,.19),gasp)
    h.lerp(v(.161,1.19,.39),check)
    h.lerp(v(.213,height+.603,.102),call)
   }else{
    h.lerp(v(-.162,height+.676,.07),gasp)
    h.lerp(v(-.34,1.21,.41),shoulders)
   }
  }else if(s>0){
   h.lerp(v(.142,height+.554,.148),gasp)
   h.lerp(v(.4,1.25,.354),shoulders)
   h.lerp(v(.3,1.33,.115),ready)
  }else{
   h.lerp(v(-.49,1.12,.28),shock)
   h.lerp(v(-.31,1.19,.41),shoulders)
   h.lerp(v(-.213,1.06,.598),point)
  }
  h.y+=.012*sin(31*beat+s)*gasp
  return h.applyAxisAngle(up,twist)
 }
 return {height,bend,twist,dip,turn:look-twist+watch*(i?.19:-.25),hands,glove,calling:i===1&&t>=12.33}
}
function team(scene,i){
 const p=person(scene,i?{coat:0xffae0c,helmet:0x172b46,pack:0x462e59,lens:0x4785c5,skis:'black-crows-octo'}:
  {coat:0x008d9f,helmet:white,pack:0x162c42,lens:0xff7822,skis:'black-crows-atris'},{caller:!!i,rescuer:true,woman:!i,lowCollar:!i})
 const receiver=beacon(scene),tool=shovelTeam(scene,i,position,p.packedShovel)
 return rescueMotion(p,i,tool,receiver)
}
export function rescueMotion(p,i,tool,receiver){
 const start=shovelStart(i)
 return (t,pos,stab)=>{
  const atStart=t<14,skis=t<22
  const fine=i?0:S(t,23.36,24.67)-S(t,30.52,31)
  const probing=!i&&t>=31&&t<37
  const shovel=t>=start,putDown=setDown(t,i)
  const care=kneelAtHead(t,i)
  const strokePose=motion(t,i,pos)
  const {load,cast,carry}=strokePose
  // Flex further when the blade reaches down the step ahead of the boots.
  const sink=min(.158,max(0,pos.y-strokePose.tip.y-.034))
  const push=load-.54*carry-.27*cast
  const ski=S(t,14,14.01)-S(t,18.1,21.5)
  const ride=skis&&!atStart?avalancheSki(t,pos,i):null
  const yaw=atStart?-PI/2:ride?ride.yaw:
   shovel?lerp(digYaw(t,i),PI-(i?.11:0),care):i?-1.52*S(t,23,26):0
  p.root.position.copy(pos)
  const incline=ride?(1-ride.weight)*Math.atan((snowAt(pos.x,pos.z-.77,t)-snowAt(pos.x,pos.z+.77,t))/1.54):0
  p.root.rotation.set(incline,yaw,0)
  if(atStart&&t>=7.36){
   tool(t,pos,strokePose)
   receiver(null,yaw,false)
   p.pose(t,{skis,bank:-.104,...reaction(t,i)})
   return
  }
  // Brace in a staggered stance during the probe and shovel strokes.
  // Sample each sole separately as the ramp deepens between the boots.
  const feet=skis?null:s=>{
   if(!i&&t<24.67)return {base:approachBoot(t,s).sub(pos),yaw:0,weight:1,kneeY:.11-.019*fine}
   if(t>=37&&care<1){
    const foot=digBoot(t,i,s),lift=foot.y
    const front=snowAt(foot.x+.15*sin(yaw),foot.z+.15*cos(yaw),t)
    const back=snowAt(foot.x-.09*sin(yaw),foot.z-.09*cos(yaw),t)
    const pitch=T.MathUtils.clamp(Math.atan((back-front)/.24),-.25,.64)*(1-care)
    foot.y=snowAt(foot.x,foot.z,t)-.064+lift
    const base=foot.sub(pos).applyQuaternion(p.root.quaternion.clone().invert())
    base.lerp(v(.18*s,-.037,.084*s),care)
    return {base,yaw:s*.12,pitch,weight:1}
   }
   const base=v(.18*s,-.037,.084*s)
   const foot=base.clone().applyQuaternion(p.root.quaternion).add(pos)
   base.y+=T.MathUtils.clamp(snowAt(foot.x,foot.z,t)-pos.y,-.11,.11)
   return {base,yaw:s*.12,weight:1,kneeY:.11-.019*fine}
  }
  const grips=tool(t,pos,strokePose)
  const stow=S(t,i?21:30.36,i?22:31)
  const down=S(t,i?40:39.46,41.08)
  const recoil=i?0:S(t,shovelLock-.24,shovelLock)-S(t,shovelLock,shovelLock+.31)
  const lift=1-S(t,start,start+1.12)
  const withdraw=i?S(t,59,60.2)-S(t,60.6,61.6):0
  const sweep=fine?fineSweep(t):v()
  const {brace,rise,bend:back}=recovery(t)
  const assist=S(t,56.92,58.4)
  const straighten=.48*brace+.32*rise+.29*assist*(1-brace)*(1-withdraw)
  const bend=atStart?.09:shovel?.41-.061*recoil+down*.43+.207*push+.26*care+.46*lift-.35*withdraw-straighten:probing?.18+.29*S(t,34.8,35.6):.28+(1.014+.46*sweep.z)*fine+.17*(S(t,22,23.5)-S(t,23.5,24.67))
  // The strike arrests her hands. She snaps a look toward her partner
  // before letting go of the shaft and reaching for the shovel.
  const waiting=i&&shovel&&t<37
  const nod=waiting?S(t,36.16,36.37)-S(t,36.37,36.63):0
  const found=probing?S(t,35.65,36.16)-S(t,36.62,37):0
  const height=shovel?.795-.185*down-.09*push-.8*sink-.205*care-.257*lift:probing?.85-.215*S(t,34.8,35.6):.847-.469*fine-.13*ski
  const local=q=>q.clone().sub(pos).applyQuaternion(p.root.quaternion.clone().invert())
  let screen
  // Mirror the shaft in the local frame of each rescuer. Rotate each
  // glove around its own grip, then relax the fingers for hand clearing.
  const shovelHold=shovel?1-S(putDown,0,.4):0
  const shaft=grips[0].clone().sub(grips[1]).applyQuaternion(p.root.quaternion.clone().invert()).normalize()
  const across=v().crossVectors(shaft,v(0,1,0)).normalize()
  const upperHand=i?-1:1
  const glove=s=>({
   axis:s===upperHand?across:shaft,weight:shovelHold,relax:max(brace,.58*care*(1-S(t,55.78,56.09))),
   // Draw the two adjacent elbows back by their ribs. Keep the elbow
   // below the wrist as the yellow rescuer lifts the probe.
   tuck:s===upperHand?assist:0,withdraw,
   open:care*(i&&s<0?1-S(t,58.6,59.1)+S(t,60.57,60.95):1)
  })
  p.pose(t,{skis,glove,ride,braidBack:!atStart,bank:atStart?-.104:0,calling:false,kneel:max(fine,care),feet,height,bend,lean:-.97*sweep.x*fine,
   dip:atStart?.31:probing?.7-.63*found:waiting?.42-.34*S(t,35.63,36.13)+.18*nod:shovel?.78+.13*push+.34*care-.71*rise:.49+.73*fine,
   turn:atStart?.89*S(t,0,2):probing?.815*found:waiting?-.39:shovel?(i?1:-1)*(.13+.41*cast)*(1-care)+(i?-.07:.76)*rise:.18*sin(2*t)*(1-fine)+sweep.x*fine,hands:s=>{
    const hand=v(.315*s,.984+.036*sin(4*t+s),.295)
    if(atStart){
     if(!i&&s<0)hand.lerp(v(-.28,1.2,.59),S(t,5.93,7.22))
     return hand
    }
    if(shovel){
     const reach=local(grips[s===upperHand?0:1])
     const clear=i?chestSweep(t):faceSweep(t)
     const brush=sin(PI*clear)
     // Glove contact follows the snow, then settles beside the helmet.
     const x=i?-.18-s*.148-.19*clear:.33-s*(.054+.113*clear)
     const settle=i||s<0?0:S(t,57.04,58.4)
     const z=.04+.055*brush+(s>0?.041*clear:0)+.057*settle
     const clumps=-.415-.185*S(clear,.18,.81)
     const y=max(i?-.485:max(clumps,s>0?-.456-.051*settle:-.555),snowAt(x,z,t))+.065
     const touch=local(v(x-.045*settle,y,z))
     if(i&&s<0)touch.lerp(local(stab[2]),S(t,58.87,59.44)-S(t,60.42,60.76))
     // Approach the shoulder from outside the sleeve as he sits up.
     if(brace){
      let support
      if(i&&s<0){
       support=v(-.071,-.573,.31).lerp(v(-.353+.46*cos(back)+.12*sin(back),-.695+.46*sin(back)-.12*cos(back),.267),rise)
       support.z+=.18*sin(PI*rise)
      }else if(!i&&s>0){
       support=v(.21,-.51,.188).lerp(v(-.353+.42*cos(back)+.32*sin(back),max(-.54,-.695+.42*sin(back)-.29*cos(back)),.143),rise)
      }else support=i?v(-.605,-.55,.305):v(.46,-.57,.425)
      touch.lerp(local(support),brace)
     }
     hand.lerp(touch,care)
     return reach.lerp(hand,S(putDown,0,.4))
    }
    if(probing)return hand.lerp(local(stab[s>0?0:1]),1-S(t,36.6,37))
    if(ride&&s<0)return hand.lerp(ride.hands[s],ride.weight)
    if(s<0)return hand.lerp(v(-.27,.077,.42),fine)
    hand.set(.145+.092*sin(t*3.5)*(1-fine),1.014+.039*cos(t*4),.52)
    if(ride)hand.lerp(ride.hands[s],ride.weight)
    hand.lerp(sweep.clone().sub(pos),fine).lerp(v(.136,1.131,.22),stow)
    screen=hand.clone().add(v(0,.077,.022)).applyQuaternion(p.root.quaternion).add(pos)
    return hand
   }})
  receiver(screen,yaw,!!screen&&stow<.97)
  return screen
 }
}
export function shot(t,skier=descent(t),lead=position(t,0),second=position(t,1),screen=add(lead,.15,1,.54)){
 const cam=(eye,target,fov=40,wide=1)=>({eye,target,fov,wide})
 const mid=lead.clone().lerp(second,.5)
 // Let him cross the frame, then keep the same direction of travel
 // close to the skis. The crack takes us high enough to see the gap close.
 if(t<1.24){
  const u=S(t,0,1.24)
  return cam(add(skier,-.87-1.78*u,1.32-.23*u,7.86-2.46*u),
   skier.clone().lerp(mid,.47*(1-S(t,.17,.98))).add(v(0,.82,.22)),35,1.34)
 }
 if(t<release){
  const u=(t-1.24)/(release-1.24)
  return cam(add(skier,-3.85+.9*u,.63+.73*u,-.38-1.02*u),add(skier,0,.81,.21),40,1.16)
 }
 if(t<5.82){
  const u=S(t,4.14,5.89)
  const gap=max(0,skier.z-front(t))
  return cam(add(skier,-7.2+2*u,23.6-13.1*u,12.3-4.1*u),
   add(skier,-.21*skier.x,1.14+.287*gap,-1.2-.46*gap),56-7*u,1.04)
 }
 // Stay on the skier until the powder takes the lens. Reverse to
 // the runout so the empty, spreading cloud carries the loss of scale.
 if(t<7.36){
  const u=S(t,5.82,7.36)
  return cam(add(skier,-2.82+.74*u,1.55+.41*u,4.14-.54*u),add(skier,-.55*S(t,6.05,6.42),.81+.21*u,.27),45,1.25)
 }
 if(t<9.21){
  const u=S(t,7.36,9.21)
  return cam(v(-21-2*u,2.65+u,2+6*u),v(0,2.6,front(t)-4.5),39,1.18)
 }
 // From just behind the two witnesses, the moving whiteout is
 // all that remains of the red jacket. Cut to her first reaction.
 if(t<10.6){
  const u=S(t,9.21,10.6)
  return cam(add(mid,.12,3.39-.33*u,-2.51+.33*u),v(0,1.1,2),38,1.48)
 }
 if(t<11.55){
  const u=S(t,10.6,11.55)
  return cam(add(lead,-.62+.36*u,1.38,1.88-.29*u),add(lead,-.085,1.37,.13),27,1.15)
 }
 if(t<14){
  const u=S(t,11.55,14)
  return cam(add(mid,-.51+.83*u,1.47+.4*u,3.89+.65*u),add(mid,-.03,1.18,.13),31,1.74)
 }
 // Close the distance between the two searchers, cut to the receiver,
 // then follow her down to the snow with the signal.
 if(t<18){
  const u=(t-14)/4
  return cam(add(mid,-2,14-9*u,16-11*u),add(mid,0,.58,0),47,1.65)
 }
 if(t<20.5){
  const u=(t-18)/2.5
  return cam(add(lead,3.05-.57*u,.68+.64*u,-.81+2.55*u),add(lead,0,.692,.17),41,1.07)
 }
 if(t<22)return cam(add(screen,.12,.366,-.18),screen,31,.94)
 if(t<24){
  const u=S(t,22,24)
  return cam(add(lead,2.38-.63*u,1.2-.32*u,2.1+.1*u),add(lead,0,.8-.195*u,.31),39)
 }
 if(t<27){
  const u=S(t,24,26.86)
  return cam(add(lead,1.75-.46*u,.88-.63*u,2.2-1.17*u),add(lead,.09,.605-.344*u,.36+.19*u),39,1.1)
 }
 if(t<29.67)return cam(add(screen,.094-.014*(t-27),.47,-.115),screen,32)
 if(t<31){
  const u=S(t,30.45,31.01)
  return cam(v(1.59+.46*u,1.24+.19*u,.26-.25*u),v(-.069,.41+.54*u,-.22-.26*u),41,1.06)
 }
 if(t<34.56){
  const u=S(t,31,34.56)
  return cam(v(-1.6+.3*u,1.09-.48*u,2.01+.32*u),v(-.19,1.18-.36*u,-.438),41,1.1)
 }
 if(t<35.79)return cam(v(.56,.29,.63),v(-.034,.137,-.08),34,1.05)
 if(t<37){
  const u=S(t,35.79,37)
  return cam(v(-.94+.2*u,1.055,3.76),v(.722,1.098,.55),24,2.08)
 }
 if(t<38.34){
  const u=S(t,37,38.34)
  return cam(add(lead,1.82-.24*u,.66+.22*u,-2.64),add(lead,-.57,.71+.16*u,-.16),40,1.38)
 }
 if(t<40.5){
  const u=S(t,38.34,40.5)
  return cam(add(lead,-1.067+.036*u,.97+.09*u,-1.46-.02*u),add(lead,-.167,1.07+.04*u,-.225),42,1.12)
 }
 // Look across the intact lip at both shovel lifts. Cut in on the
 // lead rescuer, then keep the bank between the lens and both scoops.
 if(t<atScoop){
  const u=S(t,40.5,atScoop)
  return cam(v(-.14+.26*u,.335-.034*u,-2.62+.29*u),v(0,.674-.076*u,1.66),29,1.33)
 }
 if(t<atProbe){
  const u=S(t,atScoop,atProbe)
  return cam(v(2.07-.29*u,.51-.05*u,-.67),v(.65,.39-.18*u,1.11-.32*u),35,1.07)
 }
 // On the throw cut past the probe to the second rescuer, then
 // return to both in the trench for the last few strokes.
 if(t>=51.12&&t<53.24){
  const u=S(t,51.12,53.24)
  return cam(v(-.25-.27*u,1.04,-2.74),v(-.65,.133+.038*u,1.02),17,1.17)
 }
 if(t<atHead){
  const u=S(t,atProbe,53.8),reach=S(t,53.46,atHead),kneel=S(t,55,atHead)
  return cam(v(.22-.51*u+.75*reach,.99+.14*u-.14*reach,-2.54+.28*u+.38*reach),
   v(.42*reach,-.11+.2*reach-.44*kneel,.68+.31*reach-.49*kneel),46-19*reach-5*kneel)
 }
 if(t<atChest){
  const u=S(t,atHead,57.45),breathe=S(t,56.78,58.94)
  return cam(v(-.25+.17*u-.14*breathe,1.34-.275*u-.23*breathe,-.91+.26*u+.08*breathe),
   v(.349,-.48-.028*u-.107*breathe,.04-.036*breathe),35-2*u-6*breathe,1.05)
 }
 // Hold one continuous view from the probe withdrawal through the
 // sit-up. Ease back to reveal the same bank against his legs.
 const pull=S(t,60.42,62.76),swing=S(t,61.88,65.45),{rise}=recovery(t)
 return cam(v(-.67-.54*pull-.70*swing,.67+.82*pull-.725*swing,-.93+.09*pull+.06*swing),
  v(.04-.065*pull-.15*swing,-.36-.07*pull+.151*rise,.06+.115*pull),42,1+.16*pull)
}
export const avalancheProfile=Array.from({length:120},(_,i)=>Math.round(30-.67*shot(i*avalancheFilm.duration/119).eye.y))
export function avalancheScene(grain,compact){
 const scene=new T.Scene(),lens=new T.PerspectiveCamera(42,1,.018,300)
 const snow=debris(scene,grain,compact),rod=probe(scene),actors=[team(scene,0),team(scene,1)]
 const skier=person(scene,{coat:0xf73214,helmet:yellow,pack:0x202c40,lens:0x2d99ca,skis:'black-crows-camox'},{lowCollar:true})
 const fill=new T.HemisphereLight(0xd0e7ff,0xa9bee0,1.69),sun=new T.DirectionalLight(0xffefd7,2.16)
 scene.add(fill,sun,sun.target)
 sun.castShadow=true;sun.shadow.mapSize.setScalar(compact?1024:2048)
 sun.shadow.bias=-.00022;sun.shadow.normalBias=.009
 scene.fog=new T.FogExp2(0xcbe4ff,.008)
 const origin=v(4995,2660,1040)
 function frame(t,camera){
  const at=descent(t),lead=position(t,0),second=position(t,1)
  poseSkier(skier,t,at)
  const stab=rod(t),screen=actors[0](t,lead,stab)
  actors[1](t,second,stab)
  const feet=[]
  if(t>41&&t<56.8)for(const i of [0,1])for(const s of [-1,1]){
   const boot=digBoot(t,i,s)
   boot.shade=.44*(1-S(boot.y,.005,.055))*(1-kneelAtHead(t,i))
   feet.push(boot)
  }
  snow(t,at,feet)
  const {eye,target,fov,wide}=shot(t,at,lead,second,screen)
  lens.aspect=camera.aspect
  lens.fov=min(99,2*Math.atan(Math.tan(fov*PI/360)*max(1,wide/lens.aspect))*180/PI)
  lens.position.copy(eye);lens.lookAt(target);lens.updateProjectionMatrix()
  camera.position.copy(origin).add(eye);camera.quaternion.copy(lens.quaternion)
  camera.fov=lens.fov;camera.updateProjectionMatrix();camera.updateMatrixWorld()
  const size=t<10.6||t>=14&&t<18?26:4
  Object.assign(sun.shadow.camera,{left:-size,right:size,bottom:-size,top:size,near:1,far:90})
  sun.shadow.camera.updateProjectionMatrix()
  sun.target.position.copy(target);sun.position.copy(target).add(v(-24,26,13))
  return [origin.x+target.x,origin.y+target.y,origin.z+target.z,eye.distanceTo(target),0,0]
 }
 function render(renderer){
  const {autoClear,shadowMap}=renderer,{enabled,type}=shadowMap
  try{
   renderer.autoClear=false;renderer.clearDepth()
   shadowMap.enabled=true;shadowMap.type=T.PCFSoftShadowMap
   renderer.render(scene,lens)
  }finally{renderer.autoClear=autoClear;shadowMap.enabled=enabled;shadowMap.type=type}
 }
 return {...avalancheFilm,frameRescue:frame,render}
}
