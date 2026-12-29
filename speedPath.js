import * as T from 'three'
import {v} from './rescueModel.js'

const {sin,cos,atan2,hypot,max,min,atan}=Math
const {smoothstep:S,lerp:L}=T.MathUtils
// Hand-drawn animation in atlas space. These are story beats, not a GPS trace.
const guide=[
 [6510,-6190],[6420,-6180],[6290,-6110],[6150,-6145],[6040,-6110],
 [5900,-6145],[5780,-6060],[5620,-6065],[5520,-6050],[5440,-5980],
 [5385,-5890],[5290,-5855],[5220,-5760],[5120,-5700],[5050,-5570],
 [4910,-5510],[4840,-5380],[4700,-5260],[4690,-5100],[4560,-4970],
 [4520,-4800],[4410,-4630],[4440,-4450],[4330,-4310],[4350,-4120],
 [4270,-3940],[4240,-3790],[4140,-3720],[4064,-3760],[4045,-3835],[4039,-3877]
]
const line=new T.CatmullRomCurve3(guide.map(([x,z])=>v(x,0,z)))
line.arcLengthDivisions=4000
const length=Math.round(line.getLength())
// Distances of ski contact along the descent. The short airborne gaps
// between turns are intentional, including the roll in the couloir.
export const skiing=[[0,41],[103,211],[270,342],[534,574],[612,655],
 [1124,1235],[1297,1428],[1540,1625],[2435,2480],[2705,2828],[4178,length]]
export function track(d){
 const u=min(1,max(0,d/length)),p=line.getPointAt(u)
 // Cut in toward the right wall and carve away from the spur. The
 // offset, slope and curvature all go to zero at the ends of the arc.
 // Reach the high side of the two snow lips further down the channel.
 const bump=(centre,width)=>max(0,1-((d-centre)/width)**2)**3
 // Pass on the valley side of the moraine so the wing can keep
 // descending across the hollow and still clear the far lip.
 const offset=-35*bump(3200,220)-4.12*bump(1023,30)+.32*bump(1503,28)+.88*bump(2020,43)
 if(offset){
  const dir=line.getTangentAt(u)
  p.x+=dir.z*offset;p.z-=dir.x*offset
 }
 for(const [a,b] of skiing){
  if(d<a||d>b||b-a<80)continue
  const k=(d-a)/(b-a)
  const offset=(a===103?4.6:3.25)*sin(2*Math.PI*k)*sin(Math.PI*k)**2
  const dir=line.getTangentAt(u)
  p.x+=dir.z*offset;p.z-=dir.x*offset
 }
 return p
}

// The glides flatten out over rock teeth and steepen into the next
// channel. Keep the high crossing above the firs on the lower cliff.
const editLevels=[[0,3178],[41,3166],[73,3161],[103,3150],[211,3108],
 [270,3086],[342,3055],[382,3033],[420,3013],[466,2988],[534,2923],[574,2908],
 [612,2887],[655,2864],[691,2854],[727,2838],
 // Carry speed across the shoulder, then steepen progressively into the drop.
 [770,2817],[809,2806],[851,2795],[885,2773],[925,2728],[973,2670],[1010,2643],[1045,2621],[1080,2593],
 [1124,2555],[1235,2498],[1265,2484],[1297,2465],[1428,2394],[1475,2375],[1540,2338],
 [1625,2299],[1695,2281],[1800,2253],[1940,2242],[2020,2236],[2080,2212],
 [2210,2179],[2410,2153],[2435,2141],[2480,2130],[2538,2114],[2587,2089],[2645,2064],
 [2705,2041],[2828,2017],[2930,2009],[3070,2004],[3140,1999],[3210,1980],
 [3260,1967],[3330,1935],[3370,1930],[3445,1911],[3515,1903],[3600,1872],[3700,1802],[3870,1755],[3970,1734],[4040,1718],
 [4100,1702],[4155,1696],[4178,1693.2],[4220,1692]]
