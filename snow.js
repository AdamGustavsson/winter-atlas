import * as T from 'three'

// Near snow, lit the way ski games do it: the colour stays clean and white, and
// everything you see comes from light. Wind drifts are a height field, so short
// rays towards the sun give each ridge its own shadow. Crystals are separate
// mirrors that flash as the eye moves. All of it is invented detail.
export const snowLight=`
uniform float time;
// Drift height in metres and its slope along world x and z. The sheet covers 96 m.
// A smaller, turned copy adds ridges the size of a ski.
const mat2 TURN=mat2(.883,.469,-.469,.883);
float driftHeight(vec2 p,vec2 w){
 float a=textureLod(materials,vec3(windUV(p),5.),1.).b-.502;
 if(w.y<=0.)return 2.*a*w.x;
 float b=textureLod(materials,vec3(windUV(TURN*p)*5.3+.37,5.),1.).b-.502;
 return 2.*(a*w.x+b*w.y);
}
vec2 driftSlopes(vec2 p,vec2 w){
 const mat2 back=mat2(.825,-.565,.565,.825);
 vec2 a=back*(mapDetail(windUV(p),5.).rg-.502);
 if(w.y<=0.)return a*w.x*2.05;
 vec2 b=back*(mapDetail(windUV(TURN*p)*5.3+.37,5.).rg-.502);
 return a*w.x*2.05+transpose(TURN)*b*w.y*10.8;
}
// Two scales of wind-packed powder. Rotate both gradients back to
// world space and retain their filtered heights for diffuse sky light.
vec3 rippleSlopes(vec2 p,float dist){
 const mat2 turn=mat2(.825,.565,-.565,.825);
 vec2 q=turn*p;
 vec3 s=vec3(0.);
 if(dist<200.)s=(mapDetail(q/vec2(17.,13.),1.)-.502)*vec3(.73,.83,.80)*(1.-smoothstep(60.,200.,dist));
 if(dist<70.){
  vec3 fine=mapDetail((TURN*q)/vec2(3.4,2.7)+.21,1.)-.502;
  s+=vec3(transpose(TURN)*fine.xy,fine.z)*vec3(.24,.29,.20)*(1.-smoothstep(12.,70.,dist));
 }
 return vec3(transpose(turn)*s.xy,s.z);
}
// Share of the sun that reaches a point between the ridges. rise is the height
// gained by the sun ray for each metre along the surface.
float driftSun(vec2 p,vec2 w,vec2 toSun,float rise,float jitter,float dist){
 // The small ridges cast shadows of a few centimetres, visible only close by.
 // Steps shorter than a pixel are skipped, so distant snow needs fewer of them.
 w.y*=1.-smoothstep(35.,80.,dist);
 float footprint=dist*.0017,t=max(.12,footprint)*(1.+.4*jitter);
 // Height samples are normalised [0,1] and both weights nonnegative.
 // Once the ray is above the maximum crest it cannot re-enter a drift.
 // The first test often rejects a whole march over machine-packed snow.
 float span=w.x+w.y;
 if(rise*t>=2.*span)return 1.;
 float h=driftHeight(p,w),dark=0.;
 float limit=min(5.5,(span-h)/max(rise,.00001));
 // Six probes span the same near and far distances (1.85^5 ≈ 1.55^7).
 for(int i=0;i<6;i++){
  if(t>limit)break;
  dark=max(dark,(driftHeight(p+toSun*t,w)-h-rise*t)/(.02+.085*t));
  t*=1.85;
  if(dark>=1.)break;
 }
 return 1.-smoothstep(0.,1.,dark);
}
// Weathered traces on groomed runs. Measured from the run edge with the
// turn phase tied to elevation, these fade where the run branches. Only
// the snow surface changes, leaving fresh skier tracks on top of them.
vec2 oldTurns(float track,float elevation,vec2 p,vec2 dr,vec2 dh,float grit){
 vec2 phase=elevation*vec2(.39,.65)+vec2(dot(p,vec2(.071,.032)),dot(p,vec2(-.04,.061)));
 vec2 bend=vec2(3.35,1.77)*sin(phase);
 vec2 paths=vec2(12.7,8.75);
 vec2 across=mod(track+bend+vec2(2.4,6.1),paths)-.5*paths;
 vec2 edge=abs(across)-vec2(.18,.139)+.023*grit;
 vec2 gradient=cos(phase)*vec2(1.31,1.15);
 vec2 px=vec2(length(dr+gradient.x*dh),length(dr+gradient.y*dh));
 vec2 width=vec2(.071,.052)+.5*px;
 vec2 alpha=(1.-smoothstep(vec2(.03),vec2(.16),px))*vec2(.79,.66);
 vec2 cut=(1.-smoothstep(.2*width,1.5*width,abs(edge)))*alpha;
 vec2 rim=(1.-smoothstep(.08*width,1.5*width,abs(edge-.106)))*alpha;
 return vec2(dot(cut,vec2(-.122))+.072*dot(rim,vec2(1.)),dot(sign(across)*sign(edge),.13*cut-.06*rim));
}
uvec3 scramble(uvec3 v){
 v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
 v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;
}
// One flake per cell. Cells grow with distance, so a flash always covers about
// a pixel and never turns into noise.
float flashes(vec2 p,float cell,float px,vec3 n,vec3 halfway,float layer){
 vec2 g=p/cell,id=floor(g);
 vec3 r=vec3(scramble(uvec3(ivec3(ivec2(id)+400000,int(layer)+9))))/4294967295.;
 float d=length(g-id-.25-.5*r.xy)*cell;
 vec3 facet=normalize(n+vec3(r.x-.5,(r.y-.5)*.3,r.z-.5)*2.1);
 float shine=smoothstep(.978,.998,dot(facet,halfway));
 return shine*(1.-smoothstep(px*.55,px*1.5,d))*(.35+.65*fract(r.x*7.+r.z*13.));
}
float sparkle(vec2 p,float dist,vec3 n,vec3 halfway){
 float px=max(.0016,dist*.00105),level=log2(px*7.),l=floor(level),f=level-l;
 return flashes(p,exp2(l),px,n,halfway,l)*(1.-f)+flashes(p,exp2(l+1.),px,n,halfway,l+1.)*f;
}
// Snow running along the ground in long tongues, in gusts
float puff(vec2 p){
 vec2 i=floor(p),f=p-i;f*=f*(3.-2.*f);
 return textureLod(materials,vec3((i+.5+f)/1024.,5.),0.).a;
}
// x is the streak, y the shadow it leaves on the ground beside it
vec2 spindrift(vec2 p){
 vec2 q=mat2(.825,.565,-.565,.825)*p;
 float gust=.22+.78*smoothstep(.36,.66,puff((q-vec2(time*6.,0.))/vec2(27.,12.)));
 q.y+=1.6*puff(vec2(q.x-time*3.,q.y)/8.);
 float a=puff(vec2((q.x-time*7.5)/8.,q.y/.95)),c=puff(vec2((q.x-time*7.5)/8.,q.y/.95+.6)),b=puff(vec2((q.x-time*10.)/3.6,q.y/.42)+17.);
 return gust*smoothstep(.46,.80,vec2(a,c)*.62+b*.38);
}
`

