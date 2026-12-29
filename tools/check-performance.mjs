import assert from 'node:assert/strict'
import {deviceProfile,adaptive} from '../performance.js'
import {forestLevel} from '../trees.js'
import {sunlight,movingShadowLayer} from '../shadows.js'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {clipmap,gridSize,planeHeight,ridgeBound} from '../terrain.js'

const desktop=deviceProfile({cores:10,memory:8,maxTexture:16384})
const mobile=deviceProfile({cores:8,coarse:true})
const small=deviceProfile({memory:4})
for(const setting of ['pixels','shadow','decoding','filtering','initial','terrain','branches']){
 assert.ok(small[setting]<mobile[setting]&&mobile[setting]<desktop[setting],setting)
}
for(const hint of [{cores:4},{maxTexture:4096},{saveData:true}])assert.deepEqual(deviceProfile(hint),small)
assert.equal(deviceProfile().compact,false)
assert.equal(small.msaa,false)

// Exercise the real shadow scheduler and camera, substituting only the GL calls.
// The highest reduction in detail must never throttle a moving silhouette.
for(const {shadow:N} of [desktop,mobile,small]){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera()
 camera.position.set(-7171,1185,1048)
 const mode=new T.Vector3(1,0,0),u={mode:{value:mode}}
 const original={},tint=new T.Color(.2,.3,.4),color=tint.clone()
 let target=original,alpha=.72,fixed=0,moving=0
 const landmark=new T.Vector3(-7144,1171,983)
 let origin
 const renderer={
  getRenderTarget:()=>target,setRenderTarget:t=>target=t,
  getClearAlpha:()=>alpha,getClearColor:c=>c.copy(color),
  setClearColor(c,a){color.set(c);alpha=a},
  render(world,cam){
   assert.equal(world,scene)
   assert(u.shadowView.value&&u.detailDepth.value===null&&u.movingDepth.value===null)
   assert.equal(alpha,0)
   const q=landmark.clone().project(cam).multiplyScalar(target.width/2)
   if(cam.layers.mask===2){
    assert.equal(target.width,N)
    assert.equal(cam.zoom,1)
    fixed++
    origin??=q
   }else{
    assert.equal(cam.layers.mask,1<<movingShadowLayer)
    assert.equal(target.width*cam.zoom,N)
    moving++
   }
   // The same point stays on the same subpixel grid during recentering.
   for(const axis of ['x','y']){
    const delta=q[axis]-origin[axis]
    assert(Math.abs(delta-Math.round(delta))<1e-7)
   }
  }
 }
 const map=sunlight(renderer,scene,camera,u,N)
 const frame=(casters=true,force=false)=>map.update([0,0,0,82],true,18,casters,290,force)
 for(let i=0;i<120;i++){
  if(i>=30)camera.position.x+=.6
  frame()
  assert.equal(moving,i+1)
  if(i<30)assert.equal(fixed,1)
  assert(u.hasMovingShadow.value&&u.detailDepth.value&&u.movingDepth.value&&!u.shadowView.value)
  assert(target===original&&color.equals(tint)&&alpha===.72)
 }
 assert(fixed>1&&fixed<10)
 frame(false,true)
 const afterStreaming=fixed
 frame(false)
 assert.equal(fixed,afterStreaming)
 assert.equal(moving,120)
 assert(!u.hasMovingShadow.value)
 origin=null
 mode.set(0,1,0);frame()
 assert.equal(fixed,afterStreaming+1)
 map.update([0,0,0,82],true,300,true)
 assert.equal(u.localAmount.value,0)
 assert(!u.hasMovingShadow.value)
 assert.equal(moving,121)
 frame()
 assert.equal(fixed,afterStreaming+2)
 assert.equal(moving,122)
}
console.log('Moving shadows tracked 120/120 frames at each of three device budgets.')
function replay(profile){
 const q=adaptive(profile)
 let now=0
 function frames(count,dt,phase='motion',w=1280,h=720,dpr=2){
  let b
  for(let i=0;i<count;i++){
   now+=dt
   b=q.frame(now,phase,w,h,dpr)
   assert.ok(b.ratio>0&&b.ratio<=Math.min(dpr,1.5))
   assert.ok(b.ratio**2*w*h<=profile.pixels+1)
   assert.ok(!('trees' in b)&&!('branches' in b))
   assert.ok(!('land' in b)&&!('terrain' in b))
  }
  return b
 }
 return {q,frames}
}

