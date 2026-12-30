import assert from 'node:assert/strict'
import * as T from 'three'
import {skiTracks} from '../skiTracks.js'
import {skier} from '../skier.js'

// Observe the instanced strokes actually submitted to the render target.
const any=new Proxy(function(){},{get:(_,key)=>key===Symbol.toPrimitive?()=>0:any,apply:()=>any,set:()=>true})
globalThis.document={createElement:()=>any}
const original={},color=new T.Color(.2,.3,.4),eye=new T.Vector3(0,2003,-5)
let lines=[],draws=0,target=original
const renderer={
 autoClear:true,getRenderTarget:()=>target,setRenderTarget:t=>target=t,
 getClearColor:c=>c.copy(color),getClearAlpha:()=>1,setClearColor:c=>color.set(c),
 clear(){lines=[]},
 render(scene){
  draws++
  const g=scene.children[0].geometry
  const {ends,radius,wash}=g.attributes
  assert.equal(target.texture.format,T.RGBAFormat)
  for(let i=0;i<g.instanceCount;i++){
   const line=[ends.getX(i),ends.getY(i),ends.getZ(i),ends.getW(i),radius.getX(i),wash.getX(i)]
   assert(line.every(Number.isFinite))
   lines.push(line)
  }
 }
}
const tracks=skiTracks(),scene=new T.Scene(),u={mode:{value:new T.Vector3(1,0,0)},grain:{value:null}}
const rig=skier({tracks,scene,u,extra:{},air:'',snow:()=>2000,grooming:()=>0})
function step(t,z,opts={},active=true){
 tracks.begin(active,t,eye)
 rig.update({x:0,z,yaw:0,gaze:0,dip:.24,speed:15,lean:.6,skid:0,tuck:0,own:false,...opts},eye,1,t)
 tracks.render(renderer)
 assert.equal(target,original)
 assert.equal(renderer.autoClear,true)
 assert(color.equals(new T.Color(.2,.3,.4)))
}
step(0,0,{},false);step(.05,.75,{},false)
step(.1,1.5)
assert.equal(draws,0)
step(.15,2.25)
assert.equal(lines.length,3)
const edges=lines.filter(l=>!l[5])
assert(edges[0][0]<-.15&&edges[1][0]>.15&&edges[0][4]<edges[1][4])
assert(lines.some(l=>l[5]>.7&&l[4]>.9),'broad outside bank on a loaded turn')
step(.15,2.25,{own:true})
step(.2,2.25)
assert.equal(draws,1,'camera handoff and rest')
step(.25,3,{air:{airborne:true,y:2001,grade:0,tuck:0}})
step(.3,3.75,{air:{grind:1,y:2001,grade:0,tuck:0}})
step(.35,4.5,{air:{sink:1}})
assert.equal(lines.length,3,'no line across a jump or rail')
step(.4,5.25,{skid:1})
assert.equal(lines.length,6)
assert(lines.filter(l=>!l[5])[2][4]>edges[0][4])
step(.45,15);step(2,16);step(.1,15)
assert.equal(lines.length,6,'no line across cuts or rewinds')
const trail=lines.slice()
eye.x=500;step(.1,15)
assert.equal(lines.length,0)
eye.x=0;step(.1,15)
assert.deepEqual(lines.slice().sort(),trail.sort(),'same marks on return')
tracks.reset()
assert.equal(tracks.uniforms.cutWindow.value.z,0)
const passers=[{},{}]
for(let i=0;i<=1800;i++){
 tracks.begin(true,i/30,eye)
 for(const [k,id] of passers.entries())tracks.pass(id,{x:2*k,z:10*Math.sin(i*.1),yaw:0,cover:1})
 tracks.render(renderer)
}
assert(lines.length>0&&lines.every(([x])=>Math.abs(x-.156)<.001||Math.abs(x+.156)<.001||Math.abs(x-1.844)<.001||Math.abs(x-2.156)<.001),'fresh flight with two skiers')
const count=lines.length
assert(count>4096)
eye.x=500;tracks.begin(true,61,eye);tracks.render(renderer)
eye.x=0;tracks.begin(true,61,eye);tracks.render(renderer)
assert.equal(lines.length,count,'restore multiple batches')
console.log('Ski tracks passed for both skis, camera handoff, air, rails, cuts, fresh flights and returning to a busy slope.')

