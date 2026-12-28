import * as T from 'three'
import {outdoorMaterial} from './bridges.js'

// The two handlines share a post at every change of direction on their
// respective sides. End before the open area where parties put skis on.
export function winterRidge(scene,u,extra,height,path){
 const parts=[],up=new T.Vector3(0,1,0)
 function rod(a,b,r,color){
  const axis=b.clone().sub(a),length=axis.length()
  const rotation=new T.Quaternion().setFromUnitVectors(up,axis.normalize())
  parts.push([new T.Matrix4().compose(a.clone().lerp(b,.5),rotation,new T.Vector3(r,length+.008,r)),color])
 }
 const points=path.slice(0,-1).map(([x,z])=>new T.Vector3(x,0,z))
 const normal=i=>{
  const d=points[i+1].clone().sub(points[i]).normalize()
  return new T.Vector3(-d.z,0,d.x)
 }
 for(const side of [-1,1]){
  const edge=points.map((p,i)=>{
   const a=normal(Math.max(0,i-1)),b=normal(Math.min(i,points.length-2))
   return p.clone().addScaledVector(a.clone().add(b),side*.81/(1+a.dot(b)))
  })
  let last
  function stake(p){
   // Put both grips at hand height relative to the walking surface.
   const y=height(p.x,p.z)
   const top=p.clone().setY(p.y+1.04)
   rod(p.clone().setY(Math.min(y-.65,p.y-.25)),top,.042,0x354552)
   rod(top,top.clone().addScaledVector(up,.17),.053,0xed431c)
   rod(top.clone().addScaledVector(up,-.11),top,.061,0xffc549)
   const tie=top.clone().addScaledVector(up,-.06)
   if(last){
    let prev=last
    for(let j=1;j<=6;j++){
     const t=j/6,q=last.clone().lerp(tie,t)
     q.y-=.022*last.distanceTo(tie)*4*t*(1-t)
     rod(prev,q,.029,0xf04615)
     prev=q
    }
   }
   last=tie
  }
  for(let i=1;i<edge.length;i++){
   const n=Math.ceil(edge[i].distanceTo(edge[i-1])/3.6)
   for(let j=i===1?0:1;j<=n;j++){
    const c=points[i-1].clone().lerp(points[i],j/n)
    stake(edge[i-1].clone().lerp(edge[i],j/n).setY(height(c.x,c.z)))
   }
  }
 }
 const mesh=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,7),outdoorMaterial(u,extra),parts.length)
 parts.forEach(([m,color],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(color))})
 mesh.layers.enable(1)
 scene.add(mesh)
}
