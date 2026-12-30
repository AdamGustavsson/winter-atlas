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
   tuck:tuckHeld*(1-ready),release:unweight*(1-ready),
   // Transient displacements are in metres. Heavy pack contents lag a
   // roll and spring up as the skier drops onto a loaded landing.
   sway:.026*(lean-rack)+.01*upper,
   bob:.026*(strain-absorb)+.015*((r.air?.sink||0)-(r.air?.fold||0)),
   trail:.15*turn+.065*(slide-slip)
  }
 }
}
