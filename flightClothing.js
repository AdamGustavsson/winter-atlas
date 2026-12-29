import * as T from 'three'
import {v,group,mesh,rod,box,line,weld} from './rescueModel.js'
import {S,L} from './flightPath.js'
const {sin,cos,PI,abs,pow,exp}=Math
const round=x=>Math.sign(x)*pow(abs(x),.79)

// Horizontal sections of a hiking boot, from the rocker sole to the collar.
// Roll the toe upward and shift the widest part towards the big toe.
export function boot(parent,s){
 const g=group(parent)
 g.name=s<0?'rightBoot':'leftBoot'
 const rubber=0x141d25,rand=0x212d39,upper=0x465564,lug=0x29333b
 const rings=[
  // height, half-width, heel, toe, material of band above this ring
  [.006,.058,-.111,.182,rubber],[.019,.063,-.116,.187,rubber],
  [.027,.064,-.116,.187,0x697880],[.036,.063,-.115,.186,rand],
  [.057,.062,-.112,.183,rand],[.070,.061,-.109,.179,rand],
  [.082,.059,-.107,.171,upper],[.092,.056,-.104,.160,upper],
  [.100,.053,-.103,.136,upper],[.110,.052,-.102,.109,upper],
  [.133,.056,-.098,.070,upper],[.155,.060,-.096,.051,rand],
  [.165,.061,-.095,.046,rand],[.19,.058,-.094,.04,rand]
 ]
 const pos=[],colors=[],index=[],n=48,c=new T.Color()
 for(let j=0;j<rings.length-1;j++){
  const color=rings[j][4]
  for(let k=0;k<2;k++){
   const [y,w,heel,toe]=rings[j+k]
   for(let i=0;i<n;i++){
    const a=2*PI*i/n,b=round(cos(a)),z=L(heel,toe,.5+.5*b)
    const x=w*round(sin(a))*(1+.09*b-.09*exp(-((z+.005)**2)/.0017))-.007*s*S(z,.08,.185)
    pos.push(x,y+.012*S(z,.11,.19)*(1-S(y,.05,.101)),z)
    c.setHex(color).multiplyScalar(1-.12*k*(j===5||j===11))
    colors.push(c.r,c.g,c.b)
    if(!k){
     const u=j*n*2+i,d=j*n*2+(i+1)%n
     index.push(u,d,u+n,d,d+n,u+n)
    }
   }
  }
 }
 const collar=pos.length/3-n
 for(let i=1;i<n-1;i++)index.push(0,i+1,i,collar,collar+i,collar+i+1)
 const geo=new T.BufferGeometry()
 geo.setIndex(index)
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.computeVertexNormals()
 mesh(g,geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.79}))
 for(let i=0;i<7;i++){
  const z=i*.039-.086
  box(g,lug,0,.005+.006*S(z,.115,.16),z,i===0||i===6?.076:.098,.01,.022,.004)
 }
 // Padded tongue, webbing loops and laces sit on the sloping instep.
 const tongue=box(g,rand,0,.126,.066,.073,.023,.14,.011)
 tongue.rotation.x=.52
 for(let k of [-1,1]){
  line(g,0x33404b,[[k*.038,.099,.125],[k*.041,.12,.08],[k*.044,.149,.032]],.009)
  line(g,0x202c38,[[k*.054,.063,.078],[k*.055,.086,.051],[k*.044,.128,.051]],.006)
  for(let i=0;i<4;i++){
   const y=.111+.012*i,z=.118-.022*i
   rod(g,i===0?0xef822a:0x849396,[k*.033,y-.004,z],[k*.041,y-.014,z],.005)
   line(g,0xe4cfab,[[k*.034,y,z],[0,y+.012+k*.0027,z-.009],[-k*.034,y+.012,z-.022]],.00265)
  }
 }
 weld(g)
 return g
}

