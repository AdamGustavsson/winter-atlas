import * as T from 'three'
import axis from './tunnelAxis.json' with {type:'json'}
import {deck} from './blanche.js'

// The IGN plan ends at the French boundary. The source has no underground
// elevations. Ease the approximate rising grade over the high point.
const path=new T.CatmullRomCurve3([[-757,-821],[-741,-821],...axis].map(([x,z])=>new T.Vector3(x,0,z)))
path.arcLengthDivisions=(path.points.length-1)*512
export const limit=path.getLength()
export function borePoint(d,side=0){
 const u=T.MathUtils.clamp(d/limit,0,1),p=path.getPointAt(u),v=path.getTangentAt(u)
 const k=Math.max(0,Math.min(1,(d-5400)/800))
 const y=deck+.021*(d-400*k*k)-.0235*Math.max(0,d-6200)
 return {x:p.x-v.z*side,z:p.z+v.x*side,y,a:Math.atan2(v.z,v.x),slope:.021*(1-k)-.0025*k}
}

// Inner lining only. UVs follow chainage rather than world axes, so the
// lights, expansion joints and ceramic panels turn with the bore.
export function lining(){
 const sections=[]
 const shape=[[-3.9,0,0],[3.9,0,1],[3.9,.26,2],[5.23,.26,3],[5.23,3.22,4]]
 for(let j=1;j<=24;j++){
  const a=Math.PI*j/24
  shape.push([5.23*Math.cos(a),3.22+4.03*Math.sin(a),5])
 }
 shape.push([-5.23,.26,4],[-3.9,.26,3],[-3.9,0,2])
 for(let start=0;start<limit;start+=240){
  const pos=[],uv=[],index=[],end=Math.min(start+240,limit)
  const n=Math.ceil((end-start)/(start<480?2:12))
  for(let i=0;i<=n;i++){
   const d=start+(end-start)*i/n,p=borePoint(d)
   for(let j=1;j<shape.length;j++){
    const kind=shape[j][2],v=pos.length/3,step=(shape.length-1)*2
    for(const [x,y] of [shape[j-1],shape[j]]){
     pos.push(p.x-x*Math.sin(p.a),p.y+y,p.z+x*Math.cos(p.a))
     uv.push(kind===4?y:x,d,kind)
    }
    if(i)index.push(v-step,v-step+1,v+1,v-step,v+1,v)
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('road',new T.Float32BufferAttribute(uv,3))
  g.setIndex(index);g.computeBoundingSphere()
  sections.push(g)
 }
 return sections
}
export function boreScene(scene,camera){
 const mat=new T.ShaderMaterial({side:T.DoubleSide,
 vertexShader:`
 attribute vec3 road;
 varying vec3 coord,ray;
 void main(){
  coord=road;ray=position-cameraPosition;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
 }`,
 fragmentShader:`
 varying vec3 coord,ray;
 float band(float v,float r){float w=max(.001,fwidth(v)*.52);return 1.-smoothstep(r-w,r+w,abs(v));}
 void main(){
  float x=abs(coord.x),s=coord.y,t=coord.z,d=length(ray);
  float joint=mod(s+.5,1.)-.5,period=mod(s+4.,8.)-4.;
  float wear=fract(sin(dot(floor(coord.xy*56.),vec2(23.4,37.1)))*8352.2);
  float lamp=cos(.785398*s),light=.89+.11*lamp;
  vec3 c,glow=vec3(0.);
  if(t<1.5){
   float stripe=max(band(x-3.52,.083),band(x-.1,.059));
   float tyre=.068*band(abs(x-1.82)-.85,.29);
   c=mix(vec3(.24,.234,.223)-tyre,vec3(.85,.82,.71),stripe);
   c+=.053*wear+.08*pow(max(0.,1.-abs(x-3.1)),3.)*light;
  }else if(t<3.5){
   c=vec3(.46,.45,.43)*(.98-.35*band(joint,.018));
   if(t<2.5)c=mix(c,vec3(.91,.67,.23),step(1.,mod(s,2.)));
  }else if(t<4.5){
   float grout=max(band(joint,.009),band(mod(x,.4)-.2,.009));
   c=mix(vec3(.33,.31,.29),vec3(.75,.735,.68),step(.61,x))*(1.-grout*.32);
   c=mix(c,vec3(.86,.43,.13),band(x-1.12,.135));
   c*=1.-.24*band(mod(s,12.)-6.,.038);
   float bay=mod(s+150.,300.)-150.;
   if(abs(bay)<3.2&&s>100.){
    c=vec3(.11,.52,.36);
    if(abs(bay)<1.17&&x<2.7)c=vec3(.11,.17,.18);
    if(abs(bay)<1.02&&x<2.55)c=vec3(.14,.41,.32);
    glow+=vec3(.5,1.,.72)*band(x-2.94,.085)*band(bay,1.3);
   }
   float blue=mod(s,150.)-75.;
   glow+=vec3(.04,.42,1.6)*band(blue,.31)*band(x-1.81,.32);
   glow+=vec3(1.,.62,.21)*band(period,.12)*band(x-.74,.092);
   c*=.81+.19*smoothstep(.35,2.7,x);
  }else{
   c=vec3(.23,.232,.235)*(.83+.12*lamp-.15*band(joint,.021));
   c*=1.-.5*band(mod(s,8.)-4.,.08);
   c+=.14*band(x-3.42,.51);
   c*=1.-.58*band(x,1.22)*band(period,1.63);
   glow+=vec3(1.,.88,.65)*band(x-3.48,.139)*band(period,2.91)*1.6;
   glow+=vec3(.38,.28,.18)*exp(-4.*abs(x-3.48));
  }
  c=c*light*mix(1.07,.83,smoothstep(0.,55.,s))+glow;
  c=mix(c,vec3(.081,.086,.094),smoothstep(80.,560.,d));
  gl_FragColor=vec4(c,1.);
 }`})
 const parts=lining().map(g=>{
  const m=new T.Mesh(g,mat);scene.add(m);m.layers.enable(3);return m
 })
 return underground=>{
  camera.layers.set(underground?3:0)
  for(const [i,m] of parts.entries()){
   const sphere=m.geometry.boundingSphere
   m.visible=(underground||i===0)&&camera.position.distanceTo(sphere.center)<sphere.radius+740
  }
 }
}
