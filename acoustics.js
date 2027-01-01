import {terraceFloor} from './requin.js'
import {footfall} from './motion.js'
import {groomed} from './snowDay.js'
import {skiContact} from './skiAudio.js'
import {trailGrooming} from './mottets.js'
import {nearestArve} from './arve.js'
import {cueLead,frameLength} from './buttons.js'
import {passage,leadTime} from './sheaves.js'

// Distances in this file are measured in the atlas metre grid. The listener
// moves with the camera. Direction uses the camera's actual right vector.
const limit=x=>Math.min(1,Math.max(0,x))
function smooth(a,b,x){
 const t=limit((x-a)/(b-a))
 return t*t*(3-2*t)
}
const fade=(range,d)=>1-smooth(.09*range,range,d)
const dist=(eye,x,y,z)=>Math.hypot(x-eye.x,y-eye.y,z-eye.z)
const pan=(eye,rx,rz,x,z)=>{
 const dx=x-eye.x,dz=z-eye.z
 return .85*(dx*rx+dz*rz)/Math.hypot(dx,dz,6)
}
// Use the same cable curves that draw the Midi. The short runs of guide
// rollers on the lower line are its three towers. The Panoramic is shut.
export function midiLines(cables){
 return [2,1].map(group=>{
  const line=cables.find(c=>c[0]===group).slice(1)
  const pts=[line[0]]
  let first=0
  for(let k=1;k<line.length;k++){
   const [x,,z]=line[k-1],d=Math.hypot(x-line[k][0],z-line[k][2])
   if(d<5){if(!first)first=k}
   else if(first){pts.push(line[(first+k)>>1]);first=0}
  }
  pts.push(line.at(-1))
  return {pts,line,big:true,speed:9}
 })
}

// Average canopy samples across the clearing instead of reacting to each
// individual tree under a moving cable. The red survey channel is cover.
function treeCover(x,z,canopy,sectors,perches){
 let total=0
 for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
  const X=x+i*22,Z=z+j*22
  const u=(X+6000)/16384,v=(Z+8000)/12000
  let value=u>=0&&u<1&&v>=0&&v<1&&canopy?
    canopy.data[4*((u*canopy.width|0)+(v*canopy.height|0)*canopy.width)]/255:0
  for(const s of sectors)if(s.data&&s.amount>0){
   const a=X-s.x,b=Z-s.z,edge=Math.min(a,b,s.w-a,s.w-b)
   if(edge<=4)continue
   const {field,n}=s.data
   const sample=field[4*(Math.round(a/2)+n*Math.round(b/2))+2]/255
   const w=s.amount*smooth(4,130,edge)*(1-smooth(-3230,-3010,Z)*(1-smooth(470,680,Math.abs(X))))
   value+=w*(sample-value)
   break
  }
  if(value>.08&&(i||j))perches.push({x:X,z:Z})
  total+=value
 }
 return smooth(.018,.28,total/25)
}

function river(eye,rx,rz,height){
 const p=eye.y<1250&&nearestArve(eye.x,eye.z,145)
 if(!p)return {gain:0}
 const d=dist(eye,p.x,height(p.x,p.z),p.z)
 if(!(d<145))return {gain:0}
 // The channel is broad at the bridge. Blend across its centre and
 // lose the small, bright splashes before the underlying rush.
 return {gain:.78*fade(145,d)/(1+(d/64)**2),pan:.79*pan(eye,rx,rz,p.x,p.z)*smooth(0,24,d),
  cutoff:900+12400/(1+(d/43)**2)}
}

// An illustrative return from the steepest nearby face. Sample only
// when the ice cracks. Open ground has no distinct delayed sound.
export function iceReturn(eye,height){
 let best=0,wall
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6
  for(const r of [62,115,192,290,415]){
   const x=eye.x+r*Math.cos(a),z=eye.z+r*Math.sin(a)
   const slope=(height(x,z)-eye.y)/r
   const strength=smooth(.15,.83,slope)/(1+r/340)
   if(strength>best){
    best=strength
    wall={x,z,delay:2*r/338,gain:.39*strength,cutoff:4200/(1+r/280)}
   }
  }
 }
 return wall
}

