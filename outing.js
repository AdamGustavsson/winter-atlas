import {wrap} from './kickturn.js'

// The camera that goes along on a ski tour, in real time and for as long as
// the tour takes. It circles slowly on the climbs, moves in for the kick turns
// and trails the skier on the way down. The other view is the skier's own.
const {sin,cos,atan2,hypot,min,max,exp,PI}=Math
const clamp=(x,a,b)=>min(b,max(a,x)),lerp=(a,b,t)=>a+(b-a)*t
const S=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const away={skin:7.4,kick:5.6,boot:7,ski:9.8,stand:6.6,rest:6.4,night:6.4,change:5.6,rope:11}
export const labels={skin:'Climbing on skins',kick:'Kick turn',change:'Changing equipment',stand:'Waiting for the group',rest:'Taking in the view',night:'Night at the Grands Mulets hut',boot:'Bootpacking',sit:'Lunch stop',ski:'Ski descent',rope:'Abseiling'}
// Hidden crevasses are crossed at the height of the snow on either side.
export function bridge(o,height){
 const ground=height(o.x,o.z),X=sin(o.yaw),Z=cos(o.yaw)
 if(!(o.cover<.999)||o.kind==='ski'&&ground>=height(o.x+X*12,o.z+Z*12)-3)return null
 let sum=0;for(const r of [-15,-10,-5,5,10,15])sum+=height(o.x+X*r,o.z+Z*r)/6
 return lerp(ground,max(ground,sum),1-o.cover)
}
export function outing(trip,{view,height,solid=()=>-1e9}){
 let at=null,way=0,far=7,rise=.25,gaze=0,elevation=0,circle=0,eyes=1.62,lift=0,last=0,scenic=0,since=0
 const o={},p={}
 // The line of sight should clear the snow on its way to the camera.
 // A lift tower or a house in between makes it walk round to the side.
 const blocked=(x,y,z,a,d,e)=>[.25,.4,.55,.7,.85,1].some(t=>{const r=d*t;return solid(x+sin(a)*cos(e)*r,z-cos(a)*cos(e)*r,.7)>y+sin(e)*r-.6})
 let dodge=0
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
  const deck=bridge(o,height)
  const floor=deck??ground,turning=o.kick?.turning||0
  trip.at(t+.25,p);const speed=p.stretch?hypot(p.x-o.x,p.z-o.z)/.25:0
  const tour={kind:o.kind,phase:o.phase,go:o.go,kick:o.kick,stride:o.stride}
  let shot,roll=0
  if(view==='ski'){
   let want=o.yaw
   if(ski){trip.at(t+2.2,p);if(p.stretch&&hypot(p.x-o.x,p.z-o.z)>2)want=o.yaw+.6*wrap(atan2(p.x-o.x,p.z-o.z)-o.yaw)}
   else if(kind==='skin'||kind==='boot')want+=.42*sin(t/13)*S(o.soon,3,8)*S(sin(t/29),-.2,.5)
   else if(!o.kick)want+=(o.rest?.75*sin(t/11):.95*sin(t/8)*(kind==='stand'?1:.15))
   gaze=round(gaze,want,ski?.55:o.kick?.5:1.3)
   const eyeY=kind==='change'?1.28:ski?1.62-.3*o.tuck-.2*S(Math.abs(o.lean),.2,.8)-.15*o.skid:1.64
   eyes=to(eyes,eyeY,ski?.35:.8);lift=to(lift,floor,ski?.12:.25)
   const y=lift+eyes+(kind==='skin'?.014*cos(2*o.phase)*o.go:0)
   const r=ski?12+speed:9,ahead=atan2(height(o.x+sin(gaze)*r,o.z+cos(gaze)*r)+1.1-y,r)
   // Down at the skis while they come round.
   elevation=to(elevation,kind==='change'?-.85:o.rest?-.05:lerp(clamp(ahead,-.6,.32)-(ski||kind==='stand'?.1:.2),-.92,turning),o.kick?.5:1.1)
   const c=25*cos(elevation),x=o.x+.06*sin(gaze),z=o.z+.06*cos(gaze)
   roll=ski?-.36*o.lean:kind==='skin'?.006*sin(o.phase):0
   shot=[x,y,z,x+c*sin(gaze),y+25*sin(elevation),z+c*cos(gaze)]
  }else{
   // Aim at where the skier is over a second or so, to ride out the steps.
   let x=o.x,y=ground,z=o.z,n=1
   for(const k of [-.6,-.3,.3,.6]){trip.at(max(0,t+k),p);if(p.stretch&&hypot(p.x-o.x,p.z-o.z)<14){x+=p.x;z+=p.z;y+=height(p.x,p.z);n++}}
   x/=n;y/=n;z/=n
   lift=to(lift,max(y,floor)+(kind==='change'?.75:.95),ski?.25:.6);y=lift
   // At rest the camera draws back behind the skier, low, so that the group
   // stands in front of the view they are looking at.
   const vista=o.view!==undefined
   scenic=to(scenic,vista?1:0,3);if(!o.rest)since=t
   const narrow=ski&&o.stretch.turnLimit!=null
   const reach=narrow?10:ski?45:110,[dx,dz]=trip.way(o,reach)
   if(kind==='rope'){
    // Face away from the actual wall even when the rope runs diagonally.
    const normal=atan2(height(x+5,z)-height(x-5,z),height(x,z+5)-height(x,z-5))
    way=round(way,normal,.7)
   }else if(vista)way=round(way,o.view,6)
   else if(cut||hypot(dx,dz)>reach*.45)way=round(way,atan2(dx,dz),narrow?.38:ski?1.8:9)
   const near=ski?0:o.kick?1:S(6-o.soon,0,4)
   let aim=vista?o.side*(.16+.12*sin(t/19)):ski?.4*sin(t/17):1.05*sin(t/24+.6)+.3*sin(t/9.7)
   // See the rope in profile from the open side of the wall.
   if(kind==='rope'){
    aim=.55
    y=lift=clamp(y,floor+.85,floor+1.23)
   }else if(!ski){
    // Stay with the last way round for as long as it is free.
    const free=s=>!blocked(x,y,z,-(way+aim+s),far,rise)
    if(!free(dodge)||dodge&&free(0))dodge=[0,.35,-.35,.7,-.7,1.05,-1.05,1.5,-1.5].find(free)??0
    aim+=dodge
   }
   circle=to(circle,narrow?.08*sin(t/15):aim,narrow?.4:2.5)
   const wide=clamp(1.15/aspect,1,1.6)
   far=to(far,narrow?7:vista?(5.6+3.4*S(t-since,4,70))*wide:(lerp(away[kind],away.kick,near)+(ski?.8:1.1*(1-near))*sin(t/31))*wide,2.4)
   const a=-(way+circle),e=clear(x,y-.65*scenic,z,a,far,lerp((ski?.26:.23+.08*near)+.07*sin(t/19),.1,scenic))
   rise=to(rise,e,e>rise?.7:3)
   if(narrow)rise=max(rise,clear(x,y,z,a,far,.21))
   if(kind==='rope')rise=max(rise,clear(o.x,floor+.75,o.z,a,far,.07))
   shot=[x+sin(a)*cos(rise)*far,y+sin(rise)*far,z-cos(a)*cos(rise)*far,x,y,z]
   // The skier stands low and to one side, with the mountains filling the rest.
   if(scenic>.001){const u=scenic*far*.13;for(const k of [0,3]){shot[k]+=u*cos(a);shot[k+2]+=u*sin(a)}shot[4]+=scenic*far*min(.27,sin(rise)+.03)}
   gaze=round(gaze,o.yaw+(o.kind==='stand'?.8*sin(t/8):0),.6)
  }
  // The skier measures dip down from horizontal, as on piste.
  at={kind,shot,roll,dark:o.dark,hour:o.hour,
   rider:kind==='rope'?null:{x:o.x,z:o.z,yaw:o.yaw,lean:ski?o.lean:0,tuck:o.tuck,skid:o.skid,speed,deck,gaze,dip:-elevation,roll:-roll,own:view==='ski',tour}}
  return at
 }
 return {frame,get view(){return view},set view(next){
  // Cut to the new camera at the same trip time, without easing from the old lens.
  if(next!==view){view=next;at=null;dodge=0;elevation=0}
 },get kind(){return at?.kind},duration:trip.duration,chapters:trip.chapters}
}
