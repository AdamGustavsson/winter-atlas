import {makeHomes,replacesLodge,replacesShell} from './mountainHomes.js'
import {stationModel,surveyMesh} from './village.js'
import {liftWalls} from './liftWalls.js'

// Each segment is [x0,z0,x1,z1]. Parity handles either winding, courtyards
// and several adjoining loops. A corner has a round clearance, so a pole
// width of empty snow beside two faces stays skiable.
function inside(edges,x,z){
 let odd=false
 for(let i=0;i<edges.length;i+=4){
  const u=edges[i],v=edges[i+1],w=edges[i+2],h=edges[i+3]
  if((v>z)!==(h>z)&&x<u+(w-u)*(z-v)/(h-v))odd=!odd
 }
 return odd
}
export function wallContact(edges,x,z,r){
 let d2=Infinity,bx,bz,side
 for(let i=0;i<edges.length;i+=4){
  const u=edges[i]-x,v=edges[i+1]-z,dx=edges[i+2]-edges[i],dz=edges[i+3]-edges[i+1]
  const len=dx*dx+dz*dz
  if(!len)continue
  const t=Math.max(0,Math.min(1,-(u*dx+v*dz)/len)),a=u+t*dx,b=v+t*dz
  const d=a*a+b*b
  if(d<d2){d2=d;bx=a;bz=b;side=i}
 }
 if(!Number.isFinite(d2))return null
 const inward=inside(edges,x,z)
 if(!inward&&d2>=r*r)return null
 if(d2<1e-16){
  // Probe at midspan so an exact corner cannot choose the interior
  // normal of the first edge encountered.
  const dx=edges[side+2]-edges[side],dz=edges[side+3]-edges[side+1]
  const u=edges[side]+dx*.5,v=edges[side+1]+dz*.5
  const q=(inside(edges,u-dz*1e-6,v+dx*1e-6)?-1:1)/Math.hypot(dx,dz)
  return {nx:-dz*q,nz:dx*q,depth:r}
 }
 const d=Math.sqrt(d2)*(inward?1:-1)
 return {nx:bx/d,nz:bz/d,depth:r+d}
}

function rectangle(x,z,w,d,a){
 const u=Math.cos(a)*w/2,v=Math.sin(a)*w/2,p=-Math.sin(a)*d/2,q=Math.cos(a)*d/2
 const A=[x-u-p,z-v-q],B=[x+u-p,z+v-q],C=[x+u+p,z+v+q],D=[x-u+p,z-v+q]
 return [...A,...B,...B,...C,...C,...D,...D,...A]
}

// In the interleaved survey, wall pairs begin with the two upper corners.
// Roof triangles may precede the walls. Dressing changes the style codes
// and UVs, and replacements clear entire ranges of the shared buffer.
function readShell(vertices,house){
 const edges=[]
 for(let i=house.a;i+35<house.b;){
  const style=vertices[i+5]>>8
  if(style===0||style===5||style===10||style>=16&&style<96||style<0&&style>=-32){
   const u=vertices[i]/4,v=vertices[i+2]/4,w=vertices[i+6]/4,h=vertices[i+8]/4
   if(u!==w||v!==h){
    // Adjacent roof sections share an internal partition. Removing both
    // copies keeps an embedded skier's nearest exit on the outside.
    let j=0
    for(;j<edges.length;j+=4){
     if(edges[j]===w&&edges[j+1]===h&&edges[j+2]===u&&edges[j+3]===v||
        edges[j]===u&&edges[j+1]===v&&edges[j+2]===w&&edges[j+3]===h)break
    }
    if(j<edges.length)edges.splice(j,4)
    else edges.push(u,v,w,h)
   }
   i+=36
  }else i+=18
 }
 return edges
}

