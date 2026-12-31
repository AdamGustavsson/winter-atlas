import assert from 'node:assert/strict'
import * as T from 'three'
import {skierShadow} from '../skierShadow.js'
import {sunWay} from '../daylight.js'

// A small renderer stand-in checks ownership of the silhouette pass,
// including the target used by night mode and the error path.
const group=new T.Group(),mode={value:new T.Vector3(1,0,0)},board={value:new T.Vector4()}
const projected=skierShadow(group,mode,board)
const patch=group.children.find(c=>c.material.uniforms.silhouette)
const rig=new T.Mesh(new T.BoxGeometry()),copy=projected.add(rig)
assert.equal(copy.geometry,rig.geometry)
assert.equal(copy.matrix,rig.matrix)
const prior={},renderer={
 target:prior,info:{autoReset:true},getRenderTarget(){return this.target},
 setRenderTarget(q){this.target=q},render(scene){
  assert.equal(this.info.autoReset,false)
  assert.equal(this.target.texture,patch.material.uniforms.silhouette.value)
  assert.equal(scene.children.length,1)
  assert.equal(scene.children[0].material.uniforms.boardFlex,board)
 }
}
patch.onBeforeRender(renderer)
assert.equal(renderer.target,prior)
assert(renderer.info.autoReset)
renderer.render=()=>{throw Error('interrupted')}
assert.throws(()=>patch.onBeforeRender(renderer),/interrupted/)
assert.equal(renderer.target,prior)
assert(renderer.info.autoReset)

const root=new T.Vector3(-9120,1852,1861),normal=new T.Vector3(.13,1,.32).normalize()
const ground=root.clone().add(new T.Vector3(0,-1.2,0))
const axis=new T.Vector4(normal.x,normal.y,normal.z,normal.dot(ground))
const u=patch.material.uniforms
let cases=0
for(const x of [1,.5,0])for(const direction of [new T.Vector3(1,0,0),new T.Vector3(0,1,0)]){
 const sun=sunWay(mode.value.set(x,1-x,0))
 for(let i=0;i<36;i++){
  group.quaternion.setFromAxisAngle(direction,i*Math.PI/18)
  group.position.copy(root).addScaledVector(normal,.25)
  projected.orient(root,axis,1,sun)
  assert(patch.visible)
  const right=u.horizontal.value,up=u.vertical.value
  assert(Math.abs(up.dot(right))<1e-8)
  const p=new T.Vector3(.31,.82,-.68).sub(u.centre.value)
  const q=right.clone().multiplyScalar(p.dot(right)).addScaledVector(up,p.dot(up))
  const n=new T.Vector3().copy(u.plane.value)
  const travel=(n.dot(q)+u.plane.value.w)/n.dot(u.sun.value)
  const hit=q.addScaledVector(u.sun.value,-travel).add(u.centre.value).applyQuaternion(group.quaternion).add(group.position)
  const from=p.add(u.centre.value).applyQuaternion(group.quaternion).add(group.position)
  assert(Math.abs(normal.dot(hit)-axis.w)<1e-8)
  assert(hit.sub(from).cross(sun).length()<1e-8)
  cases++
 }
}
projected.orient(root,axis,0,sunWay(mode.value))
assert(!patch.visible)
const snow=(x,z)=>ground.y-.13*(x-ground.x)-.32*(z-ground.z)
const contact=group.children.find(c=>c.material.uniforms.elbow)
assert(!contact.visible)
projected.contact.arm(new T.Vector3(.8,.21,0),new T.Vector3(1,.1,.16))
projected.contact.update(ground,new T.Vector3(.34,.21,0),{weight:1},snow)
assert(contact.visible)
const pos=contact.geometry.attributes.position
for(let i=0;i<pos.count;i++)assert(Math.abs(ground.y+pos.getY(i)-snow(ground.x+pos.getX(i),ground.z+pos.getZ(i))-.013)<1e-6)
projected.contact.update(ground,new T.Vector3(),null,snow)
assert(!contact.visible)
console.log(cases,'sun, spin and flip projections, target restoration, fall contacts passed')

// The terrain receiver follows the survey when an area streams in,
// disappears or returns with fresh textures during the same session.
const player=new T.Group(),area={x:-4600,z:-10000,w:7200,amount:0}
const relief=skierShadow(player,mode,board,1,{},{shared:'',sectors:[area]})
const stamp=player.children.find(c=>c.material.uniforms.silhouette)
const flat=stamp.geometry,slope=new T.Vector4(0,1,0,2220)
const origin=new T.Vector3(-805,2220,-6742)
const sun=sunWay(mode.value.set(1,0,0))
function aim(){
 player.position.copy(origin)
 relief.orient(origin,slope,1,sun)
 assert(stamp.visible)
}
aim()
assert.equal(stamp.geometry,flat)
area.amount=1
area.mat={uniforms:{skiGround:{value:1}}}
aim()
const receiver=stamp.material
assert.notEqual(stamp.geometry,flat)
assert.equal(receiver.uniforms.skiGround.value,1)
for(let i=0;i<36;i++){
 player.quaternion.setFromAxisAngle(new T.Vector3(1,0,0),i*Math.PI/18)
 aim()
 const {castCentre,castRight,castUp}=receiver.uniforms
 const local=new T.Vector3(-.2,.92,.3)
 const delta=local.clone().applyQuaternion(player.quaternion).add(origin).sub(castCentre.value)
 const expected=delta.clone().addScaledVector(sun,-delta.dot(sun))
 const reconstructed=castRight.value.clone().multiplyScalar(delta.dot(castRight.value))
 reconstructed.addScaledVector(castUp.value,delta.dot(castUp.value))
 assert(reconstructed.distanceTo(expected)<1e-8)
}
area.amount=0
aim()
assert.equal(stamp.geometry,flat)
area.amount=1
area.mat={uniforms:{skiGround:{value:2}}}
aim()
assert.equal(stamp.material,receiver)
assert.equal(receiver.uniforms.skiGround.value,2)
console.log('Terrain shadow orientation and survey reloading passed')
