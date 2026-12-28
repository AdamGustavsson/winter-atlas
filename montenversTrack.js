// Two centre lines from IGN BD TOPO. Distances are horizontal metres.
// Each record is [east, elevation, south, structure on the following span].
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

// A sparse grid of 32 m squares in one existing texture array layer.
// The first 32 rows map cell to page. Duplicate the last sample on both
// edges so the GPU can filter across page boundaries in a single lookup.
const sheet=new Uint8Array(1024*1024*4)
let pages=0
function cell(x,z){
 if(x>=0&&x<3584&&z>=-4864&&z< -2944)return ((x>>5)+((z+4864)>>5)*112)*4
 if(x>=-11328&&x< -5184&&z>=1664&&z<4544)return (7000+((x+11328)>>5)+((z-1664)>>5)*192)*4
 return -1
}
function page(x,z,create){
 const k=cell(x,z)
 if(k<0)return -1
 if(!sheet[k]){
  if(!create)return -1
  if(pages>=930)throw Error('Rail survey exceeds texture page limit')
  sheet[k]=1+pages%31;sheet[k+1]=floor(pages/31);pages++
 }
 return 4*((sheet[k]-1)*33+(32+sheet[k+1]*33)*1024+(x&31)+(z&31)*1024)
}
function bake(){
 const nearest=new Float32Array(1024*1024).fill(1e6)
 for(const {points} of tracks){
  for(let i=1;i<points.length;i++){
   const p=points[i-1],q=points[i],dx=q.x-p.x,dz=q.z-p.z,len=q.d-p.d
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
     const weight=min(1,max(0,(9-Math.sqrt(dist))/5.8))
     sheet[k]=h>>8;sheet[k+1]=h&255
     sheet[k+2]=middle||p.type===1?0:Math.round(255*weight*weight*(3-2*weight))
     sheet[k+3]=!middle&&dist<(p.type===1?98:31)?255:0
    }
   }
  }
 }
 for(const [x0,z0,w,n] of [[0,-4864,112,60],[-11328,1664,192,90]]){
  for(let x=x0;x<x0+w*32;x+=32)for(let z=z0;z<z0+n*32;z+=32){
   const k=page(x,z)
   if(k<0)continue
   for(let j=0;j<=32;j++)for(const [u,v] of [[32,j],[j,32]]){
    const src=page(x+u,z+v)
    if(src>=0)sheet.copyWithin(k+4*(u+v*1024),src,src+4)
   }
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
 const weight=blend(k+2)/255
 if(!weight)return h
 return h+weight*((256*blend(k)+blend(k+1))*.1-h)
}
export const railShader=`
float railway(vec2 p,float h){
 vec2 a=p.x<0.?p-vec2(-11328.,1664.):p-vec2(0.,-4864.);
 vec2 size=p.x<0.?vec2(192.,90.):vec2(112.,60.);
 if(any(lessThan(a,vec2(0.)))||any(greaterThanEqual(a,size*32.)))return h;
 ivec2 ij=ivec2(a/32.);
 int k=ij.x+ij.y*int(size.x)+(p.x<0.?7000:0);
 vec2 tile=round(texelFetch(materials,ivec3(k%1024,k/1024,20),0).rg*255.);
 if(tile.x<.5)return h;
 vec2 uv=tile*33.+vec2(-33.,32.)+mod(a,32.)+.5;
 vec3 bed=textureLod(materials,vec3(uv/1024.,20.),0.).rgb;
 return mix(h,dot(bed.rg,vec2(6528.,25.5)),bed.b);
}`
