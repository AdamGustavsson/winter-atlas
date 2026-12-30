import {ridgePass,wave,circle,centre} from '../ridgeLift.js'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {cloudFilm,cloudProfile,inversionCamera,stratusField,sunsetOcclusion} from '../inversion.js'
import {paraglideScene} from '../paraglide.js'
import {french} from '../i18n.js'

assert.equal(cloudProfile.length,120)
assert.ok(cloudProfile.every(y=>y>=0&&y<35))
for(const phrase of [cloudFilm.title,cloudFilm.sub,...cloudFilm.stages.map(s=>s[1])])assert.notEqual(french(phrase),phrase)
const field=stratusField(128)
assert.equal(field.length,128*128*4)
assert.deepEqual(field,stratusField(128))
const ridge=sunsetOcclusion(x=>x<-6000?2500:1100,160).image.data
assert.equal(ridge[0],255)
assert.ok(ridge[49]>ridge[55]&&ridge[55]>ridge[65])
assert.equal(ridge[120],0)
const h=()=>1100
const film=paraglideScene(h,{},h,true,true)
const camera=new PerspectiveCamera(45,1.6,.6,90000)
assert.equal(film.duration,cloudFilm.duration)
assert.ok(film.clouds&&film.evening)
for(const aspect of [1.6,.46,2.4]){
 camera.aspect=aspect
 let last
 for(let i=0;i<=410;i++){
  const t=i*.1,r=ridgePass(t)
  const {eye,target,fov,roll}=inversionCamera(t,r,aspect)
  assert.ok(fov>20&&fov<115)
  if(last)assert.ok(last.distanceTo(eye)<2.1,'camera jumped at '+t)
  last=eye
  camera.position.copy(eye);camera.fov=fov;camera.lookAt(target);camera.rotateZ(roll)
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  for(const z of [.6,9.3]){
   const anchor=r.at.clone().add(new Vector3(0,z,0)).project(camera)
   assert.ok(Math.abs(anchor.x)<1&&Math.abs(anchor.y)<1&&anchor.z<1,'framing '+t+' at '+aspect)
  }
 }
}
for(const t of [0,11,24,32,41,20,0]){
 const shot=film.frameRescue(t,camera)
 assert.ok(shot.every(Number.isFinite))
 const pilot=film.pilot.clone(),advance=film.takeOver(t)
 assert.ok(advance(0,{}).at.distanceTo(pilot)<1e-6,'takeover jump at '+t)
 const motion=advance(.14,{right:true})
 film.view='ski'
 assert.ok(film.frameRescue(t,camera,motion).every(Number.isFinite))
 assert.ok(film.pilot.distanceTo(motion.at)<1e-6,'double offset')
 film.view='follow'
}
assert.ok(wave(centre,0).lift>2.8)
assert.equal(wave(centre.clone().add(new Vector3(0,250,0)),0).lift,0)
const fly=film.takeOver(24)
const run=fly(0,{})
let summit=run.at.y,best=0
for(let i=0;i<180;i++){
 const r=fly(.1,{})
 summit=Math.max(summit,r.at.y);best=Math.max(best,r.vario)
}
console.log({summit,entry:run.at.y,best})
assert.ok(summit>run.at.y+1&&best>1&&best<3,'lift must be reachable from the chapter')
for(let i=0;i<=410;i++)for(let j=0;j<3;j++){
 const bird=circle(new Vector3(),i/10,j)
 const r=ridgePass(i/10)
 const {eye}=inversionCamera(i/10,r,1.6)
 assert.ok(bird.distanceTo(eye)>1.5,'near camera '+i)
 assert.ok(bird.distanceTo(r.at)>4,'near pilot '+i)
}
film.release()
console.log('Cloud field, terrain occlusion, 1,233 camera samples, scrubbing and takeover passed')
