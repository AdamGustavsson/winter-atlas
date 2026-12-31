// The same pressure, takeoff extension and touchdown drive each rider.
// Offsets are in the skier's own frame in metres, before limb IK. The
// pose is a function of the current sample, including after a camera seek.
import {MathUtils,Quaternion} from 'three'
const {smoothstep:S}=MathUtils
const {abs,max,sin}=Math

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
 // Start swinging the baskets out as the legs extend. The last part
 // follows in the air. Let the leading hand return before a kick ends.
 const carry=j?.airborne?(1-.28*j.extend*j.extend)*(1-j.reach**3)*(1-.28*S(j.sweep||0,0,.4)):.72*drive
 const pole=carry*Math.sqrt(free)
 const flight=free*(j?.tuck||0)
 const layout=free*(j?.layout||0)
 const reach=free*(j?.reach||0)
 const t=j?.after??-1
 // Deep compression and skidding across the slope can bring the
 // uphill knee level with the glove, especially on a checked landing.
 const slide=S(abs(r.slip||0),.25,.78)*(t>=0?S(t,0,.08):1)
 const guard=j?.airborne?0:free*max(S((j?.sink||0)+(j?.hands||0),0,.4),slide)
 // Let the legs take the first shock. The extra shoulder motion follows
 // with a softer onset and a different time to maximum flexion.
 const hit=free*S(j?.impact||0,1.5,6)
 const catchAt=bib===14?.115:bib===27?.21:.162
 const force=hit*S(t,.014,catchAt)*(1-S(t,catchAt,catchAt+.255))
 const spring=hit*S(t,catchAt,catchAt+.19)*(1-S(t,catchAt+.19,.72))
 // Sweep through the inversion instead of holding both wrists still.
 const arc=sin(abs(j?.flip||0))
 if(bib===14){
  // Manon keeps her hands downhill and drives both fists through the
  // lip. She folds early, then returns the hands over the shovels.
  return {
   free,guard,pole,sink:.022*ski+.026*load+.017*force,
   bend:.11*ski+.09*load+.10*flight+.08*layout+.065*force,
   roll:0,chin:-.045*load-.07*layout+.058*reach,
   wide:-.054*ski-.065*load-.089*pop-.052*flight-.087*reach-.065*force,
   high:.032*ski+.041*load-.041*pop+.085*flight-.065*reach+.046*spring,
   forward:.076*ski+.078*load+.139*pop+.061*flight+.098*reach+.087*force,
   split:0,lead:0,layout,span:.146,raise:-.12+.089*arc,drive:.44-.063*arc
  }
 }
 if(bib===27){
  // Albin swings from behind his hips into a high V. Keep the arms
  // wide through the catch, lifting again as the legs rebound.
  const swing=j?.airborne?1-S(j.extend,.64,1):0
  return {
   free,guard,pole,sink:.025*load+.027*force-.018*spring,
   bend:-.067*ski+.035*load-.15*layout-.044*pop-.10*spring,
   roll:0,chin:.045*ski+.08*pop+.088*layout,
   wide:.068*ski+.11*load+.142*pop+.092*flight+.11*reach+.126*force+.067*spring,
   high:.024*ski-.034*load+(.027+.157*swing)*pop+.047*flight+.088*reach+.153*spring,
   forward:-.046*ski-.118*load-.056*pop-.073*flight-.07*force,
   split:0,lead:0,layout,span:.366+.057*arc,raise:.354-.087*arc,drive:.082+.065*arc
  }
 }
 // Wyatt leads with his left fist, checks the opposite shoulder over
 // the binding, then sweeps the trailing hand back through to recover.
 const punch=.31*ski+.5*load+.88*pop+.58*flight+layout+.75*reach-.74*force+.5*spring
 return {
  free,guard,pole,sink:.027*load+.036*force,
  bend:.042*ski+.098*load-.07*layout+.154*force,
  roll:.133*punch,chin:-.07*load+.06*layout-.065*force,
  wide:.029*ski+.045*load+.039*pop+.052*force,
  high:-.018*ski-.041*load+.033*pop-.058*force+.076*spring,
  forward:.034*ski+.056*reach+.062*force,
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
 if(along<=.25)return
 const out=side.clone().addScaledVector(sleeve,-side.dot(sleeve))
 out.multiplyScalar(k/max(.5,out.length()))
 const swing=Math.min(.695,.77*along+pole.dot(out))
 if(swing<=0)return
 const prior=pole.clone()
 pole.addScaledVector(out,-swing*style.pole*S(along,.25,.85)).normalize()
 // Carry the glove with the handle, including when a near-horizontal
 // shaft would make the roll about the wrist ambiguous.
 fore.applyQuaternion(pivot.setFromUnitVectors(prior,pole))
}
