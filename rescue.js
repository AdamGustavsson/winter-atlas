import * as T from 'three'
import {v,group,box,oval,rod,ring,span,weld,steel,black,orange,yellow,white} from './rescueModel.js'
import {person} from './rescueCast.js'
import {skiTop} from './skis.js'
import {aircraft} from './rescueAircraft.js'
import {cabinClosed,screwStart,screwTurns} from './rescueAudio.js'
import {iceField,breakTime,approachZ,rimZ,runIn} from './rescueIce.js'

const gravity=9.81
const {sin,cos,PI,min,max}=Math,{smoothstep:S,lerp}=T.MathUtils
export const rescueFilm={
 kind:'rescue',title:'Glacier rescue',sub:'Snow bridge · Séracs du Géant',duration:99,
 stages:[[0,'The crossing'],[3.2,'Bridge collapse'],[7.2,'Call for help'],[12.5,'Air rescue'],[19,'The winch'],[25.5,'Ice anchor'],[32,'Over the edge'],[40,'Inside the ice'],[47,'Tandem lift'],[54,'Up to the cabin'],[62,'All aboard'],[68,'Down the valley']]
}
// Make each rig change on a cut, including on seeks and slow playback.
const crankCut=screwStart(-1),anchorCut=30.6
export function iceScrew(scene,s){
 const g=group(scene,s*.237,0,-2.91)
 rod(g,steel,[0,-.256,0],[0,.083,0],.025)
 for(let i=0;i<16;i++)ring(g,steel,0,-.014*i,0,.026,.004).rotation.x=PI/2
 box(g,orange,0,.082,.041,.046,.026,.13,.01)
 ring(g,steel,0,.073,.02,.046,.009).rotation.y=PI/2
 weld(g)
 // Keep the crank separate so the glove can track its centre through every turn.
 const handle=rod(g,black,[0,.092,.094],[0,.228,.094],.016)
 oval(g,orange,0,.228,.094,.018,.006,.018)
 const sling=rod(scene,yellow,[0,0,0],[0,1,0],.012)
 const start=screwStart(s)
 function update(t,rescuer,pulley){
  const turns=screwTurns(t-start)
  g.visible=t>=crankCut
  g.position.y=.256*(1-turns/3)
  g.rotation.y=-2*PI*turns
  sling.visible=pulley.visible
  span(sling,v(s*.237,.083,-2.91),pulley.position)
  const contact=t<anchorCut?S(t,26.29,crankCut):0
  if(contact)return rescuer.grasp(s,handle.getWorldPosition(v()),contact)
 }
 return {handle,update}
}
export function rigging(scene){
 const screws=[-1,1].map(s=>iceScrew(scene,s))
 const pulley=group(scene,0,.091,-2.5)
 ring(pulley,steel,0,0,0,.085,.013).rotation.y=PI/2
 rod(pulley,black,[-.04,0,0],[.04,0,0],.054)
 for(const s of [-1,1]){
  box(pulley,orange,s*.046,.002,-.034,.015,.134,.159,.007)
  oval(pulley,steel,s*.054,0,0,.016,.028,.028)
 }
 for(let i=0;i<7;i++){
  const loop=ring(pulley,orange,.39,.012*i-.048,-.17,.142+.007*i,.007)
  loop.rotation.x=PI/2;loop.scale.y=.68
 }
 weld(pulley)
 const rope=()=>rod(scene,orange,[0,0,0],[0,1,0],.013)
 const top=rope(),drop=rope(),cable=rod(scene,black,[0,0,0],[0,1,0],.012),hook=group(scene)
 rod(hook,black,[0,0,0],[0,.17,0],.046,.027)
 rod(hook,yellow,[0,.04,0],[0,.117,0],.047,.042)
 ring(hook,steel,0,-.043,0,.056,.011)
 const yoke=[rope(),rope()]
 return (t,winch,crew,guest,rescuer,skier)=>{
  pulley.visible=t>=anchorCut
  for(const screw of screws)screw.update(t,rescuer,pulley)
  top.visible=pulley.visible
  // The taut line only bends once it would intersect the snow. Start
  // with the contact point on the direct line to avoid a snap at the lip.
  const rim=v(0,.023,rimZ(0))
  const u=(rim.z-pulley.position.z)/Math.max(.001,crew.z-pulley.position.z)
  const over=t>=35&&u<1&&lerp(pulley.position.y,crew.y,u)<rim.y
  if(over)rim.x=crew.x*u
  // During the cutaway the winch takes the load. Leave the descent
  // line against the ice instead of dragging it up across their faces.
  const parked=t>=44.9
  if(parked)rim.set(-1.23,.023,rimZ(-1.23))
  span(top,pulley.position,over||parked?rim:crew)
  drop.visible=over||parked
  span(drop,rim,parked?v(rim.x,-8.32,rim.z+.62):crew)
  // Retract after insertion. A second payout brings the hook down inside.
  const payout=t<32?(t>=19?1:0)*(1-S(t,24.6,28)):S(t,37,44.88)
  const tandem=S(t,44,46)
  const reeling=S(t,60.9,63.4)
  const shackle=crew.clone().lerp(guest,.5*tandem)
  shackle.y+=.1+(.92-.29*S(t,57,60))*tandem
  shackle.lerp(winch.clone().add(v(0,-.62+.414*reeling,0)),max(1-payout,reeling))
  // Push the unloaded hook away from the jacket before it rises.
  const clear=S(t,24.51,24.91)-S(t,25.15,26.12)
  shackle.z+=.428*clear
  shackle.x-=.106*clear
  hook.position.copy(shackle)
  cable.visible=hook.visible=t>=12.5
  span(cable,winch,shackle)
  for(let i=0;i<2;i++){
   yoke[i].visible=t>44+i*.6&&t<61.1
   span(yoke[i],shackle,i?guest:crew)
  }
  if(t>45.82&&t<61.1){
   rescuer.holdSling(shackle,1,.49,.204,S(t,45.82,46.79)-S(t,60.1,61.1))
   skier.holdSling(shackle,-1,.409,.166,S(t,46,47)-S(t,59.94,60.86))
  }
  return {shackle,guide:over?rim:pulley.position}
 }
}

