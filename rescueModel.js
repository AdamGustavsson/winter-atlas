import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export const v=(...p)=>new T.Vector3(...p)
export function group(parent,x=0,y=0,z=0){
 const g=new T.Group()
 parent.add(g);g.position.set(x,y,z)
 return g
}
export function mesh(parent,g,m,x=0,y=0,z=0){
 const b=new T.Mesh(g,typeof m==='number'?new T.MeshStandardMaterial({color:m}):m)
 b.castShadow=b.receiveShadow=true
 parent.add(b);b.position.set(x,y,z)
 return b
}
export function box(parent,m,x,y,z,w,h,d,r=0){
 return mesh(parent,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z)
}
export function oval(parent,m,x,y,z,w,h,d){
 const b=mesh(parent,new T.SphereGeometry(1,24,16),m,x,y,z)
 b.scale.set(w,h,d)
 return b
}
export function span(b,a,c){
 b.position.lerpVectors(a,c,.5)
 b.scale.y=a.distanceTo(c)
 b.quaternion.setFromUnitVectors(v(0,1,0),c.clone().sub(a).normalize())
 return b
}
export function rod(parent,m,a,c,r,r2=r){
 return span(mesh(parent,new T.CylinderGeometry(r2,r,1,12),m),v(...a),v(...c))
}
export function line(parent,m,points,r){
 return mesh(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>v(...p))),points.length*5,r,8),m)
}
export function ring(parent,m,x,y,z,r,t){
 return mesh(parent,new T.TorusGeometry(r,t,10,48),m,x,y,z)
}
export function print(parent,w,h,draw){
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=Math.round(512*h/w)
 draw(canvas.getContext('2d'),canvas.width,canvas.height)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const m=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
 const b=mesh(parent,new T.PlaneGeometry(w,h),m)
 b.castShadow=false
 return b
}
// Bake stationary opaque fittings in the frame that carries them.
export function weld(parent){
 const sets=new Map()
 for(const b of parent.children){
  if(!b.isMesh||b.children.length||b.material.transparent||b.material.map||!b.material.isMeshStandardMaterial)continue
  const key=Number(b.material.vertexColors)+":"+b.material.color.getHex()+':'+b.material.roughness+':'+b.material.metalness
  if(!sets.has(key))sets.set(key,[])
  sets.get(key).push(b)
 }
 for(const items of sets.values()){
  if(items.length<2)continue
  const shapes=items.map(b=>{
   b.updateMatrix()
   const g=b.geometry.index?b.geometry.toNonIndexed():b.geometry.clone()
   b.removeFromParent()
   return g.deleteAttribute('uv').applyMatrix4(b.matrix)
  })
  mesh(parent,mergeGeometries(shapes),items[0].material)
 }
}
export const black=0x172333,steel=new T.MeshStandardMaterial({color:0xc2d0d5,roughness:.27,metalness:.45})
export const orange=0xff5215,yellow=0xffc521,white=0xf5f7f4

// A hard alpine horizon in the curved glazing and in the helmet visors.
export function glass(tint){
 return new T.ShaderMaterial({
  uniforms:{tint:{value:new T.Color(tint)}},
  vertexShader:`varying vec3 N,P;
  void main(){
   N=(vec4(normalMatrix*normal,0.)*viewMatrix).xyz;
   P=(modelMatrix*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
  fragmentShader:`varying vec3 N,P; uniform vec3 tint;
  void main(){
   vec3 e=normalize(cameraPosition-P),n=normalize(N),d=reflect(-e,n);
   float a=atan(d.x,d.z),h=d.y-.14-.085*sin(7.*a)-.05*sin(19.*a)-.018*sin(53.*a)-.009*cos(114.*a);
   vec3 sky=mix(vec3(.87,.97,1.),vec3(.035,.21,.53),smoothstep(.06,.89,d.y));
   float ridge=sin(28.*a+9.*h)+.6*cos(65.*a-13.*h)+.35*sin(197.*a-81.*h);
   vec3 ice=mix(vec3(.07,.13,.25),vec3(.72,.93,1.),smoothstep(-.24,.15,ridge-h*3.));
   vec3 light=mix(ice,sky,smoothstep(-.008,.008,h));
   float fres=pow(1.-abs(dot(e,n)),3.);
   gl_FragColor=vec4(tint*(.22+light*.85)+light*(.13+.55*fres)+2.*pow(max(0.,dot(d,normalize(vec3(1.,.74,.34)))),200.),1.);
   #include <colorspace_fragment>
  }`
 })
}
