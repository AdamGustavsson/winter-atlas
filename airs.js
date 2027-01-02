import {backslap,feltImpact} from './skiImpact.js'
import {kickPose} from './kickAir.js'
// Distances in metres, speed along the horizontal track in m/s.
const {sin,cos,abs,min,max,exp,PI}=Math
const smooth=(x,a,b)=>{
 const t=max(0,min(1,(x-a)/(b-a)))
 return t*t*(3-2*t)
}
const lerp=(a,b,t)=>a+(b-a)*t
const gravity=9.81
const altitude=(jump,t)=>jump.y+t*(jump.vy-.5*gravity*t)

// Horizontal speed at the lip, airtime and room to bring the skis
// back underneath are independent requirements, even on a big drop.
function trickFor(speed,duration,peak,sequence,edge){
 if(!edge&&speed>=12&&duration>=1.03&&peak>1.25&&sequence%2===0)return 'backflip'
 if(!edge&&speed>=11&&duration>=.9&&peak>.93)return '360'
 return simpleTrick(speed,duration,peak,sequence)
}
function simpleTrick(speed,duration,peak,sequence){
 if(speed>=10&&duration>=.74&&peak>.78&&sequence%2===0)return 'grab'
 if(speed>=9&&duration>=.64&&peak>.6)return 'tweak'
 return 'straight'
}

// Find the first intersection of a ballistic arc with the snow. Look for
// convexity, not absolute steepness: a planar black run isn't a kicker.
export function launch(x,z,yaw,speed,snow,solid,sequence=0,edge=null,impulse=0,mountain=false,impactLimit=10.5){
 if(speed<(impulse?4:7)||speed>30)return null
 const X=sin(yaw),Z=cos(yaw)
 const bed=(d,w=0)=>snow(x+d*X+w*Z,z+d*Z-w*X)
 const y=bed(0),grade=(bed(-2.5)-y)/2.5
 const relief=y-bed(4)-4*grade
 if(!(grade>-.38&&grade<.75&&bed(-6)>y-1.6))return null
 if(edge){
  if(speed<9||abs(grade)>.36)return null
 }else if(!impulse&&relief<=.2)return null
 const pop=impulse|| (edge==='on'?4.3:edge==='off'?3.3:3.1+.35*smooth(relief,.2,.4)+.65*smooth(relief,.32,1.8))
 const vy=pop-speed*grade
 // Sample the shoulders of the lip as well as the centre line.
 if(abs(bed(0,.5)-bed(0,-.5))>.62||solid(x,z,1)>y+.45)return null
 const jump={x,z,y,yaw,speed,vy,grade,relief}
 const arc=flightPath(jump,bed,solid,mountain,impulse,edge,impactLimit)
 return arc&&styleAir(arc,sequence,snow,solid)
}

// A roll that falls away faster than gravity can drop the skier.
// Check a second, wider span so an individual terrain cell can't
// trigger flight. Resolve the incoming pace along the last ski length
// of snow. No leg extension, assigned trick or extra kinetic energy.
export function coastDrop(x,z,yaw,pace,snow,solid){
 const X=sin(yaw),Z=cos(yaw)
 const bed=(d,w=0)=>snow(x+d*X+w*Z,z+d*Z-w*X)
 const y=bed(0),behind=bed(-3.6),ahead=bed(3.6)
 const slope=(behind-ahead)/7.2
 if((2*y-ahead-behind)*pace**2<=gravity*3.6**2*(1+slope**2))return null
 const grade=(bed(-1.8)-y)/1.8
 const speed=pace/Math.hypot(1,grade)
 if(!(speed>=7&&grade>-.38&&grade<1&&abs(bed(0,.5)-bed(0,-.5))<.62&&solid(x,z,1)<=y+.45))return null
 const j={x,z,y,yaw,speed,vy:-speed*grade,grade,passive:true,trick:'straight',sign:1}
 return flightPath(j,bed,solid,true,0,null)
}