const departureYaw=t=>-2.47*S(t,65,68)
function flight(t){
 // Cut to the lower Mer de Glace for the evacuation flight.
 if(t>=68){
  const u=t-68,d=max(0,t-78)**2
  // Arc across the shoulder at Montenvers and descend beyond its crest.
  const west=max(0,t-79)**2
  return v(-720-27*u-.76*d-west,-125-7*u-.575*d-.54*max(0,t-88)**2,-4660-34*u-.69*d+.4*west)
 }
 const inbound=1-S(t,11,19.5),leave=S(t,25,32)-S(t,36,43),away=S(t,65,70)
 const arc=sin(PI*inbound)**2
 return v(-1.72+22*inbound-5.3*arc-23*leave-6*away+.05*sin(2*t),
  11.6+7*inbound+10*leave+4*away+.068*sin(t*2.3),
  -3.27-50*inbound+9*leave+3.95*S(t,31,43)-4*away+.044*sin(t*1.7))
}
// Landings in site coordinates. The last two place the boots across the lip
// facing the anchor. Only the swinging foot moves between successive marks.
const footfalls=[
 [.155,-3.52,0],[-.155,-3.52,0],
 [.112,-3.08,0],[-.136,-2.58,0],[.166,-2.23,1.28],
 [.155,-1.81,PI],[-.155,-1.81,PI]
]
// Carry the pelvis through each landing with continuous velocity and
// acceleration. The knots sit halfway between successive boot prints.
const centres=footfalls.slice(1).map(([x,z],i)=>v((x+footfalls[i][0])/2,0,(z+footfalls[i][1])/2))
function weightPath(i,f){
 const a=centres[max(0,i-1)],b=centres[i],c=centres[i+1],d=centres[min(5,i+2)]
 return v().addScaledVector(a,(1-f)**3/6).addScaledVector(b,(4-6*f*f+3*f**3)/6)
  .addScaledVector(c,(1+3*f+3*f*f-3*f**3)/6).addScaledVector(d,f**3/6)
}
// Facing the screws, rock back on each heel, clear the edge, then roll
// about a fixed patch of front tread as the harness takes the load.
function brace(t,s,crew){
 const delay=s>0?0:.32
 const rock=S(t,34.92,35.34+delay)
 const step=S(t,35.21+delay,35.77+delay)
 const press=S(t,35.56+delay,36.29+delay*.5)
 const free=S(t,36.21+delay*.65,36.98+delay*.65)
 const pitch=-.08*rock-.19*step-.48*press
 const x=-s*.155
 const heel=v(x,0,-1.68),toe=v(x,.002,rimZ(x)+.006)
 // Keep the contact in site coordinates, including while the camera and
 // root descend. The ankle solver receives the boot origin in root space.
 const pivot=lerp(-.13,.124,step)
 const ground=heel.lerp(toe,step)
 ground.y+=.066*sin(PI*step)
 const base=v(crew.x-x,ground.y-crew.y,crew.z-ground.z)
 base.y-=.037*cos(pitch)-pivot*sin(pitch)
 base.z-=.037*sin(pitch)+pivot*cos(pitch)
 return {base,pitch,yaw:0,weight:1-free,overEdge:true}
}
function approachEdge(t){
 const phase=T.MathUtils.clamp((t-32)/.58,0,5)
 const i=min(4,Math.floor(phase)),f=phase-i,u=S(f,.02,.98)
 const swing=sin(PI*f)**2,side=i%2?-1:1
 const a=footfalls[i],b=footfalls[i+1],c=footfalls[i+2]
 const moving=[lerp(a[0],c[0],u),lerp(a[1],c[1],u),lerp(a[2],c[2],u)]
 const load=S(t,35.04,36.22)
 // Sweep the boots around each other during the pivot.
 if(i===3)moving[0]-=.145*swing
 if(i===4)moving[1]-=.104*swing
 const yaw=PI*S(t,33.49,34.9)
 const motion=S(t,31.72,32.28)-S(t,34.69,35.18)
 const sway=sin(PI*phase)*S(phase,0,.5)*(1-S(phase,4.5,5))
 const centre=weightPath(i,f)
 centre.lerp(centres[0],1-S(phase,0,1)).lerp(centres[5],S(phase,4,5))
 const x=(centre.x-.036*sway*cos(yaw))*(1-load)
 const z=lerp(centre.z+.036*sway*sin(yaw),-.988,load)+.328*S(t,36.06,37.34)
 const arc=[.065,.096,.088,.087,.06][i]*swing*(1+.18*cos(PI*f))
 const feet=s=>{
  const [px,pz,angle]=s===side?moving:b
  const base=v(px-x,-.037+(s===side?arc:0),pz-z).applyAxisAngle(v(0,1,0),-yaw)
  const pitch=s===side?.26*swing*cos(PI*f):0
  return {base,pitch,yaw:angle-yaw,weight:S(t,31.72,32)}
 }
 const lead=PI*S(t,33.27,34.68)-yaw
 const counter=motion*cos(PI*phase)*(1-.6*S(t,33.46,34.3))
 return {x,z,yaw,feet,motion,sway,counter,lead,swing}
}
// Ease shoulder contact out as they turn to face the cabin.
const drawIn=t=>S(t,45.68,46.94)-S(t,53,57)
export function actorPositions(t){
 // Keep the 1.9 m/s entry velocity as the support gives way, then
 // check the forward motion while the skier drops onto the ledge.
 const f=max(0,t-breakTime),sink=min(1,gravity*f*f/(2*8.2))
 const glide=min(1,f*1.9/1.6)
 const z=f>0?-.45+.8*glide*(2-glide):approachZ(t)
 const ride=S(t,46,54),turn=S(t,53,57)*PI/2
 const air=flight(t),lift=S(t,53,60)
 const height=-8.2+9.34*ride+(air.y-2.27)*lift
 // Draw the pair together under load. Allow for the inside elbows
 // moving wider as they turn to face the cabin and the slings shorten.
 const loaded=S(t,45.3,46.94)-S(t,60,61.32)
 const radius=.318-loaded*(.046-.009*S(t,53,57)-.015*S(t,57,60))
 const spinX=radius*cos(turn),spinZ=radius*sin(turn)
 const guest=v(spinX*sink-.24*(sink-S(t,44.74,46.96)),height*sink+runIn(z).height,z+.07*S(t,44.7,46.9)-spinZ)
 const lower=S(t,19.22,24.3),down=S(t,35.54,41.8),walk=approachEdge(t)
 const crew=v(walk.x-spinX*down+.18*sin(2*t)*(1-lower)+.108*(S(t,42,43.72)-S(t,44.94,46.6)),
  (9.67+.1*sin(t*2))*(1-lower)+height*down,
  walk.z-.08*down+.38*S(t,41.85,43.72)+.78*S(t,44.94,46.98)+spinZ)
 const stop=max(0,5.75-t)
 const friend=v(1.42+.25*sin(stop*2),0,-6.45-(stop<1?stop*stop*.5:stop-.5)*4.8)
 // Rise clear of the skids. The operator brings the skier in first.
 for(const p of [guest,crew]){
  const board=p===guest?S(t,60.6,62.9):S(t,62.3,64.6)
  const tuck=S(t,60.3,61.53)
  const sill=v(1.86-.48*S(t,59.9,61)-1.21*board,-1.13+.55*tuck-.036*board,0)
  if(t>54){
   p.x+=S(t,54,58)*(air.x+sill.x)
   p.z+=S(t,54,58)*(air.z-.68)
   p.y=lerp(height,air.y+sill.y,S(t,59,60.2))
  }
 }
 return {guest,crew,friend,air,walk}
}
const skiRelease=breakTime+.74,poleRelease=breakTime+.63
export function poseCasualty(t,skier,guest){
 skier.root.visible=t<cabinClosed
 const f=t-breakTime,fall=S(f,.12,.94),recover=S(t,44.78,46.98),board=S(t,53,57)
 const inside=S(t,61.32,63.14)
 const suspended=S(t,45.68,46.94)-S(t,60,61.32)
 const inward=.31*(S(t,45.68,47)-board)
 const reassure=S(t,46.94,47.87)-S(t,48.26,49.57)
 const seat=S(t,59.5,61.25),tuck=S(t,60.3,61.53)
 // The skis stay on line. Independent knee flex, pole carriage and a
 // little fore/aft stagger keep the upper body loose over the snow.
 const glide=1-S(f,0,.36),flex=.025*sin(3.2*t)+.014*sin(5.1*t+.4)
 const balance=sin(1.84*t+.3),stagger=.048+.023*cos(2.26*t)
 // Drop feet first. Delay the pivot until clear of the bridge and
 // progressively recline onto the pack as the ledge comes up.
 const pivot=S(f,.31,1.31)
 const recline=S(f,.81,1.34)-S(t,44.74,46.36)
 const glance=S(t,43.56,44.67)-S(t,45,46.3)
 skier.root.position.copy(guest)
 skier.root.rotation.set(runIn(guest.z).pitch-.18*sin(PI*fall),-1.12*pivot+1.28*recover+1.41*board-inward,.13*sin(PI*pivot),'YXZ')
 const sit=.72*fall-.52*recover+.54*seat
 skier.pose(t,{height:lerp(.76+(.047+flex)*glide-.295*sit+.11*recover-.04*seat-.207*tuck,.293,recline),
  bend:lerp(.44-(.13+1.15*flex)*glide-.39*fall-.235*suspended-.08*seat+.18*inside,-1.48,recline),
  shift:.037*glide,lean:.036*balance*glide+.074*drawIn(t),twist:.049*glide*cos(1.84*t),
  stride:stagger*glide,lift:0,skis:t<skiRelease,poles:t<poleRelease,sit,recline,
  dip:lerp(.14-.48*fall+.38*recover+.22*inside,-1.28-.15*glance,recline),turn:-.32*recover+inward-.87*reassure-.55*seat-.31*recline+.27*glance,
  hands:s=>{
   const catchAir=sin(PI*S(f,.08+.04*s,.93))
   return v(s*(.339+.064*glide+.24*catchAir-.116*recover),
    .92+glide*(.034+flex+s*.043*balance)+.55*catchAir-.27*sit+.17*recover-.23*tuck,
    .365+glide*(s*.081*cos(2*t)-.064)-.09*fall)
    .lerp(s>0?v(.33,.096,.014):v(-.21,.393,-.45),recline)
    .lerp(v(s*.125,.525,.288),inside)
  }})
}
// Sample the exact bindings and grips at release, including orientation.
// Evaluate in site space so seeking into the drop needs no previous frame.
export function fallingKit(scene,skier){
 const pieces=[]
 for(const ski of [true,false]){
  const start=ski?skiRelease:poleRelease
  poseCasualty(start,skier,actorPositions(start).guest)
  for(const [k,item] of (ski?skier.skis:skier.poles).entries()){
   const part=item.clone(),pivot=group(scene)
   const offset=ski?v(0,0,.06):v(0,-.52,0)
   const origin=item.localToWorld(offset.clone())
   const rotation=item.getWorldQuaternion(new T.Quaternion())
   part.position.copy(offset).negate()
   part.quaternion.identity();part.visible=true
   pivot.add(part)
   // Separate towards the edges of the shelf, then skid to a stop.
   const rest=ski?(k?v(1.45,-8.204,.18):v(-.69,-8.252,1.26)):
    (k?v(.86,-8.173,-.88):v(-1.22,-8.17,-.26))
   const flat=new T.Quaternion().setFromEuler(new T.Euler(
    ski?0:-PI/2,ski?(k?.29:-1.52):(k?.97:-.36),0,'YXZ'))
   const vy=gravity*(start-breakTime)
   const impact=(Math.sqrt(vy*vy+2*gravity*(origin.y-rest.y))-vy)/gravity
   pieces.push(t=>{
    pivot.visible=t>=start
    if(!pivot.visible)return
    const d=min(t-start,impact),slide=min(1,(t-start-d)/.28)
    pivot.position.lerpVectors(origin,rest,.88*d/impact+.12*slide*(2-slide))
    pivot.position.y=origin.y-vy*d-.5*gravity*d*d+.047*sin(PI*slide)*(1-slide)
    pivot.quaternion.copy(rotation).slerp(flat,.84*d/impact+.16*slide*(2-slide))
   })
  }
 }
 return t=>{for(const update of pieces)update(t)}
}
function animateCast(t,skier,rescuer,caller,other,positions){
 const {guest,friend}=positions
 poseCasualty(t,skier,guest)
 poseRescuer(t,rescuer,skier,positions)
 poseFriends(t,caller,other,friend)
}
export function poseFriends(t,caller,other,friend){
 const stop=S(t,4.8,5.81),raise=S(t,7.52,9.33)-S(t,11.44,12.4),ear=S(t,11.44,12.4)-S(t,16,19)
 for(const p of [caller,other]){
  const a=p===caller
  p.root.position.copy(friend)
  if(!a)p.root.position.add(v(-3.9,0,-1.32))
  p.root.rotation.y=a?-.18:.4
  // Follow the winch and steady the helmet in the downwash.
  const watch=S(t,54,60)-S(t,65,68)
  const shield=a?S(t,59.94,60.65)-S(t,61.18,62.26):0
  // The caller recoils first. The second skier braces, looks across
  // for a beat, then reaches towards the opening while the call goes out.
  const beat=t-(a?0:.14)
  const flinch=S(beat,7.13,7.45)-S(beat,7.53,8.06)
  const alarm=S(beat,7.25,7.64)-S(beat,11.74,13.2)
  const glance=S(beat,7.67,7.98)-S(beat,8.13,8.47)
  const reach=a?0:S(t,8.26,8.76)-S(t,9.4,10.26)
  const cover=S(t,7.22,7.6)-S(t,8.18,8.84)
  // Hold a small uneven tremor through the reach and the first dial
  // tones. The braced pole hand settles before the phone does.
  const shaking=alarm*(1-(a?S(t,9.78,11.56):S(t,8.94,10.22)))
  const tremor=shaking*(sin(26*beat+.42*sin(7*beat))+.32*sin(39*beat))
  const breath=alarm*(.005*sin(4.6*beat)+.001*sin(7*beat))
  p.pose(t,{skis:true,poles:!a,shield,
   height:.768+.134*stop-.064*flinch-.049*alarm+breath,
   shift:-.085*flinch-.028*alarm,lean:(a?1:-1)*(.081*flinch+.035*glance),
   bend:.403-.21*stop-.23*watch-.27*flinch+(a?.079:.174)*alarm-breath,
   twist:(a?-.24:.27)*glance,
   turn:a?.49*raise-.38*watch+.17*S(t,60.36,62.28)-.79*glance:.22-.49*watch+.67*glance-.27*reach,
   dip:.22+.36*raise-.69*(S(t,12.01,13.23)-S(t,23,26))-.82*watch+.085*shield
    -.22*flinch-.23*glance+.16*alarm*(1-raise)+.005*tremor,hands:s=>{
    const hand=v(s*.34,1+.067*sin(5*t)*(1-stop),.357)
    if(!a){
     hand.x+=s*.127*flinch
     hand.y+=.21*flinch+.0075*tremor+.35*breath
     if(s===1){
      hand.y+=.36*(S(t,10,12)-S(t,20,23))*(.72+.18*sin(4*t))
      hand.lerp(v(.31,1.248,.585),reach)
     }
     return hand
    }
    if(s<0){
     // Track the face even as the head whips toward the companion.
     const mouth=v(-.018,-.093,.155).applyQuaternion(p.head.quaternion).add(p.head.position)
     const body=p.head.parent
     mouth.applyQuaternion(body.quaternion).add(body.position)
     hand.lerp(mouth,cover)
     hand.x-=.1*sin(PI*cover)
     return hand.lerp(v(-.067,1.26+breath,.281),S(t,8.28,8.94)-S(t,12.23,13.9))
    }
    hand.lerp(v(.245,.934,.101),S(t,6.54,7.53)-S(t,7.53,8.35))
    hand.lerp(v(.339,1.369,.526),raise)
    hand.x+=.0019*tremor
    hand.y+=.0013*shaking*sin(31*beat)+.45*breath
    hand.lerp(v(.143,1.615,-.026),shield)
    hand.z+=.105*sin(PI*shield)
    return hand.lerp(v(.194,1.535,.19),ear)
   }})
 }
}
export function poseRescuer(t,rescuer,skier,{crew,walk}){
 rescuer.root.visible=t>=19&&t<cabinClosed
 const board=S(t,53,57),seat=S(t,59.5,61.25),tuck=S(t,60.3,61.53)
 const knee=S(t,25.5,26.8)-S(t,30.74,32)
 const hang=1-S(t,23.5,24.45)+S(t,34.93,36.12)-S(t,40.5,42)+S(t,45.6,47)
 const inside=S(t,62.35,64.57)
 const check=S(t,46.66,47.35)-S(t,48.14,49.05)
 const face=S(t,41,43),up=S(t,44.84,47)
 rescuer.root.position.copy(crew)
 // Rebuild the unbanked pose even after a seek from the departing cabin.
 const yaw=-.19*(1-S(t,23,25))+walk.yaw-2.27*face-.79*up+1.47*board
 rescuer.root.rotation.set(0,yaw,0)
 const braceLoad=S(t,34.84,35.86)-S(t,36.08,36.98)
 const reach=S(t,42.25,43.92)-S(t,44.95,46.54)
 rescuer.pose(t,{height:.922-.5*knee-.126*hang-.36*reach-.142*seat-.27*tuck-.155*braceLoad-walk.motion*(.058-.025*walk.swing),
  bend:.17+.88*knee-.39*hang+.69*reach+.055*walk.motion-.19*braceLoad,
  shift:.064*walk.motion,twist:.31*walk.lead+.077*walk.counter,lean:-.074*drawIn(t)+.042*walk.sway+.048*braceLoad*cos(7*(t-35.48)),
  turn:-.32*hang+1.04*check-.64*seat+1.44*inside+.64*walk.lead-.055*walk.counter,dip:.15+.79*knee+.4*hang-.59*check+.5*reach+.17*walk.motion,
  feet:t>=34.9&&t<37.19?s=>brace(t,s,crew):t>31.72&&t<34.9?walk.feet:null,
  stride:.24*knee+.19*reach+.153*hang*sin(t*3)*(1-seat)*(1-S(t,34,35)+S(t,37,39)),
  lift:1-knee-reach,sit:.48*hang+.23*seat,hands:s=>{
   const grip=v(s*.31+.041*walk.lead,.967-.055*walk.motion+.018*walk.swing,.251+s*.106*walk.counter)
   grip.lerp(v(s===1?.012:-.153,s===1?1.335+.045*sin(t*4)-.612*tuck:.982,t<32?.12:.29),hang)
   grip.lerp(v(s*.26,.405,.61),knee)
   grip.lerp(v(s*.245,.676,.348),tuck)
   grip.lerp(v(s*.136,.514,.264),inside)
   if(reach){
    const clasp=rescuer.root.worldToLocal(skier.clip.getWorldPosition(v()))
    clasp.x+=s*.064
    grip.lerp(clasp,reach)
   }
   return grip
  }})
}

