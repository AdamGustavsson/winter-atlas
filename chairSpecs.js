import {breventChairs} from './chairBrevent.js'
import {houchesChairs} from './chairHouches.js'
import {northChairs} from './chairNorth.js'
export const chairLines={...breventChairs,...northChairs,...houchesChairs}

// The bullwheel axis must coincide with the path in lifts.js. The two
// halves of the same line use the same carrier spacing and turn radius.
export function chairLayout(id,top){
 const line=chairLines[id]
 if(!line)throw Error('Missing chairlift '+id)
 const end=top?line.top:line.base
 const spec={...line,...end}
 const fixed=line.fixed??[line.base.family||line.family,line.top.family||line.family].some(f=>f==='open'||f==='shed')
 const straight=fixed?2.45:5.45
 // Photo notes use a rider looking out along +z. Their right is -x.
 return {...spec,fixed,straight,side:-(spec.side||1),garage:-(spec.garage||0),sign:spec.sign||line.name,
  key:'chair'+id+(top?'Top':'Base')}
}

// Hinge in the chair frame, metres below and behind the grip.
export const barY=-1.84,barZ=-.27,barOpen=1.92
export function restraint(metres,length){
 if(metres==null)return barOpen
 const t=Math.max(0,Math.min(1,(Math.min(metres,length-metres)-5)/14))
 return barOpen*(1-t*t*(3-2*t))
}

// The survey resolves the bare foundations. Pack the winter loading areas
// to the height of the deck, then round the snow back into the hillside.
// Edit the decoded sector once, before the CPU and GPU share this grid.
export const chairDeck=-3.48
export function prepareChairSnow(data,paths){
 const {field,n,x,z}=data
 if(data.cells)for(const l of paths)if(l.id===23575292||l.id===252860370)clearCorridor(data,l)
 for(const l of paths)if(l.seat)for(const top of [false,true]){
  const [X,Y,Z]=l.pts.at(top?-1:0)
  const {straight,side,roof,hut,garage,rearHall}=chairLayout(l.id,top)
  const angle=l.spans[0].yaw+(top?Math.PI:0),c=Math.cos(angle),s=Math.sin(angle)
  // The tangent to the first free span bounds the cable from below,
  // even where an upper terminal projects above a steep break of slope.
  const span=top?l.spans.findLast(a=>a.dip>0):l.spans.find(a=>a.dip>0)
  const a=top?span.b:span.a,b=top?span.a:span.b
  const fall=Math.min(0,(b[1]-a[1]-4*span.dip)/Math.hypot(b[0]-a[0],b[2]-a[2]))
  const midX=Math.round((X-x)/2),midZ=Math.round((Z-z)/2)
  const back=rearHall?23:straight+7.5
  const apron=hut==='none'?7.2:roof==='vault'?13:9.2
  for(let j=Math.max(0,midZ-23);j<=Math.min(n-1,midZ+23);j++)
   for(let i=Math.max(0,midX-23);i<=Math.min(n-1,midX+23);i++){
    const dx=x+2*i-X,dz=z+2*j-Z
    const u=dx*c-dz*s,v=dz*c+dx*s
    const width=u*side>0?apron:garage?11:7.2
    const d=Math.hypot(Math.max(0,Math.abs(u)-width),Math.max(0,v-5,-v-back))
    if(d>=14)continue
    const k=4*(j*n+i),base=((field[k]<<8)+field[k+1])*.1
    const t=d/14,w=1-t*t*(3-2*t)
    const deck=Y+chairDeck-.081+fall*Math.max(0,v-3.78)
    const h=Math.round((base+(deck-base)*w)*10)
    field[k]=h>>8;field[k+1]=h
    // Suppress wind drifts under the chair footrests using the groom mask.
    field[k+3]=Math.max(field[k+3],Math.round(w*151))
   }
 }
}

// The Coupe du Monde chairs and Baby Chosalets turnaround intersect firs.
// Trim only conflicting stems, preserving cell offsets for the renderer
// and sharing the same forest with camera and obstacle queries.
function clearCorridor(data,l){
 const {stems,cells,field,x,z,n}=data
 let out=0
 for(const cell of cells){
  const [X,Z,,,start,end]=cell
  cell[4]=out
  const spans=l.spans.filter(({a,b})=>X>=Math.min(a[0],b[0])-110&&X<=Math.max(a[0],b[0])+110&&Z>=Math.min(a[2],b[2])-110&&Z<=Math.max(a[2],b[2])+110)
  for(let i=start;i<end;i+=3){
   const u=stems[i],v=stems[i+1],h=stems[i+2]/20
   let conflict=false
   for(const s of spans){
    const dx=x+2*u-s.a[0],dz=z+2*v-s.a[2],ax=s.b[0]-s.a[0],az=s.b[2]-s.a[2]
    const t=Math.max(0,Math.min(1,(dx*ax+dz*az)/(ax*ax+az*az)))
    const k=4*(u+n*v),floor=(field[k]*256+field[k+1])*.1-.7
    const low=s.a[1]+(s.b[1]-s.a[1])*t-4*s.dip*t*(1-t)-(l.button?2.85:3.8)-floor
    if(low>h+.5)continue
    // Allow for the carrier, tapered boughs and the lean of the trunk.
    const radius=(l.button?.45:1.6)+.035*h+.31*Math.max(0,h-low)
    // At the top of the tow the grips wrap behind the cable endpoints.
    if(l.button&&t===1&&s===l.spans.at(-1)&&(dx-ax)**2+(dz-az)**2<(radius+l.gauge)**2){conflict=true;break}
    const X=l.gauge*(s.x0+t*(s.x1-s.x0)),Z=l.gauge*(s.z0+t*(s.z1-s.z0))
    if((dx-t*ax-X)**2+(dz-t*az-Z)**2<radius**2||(dx-t*ax+X)**2+(dz-t*az+Z)**2<radius**2){conflict=true;break}
   }
   if(!conflict){stems[out++]=u;stems[out++]=v;stems[out++]=stems[i+2]}
  }
  cell[5]=out
 }
 data.stems=stems.subarray(0,out);data.trees=out/3
}
