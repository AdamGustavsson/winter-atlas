// The half-metre winter survey is a correction to the decoded Brévent
// sector. Both pages include the same 32 m strip across the join.
let sheet
export const hotelLayers=2
export function installHotel(bytes,target=bytes){
 if(bytes.length!==hotelLayers*1024*1024*4)throw Error('Incomplete Hôtel relief')
 if(bytes!==target)target.set(bytes)
 sheet=target
}
export function hotelHeight(x,z,base){
 if(!sheet||x< -2312||x>=-1544.5||z< -6032||z>=-5520.5)return base
 const u=(x+2312)*2,v=(z+6032)*2,right=u>=992
 const i=(u|0)-(right?960:0),j=(v|0)+(right?1024:0)
 const k=4*(i+1024*j)+3
 const tx=u%1,tz=v%1
 const row=q=>sheet[q]+(sheet[q+4]-sheet[q])*tx
 const delta=row(k)*(1-tz)+row(k+4096)*tz
 return base+(delta-128)*.04
}
export const hotelShader=`
vec3 hotelUV(vec2 p){
 vec2 at=(p+vec2(2312.,6032.))*2.;
 float side=step(992.,at.x);
 at.x-=960.*side;
 // The last two layers hold the roads.
 return vec3((at+.5)/1024.,float(textureSize(materials,0).z-4)+side);
}
bool inHotel(vec2 p){
 return all(greaterThanEqual(p,vec2(-2312.,-6032.)))&&all(lessThan(p,vec2(-1544.5,-5520.5)));
}`
export const hotelVertex=`
float hotelHeight(vec2 p,float base){
 if(!inHotel(p))return base;
 return base+(255.*textureLod(materials,hotelUV(p),0.).a-128.)*.04;
}`
