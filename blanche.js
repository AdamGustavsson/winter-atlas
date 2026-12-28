// IGN BD TOPO on the atlas grid. +d follows the traffic on each carriageway.
// Local lateral distances are positive to the right of travel.
import survey from './blanche.json' with {type:'json'}
const {sin,cos,hypot,min,max,atan2,round,floor}=Math
export const deck=1273.85
export const apron=[[-942,-791],[-858,-824],[-816,-847],[-816,-898],[-775,-939],[-729,-915],
 [-729,-864],[-743,-837],[-743,-805],[-743,-787],[-752,-772],[-778,-762],[-800,-716],[-857,-714],
 [-914,-729],[-914,-753],[-883,-758],[-880,-771],[-942,-772]]
// End of the three-lane climb, across the torrent to the apron.
const approach=[
 [-1100,1253.6,-713],[-1050,1256.8,-734],[-1010,1259.5,-752],[-969,1262.3,-769],
 [-946,1264,-778],[-922,1265.6,-785],[-894,1267.5,-793],[-870,1269.2,-798],
 [-851,1270.6,-800],[-832,1272,-800],[-813,1273.35,-800],[-806,deck,-800]
]
function line(rows,index){
 const points=[]
 let length=0
 for(const [i,[x,y,z,t,n]] of rows.entries()){
  const p=rows[i-1]??rows[i],q=rows[i+1]??rows[i]
  length+=hypot(x-p[0],z-p[2])
  const a=atan2(q[2]-z,q[0]-x),b=atan2(z-p[2],x-p[0])
  const angle=i===0?a:i===rows.length-1?b:b+.5*atan2(sin(a-b),cos(a-b))
  const w=index===2?n===4?8:n===3?5.85:4.45:n===1?3.1:4.52
  points.push({x,y,z,t,n,a:angle,d:length,w})
 }
 function sample(d,side=0){
  d=max(0,min(length,d))
  let i=0,j=points.length-1
  while(j>i+1){
   const k=(i+j)>>1
   if(points[k].d<=d)i=k
   else j=k
  }
  const p=points[i],q=points[j],u=(d-p.d)/(q.d-p.d)
  const a=p.a+atan2(sin(q.a-p.a),cos(q.a-p.a))*u
  return {x:p.x+(q.x-p.x)*u-sin(a)*side,y:p.y+(q.y-p.y)*u,z:p.z+(q.z-p.z)*u+cos(a)*side,
   a,d,w:p.w+(q.w-p.w)*u,n:p.n,t:p.t,slope:atan2(q.y-p.y,q.d-p.d)}
 }
 return {points,length,sample}
}
export const [east,west,climb]=survey.map((rows,i)=>line(i===2?
 rows.concat(approach.map(([x,y,z],k)=>[x,y,z,k===3?1:0,4])):rows,i))
export const roads=[east,west,climb]