// A rise between the source and listener attenuates the bright mechanical
// detail first. Only trace the winning sources, never every wheel or skier.
export function shelterSound(eye,voice,height){
 if(!voice.source||voice.gain<.01)return
 const {x,y,z}=voice.source,dx=x-eye.x,dz=z-eye.z
 if(dx*dx+dz*dz<14*14)return
 let rise=0
 for(const t of [.22,.5,.78]){
  const ground=height(eye.x+dx*t,eye.z+dz*t)
  if(Number.isFinite(ground))rise=Math.max(rise,ground-eye.y-(y-eye.y)*t)
 }
 const blocked=smooth(.3,4,rise)
 voice.gain*=1-.58*blocked
 voice.cutoff+=(Math.min(voice.cutoff,1150)-voice.cutoff)*blocked
}

// Only called on contact impulses. Estimate a single short return from
// the nearest steep bank, kept separate from the long glacier crack.
export function skiReturn(eye,rx,rz,height){
 let best=0,result
 for(let i=0;i<8;i++){
  const angle=i*Math.PI/4
  for(const d of [14,29,53]){
   const x=eye.x+d*Math.cos(angle),z=eye.z+d*Math.sin(angle)
   const gain=.36*smooth(.25,.91,(height(x,z)-eye.y)/d)/(1+d/40)
   if(gain>best){
    best=gain
    result={gain,delay:2*d/338,pan:pan(eye,rx,rz,x,z),cutoff:3700/(1+d/22)}
   }
  }
 }
 return result
}

// Test a broad upwind arc and the nearer slope to give the lee side
// of a ridge a softer, darker wind. Gusts come from the audio, not FPS.
function exposure(eye,height){
 let rise=0
 for(const [x,z] of [[-1,0],[-.8,-.6],[-.8,.6]]){
  for(const r of [78,285]){
   const y=height(eye.x+x*r,eye.z+z*r)
   if(Number.isFinite(y))rise+=smooth(.02,.72,(y-eye.y)/r)
  }
 }
 return 1-.72*rise/6
}
const glaciers=[
 [4980,1030,820,1090],[5150,-320,640,1450],[5180,-1920,670,1370],
 [4690,-3380,540,1050],[5840,2370,1110,1290],[7540,-350,1520,1050],
 [-394,1970,648,1600],[-896,3750,865,1630],[720,1900,460,780]
]
const towns=[[-262,1051,-3295,2260],[6380,1255,-10200,1430],
 [-6660,1000,315,1590],[5110,1260,-15830,900],[3220,1340,-14200,780]]

