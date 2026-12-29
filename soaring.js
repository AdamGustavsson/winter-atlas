import {MathUtils} from 'three'
const {clamp,smoothstep:S,lerp:L}=MathUtils
const {sin,cos,hypot,sqrt,min,max,exp}=Math
// Illustrative clear winter afternoon. Metres, seconds, kelvin. The same
// terrain and clock give the same air to both wings on every restart.
// Point sources are hypothetical breaks in the snow cover, not pilot cues.
const rock=[
 [-1750,-4480],[-1920,-4010],[-1420,-3720],[-660,-3510],
 [6000,-6110],[5460,-5900],[4960,-5430],[4640,-4720]
]
function slope(h,x,z){
 return [(h(x+50,z)-h(x-50,z))/100,(h(x,z+50)-h(x,z-50))/100]
}
function wind(y,t){
 const high=S(y,1050,3150)
 return [L(.24,-1.05,high)+.23*sin(.059*t),L(-.56,-2.36,high)+.19*cos(.081*t)]
}
// A rising dry parcel cools by 9.8 K/km in an assumed 7 K/km environment.
// Entrainment dilutes the anomaly, then a stable layer caps the plume.
export function parcelLift(height,heat){
 const surplus=heat*exp(-height/850)-.0028*height
 const mixingLength=min(65,height*.68)
 return sqrt(2*9.81*mixingLength*max(0,surplus)/266)
}
export function mountainAir(h){
 const sources=new Map()
 function source(x,z){
  const key=x+':'+z
  if(!sources.has(key)){
   const [sx,sz]=slope(h,x,z)
   const sun=clamp((.55-.24*sx-.8*sz)/hypot(1,sx,sz),0,1)
   const y=h(x,z)
   const exposure=S(y,1150,1720)*(1-S(y,2600,3200))
   sources.set(key,{x,z,y,heat:3.25*sun*exposure,phase:x*.37+z*.13})
  }
  return sources.get(key)
 }
 return function sample(at,t,yaw=0){
  const {x,y,z}=at,gap=max(0,y-h(x,z))
  const [u,v]=wind(y,t),[sx,sz]=slope(h,x,z)
  const shear=.42+.58*S(gap,0,85)
  const wx=u*shear,wz=v*shear
  // Project wind onto the smoothed slope. Downflow and gusts in the
  // lee, weakening with clearance. Do not copy individual snow bumps.
  const flow=(wx*sx+wz*sz)/hypot(1,sx,sz)
  const ridge=flow*exp(-gap/170)
  const ripple=sin(.095*x+.043*z-.7*t)*cos(.083*z+.51*t)
  const gust=(.055+.42*max(0,-ridge))*ripple
  let thermal=0,gradient=0
  function plume(a,b){
   if((x-a)**2+(z-b)**2>700**2)return
   const p=source(a,b),rise=y-p.y
   if(rise<=0||rise>=900||!p.heat)return
   const w=parcelLift(rise,p.heat)
   if(!w)return
   // Successive pulses rise and drift downwind. Wider, weaker tops
   // and compensating subsidence around the rising core.
   const age=rise/3,phase=p.phase+(t-age)*.046
   const radius=29+.102*rise
   const X=(x-a-u*age*.77-6*sin(phase))/radius
   const Z=(z-b-v*age*.77-5*cos(phase))/radius
   const q=X*X+Z*Z
   if(q>12)return
   const scale=w*(.83+.17*sin(phase))*(1-S(y,2580,3070))*exp(-q)
   thermal+=scale*(1-q)
   // Difference across the wing. A rising left tip rolls the pilot right.
   gradient+=scale*2*(q-2)*(X*cos(yaw)-Z*sin(yaw))/radius
  }
  for(const [a,b] of rock)plume(a,b)
  // Scattered sun-facing outcrops beyond the named ridges.
  const i=Math.round(x/720),j=Math.round(z/720)
  for(let m=i-1;m<=i+1;m++)for(let n=j-1;n<=j+1;n++){
   const a=m*720+111*sin(n*1.7),b=n*720+92*cos(m*3.1)
   if(!rock.some(([rx,rz])=>(rx-a)**2+(rz-b)**2<270**2))plume(a,b)
  }
  const fade=S(gap,0,7)
  return {x:wx,z:wz,vertical:(ridge+thermal+gust)*fade,
   roll:clamp(.65*gradient+.045*gust,-.105,.105)*fade,thermal,ridge}
 }
}
// Sample the field at 10 Hz on the fixed 120 Hz physics clock. A short
// lag represents the wing responding to a change in vertical air speed.
export function wingAir(h,start){
 const weather=mountainAir(h)
 let tick=0,sample,current
 return (at,yaw)=>{
  if(tick%12===0)sample=weather(at,start+tick/120,yaw)
  tick++
  if(!current)current={...sample}
  for(const k of ['x','z','vertical','roll'])current[k]+= .021*(sample[k]-current[k])
  return current
 }
}

// A variometer is silent in ordinary descent. Shorter, higher pulses
// indicate stronger climb. Route through the existing volume and mute bus.
export function climbTone(ctx,bus){
 let next=0
 return function update(rate){
  const now=ctx.currentTime
  if(!(rate>.15)){next=0;return}
  if(now<next)return
  const strength=S(rate,.15,3.8)
  const period=L(.54,.135,strength),length=period*.44
  const tone=ctx.createOscillator(),level=ctx.createGain()
  tone.frequency.value=L(650,1420,strength)
  tone.connect(level);level.connect(bus)
  level.gain.setValueAtTime(0,now)
  level.gain.linearRampToValueAtTime(.043,now+.009)
  level.gain.linearRampToValueAtTime(.034,now+length*.75)
  level.gain.linearRampToValueAtTime(0,now+length)
  tone.start(now);tone.stop(now+length+.002)
  next=now+period
 }
}