// Rasterise the deck edges and tree clearance in sparse survey pages.
// Do this before duplicating tile edges. A bridge does not lift the river
// or the railway beneath it. The middle of a bore leaves the hill intact.
function gradeRoads(page,sheet,nearest){
 nearest.fill(Infinity)
 // Allow room for diagonal triangles at coarser terrain levels.
 const margin=x=>5+3*max(0,min(1,(-x-6000)/200))
 function set(x,z,y,d,edge,bridge=0,fade=4){
  const k=page(x,z,true)
  if(k<0)return
  const shoulder=edge>2?margin(x):2,gap=d-edge,prev=nearest[k/4]
  // At a crossing or steep median the lower road owns the terrain.
  // Leave the upper deck free to span the lower carriageway.
  const h=round((y-.65-bridge*2.9)*10)
  const u=max(0,min(1,(shoulder+fade-gap)/fade))
  if(d>=0&&prev<Infinity){
   const old=sheet[k]*256+sheet[k+1],diff=h-old
   if(gap<shoulder&&prev<shoulder){
    if(diff>2||diff>=-2&&prev<=gap)return
   }else if(prev<=gap)return
  }
  nearest[k/4]=gap
  sheet[k]=h>>8;sheet[k+1]=h&255
  sheet[k+2]=round(255*u*u*(3-2*u))
  sheet[k+3]=round(255*bridge)
 }
 for(const {points} of roads){
  let start=0,end=0
  for(let i=1;i<points.length;i++){
   const p=points[i-1],q=points[i],dx=q.x-p.x,dz=q.z-p.z,len=q.d-p.d
   // End the cut at the portal. The distance to the last surface
   // segment rounds the hillside back over the lining.
   if(p.t<0)continue
   if(p.t===1&&points[i-2]?.t!==1){
    start=p.d
    let j=i
    while(j<points.length-1&&points[j].t===1)j++
    end=points[j].d
   }
   // The coarse western DEM includes steep rock at the tunnel mouths.
   // Ease the cut back into the hillside across several DEM cells.
   const fade=4+max(0,min(1,(-p.x-6100)/450))*(6+17*max(0,1-Math.abs(p.x+9180)/900)+10*max(0,1-Math.abs(p.x+10360)/550))
   const radius=max(p.w,q.w)+margin(min(p.x,q.x)-50)+1.5+fade
   for(let z=floor(min(p.z,q.z)-radius);z<=max(p.z,q.z)+radius;z++){
    for(let x=floor(min(p.x,q.x)-radius);x<=max(p.x,q.x)+radius;x++){
     const along=((x-p.x)*dx+(z-p.z)*dz)/(len*len),f=max(0,min(1,along))
     const d=hypot(x-p.x-f*dx,z-p.z-f*dz)
     if(d>radius)continue
     const w=p.w+f*(q.w-p.w)
     // Always store a valid height, even on a span. Bilinear filtering
     // otherwise pulls neighbouring abutments down toward zero elevation.
     const s=p.d+f*len,b=p.t===1?min(1,(s-start)/12,(end-s)/12):0
     set(x,z,p.y+(q.y-p.y)*f,d,w,b*b*(3-2*b),fade)
    }
   }
  }
 }
 // Soften the breakpoint between a low road and a high one. Propagate
 // the lower shoulder a short way uphill, without ever raising pavement.
 for(const step of [1,-1]){
  for(let x=step>0?-11296:-6010;x>=-11296&&x<=-6010;x+=step){
   for(let z=step>0?-4096:1023;z>=-4096&&z<1024;z+=step){
    const k=page(x,z)
    if(k<0){z+=step>0?31-(z&31):z&31;continue}
    if(!sheet[k+2])continue
    for(const src of [page(x-step,z),page(x,z-step)]){
     if(src<0||!sheet[src+2])continue
     const h=sheet[src]*256+sheet[src+1]+6
     if(h>=sheet[k]*256+sheet[k+1])continue
     sheet[k]=h>>8;sheet[k+1]=h&255
    }
   }
  }
 }
 // Return the slope over each secondary portal under the concrete hood.
 for(const {points} of roads)for(let i=1;i<points.length;i++){
  const p=points[i],enter=p.t<0
  if(enter===(points[i-1].t<0)||p.x>-8000)continue
  const dx=cos(p.a)*(enter?1:-1),dz=sin(p.a)*(enter?1:-1)
  for(let z=floor(p.z)-33;z<=p.z+33;z++)for(let x=floor(p.x)-33;x<=p.x+33;x++){
   const k=page(x,z)
   if(k<0||!sheet[k+2])continue
   const along=(x-p.x)*dx+(z-p.z)*dz,side=Math.abs((z-p.z)*dx-(x-p.x)*dz)
   const f=min(1,(along-6)/6,(14-side)/8,(nearest[k/4]-6.5)/1.5)
   if(f<=0)continue
   const lift=f*f*(3-2*f),h=round((sheet[k]*256+sheet[k+1])+95*lift)
   sheet[k]=h>>8;sheet[k+1]=h&255
   sheet[k+2]=round(sheet[k+2]*(1-lift*max(0,min(1,(along-12)/17))))
  }
 }
 for(let z=-951;z<-700;z++)for(let x=-954;x<-705;x++){
  let inside=false,r=Infinity
  for(let i=0;i<apron.length;i++){
   const [a,b]=apron[i],[c,d]=apron[(i+1)%apron.length]
   if((b>z)!==(d>z)&&x<a+(z-b)*(c-a)/(d-b))inside=!inside
   const u=max(0,min(1,((x-a)*(c-a)+(z-b)*(d-b))/((c-a)**2+(d-b)**2)))
   r=min(r,(x-a-u*(c-a))**2+(z-b-u*(d-b))**2)
  }
  // Fill over the lining behind the portal. The short vertical transition
  // is concealed inside the ventilation building, below its roof.
  if(x>=-746&&x<=-709&&Math.abs(z+821)<24){
   const rise=max(0,min(1,(x+746)/8))
   const edge=Math.max(Math.abs(z+821),x+729)
   set(x,z,deck+10.7*rise,edge-13,0)
  }else if(inside||r<100)set(x,z,plazaHeight(x),inside?-1:Math.sqrt(r),2)
 }
}
export const plazaHeight=x=>deck+min(0,x+806)*.073