// All takeoffs share one first-contact solve, obstacle envelope and runout.
function flightPath(jump,bed,solid,mountain,impulse,edge,impactLimit=10.5){
 const {x,z,y,yaw,speed,vy,passive,steep}=jump,X=sin(yaw),Z=cos(yaw)
 const limit=steep?100:mountain?30:10
 let peak=0
 // Bound both the terrain drop and the space under the skis, even over
 // a hollow that rises again before landing. Reject obstructed arcs.
 for(let i=1;i<=(steep?720:mountain?280:180);i++){
  const d=i*.25,t=d/speed,floor=bed(d),gap=altitude(jump,t)-floor
  if(abs(x+d*X)>32000||abs(z+d*Z)>32000||t>(steep?5.5:mountain?3.2:2.25)||!Number.isFinite(gap)||gap>limit||solid(x+d*X,z+d*Z,1)>floor+.45)return null
  if(gap<=0){
   if(t<(impulse?.26:edge?.39:.55)||peak<(passive?3:impulse?.08:edge?.32:.46))return null
   let a=t-.25/speed,b=t
   for(let j=0;j<12;j++){
    const m=(a+b)/2
    if(altitude(jump,m)>bed(m*speed))a=m
    else b=m
   }
   const duration=(a+b)/2,end=duration*speed,drop=y-bed(end)
   const landing=(bed(end-1)-bed(end+1))/2
   const impact=(gravity*duration-vy-landing*speed)/Math.hypot(1,landing)
   if(!(drop>=(impulse||edge==='on'?-.82:0)&&drop<=limit&&landing>-.08&&landing<(steep?1.7:.92)&&impact>1&&(steep||impact<impactLimit)))return null
   // Need room to absorb the landing on both skis and glide out of it.
   // On a steep face check the actual stance width. A metre-wide
   // level platform would rule out a traverse across a couloir.
   const width=steep?.18:.5
   let last=bed(end)
   for(let j=0;j<=16;j++){
    const r=end+j*.5,h=bed(r)
    if(!(abs(h-last)<(steep?.98:.56)&&abs(bed(r,width)-bed(r,-width))<.64)||
       solid(x+r*X,z+r*Z,1)>h+.45)return null
    last=h
   }
   return {...jump,edge,drop,landing,impact,duration,peak}
  }
  if(y-floor>limit)return null
  if(passive&&t>.16&&gap>.15&&max(bed(d,.2),bed(d,-.2))>floor+gap)return null
  peak=max(peak,gap)
 }
 return null
}

// A change of trick can never change an already checked trajectory.
export function styleAir(jump,sequence,snow,solid){
 const {x,z,y,yaw,grade,speed,duration,peak,edge}=jump,X=sin(yaw),Z=cos(yaw)
 const bed=(d,w=0)=>snow(x+d*X+w*Z,z+d*Z-w*X)
 const trick=trickFor(speed,duration,peak,sequence,edge)
 // Budget a lift and catch, at least .20 s of contact and a clean
 // release. A steep drop alone doesn't buy the rider any extra time.
 const withGrab=duration>=1.08&&peak>1.25&&
  (trick==='360'&&speed>=12||trick==='backflip'&&speed>=13)
 // A nose press needs smooth snow under both shovels and room for
 // the tails to sweep out. Reserve it for ungrabbed spins.
 let butter=trick==='360'&&sequence%2===1&&!withGrab&&speed<=19&&abs(grade)<.42
 for(let r=0;butter&&r<speed*.5;r+=.5){
  const h=bed(-r)
  if(abs(h-y-r*grade)>.23||abs(bed(-r,.7)-bed(-r,-.7))>.32||
     solid(x-r*X,z-r*Z,1.35)>h+.45)butter=false
 }
 return {...jump,trick,withGrab,butter,sign:sequence%4<2?1:-1}
}