// Preserve the edit clock (ski strikes, camera passes and roll cues)
// while redistributing the vertical drop between those contacts.
const flightLevels=[
 ...editLevels.filter(([d])=>d<885),
 [885,2773,-67/74],
 [910,2746.5],[945,2707.9],[974,2676.2],
 [1010,2643,-49/72],
 ...editLevels.filter(([d])=>d>1010&&d<=1695),
 [1800,2261],[1860,2254],[1940,2244.3],[1980,2240.7],[2020,2236,-30/140],
 ...editLevels.filter(([d])=>d>2020&&d<=2828),
 [2930,2004.6],[3070,1989.1],[3140,1981.5],[3210,1974.2],
 ...editLevels.filter(([d])=>d>=3260)
]
function level(d,levels=flightLevels){
 const i=levels.findIndex(([s])=>s>d)
 if(i<0)return levels.at(-1)[1]
 const [a,y]=levels[i-1],[b,z]=levels[i],u=(d-a)/(b-a)
 // A third coordinate pins the tangent where the skis touch a lip.
 function grade(k){
  const a=levels[max(0,k-1)],b=levels[min(levels.length-1,k+1)]
  return levels[k][2]??(b[1]-a[1])/(b[0]-a[0])
 }
 const m=grade(i-1)*(b-a),n=grade(i)*(b-a)
 return L(y,z,u*u*(3-2*u))+u*(1-u)*(m*(1-u)-n*u)
}
function contact(d){
 let air=1,compression=0,flare=0
 for(const [a,b] of skiing){
  if(d<a-50||d>b+50)continue
  const run=b-a,lead=min(run*.55,a===270?27:42)
  air=min(air,1-S(d,a-lead,a)+S(d,b,b+lead))
  if(a>0){
   compression+=S(d,a-3,a+2)-S(d,a+2,a+18)
   flare+=S(d,a-22,a)-S(d,a+3,a+18)
  }
 }
 return {air,compression,flare}
}
function pathPoint(d,h,air){
 const p=track(d),ground=h(p.x,p.z)
 p.y=ground+air*max(.64,level(d)-ground)
 return p
}