// Two layers in the existing material array. The first 64 rows hold a
// 352 x 160 directory. Each 32 m tile has an extra row and column.
export const roadSheet=new Uint8Array(2*1024*1024*4)
let tiles=0
function page(x,z,create){
 const i=(x+11328)>>5,j=(z+4096)>>5
 if(i<0||i>=352||j<0||j>=160)return -1
 const k=4*(i+j*352)
 if(!roadSheet[k]){
  if(!create)return -1
  const n=62+tiles++
  if(n>=1922)throw Error('Route Blanche terrain overflow')
  roadSheet[k]=1+n%31;roadSheet[k+1]=floor(n/31)%31;roadSheet[k+2]=floor(n/961)
 }
 return 4*((roadSheet[k]-1)*33+(roadSheet[k+1]*33+roadSheet[k+2]*1024)*1024+(x&31)+(z&31)*1024)
}
gradeRoads(page,roadSheet,new Float32Array(roadSheet.length/4))
for(let x=-11328;x<-64;x+=32)for(let z=-4096;z<1024;z+=32){
 const k=page(x,z)
 if(k<0)continue
 for(let j=0;j<=32;j++)for(const [u,v] of [[32,j],[j,32]]){
  const src=page(x+u,z+v)
  if(src>=0)roadSheet.copyWithin(k+4*(u+v*1024),src,src+4)
 }
}
export function onRoad(x,z){
 const k=page(round(x),round(z))
 return k>=0&&roadSheet[k+2]===255
}
export function roadHeight(x,z,h){
 const u=floor(x),v=floor(z),k=page(u,v)
 if(k<0)return h
 const a=x-u,b=z-v,s=roadSheet
 const blend=i=>(1-b)*((1-a)*s[i]+a*s[i+4])+b*((1-a)*s[i+4096]+a*s[i+4100])
 const delta=(256*blend(k)+blend(k+1))*.1-h
 return h+blend(k+2)/255*(delta-max(0,delta)*blend(k+3)/255)
}
export const roadShader=`
float roadway(vec2 p,float h){
 vec2 a=p+vec2(11328.,4096.);
 if(any(lessThan(a,vec2(0.)))||any(greaterThanEqual(a,vec2(11264.,5120.))))return h;
 ivec2 ij=ivec2(a/32.);
 int k=ij.x+ij.y*352,base=textureSize(materials,0).z-2;
 vec3 tile=round(texelFetch(materials,ivec3(k%1024,k/1024,base),0).rgb*255.);
 if(tile.x<.5)return h;
 vec2 uv=tile.xy*33.+vec2(-33.,0.)+mod(a,32.)+.5;
 vec4 bed=textureLod(materials,vec3(uv/1024.,float(base)+tile.z),0.);
 float delta=dot(bed.rg,vec2(6528.,25.5))-h;
 return h+bed.b*(delta-max(0.,delta)*bed.a);
}`
