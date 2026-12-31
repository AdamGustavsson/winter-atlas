import {roadShader} from './blanche.js'
import * as T from 'three'
import {railShader} from './montenversTrack.js'
import {hotelVertex} from './hotelRock.js'

// A tile may split only where child vertices lie on its triangle planes.
// The distance function is identical on every shared edge, even when
// adjacent tiles are at different levels. The outer ring remains static.
export const terrainSurface=`
uniform float altitude,reach;
uniform sampler2D west,wallMap,wallSun;
uniform highp sampler2D skiGround,skiLight;
uniform vec4 sector;
varying vec3 skiInfo;
float sectorWeight(vec2 p){
 if(sector.w<=0.)return 0.;
 vec2 f=p-sector.xy;
 vec2 edge=min(f,vec2(sector.z)-f);
 float w=smoothstep(4.,130.,min(edge.x,edge.y))*sector.w;
 return w*(1.-smoothstep(-3230.,-3010.,p.y)*(1.-smoothstep(470.,680.,abs(p.x))));
}
varying vec3 wallSlope;
varying vec4 wallLight;
uniform sampler2D ridgeError;
varying float skirt;
uniform float pinnacle;
// Decode each pair before interpolation. Filtering packed bytes independently
// can turn each 255 -> 0 carry (25.6 m) into a ledge on low precision GPUs.
float sampleHeight(highp sampler2D tile,vec2 coord){
 ivec2 size=textureSize(tile,0);
 vec2 p=clamp(coord*vec2(size),vec2(0.),vec2(size-1));
 ivec2 a=ivec2(p),b=min(a+1,size-1);
 vec2 f=fract(p);
 const vec2 scale=vec2(6528.,25.5);
 float h00=dot(texelFetch(tile,a,0).rg,scale);
 float h10=dot(texelFetch(tile,ivec2(b.x,a.y),0).rg,scale);
 float h01=dot(texelFetch(tile,ivec2(a.x,b.y),0).rg,scale);
 float h11=dot(texelFetch(tile,b,0).rg,scale);
 return mix(mix(h00,h10,f.x),mix(h01,h11,f.x),f.y);
}
float correction(vec2 r){
 vec2 uv=r+.5/vec2(4096.,6144.);
 if(textureSize(survey,0).y==6144)return textureLod(survey,uv,0.).r;
 // Each RG texel holds two consecutive rows. Let hardware interpolate
 // along x, then interpolate the two requested rows vertically.
 float row=clamp(r.y*6144.,0.,6143.);
 vec2 q=vec2(uv.x,(floor(row*.5)+.5)/3072.);
 vec2 pair=textureLod(survey,q,0.).rg;
 if(mod(floor(row),2.)>0.)pair=vec2(pair.g,textureLod(survey,q+vec2(0.,1./3072.),0.).r);
 return mix(pair.x,pair.y,fract(row));
}
${hotelVertex}
${railShader}
${roadShader}
vec3 terrainPoint(vec2 p){
 vec2 a=localUV(p),i=iceUV(p),m=macroUV(p),r=surveyUV(p),e=midiUV(p);
 float h=0.,weight=0.;
 if(inside(e)){
   float n=float(textureSize(midi,0).x);
   vec2 edge=min(e*n,n-1.-e*n);
   weight=smoothstep(0.,n*.0664,min(edge.x,edge.y));
   h=sampleHeight(midi,e);
 }
 if(weight<1.){
  vec2 wall=wallUV(p),wuv=westUV(p);
  float faceMix=wallAmount(wall),westMix=westAmount(wuv);
  float base=0.;
  if(max(faceMix,westMix)<1.){
   if(inside(m))base=sampleHeight(micro,m);
   else if(inside(i))base=sampleHeight(ice,i);
   else if(inside(a)){
    base=sampleHeight(alps,a);
    if(inside(r))base+=(correction(r)*255.-128.)/13.;
    float rim=min(min(a.x,1.-a.x),min(a.y,1.-a.y));
    if(rim<.015)base=mix(sampleHeight(farTex,farUV(p)),base,smoothstep(.001,.015,rim));
   }else base=sampleHeight(farTex,farUV(p));
  }
  if(faceMix>0.&&westMix<1.)base=mix(base,sampleHeight(wallMap,wall),faceMix);
  if(westMix>0.)base=mix(base,sampleHeight(west,wuv),westMix);
  h=mix(base,h,weight);
 }
 float sw=sectorWeight(p),lane=0.;
 if(sw>0.){
   vec2 st=(p-sector.xy)/sector.z;
   h=mix(h,hotelHeight(p,sampleHeight(skiGround,st)),sw);
   lane=smoothstep(.14,.29,textureLod(skiGround,st+1./sector.z,0.).a)*sw;
 }
 h=chevreHeight(p,h);
 vec4 shelf=mottets(p);
 h=mix(h,dot(shelf.rg,vec2(6528.,25.5)),shelf.b);
 vec2 moved=p;
 vec3 fold=vec3(0.);
 if(inside(m)){fold=textureLod(folds,m+.5/2048.,0.).rgb*255.-128.;moved+=fold.rg/36.;}
 // Asymmetric wind lips are geometry. Their normals persist past the
 // transition to a coarser tile and taper out on exposed rock.
 float range=length(vec3(cameraPosition.x-p.x,cameraPosition.y-h,cameraPosition.z-p.y));
 h+=fold.b/16.*smoothstep(480.,1000.,range);
 if(h>1650. && range<670.){
   vec2 g=(inside(m)?textureLod(mn,m,0.).rg:textureLod(an,a,0.).rg)*2.-1.;
   float w=(1.-smoothstep(.34,.79,length(g)))*smoothstep(1650.,2500.,h)*(1.-smoothstep(290.,670.,range));
   float drift=textureLod(materials,vec3(windUV(p),5.),1.8).b*2.-1.;
   h+=.73*drift*w*(1.-.94*lane)+cornice(p).z;
 }
 return vec3(moved.x,railway(p,roadway(p,h)),moved.y);
}
// Sample the same diagonal used by grid(). A point halfway along an edge
// or a diagonal belongs at the midpoint of the two parent vertices, never
// at a corner. Forced survey tiles can span more than one parent level.
vec3 planeAt(vec2 p,float spacing){
 const vec2 origin=vec2(-11000.,-11600.);
 vec2 uv=(p-origin)/spacing;
 vec2 f=fract(uv);
 vec2 corner=p-f*spacing;
 if(f.x+f.y>1.){
   corner+=spacing;
   spacing=-spacing;
   f=1.-f;
 }
 // Put the non-zero weights first. Adjacent GPU lanes can now share
 // the same lookup path for coincident points and all three edge types.
 vec2 b=corner+vec2(spacing,0.),c=corner+vec2(0.,spacing);
 if(f.x+f.y==1.){corner=c;f.y=0.;}
 else if(f.x==0.){b=c;f=f.yx;}
 vec3 result=terrainPoint(corner)*(1.-f.x-f.y);
 if(f.x>0.)result+=terrainPoint(b)*f.x;
 if(f.y>0.)result+=terrainPoint(c)*f.y;
 return result;
}
vec3 morph(vec2 p,float width){
 // The source coordinate stays fixed even inside a morph. Interpolate
 // displaced 3D points so genuine ice overhangs keep their lateral relief.
 sheetPos=p;
 if(width>25000.)return terrainPoint(p);
 float boost=1.+pinnacle*(1.-smoothstep(100.,310.,distance(p,vec2(1390.,1565.))));
 // Keep the Brévent gullies resolved between the station and both exits.
 vec2 gap=max(abs(p-vec2(-2340.,-4870.))-vec2(435.,1010.),vec2(0.));
 vec2 hotelGap=max(abs(p-vec2(-1928.,-5776.))-vec2(384.,256.),vec2(0.));
 boost+=.91*(1.-smoothstep(70.,265.,min(length(gap),length(hotelGap))));
 vec2 pas=max(abs(p-vec2(5152.,-5000.))-vec2(1500.),vec2(0.));
 boost+=.72*(1.-smoothstep(0.,160.,length(pas)));
 float serac=1.-smoothstep(525.,858.,distance(p,vec2(4820.,1245.)));
 boost+=1.24*(1.-smoothstep(415.,680.,distance(p,vec2(882.,2040.))));
 boost+=.9*(1.-smoothstep(480.,760.,distance(p,vec2(-74.,6762.))));
 boost+=serac*mix(.74,1.10,smoothstep(80.,315.,distance(cameraPosition.xz,p)));
 float d=length(vec3(p-cameraPosition.xz,altitude))/reach;
 float t=0.;
 for(int j=0;j<11;j++){
   if(width>25000.)break;
   // Sharp crests need more silhouette samples across the valley.
   float b=boost;
   if(width>=400.)b+=.55*smoothstep(4.,15.,textureLod(ridgeError,localUV(p),0.).r*255.);
   t=smoothstep(1.62,3.04,d/(width*b));
   if(t<1.)break;
   width*=2.;
   t=0.;
 }
 vec3 fine=planeAt(p,width/64.);
 if(t<=0.)return fine;
 return mix(fine,planeAt(p,width/32.),t);
}
`
export const vertex=terrainSurface+`
void main(){
 float s=modelMatrix[0][0];
 skirt=position.y;
 world=morph((modelMatrix*vec4(position,1.)).xz,s);
 // Sample slope, occlusion and light at the original survey coordinates.
 wallSlope=vec3(0.);wallLight=vec4(0.);
 vec2 uv=wallUV(sheetPos);
 float blend=wallAmount(uv)*(1.-smoothstep(3500.,5500.,distance(world,cameraPosition)));
 if(blend>0.){
   vec2 q=uv+.5/2048.,stepX=vec2(1./2048.,0.);
   vec2 d=vec2(sampleHeight(wallMap,uv-stepX)-sampleHeight(wallMap,uv+stepX),
               sampleHeight(wallMap,uv-stepX.yx)-sampleHeight(wallMap,uv+stepX.yx))/3.;
   wallSlope=vec3(d/sqrt(1.+dot(d,d)),blend);
   wallLight=vec4(texture2D(wallSun,q).rgb,texture2D(wallMap,q).b);
 }
 float sw=sectorWeight(sheetPos);
 skiInfo=vec3(0.);
 if(sw>0.){
   vec2 q=(sheetPos-sector.xy)/sector.z;
   vec2 ra=textureLod(skiGround,q+1./sector.z,0.).ba;
   vec2 dx=vec2(2./sector.z,0.);
   vec2 slope=vec2(sampleHeight(skiGround,q-dx)-sampleHeight(skiGround,q+dx),
                    sampleHeight(skiGround,q-dx.yx)-sampleHeight(skiGround,q+dx.yx))*.25;
   wallSlope=vec3(slope*inversesqrt(1.+dot(slope,slope)),sw);
   wallLight=textureLod(skiLight,q+4./sector.z,0.);
   skiInfo=vec3(ra,sw);
 }
 world.y+=position.y*s;
 offset=world-cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
// Sample the rendered diagonal on the CPU when placing skiers. The
// height source may include route-specific drift and groomed snow.
export function planeHeight(x,z,spacing,height){
 const u=(x+11000)/spacing,v=(z+11600)/spacing
 let a=u-Math.floor(u),b=v-Math.floor(v)
 let x0=x-a*spacing,z0=z-b*spacing
 if(a+b>1){
  x0+=spacing;z0+=spacing;spacing=-spacing
  a=1-a;b=1-b
 }
 return (1-a-b)*height(x0,z0)+a*height(x0+spacing,z0)+b*height(x0,z0+spacing)
}

// Match both Brévent refinement regions in the vertex shader. For tiles
// include the half-width and the existing five-metre transition margin.
export function breventDistance(x,z,pad=0){
 const gap=(dx,dz)=>Math.hypot(Math.max(0,dx-pad),Math.max(0,dz-pad))
 return Math.min(gap(Math.abs(x+2340)-435,Math.abs(z+4870)-1010),
                 gap(Math.abs(x+1928)-384,Math.abs(z+5776)-256))
}

// A tile forced by a survey boundary can be much farther away than
// its siblings. Once all vertices lie on coarser triangle planes,
// their subdivisions are redundant. Bound distance by the closest point.
export function gridSize(width,distanceSq,boost,reach,ridge=.55){
 let n=64
 while(n>8&&width<=25000){
  const limit=3.041*width*reach*(boost+(width>=400?ridge:0))
  if(distanceSq<limit*limit)break
  n/=2
  width*=2
 }
 return n
}

// The filtered 32 x 32 ridge map can never exceed its largest supporting
// texel. Keep a conservative bound on each tile, including the half texel
// border and clamped outer ring, instead of assuming every hill is a crag.
export function ridgeBound(data,x,z,s){
 const cell=i=>Math.max(0,Math.min(31,i))
 const a=cell(Math.floor((x+11000)/800-.5)),b=cell(Math.ceil((x+s+11000)/800-.5))
 const c=cell(Math.floor((z+11600)/800-.5)),d=cell(Math.ceil((z+s+11600)/800-.5))
 let max=0
 for(let j=c;j<=d;j++)for(let i=a;i<=b;i++){
  max=Math.max(max,data[32*j+i])
  if(max>=15)return .55
 }
 return .55*T.MathUtils.smoothstep(max,4,15)
}

function grid(n,skirt=n) {
 const verts=[],idx=[]
 for(let j=-1;j<=n+1;j++)for(let k=-1;k<=n+1;k++){
  const side=j<0||k<0||j>n||k>n
  verts.push(T.MathUtils.clamp(k/n,0,1),side?-2/skirt:0,T.MathUtils.clamp(j/n,0,1))
 }
 // Traverse narrow strips so the GPU can reuse transformed vertices across
 // successive rows, including the expensive survey lookups on shared edges.
 const m=n+3
 for(let x=0;x<m-1;x+=8)for(let j=0;j<m-1;j++)for(let k=x;k<Math.min(x+8,m-1);k++){
  const l=j*m+k
  idx.push(l,l+m,l+1,l+1,l+m,l+m+1)
 }
 const geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(verts,3));geom.setIndex(idx)
 return geom
}

export function clipmap(scene, camera, sites, height, scenery, sectors) {
 const mat=sites[0].mat
 // A single distance multiplier drives BOTH the CPU split and GPU collapse.
 // Changing one without the other cracks adjoining tiles.
 const reach=mat.uniforms.reach.value,ridges=mat.uniforms.ridgeError.value.image.data
 const grids=Object.fromEntries([8,16,32,64].map(n=>[n,grid(n,64)]))
 const outer=grid(192),pool=[]
 const frustum=new T.Frustum(),view=new T.Matrix4(),box=new T.Box3()
 function mesh(geom,x,z,s){
  const m=new T.Mesh(geom,mat)
  m.position.set(x,0,z);m.scale.setScalar(s);m.frustumCulled=false;scene.add(m)
  return m
 }
 const rim=[]
 for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)if(j||k){
  const x=-11000+j*25600,z=-11600+k*25600
  rim.push([mesh(outer,x,z,25600),new T.Box3(new T.Vector3(x,0,z),new T.Vector3(x+25600,5100,z+25600))])
 }
 let count=0,altitude=0,pinnacle=0
 const pos=camera.position
 function add(x,z,s){
  const hh=height(x+s/2,z+s/2)
  box.min.set(x,Math.max(0,hh-s*2-240),z)
  box.max.set(x+s,Math.min(4900,hh+s*2+240),z+s)
  if(!frustum.intersectsBox(box))return
  const dx=Math.max(0,Math.abs(pos.x-x-s/2)-s/2),dz=Math.max(0,Math.abs(pos.z-z-s/2)-s/2)
  // No sharp "ice zone" boundary. The same transition works along the whole flight.
  // The independent survey sheets share texture slots. These
  // boundaries fall on separate 1600 m tiles of the base quadtree.
  const sector=sectors.find(q=>q.amount>0&&x<q.x+q.w&&z<q.z+q.w&&x+s>q.x&&z+s>q.z)
  const split=sector&&s>800&&(x<sector.x||z<sector.z||x+s>sector.x+sector.w||z+s>sector.z+sector.w)
  const site=sites.find(q=>x<q.x+q.s&&z<q.z+q.s&&x+s>q.x&&z+s>q.z)
  // Keep the entire possible transition band in memory. The shader blends
  // in finer silhouettes only where the elevation error justifies it.
  const ridge=s>=100?ridgeBound(ridges,x,z,s):0
  let boost=1
  if(pinnacle>0){
   const u=Math.max(0,Math.abs(1390-x-s/2)-s/2-5),v=Math.max(0,Math.abs(1565-z-s/2)-s/2-5)
   boost+=pinnacle*(1-T.MathUtils.smoothstep(Math.hypot(u,v),100,310))
  }
  const brevent=breventDistance(x+s/2,z+s/2,s/2+5)
  // Refine the LiDAR and glacier insets along the Passon traverse.
  for(const [cx,cz] of [[8292,-9516],[6872,-6608],[7412,-10688],[7172,-8384],[8196,-7808]]){
   const edge=Math.max(Math.abs(x+s/2-cx),Math.abs(z+s/2-cz))-512-s/2
   if(edge<200){boost+=.91*(1-T.MathUtils.smoothstep(edge,0,200));break}
  }
  boost+=.91*(1-T.MathUtils.smoothstep(brevent,70,265))
  const pas=Math.hypot(Math.max(0,Math.abs(x+s/2-5152)-1500-s/2),Math.max(0,Math.abs(z+s/2+5000)-1500-s/2))
  boost+=.72*(1-T.MathUtils.smoothstep(pas,0,160))
  const iceDist=Math.hypot(Math.max(0,Math.abs(4985-x-s/2)-s/2-5),Math.max(0,Math.abs(942-z-s/2)-s/2-5))
  const massDist=Math.hypot(Math.max(0,Math.abs(4820-x-s/2)-s/2-5),Math.max(0,Math.abs(1245-z-s/2)-s/2-5))
  const westDist=Math.hypot(Math.max(0,Math.abs(882-x-s/2)-s/2-5),Math.max(0,Math.abs(2040-z-s/2)-s/2-5))
  boost+=1.24*(1-T.MathUtils.smoothstep(westDist,415,680))
  const domeDist=Math.hypot(Math.max(0,Math.abs(-74-x-s/2)-s/2-5),Math.max(0,Math.abs(6762-z-s/2)-s/2-5))
  boost+=.9*(1-T.MathUtils.smoothstep(domeDist,480,760))
  const endDist=Math.hypot(Math.abs(pos.x-x-s/2)+s/2,Math.abs(pos.z-z-s/2)+s/2)
  boost+=(1-T.MathUtils.smoothstep(massDist,525,858))*(.74+.36*T.MathUtils.smoothstep(endDist,80,315))
  const distanceSq=dx*dx+dz*dz+altitude*altitude
  const childBoost=boost+(s>=800?ridge:0)
  if(split||(site&&s>1600)||(s>(iceDist<225?12.5:25)&&distanceSq<(s*1.6*childBoost*reach)**2)) {
   for(let j=0;j<2;j++)for(let k=0;k<2;k++)add(x+j*s/2,z+k*s/2,s/2)
   return
  }
  const geometry=grids[gridSize(s,distanceSq,boost,reach,ridge)]
  const m=pool[count]??=mesh(geometry,x,z,s)
  m.geometry=geometry
  count++;m.visible=true;m.material=sector?sector.mat:site?site.mat:mat;m.position.set(x,0,z);m.scale.setScalar(s)
 }
 return treeReach=>{
  count=0
  // Smooth the clearance used by the selector. A crag directly under the
  // camera must not change the resolution of the entire valley.
  const x=Math.floor(pos.x/480)*480,z=Math.floor(pos.z/480)*480
  const dx=(pos.x-x)/480,dz=(pos.z-z)/480
  const h=T.MathUtils.lerp(T.MathUtils.lerp(height(x,z),height(x+480,z),dx),T.MathUtils.lerp(height(x,z+480),height(x+480,z+480),dx),dz)
  altitude=Math.max(0,pos.y-h-330)*.42
  pinnacle=2.65*(1-T.MathUtils.smoothstep(Math.hypot(pos.x-1390,pos.z-1565,pos.y-3800),190,1200))
  mat.uniforms.pinnacle.value=pinnacle
  mat.uniforms.altitude.value=altitude
  frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  for(const [m,b] of rim){
   m.visible=frustum.intersectsBox(b)
   // Continue the same 800 m quadtree across the northern and western borders.
   if(m.visible&&(b.max.z===-11600||b.max.x===-11000)){
    m.visible=false;add(b.min.x,b.min.z,25600)
   }
  }
  add(-11000,-11600,25600)
  for(let j=count;j<pool.length;j++)pool[j].visible=false
  scenery(frustum,treeReach)
 }
}

// Route planning queries the ground millions of times. Retain the survey
// precedence in each 400 m square, including both sides of every blend.
// The regional sheet covers all insets. Only the outer sheet extends past it.
export function surveyIndex(layers){
 const sheets=layers.map(([t,X,Z,s])=>({X,Z,s,n:t.image.width,h:t.h}))
 const far=[sheets.at(-1)],region=sheets.at(-2),size=region.n*region.s/64
 const cells=Array.from({length:64*64},(_,i)=>{
  const x=region.X+(i%64)*size,z=region.Z+(i>>6)*size
  return sheets.filter(({X,Z,s,n})=>X<=x+size&&Z<=z+size&&X+n*s>=x&&Z+n*s>=z)
 })
 return (x,z)=>{
  const i=Math.floor((x-region.X)/size),j=Math.floor((z-region.Z)/size)
  return i>=0&&i<64&&j>=0&&j<64?cells[i+64*j]:far
 }
}
