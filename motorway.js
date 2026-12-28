import {borePoint,boreScene,limit} from './bore.js'
import * as T from 'three'
import {drawing,mountainMaterial,white,iron,slate,snow} from './architecture.js'
import {movingShadowLayer} from './shadows.js'
import {roads,west,climb,east,plazaHeight} from './blanche.js'
import {platform} from './tunnel.js'

const {cos,sin,PI,min,max}=Math
const sides=[-1,1],concrete=0xa7a6a0,metal=0xaeb4bc,blue=0x15538d,asphalt=0x49494b
// st is in metres across and along the carriageway. Keep lines and
// tyre wear attached to the bends, including across chunk boundaries.
const surface=`
  }else if(code>=240&&code<=244){
   float x=abs(st.x),px=max(.01,fwidth(st.x));
   float edge=code==241?2.36:code==243?5.25:code==244?7.2:3.64;
   float gap=abs(x-edge);
   float dash=step(.657,fract(st.y/13.));
   float line=code==241?0.:code==243?abs(x-1.75):x;
   if(code!=241&&(code==240||dash>.5))gap=min(gap,line);
   if(code==244&&dash>.5)gap=min(gap,abs(x-3.6));
   float stripe=(1.-smoothstep(.064,.094+px,gap))*min(1.,.24/px);
   float wheel=abs(fract((x+(code==241?1.8:0.))/1.8)-.5);
   c*=.81+.23*smoothstep(.02,.35,wheel)+.21*dust;
   c=mix(c,vec3(.91,.91,.86),stripe);
   c=mix(c,vec3(.82,.88,.93),.85*smoothstep(edge+.24,edge+.94,x+.45*dust));
  }else if(code==245){
   glow=base*1.3;
  `
