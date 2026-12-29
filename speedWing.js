import * as T from 'three'
import {v,mesh,rod,span,black,orange} from './rescueModel.js'
const {cos,sin,abs,PI,max}=Math
const {smoothstep:S,lerp:L}=T.MathUtils

// Original cloth and paint. Visual proportions and branching follow the
// Ozone Arc 10 specifications and rigging diagram linked in the README.
const cells=27,steps=6,n=cells*steps,m=24,width=m+1
const half=2.96,rootChord=2.03
// Integrate along the unrolled ribs. The tips curve much more sharply
// than the centre. Fit the chord taper to both flat and projected area.
const sections=Array(n+1)
let x=0,drop=0
for(let i=0;i<=n/2;i++){
 const u=2*i/n,theta=1.3669*u**2.2
 if(i){
  const mid=1.3669*((2*i-1)/n)**2.2
  x+=2*half/n*cos(mid);drop+=2*half/n*sin(mid)
 }
 for(const s of [-1,1]){
  const chord=rootChord*(1-.225*u*u-.4644*u**4)
  sections[n/2+s*i]={x:s*x,drop,u:s*u,chord,nx:s*sin(theta),ny:cos(theta)}
 }
}

// Each side has three front, four middle and three rear mains. The outer
// middle main fans out to the six tip tabs. D shares the inner C branches.
// Each leaf points to a stitched rib and a row on the lower skin.
const rigPlan=[]
for(let j=0;j<3;j++){
 const pairs=(...rows)=>[0,2].map(k=>rows.flatMap(row=>[1,2].map(i=>[4*j+k+i,row])))
 rigPlan.push([0,pairs(21)],[1,pairs(19)],[2,j?pairs(17):pairs(17,15)])
}
rigPlan.push([1,[[21,19,17].flatMap(row=>[[13,row],[14,row]])]])
rigPlan.push([3,[3,7,11].map(i=>[[i,12],[i+2,12]])])
const segments=rigPlan.reduce((count,[,branches])=>count+1+branches.reduce((total,tabs)=>total+tabs.length+(branches.length>1),0),1)

// Both the pilot's grips and the line renderer use the same rear guides.
export function risers({bank,pitch,air,stopped=0},hip,swing=0,body=new T.Quaternion()){
 const tilt=pitch*.6*air-.06
 const rot=new T.Quaternion().setFromEuler(new T.Euler(tilt,0,bank,'ZXY'))
 if(swing)rot.premultiply(new T.Quaternion().setFromAxisAngle(v(0,-sin(pitch),cos(pitch)),swing))
 const lower=body.clone().slerp(rot,.35)
 const frame={rot}
 for(const s of [-1,1]){
  const anchor=v(.204*s,hip+.09,-.02)
  const tops=[0,1,2].map(j=>v(.084*s,.70,.105-.102*j).applyQuaternion(lower).add(anchor))
  // Once unloaded the three webbing straps hang back beside the harness.
  if(stopped)tops.forEach((p,j)=>p.lerp(v(.32*s,hip+.13,-.17-.035*j),S(stopped,.7,2.45)))
  tops.push(tops[2].clone().lerp(anchor,.06))
  frame[s]={anchor,tops,guide:tops[3]}
 }
 return frame
}

// Only sample the snow once per stop. The cloth spans several terrain
// triangles, so each fold needs its own floor even across a convex ridge.
function landingPatch(bed){
 const size=29
 const heights=Float32Array.from({length:size*size},(_,i)=>bed((i%size-14)/4,(Math.floor(i/size)-21)/4))
 return (x,z)=>{
  const u=x*4+14,w=z*4+21,i=Math.floor(u)+size*Math.floor(w)
  if(u<0||w<0||u>=size-1||w>=size-1)return bed(x,z)
  return L(L(heights[i],heights[i+1],u%1),L(heights[i+size],heights[i+size+1],u%1),w%1)
 }
}