// A straight glide keeps its separate cuts. Bank direction reverses
// with the loaded ski, and a lateral slide also displaces powder.
function turn(fps,lean,yaw=0){
 tracks.reset()
 for(let i=0;i<=fps;i++)step(i/fps,15*i/fps,{lean,yaw})
 return lines.filter(l=>l[5]!==0)
}
for(const fps of [30,60,120]){
 assert.equal(turn(fps,0).length,0)
 const left=turn(fps,-.6),right=turn(fps,.6),soft=turn(fps,.24)
 assert(left.length&&left.every(l=>l[5]<-.7))
 assert(right.length&&right.every(l=>l[5]>.7))
 assert(soft.length&&soft.every(l=>l[4]<right[0][4]-.25))
 assert(turn(fps,0,.9).at(-1)[5]<-.7)
 assert(turn(fps,0,-.9).at(-1)[5]>.7)
 // Pivot across the fall line without leaning. The tail sweeps out
 // even on the frame where the bindings are aligned with travel.
 tracks.reset()
 for(let i=0;i<=fps;i++)step(i/fps,15*i/fps,{lean:0,yaw:1-i/fps})
 assert(lines.filter(l=>l[5]).at(-1)[5]>.12)
}
console.log('Powder bed, outside banks and sideslip passed at 30, 60 and 120 fps.')

// Two traverses separated by a kick turn. No diagonals across lifted
// skis, duplicate grooves from the followers, or carryover after reset.
{
 const s={legs:[{b:3},{b:6}]}
 const traverse=(s,i,d,o)=>{o.x=i;o.z=i?6-d:d;o.yaw=i?Math.PI:0}
 function climb(d){
  tracks.begin(true,d,eye);tracks.skin(s,d,traverse);tracks.render(renderer)
 }
 tracks.reset();climb(4)
 const n=lines.length
 assert(n>20&&lines.every(([x,z,u,v])=>x===u&&Math.abs(z-v)<.321))
 for(const x of [-.115,.115])assert(lines.some(([a,z])=>Math.abs(a-x)<1e-5&&z===0),'both grooves start together')
 climb(2);climb(4)
 assert.equal(lines.length,n)
 climb(6)
 assert(lines.length>n&&lines.some(([x,z,u,v])=>x>.5&&Math.abs(v)<1e-5))
 tracks.reset();climb(1)
 assert(lines.length>0&&lines.length<n)
 console.log('Shared uphill track passed for switchbacks, rewind, extension and reset.')
}

// Seeking into a glacier leg restores only the guide's lead. A missed
// changeover cannot leave a stroke from the previous leg.
{
 const s={gap:2.8}
 const place=(time,o)=>Object.assign(o,{x:1,z:time,d:time,yaw:0,stretch:s,kind:time<7?'change':'ski'})
 tracks.reset();tracks.begin(true,10,eye)
 assert(tracks.cut)
 tracks.descent(s,10,place);tracks.render(renderer)
 assert(lines.length>100&&lines.every(([x,z,u,v])=>z>=7&&v>z&&v<=10))
 tracks.begin(true,10.1,eye)
 assert(!tracks.cut)
 tracks.begin(true,20,eye)
 assert(tracks.cut)
 tracks.reset();tracks.begin(true,20,eye)
 tracks.descent(s,20,place,10);tracks.render(renderer)
 assert(lines.some(([,z])=>z<11)&&lines.every(([,z])=>z>=10),'restore a slow traverse beyond the original time gap')
 console.log('Guide track restored on entry and clipped at changeover.')
}