function roadSection(line,from,to,labels){
 const {points,sample}=line
 const g=drawing(labels),{quad,box,at,beam,sign}=g
 const origin=points[from]
 function offset(p,r,h){
  return [p.x-origin.x-sin(p.a)*r,p.y-origin.y+h,p.z-origin.z+cos(p.a)*r]
 }
 function local(p,fn){at(...offset(p,0,0),p.a+PI/2,fn)}
 for(let i=from;i<to;i++){
  const p=points[i],q=points[i+1],bridge=p.t>0
  const exit=p.t<0&&q.t>=0,enter=p.t<0&&points[i-1]?.t>=0
  const underpass=p.t<0&&p.x>-1300&&p.z<-1600
  if(p.t<0&&!underpass&&!enter&&!exit)continue
  const strip=(a,h,b,k,col,kind=0,lod=0)=>quad(offset(p,p.w*a,h),offset(q,q.w*a,h),
   offset(q,q.w*b,k),offset(p,p.w*b,k),col,kind,lod)
  const code=p.n===2&&line===climb?240:240+p.n
  quad(offset(p,-p.w,0),offset(q,-q.w,0),offset(q,q.w,0),offset(p,p.w,0),asphalt,code,0,
   [-p.w,p.d,-q.w,q.d,q.w,q.d,p.w,p.d])
  for(const s of sides){
   strip(s,0,s,bridge?-1.5:p.x<-6000?-9:-3,bridge?concrete:0x827d77)
   if(p.t<0)continue
   const split=line!==climb&&s===-1&&(p.w<4||p.d<130&&line===west||line===east&&p.d>east.length-130)
   if(split||line===climb&&p.x>-944&&p.z>-830)continue
   strip(s,.04,s,.25,concrete,0,1)
   strip(s,.25,s*.963,.26,white,snow,1)
   strip(s*.963,.26,s*.963,0,slate,0,1)
   strip(s*.969,.51,s*.969,.84,metal,0,1)
   strip(s*.969,.84,s,.88,white,snow,1)
   strip(s*.969,.66,s*.969,.70,slate,0,2)
  }
  if(bridge){
   strip(-1,-1.5,1,-1.5,slate)
   for(const s of sides)strip(s*.64,-1.5,s*.64,-2.5,iron)
  }
  if(underpass){
   for(const s of sides)strip(s,-.5,s,5.76,concrete)
   strip(-1,5.75,1,5.75,slate)
   strip(-1,6.42,1,6.42,white,snow)
   if(enter||exit)local(enter?p:q,()=>{
    box(0,6.09,0,7.4,.71,.36,metal)
    box(0,6.87,0,7.4,.12,.17,iron,0,1)
   })
  }else if(enter||exit){
   const end=enter?p:q
   at(...offset(end,0,0),end.a+(enter?1:-1)*PI/2,()=>{
    const r=end.w+.2,depth=end.x<-8000?13:7,centre=(1-depth)/2
    box(0,7.4,centre,2*r+5,2.1,depth,concrete)
    box(0,8.52,centre,2*r+5.25,.25,depth+.3,white,snow)
    box(0,3,-6,2*r+.4,7,.2,0x10131a)
    for(const s of sides){
     box(s*(r+1),2,centre,2,9,depth,concrete)
     box(s*r,2.7,-2.4,.13,5.6,6,0x545353)
     box(s*(r-.7),6.25,-3,.19,.09,6,white,251,1)
     for(let j=0;j<5;j++)box(s*(r+.48),j*.56+.4,.54,.35,.3,.06,0xdb5339,0,2)
    }
   })
  }
 }
 for(let d=Math.ceil(origin.d/4)*4;d<points[to].d;d+=4){
  const p=sample(d)
  if(p.t<0)continue
  local(p,()=>{
   if(p.t>0&&d%40===0){
    box(0,-2.4,0,p.w*1.56,1.65,3,concrete)
    for(const s of sides)box(s*p.w*.46,-44,0,1.75,83,2.24,concrete)
   }
   for(const s of sides){
    if(line===climb&&p.x>-944&&p.z>-830||s<0&&line!==climb&&p.w<4)continue
    box(s*(p.w-.09),.51,0,.115,.85,.14,iron,0,2)
    if(d%24===0){
     box(s*p.w,.96,0,.13,.69,.14,white,0,1)
     box(s*p.w,1.15,.082,.14,.12,.04,s<0?0xffbe38:0xec573c,0,2)
    }
   }
  })
 }
 const signs=line===east?[[2750,'CHAMONIX'],[8720,'LES HOUCHES'],[13460,'TUNNEL DU MONT BLANC']]:
  line===west?[[1560,'GENÈVE'],[7560,'LE FAYET']]:[[540,'TUNNEL DU MONT BLANC'],[2610,'PÉAGE   500 m']]
 for(const [d,label] of signs)if(d>=origin.d&&d<points[to].d)local(sample(d),()=>{
  for(const s of sides)box(s*(line===climb?6.2:5),3.2,0,.21,7,.23,metal)
  box(0,6.45,0,line===climb?12.6:10.2,.43,.33,metal)
  box(0,6.53,.22,8.6,1.89,.16,white)
  sign(label,0,6.71,.36,8.42,1.27,white,blue)
  sign('N 205',0,7.82,.29,2.35,.76,white,0xb62428)
  for(const s of sides){
   box(s*1.9,6.01,.35,.11,.62,.08,white,0,1)
   for(const k of sides)beam([s*1.9,5.72,.35],[s*1.9+k*.29,6,.35],.11,white,1)
  }
 })
 return {geometry:g.geometry(),origin}
}
export function carriageways(labels){
 const result=[]
 for(const line of roads){
  const p=line.points
  for(let i=0;i<p.length-1;){
   let end=i+1
   while(end<p.length-1&&p[end].d-p[i].d<360)end++
   result.push(roadSection(line,i,end,labels))
   i=end
  }
 }
 return result
}

