import * as T from 'three'
import {v,mesh,rod,span} from './rescueModel.js'
import {L,S,poseTime} from './flightPath.js'
const {abs,sin,cos,PI,max,min,pow}=Math

// One continuous double skin. The leading lip is round, the trailing
// seam is pinched. Every group of four ribs has a real attachment point.
export function canopy(parent,pilot){
 const cells=40,n=cells*6,m=24,width=m+1
 const g=new T.BufferGeometry(),array=new Float32Array((n+1)*width*3)
 const colours=[],ix=[],shade=new T.Color()
 for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
  const k=i*width+j,u=2*i/n-1,a=j/m*2*PI
  const ivory=u>.59+.058*cos(a)&&u<.753+.058*cos(a)
  shade.setHex(ivory?0xffefca:abs(u)>.94||cos(a)<-.92?0xa1211c:0xed2f1d)
  shade.multiplyScalar((i%6===0?.73:1)*(j>m/2?.9:1))
  colours.push(shade.r,shade.g,shade.b)
  if(i<n&&j<m)ix.push(k,k+1,k+width,k+1,k+width+1,k+width)
 }
 g.setIndex(ix)
 const buffer=new T.BufferAttribute(array,3).setUsage(T.DynamicDrawUsage)
 g.setAttribute('position',buffer);g.setAttribute('color',new T.Float32BufferAttribute(colours,3))
 const cloth=mesh(parent,g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.89}))
 cloth.name='canopy'
 cloth.frustumCulled=false
 const points=Array.from({length:2*2*5*6},()=>v())
 const ropes=new T.BufferGeometry().setFromPoints(points)
 const fan=new T.LineSegments(ropes,new T.LineBasicMaterial({color:0x301c1d,transparent:true,opacity:.49}))
 fan.name='suspension'
 fan.frustumCulled=false
 parent.add(fan)
 const sets=pilot.limbs.map(l=>({...l,strap:rod(parent,0x1b2533,[0,0,0],[0,1,0],.014),control:rod(parent,0xe05b16,[0,0,0],[0,1,0],.0045)}))
 function update(t,r,h){
  const clock=t
  t=poseTime(t,r)
  const {at,yaw,bank}=r,up=S(t,8.35,11.98),fall=S(t,169.55,175.25)
  const spread=up-fall,roll=bank*.86
  const floor=(x,z)=>h(at.x+x*cos(yaw)+z*sin(yaw),at.z-x*sin(yaw)+z*cos(yaw))-at.y
  const bx=sin(roll),by=cos(roll)
  for(let i=0;i<=n;i++){
   const u=2*i/n-1,taper=1-.56*u*u
   const loft=S(t,8.22+abs(u)*.93,11.78+abs(u)*.33)-S(t,169.8+u*.48,174.14+u*1.14)
   const pressure=S(t,6.35+abs(u)*1.61,9.24+abs(u)*1.14)-S(t,170.96+u,174.14+u*1.14)
   const billow=.054*pow(abs(sin(i*PI/6)),.63)
   const flutter=(.055*sin(3.1*clock+u*5)+.033*sin(u*13-4.3*clock))*(r.touchdown?loft:1)
   const arc=7.86-2.36*u*u-.32*u**6+flutter
   const alpha=(1-loft)*1.55
   const centreZ=-sin(alpha)*arc+(r.free?(.84*r.dive-.52*r.flare)*loft:0)
   const wide=u*(5.75-.61*loft)
   const x=wide*by-bx*arc*loft
   const level=1.07+arc*cos(alpha)*by+wide*bx
   const restMin=loft===1?-4:floor(x,centreZ-1.6),restMax=loft===1?-4:floor(x,centreZ+1.6)
   for(let j=0;j<=m;j++){
    const a=2*PI*j/m,forward=cos(a),seam=sin(a)
    const chord=taper*(forward*1.35-.13)-.51*u*u
    const vertical=seam*(.226+.103*forward+billow)*taper
    const wrinkle=.035*sin(u*81+a*4)+.034*sin(u*32-a*5)
    const z=centreZ+chord*(.59+.41*pressure)+wrinkle*(1-pressure)
    const yGround=L(restMin,restMax,(z-centreZ+1.6)/3.2)
    const flat=yGround+.105+wrinkle+.22*vertical+.072*abs(sin(u*24+a))
    const y=L(flat,level+vertical-.048*chord+.12*(1-pressure)*sin(u*32+t*5),loft)
    buffer.setXYZ(i*width+j,x,max(yGround+.032,y),z)
   }
  }
  buffer.needsUpdate=true
  g.computeVertexNormals()
  let k=0
  for(const {s,strap,control,clip,hand} of sets){
   const start=clip.position.clone().applyQuaternion(pilot.root.quaternion)
   const grip=hand.position.clone().applyQuaternion(pilot.root.quaternion)
   const junction=v(s*.36-.28*bx,1.08+spread*.86,.17-.49*(1-spread))
   junction.lerp(grip,.63*(1-up))
   junction.lerp(grip.clone().add(v(0,-.04,-.23)),S(t,170.25,172.5))
   span(strap,start,junction)
   span(control,grip,junction)
   for(let b=0;b<2;b++)for(let a=0;a<5;a++){
    const base=points[k].copy(b?grip:junction)
    const edge=v().fromBufferAttribute(buffer,((20+s*(a*4+2))*6)*width+(b?13:21))
    const fork=v().lerpVectors(base,edge,.57)
    if(spread<1)fork.y=max(floor(fork.x,fork.z)+.022,fork.y-(1-spread)*.96)
    points[k+1].copy(fork)
    k+=2
    for(let i of [-1,1]){
     points[k++].copy(fork)
     points[k++].fromBufferAttribute(buffer,((20+s*(a*4+2+i))*6)*width+(b?13:21))
    }
   }
  }
  const pos=ropes.attributes.position
  for(let i=0;i<k;i++)pos.setXYZ(i,points[i].x,points[i].y,points[i].z)
  pos.needsUpdate=true
 }
 return {update,cloth,fan}
}
