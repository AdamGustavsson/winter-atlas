// Wheel centres measured along the rope, in metres. Drawing, motion and
// sound share the same six contacts and the same closed-loop clock.
export const wheelCount=6
export const wheelOffset=i=>(i-(wheelCount-1)/2)*.435
export const ropePhase=(lift,time)=>time/(lift.route/lift.speed)+lift.id%963/963

export function chairTowers(lift){
 return lift.pts.slice(1,-1).map((p,i)=>{
  // The eased guides at both stations insert extra spans, so the survey
  // index alone isn't the index of the incoming span.
  const metres=lift.spans.find(s=>s.b===p).end
  const lanes=[1,-1].map(side=>({
   id:lift.id+'/'+i+'/'+side,side,
   distance:side>0?metres:lift.length-metres,
   point:lift.point(metres,side*lift.gauge)
  }))
  return {metres,lanes}
 })
}

// Both sides circulate at the same speed. The time between two grips
// includes the slow station turns and the rounded whole number of chairs.
export function passage(lift,lane,time){
 const spacing=lift.route/lift.count
 const fraction=ropePhase(lift,time)*lift.count-lane.distance/spacing
 const number=Math.round(fraction)
 return {number,age:(fraction-number)*spacing/lift.speed}
}

const jaw=.111
export const leadTime=speed=>1+(wheelOffset(wheelCount-1)+jaw)/speed

// Assemble one uninterrupted Web Audio buffer per pass. The original metal
// attacks keep their pitch at different lift and playback speeds. Only
// contact times move. A light reflection follows the direct sound.
export function wheelTrain(sheet,hz,speed,seed){
 const center=leadTime(speed)
 const out=new Float32Array(Math.ceil(2*center*hz))
 function lay(start,duration,at,level){
  const first=Math.round(start*hz),i=Math.round(at*hz)
  const n=Math.min(Math.round(duration*hz),out.length-i,sheet.length-first)
  for(let k=0;k<n;k++)out[i+k]+=sheet[first+k]*level
 }
 lay(0,1,.021,.86)
 for(let j=0;j<wheelCount;j++){
  const k=(seed+j)%12
  const contact=center+wheelOffset(j)/speed
  // The two edges of the shoe press into and come off a lined wheel.
  // Keep the cadence, with slightly different loading on each rocker.
  const level=[.86,.99,.91,1,.97,.89][j]
  lay(1+.2*k,.1,contact-jaw/speed-.011,level)
  lay(1.1+.2*k,.1,contact+jaw/speed-.011,level)
 }
 const tail=seed%3===0?4.4:3.4
 const length=.67+(seed%5)*.081
 const at=Math.round((2*center-1)*hz)
 lay(tail,length,at/hz,.59+.075*(seed%4))
 for(let i=at+Math.round(hz*(length-.23));i<out.length;i++){
  out[i]*=Math.max(0,(length-(i-at)/hz)/.23)
 }
 const delay=Math.round(hz*(.053+.008*(seed%5)))
 let bounce=0
 for(let i=delay;i<out.length;i++){
  bounce+=.31*(out[i-delay]-bounce)
  out[i]+=.15*bounce
 }
 return out
}
