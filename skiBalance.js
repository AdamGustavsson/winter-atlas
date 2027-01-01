// One set per skier. Follow a linearly changing input with the exact
// critically damped solution x'' + 2 w x' + w² x = w² target. This keeps
// the same timing on a phone and a fast display, even through a long frame.
function spring(w){
 let x=0,v=0,previous=0
 return (target,dt,cut)=>{
  if(cut){
   x=previous=target;v=0
  }else if(dt>0){
   const speed=(target-previous)/dt,lag=2*speed/w
   const a=x-previous+lag,b=v-speed+w*a,decay=Math.exp(-w*dt)
   x=target-lag+decay*(a+b*dt)
   v=speed+decay*(v-speed-w*b*dt)
   previous=target
  }
  return x
 }
}

// Time the catch from the actual snow intersection. Unlike a spring
// started on the first rendered contact frame, this also works when a
// replay seeks into the middle of absorption. Both ends are at rest.
function pulse(t,start,peak,finish){
 const u=t<peak?(t-start)/(peak-start):(finish-t)/(finish-peak)
 return u<=0?0:u*u*(3-2*u)
}

// Shared by the articulated body and the skier's eye. Absolute timing
// also makes scrubbed and low frame rate collisions reproducible.
export function fallMotion({time:t,sign,hard,severity,scrape=0,rise=1.16,duration=2.25}){
 const ease=(a,b)=>{
  const u=Math.max(0,Math.min(1,(t-a)/(b-a)))
  return u*u*(3-2*u)
 }
 // A fast diagonal deflection carries the hip sideways. The low hand
 // meets the snow earlier, taking some of the bounce out of the fall.
 const seat=.555+.11*(.77-severity)-.028*scrape
 const catchAt=seat-.045-.035*scrape
 const push=duration-rise
 const recovery=hard?(t-rise)/push:-1
 const hit=(.55+.45*severity)*pulse(t,0,.103,hard?.39:.34)
 const weight=hard?ease(0,.165)*(1-ease(rise+.45*push,duration)):pulse(t,0,.16,.6)
 const down=hard?ease(.119,seat)*(1-ease(rise-.01,rise+.55*push)):0
 const plant=hard?ease(.23-.04*scrape,catchAt)*(1-ease(rise+.12*push,rise+.625*push)):0
 const brace=hard?pulse(t,rise-.03,rise+.44*push,duration-.01):pulse(t,.09,.26,.56)
 const bounce=hard?severity*(1-.38*scrape)*pulse(t,seat-.03,seat+.075,seat+.235):0
 const skid=hard?ease(seat-.095,rise+.03)*(1-ease(rise+.08,rise+.55*push)):0
 return {
  sign,hit,weight,down,plant,brace,bounce,skid,recovery,
  drop:.24*weight+.08*hit+.88*down+.35*brace-.066*bounce,
  lateral:sign*(.09*weight+.13*hit+.91*down-.098*brace),
  back:.057*hit+.25*down-.082*brace,
  roll:sign*(.12*weight+.17*hit+.69*down-.078*brace)
 }
}

function landingResponse(jump){
 if(jump?.after==null||jump.after>=.78||jump.grind||jump.onRail)return null
 const t=jump.after
 const reach=t<0?jump.reach:1
 if(!reach)return null
 const force=Math.min(1,.32+.1*(jump.impact||0))
 const side=jump.sign||1
 // The leading foot reaches for the snow. The second knee gives,
 // then the pelvis comes back over centre. Keep the boots staggered
 // until both edges have accepted the load.
 const brace=t<0?reach*reach*(3-2*reach):pulse(t,-1,0,.54)
 const catchLeg=force*pulse(t,0,.092,.31)
 const trunk=force*pulse(t,.036,.166,.39)
 const rebound=force*pulse(t,.21,.375,.72)
 const reset=force*pulse(t,.34,.52,.78)
 // On a sideways ski the upper body keeps moving past the bindings.
 // Windmill the trailing arm as the edge releases, then centre the hips.
 const tip=(jump.strain||0)*Math.sign(jump.error||0)
 const over=tip*pulse(t,0,.205,.48),recover=tip*pulse(t,.18,.39,.69)
 return {
  side,brace,
  lead:side*(.064*brace-.016*catchLeg+.025*rebound),
  width:.023*brace+.008*catchLeg,
  shift:side*(-.019*brace+.062*catchLeg-.034*rebound-.043*over+.028*recover),
  tilt:side*(-.098*brace-.18*catchLeg+.132*trunk),
  roll:side*(.084*brace-.225*trunk+.128*rebound-.15*over+.12*recover),
  yaw:side*(.074*brace-.186*trunk+.109*rebound),
  sway:side*(-.106*catchLeg+.132*trunk-.056*rebound-.12*over+.074*recover),
  chin:.078*trunk-.039*rebound,
  // The wrist on the leading side checks first. Opposite arm
  // continues out, then drives forward to recover the next turn.
  near:force*pulse(t,.034,.145,.372)+.67*over-.63*recover,
  far:force*pulse(t,.096,.244,.453)-.74*over+.54*recover,
  rebound,reset
 }
}

export function skiBalance(){
 // Boots tip first. The shoulder girdle, then the pack and loose hair
 // follow the mass transfer. Keep the snow contact itself instantaneous.
 const knees=spring(29),shoulders=spring(17),pack=spring(12),braid=spring(8)
 const check=spring(19),settle=spring(12),fold=spring(21),release=spring(28)
 return (r,dt,cut,moving,ready,flex,switching,tuck)=>{
  const lean=r.lean,slip=r.slip??0,brake=r.skid||0
  const drive=moving*(1-ready),edge=(r.edge??0)*drive*(1-brake)
  // Pressure already includes curvature for manual runs. Use the
  // sampled piston movement from the route when playing a guided run.
  const strain=drive*(r.pressure==null?flex:.77*(r.pressure-1)+.23*flex)
  const absorb=knees(strain,dt,cut)
  const upper=shoulders(lean,dt,cut)
  const rack=pack(lean,dt,cut)
  const turn=braid(lean,dt,cut)
  const slide=check(slip,dt,cut)
  const brace=settle(brake,dt,cut)
  const tuckHeld=fold(tuck,dt,cut)
  const unweight=release(switching,dt,cut)
  return {
   // When the turn reverses the knees have already rolled in, while
   // the head and shoulders are still over the previous outside leg.
   tip:-.16*edge-.14*lean*drive*(1-brake),
   upper,slide,brace,absorb,
   landing:r.pop!=null?landingResponse(r.air):null,
   fall:r.crash?fallMotion(r.crash):null,
   tuck:tuckHeld*(1-ready),release:unweight*(1-ready),
   // Transient displacements are in metres. Heavy pack contents lag a
   // roll and spring up as the skier drops onto a loaded landing.
   sway:.026*(lean-rack)+.01*upper,
   bob:.026*(strain-absorb)+.015*((r.air?.sink||0)-(r.air?.fold||0)),
   trail:.15*turn+.065*(slide-slip)
  }
 }
}