// Loose crystals in the air around the lens. Positions wrap in a box, so the
// same two thousand points surround the camera wherever it goes.
export function flurry(scene,camera,uniforms){
 const N=2000,box=46,at=new Float32Array(N*3),seed=new Float32Array(N)
 for(let i=0;i<N;i++){for(let k=0;k<3;k++)at[i*3+k]=Math.random();seed[i]=Math.random()}
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(at,3));g.setAttribute('seed',new T.BufferAttribute(seed,1))
 const own={time:uniforms.time,mode:uniforms.mode,amount:{value:0},size:{value:1},eye:{value:new T.Vector3()}}
 const m=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:own,vertexShader:`
 attribute float seed;uniform float time,size;uniform vec3 eye;varying float a;varying float glow;
 void main(){
  vec3 go=vec3(.825,-.05-.05*seed,-.565)*time*(2.2+2.6*seed);
  go+=vec3(sin(time*.9+seed*40.),sin(time*1.3+seed*70.),cos(time*.8+seed*90.))*.35;
  vec3 p=eye+(fract(position+(go-eye)/${box}.)-.5)*${box}.;
  vec4 q=viewMatrix*vec4(p,1.);float d=-q.z;
  a=smoothstep(1.,4.,d)*(1.-smoothstep(12.,${box/2}.,d));
  glow=.35+.65*pow(.5+.5*sin(time*(2.+5.*seed)+seed*200.),6.);
  gl_Position=projectionMatrix*q;gl_PointSize=size*(.018+.040*seed*seed)/max(d,.5);
 }`,fragmentShader:`
 uniform float amount;uniform vec3 mode;varying float a,glow;
 void main(){
  float r=length(gl_PointCoord-.5);
  gl_FragColor=vec4(mix(vec3(.94,.97,1.),vec3(1.,.84,.72),mode.z),(1.-smoothstep(.1,.5,r))*a*glow*amount);
 }`}))
 m.frustumCulled=false;m.renderOrder=5;scene.add(m)
 return amount=>{
  m.visible=amount>.01;own.amount.value=amount*.8;own.eye.value.copy(camera.position)
  own.size.value=innerHeight*Math.min(2,devicePixelRatio)/(2*Math.tan(camera.fov*Math.PI/360))
 }
}
