// Centre lines from IGN BD TOPO. Distances are horizontal metres.
// Each record is [east, elevation, south, structure on the following span].
import {stations} from './express.js'
import lines from './railLines.json' with {type:'json'}
const {hypot,min,max,floor}=Math
function path(rows){
 const points=[]
 let length=0
 for(let i=0;i<rows.length;i++){
  const [x,y,z,type]=rows[i],p=rows[max(0,i-1)],q=rows[min(rows.length-1,i+1)]
  const a=Math.atan2(q[2]-p[2],q[0]-p[0])
  length+=hypot(x-p[0],z-p[2])
  points.push({x,y,z,type,a,d:length})
 }
 function sample(d){
  d=max(0,min(length,d))
  let i=min(points.length-2,floor(d/5))
  while(points[i].d>d)i--
  while(i<points.length-2&&points[i+1].d<d)i++
  const p=points[i],q=points[i+1],f=(d-p.d)/(q.d-p.d)
  const angle=q.a-p.a
  return {x:p.x+(q.x-p.x)*f,y:p.y+(q.y-p.y)*f,z:p.z+(q.z-p.z)*f,
   a:p.a+Math.atan2(Math.sin(angle),Math.cos(angle))*f,d,type:p.type}
 }
 return {points,length,sample}
}
export const tracks=lines.map(path)
// Along-track metres at the winter platform, shared by train, stop and snow.
export const bellevueWinter=4925

// A sparse 1 m terrain grid. Layer zero starts with a 512 × 640
// directory of 32 m cells packed into 320 rows. Each resident page
// stores its tile indices and layer, with a duplicated edge for filtering.
export const railLayers=3
const sheet=new Uint8Array(1024*1024*4*railLayers)
let pages=0
function page(x,z,create){
 const col=(x+11328)>>5,row=(z+15872)>>5
 if(col<0||col>=512||row<0||row>=640)return -1
 const k=(col+row*512)*4
 if(!sheet[k]){
  if(!create)return -1
  const tile=310+pages++  // reserve ten tile rows for the directory
  if(tile>=961*railLayers)throw Error('Rail survey exceeds texture page limit')
  sheet[k]=1+tile%31;sheet[k+1]=floor(tile/31)%31;sheet[k+2]=floor(tile/961)
 }
 return 4*((sheet[k]-1)*33+(sheet[k+1]*33+sheet[k+2]*1024)*1024+(x&31)+(z&31)*1024)
}
function bake(){
 const nearest=new Float32Array(sheet.length/4).fill(1e6)
 for(const [line,{points}] of tracks.entries()){
  for(let i=1;i<points.length;i++){
   const p=points[i-1],q=points[i],dx=q.x-p.x,dz=q.z-p.z,len=q.d-p.d
   const platform=line===2&&stations.some(([d])=>Math.abs(p.d-d)<37)
   const middle=p.type===-1&&points[i-2]?.type===-1&&q.type===-1
   for(let z=floor(min(p.z,q.z))-11;z<=max(p.z,q.z)+11;z++){
    for(let x=floor(min(p.x,q.x))-11;x<=max(p.x,q.x)+11;x++){
     const along=((x-p.x)*dx+(z-p.z)*dz)/(len*len),t=min(1,max(0,along))
     const dist=(x-p.x-t*dx)**2+(z-p.z-t*dz)**2
     if(dist>121)continue
     const k=page(x,z,true)
     if(k<0||nearest[k/4]<=dist)continue
     nearest[k/4]=dist
     const h=Math.round((p.y+(q.y-p.y)*along-.36)*10)
     // Keep a full bilinear sample of valid heights beyond the fade.
     const weight=min(1,max(0,(9-Math.sqrt(dist))/(platform?3.5:5.8)))
     sheet[k]=h>>8;sheet[k+1]=h&255
     const bridge=p.type===1,fade=weight*weight*(3-2*weight)
     sheet[k+2]=middle||bridge?0:Math.round(255*fade)
     // Alpha > 0 excludes trees. Above 128 the remaining range cuts
     // intrusive banks at bridge ends without filling in the gorge.
     sheet[k+3]=!middle&&dist<(platform?121:bridge?98:31)?128+(bridge?Math.round(127*fade):0):0
    }
   }
  }
 }
 for(let x=-11328;x<5056;x+=32)for(let z=-15872;z<4608;z+=32){
   const k=page(x,z)
   if(k<0)continue
   for(let j=0;j<=32;j++)for(const [u,v] of [[32,j],[j,32]]){
    const src=page(x+u,z+v)
    if(src>=0)sheet.copyWithin(k+4*(u+v*1024),src,src+4)
   }
 }
 return sheet
}
export const railSheet=bake()
export function onTrack(x,z){
 const k=page(Math.round(x),Math.round(z))
 return k>=0&&sheet[k+3]>0
}
export function railHeight(x,z,h){
 const u=floor(x),v=floor(z),k=page(u,v)
 if(k<0)return h
 const a=x-u,b=z-v
 const blend=i=>(1-b)*((1-a)*sheet[i]+a*sheet[i+4])+b*((1-a)*sheet[i+4096]+a*sheet[i+4100])
 const cut=max(0,(blend(k+3)-128)/127),weight=blend(k+2)/255
 if(!weight&&!cut)return h
 const delta=(256*blend(k)+blend(k+1))*.1-h
 return h+weight*delta+cut*min(0,delta)
}
export const railShader=`
float railway(vec2 p,float h){
 vec2 a=p+vec2(11328.,15872.);
 if(any(lessThan(a,vec2(0.)))||any(greaterThanEqual(a,vec2(16384.,20480.))))return h;
 ivec2 ij=ivec2(a/32.);
 int k=ij.x+ij.y*512;
 vec3 tile=round(texelFetch(materials,ivec3(k%1024,k/1024,20),0).rgb*255.);
 if(tile.x<.5)return h;
 vec2 uv=tile.xy*33.+vec2(-33.,0.)+mod(a,32.)+.5;
 vec4 bed=textureLod(materials,vec3(uv/1024.,20.+tile.z),0.);
 float delta=dot(bed.rg,vec2(6528.,25.5))-h;
 float cut=max(0.,(bed.a*255.-128.)/127.);
 return h+bed.b*delta+cut*min(0.,delta);
}`
