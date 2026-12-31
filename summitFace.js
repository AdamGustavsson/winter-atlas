import * as T from 'three'

// Outlines in millimetres, from the underside of the jaw to the goggle
// seal. The high density rows between the chin and nose are the lips.
// Each row carries its own lower-jaw weight. The bridge stays fixed.
const profile=[
 // height, half width, depth, centre, jaw, nose
 [-126,25,32,14,1,0],[-120,43,52,15,1,0],[-111,54,64,14,1,0],
 [-101,61,73,11,.96,0],[-93,65,77,8,.95,0],[-87,67,81,6,.94,0],
 [-83,69,82,5,.95,0],[-80,70,83,4,.93,0],[-78,71,83,4,.89,0],
 [-76,71,83,4,.12,0],[-73,72,83,4,.04,0],[-69,73,82,4,.01,0],
 [-64,74,81,4,0,1],[-60,75,82,3,0,10],[-55,76,82,3,0,17],
 [-48,77,82,3,0,17],[-38,77,83,2,0,14],[-26,77,84,1,0,10],
 [0,78,87,-3,0,2],[34,76,79,-7,0,0]
]
const {sin,cos,abs,exp,PI}=Math
const S=T.MathUtils.smoothstep
const sides=64
const colour=c=>[c>>16,(c>>8)&255,c&255]
export function summitFace(woman){
 const xyz=[],tone=[],uv=[],index=[],smile=[],open=[]
 for(const [j,[height,width,radius,centre,jaw,nose]] of profile.entries()){
  for(let i=0;i<sides;i++){
   const a=2*PI*i/sides,front=Math.max(0,cos(a)),cheek=front**2
   const x=-width*sin(a)*(woman?.95:1),u=abs(x)
   const lip=front*(1-S(u,17,29)),side=front*exp(-(((u-24)/15)**2))
   const corners=side*exp(-(((height+77)/18)**2))
   const pad=cheek*exp(-(((u-42)/18)**2)-((height+52)/16)**2)
   const bow=exp(-(((u-8)/5)**2))
   const projection=(j===10?5+bow:j===7?4:j===8||j===9?-1:0)*lip
   const z=centre+radius*cos(a)+nose*front**32+projection+4*pad
   const y=height+corners*1.1+(j===10?bow*1.8:0)*lip
   xyz.push(.001*x,.001*y,.001*z)
   // Part the lips at the centre, then draw the corners up and out.
   // The outer cheek lifts under the lens a little after the jaw opens.
   open.push(0,-.013*jaw*(.38*cheek+.62*lip),-.003*jaw*front)
   smile.push(.005*Math.sign(x)*corners,.011*corners+.004*pad,.002*pad-.003*corners)
   const dark=woman?0xab6d58:0x9a6953
   const base=colour(woman?0xe6a387:0xcf9072)
   const blush=colour(woman?0xd9756a:0xbf6553)
   const flush=Math.min(.85,pad*.88+front**22*nose/33)
   const stubble=(1-S(height,-109,-61))*(woman?.13:.49)
   const rim=j===8||j===9?0x441d21:j===7||j===10?0xb96359:0
   for(let c=0;c<3;c++){
    const skin=T.MathUtils.lerp(T.MathUtils.lerp(base[c],blush[c],flush),colour(dark)[c],stubble)
    tone.push((rim?T.MathUtils.lerp(skin,colour(rim)[c],lip):skin)/255)
   }
   uv.push(0,x*.001,y*.001,0)
   if(j===0)continue
   const b=(j-1)*sides+i,k=(j-1)*sides+(i+1)%sides
   index.push(b,b+sides,k,k,b+sides,k+sides)
  }
 }
 const geometry=new T.BufferGeometry(),rest=Float32Array.from(xyz)
 const pos=new T.Float32BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('position',pos)
 geometry.setAttribute('tint',new T.Float32BufferAttribute(tone,3))
 geometry.setAttribute('surf',new T.Float32BufferAttribute(uv,4))
 geometry.setIndex(index)
 let previous
 function pose(t){
  if(t===previous)return
  previous=t
  const laugh=S(t,woman?122.7:123.9,125.6)*(1-S(t,139,143))
  const breath=(at,rate)=>{
   const p=(t-at)*rate
   return S(p,0,.38)*(1-S(p,1.05,1.6))*.47+S(p,1.68,1.96)*(1-S(p,2.52,3.32))*.84
  }
  const heave=woman?0:breath(117.15,.96)+breath(123.15,.9)
  const gap=.055+.035*cos(t*3)+heave+(.54+.24*sin(t*13+(woman?.91:0)))*laugh
  const lift=.085+.84*laugh+.055*sin(13*t)*laugh
  for(let i=0;i<rest.length;i++)pos.array[i]=rest[i]+smile[i]*lift+open[i]*gap
  pos.needsUpdate=true
  geometry.computeVertexNormals()
 }
 pose(0)
 return {geometry,pose}
}
