import {Vector3,MathUtils} from 'three'
const {sin,cos,hypot,sqrt,min,max,atan2,acos,PI}=Math
const {lerp:L,clamp,smoothstep:S}=MathUtils
const up=new Vector3(0,1,0),length=1.48
const cycle=t=>t-Math.floor(t)
const radians=PI/180
const softMax=(a,b)=>(a+b+hypot(a-b,.012))*.5

// One period spans both ski pushes. Rows describe fraction of cycle,
// upper-arm swing from hanging, elbow flexion, lateral elbow clearance,
// wrist offset from the shoulder and free pole angle from vertical.
// The timing of the back swing differs from the kick. At release, the
// tip follows the strap even while the arm is returning past the thigh.
const diagonal=[
 [0,47,94,.057,.032,25],
 [.09,25,103,.063,.048,34],
 [.19,-14,98,.066,.059,48],
 [.30,-44,58,.059,.069,60],
 [.39,-57,25,.048,.067,70],
 [.50,-66,12,.041,.046,84],
 [.57,-62,19,.041,.047,100],
 [.69,-37,38,.061,.067,109],
 [.79,-5,59,.071,.074,95],
 [.91,35,85,.068,.054,48]
]
// V1 skating. Both poles engage on the leading ski. The higher hand
// stacks over its grip, the other hand reaches forward and further out.
const skate=[
 [0,44,104,.133,.043,20],
 [.09,24,109,.124,.065,35],
 [.19,-12,94,.107,.079,47],
 [.30,-44,54,.077,.082,62],
 [.44,-56,19,.046,.069,80],
 [.57,-52,18,.047,.061,93],
 [.69,-28,41,.067,.086,94],
 [.79,4,70,.09,.081,77],
 [.91,34,101,.125,.054,41]
]
// Double poling. The trunk loads the poles before the elbows open.
const double=[
 [0,52,102,.132,.016,17],
 [.10,35,110,.139,.028,30],
 [.19,6,104,.118,.049,47],
 [.29,-32,69,.079,.069,57],
 [.40,-55,25,.053,.077,72],
 [.50,-61,13,.041,.059,84],
 [.59,-51,23,.046,.064,93],
 [.72,-12,56,.077,.083,89],
 [.84,24,90,.109,.051,60],
 [.94,46,99,.13,.025,30]
]
const glide=[-27,89,.07,.041,81]
const tuckPose=[-24,111,.046,.023,96]
function interpolate(rows,t){
 const i=rows.findLastIndex(r=>r[0]<=t),n=rows.length
 const a=rows[(i+n-1)%n],b=rows[i],c=rows[(i+1)%n],d=rows[(i+2)%n]
 const span=cycle(c[0]-b[0]),f=(t-b[0])/span
 const left=span/cycle(c[0]-a[0]),right=span/cycle(d[0]-b[0])
 return glide.map((_,j)=>{
  const k=j+1
  return L(b[k],c[k],f*f*(3-2*f))+f*(1-f)*((1-f)*left*(c[k]-a[k])-f*right*(d[k]-b[k]))
 })
}
export function stroke(part,beat,step,effort,skating,poling,shoulder,ground,plant,tuck){
 const {pole,s}=part
 const phase=cycle(beat*.5),single=cycle(phase+(s<0?.5:0)),classic=1-skating-poling
 const a=interpolate(diagonal,single),b=interpolate(skate,phase),c=interpolate(double,phase)
 // The lead arm is high at the plant, never cranked out at the elbow.
 const high=(1-S(Math.min(phase,1-phase),.015,.29))*s
 b[0]-=high*10;b[1]-=high*5;b[3]+=high*.031
 const [swing,fold,spread,gripOffset,angle]=glide.map((g,i)=>L(L(g,tuckPose[i],tuck),a[i]*classic+b[i]*skating+c[i]*poling,effort))
 let alpha=swing*radians,beta=fold*radians
 // As the arm passes the hip, clear the actual outward-moving thigh.
 // Resolve sideways reach first so both segments retain their length.
 const hip=part.hip.position,knee=part.knee.position
 const gap=s*(shoulder.x-hip.x),out=softMax(0,s*(knee.x-hip.x))
 const drop=.328*cos(alpha)+.318*cos(alpha+beta)
 const pass=S(hip.y-shoulder.y+drop,-.30,.04)
 const wide=L(spread,min(.155,softMax(spread,.18+tuck*(.012+out*.6)-gap)),max(pass,tuck))
 const clearance=L(.141+.72*out,.172+.84*out,pass)
 const wrist=min(wide+.235,softMax(gripOffset,clearance-gap))
 const upper=sqrt(.328**2-wide**2),lower=sqrt(.318**2-(wide-wrist)**2)
 const z=upper*sin(alpha)+lower*sin(alpha+beta),y=-upper*cos(alpha)-lower*cos(alpha+beta)
 const hand=pole.position.set(shoulder.x+s*wrist,shoulder.y+y,shoulder.z+z)
 // Fix a planted tip on the trail. Intersect the shaft circle with the
 // arm's reach annulus in the plane of the wrist. The near limit keeps
 // the glove clear of the face and the far one keeps the elbow soft.
 const at=skating+poling
 const back=step*2
 const catchTime=at>.5?phase:single
 const grip=cycle(catchTime+.085)
 const tip=plant((catchTime>.82?catchTime-1:catchTime)*back+L(.125,.112,at),s*(.38+.18*skating))
 const planted=S(grip,0,.085)*(1-S(grip,.329,.451))*S(effort,.55,1)*S(max(classic,at),.5,.87)
 if(planted>0){
  const Y=shoulder.y-tip.y,Z=shoulder.z-tip.z,D=hypot(Y,Z)
  const radius=sqrt(length**2-(hand.x-tip.x)**2)
  const armCircle=bend=>acos(clamp((D*D+radius**2-upper**2-lower**2-2*upper*lower*cos(bend))/(2*D*radius),-1,1))
  const axis=atan2(Z,Y),wish=atan2(hand.z-tip.z,hand.y-tip.y)
  const tilt=clamp(wish,axis+armCircle(2.12),axis+armCircle(.21))
  const drop=Y-radius*cos(tilt),reach=radius*sin(tilt)-Z
  const flex=acos(clamp((drop**2+reach**2-upper**2-lower**2)/(2*upper*lower),-1,1))
  const target=atan2(reach,drop)-atan2(lower*sin(flex),upper+lower*cos(flex))
  beta=L(beta,flex,planted);alpha=L(alpha,target,planted)
 }
 const elbow=part.elbow.position.set(shoulder.x+s*wide,shoulder.y-upper*cos(alpha),shoulder.z+upper*sin(alpha))
 hand.set(shoulder.x+s*wrist,elbow.y-lower*cos(alpha+beta),elbow.z+lower*sin(alpha+beta))
 part.arm.align(shoulder,elbow);part.forearm.align(elbow,hand)
 // The return follows the glove, with the basket rising behind the hip.
 // Limit the angle against the snow, preserving the rigid shaft length.
 // On recovery, swing the basket outside the knee of the pushing ski.
 const basket=L(softMax(s*hand.x+.087+.075*skating,s*knee.x+.17+.195*skating),s*hand.x+.055,tuck)
 const dx=clamp(L(s*basket,tip.x,planted)-hand.x,-.72,.72)
 const reach=sqrt(length*length-dx*dx)
 let tilt=L(angle*radians,atan2(max(.02,hand.z-tip.z),max(.01,hand.y-tip.y)),planted)
 for(let i=0;i<4;i++){
  tip.set(hand.x+dx,hand.y-reach*cos(tilt),hand.z-reach*sin(tilt))
  // Keep the recovering basket clear until the instant of the catch.
  const free=cycle(catchTime+.15)
  const floor=ground(tip.x,tip.z)+.119*effort*(1-S(free,.023,.15))+.082*effort*S(free,.408,.54)
  if(tip.y>=floor-.0001)break
  tilt=acos(clamp((hand.y-floor)/reach,-1,1))
 }
 pole.quaternion.setFromUnitVectors(up,hand.clone().sub(tip).normalize())
 return tip
}