// Boot marks follow the footfall clock, including the half-beat from a
// heel landing to mid-stance. No ski line should connect a pair of steps.
{
 const s={kind:'boot',L:32,legs:[{strides:64}]}
 const first={},second={}
 function locate(one,s,d,p){
  p.x=one===second&&d<7?1:0;p.z=d;p.g=d<10?0:1;p.yaw=0
 }
 function walk(d,one=first){
  tracks.begin(true,d,eye);tracks.boot(s,d,one,locate);tracks.render(renderer)
 }
 tracks.reset();walk(.24)
 assert.equal(lines.length,1)
 walk(.25)
 assert.equal(lines.length,2)
 walk(12)
 const path=lines.slice()
 assert.equal(path.length,25)
 for(const [i,[x,z,u,v,r,k]] of path.entries()){
  assert.ok(r<0&&x===u&&Math.abs(x-.115*k)<1e-6&&k===(i%2?1:-1))
  assert.ok(Math.abs((v+z)/2-i*.5)<1e-6)
  assert.ok(Math.abs(v-z-.31/(i<20?1:Math.SQRT2))<1e-5)
 }
 walk(12);walk(5);walk(12)
 assert.deepEqual(lines,path)
 walk(12,second)
 assert.equal(lines.length,path.length+14,'Only diverge where walkers step aside')
 tracks.reset()
 for(let i=0;i<=720;i++)walk(i/60)
 assert.deepEqual(lines,path,'same contacts at normal and accelerated playback')
 for(const kind of ['skin','rope','ski']){
  tracks.boot({...s,kind},18,second,locate)
  tracks.render(renderer)
  assert.deepEqual(lines,path)
 }
 tracks.reset();walk(1)
 assert.equal(lines.length,3,'no bootprints from the previous flight')
 console.log('Bootprints passed for heel strikes, slope, shared steps, seeks, changes and reset.')
}

// A tour can put the guide two full intervals ahead of the camera.
// Inspect each texture layer separately, including after a camera shift.
for(const compact of [false,true]){
 const marks=skiTracks(compact),leg={},camera=new T.Vector3(0,2000,0)
 const pages=[[],[]]
 let page=0,clears=[0,0]
 const probe={...renderer,
  setRenderTarget(t,i=0){target=t;page=i},
  clear(){pages[page].length=0;clears[page]++},
  render(scene){
   const {geometry:g,material}=scene.children[0]
   const {ends}=g.attributes
   assert.equal(material.uniforms.cutWindow.value,marks.uniforms[page?'partyWindow':'cutWindow'].value)
   for(let i=0;i<g.instanceCount;i++)pages[page].push([ends.getX(i),ends.getY(i),ends.getW(i)])
  }
 }
 const restore=(time,lead,x)=>{
  const place=(t,o)=>Object.assign(o,{x,z:t*10+lead,d:t*10+lead,yaw:0,stretch:leg,kind:'ski',
   air:t>time-.6&&t<time-.3?{airborne:true}:null})
  marks.descent(leg,time,place,0)
 }
 marks.begin(true,1,camera,true)
 restore(1,76,1);restore(1,38,-1)
 marks.render(probe)
 assert.equal(marks.uniforms.skiCuts.value.image.depth,2)
 assert.equal(marks.uniforms.partyWindow.value.z,1/256)
 assert.equal(marks.uniforms.cutWindow.value.z,1/(compact?48:80))
 const extent=(page,sign)=>Math.max(...pages[page].filter(([x])=>x*sign>0).map(([,,z])=>z))
 assert.equal(extent(1,1),86)
 assert.equal(extent(1,-1),48)
 assert(extent(0,1)<86)
 assert(pages[1].every(([x,start,end])=>end<=(x>0?80:42)||start>=(x>0?83:45)),'no cuts under airborne skis')
 camera.z=12
 marks.begin(true,1,camera,true);marks.render(probe)
 assert.deepEqual(clears,[2,1],'fine grid movement does not repaint the distant layer')
 camera.z=43
 marks.begin(true,1,camera,true);marks.render(probe)
 assert.equal(extent(1,1),86)
 assert(pages[0].some(([,z])=>z===40),'the same marks return under the close camera')
 marks.begin(true,.5,camera,true)
 restore(.5,76,1);restore(.5,38,-1)
 marks.render(probe)
 assert.equal(extent(1,1),81,'rewind removes future tracks')
 assert.equal(extent(1,-1),43)
 marks.begin(true,.6,camera);marks.render(probe)
 assert.equal(marks.uniforms.skiCuts.value.image.depth,1)
 assert.equal(marks.uniforms.partyWindow.value.z,0)
}
console.log('Group ski tracks span both companions, preserve jumps, recenter and rewind on desktop and compact grids.')
