import {launch} from './airs.js'

// Survey coordinates, direction, target approach speed and nominal height
// loss. Search the loaded snow again, including wind drift. These are game
// lines through the terrain, not records of the lines skied in competition.
const routes={
 brevent:[
  ['Aiguille Pourrie · Aiguilles Open','pourrie',[-1150,-7126],[
   [-1098,-7050,.68,18,28],[-970,-6644,.69,17,16]
  ],[[-783,-6429],[-686,-6314]]],
  ['Le Chamois · Cornu','chamois-face',[-1554,-6590],[[-1484,-6400,.3,19,21]],
   [[-1392,-6230],[-1381,-6125],[-1410,-5970],[-1390,-5790]]]
 ],
 montets:[
  ['Italian Bowl','italian-bowl',[6272,-7358],[[6214,-7486,3.57,20,15]],
   [[6180,-7694],[6210,-7888],[6145,-8035],[6128,-8210],[6160,-8380],[6110,-8580]]],
  ['Lavancher · Combe de la Pendant','lavancher',[5208,-6598],[[5090,-6712,-2.35,18,20]],
   [[4820,-6830],[4640,-6910],[4430,-6980],[4160,-7140],[3920,-7390],[3830,-7470]]]
 ]
}
const {sin,cos,hypot,abs,min,max,atan2,sqrt}=Math
const mix=(a,b,t)=>a+(b-a)*t
function S(x,a,b){const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
const corral=routes.brevent[0][4].at(-1)
const finishYaw=.71
export function insideFinish(x,z){
 const a=x-corral[0],b=z-corral[1],u=sin(finishYaw),v=cos(finishYaw)
 const along=u*a+v*b
 return along>=-41&&along<=12&&abs(a*v-b*u)<8
}
export function mountainLines(key){
 return (routes[key]||[]).map(([name,id,start,hits,runout],i)=>{
  const points=[start],path=[0],features=[]
  function append([x,z]){
   const [u,v]=points.at(-1)
   path.push(path.at(-1)+hypot(x-u,z-v));points.push([x,z])
  }
  for(const [x,z,yaw,speed,drop] of hits){
   const X=sin(yaw),Z=cos(yaw)
   append([x-62*X,z-62*Z])
   features.push({x,z,yaw,speed,drop,lip:path.at(-1)+62})
   append([x+90*X,z+90*Z])
  }
  runout.forEach(append)
  const length=path.at(-1)
  function at(d){
   let j=0
   while(j<points.length-2&&d>path[j+1])j++
   return points[j].map((p,k)=>mix(p,points[j+1][k],(d-path[j])/(path[j+1]-path[j])))
  }
  function centre(d){
   const f=max(0,min(32,d,length-d)),a=at(d-f),b=at(d),c=at(d+f)
   return b.map((x,k)=>(a[k]+2*x+c[k])*.25)
  }
  return {mountain:true,competition:id==='pourrie'?{start:[...start,.60],finish:[...runout.at(-1),finishYaw]}:null,id,name,length,features,drop:hits[0][4],centre,points,level:3,width:6,grade:'Freeride',levels:new Set([3]),parts:[[-110-i,name,3,6,points]]}
 })
}

// Shave only small proud snow samples on the last four metres of the
// in-run. No raised jumps, reshaped cliffs or edits downhill of the lip.
export function trimLips({x,z,n,field},lines,height){
 for(const {features} of lines)for(const {x:a,z:b,yaw} of features){
  const u=sin(yaw),v=cos(yaw),apex=height(a,b),slope=(height(a-5*u,b-5*v)-apex)/5
  for(let i=(a-x)/2-3;i<=(a-x)/2+3;i++)for(let j=(b-z)/2-3;j<=(b-z)/2+3;j++){
   const dx=x+2*i-a,dz=z+2*j-b,d=dx*u+dz*v
   if(d< -4.5||d>-.5||abs(dx*v-dz*u)>1.65)continue
   const k=4*(j*n+i),raw=field[k]*256+field[k+1]
   const trim=min(2,max(0,raw-Math.round(10*(apex-d*slope))))
   field[k]=(raw-trim)>>8;field[k+1]=(raw-trim)&255
  }
 }
}
function findFlight(feature,h,blocked){
 const {x,z,yaw,lip,speed,drop}=feature
 let best,score=Infinity
 for(const d of [0,-.5,.5,-1,1,-1.5,1.5,-2,2,-3])for(const dv of [0,-.5,.5,-1,1,-2,2]){
  const j=launch(x+sin(yaw)*d,z+cos(yaw)*d,yaw,speed+dv,h,blocked,0,null,0,true)
  if(!j||j.drop<10||j.peak<1.6)continue
  const cost=abs(j.drop-drop)+.56*abs(d)+.21*abs(dv)+max(0,j.impact-8.5)*1.8
  if(cost<score){score=cost;best={...j,lip:lip+d}}
 }
 return best
}
export function mountainLine(line,h,blocked,random=Math.random){
 const {centre,length,features}=line
 const jumps=features.map(f=>findFlight(f,h,blocked)).filter(Boolean)
 const dist=[],pace=[],px=[],pz=[],speed=[],lengthM=Math.floor(length)
 const variation=random()*6.28,firstSpin=random()<.5
 for(let d=0;d<=lengthM;d++){
  const [x,z]=centre(d),[u,w]=centre(d+1)
  let side=S(d,6,49)*(1-S(d,lengthM-60,lengthM-8))
  for(const j of jumps)side*=1-S(d,j.lip-65,j.lip-22)+S(d,j.lip+j.speed*j.duration+23,j.lip+j.speed*j.duration+74)
  const width=4.5*side*sin(d*.055+variation+.35*sin(d*.013))
  px.push(x+width*(w-z));pz.push(z-width*(u-x))
 }
 // Reserve braking distance for the lips, tight changes of direction
 // and the finish. Build continuous velocity into and out of each arc.
 const bed=px.map((x,i)=>h(x,pz[i]))
 for(let i=0;i<px.length;i++){
  const p=max(0,i-8),q=min(lengthM,i+8),g=(bed[p]-bed[q])/(q-p)
  const bend=atan2(px[q]-px[i],pz[q]-pz[i])-atan2(px[i]-px[p],pz[i]-pz[p])
  const safe=sqrt(8*7.7/max(.06,abs(atan2(sin(bend),cos(bend)))))
  let desired=min(23,max(9,safe),max(8,11+g*20))
  for(const j of jumps){
   const d=i-j.lip
   desired=mix(desired,j.speed,S(d,-38,-14)*(1-S(d,j.speed*j.duration+12,j.speed*j.duration+40)))
  }
  speed.push(min(desired,sqrt(2+7.5*i),sqrt(10*(lengthM-i))))
 }
 for(let i=lengthM-1;i>=0;i--)speed[i]=min(speed[i],sqrt(speed[i+1]**2+11))
 for(let i=1;i<=lengthM;i++)speed[i]=min(speed[i],sqrt(speed[i-1]**2+max(2,16*(bed[i-1]-bed[i]))))
 const sample=(a,d)=>mix(a[d|0],a[(d|0)+1]??a.at(-1),d%1)
 let d=0,skids=0
 while(d<lengthM-.1&&dist.length<3000){
  dist.push(d);pace.push(sample(speed,d))
  if(!skids&&d>lengthM-38&&pace.at(-1)**2>9.9*(lengthM-d))skids=dist.length-1
  d=min(lengthM,d+pace.at(-1)*.1)
 }
 for(const [k,j] of jumps.entries()){
  const frame=dist.findIndex(d=>d>=j.lip),correction=j.lip-dist[frame]
  for(let i=0;i<dist.length;i++)dist[i]+=correction*S(i,frame-24,frame-4)*(1-S(i,frame+40,frame+66))
  const spin=k?!firstSpin:firstSpin
  Object.assign(j,{time:frame/10,trick:spin?'360':'backflip',layout:!spin,withGrab:false,butter:false,sign:random()<.5?-1:1})
 }
 return {dist,pace,skids:skids||dist.length-10,X:px,Z:pz,px,pz,speed,jumps}
}