// Keep the checked flight. On glacier routes only one in five choices
// allows a simple trick, still subject to the normal speed and air limits.
// Reuse the same choice from approach through the check at takeoff.
export function glacierAir(jump,choice){
 if(!jump||jump.rail)return jump
 const {speed,duration,peak}=jump
 const sequence=Math.floor(choice*20)
 const trick=choice<.2?simpleTrick(speed,duration,peak,sequence):'straight'
 return {...jump,trick,sign:sequence%4<2?1:-1,withGrab:false,butter:false}
}

// Integrate angular velocity, with a short ramp as the skis release,
// a steady compact phase and a longer opening to spot the landing.
// For a filmed jump, the choreographed trick uses the full flight time.
function rotation(t,duration,release=.1,rate=0,turns=1){
 // In free skiing the arms continue opening until actual ski
 // contact. Preserve the integrated spin while easing all the way in.
 const open=rate?.42:.2,end=rate?duration:duration-.11
 t=min(t,end)
 const progress=t<release?t*t/(2*release):t-release/2
 const opening=max(0,t-end+open)
 const seconds=progress-opening*opening/(2*open)
 if(!rate)return turns*2*PI*seconds/(end-(release+open)/2)
 // The manual rider leaves the lip with an angular speed, not an
 // assigned finish angle. Unfold to spot the landing as a complete
 // turn approaches. A long drop can still carry the skier past it.
 const angle=rate*seconds,spot=5.95+(turns-1)*2*PI
 return angle<spot?angle:spot+.53*Math.atan((angle-spot)/.53)
}
const spinTurns=j=>j.trick==='720'?2:1
const spinAt=(j,t)=>rotation(t,j.duration,.1,j.rate,spinTurns(j))

// For a manual spin, the takeoff sets momentum. Drawing the arms in
// reduces yaw inertia. Opening them slows the spin, but does not change
// the ballistic arc. Integrate only the difference from the takeoff spin.
export function trimSpin(j,t,dt,turn,brake){
 if(!j.manual||!j.rate||t<=.2)return
 const start=max(.2,t-dt),end=min(t,j.duration)
 if(end<=start)return
 const desired=(brake?-brake:turn*j.sign)*(1-smooth(end/j.duration,.66,.9))
 const prev=j.tight||0
 j.tight=prev+(desired-prev)*(1-exp(-12*(end-start)))
 const inertia=1-.065*(prev+j.tight)
 const step=spinAt(j,end)-spinAt(j,start)
 j.trim=(j.trim||0)+j.sign*step*(1/inertia-1)
}

export function spinSlip(j){
 return j.rate?j.sign*(spinAt(j,j.duration)-2*PI*spinTurns(j))+(j.trim||0):0
}

export function airSpeed(j,t){
 // Rails have three different vertical velocity segments, including
 // the deck. Use the actual path and a one-sided tangent at its ends.
 const vy=j.rail?(j.height(t+.0001)-j.height(t))/.0001:j.vy-gravity*t
 return Math.hypot(j.speed,vy)
}

