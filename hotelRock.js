import rock from './hotelRock.json' with {type:'json'}

// IGN LiDAR HD MNT, cropped by tools/hotel-rock.py. Blend the outside
// three metres into the sector and share the same heights with the CPU.
export function hotelHeight(x,z,base){
 const dx=x+2180,dz=z+5900,r=Math.max(Math.abs(dx),Math.abs(dz))
 if(r>=8)return base
 const u=16+2*dx,v=16+2*dz,i=Math.floor(u),j=Math.floor(v)
 const row=k=>rock[k][i]*(1-u+i)+rock[k][i+1]*(u-i)
 const h=2380+.1*(row(j)*(1-v+j)+row(j+1)*(v-j))
 const t=Math.min(1,(8-r)/3)
 return base+(h-base)*t*t*(3-2*t)
}

// Use the spare alpha channel on the Hôtel normal map, without another sampler.
export function packHotelRock(maps){
 rock.forEach((row,j)=>row.forEach((value,i)=>{maps[4*((12*1024+j)*1024+i)+3]=value}))
}
export const hotelVertex=`
float hotelHeight(vec2 p,float base){
 vec2 d=p-vec2(-2180.,-5900.);
 float r=max(abs(d.x),abs(d.y));
 if(r>=8.)return base;
 vec2 uv=(16.5+2.*d)/1024.;
 float h=2380.+25.5*textureLod(materials,vec3(uv,12.),0.).a;
 return mix(h,base,smoothstep(5.,8.,r));
}`