// Hard cuts between shots. Interpolation only happens inside each take.
export function shot(t,{guest:g,friend:p,crew:r,air:h}=actorPositions(t)){
 const add=(a,...d)=>a.clone().add(v(...d))
 const camera=(eye,target,fov,wide=1)=>({eye,target,fov,wide})
 // Return to the same patch of snow three times. Hold the frame
 // through the fall, then let the two helmets fill it on the way out.
 const shaft=()=>camera(v(1.48,5.63,-.58),v(.185,-.32,.045),43,1.08)
 if(t<3.2){
  // Let the ground slip past before revealing the fissure ahead.
  const u=S(t,-.6,3.8)
  return camera(add(g,3.18-2.2*u,.62+2.35*u,-3.96-1.6*u),add(g,0,.62-.09*u,1.03+.45*u),37,1.08)
 }
 if(t<4.64){
  // Stay on the same side of the tracks. Hear the fracture under
  // the skis just before cutting above the bridge.
  const u=(t-3.2)/1.44
  return camera(add(g,2.1-.16*u,.29-.08*u,.56-.47*u),add(g,0,.37-.11*u,.092),34,1.8)
 }
 if(t<7.2)return shaft()
 if(t<9.36){
  const u=S(t,7.38,9.36)
  return camera(add(p,2.14-.35*u,1.51-.1*u,1.72-.11*u),add(p,.018+.08*u,1.249,.199),33,1.1)
 }
 if(t<11.32){
  const u=S(t,9.36,11.32)
  return camera(add(p,.407,1.596,-.183+.06*u),add(p,.204,1.422,.525),25,.8)
 }
 if(t<12.5){
  const u=S(t,11.32,12.5)
  return camera(add(p,.52-.17*u,1.62-.23*u,1.28),add(p,.062,1.477+.043*u,.17),28,.85)
 }
 // The rotor arrives on the soundtrack before the aircraft. From
 // the glacier let it grow against the peaks, then cut into the bank.
 if(t<14.97){
  const u=S(t,12.5,14.97)
  return camera(v(11,10.6,-5.5),add(h,-2+2*u,.24,-1.34),21.5,1.56)
 }
 if(t<19){
  const u=S(t,14.74,19.65),a=.78+.91*u
  return camera(add(h,13.55*sin(a),-3.48+3.74*u,13.55*cos(a)),add(h,0,.23,-1.66),34,1.65)
 }
 if(t<22.5){
  const u=S(t,19,22.5)
  return camera(add(r,5.09+7.61*u,-.67+2.09*u,3.67+2.46*u),add(r,-.49,1.19+1.77*u,0),43,1.38)
 }
 if(t<25.5){
  const u=S(t,22.36,25.85)
  return camera(add(r,4.02-.47*u,1.14-.52*u,3.38-.63*u),add(r,-.186,.76,.07),34,1.1)
 }
 if(t<crankCut){
  // Follow his gaze down as he kneels. The reach stays below frame.
  const k=S(t,25.5,26.8)
  const focus=add(r,0,1.56-.806*k,.075+.452*k)
  return camera(add(focus,.91-.28*k,.045-.32*k,.83),focus,27,.56)
 }
 if(t<anchorCut)return camera(add(r,.659-.331*(t-27.24),.574,1.91),add(r,0,.235,.602),32,1.37)
 if(t<32){
  const u=S(t,30.77,32.36)
  return camera(add(r,-1.58-.4*u,1.78+.21*u,2.1+.13*u),add(r,0,.419+.28*u,.64),44,1.08)
 }
 if(t<37.94){
  // Keep the pivot in profile. Let the helmet slip below the rim
  // before cutting back to the same overhead as the collapse.
  const u=S(t,32,35.81),tip=S(t,35.15,37.94)
  return camera(v(4.91-1.16*u-.76*tip,2.23-.94*u-.51*tip,.36+.56*u+.64*tip),
   v(0,.72-.22*u-.82*tip,r.z+.37-.53*u),41,1.12)
 }
 if(t<40)return shaft()
 if(t<43.36){
  // Go down to the ledge. Keep the rescuer on the left and the
  // injured skier on the right as the distance between them closes.
  const u=S(t,40.31,43.89)
  return camera(v(-1.34+.89*u,-6.12-.43*u,3.26-1.2*u),v(.12,r.y+.01+.73*u,.18),61-17*u,1.25)
 }
 // Cut from the reach to the skier looking up, then follow his gaze
 // through the opening. The sling goes on below the camera.
 if(t<44.9){
  const u=S(t,43.36,44.9)
  return camera(v(.48+.14*u,-6.94-.12*u,.66-.11*u),v(.91,-7.8,-.057),28,.72)
 }
 if(t<47){
  const u=S(t,44.9,47)
  return camera(v(.78-.18*u,-4.74+.46*u,.54),v(-1.4,11.55,-.39),49,1.09)
 }
 if(t<50.3){
  // A low two-shot. Let daylight enter the top of frame as the pair rise.
  const u=S(t,46.84,50.7)
  return camera(v(-.03-.06*u,r.y+1.21-1.26*u,2.13+.91*u),v(0,r.y+1.205-.405*u,.27),41+6*u,1.17)
 }
 if(t<52.6)return shaft()
 if(t<54){
  const u=S(t,52.6,54)
  return camera(v(.36+.89*u,.48+.17*u,3.74+.4*u),v(0,g.y+.732,.22),37,1.03)
 }
 if(t<58.7){
  const f=S(t,54,59.15)
  return camera(v(12.4-3*f,2.4+5*f,10-4*f),v(-.8,lerp(g.y+1,h.y,.44),.17),50-8*f,1.32)
 }
 if(t<58.7){
  const f=S(t,54,58.7)
  return camera(v(12.4-3*f,2.4+5*f,10-4*f),v(-.8,lerp(g.y+1,h.y,.44),.17),50-8*f,1.32)
 }
 if(t<59.88){
  const f=S(t,58.7,59.88)
  return camera(add(h,5.97-.12*f,.28-.055*f,1.98-.23*f),add(h,1.21,-.57,-.185),38,1.19)
 }
 // Stay off the sill during the transfer. Follow the caller's gaze
 // to the opposite side of the aircraft, then return for the door.
 if(t<62){
  const u=S(t,59.88,62)
  return camera(add(p,-1.37+.65*u,2.77+.22*u,1.39),add(p,-.042,1.414,-.05),32,.92)
 }
 if(t<64.7){
  // Reverse the witness's upward look. Pull back over the solid
  // side of the cabin until the crevasse is small below the rotor.
  const u=S(t,61.63,65.15)
  return camera(add(h,-19.5-2.8*u,4.35+5.23*u,-2.14+6*u),add(h,.52,-3.45-1.02*u,-1.7),41,1.42)
 }
 if(t<cabinClosed){
  // Stay square to the jamb as the aircraft yaws. Cut on the latch.
  const u=S(t,64.7,cabinClosed),yaw=departureYaw(t)
  const local=(x,y,z)=>add(h,x*cos(yaw)+z*sin(yaw),y,z*cos(yaw)-x*sin(yaw))
  return camera(local(5.58+.49*u,-.08-.32*u,.62-.43*u),local(.94,-.053,-.32),32,1.31)
 }
 if(t<68){
  // Clear the skids and keep the nose travelling screen left across
  // the cut from the glacier to the valley.
  const u=(t-cabinClosed)/(68-cabinClosed)
  return camera(v(-2.87-3.08*u,1.38,11.76),add(h,-1.64*sin(departureYaw(t))-.57,.28,-1.64*cos(departureYaw(t))),33,1.52)
 }
 // Coast to a stop in the chase shot. Integrating a smooth fall in
 // speed gives zero acceleration at both ends of the braking interval.
 const u=T.MathUtils.clamp((t-73.8)/3.4,0,1)
 const track=min(t,77.2)-3.4*u**3*(1-.5*u)
 const f=S(track,68,78),settle=S(t,73.65,77.2)
 const eye=add(flight(track),-14+27*f,3.8+3*f,3+32*f)
 const view=v(1.1*(1-f)+14-27*f,.54-3.8-3*f,1.32-2.9*f-3-32*f)
 view.normalize().lerp(v(-.473,-.195,-.858),settle)
 return camera(eye,eye.clone().addScaledVector(view,32),38+7*f-2*settle,1.7-.06*settle)
}
export const rescueProfile=Array.from({length:120},(_,i)=>Math.round(2+29*S(-shot(i*rescueFilm.duration/119).eye.y,-20,198)))