// A short loading phase and an explosive extension against the lip.
// On touchdown a damped response starts at speed, reaches maximum flex
// about 120 ms later and unloads slowly. Torso and hands follow the legs.
export function airPose(j,t){
 if(!j||t<-.52||t>j.duration+.96)return null
 const u=max(0,min(1,t/j.duration)),after=t-j.duration
 const ready=(j.passive?smooth(t,0,.18):smooth(t,-.52,-.2))*(1-smooth(after,.37,.96))
 const load=smooth(t,-.5,-.18)*(1-smooth(t,-.18,0))
 const extend=j.passive?0:smooth(t,-.18,0)*(1-smooth(u,0,.26))
 const reach=smooth(u,.66,.97)*(1-smooth(after,0,.18))
 const tuck=(j.layout?.09:1)*smooth(u,.06,.36)*(1-smooth(u,.6,.94))
 const airborne=t>=0&&after<0
 const impact=feltImpact(j)
 const strength=.48+.52*smooth(impact,2,8)
 const absorb=(delay,period)=>{
  const v=max(0,after-delay)/period
  return strength*v*exp(1-v)*(1-smooth(after,.64,.96))
 }
 const sink=absorb(0,.115),fold=absorb(.032,.15),hands=absorb(.064,.16)
 const rebound=absorb(.27,.16)
 // The legs take the first shock. On the hardest saves the hips
 // slide back before the shoulders touch and rock forward again.
 const flex=j.rail?0:.105*smooth(impact,5.5,10)*smooth(after,.075,.22)*(1-smooth(after,.22,.54))
 const slapped=after>=0&&backslap(j)
 const slap=slapped?smooth(after,.09,.35)*(1-smooth(after,.4,.82)):0
 const compression=flex+.215*load-.105*extend+.15*tuck-.055*reach+.26*sink-.045*rebound
 // Pull the ski to the glove or swing the tails across the fall line.
 // Let go and square up before extending for contact.
 const hold=smooth(u,.1,.4)*(1-smooth(u,.57,.84))
 let grab=j.trick==='grab'?j.sign*hold:0
 let scissors=grab*smooth(u,.21,.48)*(1-smooth(u,.53,.76))
 if(j.withGrab){
  // Start the rotation first. Hold the cross through the half turn,
  // giving longer airs a longer grab. Open before spotting the landing.
  const caught=min(.46,.35*j.duration),release=j.duration-min(.58,.46*j.duration)
  grab=j.sign*smooth(t,.16,caught)*(1-smooth(t,release,j.duration-.29))
  scissors=grab*smooth(t,.24,caught+.06)*(1-smooth(t,release-.04,j.duration-.35))
 }
 const tweak=j.trick==='tweak'?j.sign*hold:0
 // Count the on-snow pivot as part of the 360. Transfer that yaw
 // from the snow contact solver to the airborne rig after release.
 const press=j.butter?smooth(t,-.5,-.23)*(1-smooth(t,-.1,.16)):0
 const angle=j.layout&&airborne?rotation(t,j.duration,.33):j.butter?rotation(max(0,t+.31),j.duration+.31,.27):
  airborne&&(j.trick==='360'||j.trick==='720'||j.trick==='backflip')?spinAt(j,t):0
 const pivot=j.butter?angle*j.sign*(1-smooth(t,0,.24)):0
 const pose={flex,slap,slapped,spread:j.trick==='spread eagle'?hold:0,layout:j.layout?hold:0,airborne,after,error:j.error,impact,edge:j.edge,grab,scissors,tweak,press,pivot,float:smooth(t,-.1,0)*(1-smooth(u,.86,1)),ready,load,extend,reach,tuck,sink,fold,hands,compression,
  y:airborne?altitude(j,t):null,grade:lerp(j.grade,j.landing,smooth(u,.16,.9))-.15*tuck,
  trick:j.trick,sign:j.sign,tight:airborne?j.tight||0:0,spin:airborne&&(j.trick==='720'||j.trick==='360')?angle*j.sign-pivot+(j.trim||0):0,
  flip:airborne&&j.trick==='backflip'?-angle:0,...kickPose(j,t)}
 if(j.passive){
  pose.passive=true
  pose.float*=smooth(t,0,.14)
 }
 if(j.rail&&airborne){
  // Quarter turn on, weight both bindings, then unwind on the exit.
  // The head stays down the rail as the legs rotate beneath the torso.
  const balance=smooth(t,.02,j.enter-.04)*(1-smooth(t,j.leave,j.duration-.07))
  const catchLoad=smooth(t,j.enter-.04,j.enter+.09)*(1-smooth(t,j.enter+.09,j.leave))
  const release=smooth(t,j.leave-.13,j.leave)*(1-smooth(t,j.leave,j.leave+.16))
  pose.grind=balance
  pose.onRail=t>=j.enter&&t<=j.leave
  pose.pivot=balance*j.sign*PI/2
  pose.y=j.height(t)
  pose.grade=lerp(lerp(j.grade,j.rail.grade,smooth(t,0,j.enter-.06)),j.landing,smooth(t,j.leave,j.duration))
  pose.tuck=0
  pose.compression=.12*balance+.09*catchLoad-.07*release-.105*extend-.055*reach
 }
 return pose
}

