import {day,powderDrag} from './snowDay.js'
import {backslap,dropTumble,feltImpact,sampleLanding} from './skiImpact.js'
import {contestants} from './contestants.js'
import {launch,cliffValue,cliffFlights} from './airs.js'

// Survey coordinates, direction, target approach speed and nominal height
// loss. Search the loaded snow again, including wind drift. These are game
// lines through the terrain, not records of the lines skied in competition.
const routes={
 brevent:[
  // Summit, dogleg in the upper slot, a gap between the rock ribs,
  // then the roll off the eastern shoulder. Short straight sections
  // protect each takeoff and landing inside the narrow gullies.
  ['Aiguille Pourrie · Couloir Est','pourrie',[-1306,-7132],[
   [-1258,-7032,1.41,13,25,18,45,[[-1298,-7116],[-1290,-7110],[-1289,-7098],[-1286,-7079],[-1280,-7052]]],
   [-1068,-6976,1.07,18,27,38,53,[[-1172,-7016],[-1132,-7007]]],
   [-926,-6910,.22,14,29,25,62,[[-986,-6959],[-950,-6944]]],
   // Round the foot of the rock rib on snow, then traverse to the 720.
   [-805,-6742,.80,18,24.4,19,54,[[-892,-6791],[-886,-6764.5],[-875,-6758.5],[-846,-6761],[-833,-6755]]]
  ],[[-739,-6678],[-711,-6696],[-692,-6688],[-668,-6640]]],
  // The western line doubles back across
  // the rock band and rejoins the same finish on the lower apron.
  ['Aiguille Pourrie · Couloir Ouest','pourrie-west',[-1306,-7132],[
   [-1332,-7088,-0.95,15,16,17,51,[[-1313,-7113]]],
   [-1364,-7032,1.08,12.5,21,16,34,[[-1385,-7046]]],
   [-1312,-6976,0.23,15,25.5,23,36,[[-1323,-7016],[-1319,-7008]]],
   // Check speed between the grab and backflip, releasing higher on the rib.
   [-1306,-6925.5,-.235,10,26.4,12,37],
   [-1216,-6816,0.54,16,27,19,43,[[-1301,-6869],[-1231,-6832]]],
   [-892,-6760,1.1,17,20,20,51,[[-1169,-6780],[-1103,-6771],[-1050,-6766],[-1013,-6765],[-964,-6760]]]
  ],[[-821,-6720],[-739,-6686],[-692,-6688],[-668,-6640]]],
  ['Aiguille Pourrie · La Crête','pourrie-ridge',[-1306,-7132],
   [
    [-1303,-7085.5,1.3,16.1,25.5,12,51,[[-1319,-7120],[-1323,-7108]]],
    [-1104,-7062,0.475,16,28,21,52,[[-1244,-7082],[-1217,-7088],[-1202,-7113],[-1188,-7095],[-1176,-7104],[-1157,-7096],[-1129,-7092]]],
    [-1066,-6932,0.39,21,26.5,23,48,[[-1070,-6988],[-1075,-6969]]],
    [-916,-6852,0.305,18,27.5,24,55,[[-1020,-6884],[-985,-6887],[-946,-6888]]]
   ],
   [[-893,-6789],[-868,-6772],[-846,-6755],[-817,-6750],[-795,-6734],[-772,-6737],[-722,-6721],[-692,-6688],[-668,-6640]]
  ],
  ['Le Chamois · Cornu','chamois-face',[-1554,-6590],[[-1484,-6400,.3,19,21]],
   [[-1392,-6230],[-1381,-6125],[-1410,-5970],[-1390,-5790]]]
 ],
 montets:[
  // Follow the rock wall through Combe des Rachasses. Stay east of
  // the moraine as it turns away from La Herse into the lower bowl.
  ['Italian Bowl','italian-bowl',[6476,-7110],[
    [6308,-7500,3.66,18,22,60,85,[[6428,-7220],[6416,-7320],[6370,-7392]]],
    [6254,-7811,3.11,21,15.5,50,78,[[6267,-7642],[6246,-7714]]],
    [6328,-8136,3.21,16,17,47,70,[[6285,-7948],[6312,-8000],[6339,-8040]]]
   ],[[6364,-8275],[6340,-8340],[6362,-8406],[6315,-8494],[6314,-8560],[6280,-8628],
     // Follow the shoulder above the hollow to the refuge terrace.
     [6248,-8670],[6259,-8718],[6234,-8780],[6251,-8825],[6245,-8868],[6242,-8894]]],
  ['Lavancher · Combe de la Pendant','lavancher',[5208,-6598],[
    [5090,-6712,-2.35,18,20],
    // Load on the snow above the diagonal rock band. The last
    // value is a leg impulse in m/s, within the player's Jump range.
    [4770,-6844,-2.205,19,26,48,70,[[4870,-6815]],4.5]
   ],[
    [4640,-6910],[4430,-6980],[4270,-7076],[4195,-7080],[4118,-7120],
    // Drop into the glade on skier’s right, then traverse to Retour Pendant.
    [4080,-7135],[4050,-7160],[4036,-7200],[4038,-7250],
    [4018,-7290],[3980,-7330],[3965,-7360],[3952,-7400],
    [3937,-7450],[3914,-7495],[3870,-7530],[3830,-7571],
    [3770,-7571],[3729,-7575]
   ]]
 ]
}
const {sin,cos,hypot,abs,min,max,atan2,sqrt}=Math
const mix=(a,b,t)=>a+(b-a)*t
function S(x,a,b){const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
const apron=routes.brevent.find(([,id])=>id==='pourrie')[4]
const corral=apron.at(-1),approach=apron.at(-2)
const finishYaw=atan2(corral[0]-approach[0],corral[1]-approach[1])
export function insideFinish(x,z){
 const a=x-corral[0],b=z-corral[1],u=sin(finishYaw),v=cos(finishYaw)
 const along=u*a+v*b
 return along>=-41&&along<=12&&abs(a*v-b*u)<8
}
export function mountainLines(key){
 return (routes[key]||[]).map(([name,id,start,hits,runout],i)=>{
  const event=contestants.find(skier=>skier.id===id)
  const points=[start],path=[0],features=[]
  function append([x,z]){
   const [u,v]=points.at(-1)
   path.push(path.at(-1)+hypot(x-u,z-v));points.push([x,z])
  }
  for(const [x,z,yaw,speed,drop,entry=62,exit=90,approach=[],pop=0] of hits){
   const X=sin(yaw),Z=cos(yaw)
   approach.forEach(append)
   append([x-entry*X,z-entry*Z])
   const trim=event?id==='pourrie'&&features.length<3:id!=='italian-bowl'&&!pop
   features.push({x,z,yaw,speed,drop,lip:path.at(-1)+entry,trim,pop})
   append([x+exit*X,z+exit*Z])
  }
  runout.forEach(append)
  const length=path.at(-1)
  function at(d){
   let j=0
   while(j<points.length-2&&d>path[j+1])j++
   return points[j].map((p,k)=>mix(p,points[j+1][k],(d-path[j])/(path[j+1]-path[j])))
  }
  function centre(d){
   if(event){
    // Round each corner continuously, preserving the tight S below
    // the summit and the tangent throughout each ballistic section.
    const r=min(11,d,length-d)
    if(r<=0)return at(d)
    let x=0,z=0
    for(let i=-5;i<=5;i++){
     const [a,b]=at(d+r*i/5)
     x+=a;z+=b
    }
    return [x/11,z/11]
   }
   const f=max(0,min(32,d,length-d)),a=at(d-f),b=at(d),c=at(d+f)
   return b.map((x,k)=>(a[k]+2*x+c[k])*.25)
  }
  const competition=event?{skier:event,start:[...start,atan2(points[1][0]-start[0],points[1][1]-start[1])],finish:[...runout.at(-1),finishYaw]}:null
  return {mountain:true,competition,id,name,length,features,drop:hits[0][4],centre,points,level:3,width:6,grade:'Freeride',levels:new Set([3]),parts:[[-110-i,name,3,6,points]]}
 })
}

// Keep a narrow passage through the generated firs. Both the renderer
// and the collision index consume these same compacted cell ranges.
export function clearGlade(data,lines){
 const line=lines.find(l=>l.id==='lavancher')
 if(!line)return
 const {stems,cells,x,z,n}=data,clear=new Set()
 for(let d=line.length-600;d<line.length;d+=2){
  const [a,b]=line.centre(d),u=(a-x)/2,v=(b-z)/2
  for(let i=Math.ceil(u-5);i<=u+5;i++)for(let j=Math.ceil(v-5);j<=v+5;j++){
   if((i-u)**2+(j-v)**2<25)clear.add(i+j*n)
  }
 }
 let out=0
 for(const cell of cells){
  const start=cell[4]
  cell[4]=out
  for(let i=start;i<cell[5];i+=3){
   if(clear.has(stems[i]+stems[i+1]*n))continue
   stems[out++]=stems[i];stems[out++]=stems[i+1];stems[out++]=stems[i+2]
  }
  cell[5]=out
 }
 data.stems=stems.subarray(0,out);data.trees=out/3
}

// Shave only small proud snow samples on the last four metres of the
// in-run. No raised jumps, reshaped cliffs or edits downhill of the lip.
export function trimLips({x,z,n,field},lines,height){
 for(const {features} of lines)for(const {x:a,z:b,yaw,trim} of features){
  if(!trim)continue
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
 const {x,z,yaw,lip,speed,drop,pop}=feature
 let best,score=Infinity
 for(const d of [0,-.5,.5,-1,1,-1.5,1.5,-2,2,-3])for(const dv of [0,-.5,.5,-1,1,-2,2]){
  const j=launch(x+sin(yaw)*d,z+cos(yaw)*d,yaw,speed+dv,h,blocked,0,null,pop,true)
  if(!j||j.drop<10||j.peak<1.6||dropTumble(j))continue
  const cost=abs(j.drop-drop)+.56*abs(d)+.21*abs(dv)+max(0,j.impact-8.5)*1.8
  if(cost<score){score=cost;best={...j,lip:lip+d,pop}}
 }
 return best
}
// Judge the snow at first contact, not at the lip. The firm line stays
// available if a faster arc hits a rock, overshoots or needs a backslap.
export function mountainLine(line,h,blocked,random=Math.random,lane,obstacle=blocked){
 const {centre,length,features,competition}=line
 const jumps=features.map(f=>findFlight(f,h,blocked)).filter(Boolean)
 if(day.cm)for(let i=1;i<jumps.length;i++){
  const j=jumps[i],prev=jumps[i-1]
  if(!backslap(j)||j.lip-prev.lip-prev.speed*prev.duration>38)continue
  for(let speed=j.speed+.5;speed<=prev.speed;speed+=.5){
   const arc=launch(j.x,j.z,j.yaw,speed,h,blocked,0,null,j.pop,true,14)
   if(!arc||arc.duration<1.6||arc.peak<1.6)continue
   sampleLanding(arc,lane)
   if(feltImpact(arc)>=10.5||dropTumble(arc)||backslap(arc))continue
   jumps[i]={...arc,lip:j.lip,pop:j.pop}
  }
 }
 // Continue along the final tangent to stop inside the corral. The gate
 // remains at the surveyed endpoint for scoring and manual steering.
 const dist=[],pace=[],gate=Math.floor(length),lengthM=gate+(competition?9:0)
 const variation=random()*6.28,firstSpin=random()<.5
 const path=[],weights=[]
 for(let d=0;d<=lengthM;d++){
  path.push(centre(d))
  let side=S(d,6,49)*(1-S(d,gate-60,gate-8))
  if(line.id==='lavancher')side*=1-.7*S(d,gate-650,gate-560)
  if(competition)side*=mix(.035,.72,S(d,gate-150,gate-95))
  for(const j of jumps)side*=1-S(d,j.lip-65,j.lip-22)+S(d,j.lip+j.speed*j.duration+23,j.lip+j.speed*j.duration+74)
  weights.push(side)
 }
 // Average the next and previous 36 metres to round corners. Limit
 // the correction to six metres and fade it out at protected sections.
 const rounded=competition?null:path.map(([x,z],d)=>{
  let dx=0,dz=0
  for(let j=-36;j<=36;j+=4){
   const [a,b]=path[max(0,min(lengthM,d+j))]
   dx+=a-x;dz+=b-z
  }
  const scale=weights[d]/hypot(19,dx/6,dz/6)
  return [dx*scale,dz*scale]
 })
 // Compare nearby traverses between protected flight corridors. Each
 // alternative rejoins the same tangent before the lip and after landing.
 function candidate(width,frequency,phase,round=false){
  const px=[],pz=[]
  for(let d=0;d<=lengthM;d++){
   const [x,z]=path[d],[u,w]=path[d+1]??path[d]
   const offset=width*weights[d]*sin(d*frequency+variation+phase+.35*sin(d*.013))
   const [dx,dz]=round?rounded[d]:[0,0]
   px.push(x+offset*(w-z)+dx);pz.push(z-offset*(u-x)+dz)
  }
  // Reserve braking distance for the lips, tight changes of direction
  // and the finish. Build continuous velocity into and out of each arc.
  const speed=[],bed=px.map((x,i)=>h(x,pz[i]))
  for(let i=0;i<px.length;i++){
   const p=max(0,i-8),q=min(lengthM,i+8),g=(bed[p]-bed[q])/(q-p)
   const bend=atan2(px[q]-px[i],pz[q]-pz[i])-atan2(px[i]-px[p],pz[i]-pz[p])
   const safe=sqrt(8*7.7/max(.06,abs(atan2(sin(bend),cos(bend)))))
   let desired=min(23,max(9,safe),max(8,11+g*20))
   // Pace is horizontal. Budget for vertical travel too, especially
   // where the upper chute tips away under the skis. Keep the checked
   // lip velocity through each jump and brake before the next bend.
   if(competition)desired=min(desired,mix(18,26,S(i,45,165))/hypot(1,g))
   for(const j of jumps){
    const d=i-j.lip
    desired=mix(desired,j.speed,S(d,-38,-14)*(1-S(d,j.speed*j.duration+12,j.speed*j.duration+40)))
   }
   speed.push(min(desired,sqrt(2+7.5*i),sqrt(10*(lengthM-i))))
  }
  // Avoid accelerating into a bend only to scrub off that speed again.
  // Keep the original cap at every point and lock the takeoffs.
  if(!competition){
   const caps=speed.slice()
   for(let i=36;i<lengthM-40;i++){
    if(jumps.some(j=>i>=j.lip-16&&i<=j.lip+j.speed*j.duration+12))continue
    let sum=0
    for(let d=-18;d<=30;d+=3)sum+=caps[i+d]
    speed[i]=min(speed[i],sum/17)
   }
  }
  // On open snow, bleed speed over a longer arc (2 m/s²). Reserve the
  // stronger 5.5 m/s² edge set for constrained approaches and the stop.
  for(let i=lengthM-1;i>=0;i--){
   const decel=competition||i>=lengthM-40?5.5:mix(5.5,2,weights[i])
   speed[i]=min(speed[i],sqrt(speed[i+1]**2+2*decel))
  }
  for(let i=1;i<=lengthM;i++)speed[i]=min(speed[i],sqrt(speed[i-1]**2+max(2,16*(bed[i-1]-bed[i]))))
  return {px,pz,speed,bed}
 }
 const base=candidate(4.5,.055,0)
 const {px,pz,speed}=base
 if(!competition){
  const choices=[base,candidate(3,.038,0,true),candidate(3,.038,Math.PI,true),candidate(1.5,.032,0,true)]
  const cuts=[0,...jumps.map(j=>Math.round(j.lip)),lengthM]
  for(let k=1;k<cuts.length;k++){
   const start=cuts[k-1],end=cuts[k]
   let best=base,score=Infinity
   for(const c of choices){
    let cost=0,checking=false
    for(let i=start;i<end;i++){
     if(weights[i]&&obstacle(c.px[i],c.pz[i],3.8)>c.bed[i]+.45){cost=Infinity;break}
     const v=c.speed[i],next=min(end,i+Math.round(v))
     const loss=v-c.speed[next]-powderDrag(v,0,.5)
     const brake=S(loss,1.3,4)
     cost+=(1+3*brake)/v+(brake>.25&&!checking?1:0)+max(0,c.bed[i+1]-c.bed[i])
     checking=brake>.25
    }
    if(cost<score){score=cost;best=c}
   }
   for(let i=start;i<end;i++){
    px[i]=best.px[i];pz[i]=best.pz[i];speed[i]=best.speed[i]
   }
  }
 }
 const sample=(a,d)=>mix(a[d|0],a[(d|0)+1]??a.at(-1),d%1)
 let d=0,skids=0
 while(d<lengthM-.1&&dist.length<3000){
  dist.push(d);pace.push(sample(speed,d))
  if(!skids&&d>lengthM-38&&pace.at(-1)**2>9.9*(lengthM-d))skids=dist.length-1
  d=min(lengthM,d+pace.at(-1)*.1)
 }
 // Lock both ends of each flight. Two close lips can share a short
 // approach, so join them with one continuous velocity curve instead
 // of letting one launch correction move the preceding landing.
 let landed=0
 function connect(a,b){
  const span=b-a
  for(let i=a+1;i<b;i++){
   const t=(i-a)/span
   dist[i]=mix(dist[a],dist[b],S(t,0,1))+span*.1*t*(1-t)*((1-t)*pace[a]-t*pace[b])
  }
  for(let i=a+1;i<b;i++)pace[i]=(dist[i+1]-dist[i-1])*5
 }
 for(const [k,j] of jumps.entries()){
  const frame=dist.findIndex(d=>d>=j.lip),correction=j.lip-dist[frame]
  if(competition){
   const end=frame+Math.ceil(j.duration*10)
   for(let i=frame;i<=end;i++){
    dist[i]=j.lip+(i-frame)*j.speed*.1
    pace[i]=j.speed
   }
   if(landed&&frame-landed>32)connect(landed,landed+16)
   connect(frame-landed>32?frame-16:landed,frame)
   landed=end
  }else for(let i=0;i<dist.length;i++)dist[i]+=correction*S(i,frame-24,frame-4)*(1-S(i,frame+40,frame+66))
  const spin=k%2?!firstSpin:firstSpin
  const style=competition?.skier.tricks[features.findIndex(f=>abs(f.lip-j.lip)<4)]
  const trick=j.pop?'straight':style?.trick??(spin?'360':'backflip')
  Object.assign(j,{time:frame/10,trick,layout:style?!!style.layout:trick==='backflip',withGrab:style?!!style.grab:!j.pop&&k===2,butter:false,sign:random()<.5?-1:1})
 }
 if(landed)connect(landed,Math.min(landed+16,dist.length-1))
 return {dist,pace,skids:skids||dist.length-10,X:px,Z:pz,px,pz,speed,jumps}
}

// Scan the actual ten-Hz turns between choreographed tricks. Try chords
// across the bend so the skier flies straight and rejoins the same turn.
export function cliffJumps(xs,zs,stop,planned,snow,blocked,lane){
 const candidates=Array.from({length:stop},()=>[])
 for(let i=6;i<stop-20;i++){
  const time=i/10,x=xs[i],z=zs[i]
  // A clean landing can feed the next lip after six grounded frames.
  // Leave the full recovery window after a backslap.
  if(planned.some(j=>time>j.time-1.5&&time<j.time+j.duration+(backslap(j)?1.5:.65)))continue
  for(const span of [8,14,21]){
   const dx=(xs[i+span]-x)/span,dz=(zs[i+span]-z)/span
   const speed=hypot(dx,dz)*10,yaw=atan2(dx,dz)
   for(const j of cliffFlights(x,z,yaw,speed,snow,blocked)){
    const frames=Math.ceil(j.duration*10),end=i+frames
    if(end+10>=stop||planned.some(p=>time<p.time&&end+15>p.time*10))continue
    const error=k=>hypot(xs[k]-x-(k-i)*dx,zs[k]-z-(k-i)*dz)
    if(error(end)>1.5||error(i-3)>1.5||error(end+3)>2.5)continue
    const flight=checkedFlight(j,frames,snow,blocked,lane)
    if(!flight)continue
    flight.time=time
    candidates[i].push({flight,end,start:i,speed,value:cliffValue(flight)-error(end)-(flight.extra?2+.25*flight.extra:0)})
   }
  }
 }
 // Maximize the number of distinct drops with time to absorb each
 // landing and preload again. Balance clearance against braking on equal counts.
 const done={count:0,value:0},best=[]
 for(let i=stop-1;i>=0;i--){
  let choice=best[i+1]??done
  for(const c of candidates[i]){
   const next=best[c.end+15]??done
   const count=next.count+1,value=next.value+c.value
   if(count>choice.count||count===choice.count&&value>choice.value)
    choice={...c,next,count,value}
  }
  best[i]=choice
 }
 const extra=[]
 for(let node=best[0];node?.count;node=node.next){
  const {flight:j,start,end,speed}=node
  extra.push(j)
  for(let i=start-4;i<=end+5;i++){
   const d=(i-start)*speed*.1,w=S(i,start-5,start)*(1-S(i,end,end+6))
   xs[i]=mix(xs[i],j.x+d*sin(j.yaw),w)
   zs[i]=mix(zs[i],j.z+d*cos(j.yaw),w)
  }
 }
 return [...planned,...extra].sort((a,b)=>a.time-b.time)
}

// A shorter flight can touch the steep face above a flat apron.
// Keep the original heading and check each landing against the same
// impact rule as the player before committing to a line.
function checkedFlight(j,span,snow,blocked,lane){
 if(day.cm)sampleLanding(j,lane)
 if(!dropTumble(j))return {...j}
 for(let extra=1;extra<=Math.ceil(span*.5);extra++){
  const speed=j.speed*span/(span+extra)
  for(const arc of cliffFlights(j.x,j.z,j.yaw,speed,snow,blocked)){
   if(day.cm)sampleLanding(arc,lane)
   if(!dropTumble(arc)&&arc.duration*10<=span+extra)return {...arc,span,extra}
  }
 }
 return null
}

// Add time to the same stretch of terrain. Ease into the check over
// six frames and ease out on the snow, preserving later trick positions.
export function checkSpeed(flights,xs,zs,dist,pace){
 let added=0
 for(const j of flights){
  j.time+=added/10
  if(!j.extra)continue
  const {span,extra}=j,start=Math.round(j.time*10),ratio=span/(span+extra)
  for(const a of [xs,zs,dist,pace]){
   const frames=[]
   for(let k=-5;k<span+extra+6;k++){
    const out=k-span-extra
    const scale=k<0?mix(1,ratio,S(k,-6,0)):mix(ratio,1,S(out,0,6))
    const d=out>0?span+out*scale:k*scale,i=Math.floor(d)
    const v=mix(a[start+i],a[start+i+1],d-i)
    frames.push(a===pace?v*scale:v)
   }
   a.splice(start-5,frames.length-extra,...frames)
  }
  added+=extra
 }
 return added
}

// La Crête has a tight dogleg between the two upper drops. Replace the
// ground track with one cubic matching both flight velocities at the ends.
export function ridgeTurn(flights,xs,zs){
 const i=flights.findIndex(j=>j.x> -1220&&j.x< -1210&&j.z< -7085)
 if(i<0)return
 const a=flights[i],b=flights[i+1]
 if(!b||b.x< -1185||b.x> -1175)return
 const start=Math.ceil((a.time+a.duration)*10),end=Math.round(b.time*10),span=(end-start)/10
 for(const [path,dir] of [[xs,sin],[zs,cos]]){
  const v=a.speed*dir(a.yaw),w=b.speed*dir(b.yaw)
  for(let k=start+1;k<end;k++){
   const t=(k-start)/(end-start)
   path[k]=mix(path[start],path[end],S(t,0,1))+span*t*(1-t)*((1-t)*v-t*w)
  }
 }
}
