import {hotelLayers} from './hotelRock.js'
// Five one-metre grids followed by two shared material pages. The road
// pages stay last in the array. See tools/chevre.py for the survey footprint.
export const chevreLayers=7
const index=[-1,1,0,3,2,-1,4,-1,-1],N=1024**2
let data
export function installChevre(buffer,maps){
 const deltas=new Int16Array(buffer,0,5*N),fields=new Uint8Array(buffer,10*N)
 data=maps
 for(let tile=0;tile<5;tile++){
  const h=deltas.subarray(tile*N,(tile+1)*N)
  for(let k=1024;k<N;k++)h[k]+=h[k-1024]
  for(let k=0;k<N;k++)if(k%1024)h[k]+=h[k-1]
  // Smooth normals from the winter surface, independent of mesh LOD.
  for(let k=0,j=tile*N*4;k<N;k++,j+=4){
   const dx=h[k-1]-h[k+1],dz=h[k-1024]-h[k+1024]
   const f=127/Math.sqrt(400+dx*dx+dz*dz)
   maps[j]=h[k]>>8;maps[j+1]=h[k]&255
   maps[j+2]=Math.round(128+dx*f);maps[j+3]=Math.round(128+dz*f)
  }
  for(let z=0;z<512;z++)for(let x=0;x<512;x++){
   const k=3*((tile*512+z)*512+x)
   const j=4*(5*N+(z+(tile>>1)*512)*1024+(tile%2)*512+x)
   maps[j]=fields[k];maps[j+1]=fields[k+1];maps[j+2]=fields[k+2]
  }
 }
}
export function chevreHeight(x,z,base){
 const a=x-3652,b=z+6500
 if(!data||a<0||b<0||a>=3000||b>=3000)return base
 const tile=index[Math.floor(a/1000)+3*Math.floor(b/1000)]
 if(tile<0)return base
 const u=a%1000+12,v=b%1000+12
 const interp=(offset,x,y,height)=>{
  const k=4*(offset+Math.floor(x)+1024*Math.floor(y))
  const read=i=>height?256*data[i]+data[i+1]:data[i+2]
  const row=i=>read(i)*(1-x%1)+read(i+4)*(x%1)
  return row(k)*(1-y%1)+row(k+4096)*(y%1)
 }
 const w=interp(5*N+512*(tile%2)+524288*(tile>>1),u/2,v/2,false)/255
 return base+w*(.1*interp(tile*N,u,v,true)-base)
}
export const chevreShader=`
vec3 chevrePage(vec2 p){
 vec2 a=p-vec2(3652.,-6500.);
 if(any(lessThan(a,vec2(0.)))||any(greaterThanEqual(a,vec2(3000.))))return vec3(-1.);
 const int pages[9]=int[9](${index.join(',')});
 ivec2 ij=ivec2(a*.001);
 return vec3(a-vec2(ij)*1000.+12.,float(pages[ij.x+3*ij.y]));
}
float chevreBase(){return float(textureSize(materials,0).z-${chevreLayers+hotelLayers+2});}
vec3 chevreMask(vec3 page){
 vec2 origin=vec2(mod(page.z,2.),mod(floor(page.z*.5),2.))*512.;
 return textureLod(materials,vec3((origin+.5*page.xy+.5)/1024.,chevreBase()+5.+floor(page.z*.25)),0.).rgb;
}
float chevreHeight(vec2 p,float base){
 vec3 page=chevrePage(p);
 if(page.z<0.)return base;
 float w=chevreMask(page).b;
 if(w==0.)return base;
 ivec3 k=ivec3(page.xy,chevreBase()+page.z);
 vec2 f=fract(page.xy);
 const vec2 scale=vec2(6528.,25.5);
 float a=dot(texelFetch(materials,k,0).rg,scale);
 float b=dot(texelFetchOffset(materials,k,0,ivec2(1,0)).rg,scale);
 float c=dot(texelFetchOffset(materials,k,0,ivec2(0,1)).rg,scale);
 float d=dot(texelFetchOffset(materials,k,0,ivec2(1,1)).rg,scale);
 return mix(base,mix(mix(a,b,f.x),mix(c,d,f.x),f.y),w);
}`