// Cross a genuine groomed boundary. The ungroomed snow must be lower
// beside the trail, even when both the trail and the landing run downhill.
export function crossEdge(x,z,yaw,speed,snow,solid,lane,sequence,side){
 const edge=lane(x,z)>.5?'off':'on'
 const dir=edge==='off'?side:-side
 const X=sin(yaw),Z=cos(yaw)
 const inside=(d,w)=>lane(x+X*d+Z*w,z+Z*d-X*w)>.5
 if(inside(0,dir*3)||!inside(0,-dir*3))return null
 if(snow(x-Z*dir*2,z+X*dir*2)-snow(x+Z*dir*2,z-X*dir*2)<.22)return null
 const j=launch(x,z,yaw,speed,snow,solid,sequence,edge)
 if(!j)return null
 const end=j.duration*speed
 if([-.3,0,1.5].some(d=>inside(end+d,0)!==(edge==='on')))return null
 return {...j,side}
}

// A steep planar pitch can lose many metres with very little air.
// Look for a distinct lip and clearance above the face as well.
export function cliffValue(j){
 if(!j.steep&&(j.drop<5||j.relief<.65||j.peak<1.8))return 0
 return j.peak+.45*min(j.relief,4)+.14*j.drop
}

// A cliff needs a break in slope and enough clearance for the skis.
// Vary only the leg extension, never the rider's speed or heading.
export function* cliffFlights(x,z,yaw,pace,snow,solid,surface=false,impulses=[2,3.5,4.5]){
 if(pace<7)return
 const X=sin(yaw),Z=cos(yaw)
 const bed=(d,w=0)=>snow(x+d*X+w*Z,z+d*Z-w*X)
 const y=bed(0),grade=(bed(-2.5)-y)/2.5,fall=y-bed(4),relief=fall-4*grade
 const speed=surface?pace/Math.hypot(1,grade):pace
 if(speed<5||speed>30||grade<=-.38||grade>1.55)return
 // A sharp lip or the start of a sustained face steeper than 45°.
 // Require a slope change even on steep terrain to avoid repeated hops.
 if(relief<.65&&!(fall>4&&relief>.22))return
 if(abs(bed(0,.18)-bed(0,-.18))>.64||solid(x,z,1)>y+.45)return
 let hard=null,clean=false
 for(const pop of impulses){
  const j={x,z,y,yaw,speed,vy:pop-speed*grade,grade,relief,steep:true,trick:'straight',sign:1}
  const arc=flightPath(j,bed,solid,true,pop,null)
  if(!arc||arc.drop<4||arc.peak<1.35)continue
  if(arc.impact<10.5&&arc.drop<=30){
   clean=true
   yield arc
  }else if(!hard||arc.impact<hard.impact)hard=arc
 }
 // Do not glue the skis to a cliff just because there is no soft landing.
 if(!clean&&hard)yield hard
}

