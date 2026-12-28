import * as T from 'three'
import {localLight} from './shadows.js'
import {sunAim} from './daylight.js'

// IGN BD TOPO elevated road and rail crossings of the Arve.
// Bank endpoints (x,z), width, surveyed elevation (-1000 if absent), railway.
const spans=[
 [-2191.9, -1660.1, -2188.1, -1691.9, 4.5, 1015.9, 1],
 [-282.6, -3025.3, -250.5, -3028.9, 4.5, 1035, 1],
 [1161.7, -5920.6, 1172.8, -5908.4, 4.5, 1069.4, 0],
 [885.4, -5443.1, 876.2, -5457.3, 3, 1059.6, 0],
 [1080.7, -5737.0, 1068.0, -5743.9, 4.5, 1067.2, 0],
 [1096.7, -5797.0, 1113.5, -5787.2, 2.6, 1067.7, 0],
 [578.9, -5193.0, 601.3, -5186.8, 5.5, 1054.9, 0],
 [433.2, -4947.5, 417.7, -4957.2, 4, 1052.7, 0],
 [301.7, -4705.5, 318.5, -4695.9, 3, 1050.2, 0],
 [144.8, -4377.1, 129.5, -4385.5, 4, 1045.1, 0],
 [-64.2, -3809.8, -81.5, -3813.0, 3, 1036.3, 0],
 [-111.0, -3514.4, -129.2, -3513.2, 3, 1037.8, 0],
 [-112.0, -3495.9, -132.4, -3498.3, 3, 1037.9, 0],
 [-110.9, -3501.4, -131.1, -3505.5, 5.5, 1038.1, 0],
 [35.9, -4218.4, 22.3, -4224.2, 2.6, 1042.2, 0],
 [-137.4, -3444.9, -121.8, -3441.9, 3, 1035, 0],
 [-148.7, -3330.0, -157.2, -3332.1, 4, 1034.7, 0],
 [-192.4, -3277.5, -179.5, -3270.7, 3, 1033, 0],
 [-247.0, -3096.2, -266.6, -3103.7, 5, 1032.6, 0],
 [-322.6, -2926.5, -304.7, -2911.1, 3, 1030.2, 0],
 [-466.6, -2729.7, -489.4, -2752.3, 5.5, 1031.9, 0],
 [-981.8, -2418.3, -990.4, -2436.1, 3, 1021.5, 0],
 [-1895.4, -2001.9, -1877.7, -1986.3, 4, 1015.3, 0],
 [-2166.1, -1674.5, -2173.3, -1696.1, 5.5, 1013.9, 0],
 [201.6, -4481.3, 210.3, -4474.4, 3, 1046.1, 0],
 [-2166.8, -1702.5, -2157.3, -1673.6, 4.5, -1000, 0],
 [-1878.8, -1977.7, -1900.6, -1997.1, 4.5, 1015.5, 0]
]

// The road mask was drawn over the water. Restore the channel only where
// water continues on both sides of the deck, preserving the approach roads.
export function underpasses(roads,scale){
 const step=1.6*scale,stride=4096/scale,source=new Map()
 for(const [x,z,X,Z,width] of spans){
  const length=Math.hypot(X-x,Z-z),dx=(X-x)/length,dz=(Z-z)/length
  for(let i=0;i<length;i+=step*.45)for(let j=-width/2-1;j<width/2+1;j+=step*.45){
   const col=Math.floor((x+i*dx-j*dz+2600)/step),row=Math.floor((z+i*dz+j*dx+6200)/step)
   const k=row*stride+col
   if(roads[k]<120)continue
   const water=side=>{
    for(let d=1;d<=Math.ceil((width+4)/step);d++)
     if(roads[k+Math.round(side*dx*d)*stride-Math.round(side*dz*d)]<85)return true
    return false
   }
   if(water(-1)&&water(1))source.set(k,24)
  }
 }
 for(const [k,v] of source)roads[k]=v
}

export function outdoorMaterial(u,extra){
 return new T.ShaderMaterial({
  uniforms:{...extra,mode:u.mode,sunMap:u.sunMap},
  vertexShader:`
   varying vec3 world,tint;
   void main(){
    world=(instanceMatrix*vec4(position,1.)).xyz;
    tint=instanceColor;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:localLight+`
   varying vec3 world,tint;
   uniform vec3 mode;
   uniform sampler2D sunMap;
   void main(){
    if(shadowView){gl_FragColor=encodeDepth();return;}
    vec3 n=normalize(cross(dFdx(world),dFdy(world)));
    float direct=dot(mode,texture2D(sunMap,(world.xz+vec2(11000.,11600.))/25600.).rgb)
      *occlusion(world+n*.18)*max(0.,dot(n,${sunAim}));
    vec3 light=mix(vec3(.54,.668,.82),vec3(.338,.405,.578),mode.z)*(.83+.17*n.y)
      +mix(vec3(.73,.531,.355),vec3(1.14,.536,.32),mode.z)*direct;
    gl_FragColor=vec4(mix(tint*light,vec3(.62,.73,.84),min(.45,length(cameraPosition-world)*.00008)),1.);
   }`
 })
}

export function bridges(scene,u,extra,height){
 const material=outdoorMaterial(u,extra)
 const parts=[],steel=0x536069,stone=0x939597,snow=0xf0f6ff,road=0xa4aab0
 for(const [x,z,X,Z,w,survey,rail] of spans){
  if(rail)continue // The valley train now owns the full bridge deck and rails.
  const len=Math.hypot(X-x,Z-z),a=(X-x)/len,b=(Z-z)/len
  const mx=(x+X)/2,mz=(z+Z)/2,L=Math.max(9.8,len/2),W=w/2+.56
  const ground=(s,t)=>height(mx+a*s-b*t,mz+b*s+a*t)
  // Fit a single horizontal chord above the terrain, including both kerbs.
  let top=survey
  for(let i=0;i<=Math.ceil(2*L);i++)for(const t of [-W,0,W])
   top=Math.max(top,ground(L*(2*i/Math.ceil(2*L)-1),t)+.32)
  function box(s,y,t,l,h,d,color,rise=0){
   const matrix=new T.Matrix4().set(
    a*l,0,-b*d,mx+a*s-b*t,
    rise,h,0,top+y,
    b*l,0,a*d,mz+b*s+a*t,
    0,0,0,1)
   parts.push([matrix,color])
  }
  box(0,-.34,0,L*2,.58,W*2,stone)
  box(0,-.04,0,L*2,.08,W*2-.25,road)
  for(const side of [-1,1]){
   const edge=side*(W-.19)
   box(0,-.52,edge,2*L,.36,.25,steel)
   box(0,.05,edge,2*L,.14,.42,snow)
   box(0,1.08,edge,2*L,.09,.11,steel)
   box(0,1.15,edge,2*L,.06,.12,snow)
   box(0,.58,edge,2*L,.07,.07,steel)
   const posts=Math.ceil(L*2/1.9)
   for(let i=0;i<=posts;i++)box(L*(2*i/posts-1),.59,edge,.09,1,.09,steel)
   box(side*(L-.75),-4.25,0,1.35,7.5,2*W-.35,stone)
   const run=6,drop=Math.max(.2,top-ground(side*(L+run),0)+.18)
   box(side*(L+run/2),-.32-drop/2,0,run,.64,2*W-.25,road,-side*drop)
  }
 }
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),material,parts.length)
 parts.forEach(([matrix,color],i)=>{
  mesh.setMatrixAt(i,matrix)
  mesh.setColorAt(i,new T.Color(color))
 })
 mesh.layers.enable(1)
 scene.add(mesh)
}
