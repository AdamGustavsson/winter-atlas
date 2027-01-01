// The same pressure, takeoff extension and touchdown drive each rider.
// Offsets are in the skier's own frame in metres, before limb IK. The
// pose is a function of the current sample, including after a camera seek.
import {MathUtils,Quaternion} from 'three'
const {smoothstep:S}=MathUtils
const {abs,max,sin}=Math

// Let the legs soften just before contact, then meet the damped
// compression from airPose. Keep its impact scale and unloading tail.
// The correction is confined to the body, above the planted boots.
function absorption(j,t){
 if(t<=-.034||t>=.21||j?.sink==null||!j.impact||j.grind)return 0
 const depth=(.48+.52*S(j.impact,2,8))*S(t,-.034,.14)
 return .26*(depth-j.sink)*(1-S(t,.105,.21))
}

export function competitorMotion(r,j,moving,ready,tuck,stroke,fall){
 const bib=r.look.bib
 // Hand the full pose back to the grip solver before a glove closes.
 // Ease away before the wall, on a pole stroke or during a fall.
 const room=r.wall?S(r.wall.distance,.85,1.58):1
 const caught=max(abs(j?.grab||0),abs(j?.kick||0))
 const free=room*(1-S(caught,0,.8))*(1-(stroke?.power||0))*(1-(fall?.weight||0))
 if(!free)return null
 const ski=free*moving*(1-ready)*(1-tuck)*(1-(r.skid||0))
 const load=free*max(r.load||0,j?.load||0)
 const drive=max(r.pop||0,j?.extend||0),pop=free*drive
 // Start swinging the baskets out as the legs extend, keeping some of
 // that clearance through contact. Start a passive release with just
 // the cuff clearance used on landing, then let the baskets follow.
 const t=j?.after??-1
 const carry=j?.airborne?(1-.18*j.extend*j.extend)*(1-.74*j.reach**3)*(1-.28*S(j.sweep||0,0,.4)):
  max(.82*drive,t>=0?.26*(1-S(t,0,.17)):0)
 const pole=carry*Math.sqrt(free)*(j?.passive?.26+.74*ready:1)
 // On steep lips the wide swings cross the uphill bank. Lift both
 // baskets until clear. Manon's narrower, forward swing stays inside.
 const flick=bib!==14&&r.pop==null&&j?.extend?
  free*S(j.grade||0,.36,.52)*(j.airborne?S(j.extend,0,.32):j.extend):0
 const flight=free*(j?.tuck||0)
 const layout=free*(j?.layout||0)
 const reach=free*(j?.reach||0)
 // Deep compression and skidding across the slope can bring the
 // uphill knee level with the glove, especially on a checked landing.
 const slide=S(abs(r.slip||0),.25,.78)*(t>=0?S(t,0,.08):1)
 const guard=j?.airborne?0:free*max(S((j?.sink||0)+(j?.hands||0),0,.4),slide)
 // In a guided takeoff the tail is still driving as the tip goes
 // over the lip. Stand up towards the departure tangent. In a check,
 // keep the chest on the landing line as the feet come across it.
 const hit=free*S(j?.impact||0,1.5,6)
 const ramp=r.pop==null&&j?free*(.53*j.load+j.extend):0
 const land=hit*S(t,-.08,.04)*(1-S(t,.2,r.pop==null?.36:.85))
 const lift=j?.grade==null||r.pop||j.grind?0:ramp+(.25+.26*slide)*land
 // The wrists start moving before the shoulders rise. On landing
 // their forward momentum carries them beyond the first leg flex.
 const rise=pop*(j?.airborne?S(j.extend,.27,1):1)
 const lag=r.pop==null?rise*(1-S(j?.grade||0,.13,.53)):0
 const through=hit*S(t,0,.117)*(1-S(t,.117,.26))
 const sink=free*absorption(j,t)-.031*load+.026*rise
 const hinge=.075*rise-.06*load
 const hands=.057*load-.07*rise+.047*through
 // Delay each rider's catch independently. Give the manual balance
 // correction priority when the player checks hard across the slope.
 const steer=S(max(r.skid||0,abs(r.slip||0)),.08,.72)*S(t,.01,.17)
 const weight=hit*(1-.82*steer)
 const catchAt=bib===14?.142:bib===27?.225:.25
 const force=weight*S(t,.035,catchAt)*(1-S(t,catchAt,catchAt+.255))
 const spring=hit*(1-.35*steer)*S(t,catchAt,catchAt+.19)*(1-S(t,catchAt+.19,.72))
 const check=weight*(j?.sign||1)*S(t,.055,.23)*(1-S(t,.23,.49))
 // Sweep through the inversion instead of holding both wrists still.
 const arc=sin(abs(j?.flip||0))
 if(bib===14){
  // Manon keeps her hands downhill and drives both fists through the
  // lip. The leading glove dips and drives past the other on landing.
  return {
   free,guard,pole,flick,lag,lift,sink:sink+.022*ski+.026*load+.017*force,
   bend:hinge+.11*ski+.09*load+.10*flight+.08*layout+.065*force,
   roll:-.063*check,chin:-.045*load-.07*layout+.058*reach,
   wide:-.054*ski-.065*load-.089*pop-.052*flight-.087*reach-.065*force,
   high:hands+.032*ski+.041*load-.041*pop+.085*flight-.065*reach+.046*spring,
   forward:.07*through+.076*ski+.078*load+.139*pop+.061*flight+.098*reach+.087*force,
   split:-.045*check,lead:.099*check,layout,span:.146,raise:-.12+.089*arc,drive:.44-.063*arc
  }
 }
 if(bib===27){
  // Albin swings from behind his hips into a high V. Keep the arms
  // wide through the catch, one elbow high as the legs rebound.
  // On a steep departure keep the wrists low until the baskets clear.
  const swing=j?.airborne?1-S(j.extend,.64,1):0
  return {
   free,guard,pole,flick,lag,lift,sink:sink+.025*load+.027*force-.018*spring,
   bend:hinge-.067*ski+.035*load-.15*layout-.044*pop-.10*spring,
   roll:.083*check,chin:.045*ski+.08*pop+.088*layout,
   wide:.068*ski+.11*load+.142*pop+.092*flight+.11*reach+.126*force+.067*spring,
   high:hands+.087*lag+.024*ski-.034*load+(.027+.157*swing)*pop+.047*flight+.088*reach+.153*spring,
   forward:.07*through-.046*ski-.118*load-.056*pop-.073*flight-.07*force,
   split:.12*check,lead:-.067*check,layout,span:.366+.057*arc,raise:.354-.087*arc,drive:.082+.065*arc
  }
 }
 // Wyatt's left fist stays high through first contact. The opposite
 // shoulder comes through as the hips settle between the bindings.
 const trail=t<0||!j?.impact||j.sink==null||j.grind?reach:free*(1-S(t,.094,.267))*(1-.66*steer)
 const punch=.31*ski+.5*load+.88*pop+.58*flight+layout+.75*trail-.65*force+.46*spring
 return {
  free,guard,pole,flick,lag,lift,sink:sink+.027*load+.036*force,
  bend:hinge+.042*ski+.098*load-.07*layout+.154*force,
  roll:.133*punch,chin:-.07*load+.06*layout-.065*force,
  wide:.029*ski+.045*load+.039*pop+.052*force,
  high:hands+.058*through-.018*ski-.041*load+.033*pop-.058*force+.076*spring,
  forward:.134*through+.034*ski+.056*reach+.062*force,
  split:.145*punch,lead:.093*punch,layout,span:.329,raise:.145+.067*arc,drive:.03-.052*arc
 }
}

