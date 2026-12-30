import {MathUtils} from 'three'
import {busTimes} from './skiBusProfiles.js'
import {busRoutes} from './skiBusRoutes.js'
const {min,max,sqrt,hypot,atan2,abs,cos,sin,PI}=Math
const {smoothstep,lerp,clamp}=MathUtils
const stopLists=[
 'Les Planards|Montenvers · Mer de Glace|Jean Franco|Le Grépon|Chamonix Sud|Chamonix Centre|Mummery|Le Savoy|Brévent',
 'Le Grépon|Chamonix Sud|Chamonix Centre|Place Mont Blanc|Médiathèque|La Frasse|L’Arveyron|Les Vardesses|Les Praz Flégère|Les Bois|Les Tines|Le Lavancher|Les Îles · Grassonnets|Les Chosalets|Grands Montets|Les Chosalets|Argentière École|Argentière Gare|Argentière La Fis|Le Moulin|Montroc|Le Tour Village|Le Tour',
 'Le Prarion|Le Fouilly|Bellevue|Les Esserts|Les Houches Mairie|La Griaz · Le Tourchet|Saint-Antoine|Les Granges|Le Pont|Taconnaz|Les Montquarts|Les Bossons|Lac des Gaillands|Les Gaillands|Les Pècles Moussoux|Les Rebats|Le Grépon|Chamonix Sud|Chamonix Centre|Mummery|Vallot|Champraz|Les Nants|Les Îlettes|Les Praz Poste|Les Praz Flégère',
 'Le Buet|Le Couteray|Les Biolles|Le Nant|Le Morzay|Le Plan Droit|Vallorcine Gare'
]
const lines=[
 ['14','brevent','SKI 14 · Brévent','Les Planards → Le Savoy → Brévent',['brevent']],
 ['15','le-tour','SKI 15 · Le Tour','Le Grépon → Grands Montets → Le Tour',['brevent','montets','balme']],
 ['1','les-houches','1 · Les Houches','Le Prarion → Chamonix → Les Praz Flégère',['houches','brevent']],
 ['5','vallorcine','5 · Vallorcine','Le Buet → Vallorcine Gare',['balme']]
]

function line([number,slug,title,sub,sectors],i){
 const film={kind:'bus'+number,slug:'ski-bus-'+slug,title,sub,subFr:sub,start:0,sectors,
  number,stops:stopLists[i].split('|'),distances:busRoutes[i][0],index:i}
 let track
 Object.defineProperty(film,'track',{get:()=>track??=makeTrack(film)})
 film.duration=busTimes[i][0]
 film.stages=busTimes[i][1].map((t,j)=>[t,film.stops[j]])
 return film
}
export const busFilms=lines.map(line)
export const busProfile=film=>busTimes[film.index][2]

// Follow the survey at two metre intervals. Use smooth tangents for the
// front and rear axles so small kinks in the source line do not jerk a bus.
// The Les Houches feed runs up to nine metres into the south-side
// buildings. Match the D213 bend at Bellevue and the Mairie to IGN BD TOPO.
// Corrections are indexed by distance so the stop sequence stays intact.
const d213=[[705,0,0],[790,0,-2],[865,0,-4],[935,0,-8],[1051,0,-9],
 [1100,0,-10],[1165,0,-9],[1240,0,-8],[1305,0,-10],[1360,0,-9],
 [1385,0,-6],[1421,-2,-5],[1450,-3,-6],[1499,-5,-5],[1546,-7,-4],
 [1597,-7,-2],[1643,-5,-1],[1710,-3,0],[1760,0,0]]