// Look a little to either side of the current line. Only commit to a
// feature after checking the whole flight, then check again at the lip.
export function seekAir(x,z,yaw,speed,snow,solid,sequence,lane,returnSide=0,mountain=false){
 let best=null,score=0
 const offPiste=!returnSide&&(!lane||lane(x,z)<=.5)
 const angles=returnSide?[.14,.18,.21,.24,.28,.32,.38,.45].map(a=>a*returnSide):[0,.08,-.08,.16,-.16]
 if(offPiste)angles.push(.24,-.24,.32,-.32)
 const reach=returnSide?1.85:1.17
 for(const angle of angles){
  const dir=yaw+angle,X=sin(dir),Z=cos(dir),wide=offPiste&&abs(angle)>.16
  for(let d=(returnSide?1.12:.59)*speed;d<reach*speed;d+=.85){
   const u=x+d*X,v=z+d*Z,side=Math.sign(angle)
   const edge=!wide&&lane&&side&&speed>=9&&crossEdge(u,v,dir,speed,snow,solid,lane,sequence,side)
   const jump=edge||(!returnSide&&launch(u,v,dir,speed,snow,solid,sequence,null,0,mountain))
   if(!jump||returnSide&&jump.edge!=='on')continue
   const cliff=cliffValue(jump)
   if(wide&&!cliff)continue
   const value=jump.duration+(edge ? .55 : .18*min(2,jump.relief)+cliff)-1.4*abs(angle)-.02*d
   if(value<=score)continue
   let clear=true
   for(let r=0;r<d;r+=.6){
    const a=x+r*X,b=z+r*Z,h=snow(a,b)
    if(solid(a,b,.8)>h+.45||abs(h-snow(a+.6*X,b+.6*Z))>.75){clear=false;break}
   }
   if(clear){best=jump;score=value}
  }
 }
 return best
}

// Blend the existing turns onto a straight takeoff and back out again.
// All samples use the trip clock, including after a seek or camera change.
const approach=j=>j.cliff?2.45:1.45
const straight=.12 // Seconds of straight travel either side of the flight.
export {approach as airApproach}
function line(j,t,p){
 const weight=smooth(t,-approach(j),-straight)*(1-smooth(t-j.duration,straight,approach(j)))
 p.x=lerp(p.x,j.x+sin(j.yaw)*t*j.speed,weight)
 p.z=lerp(p.z,j.z+cos(j.yaw)*t*j.speed,weight)
 return p
}
export function rideAir(jumps,time,p,track){
 const j=jumps?.find(j=>time>=j.time-approach(j)&&time<=j.time+j.duration+approach(j))
 if(!j)return
 const t=time-j.time,span=approach(j)
 line(j,t,p)
 // The route is piecewise linear. Short samples amplify each vertex
 // into a spike in lateral acceleration. Measure cliff turns over several
 // metres, narrowing to the straight segment at takeoff and touchdown.
 const outside=max(-t,t-j.duration)
 const dt=j.cliff?max(straight,min(.36,outside)):.05
 const a=line(j,t-dt,track(time-dt)),b=line(j,t+dt,track(time+dt))
 const yaw=Math.atan2(b.x-a.x,b.z-a.z)
 const offset=Math.atan2(sin(yaw-p.yaw),cos(yaw-p.yaw))
 if(j.cliff){
  // Follow the wider carve with the skis. Bank into its actual lateral
  // acceleration and release the edges as the line straightens.
  const blend=smooth(t,-span,-span+.5)*(1-smooth(t-j.duration,span-.5,span))
  const lateral=((a.x-2*p.x+b.x)*cos(yaw)-(a.z-2*p.z+b.z)*sin(yaw))/(dt*dt)
  p.yaw+=offset*blend
  p.lean=lerp(p.lean,max(-.78,min(.78,-Math.atan(lateral/gravity))),blend)
 }else p.yaw+=offset*smooth(t,-span,-.25)*(1-smooth(t-j.duration,.25,span))
 p.air=airPose(j,t)
 p.lean*=1-smooth(t,-.85,-.13)*(1-smooth(t-j.duration,.2,1.1))
}