// Vehicles point along local +X. Keep the tyres and light clusters in the
// close range while the body and tinted windows carry the silhouette.
function vehicle(col,truck){
 const g=drawing([]),{box,loft,at}=g
 if(truck){
  box(0,.82,0,10.9,.46,2.1,iron)
  box(-1.36,2.42,0,8.48,2.69,2.47,col)
  box(4.21,1.39,0,2.36,1.42,2.42,white)
  box(4.21,2.54,0,2.25,.99,2.36,0x293d4b,250)
  loft(4.21,3.04,0,2.39,2.43,3.86,3.65,0,1.65,2.27,white)
  for(const s of sides){
   box(-1.36,1.5,1.24*s,8.47,.115,.045,0xffdb69,0,1)
   box(4.79,2.52,1.41*s,.17,.48,.19,iron,0,1)
   box(4.79,2.68,1.3*s,.082,.08,.42,metal,0,2)
   box(3.45,2.52,1.18*s,.11,1.05,.08,white,0,2)
   box(-5.65,2.45,.49*s,.045,2.51,.062,metal,0,1)
   for(let j=0;j<4;j++)box(-5.65,1.48+j*.63,1.08*s,.04,.13,.24,metal,0,2)
  }
  box(5.41,1.49,0,.07,.87,1.78,iron,0,1)
  box(5.47,1.12,0,.05,.14,.53,white,0,2)
  for(let i=0;i<5;i++)box(5.46,1.28+.14*i,0,.046,.048,1.64,metal,0,1)
 }else{
  box(0,.52,0,4.36,.51,1.81,col)
  loft(0,.76,0,4.36,1.81,-.05,.94,0,4.09,1.75,col)
  loft(-.32,.93,0,3.17,1.71,-.41,1.52,0,1.95,1.45,0x243546,250)
  box(-.41,1.54,0,2.01,.095,1.5,col)
  box(2.19,.51,0,.06,.26,1.06,0x15181c,0,1)
  box(2.23,.51,0,.04,.124,.43,white,0,2)
  for(const s of sides){
   box(2.16*s,.324,0,.14,.14,1.82,iron,0,1)
   for(const k of sides)g.beam([-.32+s*1.58,.93,k*.855],[-.41+s*.975,1.52,k*.725],.079,col,1)
  }
  for(const s of sides){
   box(-.36,1.23,s*.81,.095,.57,.085,iron,0,1)
   box(.71,1.06,s*.97,.26,.12,.19,col,0,1)
  }
 }
 const r=truck?.48:.322
 for(const s of sides){
  for(const x of truck?[-4.34,-3.17,1.58,4.25]:[-1.42,1.42]){
   at(x,r,s*(truck?1.06:.8),0,()=>{
    for(let i=0;i<8;i++){
     const a=PI*i/4,b=a+PI/4,p=(a,z)=>[r*cos(a),r*sin(a),z]
     g.quad(p(a,-.14),p(a,.14),p(b,.14),p(b,-.14),0x16171b,0,1)
     g.quad(p(a,s*.14),p(b,s*.14),[0,0,s*.14],[0,0,s*.14],0x19191c,0,1)
    }
    box(0,0,s*.144,r*.95,r*.95,.03,metal,0,2)
   })
  }
  box(truck?5.42:2.19,truck?.98:.68,s*(truck?.94:.642),.06,.14,.4,white,251)
  box(truck?-5.62:-2.2,truck?1.23:.65,s*(truck?.94:.68),.065,.16,.34,0xbc2315,245)
 }
 box(truck?-5.61:-2.2,truck?1.28:.52,0,.05,.14,.48,white,0,1)
 return g.geometry()
}

// Join the centre toll channel to the inbound lane and carry the return
// stream around the north of the fan. End under the roof, out of sight.
const inbound=[[-851,-798],[-835,-796],[-812,-789],[-801,-786],[-791.39,-790],[-781,-796],
 [-773.2,-800.5],[-770,-804],[-767,-812],[-763,-817.7],[-757,-819.18],[-747,-819.18]]
const outbound=[[-747,-822.82],[-758,-822.82],[-793,-825],[-817,-825],[-845,-819],[-883,-809],[-928,-793]]
function channel(path){
 const curve=new T.CatmullRomCurve3(path.map(([x,z])=>new T.Vector3(x,plazaHeight(x)+.021*max(0,x+757),z)))
 const length=curve.getLength()
 return {length,sample(d){
  const u=min(1,max(0,d/length)),p=curve.getPointAt(u),a=curve.getTangentAt(u)
  return {...p,speed:5,a:Math.atan2(a.z,a.x),slope:Math.asin(a.y)}
 }}
}
const fan=channel(inbound),bypass=channel(outbound)
const merge=east.points.find(p=>p.n===1).d,split=west.points.find(p=>p.n===2).d
const tunnelTime=(limit-10)/18
function travelTime(returning){
 return (returning?west:east).length/23+(climb.length-(returning?130:45))/12+(returning?bypass:fan).length/5+tunnelTime
}
export function trafficPose(time,returning,outer){
 const side=returning?-1:1,way=returning?west:east
 const D=returning?climb.length-130:climb.length-45
 const entry=D/12,last=entry+(returning?bypass:fan).length/5
 const run=way.length/23
 // Chainage increases toward the tunnel on both sides. Outbound
 // vehicles traverse it in reverse, from the bore down to Les Égratz.
 const cycle=travelTime(returning)
 const t=((side*time+run)%cycle+cycle)%cycle-run
 if(t>=last){
  const s=min(limit,10+(t-last)*18),p=borePoint(s,side*1.82)
  const blend=1-T.MathUtils.smoothstep(s,10,20)
  p.x+=blend*(s-757-p.x)
  p.z+=blend*(-821+side*1.82-p.z)
  p.a*=1-blend
  p.depth=s;p.speed=18
  if(returning){p.a+=PI;p.slope*=-1}
  return p
 }
 if(t<0){
  const d=returning?-t*23:way.length+t*23
  const lane=(outer?-1:1)*1.76*T.MathUtils.smoothstep(returning?d-split:merge-d,0,66)
  const m=way.sample(d,lane+1.95*(1-T.MathUtils.smoothstep(-t*23,0,29)))
  // The divided lines meet the ramp at one survey node with three
  // different bearings. Join the offset lanes to a common tangent.
  if(t> -1){
   const f=1-T.MathUtils.smoothstep(-t*23,0,22)
   const start=climb.sample(0,side*1.95)
   m.x+=f*(start.x+23*t*cos(start.a)-m.x)
   m.z+=f*(start.z+23*t*sin(start.a)-m.z)
   m.a+=f*Math.atan2(side*sin(start.a-m.a),side*cos(start.a-m.a))
  }
  m.speed=23
  return m
 }
 if(t>=entry)return returning?bypass.sample((last-t)*5):fan.sample((t-entry)*5)
 const d=t*12,p=climb.sample(d,side*1.95)
 p.speed=12
 const f=T.MathUtils.smoothstep(d,D-48,D),target=returning?bypass.sample(bypass.length):fan.sample(0)
 const end=climb.sample(D,side*1.95)
 for(const key of ['x','y','z'])p[key]+=f*(target[key]-end[key])
 if(returning){p.a+=PI;p.slope*=-1}
 return p
}