// A fixed wrist target relative to a moving shoulder defines the open
// layout. Keep the two pole baskets clear of the skis on inversion.
export function competitorGrip(style,grip,shoulder,side,up,ahead,k){
 const {wide,high,forward,split,lead,layout,span,raise,drive}=style
 grip.addScaledVector(side,k*wide).addScaledVector(up,high+k*split).addScaledVector(ahead,forward+k*lead)
 if(layout){
  const wrist=shoulder.clone().addScaledVector(side,k*span)
   .addScaledVector(up,raise+1.32*k*split).addScaledVector(ahead,drive+2.55*k*lead)
  grip.lerp(wrist,layout)
 }
}

// Pivot the pole about the solved grip. Test the direction toward
// the sleeve a quarter of the way from the cuff to the elbow.
// Always go around its outside so a passing wrist cannot swap sides.
const pivot=new Quaternion()
export function competitorPole(style,grip,wrist,elbow,pole,side,k,fore){
 if(!style.pole)return
 const sleeve=elbow.clone().lerp(wrist,.75).sub(grip).normalize()
 const along=-pole.dot(sleeve)
 if(along<=.25&&!style.flick&&!style.lag)return
 const prior=pole.clone()
 if(along>.25){
  const out=side.clone().addScaledVector(sleeve,-side.dot(sleeve))
  out.multiplyScalar(k/max(.5,out.length()))
  const swing=Math.min(.695,.77*along+pole.dot(out))
  if(swing>0)pole.addScaledVector(out,-swing*style.pole*S(along,.25,.85)).normalize()
 }
 // In a flatter push the grip accelerates upwards. Keep the basket
 // trailing instead of letting the shaft whip through to vertical.
 if(style.lag&&pole.y>.28){
  const y=pole.y-.78*style.lag*(pole.y-.28)
  pole.y=0
  pole.setLength(Math.sqrt(1-y*y)).y=y
 }
 if(style.flick){
  pole.y-=.47*style.flick
  pole.normalize()
 }
 // Carry the glove with the handle, including when a near-horizontal
 // shaft would make the roll about the wrist ambiguous.
 fore.applyQuaternion(pivot.setFromUnitVectors(prior,pole))
}
