import * as T from 'three'
import {launch} from './airs.js'

// Illustrative lines in resort survey coordinates. The distances on each
// table are horizontal metres from lip to knuckle, not vertical drops.
// The Col tow separates the learning line from the medium and large lines.
const sites={
 balme:[6821,-14933,-.74,.673,[
  ['Summit Park L',3,175,-58,211,14,[[54,11,1],[134,11,2]]],
  ['Summit Park M',2,172,-31,245,13,[[46,5,1],[112,8,2],[182,8,3]]],
  ['Summit Park S',1,45,24,226,10.5,[[43,3,0],[98,4,1],[153,5,2]]]
 ]],
 montets:[5050,-7820,.32,-.947,[
  ['Grands Montets Snowpark',2,75,34,214,12,[[45,4,0],[104,5,1],[161,6,2]]]
 ]],
 houches:[-9160,1840,.992,.13,[
  ['Bellevue Snowpark S',1,4,-56,196,10.5,[[44,3,0],[99,4,1],[151,5,2]]],
  ['Bellevue Snowpark M',2,4,-34,171,13,[[49,5,1],[116,8,2]]]
 ]]
}
const {sin,cos,atan2,abs,min,max,round}=Math
const smooth=x=>{const t=max(0,min(1,x));return t*t*(3-2*t)}
export function parkLines(key){
 if(!sites[key])return []
 const [a,b,dx,dz,lines]=sites[key],yaw=atan2(dx,dz),X=sin(yaw),Z=cos(yaw)
 return lines.map(([name,level,start,side,length,speed,tables],i)=>{
  const x=a+X*start+Z*side,z=b+Z*start-X*side
  const at=(d,w=0)=>[x+X*d+Z*w,z+Z*d-X*w]
  const points=Array.from({length:Math.ceil(length/5)+1},(_,i)=>at(min(length,5*i)))
  return {name,id:name.toLowerCase().replaceAll(' ','-'),park:true,level,levels:new Set([level]),
   grade:['','Blue','Red','Black'][level],length,width:5,points,parts:[[-1-i,name,level,5,points]],
   at,speed,yaw,tables}
 })
}

// Sculpt the shared two-metre snow grid before upload. This keeps the
// rendered surface, free steering, shadows and the film on the same snow.
export function shapeParks(data,lines,height){
 const {x,z,n,field}=data
 for(const {at,yaw,length,tables,level,id} of lines){
  const [a,b]=at(0),X=sin(yaw),Z=cos(yaw)
  const features=tables.map(([d,size])=>[d,size,height(...at(d))+(size>=8?1.45:.65)])
  const [u,v]=at(length)
  for(let i=Math.floor((min(a,u)-x-12)/2);i<=(max(a,u)-x+12)/2;i++)
  for(let j=Math.floor((min(b,v)-z-12)/2);j<=(max(b,v)-z+12)/2;j++){
   const dx=x+2*i-a,dz=z+2*j-b,d=dx*X+dz*Z,w=abs(dx*Z-dz*X)
   if(d<0||d>length||w>=9)continue
   const k=4*(j*n+i),base=(field[k]*256+field[k+1])*.1
   const blend=smooth((9-w)/5)*smooth(d/8)*smooth((length-d)/8)
   let h=base
   for(const [lip,size,top] of features){
    const t=d-lip
    if(t< -26||t>size+27)continue
    const big=size>=8,slope=big?.32:level===1?.22:.29
    const grade=size===11?-.105:big?-.05:level===1?.065:.02
    // Smooth in-run, short inclined takeoff, dipped deck and a
    // rounded landing crest that rolls down into the transition.
    const lipDrop=big?0:.58
    const rise=t<0?-grade*t:t<size?-(big?.95:.52)*Math.sin(Math.PI*t/size)-lipDrop*t/size:-lipDrop-slope*(t-size)
    const weight=smooth((t+26)/18)*smooth((size+27-t)/16)
    h+=(top+rise-h)*weight*blend
   }
   // Four low rollers on the runout of the small line.
   const runout=d-183
   if(id==='summit-park-s'&&runout>0&&runout<24)h+=.32*blend*sin(Math.PI*runout/6)**2
   const y=round(h*10)
   field[k]=y>>8;field[k+1]=y&255;field[k+3]=max(field[k+3],round(255*blend))
  }
 }
}

