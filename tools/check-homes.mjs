import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as T from 'three'
import {requin,gate,terracePoint,terraceFloor} from '../requin.js'
import {buildings} from '../village.js'
import {makeHomes,replacesLodge,replacesShell} from '../mountainHomes.js'
import {detailFrame,closeViews} from '../close.js'
import {onTrack} from '../montenversTrack.js'
import {shape} from '../liftModels.js'
import {regions} from '../valley.js'

const data=name=>readFileSync(new URL('../dist/'+name,import.meta.url))
const read=name=>JSON.parse(data(name+'.json'))
assert.ok(onTrack(3420,-4532.7)&&!onTrack(3408,-4607))
for(let kind=0;kind<3;kind++){
 for(const level of [0,1]){
  const {normal,tint}=shape('chalet::'+kind+':'+level).attributes
  for(let i=0;i<normal.count;i++)if(Math.round(tint.getW(i)*100)===2)assert.ok(normal.getY(i)>.4,'inverted snow roof')
 }
}
const town=gunzipSync(data('village.dat'))
const shells=buildings(new Int16Array(town.buffer,town.byteOffset,town.byteLength/2))
const {models,labels}=makeHomes(),lodges=[],lines=[]
for(const [key] of regions){
 const sector=gunzipSync(data('ski/'+key+'.dat'))
 lodges.push(...JSON.parse(sector.subarray(4,4+sector.readUInt32LE(0))).lodges)
 for(const [,name,,,points] of read('ski/'+key).runs)lines.push([name,points])
}
const tour=read('periades')
for(const [name,pts] of [...Object.entries(read('lines')),...Object.entries(read('west'))]){
 if(Array.isArray(pts))lines.push([name,pts])
}
for(const t of [...read('brevent-lines'),...read('tours'),read('passon')]){
 for(const leg of t.legs)lines.push([t.name,leg.points])
}
for(const l of [...read('mulets-track'),...read('mottets')])lines.push([l.mode||l.kind,l.points])
lines.push(['Mulets return',read('mulets-down')],['Périades',tour.glacier],['Périades descent',tour.descent])

// Sample both the named overlays and the denser ski paths. Check the
// complete plan, including projecting decks and eaves, independent of snow.
let closest=Infinity,count=0,triangles=0
for(const site of models){
 const {x,z,g,a}=site
 const id=x+','+z
 if(site.ridge)assert.equal(shells.filter(s=>s.x===x&&s.z===z).length,1,id+' ridge footing')
 for(const [u,v] of site.shells||[]){
  assert.equal(shells.filter(s=>s.x===u&&s.z===v).length,1,id+' village shell')
  assert.ok(replacesShell(u,v))
 }
 for(const [u,v] of site.lodges||[]){
  assert.equal(lodges.filter(([X,,Z])=>u===X&&v===Z).length,1,id+' piste chalet')
  assert.ok(replacesLodge(u,v))
 }
 assert.ok(g.attributes.position.array.every(Number.isFinite))
 assert.ok(g.index.array.every(i=>i<g.attributes.position.count))
 const [far,middle,close]=g.userData.counts
 assert.ok(far>0&&far<middle&&middle<close&&close===g.index.count)
 triangles+=close/3
 const {min,max}=g.boundingBox,c=Math.cos(a),s=Math.sin(a)
 for(const [name,points] of lines){
  for(let i=1;i<points.length;i++){
   const [u,v]=points[i-1],[U,V]=points[i]
   if(Math.min(u,U)>x+65||Math.max(u,U)<x-65||Math.min(v,V)>z+65||Math.max(v,V)<z-65)continue
   const steps=Math.max(1,Math.ceil(Math.hypot(U-u,V-v)*5))
   for(let j=0;j<=steps;j++){
    const dx=u+(U-u)*j/steps-x,dz=v+(V-v)*j/steps-z
    const l=dx*c+dz*s,t=dz*c-dx*s
    const gap=Math.hypot(Math.max(0,min.x-l,l-max.x),Math.max(0,min.z-t,t-max.z))
    closest=Math.min(closest,gap);count++
    assert.ok(gap>.6,id+' on '+name+' at '+[x+dx,z+dz])
   }
  }
 }
}
for(let i=40;i<50;i++){
 const frame=detailFrame(i,1.8),portrait=detailFrame(i,.46)
 assert.ok(frame.every(Number.isFinite)&&portrait[3]>frame[3])
 assert.ok(models.some(({x,z})=>Math.hypot(x-frame[0],z-frame[2])<16),closeViews[i][0])
}
console.log({models:models.length,labels:labels.length,triangles,paths:lines.length,count,closest})

// Check the rendered bench, walkway and ramp against the animation, in
// local metres. A raised plank or a rail across the approach would be
// the first hit instead of the walking surface.
{
 const {g,y}=models.find(m=>m.x===requin.x&&m.z===requin.z)
 const hut=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}))
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
 function checkSurface(u,v,offset=0){
  ray.ray.origin.set(u,requin.deck+2-y,v)
  const top=ray.intersectObject(hut)[0].point.y+y
  const floor=terraceFloor(...terracePoint(u,v),-Infinity)
  assert.ok(Math.abs(top-floor-offset)<.012,'Requin seating or ramp contact at '+[u,v])
 }
 for(const u of [-1.55,0,1.55]){
  checkSurface(u,requin.bench,.44)
  checkSurface(u,9.12)
 }
 // The front rail is continuous. The new side gate must still face
 // along the original approach vector, towards the glacier.
 const outer=terracePoint(gate.edge-gate.length,gate.center)
 const inner=terracePoint(gate.edge,gate.center)
 assert.ok(Math.abs((outer[0]-inner[0])/gate.length+Math.sin(.56))<1e-8)
 assert.ok(Math.abs((outer[1]-inner[1])/gate.length-Math.cos(.56))<1e-8)
 for(const dv of [-1,0,1]){
  for(let i=0;i<30;i++)checkSurface(gate.edge-i*.1,gate.center+dv)
  checkSurface(-8.89,gate.center+dv)
 }
 ray.set(new T.Vector3(0,requin.deck+.7-y,11.5),new T.Vector3(0,0,1))
 assert.ok(ray.intersectObject(hut).some(hit=>Math.abs(hit.point.z-12.87)<.1),'front guardrail')
}