// Mipmapped cloth in garment coordinates. The weave can disappear with
// distance while the reinforced knee, panel seams and cuff stay legible.
export function trouserFabric(){
 const w=384,h=640,pixels=new Uint8Array(w*h*4)
 let seed=137
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const t=j/h,a=2*PI*(i/w-.5),f=cos(a),edge=abs(a)
  const knee=abs(t-.49)-(.076+.035*f),side=edge-1.08+.22*sin(t*9)
  const hem=t-.848+.023*sin(a*2)
  const patch=knee<0&&f>-.36,guard=hem>0
  let color=guard?0x253342:patch?0x334253:side>0?0x35485d:0x475c72
  const seam=Math.min(abs(side)*.09,abs(hem),f>-.36?abs(knee):1,abs(t-.968))
  if(seam<.003)color=0x192939
  else if(seam<.0055&&((abs(side)<.08?j:i)%5)<3)color=0x8996a3
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  const yarn=1+.22*(seed/4294967296-.5)+.047*cos((i+j)*PI/2)+.032*sin(.55*i-.26*j)
  const k=4*(j*w+i)
  for(let q=0;q<3;q++)pixels[k+q]=((color>>(16-8*q))&255)*yarn
  pixels[k+3]=255
 }
 const map=new T.DataTexture(pixels,w,h)
 map.colorSpace=T.SRGBColorSpace
 map.generateMipmaps=true
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.wrapS=T.RepeatWrapping
 map.anisotropy=4
 map.needsUpdate=true
 return new T.MeshStandardMaterial({map,roughness:.96})
}

// A continuous trouser leg bends around the same knee as the boot rig.
// The seams and diagonal folds follow the leg without twisting on a stride.
export function trouserLeg(parent,s,material){
 const n=32,m=80,count=(n+1)*(m+1)
 const g=new T.BufferGeometry(),indices=[],uv=[],cross=[]
 const p=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  const t=j/m,a=2*PI*(i/n-.5),x=sin(a),z=cos(a)
  const r=.111-.038*t+.008*sin(PI*t)+.006*sin(PI*S(t,.59,.98))
  const fold=(at,width,tilt)=>exp(-(((t-at+tilt*x+.009*z*s)/width)**2))
  const dr=.007*fold(.372,.022,.036*s)-.005*fold(.4,.014,.028*s)
   +.006*fold(.57,.019,-.033*s)-.005*fold(.592,.017,-.034*s)
   +.007*fold(.73,.022,.046*s)-.005*fold(.76,.017,.041*s)
   +.009*fold(.81,.021,-.026*s)-.004*fold(.834,.014,-.027*s)
   +.004*fold(.951,.015,0)-.014*S(t,.97,1)
  const radius=r+dr+.0024*sin(5*a+11*t)+.0018*cos(8*a-18*t+s)
  cross.push(x*radius,z*radius*(1+.08*sin(t*PI)))
  uv.push(i/n,t)
  const k=j*(n+1)+i
  if(j<m&&i<n)indices.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)
 }
 // Close the cuff where it overlaps the boot as the ankle flexes.
 const cuff=m*(n+1)
 for(let i=1;i<n-1;i++)indices.push(cuff,cuff+i+1,cuff+i)
 g.setIndex(indices);g.setAttribute('position',p)
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 const cloth=mesh(parent,g,material)
 cloth.name=s<0?'rightTrouser':'leftTrouser'
 cloth.frustumCulled=false
 const a=v(),b=v(),center=v(),tangent=v(),across=v(),front=v()
 return (hip,knee,ankle)=>{
  a.subVectors(knee,hip);b.subVectors(ankle,knee)
  for(let j=0;j<=m;j++){
   const t=j/m,blend=S(t,.34,.66)
   center.copy(knee).addScaledVector(t<=.5?a:b,2*t-1)
   tangent.lerpVectors(a,b,blend).normalize()
   front.set(0,tangent.z,-tangent.y).normalize()
   across.crossVectors(front,tangent)
   for(let i=0;i<=n;i++){
    const k=j*(n+1)+i,x=cross[2*k],z=cross[2*k+1]
    p.setXYZ(k,center.x+across.x*x,center.y+across.y*x+front.y*z,center.z+across.z*x+front.z*z)
   }
  }
  p.needsUpdate=true
  g.computeVertexNormals()
 }
}
