import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {decode} from '../dist/ski/decode.js'
import {localHeight,flight,obstacles} from '../valley.js'
import {buildings} from '../village.js'
import {townCamera} from '../townCamera.js'
import {closeViews,detailFrame,berardEye} from '../close.js'
import {liftPath} from '../lifts.js'
import {MathUtils,Vector3,PerspectiveCamera} from 'three'
import {prepareChairSnow} from '../chairSpecs.js'
import {ropePhase} from '../sheaves.js'
const read=f=>readFileSync(new URL('../dist/'+f,import.meta.url))
function load(key){
 const buf=gunzipSync(read('ski/'+key+'.dat')),data=decode(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength))
 const grid={...data,data}
 return {h:(x,z)=>localHeight(grid,x,z),data}
}
const film=JSON.parse(read('crochues.json')),pts=JSON.parse(read('tours.json'))[0].legs.at(-1).points
const {h}=load('berard')
for(let i=810;i<=860;i++){
 const [x,y0,z]=film[i],y=y0+berardEye(i/10)
 const blocked=[]
 for(const [j,[X,Z]] of pts.slice(0,65).entries()){
  const Y=h(X,Z)+.4+1.5*MathUtils.smoothstep(Math.hypot(X-x,h(X,Z)-y,Z-z),60,420)
  let rise=0
  for(let k=1;k<200;k++){
   const t=k/200
   rise=Math.max(rise,(h(x+(X-x)*t,z+(Z-z)*t)+.15-Y*t)/(1-t)-y)
  }
  if(rise>0)blocked.push([j,Math.ceil(rise)])
 }
 assert.equal(blocked.length,0,"Bérard at "+i/10)
}
const sector=load('houches'),paths=JSON.parse(read('ski/houches.json')).lifts.map(liftPath)
const lift=paths.find(l=>l.id===23575292)
const before=sector.data.trees
prepareChairSnow(sector.data,paths)
const {n,stems,field}=sector.data
const nearby=[]
for(let i=0;i<stems.length;i+=3){
 const x=sector.data.x+2*stems[i],z=sector.data.z+2*stems[i+1],k=4*(stems[i]+stems[i+1]*n)
 const y=(field[k]*256+field[k+1])*.1-.7,H=stems[i+2]/20
 if(!lift.pts.some(([X,,Z])=>Math.hypot(X-x,Z-z)<160))continue
 nearby.push({x,y,z,H})
}
let gap=Infinity
for(let d=0;d<lift.length;d+=.4)for(const side of [-1,1]){
 const {x,y,z}=lift.point(d,side*lift.gauge)
 for(const tree of nearby){
  const above=y-3.5-tree.y
  if(above>tree.H)continue
  const crown=.03*tree.H+.29*Math.max(0,tree.H-above)
  gap=Math.min(gap,Math.hypot(tree.x-x,tree.z-z)-1.14-crown)
 }
}
console.log('Coupe du Monde',before-sector.data.trees,'removed, clearance',gap)
assert.ok(gap>.25)
const buf=gunzipSync(read('village.dat')),vertices=new Int16Array(buf.buffer,buf.byteOffset,buf.byteLength/2)
const shells=buildings(vertices),protect=townCamera(vertices,shells)
for(const [name,x,y,z,d,a,e] of closeViews.slice(29,34)){
 let rise=0
 for(let j=0;j<=720;j++){
  const yaw=a+(j===720?.785:j*Math.PI/360)
  const eye=new Vector3(x+d*Math.cos(e)*Math.sin(yaw),y+d*Math.sin(e),z-d*Math.cos(e)*Math.cos(yaw))
  const low=eye.y
  protect(eye,x,y,z)
  assert.ok(eye.y>=low&&eye.y-low<50,name+' orbit')
  if(j===720)rise=eye.y-low
 }
 console.log(name,'157px rise',rise.toFixed(2))
 if(['Rue des Moulins','Place Balmat'].includes(name))assert.ok(rise>4)
}
const car=paths.find(l=>l.skin==='bellevue'),above=obstacles(sector.data,shells,paths)
const route=flight(car,sector.h,above)
const camera=new PerspectiveCamera(45,1.54,.6,90000)
let extent=0,clearance=Infinity
for(let i=310;i<=430;i++){
 const shot=route[i]
 camera.position.fromArray(shot)
 camera.lookAt(new Vector3().fromArray(shot,3));camera.updateMatrixWorld()
 const f=.5-.4994*Math.cos(ropePhase(car,route.epoch+i/10)*Math.PI)
 const {x,y,z}=car.travel(f*car.route,1)
 const cabin=new Vector3(x,y-3,z)
 for(let j=1;j<25;j++){
  const p=camera.position.clone().lerp(cabin,j/25)
  clearance=Math.min(clearance,p.y-above(p.x,p.z,1.5))
 }
 cabin.project(camera)
 extent=Math.max(extent,Math.abs(cabin.x),Math.abs(cabin.y))
}
console.log('Bellevue cabin frame extent',extent,'clearance',clearance)
assert.ok(extent<.85&&clearance>0)