export function speedWing(root){
 const skin=new T.BufferGeometry(),indices=[],colours=[],colour=new T.Color()
 const surface=new T.BufferAttribute(new Float32Array(3*(n+1)*width),3).setUsage(T.DynamicDrawUsage)
 for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
  const k=i*width+j,u=sections[i].u,a=j/m*2*PI
  const stripe=abs(u)-.095*cos(a)
  const paint=stripe>.81||cos(a)<-.948?0x102441:stripe>.7||stripe>.53&&stripe<.57?0xfff6d5:0xff3911
  colour.setHex(paint).multiplyScalar((i%steps?.98:.69)*(j===23?.14:j>m/2?.86:1))
  colours.push(colour.r,colour.g,colour.b)
  if(i<n&&j<m)indices.push(k,k+1,k+width,k+1,k+1+width,k+width)
  if((i===0||i===n)&&j<m/2)indices.push(k,k+1,k+m-2*j,k+1,k+m-2*j-1,k+m-2*j)
 }
 skin.setAttribute('position',surface);skin.setAttribute('color',new T.Float32BufferAttribute(colours,3))
 skin.setIndex(indices)
 const cloth=mesh(root,skin,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.83}))
 cloth.frustumCulled=false
 const cables=new T.BufferGeometry(),points=new T.BufferAttribute(new Float32Array(2*segments*2*3),3).setUsage(T.DynamicDrawUsage)
 cables.setAttribute('position',points)
 const rig=new T.LineSegments(cables,new T.LineBasicMaterial({color:0x142a43,transparent:true,opacity:.44}))
 rig.frustumCulled=false;root.add(rig)
 const strap=(color,r)=>rod(root,color,[0,0,0],[0,1,0],r)
 const sides=[-1,1].map(s=>({s,risers:[strap(0xad321a,.011),strap(black,.011),strap(black,.011)],handle:strap(orange,.009)}))
 let snow
 function update(t,r,hip,hand,brake,frame=risers(r,hip),bed){
  if(!r.stopped)snow=undefined
  else if(!snow||snow.yaw!==r.yaw||!snow.at.equals(r.at)){
   snow={at:r.at.clone(),yaw:r.yaw,height:landingPatch(bed)}
  }
  const age=r.stopped||0,slack=S(age,.72,3.55)
  const {rot}=frame,point=v()
  for(let i=0;i<=n;i++){
   const {x,drop,u,chord,nx,ny}=sections[i],tip=u*u
   const brakePull=brake(Math.sign(u))*(.2+.8*abs(u))
   const bulge=.026*abs(sin(i*PI/steps))**.61
   // As in Flight over Chamonix, one tip falls first. The smaller
   // wing swings aft on shorter lines and the cells empty in sequence.
   const fall=S(age,.44+.29*u,3.2+.63*u)
   const soft=S(age,.93+.42*u,3.24+.61*u)
   const arc=3.8-drop+.017*sin(3*t+5*u)*(1-fall)
   const aft=-sin(fall*1.55)*(3.65-.63*tip)
   for(let j=0;j<=m;j++){
    const a=2*PI*j/m,fore=cos(a)
    const inlet=j===23&&i%steps&&abs(u)<.92
    const z=(.5*fore-.13-(inlet?.068:0))*chord-.29*tip
    const y=chord*(sin(a)*(.069+.043*fore+bulge)+.022*(1-fore*fore))-.29*brakePull*((1-fore)*.5)**3
    const p=point.set(x+nx*y,arc+ny*y,z).applyQuaternion(rot)
    p.y+=hip+.13
    if(fall){
     const wrinkle=.029*sin(81*u+4*a)+.026*sin(32*u-5*a)
     p.x=L(p.x,2.83*u,fall)
     p.z=aft+L(p.z,z*.56+wrinkle,soft)
     const ground=snow.height(p.x,p.z)
     const flat=ground+.085+wrinkle+.22*y+.067*abs(sin(24*u+a))
     const raised=p.y+arc*(cos(fall*1.55)-1)+.095*soft*sin(32*u+5*t)
     p.y=max(ground+.032,L(raised,flat,fall))
    }
    surface.setXYZ(i*width+j,p.x,p.y,p.z)
   }
  }
  surface.needsUpdate=true
  skin.computeVertexNormals()
  let k=0
  function sag(p,amount){
   if(slack)p.y=max(snow.height(p.x,p.z)+.025,p.y-amount*slack)
   return p
  }
  function cord(a,b){
   points.setXYZ(k++,a.x,a.y,a.z);points.setXYZ(k++,b.x,b.y,b.z)
  }
  for(const {s,risers,handle} of sides){
   const grip=hand(s),{anchor,tops,guide}=frame[s]
   risers.forEach((strap,j)=>span(strap,anchor,tops[j]))
   span(handle,grip,grip.clone().lerp(guide,.09/grip.distanceTo(guide)))
   cord(grip,guide)
   for(const [row,branches] of rigPlan){
    const from=tops[row]
    const groups=branches.map(tabs=>tabs.map(([rib,j])=>{
     const i=s>0?13+rib:14-rib
     return v().fromBufferAttribute(surface,steps*i*width+j)
    }))
    const average=pts=>pts.reduce((a,p)=>a.add(p),v()).multiplyScalar(1/pts.length)
    const main=sag(from.clone().lerp(average(groups.flat()),row===3?.46:groups.length===1?.67:.58),.6)
    cord(from,main)
    for(const tabs of groups){
     const joint=groups.length===1?main:sag(main.clone().lerp(average(tabs),.49),.22)
     if(joint!==main)cord(main,joint)
     for(const tab of tabs)cord(joint,tab)
    }
   }
  }
  points.needsUpdate=true
  cables.setDrawRange(0,k)
 }
 return {update,surface,points}
}