// Integrate a speed budget once along the horizontal arc. Pitch trades
// height for speed, then the flare and runout progressively slow the skis.
const times=[0]
for(let i=0;i<length;i++){
 const d=i+.5
 const drop=(level(max(0,d-15),editLevels)-level(d+15,editLevels))/30
 const speed=(19.8+12*drop)/hypot(1,drop)
 const takeoff=L(6,speed,S(d,0,85))
 const approach=L(takeoff,13,S(d,4010,4160))
 times.push(times[i]+1/L(approach,3.8,S(d,4178,4220)))
}
// Keep the existing cues on their original clock. Spend the last four
// seconds braking to zero, then let the wing settle behind the skis.
export const stopTime=200,landingDuration=6
const duration=stopTime+landingDuration
const atMetre=d=>L(times[Math.floor(d)],times[Math.ceil(d)],d%1)*stopTime/times.at(-1)
const stamp=d=>Math.round(atMetre(d))
export const speedFilm={
 kind:'speedfly',title:'Pas de Chèvre · Speed flying',sub:'Grands Montets to Mer de Glace',duration,
 stages:[[0,'Grands Montets'],[stamp(100),'First carve'],[stamp(340),'Above the ribs'],[stamp(810),'Pas de Chèvre'],[42,'First barrel roll'],
  [stamp(1110),'Skis down'],[stamp(1400),'The snow channel'],[stamp(1900),'Nant Blanc'],[stamp(2600),'The moraine'],
  [stamp(2700),'Riding the spine'],[stamp(3200),'Beyond the crest'],[stamp(3760),'Mer de Glace'],[stamp(4100),'Flare and touchdown']]
}
function approachDistance(t){
 const time=t*times.at(-1)/stopTime
 let lo=0,hi=length
 while(hi-lo>1){
  const mid=(hi+lo)>>1
  if(times[mid]>time)hi=mid
  else lo=mid
 }
 return lo+(time-times[lo])/(times[hi]-times[lo])
}
const brakeAt=stopTime-4,brakeStart=approachDistance(brakeAt)
const entrySpeed=(brakeStart-approachDistance(brakeAt-.01))/.01
function distance(t){
 if(t<=brakeAt)return approachDistance(t)
 if(t>=stopTime)return length
 const f=(t-brakeAt)/(stopTime-brakeAt)
 return L(brakeStart,length,f*f*(3-2*f))+entrySpeed*(stopTime-brakeAt)*f*(1-f)**2
}
export const speedProfile=Array.from({length:120},(_,i)=>Math.round(31-27*(level(distance(duration*i/119))-1692)/1486))
function tangent(d,r){
 const p=track(d+r).sub(track(d-r))
 return atan2(p.x,p.z)
}
function turnAt(d,speed,air){
 // Measure the tight turn over a shorter arc, then look farther
 // through the exit to keep the outside wing high past the next rib.
 const wall=S(d,930,975)-S(d,1027,1040)
 const mid=d+L(6.5,2.25,wall),span=L(37,25,wall),radius=L(20,13,wall)
 const turn=tangent(mid+span/2,radius)-tangent(mid-span/2,radius)
 const edge=tangent(d+8,7)-tangent(d-5,7)
 const carve=-atan(speed*speed*sin(edge)/(13*9.81))
 const bank=L(.29*carve,-atan(speed*speed*sin(turn)/(span*9.81)),air)
 return {bank,carve,load:L(carve,bank,air)}
}
// Meet the snow lip with the tails, keeping the harness on a smooth glide.
// Only the feet conform to the fine relief during the tap.
export const taps=[
 {time:atMetre(874),side:-1,drop:3.05,tip:.77,contactScale:1},
 {time:atMetre(1502.75),side:1,high:true,drop:0,tip:.92,contactScale:.55},
 {time:atMetre(2020),side:-1,drop:.26,tip:.97,contactScale:.72}
]
function ridgeTap(t){
 const hit=taps.find(hit=>Math.abs(t-hit.time)<3)
 if(!hit)return null
 const age=t-hit.time
 const press=S(age,-.77,-.045)-S(age,.055,.52)
 const pop=S(age,.05,.255)-S(age,.26,.88)
 const shot=S(age,-2.9,-.35)-S(age,.34,2.95)
 return {...hit,age,press,pop,shot}
}
export function flying(t,h){
 const d=distance(t),{air,compression,flare}=contact(d),at=pathPoint(d,h,air),yaw=tangent(d,4+5*air)
 const speed=t>=stopTime?0:(distance(min(duration,t+.05))-distance(max(0,t-.05)))/(min(duration,t+.05)-max(0,t-.05))
 const {bank,carve}=turnAt(d,speed,air)
 // The hips set up the turn first. Sample the same curve on either
 // side of the current frame to time the two hands independently.
 const load=dt=>turnAt(d+speed*dt,speed,air).load
 const setup=load(.32),steer=load(.16),trail=load(-.22)
 // Look through the turn before the skis come round, as in a helmet camera.
 const ahead=tangent(d+speed*.66,11)-yaw
 const gaze=atan2(sin(ahead),cos(ahead))
 const a=max(0,d-14),b=min(length,d+14)
 const pitch=atan((level(a)-level(b))/(b-a))
 const tap=ridgeTap(t)
 if(tap)at.y-=tap.drop*(S(tap.age,-2.95,-.1)-S(tap.age,.08,2.92))
 const stopped=max(0,t-stopTime)
 return {at,yaw,bank,pitch,speed,air,d,carve,compression,flare:max(flare,S(t,brakeAt,stopTime)),gaze,setup,steer,trail,tap,stopped}
}