for(const profile of [desktop,mobile,small]){
 const {q,frames}=replay(profile)
 const start=frames(1,16.67)
 frames(5,16.67)
 frames(1,560) // isolated upload stall
 frames(22,16.67)
 assert.equal(q.level,start.level)
 const slow=frames(100,51)
 assert.equal(slow.level,0)
 assert.ok(slow.ratio<start.ratio)
 assert.ok(slow.shadowMs>start.shadowMs)
 const settling=frames(1,16.67,'still')
 const paused=frames(60,16.67,'still')
 assert.equal(paused.ratio,settling.ratio)
 assert.ok(paused.ratio>start.ratio)
 assert.equal(paused.level,0)
 q.reset()
 assert.equal(frames(1,180000).level,0) // background tab
 assert.equal(frames(40,16.67).level,0) // don't rebound after a brief lull
 const fast=frames(700,16.67)
 assert.equal(fast.ratio,paused.ratio)
 assert.equal(frames(90,33.33,'idle').level,fast.level)
 frames(4,240)
 assert.equal(q.level,0)
 frames(1,17,'motion',3840,2160,3)
 assert.ok(frames(1,17,'motion',390,844,3).ratio>=.86)
}
const capped=replay(desktop)
assert.equal(capped.frames(300,1000/30).level,2)
assert.equal(capped.frames(120,1000/30).level,2)
const interrupted=replay(desktop)
for(let i=0;i<60;i++){
 interrupted.q.reset()
 interrupted.frames(1,100)
}
assert.equal(interrupted.q.level,desktop.initial)

// LOD crossfades stay monotone, continuous, and identical at the outer edge.
for(const scale of [.68,1,1.3])for(const reach of [.255,small.branches,mobile.branches,desktop.branches,.67,1]){
 let prev=0
 for(let d=0;d<=1740;d+=.25){
  const level=forestLevel(d,scale,reach)
  assert.ok(level>=prev&&level-prev<.03)
  if(d>=800)assert.equal(level,forestLevel(d,scale,1))
  prev=level
 }
 assert.equal(prev,3)
}

// Test the renderer with the same eye and aim on both sides of a stall,
// release, pause and recovery. The GPU morph inputs and all visible tiles
// must match even when the pixel and shadow budgets are very different.
const file=name=>readFileSync(new URL('../dist/'+name,import.meta.url))
const ridges=file('lod.bin').subarray(341,341+32*32)
// Reordering the triangles for vertex reuse must preserve every quad,
// including the last partial strip and the skirts, with the same diagonal.
const checkedWidths=new Set()
function checkGrid(g){
 const m=Math.sqrt(g.attributes.position.count)
 if(checkedWidths.has(m))return
 checkedWidths.add(m)
 const seen=new Set(),ix=g.index.array
 assert.equal(ix.length,6*(m-1)**2)
 for(let i=0;i<ix.length;i+=6){
  const a=ix[i]
  assert.ok(a%m<m-1&&a<m*(m-1)&&!seen.has(a))
  assert.ok(ix[i+1]===a+m&&ix[i+2]===a+1&&ix[i+3]===a+1&&ix[i+4]===a+m&&ix[i+5]===a+m+1)
  seen.add(a)
 }
}
let comparisons=0
for(const profile of [desktop,mobile,small]){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,16/9,.6,90000)
 const uniforms={altitude:{},pinnacle:{},reach:{value:profile.terrain},ridgeError:{value:{image:{data:ridges}}}}
 const mat=new T.ShaderMaterial({uniforms})
 const sites=[{x:1111,z:1299,s:512,mat}]
 const sectors=[{x:-3000,z:-11600,w:4800,amount:1,mat}]
 const tiles=clipmap(scene,camera,sites,()=>2300,(_,reach)=>assert.equal(reach,profile.branches),sectors)
 const {frames}=replay(profile)
 function capture(b){
  assert.ok(b.ratio>0)
  tiles(profile.branches)
  for(const mesh of scene.children)checkGrid(mesh.geometry)
  return [uniforms.reach.value,uniforms.altitude.value,uniforms.pinnacle.value,
   ...scene.children.filter(m=>m.visible).map(m=>[m.position.x,m.position.z,m.scale.x,m.geometry.index.count])]
 }
 for(const [film,index] of [['flight',626],['tram',794],['mulets',1575],['crochues',450],['belvedere',200]]){
  const [x,y,z,tx,ty,tz]=JSON.parse(file(film+'.json'))[index]
  camera.position.set(x,y,z);camera.lookAt(tx,ty,tz);camera.updateMatrixWorld()
  const ref=capture(frames(1,16.67))
  assert.ok(ref.length>10)
  for(const budget of [frames(100,56),frames(1,16,'still'),frames(70,17,'still'),frames(24,33,'idle'),frames(720,16.67)]){
   assert.deepEqual(capture(budget),ref,film+' '+index)
   comparisons++
  }
 }
}