// Anchor each air to the crest on the sampled grid. A missed or
// obstructed takeoff never gets a canned trick or a forced landing.
export function parkJumps(run,snow,solid){
 const {at,speed,yaw,tables}=run,jumps=[]
 for(const [lip,size,seq] of tables){
  let best,score=Infinity
  for(let i=-6;i<=5;i++){
   const d=lip+i*.2
   const j=launch(...at(d),yaw,speed,snow,solid,seq)
   if(!j||j.duration*speed<size+1)continue
   const target=size>=8?1.25:size>=5?.98:.81
   const error=abs(j.duration-target)+.02*abs(i)-(j.butter&&size<=5 ? .26 : 0)
   if(error<score){score=error;best={...j,d,size}}
  }
  if(best)jumps.push(best)
 }
 return jumps
}

export function trickChapters(jumps){
 return jumps.map(j=>{
  const label=j.butter?'Nose butter 360':j.trick[0].toUpperCase()+j.trick.slice(1)
  return [j.time-1.35,label+(j.withGrab?' + grab':'')]
 })
}

// A rolling start and a carved stop, with a constant approach speed
// through the tables. Sample at the piste film's 10 Hz clock.
export function parkFilm(run,h,solid){
 const {length,speed,at}=run
 const end=Math.ceil((length/speed+2)*10),coast=end/10-3
 const distance=t=>t<=2?speed*t*(.5+t/8):t<=coast?speed*(t-.5):
  speed*(coast-.5)+(length-speed*(coast-.5))*(1-(1-(t-coast)/3)**2)
 const dist=Array.from({length:end+1},(_,i)=>distance(i/10))
 const jumps=parkJumps(run,h,solid)
 for(const j of jumps)j.time=j.d/speed+.5
 const pace=dist.map((d,i)=>10*((dist[i+1]??d)-d))
 const path=Array.from({length:length+1},(_,i)=>at(i))
 const X=path.map(p=>p[0]),Z=path.map(p=>p[1])
 return {dist,jumps,pace,skids:end-12,X,Z,px:X,pz:Z,speed:X.map(()=>speed)}
}

// Color-coded flags, dyed approach lines, and a box or rail alongside
// the jump line. Keep hard features out of the landing corridor.
export function parkFixtures(lines,height,add,edges){
 const p=new T.Vector3(),v=new T.Vector3(),q=new T.Quaternion(),forward=new T.Vector3(0,0,1)
 for(const {level,tables,at,yaw} of lines){
  const color=[0,0x0981e5,0xe53036,0x162336][level]
  function bar(d,e,w,y,width,thick,c){
   const [x,z]=at(d,w),[a,b]=at(e,w)
   p.set(x,height(x,z)+y,z);v.set(a,height(a,b)+y,b).sub(p)
   const size=v.length()
   p.addScaledVector(v,.5)
   add('block',p.x,p.y,p.z,q.setFromUnitVectors(forward,v.normalize()),600,width,thick,size,c)
  }
  for(const [d,size] of tables){
   for(const side of [-1,1]){
    const [x,z]=at(d,3.8*side),base=height(x,z)
    add('block',x,base+1.08,z,yaw,650,.05,2.4,.05,0x293449)
    const [a,b]=at(d,4.14*side)
    add('block',a,base+1.59,b,yaw,600,.67,1.31,.04,color)
    for(const dy of [1.32,1.59,1.86])add('block',a,base+dy,b,yaw,400,.46,.075,.05,0xffffff)
    edges.poles.push({x,z})
    for(let i=-6;i<size+4;i++)bar(d+i,d+i+1,side*3,.04,.12,.04,0x319dd1)
   }
  }
  const length=level===1?2.5:level===2?6:4,side=level===3?-1:1
  for(const d of [22,tables[0][0]+31]){
   const w=side*4.8,rail=level===3
   bar(d,d+length,w,rail?.65:.23,rail?.12:.67,rail?.14:.47,color)
   bar(d,d+length,w,rail?.73:.49,rail?.13:.71,.055,0x182b3d)
   for(let i=0;i<=length;i+=.5){
    const [x,z]=at(d+i,w)
    edges.poles.push({x,z})
    if(rail&&i%2===0)add('block',x,height(x,z)+.3,z,yaw,420,.1,.7,.1,color)
   }
  }
 }
}