// Keep a fixed print per pair through cuts, replays and binding release.
// Standard materials decode the canvas colours, unlike the ski shader.
function rescueTop(id){
 const print=skiTop(256)
 print.show(id)
 print.texture.colorSpace=T.SRGBColorSpace
 return print.texture
}
export function rescueScene(grain,compact){
 const scene=new T.Scene(),lens=new T.PerspectiveCamera(42,1,.026,270)
 const site=group(scene)
 const heli=aircraft(scene),rig=rigging(site)
 const skier=person(scene,{coat:0xef3616,helmet:yellow,pack:0x283249,lens:0x2a88bc},{skiMap:rescueTop('black-crows-camox')})
 const caller=person(scene,{coat:0x008998,helmet:white,pack:0x192f4a,lens:0xe37526},{caller:true,skiMap:rescueTop('black-crows-atris')})
 const other=person(scene,{coat:0xf69a18,helmet:0x212635,pack:0x584272,lens:0x5589a8},{skiMap:rescueTop('black-crows-octo')})
 const rescuer=person(scene,{coat:yellow,helmet:0xfc341a,pack:0xe43114,lens:0x3e6578},{crew:true})
 const equipment=fallingKit(site,skier)
 const snow=iceField(site,grain,[...skier.boots,...rescuer.boots],skier.head)
 const lamp=new T.PointLight(0xfff4db,0,4)
 rescuer.head.add(lamp);lamp.position.set(0,.081,.235)
 const fill=new T.HemisphereLight(0xd0e7ff,0x829dcf,1.73),sun=new T.DirectionalLight(0xfff0d9,2.03)
 const blue=new T.PointLight(0x66deff,0,9)
 blue.position.set(-1,-5.7,0)
 scene.add(fill,sun,sun.target,blue)
 sun.castShadow=true
 sun.shadow.mapSize.setScalar(compact?1024:2048)
 sun.shadow.bias=-.00023;sun.shadow.normalBias=.012
 Object.assign(sun.shadow.camera,{left:-7,right:7,bottom:-7,top:7,near:1,far:69})
 // The outer snow banks meet the atlas before the valley flight.
 // Match the pale mountain snow here and keep the valley's blue haze.
 const glacierHaze=new T.FogExp2(0xdce1ea,.0065)
 const valleyHaze=new T.FogExp2(0xcbe4ff,.00047)
 const origin=v(4995,2402,1040)
 function frame(t,camera){
  const positions=actorPositions(t),{air}=positions
  site.visible=t<68
  // Reuse the atlas depth buffer down-valley so the terrain actually
  // occludes the helicopter. The close rescue set has its own near plane.
  lens.near=site.visible?.026:camera.near
  lens.far=site.visible?270:camera.far
  scene.fog=site.visible?glacierHaze:valleyHaze
  const {eye,target,fov,wide}=shot(t,positions)
  const aspect=camera.aspect
  lens.aspect=aspect
  lens.fov=min(92,2*Math.atan(Math.tan(fov*PI/360)*max(1,wide/aspect))*180/PI)
  lens.position.copy(eye);lens.lookAt(target);lens.updateProjectionMatrix()
  camera.position.copy(origin).add(eye);camera.quaternion.copy(lens.quaternion)
  camera.fov=lens.fov;camera.updateProjectionMatrix();camera.updateMatrixWorld()
  const interior=t<68?S(-eye.y,0,3):0
  fill.intensity=1.75-interior*1.04
  lamp.intensity=(S(t,35,39)-S(t,50,53))*.54
  blue.intensity=interior*8
  sun.target.position.copy(target);sun.position.copy(target).add(v(24,18,8))
  heli.body.position.copy(air)
  // Roll into the inbound arc, counterbank and flare to arrest forward
  // motion. Keep the hoist level until both passengers are aboard.
  const hover=1-S(t,51,55),out=S(t,65,66.8)
  const turn=S(t,12.42,14.31)-S(t,14.31,16.09)
  const level=S(t,15.46,16.72)-S(t,16.72,18.56)
  const depart=S(t,66.4,68.86)-S(t,68.86,72.7)
  heli.body.rotation.set(
   (-.04+.095*S(t,15,19)+.13*turn-.19*level)*hover-.073*out+.185*S(t,68,83)+.115*depart,
   -.81*(1-S(t,13.09,16.93))+.12*level-2.47*S(t,65,68)+.44*S(t,78,97),
   (.018*cos(t*1.93)-.54*turn+.31*level)*hover+.43*depart-.205*(S(t,71,73.69)-S(t,73.69,77.6))-.13*S(t,78,90),'YXZ')
  const winch=heli.update(t,eye.distanceTo(air))
  animateCast(t,skier,rescuer,caller,other,positions)
  if(t>65&&t<cabinClosed){
   for(const {root} of [skier,rescuer]){
    root.position.sub(air).applyQuaternion(heli.body.quaternion).add(air)
    root.quaternion.premultiply(heli.body.quaternion)
   }
  }
  const tie=rescuer.clip.getWorldPosition(v()),belt=skier.clip.getWorldPosition(v())
  const {shackle,guide}=rig(t,winch,tie,belt,rescuer,skier)
  // Pose grips after the winch, anchor and chest attachments have moved.
  const hoist=S(t,19,19.4)-S(t,23.8,24.5)
  const rappel=S(t,33,34)-S(t,40.5,41.6)
  rescuer.hold(tie,winch,.55,hoist)
  if(t>24.12&&t<24.99){
   const push=S(t,24.12,24.51)-S(t,24.83,24.99)
   rescuer.grasp(-1,shackle.clone().add(v(0,.046,0)),push)
  }
  // On the reverse angle he is checking the line, then stands up.
  if(t>=anchorCut&&t<31.75){
   const release=1-S(t,31.03,31.75)
   rescuer.hold(tie,guide,.49-.11*S(t,anchorCut,31.16),release)
   rescuer.hold(tie,guide,.67,1-S(t,30.91,31.42),-1)
  }
  const braceGrip=S(t,34.45,35.35)-S(t,37.7,39.6)
  rescuer.hold(tie,guide,.38-.095*braceGrip,rappel)
  rescuer.hold(tie,guide,.13,braceGrip,-1)
  if(site.visible){snow(t,air);equipment(t)}
  return [origin.x+target.x,origin.y+target.y,origin.z+target.z,eye.distanceTo(target),0,0]
 }
 function render(renderer){
  const {autoClear,shadowMap}=renderer,{enabled,type}=shadowMap
  try{
   renderer.autoClear=false
   if(site.visible)renderer.clearDepth()
   shadowMap.enabled=true;shadowMap.type=T.PCFSoftShadowMap
   renderer.render(scene,lens)
  }finally{renderer.autoClear=autoClear;shadowMap.enabled=enabled;shadowMap.type=type}
 }
 return {...rescueFilm,frameRescue:frame,render}
}