// Short lane shifts alongside measured wall corners and tree trunks.
// Anchor to the distance samples rather than the frame rate.
const offsets=[
 [[1043,-.48],[1676,-1.58],[1827,1.56],[1955.5,-2.77,4]],
 [[301,-.48],[2034,-1],[3989,-1.12],[4106,-1.61],[4705,.55],[4999,-.85],[5189,1.65],[5418,.82],[7147,-.85]],
 [[412,-.94],[433,.8],[516,-.54],[568,-1.43],[650,-1.12],[698,-1.7],[718,-1.98],[788,-1.7],[4665,-.49]],
 [[144,1.33],[665,.56],[687,.5]]
]
function makeTrack(film){
 const {distances,index,stops}=film,points=busRoutes[index][1]
 const X=[],Z=[],D=[]
 let x=0,z=0,len=0
 for(let i=0;i<points.length;i+=2){
  x+=points[i]*.1;z+=points[i+1]*.1
  if(i)len+=hypot(x-X.at(-1),z-Z.at(-1))
  X.push(x);Z.push(z);D.push(len)
 }
 const n=Math.ceil(len/2),step=len/n
 const array=()=>new Float32Array(n+1)
 const rawX=array(),rawZ=array(),cx=array(),cz=array(),tx=array(),tz=array(),lane=array()
 const bx=array(),bz=array(),v=array(),bend=array(),arc=array(),arrive=array(),leave=array()
 const clip=i=>clamp(i,0,n)
 for(let i=0,j=1;i<=n;i++){
  const d=i*step
  while(j<D.length-1&&D[j]<d)j++
  const k=(d-D[j-1])/(D[j]-D[j-1])
  rawX[i]=lerp(X[j-1],X[j],k);rawZ[i]=lerp(Z[j-1],Z[j],k)
  if(index===3)rawZ[i]+=5.92*(1-smoothstep(abs(i-858),5,24))
  if(index===2&&d>705&&d<1760){
   const q=d213.findIndex(([s])=>s>=d),a=d213[q-1],b=d213[q],u=(d-a[0])/(b[0]-a[0])
   rawX[i]+=lerp(a[1],b[1],u);rawZ[i]+=lerp(a[2],b[2],u)
  }
 }
 const calls=distances.map(d=>Math.round(d*n/distances.at(-1)))
 const weights=Array.from({length:13},(_,j)=>1+cos(PI*(j-6)/7))
 for(let i=0;i<=n;i++){
  let a=0,b=0,w=0
  for(let j=-6;j<=6;j++){
   const k=clip(i+j),u=weights[j+6]
   a+=u*rawX[k];b+=u*rawZ[k];w+=u
  }
  cx[i]=a/w;cz[i]=b/w
 }
 for(let i=0,j=0;i<=n;i++){
  const a=clip(i-1),b=clip(i+1),dx=cx[b]-cx[a],dz=cz[b]-cz[a],m=hypot(dx,dz)
  tx[i]=dx/m;tz[i]=dz/m
  while(j<calls.length-1&&calls[j]<i)j++
  const d=min(calls[j]-i,i-(calls[j-1]??-Infinity))*step
  lane[i]=(index===3?1.14:1.42)+.47*(1-smoothstep(d,6,34))
 }
 for(const [at,amount,span=5] of offsets[index]){
  for(let i=max(0,Math.floor(at-span-11));i<=min(n,at+span+11);i++){
   const shift=amount*(1-smoothstep(abs(i-at),span,11+span))
   const fraction=.52
   cx[i]-=tz[i]*shift*fraction;cz[i]+=tx[i]*shift*fraction
   lane[i]+=shift*(1-fraction)
  }
 }
 for(let i=0;i<=n;i++){
  bx[i]=cx[i]-tz[i]*lane[i];bz[i]=cz[i]+tx[i]*lane[i]
  if(i)arc[i]=arc[i-1]+hypot(bx[i]-bx[i-1],bz[i]-bz[i-1])
 }
 for(let i=0;i<=n;i++){
  const a=clip(i-2),b=clip(i+2),dx=bx[b]-bx[a],dz=bz[b]-bz[a],m=hypot(dx,dz)
  tx[i]=dx/m;tz[i]=dz/m
 }
 for(let i=0;i<=n;i++){
  const a=clip(i-3),b=clip(i+3)
  bend[i]=atan2(tx[a]*tz[b]-tz[a]*tx[b],tx[a]*tx[b]+tz[a]*tz[b])/max(1,arc[b]-arc[a])
  const open=smoothstep(hypot(cx[i]+200,cz[i]+3200),600,2150)
  v[i]=min(8.7+6.6*open,sqrt(1.58/max(.001,abs(bend[i]))))
 }
 // Forward acceleration and backward braking envelopes meet between stops.
 // Travel time is compressed for the film. Door time stays at human speed.
 for(const i of calls)v[i]=0
 for(let i=1;i<=n;i++)v[i]=min(v[i],sqrt(v[i-1]**2+2.3*(arc[i]-arc[i-1])))
 for(let i=n-1;i>=0;i--)v[i]=min(v[i],sqrt(v[i+1]**2+3.1*(arc[i+1]-arc[i])))
 const stages=[]
 for(let i=0,j=0;i<=n;i++){
  const rate=1.28+1.55*smoothstep(v[i],1,10)
  if(i)arrive[i]=leave[i-1]+2*(arc[i]-arc[i-1])/((v[i]+v[i-1])*rate)
  leave[i]=arrive[i]
  if(i===calls[j]){
   stages.push([arrive[i],stops[j++]])
   leave[i]+=!i||i===n?6:3.6
  }
 }
 const duration=Math.ceil(leave[n])
 function pose(t){
  t=clamp(t,0,duration)
  let a=0,b=n+1
  while(a+1<b){
   const k=(a+b)>>1
   if(arrive[k]<=t)a=k
   else b=k
  }
  b=min(b,n)
  const parked=t<=leave[a]||a===n
  const p=parked?0:(t-leave[a])/(arrive[b]-leave[a])
  // Constant acceleration between consecutive speed samples, including
  // a gentle roll away from a stop and the last half turn before arrival.
  const k=parked?0:p*(2*v[a]+p*(v[b]-v[a]))/(v[a]+v[b])
  const sample=A=>lerp(A[a],A[b],k)
  const head=atan2(sample(tz),sample(tx)),speed=lerp(v[a],v[b],p)
  const door=parked?smoothstep(a?t-arrive[a]:2,.16,.94)*smoothstep(a===n?2:leave[a]-t,.27,1.08):0
  return {x:sample(bx),z:sample(bz),dx:cos(head),dz:sin(head),head,speed,at:a+k,
   d:sample(arc),curvature:sample(bend),door,stop:parked?calls.indexOf(a):-1,
   accel:parked?0:(v[b]**2-v[a]**2)/max(.01,2*(arc[b]-arc[a]))}
 }
 return {n,bx,bz,cx,cz,tx,tz,arc,calls,stages,duration,pose}
}

// Compact, one-metre mask under the road strips. A single sparse lookup
// keeps distant forest cells cheap and does not depend on camera position.
const roadCells=[]
let roadsReady=false
function markRoads(){
 for(const {track:{cx,cz,n}} of busFilms){
  for(let i=0;i<=n;i++){
   const x=cx[i]+7040,z=cz[i]+16128
   for(let b=Math.floor(z-4);b<=z+4;b++){
    for(let a=Math.floor(x-4);a<=x+4;a++){
     if((a+.5-x)**2+(b+.5-z)**2>16)continue
     const key=(a>>7)+(b>>7)*104
     const tile=roadCells[key]??=new Uint32Array(512)
     tile[(a&127)>>5|(b&127)<<2]|=1<<(a&31)
    }
   }
  }
 }
 roadsReady=true
}
export function onBusRoad(x,z){
 if(x< -6815||x>5330||z< -15765||z>807)return false
 if(!roadsReady)markRoads()
 const a=x+7040,b=z+16128
 const tile=roadCells[(a>>7)+(b>>7)*104]
 return !!(tile&&(tile[(a&127)>>5|(b&127)<<2]&(1<<(a&31))))
}
