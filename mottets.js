// One surface for the skier, the terrain mesh and the forest cut, even
// where the trail leaves a streamed ski survey. See tools/mottets.py.
let sheet
export function installMottets(bytes){sheet=bytes}
export function trailHeight(x,z,h){
 if(!sheet||x<900||x>=3969||z< -5500||z>=-3454)return h
 const i=(x-900)/3,j=(z+5500)/2,k=4*((i|0)+1024*(j|0))
 const read=p=>sheet[p]*256+sheet[p+1]
 const mix=(a,b,t)=>a+(b-a)*t
 const blend=p=>mix(mix(sheet[p],sheet[p+4],i%1),mix(sheet[p+4096],sheet[p+4100],i%1),j%1)
 const w=blend(k+2)
 if(!w)return h
 const y=mix(mix(read(k),read(k+4),i%1),mix(read(k+4096),read(k+4100),i%1),j%1)
 return mix(h,y*.1,w/255)
}
function trailIndex(x,z){
 if(!sheet||x<900||x>=3969||z< -5500||z>=-3454)return -1
 return 4*(Math.round((x-900)/3)+1024*Math.round((z+5500)/2))
}
// The return to Chamonix has its own grooming inset beyond the ski areas.
// Match the alpha thresholds of pathSnow in the terrain shader.
export function trailGrooming(x,z){
 const k=trailIndex(x,z)
 if(k<0||!sheet[k+2])return 0
 const t=Math.max(0,Math.min(1,(sheet[k+3]/255-.15)/.11))
 return t*t*(3-2*t)
}
export function onTrail(x,z){
 const k=trailIndex(x,z)
 return k>=0&&(sheet[k+3]>27||sheet[k+2]>250&&x>3380)
}
export const trailShader=`
vec4 mottets(vec2 p){
 vec2 at=(p-vec2(900.,-5500.))/vec2(3.,2.);
 if(any(lessThan(at,vec2(0.)))||any(greaterThanEqual(at,vec2(1023.))))return vec4(0.);
 return textureLod(materials,vec3((at+.5)/1024.,19.),0.);
}`