// The audio thread can play ahead of a frame that still has to go
// through the renderer and compositor. This small, ear-tuned offset is
// wall time, independent of flight rate, distance and grip spacing.
const contactSync=.110
function mechanisms(eye,rx,rz,sectors,high,rate){
 const motor={gain:0},roller={gain:0},wire={gain:0},haul={gain:0,passes:[]},bullwheel={gain:0,passes:[]}
 function offer(out,x,y,z,reach,gain,speed,id){
  const dx=x-eye.x,dy=y-eye.y,dz=z-eye.z
  const r2=dx*dx+dy*dy+dz*dz
  if(r2>=reach*reach)return
  const d=Math.sqrt(r2),strength=gain*fade(reach,d)/(1+(d/(reach*.44))**2)
  if(strength<=out.gain)return
  out.gain=strength;out.pan=pan(eye,rx,rz,x,z);out.speed=speed
  out.cutoff=16000/(1+(d/58)**2);out.id=id;out.distance=d
  out.source={x,y,z}
 }
 function chairs(l,j,amount,time){
  const [x,y,z]=l.pts[j]
  if((x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2>94**2)return
  const speed=l.speed*rate,lead=leadTime(speed)
  offer(haul,x,y,z,79,.32*amount,l.slow===1?.84:1.04)
  if(time==null)return
  haul.moving=true
  for(const lane of l.towers[j-1].lanes){
   const {number,age}=passage(l,lane,time)
   // Travel time from each bank to the listener. Keep the two ropes
   // independent, even when two grips reach opposite banks together.
   const p=lane.point,r=dist(eye,p.x,p.y,p.z)
   const elapsed=age/rate-r/338-contactSync
   if(Math.abs(elapsed)>=lead||r>90)continue
   const gain=amount*fade(90,r)/(1+(r/15)**1.71)
   if(gain<.006)continue
   const grip=l.travel(lane.distance+Math.max(-1.3,Math.min(1.3,elapsed*speed)),lane.side)
   const seed=(l.id+17*j+5*number+(lane.side===1?0:7))%12
   haul.passes.push({id:lane.id,number,seed,speed,offset:elapsed+lead,gain,
    pan:pan(eye,rx,rz,grip.x,grip.z),cutoff:14400/(1+(r/26)**2)})
  }
 }
 function cable(a,b,dip,speed,amount,seat=false){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
  const t=limit(((eye.x-a[0])*dx+(eye.y-a[1])*dy+(eye.z-a[2])*dz)/(dx*dx+dy*dy+dz*dz||1))
  const y=a[1]+dy*t-4*dip*t*(1-t)
  offer(seat?haul:wire,a[0]+t*dx,y,a[2]+t*dz,seat?57:86,(seat?.105:.31)*amount,speed)
 }
 function buttons(l,amount,time){
  const b=l.button
  for(const [index,event] of b.events.entries()){
   const {point:p,kind,id}=event
   const r=dist(eye,p.x,p.y,p.z)
   if(r>75)continue
   if(kind==='launch')offer(bullwheel,p.x,p.y,p.z,68,.37*amount,.96+l.id%11*.009)
   if(kind==='spring')offer(haul,p.x,p.y,p.z,49,.16*amount,.81)
   if(time==null)continue
   bullwheel.moving=true
   const number=Math.round((time+b.epoch-event.t)/b.step)
   if(!b.occupied(number))continue
   const offset=cueLead+(time-b.departure(number)-event.t)/rate-r/338-contactSync
   if(offset<0||offset>=frameLength)continue
   const level=kind==='rack'?.34:kind==='launch'?1.06:event.side>0?1.18:.91
   const gain=level*amount*fade(75,r)/(1+(r/16)**1.85)
   if(gain<.006)continue
   const seed=((l.id+number+index)%3+3)%3
   bullwheel.passes.push({id,number,kind,seed,speed:1,offset,gain,pan:pan(eye,rx,rz,p.x,p.z),cutoff:(kind==='rack'?4800:15400)/(1+(r/26)**2)})
  }
  // The return station idles, without the latch or the drive motor.
  const [x,y,z]=l.pts.at(-1)
  offer(haul,x,y,z,53,.29*amount,.75)
 }
 function scan(l,amount,time){
  if(l.button)return buttons(l,amount,time)
  const {pts,big,tri,seat,gondola,rail}=l
  const small=!(big||tri||seat||gondola||rail)
  const speed=tri||big?.76:seat&&l.slow===1?.93:gondola?1.08:small?1.16:1
  const scale=amount*(small?.4:1)
  for(let j=0;j<pts.length;j++){
   const [x,y,z]=pts[j]
   if(!j||j===pts.length-1)offer(motor,x,y,z,big||tri?286:small?87:196,.8*scale,speed,pts[j])
   else if(seat)chairs(l,j,amount,time)
   else if(!l.belt&&!rail)offer(roller,x,y,z,small?37:big||tri?111:77,.67*scale,speed,pts[j])
  }
  if(small)return
  if(l.line)for(let k=1;k<l.line.length;k++)cable(l.line[k-1],l.line[k],0,speed,scale)
  else for(const s of l.spans)cable(s.a,s.b,s.dip,speed,scale,seat)
 }
 for(const l of high)scan(l,1)
 for(const s of sectors)if(s.amount>0&&s.scene&&eye.x>s.x-300&&eye.x<s.x+s.w+300&&eye.z>s.z-300&&eye.z<s.z+s.w+300)
  for(const l of s.scene.paths)scan(l,s.amount,s.gripTime)
 // Low-passed, slower wheel noise gives the rope a separate hum.
 wire.speed=.47*(wire.speed||1)
 wire.cutoff=540
 haul.cutoff=Math.min(haul.cutoff??4500,4500)
 return {motor,roller,wire,haul,bullwheel}
}

// Read the current CPU instance transforms. Hidden routes, resting parties
// and off-screen surveys leave no stale skier positions in the mix.
function skiers(eye,rx,rz,people,sectors){
 const edge={gain:0},step={gain:0}
 function sample(mesh,out,radius,strength,rate){
  if(!mesh?.visible||!mesh.count)return
  const m=mesh.instanceMatrix.array
  const trail=mesh.geometry?.attributes.who?.array,traffic=mesh.instanceColor?.array
  for(let k=12;k<mesh.count*16;k+=16){
   const x=m[k],y=m[k+1],z=m[k+2]
   if(Math.abs(x-eye.x)>radius||Math.abs(z-eye.z)>radius)continue
   const d=dist(eye,x,y,z)
   if(d>=radius)continue
   // The background walking loop is a snow scuff.
   if(mesh===people?.boot&&terraceFloor(x,z,null)!==null)continue
   // The skier transforms use YXZ. Read the lean across the fall line
   // independently of heading and scale. Edges bite harder in a turn.
   const lean=out===edge?limit(Math.abs(Math.atan2(m[k-11],m[k-7]))*1.9):0
   // Match the visible fade at the start and end of a route and beside
   // lift approaches. Piste traffic stores this in the red instance channel.
   const i=k>>4,cover=trail?trail[i*4+3]:traffic?traffic[i*3]:1
   const level=cover*fade(radius,d)*strength*(out===edge?.72+.34*lean:1)
   if(level>out.gain){
    out.gain=level;out.pan=pan(eye,rx,rz,x,z)
    out.speed=rate*(1+.055*lean)
    out.cutoff=(9800+4600*lean)/(1+(d/25)**2)
    out.source={x,y:y+1,z}
   }
  }
 }
 sample(people?.ski,edge,53,.81,1)
 sample(people?.skin,step,34,.68,.86)
 sample(people?.boot,step,28,.62,.73)
 for(const s of sectors)if(s.amount>0&&s.scene?.people)
  for(const mesh of s.scene.people)sample(mesh,edge,42,.69*s.amount,1.05)
 return {edge,step}
}

export function landscape({eye,rx,rz,ground,height,canopy,sectors=[],high=[],people,flight=false,still=false,rider,rate=1,rail=[],night=0,grooming}){
 const {x,y,z}=eye,clear=Math.max(0,y-ground)
 const near=fade(410,clear),alpine=smooth(1300,3570,y)
 const perches=[]
 const trees=y<2410&&clear<410?treeCover(x,z,canopy,sectors,perches)*near*(1-smooth(1910,2390,y)):0
 const open=clear>400?1:exposure(eye,height)
 let valley=0,bearing=0,ice=0,icePan=0
 for(const [a,b,c,r] of towns){
  const q=fade(r,Math.hypot(x-a,z-c))*fade(840,Math.abs(y-b))
  if(q>valley){valley=q;bearing=pan(eye,rx,rz,a,c)}
 }
 if(clear<480)for(const [a,c,w,h] of glaciers){
  const q=fade(1,Math.hypot((x-a)/w,(z-c)/h))*fade(480,clear)
  if(q>ice){ice=q;icePan=pan(eye,rx,rz,a,c)}
 }
 const {motor,roller,wire,haul,bullwheel}=mechanisms(eye,rx,rz,sectors,high,rate)
 let rack={gain:0}
 for(const train of rail){
  const {x,y,z,pace,tunnel}=train
  const range=fade(203,dist(eye,x,y,z))
  const gain=.64*range*pace*(tunnel?.22:1)
  if(gain>rack.gain)rack={gain,pan:pan(eye,rx,rz,x,z),cutoff:tunnel?680:train.valley?950+2600*range:1200+5400*range,
   speed:(train.valley?1.32:1)*(.55+.45*pace)*(1+.09*(rate-1))}
 }
 const {edge,step}=still?{edge:{gain:0},step:{gain:0}}:skiers(eye,rx,rz,people,sectors)
 for(const voice of [motor,roller,haul,bullwheel,edge,step])shelterSound(eye,voice,height)
 // Leave the sound of the latch clear of skis passing the base.
 // Keep the first-person skier's own edges at full level.
 edge.gain*=1-.62*smooth(.06,.3,bullwheel.gain)
 const brake={gain:0},contacts={gain:0},gear={gain:0}
 let rush=0,underfoot={gain:0}
 if(rider){
  // The rider is separate from instanced traffic. Use speed along the
  // ski track, independent of orbit velocity, frame time and replay rate.
  const {own,x,z}=rider,walking=rider.tour&&rider.tour.kind!=='ski',speed=walking?0:rider.speed,turn=limit(Math.abs(rider.lean)*1.75),slide=limit(rider.skid)
  const direction=own?0:pan(eye,rx,rz,x,z)
  if(rider.gear){
   const {member,sit,wait,x,y,z}=rider.gear
   const near=own&&member===2
   Object.assign(gear,{member,sit,wait,gain:near?.44:.36*fade(24,dist(eye,x,y,z)),
    pan:near?.12:pan(eye,rx,rz,x,z),cutoff:near?11500:9200})
  }
  const kind=rider.tour?.kind
  // The rock and steel approach has its own two-person contact track.
  if(!still&&!rider.air?.airborne&&!rider.tour?.climb&&(kind==='skin'||kind==='boot'||rider.stroke!=null)){
   const reach=own?1:.76*fade(40,Math.hypot(x-eye.x,z-eye.z))
   // A walking boot lands at π/2 and every half-cycle thereafter.
   // In free skiing both tips touch at 19% of the push animation.
   if(walking)Object.assign(contacts,{kind,phase:rider.tour.phase/Math.PI+.5,
    elapsed:rider.tour.elapsed,gain:reach*rider.tour.go*(kind==='boot'?.54:.38)})
   else Object.assign(contacts,{kind:'push',phase:rider.stroke,
    gain:.52*reach*(1-slide)*(1-smooth(.13,.45,Math.abs(rider.lean)))})
   if(kind==='boot'){
    // Sample the planted boot, which crosses the ramp lip before the hips.
    const k=Math.floor(contacts.phase)%2?1:-1
    const lead=.29*(rider.tour.stride??1)*footfall(rider.tour.phase,k).lead
    const X=Math.sin(rider.yaw),Z=Math.cos(rider.yaw)
    contacts.wood=terraceFloor(x+lead*X+k*.115*Z,z+lead*Z-k*.115*X,null)!==null
   }
   contacts.pan=direction
   contacts.width=own?.27:.08
  }
  if(kind==='skin'&&!still){
   // Skins sliding forward, once a step.
   const pulse=.35+.65*Math.abs(Math.cos(rider.tour.phase||0)),gain=(own?.62:.5)*rider.tour.go*pulse
   if(gain>step.gain){step.gain=gain;step.pan=direction;step.speed=.86;step.cutoff=8200}
  }
  if(!walking){
   const firm=grooming?groomed(Math.max(trailGrooming(x,z),grooming(x,z))):1
   underfoot=skiContact(rider,direction,firm)
   underfoot.reflect=()=>skiReturn(eye,rx,rz,height)
  }
  const moving=walking||rider.air?.airborne?0:smooth(.15,4,speed),pace=smooth(2,26,speed)
  rush=(own?1:.85)*smooth(0,28,speed)
  const carve=(own?1:.75)*moving*(.39+.22*pace+.27*turn+.27*(rider.air?.sink||0))*(1-.77*slide)
  if(carve>edge.gain){
   edge.gain=Math.min(1,carve)*(.72+.28*underfoot.firm);edge.pan=direction;edge.speed=.72+.27*pace+.07*turn+.11*underfoot.firm
   edge.cutoff=(5400+5600*pace+4100*turn)*(.32+.68*underfoot.firm)
  }
  // The moving tails throw the spray across the skier's path. Use the
  // actual slip angle, including a skid begun while still in a turn.
  if(underfoot.ground&&slide>0){
   const slip=rider.course==null?0:Math.sin(rider.yaw-rider.course)
   brake.pan=own?.47*slip:direction
   brake.gain=(own?.84:.68)*smooth(.015,.39,slide)*(.73+.27*underfoot.firm)
   brake.speed=.84+.16*pace+.07*underfoot.firm+.045*Math.sin(x*.31+z*.58)
   brake.cutoff=2400+pace*2600+underfoot.firm*(5300+2300*Math.abs(slip))
  }
 }
 const airflow=(.27+.38*alpine+.06*(flight?1:0))*open*(1-.63*trees)*(1-.55*smooth(620,3200,clear))
 // Leave room for the ridge wind while making speed audible in sheltered runs.
 const windGain=airflow+(.68-.56*airflow)*rush
 const arve=river(eye,rx,rz,height)
 const bearingTo=p=>pan(eye,rx,rz,p.x,p.z)
 const finch={gain:perches.length?.23*trees*fade(95,clear)*(1-night)*(1-.75*rush):0,perches,
  locate:p=>({pan:bearingTo(p),gain:fade(93,Math.hypot(x-p.x,z-p.z))})}
 return {
  arve,finch,contacts,gear,underfoot,
  wind:{gain:windGain,cutoff:1800+10000*open*(1-.72*trees)+3600*rush,speed:.9+.14*alpine+.26*rush},
  spruce:{gain:.45*trees},valley:{gain:.43*valley*(1-.65*arve.gain),pan:bearing*.35,cutoff:2900},
  bell:{gain:.35*valley,pan:bearing},ice:{gain:.62*ice,pan:icePan*.74,reflect:()=>iceReturn(eye,height),bearingTo},
  drive:motor,rollers:roller,wire,haul,bullwheel,rack,edges:edge,steps:step,brake
 }
}