// Replay only the main structural volumes from the architectural drawing.
// Decks, projecting eaves, signs and canopies do not fill the space below.
// Preserve each wing's own local transform, including nested rotations.
function homeWalls(site,floor,add){
 let x=site.x,y=floor,z=site.z,a=site.a
 const point=(u,v)=>[x+Math.cos(a)*u-Math.sin(a)*v,z+Math.sin(a)*u+Math.cos(a)*v]
 const roof=floor+site.g.boundingBox.max.y
 function box(u,h,v,w,t,d){
  if(w<1||d<1||t<.8)return
  const [X,Z]=point(u,v)
  add(rectangle(X,Z,w,d,a),roof,y+h-t/2,y+h+t/2)
 }
 function at(u,h,v,angle,fn){
  const prev=[x,y,z,a],[X,Z]=point(u,v)
  x=X;y+=h;z=Z;a+=angle
  fn()
  ;[x,y,z,a]=prev
 }
 // A refuge with a round footprint uses vertical quads for its walls.
 const curved=[]
 function quad(p,q,r,s){
  if(p[0]!==s[0]||p[2]!==s[2]||q[0]!==r[0]||q[2]!==r[2]||s[1]-p[1]<.8||p[1]<0)return
  curved.push(...point(p[0],p[2]),...point(q[0],q[2]))
 }
 function loft(u,h,v,w,d,U,H,V,W,D){
  // Tapered stone footings continue below the raised wings.
  if(H<.2)box(U,(h+H)/2,V,W,H-h,D)
 }
 const skip=()=>{}
 site.draw({box,at,loft,quad,face:skip,roof:skip,windowBay:skip,sign:skip,door:skip,
  rail:skip,chimney:skip,deck:skip,beam:skip})
 if(curved.length>=12)add(curved,roof)
}

// One lazy index per resident survey. Outside the high-resolution areas
// the town and the named huts remain visible, without any piste lodges.
export function skiWalls(data,shells,paths,ground){
 const cells=new Map(),survey=surveyMesh(shells)
 const near=(x,z)=>!data||x>data.x-80&&z>data.z-80&&x<data.x+data.w+80&&z<data.z+data.w+80
 const key=(i,j)=>i*8192+j,cell=v=>Math.floor(v/32)
 function index(house){
  for(let i=cell(house.x-house.w);i<=cell(house.x+house.w);i++)
   for(let j=cell(house.z-house.d);j<=cell(house.z+house.d);j++){
    const k=key(i,j)
    if(!cells.has(k))cells.set(k,[])
    cells.get(k).push(house)
   }
 }
 function add(edges,top,low=-Infinity,high=top){
  let x=Infinity,z=x,X=-x,Z=X
  for(let i=0;i<edges.length;i+=2){
   x=Math.min(x,edges[i]);X=Math.max(X,edges[i]);z=Math.min(z,edges[i+1]);Z=Math.max(Z,edges[i+1])
  }
  index({x:(x+X)/2,z:(z+Z)/2,w:(X-x)/2,d:(Z-z)/2,edges,top,low,high})
 }
 if(survey)for(const list of [shells,survey.large])for(const s of list){
  if(!near(s.x,s.z)||replacesShell(s.x,s.z)||list===shells&&stationModel(s,paths))continue
  index({...s,low:-Infinity,high:s.top})
 }
 for(const [x,h,z,w,d,a,y] of data?.lodges||[])if(!replacesLodge(x,z))
  add(rectangle(x,z,w,d,a),h+1.12*y,h-.85*y,h+.77*y)
 if(paths.length)liftWalls(paths,ground,rectangle,add)
 for(const site of makeHomes().models){
  const {x,z,y,offset=0}=site
  if(!near(x,z))continue
  const ridge=site.ridge&&shells.find(s=>s.x===x&&s.z===z)
  homeWalls(site,y??ridge?.ridgeFloor??ground(x,z)+offset,add)
 }
 function query(x,z,r,contact){
  let nearest=null,top=-Infinity,floor
  for(let i=cell(x-r);i<=cell(x+r);i++)for(let j=cell(z-r);j<=cell(z+r);j++){
   const list=cells.get(key(i,j))
   if(!list)continue
   for(const h of list){
    if(Math.abs(x-h.x)>h.w+r||Math.abs(z-h.z)>h.d+r)continue
    floor??=ground(x,z)
    if(h.low>floor+1.85||h.high<floor+.35)continue
    h.edges??=readShell(survey.vertices,h)
    const hit=wallContact(h.edges,x,z,r)
    if(!hit)continue
    if(!nearest||hit.depth>nearest.depth)nearest=hit
    top=Math.max(top,h.top)
   }
  }
  return contact?nearest:top
 }
 const solid=(x,z,r)=>query(x,z,r,false)
 solid.wall=(x,z,r)=>query(x,z,r,true)
 return solid
}
