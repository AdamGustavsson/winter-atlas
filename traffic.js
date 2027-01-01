import {MathUtils} from 'three'
import {planeHeight} from './terrain.js'
const {lerp,clamp,smoothstep}=MathUtils

// Bake one shared track per mapped segment, sampled at equal time intervals.
// A skier's phase is also the spacing along this clock. Riders slow together
// on flats and through the runout without catching the person in front.
function track(points,radii,width,level,pace,height,stations){
 const D=[0]
 for(let i=1;i<points.length;i++){
  const [x,z]=points[i-1]
  D.push(D[i-1]+Math.hypot(points[i][0]-x,points[i][1]-z))
 }
 const L=D.at(-1)
 if(L<140)return
 const n=Math.ceil(L/3),ds=L/n,X=[],Z=[],W=[],H=[],T=[0]
 let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
 for(let i=0,j=1;i<=n;i++){
  const d=i*ds
  while(j<D.length-1&&D[j]<d)j++
  const t=(d-D[j-1])/(D[j]-D[j-1]||1)
  const x=X[i]=lerp(points[j-1][0],points[j][0],t),z=Z[i]=lerp(points[j-1][1],points[j][1],t)
  W[i]=radii?lerp(radii[j-1],radii[j],t):width
  H[i]=height(x,z)
  x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)
 }
 const nearby=stations.filter(([x,z,r])=>x>x0-r-24&&x<x1+r+24&&z>z0-r-24&&z<z1+r+24)
 const rows=[]
 let passing=true
 for(let i=0;i<=n;i++){
  const a=Math.max(0,i-3),b=Math.min(n,i+3)
  const slope=(H[a]-H[b])/((b-a)*ds)
  if(i)T.push(T[i-1]+ds/(pace*clamp(.65+1.35*slope,.55,1.18)*(.6+.4*smoothstep((n-i)*ds,0,45))))
  // Round map corners, taking the space used by the bend out of the turn budget.
  let x=0,z=0,w=W[i],sum=0
  for(let j=a;j<=b;j++){
   const k=4-Math.abs(j-i)
   x+=X[j]*k;z+=Z[j]*k;sum+=k;w=Math.min(w,W[j])
  }
  x/=sum;z/=sum
  const dx=X[b]-X[a],dz=Z[b]-Z[a],g=Math.hypot(dx,dz)||1
  const room=clamp(w-2-Math.hypot(x-X[i],z-Z[i]),0,[4,6,8,6][level])
  if(room<5)passing=false
  let clear=Math.min(i,n-i)*ds
  for(const [u,v,r] of nearby)clear=Math.min(clear,Math.hypot(x-u,z-v)-r-room)
  rows.push([x,z,dz/g*room,-dx/g*room,smoothstep(clear,0,12),i*ds])
 }
 const duration=T[n],steps=Math.ceil(duration*4),samples=new Float32Array((steps+1)*6)
 for(let i=0,j=1;i<=steps;i++){
  const t=duration*i/steps
  while(j<n&&T[j]<t)j++
  for(let k=0;k<6;k++)samples[i*6+k]=lerp(rows[j-1][k],rows[j][k],(t-T[j-1])/(T[j]-T[j-1]))
 }
 return {passing,L,duration,steps,samples,x:(x0+x1)/2,z:(z0+z1)/2,size:Math.hypot(x1-x0,z1-z0)/2+9}
}

export function skiers(runs,height,reach,stops){
 const list=[]
 const snow=(x,z,eye)=>{
  const D=eye?Math.hypot(x-eye.x,z-eye.z)/reach.value:0
  let w=25
  while(D>w*3.2)w*=2
  const near=w<=50?height(x,z):planeHeight(x,z,w/64,height),t=smoothstep(D/w,1.62,3.04)
  return t>0&&w>25?lerp(near,planeHeight(x,z,w/32,height),t):near
 }
 for(const [id,,lvl,width,c,profile] of runs){
  const reverse=height(...c[0])<height(...c.at(-1))
  const random=(k,v)=>{const s=Math.sin(id%9973*12.9+k*78.2+v*37.7)*43758.5;return s-Math.floor(s)}
  const speed=[5,8,10,9][lvl]*(.87+.28*random(0,1))
  const path=track(reverse?c.slice().reverse():c,reverse?profile?.slice().reverse():profile,width,lvl,speed,height,stops)
  if(!path)continue
  const {x,z,size,L,duration,steps,samples:A}=path,n=Math.ceil(L/(lvl===3?230:145))
  const before={},after={}
  for(let k=0;k<n;k++){
   // Separate slow and fast lines only where the whole run has room.
   // Narrow tracks use bounded changes of pace to preserve a gap.
   const split=path.passing&&n>1,slow=split?k%2===0:random(0,7)<.36
   const rate=slow?.57:1,period=duration/rate
   const start=(k+random(k,5)*.28)/n*period
   const tight=slow||random(k,6)<.27
   const racing=!slow&&!tight&&lvl>0&&random(k,9)<(lvl>=2?.58:.19)
   const wavelength=tight?32+random(k,2)*19:[79,98,116,88][lvl]*(.85+.35*random(k,2))
   const freq=2*Math.PI/wavelength
   const swing=racing?.16:split?.18+.05*random(k,3):tight?.26+.18*random(k,3):.58+.32*random(k,3)
   const bias=split?(slow?-.76:.76):(random(k,4)*2-1)*(1-swing)
   const variation=Math.min(1.25,period/n*.11)
   function sample(t,out){
    const u=t*steps/duration,j=Math.min(steps-1,Math.floor(u)),i=j*6,f=u-j
    const d=lerp(A[i+5],A[i+11],f),turn=Math.sin(d*freq+k)
    const offset=bias+swing*turn
    out.x=lerp(A[i],A[i+6],f)+lerp(A[i+2],A[i+8],f)*offset
    out.z=lerp(A[i+1],A[i+7],f)+lerp(A[i+3],A[i+9],f)*offset
    out.cover=lerp(A[i+4],A[i+10],f)
    out.t=t
    return out
   }
   function at(time,out){
    const t=time+start+variation*Math.sin(time*.23+k)
    return sample((t%period)*rate,out)
   }
   function pose(out,eye){
    sample(Math.max(0,out.t-.32*rate),before);sample(Math.min(duration,out.t+.32*rate),after)
    const dx=after.x-before.x,dz=after.z-before.z,g=Math.hypot(dx,dz)||1
    out.yaw=Math.atan2(dx,dz)
    const mid=out.y
    out.y=mid+.025;out.pitch=out.lean=0
    if(out.far)return
    const u=dx/g*.84,v=dz/g*.84
    const front=snow(out.x+u,out.z+v,eye),back=snow(out.x-u,out.z-v,eye)
    out.y=Math.max(mid,(front+back)/2)+.025
    out.pitch=Math.atan2(back-front,1.68)
    // Signed lateral acceleration, banked into the actual curve.
    const ax=before.x+after.x-2*out.x,az=before.z+after.z-2*out.z
    out.lean=clamp((dx*az-dz*ax)/g,-.43,.43)
    out.tuck=racing?clamp((g-3)/3,0,1)*clamp(1-2.8*Math.abs(out.lean),0,1):0
   }
   list.push({x,z,size,at,pose,snow,duration,path,rate,wavelength})
  }
 }
 return list
}