export function orientVehicle(m,p){
 m.position.copy(p)
 m.rotation.set(0,-p.a,p.slope,'YXZ')
}
export function motorway(scene,camera,u,extra){
 const inside=boreScene(scene,camera)
 const labels=[],pieces=[platform(labels),...carriageways(labels)]
 const mat=mountainMaterial(labels,u,extra,'Arial, sans-serif',surface)
 function mesh(g,moving){
  const m=new T.Mesh(g,mat)
  m.layers.enable(moving?movingShadowLayer:1)
  if(moving)m.layers.enable(3)
  m.visible=false;scene.add(m)
  return m
 }
 for(const s of pieces){
  s.mesh=mesh(s.geometry,false)
  s.mesh.position.copy(s.origin)
  s.center=s.geometry.boundingSphere.center.clone().add(s.mesh.position)
 }
 const models=[white,0x9d2933,0x285379,0x4c575c,0xd7d8db,0xde8f23,0x192939,0x356390,0xbb4336,white].map((c,i)=>vehicle(c,i>6))
 // Far models share vertex buffers but use a shorter draw range.
 const distant=models.map(g=>{
  const reduced=new T.BufferGeometry()
  reduced.setIndex(g.index)
  for(const [name,attr] of Object.entries(g.attributes))reduced.setAttribute(name,attr)
  reduced.setDrawRange(0,g.userData.counts[0])
  reduced.boundingSphere=g.boundingSphere
  return reduced
 })
 const cars=[]
 for(const returning of [false,true]){
  const interval=travelTime(returning)/144
  for(let i=0;i<144;i++){
   const k=(i*17+(returning?3:0))%10
   cars.push({m:mesh(models[k],true),k,returning,outer:k<3,offset:i*interval+(returning?4:0)})
  }
 }
 // Parked vehicles give the two service yards scale, even in still mode.
 for(const [x,z,a,k] of [[-829,-767,-.34,7],[-825,-763,-.34,9],[-821,-759,-.34,8],
  [-788.56,-799.1,-PI/6,1],[-782.1,-787.93,-PI/6,3],
  [-818,-755,-.39,2],[-814,-751,-.39,3],[-810,-747,-.39,0],[-751,-885,-.64,8],
  [-804.5,-865,PI/2,1],[-798.5,-865,PI/2,0],[-795.5,-865,PI/2,6]]){
  const m=mesh(models[k],false)
  m.position.set(x,plazaHeight(x)+.021*max(0,x+757),z);m.rotation.set(0,-a,x<-806?.073*cos(a):0,'YXZ')
  cars.push({m,k,parked:true})
 }
 const traffic=[]
 function update(time,still,underground){
  traffic.length=0
  inside(underground)
  let awake=false
  for(const {mesh,center,geometry:g} of pieces){
   const d=camera.position.distanceTo(center)-g.boundingSphere.radius
   mesh.visible=!underground&&d<4200
   g.setDrawRange(0,g.userData.counts[d<180?2:d<620?1:0])
  }
  const eye=camera.position
  const nearby=underground||eye.y<2430&&eye.x<450&&eye.z>-4950&&eye.z<1540
  for(const car of cars){
   const {m,k,offset,returning,outer,parked}=car
   if(!nearby){m.visible=false;continue}
   if(!parked){
    const p=trafficPose((still?0:time)+offset,returning,outer)
    orientVehicle(m,p)
    if(!still&&m.position.distanceToSquared(eye)<360**2){
     car.pose=p
     traffic.push(car)
    }
   }
   const d=m.position.distanceTo(camera.position)
   m.visible=d<(underground?420:1020)
   if(m.visible)m.geometry=d<235?models[k]:distant[k]
   if(m.visible&&!parked&&!still)awake=true
  }
  return awake
 }
 return {update,traffic}
}
