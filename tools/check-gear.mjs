import assert from 'node:assert/strict'
import * as T from 'three'
import {skier,skierKit} from '../skier.js'
import {contestants} from '../contestants.js'

// The rescue cast converts this shared equipment to standard materials.
// The mirrored lens and printed top sheet each need one contiguous group.
for(const name of ['head','hand','pack','emptyPack','boot','cuff','ski','plank','hood','rack']){
 for(const side of [-1,1]){
  const g=skierKit[name](name==='head'||name==='pack'?side>0:side)
  for(const a of Object.values(g.attributes)){
   assert.equal(a.count,g.attributes.position.count,name)
   assert(a.array.every(Number.isFinite),name)
  }
  assert(g.index.array.every(i=>i<g.attributes.position.count),name)
  if(name==='head'||name==='hand'||name==='pack'){
   const {position:p,surf:s,normal:n}=g.attributes
   let wear=0,grip=Infinity,span=0
   for(const i of new Set(g.index.array)){
    // Fractional wear values must stay within the same part ID.
    assert(s.getW(i)>=0&&s.getW(i)<.5,'wear corrupted surface type')
    wear=Math.max(wear,s.getW(i))
    assert(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-5,'missing equipment normal')
    if(name==='head'&&s.getX(i)===2)span=Math.max(span,p.getZ(i))
    if(name==='hand'&&s.getX(i)===6&&side*p.getX(i)<-.005){
     grip=Math.min(grip,Math.hypot(p.getX(i),p.getZ(i)))
    }
   }
   assert(wear>.15,'no exposed corners')
   if(name==='head')assert(span>.118&&span<.135,'visor depth outside frame')
   if(name==='hand'){
    assert(grip>.013&&grip<.017,'finger pads miss the pole grip')
    assert(g.index.count/3<4000,'finger topology budget')
   }
  }
  if(name==='head'||name==='plank'){
   const kind=name==='head'?2:4
   const flags=Array.from(g.index.array,i=>+(g.attributes.surf.getX(i)===kind))
   assert(flags.includes(1)&&flags.includes(0),name)
   assert(flags.slice(flags.indexOf(1),flags.lastIndexOf(1)+1).every(Boolean),'rescue material grouping')
  }
 }
}

// A dry synthetic run. The graph needs a canvas for the ski print only.
const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:any,apply:()=>any,set:()=>true})
globalThis.document={createElement:()=>any}
const u={mode:{value:new T.Vector3(1,0,0)},grain:{value:null}}
const snow=(x,z)=>-.24*z+.13*x,eye=new T.Vector3(0,2,-4)
const rig=skier({scene:new T.Scene(),u,extra:{},air:'',snow})
const {deposits,body}=rig.parts.coat.material.uniforms

// A first-person sleeve and a chase sleeve have different lengths. In
// both cases the knit liner must meet the glove without moving the wrist.
function checkArm(k,own){
 const {position:p,normal:n}=rig.parts[(own?'view':'arm')+k].geometry.attributes
 for(const i of [0,5,11,15,62,81]){
  assert(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-5,'invalid yoke normal')
 }
 const centre=row=>new T.Vector3().fromBufferAttribute(p,row*21)
  .lerp(new T.Vector3().fromBufferAttribute(p,row*21+10),.5)
 const palm=new T.Vector3(k*.024,0,-.029).applyMatrix4(rig.parts[(own?'grip':'hand')+k].matrix)
 assert(centre(31).distanceTo(palm)<1e-6,'glove liner disconnected')
 const length=own?.72:.59
 assert(Math.abs(centre(0).distanceTo(centre(10))*1.5-length*.52)<.001,'upper arm length')
 assert(Math.abs(centre(20).distanceTo(centre(30))*1.5-length*.48)<.001,'forearm length')
}

function test(fps,sign){
 rig.update(null)
 const dust=deposits.value
 const r={x:0,z:0,yaw:0,gaze:0,dip:.35,stroke:1,own:true,lean:.7*sign,speed:14,pressure:1.75,woman:true}
 for(let i=0;i<=fps;i++){
  const t=i/fps
  r.z=t*14
  rig.update(r,eye,1,t)
  if(!i)assert.equal(dust.length(),0,'state reset')
  for(const k of [-1,1])for(const own of [true,false])checkArm(k,own)
  assert(body.value.every(q=>q.toArray().every(Number.isFinite)),'invalid shadow volume')
 }
 const result=dust.clone()
 assert((dust.y-dust.x)*sign>.05,'outside ski receives more snow')
 assert(dust.x>=0&&dust.y>=0&&dust.x<=1&&dust.y<=1)
 rig.update(r,eye,1,1)
 assert(dust.equals(result),'pause')
 rig.update({...r,lean:0},eye,1,1.1)
 assert(dust.length()<result.length(),'scouring')
 return result
}
const ref=test(30,1)
for(const fps of [30,60,90,120,144])for(const direction of [1,-1]){
 const got=test(fps,direction)
 if(direction<0)got.set(got.y,got.x)
 assert(ref.distanceTo(got)<1e-6,'deposition varies with frame rate or turn direction')
}
console.log('Equipment groups, arm lengths, glove contact and snow deposits passed at 30–144 Hz.')

// A bib adds real straps to the coat draw. Their upper ends must stay
// on the pack even as the rider rolls and the pack settles into snow.
const {coat,pack}=rig.parts,plain=coat.geometry,parts=rig.group.children.length
const start=plain.attributes.position.count,point=new T.Vector3()
for(const {woman,look,skis} of contestants){
 const pose={x:0,z:0,yaw:0,gaze:0,dip:.42,stroke:1,lean:0,pressure:1,own:false,pop:0,speed:0,woman,look,skis}
 rig.update(null)
 rig.update(pose,eye,1,0)
 const g=coat.geometry
 assert.notEqual(g,plain)
 assert.equal(rig.group.children.length,parts)
 assert((g.index.count-plain.index.count)/3<3200,'competition harness budget')
 const {position,normal,surf}=g.attributes
 assert(g.index.array.every(i=>i<position.count))
 for(const t of [0,.16,.51,.96,1.42,1.94]){
  const crash=t?{sign:1,hard:true,time:t,severity:.9,speed:14,slip:.09,edge:.23}:null
  rig.update({...pose,crash,lean:crash?0:.62},eye,1,t)
  const inverse=pack.matrix.clone().invert()
  let anchors=0
  for(let i=start;i<position.count;i++){
   point.fromBufferAttribute(position,i).applyMatrix4(inverse)
   assert(Number.isFinite(point.lengthSq()))
   if(surf.getW(i)===5&&Math.abs(point.x)<.11&&point.y>.16&&point.y<.2&&point.z<-.022)anchors++
   assert(Math.abs(point.fromBufferAttribute(normal,i).lengthSq()-1)<1e-4)
  }
  assert(anchors>=18,'pack anchors detached')
 }
 rig.update({...pose,harness:true},eye,1,2.1)
 assert.equal(coat.geometry,plain,'mountaineering harness mixed with competition straps')
 rig.update(pose,eye,1,2.2)
 assert.equal(coat.geometry,g,'rebuilt the fitted coat')
 rig.update({...pose,look:null},eye,1,2.3)
 assert.equal(coat.geometry,plain,'competition straps leaked to other activities')
}
console.log('All three fitted coats kept their pack anchors through impact, slide and recovery.')
