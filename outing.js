import {conversation,reaction} from './conversation.js'
import {requin,terracePoint} from './requin.js'
import {tourPose,changeover} from './motion.js'
import {wrap} from './kickturn.js'

// The camera that goes along on a ski tour, in real time and for as long as
// the tour takes. It circles slowly on the climbs, moves in for the kick turns
// and trails the skier on the way down. The other view is the skier's own.
const {sin,cos,atan2,hypot,min,max,exp,PI}=Math
const clamp=(x,a,b)=>min(b,max(a,x)),lerp=(a,b,t)=>a+(b-a)*t
const S=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const away={skin:7.4,kick:5.6,boot:7,ski:9.8,stand:6.6,rest:6.4,night:6.4,change:5.6,rope:7.3}
export const labels={guide:'Marcel · Guide',her:'Léa',him:'Hugo',requin:'Refuge du Requin',skin:'Climbing on skins',kick:'Kick turn',change:'Changing equipment',stand:'Waiting for the group',rest:'Taking in the view',night:'Night at the Grands Mulets hut',boot:'Bootpacking',downhill:'Walking downhill',sit:'Lunch stop',ski:'Ski descent',rope:'Abseiling'}
// Hidden crevasses are crossed at the height of the snow on either side.
export function bridge(o,height){
 const ground=height(o.x,o.z),X=sin(o.yaw),Z=cos(o.yaw)
 if(!(o.cover<.999)||o.kind==='ski'&&ground>=height(o.x+X*12,o.z+Z*12)-3)return null
 let sum=0;for(const r of [-15,-10,-5,5,10,15])sum+=height(o.x+X*r,o.z+Z*r)/6
 return lerp(ground,max(ground,sum),1-o.cover)
}
export function outing(trip,{view,height,snow=height,solid=()=>-1e9}){
 let at=null,way=0,far=7,rise=.25,tilt=.25,gaze=0,elevation=0,circle=0,eyes=1.62,lift=0,last=0,scenic=0,since=0
 const o={},p={},preview=[]
 // The line of sight should clear the snow on its way to the camera.
 // A lift tower or a house in between makes it walk round to the side.
 const blocked=(x,y,z,a,d,e)=>[.25,.4,.55,.7,.85,1].some(t=>{const r=d*t;return solid(x+sin(a)*cos(e)*r,z-cos(a)*cos(e)*r,.7)>y+sin(e)*r-.6})
 let dodge=0,seekLift=0
 function clear(x,y,z,a,d,e){
  for(;e<1.25;e+=.05){
   let ok=true
   for(const t of [.3,.5,.7,.85,1]){const r=d*t;if(height(x+sin(a)*cos(e)*r,z-cos(a)*cos(e)*r)+.25+.75*t>y+sin(e)*r){ok=false;break}}
   if(ok)break
  }
  return e
 }
 function frame(t,aspect=1.6){
  trip.at(t,o)
  if(!o.stretch)return at
  // The first picture waits for the terrain and the lifts to load.
  const cut=!at||t<.1||t<last||t-last>1.5,dt=cut?0:t-last,to=(a,b,time)=>cut?b:a+(b-a)*(1-exp(-dt/time)),round=(a,b,time)=>cut?b:a+wrap(b-a)*(1-exp(-dt/time))
  last=t
  const kind=o.rest?o.night?'night':'rest':o.kind,ski=kind==='ski',ground=height(o.x,o.z)
  const deck=bridge(o,height),air=o.air
  const floor=air?.y??deck??(air?lerp(ground,snow(o.x,o.z,o),air.ready):ground),turning=o.kick?.turning||0
  // At a rock step the route direction can differ sharply from the
  // fall line. Use a short baseline on foot and a steadier one on rope.
  const rappel=kind==='rope'||!!o.pause?.line,walking=kind==='boot'||kind==='stand'||kind==='change',probe=rappel?3:1.6
  const probeSlope=rappel||walking||kind==='skin'
  const dx=probeSlope?height(o.x+probe,o.z)-height(o.x-probe,o.z):0
  const dz=probeSlope?height(o.x,o.z+probe)-height(o.x,o.z-probe):0
  const grade=hypot(dx,dz)/(2*probe),uphill=atan2(dx,dz)
  const cliff=rappel?0:S(grade,1.35,2.1)
  const wall=walking&&!rappel?S(grade,.85,1.55):cliff
  trip.at(t+.25,p);const speed=p.stretch?hypot(p.x-o.x,p.z-o.z)/.25:0
  const tour=tourPose(o),sit=tour.sit||0
  let shot,roll=0
  if(view==='ski'){
   // On rappel the body faces into the wall. Look out over the brake
   // shoulder towards the landing, with the eye just off the face.
   let want=o.yaw-(o.slip||0)*.8
   if(rappel)want+=PI+wrap(uphill-o.yaw)*S(grade,.3,.85)-.21
   if(ski){trip.at(t+2.2,p);if(p.stretch&&hypot(p.x-o.x,p.z-o.z)>2)want+=.6*wrap(atan2(p.x-o.x,p.z-o.z)-want)}
   else if(kind==='skin'||kind==='boot')want+=.42*sin(t/13)*S(o.soon,3,8)*S(sin(t/29),-.2,.5)
   else if(!rappel&&!o.kick)want+=(o.rest?tour.scan:.95*sin(t/8)*(kind==='stand'?1:.15))
   if(wall){
    // Look along the ledge, just towards the open side. Facing directly
    // into the rock puts the near clipping plane through the wall.
    const delta=wrap(want-uphill)
    // When the party turns on the ledge, sweep through the open side
    // instead of flipping between shoulders as the head moves.
    const side=clamp(wrap(o.yaw-uphill)/.6,-1,1)
    const outward=PI-side*min(PI-2.11,PI-Math.abs(delta))
    const along=Math.sign(delta||1)*max(1.86,Math.abs(delta))
    want+=wall*(along-delta+cliff*wrap(outward-along))
   }
   gaze=rappel&&!at?.rider?.tour?.line?want:round(gaze,want,ski?.55:o.kick||wall||rappel?.5:1.3)
   const work=kind==='change'?changeover(tour).work:0
   const eyeY=kind==='change'?1.64-.48*work:ski?1.62-.3*o.tuck*(1-(air?.ready||0))-.2*S(Math.abs(o.lean),.2,.8)-.15*o.skid:1.64-(o.pause?.bench?.37:.73)*sit
   eyes=to(eyes,eyeY,ski||sit||kind==='change'?.29:.8);lift=to(lift,floor,ski?.12:.25)
   const y=lerp(max(lift,floor-.13),floor,air?.ready||0)+eyes-(air?.compression||0)+(kind==='skin'?.014*cos(2*o.phase)*o.go:kind==='boot'?.023*cos(2*o.phase)*o.go:rappel?.035*cos(2*o.phase):0)
   const r=ski?12+speed:9,ahead=atan2(height(o.x+sin(gaze)*r,o.z+cos(gaze)*r)+1.1-y,r)
   // Down at the skis while they come round.
   elevation=to(elevation,rappel?-.37:wall?lerp(clamp(ahead,-.6,.32)-.2,.03,wall):kind==='change'?-.54-.69*work:o.rest?-.05:lerp(clamp(ahead,-.6,.32)-(ski||kind==='stand'?.1:.2),-.92,turning),kind==='change'?.34:o.kick?.5:1.1)
   const c=25*cos(elevation),offset=rappel?.56:.35*wall
   const forward=.06+.155*work
   const x=o.x+forward*sin(gaze)-offset*sin(uphill),z=o.z+forward*cos(gaze)-offset*cos(uphill)
   roll=ski?-.36*o.lean:kind==='skin'?.006*sin(o.phase):0
   shot=[x,y,z,x+c*sin(gaze),y+25*sin(elevation),z+c*cos(gaze)]
  }else{
   // Aim at where the skier is over a second or so, to ride out the steps.
   let x=o.x,y=ski?floor:ground,z=o.z,n=1
   preview.length=0
   for(const k of [-.6,-.3,.3,.6]){
    trip.at(max(0,t+k),p)
    if(!p.stretch)continue
    // Fade distant samples out gradually. Dropping one at speed moves
    // the whole camera several metres in a single frame.
    const distance=hypot(p.x-o.x,p.z-o.z)
    const w=ski?1-S(distance,12,17):+(distance<14)
    if(!w)continue
    const h=p.air?.y??height(p.x,p.z)
    x+=p.x*w;z+=p.z*w;y+=h*w;n+=w
    if(ski&&k>0)preview.push([p.x,h,p.z,w])
   }
   x/=n;y/=n;z/=n
   // The skier absorbs the landing independently of the camera.
   lift=to(lift,(ski?y:max(y,floor))+(kind==='change'?.75:.95-.49*sit),ski?.18:.6)
   y=lift
   // At rest the camera draws back behind the skier, low, so that the group
   // stands in front of the view they are looking at.
   const vista=o.view!==undefined
   scenic=to(scenic,vista?1:0,3);if(!o.rest)since=t
   const narrow=ski&&(o.stretch.turnLimit!=null||!!o.stretch.headwall)
   const reach=narrow?10:ski?45:110,[dx,dz]=trip.way(o,reach)
   if(rappel){
    way=at?.rider?.tour?.line?round(way,uphill,.7):uphill
   }else if(vista)way=round(way,o.view,6)
   else if(cut||hypot(dx,dz)>reach*.45)way=round(way,atan2(dx,dz),narrow?.38:ski?1.8:9)
   const glacier=ski&&o.stretch.glacier
   const near=ski?0:o.kick?1:S(6-o.soon,0,4)
   let aim=vista?o.side*(.16+.12*sin(t/19)):ski?.4*sin(t/17):1.05*sin(t/24+.6)+.3*sin(t/9.7)
   // Keep the guide in front of the lens, just off the middle skier's
   // shoulder. Leave the camera free to rise over the local snow.
   if(glacier&&!narrow){
    trip.at(t,p,0)
    aim=.17+.055*sin(t/17)
    if(p.stretch===o.stretch&&hypot(p.x-o.x,p.z-o.z)>8)
     aim+=clamp(wrap(atan2(p.x-o.x,p.z-o.z)-way),-.32,.32)
   }
   // See the rope in profile from the open side of the wall.
   if(rappel){
    aim=.88+.09*sin(t/6)
    x=o.x;z=o.z
    y=lift=clamp(y,floor+.85,floor+1.23)
   }else if(wall){
    // At near-vertical steps see the climb along the contour. Keep
    // a little downhill separation for the lens on uneven rock.
    aim+=wall*wrap(uphill-way+.52+.82*cliff-aim)
   }else if(!ski){
    // Stay with the last way round for as long as it is free.
    const free=s=>!blocked(x,y,z,-(way+aim+s),far,rise)
    if(!free(dodge)||dodge&&free(0))dodge=[0,.35,-.35,.7,-.7,1.05,-1.05,1.5,-1.5].find(free)??0
    aim+=dodge
   }
   circle=rappel&&!at?.rider?.tour?.line?aim:round(circle,narrow?.08*sin(t/15):aim,narrow?.4:2.5)
   const wide=clamp(1.15/aspect,1,1.6)
   far=to(far,narrow?7:vista?(5.6+3.4*S(t-since,4,70))*wide:(lerp(away[kind],away.kick,near)+(ski?.8:1.1*(1-near))*sin(t/31))*wide,2.4)
   // The wide chase angle can cut a corner through trees even when
   // the skier goes around them. Look back along the actual ski line.
   let a=-(way+circle),distance=far
   if(ski&&o.stretch.woods){
    const {woods,tau,step}=o.stretch
    const u=o.d/step,i=Math.floor(u),mix=lerp(woods[i],woods[i+1]??0,u-i)*S(o.d-far,0,10)
    if(mix>0){
     distance=lerp(far,min(far,8.7),mix)
     const back=(o.d-distance)/step,j=Math.floor(back)
     trip.at(t-o.elapsed+lerp(tau[j],tau[j+1],back-j),p)
     if(p.stretch===o.stretch)a+=mix*wrap(atan2(p.x-x,z-p.z)-a)
    }
   }
   let e=lerp((glacier?.36:ski?.26:.23+.08*near)+.07*sin(t/19),.1,scenic)
   if(ski){
    // Anticipate the renderer's 2.4 m eye clearance over the next
    // rolls, so it needn't pitch the camera up on individual bumps.
    const back=distance*cos(cut?e:rise),u=sin(a)*back,v=-cos(a)*back
    const angle=(X,Y,Z)=>{
     let up=height(X+u,Z+v)+2.4+.75-Y
     for(const f of [.3,.5,.7,.85])up=max(up,(height(X+u*f,Z+v*f)+.25+.75*f-Y)/f)
     return atan2(up,back)
    }
    e=max(e,angle(x,y,z))
    const offset=clamp(y-floor,.95,2)
    for(const [X,h,Z,w] of preview)e=max(e,lerp(e,angle(X,h+offset,Z),w))
    // Ease into a rise before the crest and settle slowly on the far side.
    tilt=to(tilt,min(e,1.25),e>tilt?.14:1.25)
    rise=to(rise,tilt,.16)
   }else{
    e=clear(x,y-.65*scenic,z,a,distance,e)
    tilt=rise=to(rise,e,e>rise?.7:3)
   }
   if(kind==='boot')rise=max(rise,clear(x,y,z,a,distance,.15))
   if(narrow)rise=max(rise,clear(x,y,z,a,distance,.21))
   if(rappel)rise=max(rise,clear(o.x,floor+.75,o.z,a,distance,.07))
   shot=[x+sin(a)*cos(rise)*distance,y+sin(rise)*distance,z-cos(a)*cos(rise)*distance,x,y,z]
   // Put the climber on the rock side of the frame with the valley
   // beyond their shoulder, without moving the lens into the face.
   if(cliff){
    const out=cliff*distance*min(.235,aspect*.17)
    shot[3]-=out*sin(uphill);shot[5]-=out*cos(uphill)
   }
   // The skier stands low and to one side, with the mountains filling the rest.
   if(scenic>.001){const u=-scenic*distance*.15;for(const k of [0,3]){shot[k]+=u*cos(a);shot[k+2]+=u*sin(a)}shot[4]+=scenic*distance*min(.27-.09*sit,sin(rise)+.03)}
   // The smoothed target and panoramic side offset can leave a snow
   // roll between a clear lens and the skier. Test the final sightline
   // to the actual subject, raising the eye while leaving the route fixed.
   // Return to the ordinary smoothed chase once clear of the pass.
   // Reacting to each small drift at skiing speed would jolt the view.
   const leaving=ski&&o.stretch.view!==undefined?1-S(o.d,25,48):0
   const changing=kind==='change'
   // On a direct seek there is no previous camera rise to carry over
   // a crest. Clear the bindings once and ease out as playback resumes.
   if(cut)seekLift=0
   if(leaving||vista||changing||rappel||wall||ski&&cut){
    // Sight down to the bindings over the same drifts the rider stands on.
    const eye={x:shot[0],z:shot[2]}
    const base=rappel?floor+.72:max(air?.y??deck??-Infinity,snow(o.x,o.z,eye))+(wall&&kind==='boot'?.4:.16)
    let up=0
    for(let i=1;i<=24;i++){
     const f=i/24,bed=snow(lerp(o.x,shot[0],f),lerp(o.z,shot[2],f),eye)
     up=max(up,(bed+.065+.72*f-lerp(base,shot[1],f))/f)
    }
    const correction=up*(vista||changing||rappel?1:leaving||wall)
    if(ski&&cut)seekLift=up-correction
    shot[1]+=correction
   }
   seekLift*=exp(-dt/.48)
   shot[1]+=seekLift
   gaze=round(gaze,o.yaw+(o.kind==='stand'?tour.scan??.8*sin(t/8):0),.6)
  }
  // The normal chase orbit would travel through the refuge behind the
  // bench. Approach from the open edge, then ease in to see all three.
  const range=hypot(o.x-requin.x,o.z-requin.z)
  const terrace=range<31&&o.stretch.kind==='boot'
  if(terrace&&view==='follow'){
   const mix=1-S(range,17,31),wide=clamp(1.15/aspect,1,2.4)
   const hold=o.pause?.bench?S(min(o.pause.wait,o.pause.remaining),2,17):0
   // First show the gables and sign. Drift in towards the conversation,
   // then pull back as the guide heads out onto the glacier again.
   const close=hold*S(o.pause?.wait??0,23,42)*(1-S(o.pause?.wait??0,46,58))
   const aim=terracePoint(-.85*(1-close)/wide,requin.bench+.25)
   const [x,z]=terracePoint(lerp(4.5,1.35*sin(t/16),close),lerp(max(17+1.15*(wide-1),range+6),requin.bench+4.25*wide,close))
   const frame=[x,requin.deck+lerp(3.9,2.55+.48*(wide-1),close),z,
    lerp(o.x,aim[0],hold),floor+lerp(1.5,1.33,close),lerp(o.z,aim[1],hold)]
   shot=shot.map((v,i)=>lerp(v,frame[i],mix))
  }
  const scene=view==='follow'&&o.rest&&!o.night?conversation(trip,t,aspect,height,solid):null
  if(scene){
   shot=scene.shot;roll=0
   tour.portrait=reaction(scene,2)
  }
  at={kind,terrace,activity:kind==='boot'?o.stretch.activity:o.rest&&o.pause?.bench?'requin':null,shot,roll,dark:o.dark,hour:o.hour,
   rider:{scene,air,glacier:trip.glacier,x:o.x,z:o.z,yaw:o.yaw,lean:ski?o.lean:0,tuck:o.tuck,skid:o.skid,slip:o.slip,speed,deck,gaze,dip:-elevation,roll:-roll,own:view==='ski',tour}}
  return at
 }
 return {frame,course:()=>trip.course(o),get view(){return view},set view(next){
  // Cut to the new camera at the same trip time, without easing from the old lens.
  if(next!==view){view=next;at=null;dodge=0;elevation=0}
 },get kind(){return at?.kind},duration:trip.duration,chapters:trip.chapters}
}
