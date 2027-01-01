import * as T from 'three'

// Illustrative lines in resort survey coordinates. The distances on each
// table are horizontal metres from lip to knuckle, not vertical drops.
// The Col tow separates the learning line from the medium and large lines.
const sites={
 balme:[6821,-14933,-.74,.673,[
  ['Summit Park L',3,109,-58,295,[[120,11],[200,11]],[49,164]],
  ['Summit Park M',2,98,-31,335,[[120,5],[186,8],[256,8]],[45,206]],
  ['Summit Park S',1,45,24,239,[[43,3],[98,4],[153,5]],[52,125]]
 ]],
 montets:[5050,-7820,.32,-.947,[
  ['Grands Montets Snowpark',2,75,34,237,[[45,4],[104,5],[161,6]],[29,65]]
 ]],
 houches:[-9160,1840,.992,.13,[
  ['Bellevue Snowpark S',1,4,-56,218,[[44,3],[99,4],[151,5]],[51,72]],
  ['Bellevue Snowpark M',2,4,-34,195,[[49,5],[116,8]],[75]]
 ]]
}
const {sin,cos,atan2,abs,min,max,round}=Math
const smooth=x=>{const t=max(0,min(1,x));return t*t*(3-2*t)}
export function parkLines(key){
 if(!sites[key])return []
 const [a,b,dx,dz,lines]=sites[key],yaw=atan2(dx,dz),X=sin(yaw),Z=cos(yaw)
 return lines.map(([name,level,start,side,length,tables,features],i)=>{
  const x=a+X*start+Z*side,z=b+Z*start-X*side
  const at=(d,w=0)=>[x+X*d+Z*w,z+Z*d-X*w]
  const points=Array.from({length:Math.ceil(length/5)+1},(_,i)=>at(min(length,5*i)))
  return {name,id:name.toLowerCase().replaceAll(' ','-'),park:true,level,levels:new Set([level]),
   grade:['','Blue','Red','Black'][level],length,width:5,points,parts:[[-1-i,name,level,5,points]],
   at,yaw,tables,features}
 })
}

// Sculpt the shared two-metre snow grid before upload. This keeps the
// rendered surface, free steering, shadows and the film on the same snow.
export function shapeParks(data,lines,height){
 const {x,z,n,field}=data
 for(const {at,yaw,length,tables,level,id,features:rails} of lines){
  const [a,b]=at(0),X=sin(yaw),Z=cos(yaw)
  const features=tables.map(([d,size])=>[d,size,height(...at(d))+(size>=8?1.45:.65)])
  // Groom a straight run-in and runout for standalone rails.
  const decks=rails.filter(d=>tables.every(([lip])=>abs(d-lip)>35)).map(d=>{
   const y=height(...at(d)),slope=(height(...at(d-9))-height(...at(d+19)))/28
   return [d,y,slope]
  })
  const [u,v]=at(length)
  for(let i=Math.floor((min(a,u)-x-12)/2);i<=(max(a,u)-x+12)/2;i++)
  for(let j=Math.floor((min(b,v)-z-12)/2);j<=(max(b,v)-z+12)/2;j++){
   const dx=x+2*i-a,dz=z+2*j-b,d=dx*X+dz*Z,w=abs(dx*Z-dz*X)
   if(d<0||d>length||w>=9)continue
   const k=4*(j*n+i),base=(field[k]*256+field[k+1])*.1
   const blend=smooth((9-w)/5)*smooth(d/8)*smooth((length-d)/8)
   let h=base
   for(const [start,y,slope] of decks){
    const t=d-start
    h+=(y-t*slope-h)*smooth((t+19)/10)*smooth((29-t)/10)*blend
   }
   for(const [lip,size,top] of features){
    const t=d-lip
    if(t< -31||t>size+27)continue
    const big=size>=8,slope=big?.32:level===1?.22:.29
    const grade=size===11?-.09:big?-.06:level===1?.065:.02
    // Smooth in-run, short inclined takeoff, dipped deck and a
    // rounded landing crest that rolls down into the transition.
    const lipDrop=big?.55:.58
    const rise=t<0?-grade*t:t<size?-(big?.4:.52)*Math.sin(Math.PI*t/size)-lipDrop*t/size:-lipDrop-slope*(t-size)
    const transition=size===6?23:18
    const weight=smooth(1+(t+8)/transition)*smooth((size+27-t)/16)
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

export function trickChapters(jumps){
 return jumps.map(j=>{
  const label=j.pop?'Rock gap':j.layout?'Layout backflip':j.butter?'Nose butter 360':j.trick[0].toUpperCase()+j.trick.slice(1)
  return [j.time-1.35,label+(j.withGrab?' + grab':'')]
 })
}

// Color-coded flags, dyed approach lines, and a box or rail alongside
// the jump line. Keep hard features out of the landing corridor.
export function parkFixtures(lines,height,add,edges){
 const p=new T.Vector3(),v=new T.Vector3(),q=new T.Quaternion(),tilt=new T.Euler()
 edges.rails=[]
 for(const {level,tables,features,at,yaw} of lines){
  const color=[0,0x0981e5,0xe53036,0x162336][level]
  function bar(d,e,w,y,width,thick,c){
   const [x,z]=at(d,w),[a,b]=at(e,w)
   p.set(x,height(x,z)+y,z);v.set(a,height(a,b)+y,b).sub(p)
   const size=v.length()
   p.addScaledVector(v,.5)
   add('block',p.x,p.y,p.z,q.setFromEuler(tilt.set(-Math.asin(v.y/size),yaw,0,'YXZ')),600,width,thick,size,c)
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
  const length=level===1?6:8,side=level===3?-1:1
  for(const d of features){
   const w=side*3.6,rail=level===3
   const [a,b]=at(d,w),grade=(height(a,b)-height(...at(d+length,w)))/length
   const feature={x:a,z:b,y:height(a,b)+(rail?.73:.49)+.0275*Math.hypot(1,grade),grade,yaw,length,isRail:rail}
   edges.rails.push(feature)
   bar(d,d+length,w,rail?.65:.23,rail?.12:.67,rail?.14:.47,color)
   bar(d,d+length,w,rail?.73:.49,rail?.13:.71,.055,0x182b3d)
   for(let i=0;i<=length;i+=.5){
    const [x,z]=at(d+i,w)
    edges.poles.push({x,z,feature})
    if(rail&&i%2===0){
     const bottom=height(x,z)-.1,top=feature.y-grade*i-.06
     if(top>bottom)add('block',x,(bottom+top)/2,z,yaw,420,.1,top-bottom,.1,color)
    }
   }
  }
 }
}