// A saddle distinguishes the actual mesh diagonal from a bilinear surface.
// A plane must be invariant under all dyadic changes of spacing.
const saddle=(x,z)=>x*z
assert.equal(planeHeight(.5,.5,1,saddle),0)
assert.equal(planeHeight(.75,.75,1,saddle),.5)
const plane=(x,z)=>3000+.7*x-.21*z
for(let step=12.5/64;step<=400;step*=2)for(let k=-200;k<=200;k++){
 const x=k*17.043,z=k*-11.816
 assert.ok(Math.abs(planeHeight(x,z,step,plane)-plane(x,z))<1e-8)
}

// The CPU may skip only vertices already lying on parent triangles.
// Check both sides of every morph threshold and the outer rim.
let checks=0
for(let width=12.5;width<=25600;width*=2)for(const reach of [.365,small.terrain,mobile.terrain,desktop.terrain,.86,1])for(const ridge of [0,.28,.55]){
 for(const extra of [0,.5,1.24,2.65])for(let n=0;n<5;n++){
  const boost=1+extra,w=width*2**n
  const distance=w*3.04*reach*(boost+(w>=400?ridge:0))
  for(const factor of [.999,1,1.002,2.1,10]){
   const d=distance*factor
   const size=gridSize(width,d*d,boost,reach,ridge)
   assert.ok([64,32,16,8].includes(size))
   for(let j=64,w=width;j>size;j/=2,w*=2){
    assert.ok(w<=25000)
    assert.ok(d>=3.04*w*reach*(boost+(w>=400?ridge:0)))
   }
   checks++
  }
 }
}
assert.equal(gridSize(800,20000**2,1,.56),8)
// The bound must include every texel used by the GPU's linear filter,
// even where a tile straddles the survey border.
const clamp=i=>Math.max(0,Math.min(31,i))
for(const s of [100,400,800,3200,25600])for(let i=-1;i<=32;i++)for(let j=-1;j<=32;j++){
 const x=i*800-11000,z=j*800-11600
 const bound=ridgeBound(ridges,x,z,s)
 for(const a of [0,.25,.5,.75,1])for(const b of [0,.25,.5,.75,1]){
  const u=i+a*s/800-.5,v=j+b*s/800-.5
  const sample=(k,l)=>ridges[clamp(l)*32+clamp(k)]
  const row=l=>T.MathUtils.lerp(sample(Math.floor(u),l),sample(Math.ceil(u),l),u-Math.floor(u))
  const value=T.MathUtils.lerp(row(Math.floor(v)),row(Math.ceil(v)),v-Math.floor(v))
  assert.ok(.55*T.MathUtils.smoothstep(value,4,15)<=bound+1e-8)
 }
}
console.log('Adaptive budgets, tree fades,',comparisons,'fixed-camera comparisons and',checks,'mesh thresholds passed.')