export function planAirs(time,track,height,snow,solid,sequence,glacier=false){
 const jumps=[],cliffs=[],recovery=6
 function fits(j){
  const dt=.05,span=approach(j)
  let last,before
  for(let t=-span;t<j.duration+span;t+=dt){
   const p=track(j.time+t),{x,z}=p
   line(j,t,p)
   if(!p.open||Math.hypot(p.x-x,p.z-z)>(j.cliff?6.5:min(3.8,p.wide+1)))return false
   if(t>0&&t<j.duration){last=before=null;continue}
   const h=height(p.x,p.z)
   if(solid(p.x,p.z,1)>h+.45||abs(height(x,z)-h)>(j.cliff?2:1.3))return false
   if(j.cliff){
    // A longer setup can reach beyond the normal turn width. Check
    // the actual carve for abrupt changes of speed, grade and heading.
    if(last){
     const step=Math.hypot(p.x-last.x,p.z-last.z)
     if(step<.6*dt*j.speed||step>1.4*dt*j.speed||abs(h-last.h)>step*1.1)return false
     if(before&&Math.hypot(p.x-2*last.x+before.x,p.z-2*last.z+before.z)>14*dt*dt)return false
    }
    before=last;last={x:p.x,z:p.z,h}
   }
  }
  return true
 }
 function run(at){
  const p=track(at)
  if(!p.open||p.d<32||p.left<50)return
  const a=track(at-.45),b=track(at+.65)
  const speed=Math.hypot(b.x-a.x,b.z-a.z)/1.1
  if(speed<7||speed>24)return
  return {x:p.x,z:p.z,wide:p.wide,speed,yaw:Math.atan2(b.x-a.x,b.z-a.z)}
 }
 // Screen on the bare survey before computing wind drifts and flight.
 const relief=(x,z,X,Z)=>2.6*height(x,z)-height(x+4*X,z+4*Z)-1.6*height(x-2.5*X,z-2.5*Z)
 // Reserve the best reachable drops before spending their recovery
 // window on an earlier roller. Probe both shoulders of the skier's line.
 for(let at=4;at<time-5;at+=.15){
  const p=run(at)
  if(!p)continue
  const {yaw,speed}=p,X=sin(yaw),Z=cos(yaw)
  for(const w of [0,1.5,-1.5,3,-3,4.5,-4.5,6,-6]){
   const x=p.x+w*Z,z=p.z-w*X
   if(relief(x,z,X,Z)<.3)continue
   for(const angle of [0,.16,-.16,.32,-.32]){
    const j=launch(x,z,yaw+angle,speed,snow,solid,sequence)
    const value=j&&cliffValue(j)
    if(!value)continue
    j.time=at;j.cliff=true
    cliffs.push({j,value:value-.08*abs(w)-abs(angle)})
   }
  }
 }
 const reserved=[]
 for(const {j} of cliffs.sort((a,b)=>b.value-a.value)){
  if(reserved.some(q=>q.time<j.time+j.duration+recovery&&j.time<q.time+q.duration+recovery))continue
  if(fits(j))reserved.push(j)
 }
 reserved.sort((a,b)=>a.time-b.time)
 // Fill the gaps with ordinary bumps in ride order. Keep the same
 // recovery time on either side of every reserved drop.
 let start=4
 for(const cliff of [...reserved,null]){
  const end=cliff?cliff.time-recovery:time-5
  for(let at=start;at<end;at+=.18){
   const p=run(at)
   if(!p)continue
   const {yaw,speed}=p,X=sin(yaw),Z=cos(yaw)
   let best=null,score=0
   for(const w of [0,1.8,-1.8,3,-3]){
    if(abs(w)>p.wide+.1)continue
    const x=p.x+w*Z,z=p.z-w*X
    if(relief(x,z,X,Z)<.16)continue
    const j=launch(x,z,yaw,speed,snow,solid,sequence)
    if(!j||cliff&&at+j.duration>end)continue
    j.time=at
    const value=j.duration+.17*min(j.relief,2)-.04*abs(w)
    if(value>score&&fits(j)){score=value;best=j}
   }
   if(best){
    jumps.push(best)
    sequence++
    at+=best.duration+recovery
   }
  }
  if(cliff){
   jumps.push(styleAir(cliff,sequence++,snow,solid))
   start=cliff.time+cliff.duration+recovery
  }
 }
 return glacier?jumps.map(j=>glacierAir(j,Math.random())):jumps
}
