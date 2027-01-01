import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {kickTurn,wrap,STANCE} from '../kickturn.js'
import {tourPose,pivotStep,gearCue} from '../motion.js'
import {outing} from '../outing.js'
import {skiBearing} from '../freeride.js'
import {tourers,puiseux} from '../tourers.js'
import {looks,skier} from '../skier.js'
// The kick turn on its own: smooth, feet apart, one ski on the snow at all
// times, and ending exactly in the stance of the next traverse.
const local=(f,yaw)=>[f.at[0]*Math.cos(yaw)-f.at[1]*Math.sin(yaw),f.at[0]*Math.sin(yaw)+f.at[1]*Math.cos(yaw)]
for(const yaw of [0,1.3,-2.8])for(const deg of [-175,-150,-120,-70,70,110,150,175]){
 const delta=deg*Math.PI/180;let last
 // The trailing boot hinges before the plank moves. The heel closes
 // against the binding and the tip pops before the main sweep.
 const trailing=p=>kickTurn(p,yaw,delta).feet[-Math.sign(delta)]
 const ready=trailing(.55),strike=trailing(.571),peak=trailing(.59)
 assert.ok(ready.heel>.35&&ready.lift>.23&&ready.tip<-.2)
 assert.ok(strike.heel<.04&&strike.tip<0)
 assert.ok(peak.tip>.4&&Math.abs(peak.yaw-yaw)<.1*Math.abs(delta))
 assert.ok(trailing(.8).tip===0&&trailing(.8).lift>0)
 for(let i=0;i<=740;i++){
  const k=kickTurn(i/740,yaw,delta),[l,r]=[k.feet[1],k.feet[-1]]
  assert.ok(Math.min(l.lift,r.lift)<1e-9,'one foot must stand')
  assert.ok(Math.hypot(l.at[0]-r.at[0],l.at[1]-r.at[1])>.13,'boots collide at '+deg+' '+i)
  const outer=k.feet[-Math.sign(delta)]
  assert.ok(outer.lift+1e-8>=Math.max(.86*Math.sin(outer.tip),-.98*Math.sin(outer.tip)),'ski below level snow')
  if(last)for(const s of [1,-1]){
   const a=k.feet[s],b=last.feet[s]
   assert.ok(Math.hypot(a.at[0]+k.hip[0]-b.at[0]-last.hip[0],a.at[1]+k.hip[1]-b.at[1]-last.hip[1])<.03)
   if(a.lift<1e-9&&b.lift<1e-9)assert.ok(Math.abs(a.yaw-b.yaw)<1e-6,'a standing ski may not swivel')
  }
  last=k
 }
 for(const [p,y] of [[0,yaw],[1,yaw+delta]]){
  const k=kickTurn(p,yaw,delta);assert.ok(Math.abs(wrap(k.yaw-y))<1e-6)
  for(const s of [1,-1]){const [x,z]=local(k.feet[s],y);assert.ok(Math.abs(x-s*STANCE)<1e-6&&Math.abs(z)<1e-6)}
 }
}
// Whole tours, over a plain slope instead of the survey.
const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:any,apply:()=>any,set:()=>true})
globalThis.document={createElement:()=>any}
const read=f=>JSON.parse(readFileSync(new URL('../dist/'+f,import.meta.url)))
const periades=read('periades.json'),mulets=read('mulets-track.json'),tours=read('tours.json')
const mode=m=>m==='ski'||m==='link'?undefined:m
const routes=[
 {ids:[6],pieces:[{points:periades.glacier,kind:'skin'},...puiseux(periades.crossing),{points:periades.descent}]},
 {ids:[3],glacier:true,pieces:mulets.map(l=>({points:l.points,kind:mode(l.mode)}))},
 ...tours.map((t,i)=>({ids:[7+i],pieces:t.legs.map(l=>({points:l.points,kind:mode(l.mode)}))}))]
const u={mode:{value:new T.Vector3(1,0,0)},grain:{value:null},reach:{value:1},time:{value:0}}
const height=(x,z)=>1000-.05*x+.03*z
const scene=new T.Scene()
const crowd=tourers({scene,camera:new T.PerspectiveCamera(),u,extra:{},air:'',height,lane:()=>0,drift:()=>0,solid:()=>-1e9,still:{matches:false},routes,draw(){}})
// One guide leads every background party, including in the rope and distant models.
const palette=crowd.meshes.ski.material.uniforms.palette.value
const green=new T.Color().setHex(looks.guide.coat,T.LinearSRGBColorSpace)
const guideIndex=palette.findIndex((c,i)=>i%5===0&&c.x===green.r&&c.y===green.g&&c.z===green.b)/5
assert.ok(guideIndex>=0)
assert.ok(green.g>green.r&&palette[guideIndex*5+1].length()<.4,'guide wears green and dark trousers')
for(const group of new Set(crowd.people.map(p=>p.group))){
 assert.equal(group.harness,[3,6,8].includes(group.ids[0]))
 assert.deepEqual(group.people.filter(p=>p.outfit===guideIndex).map(p=>p.k),[0])
}
const report={}
for(const {ids:[id]} of routes){
 const trip=crowd.depart(id,12345),a={},b={};let kicks=0,was,top=0,spin=0
 crowd.ride({});assert.equal(crowd.rider.harness,[3,6,8].includes(id));crowd.ride(null)
 const guides=scene.children.filter(g=>g.isGroup&&g.children.some(m=>m.material?.defines?.GUIDE))
 assert.equal(guides.length,1,'one close-up guide per departure')
 if(id===6||id===8)assert.equal(trip.chapters.filter(c=>c[1]==='rope').length,1)
 const near=Math.min(trip.duration,9000)
 for(let t=0;t<near;t+=.1){
  trip.at(t,a);trip.at(t+.02,b)
  assert.ok(a.stretch,'someone is always there')
  if(!b.stretch)break
  const v=Math.hypot(a.x-b.x,a.z-b.z)/.02,w=Math.abs(wrap(a.yaw-b.yaw))/.02
  if(a.kind==='skin'){assert.ok(v<1.6,'skinning at '+v+' m/s');if(b.kind==='skin'&&a.go>.99)spin=Math.max(spin,w)}
  if(a.kind==='kick'){assert.ok(v<1.2&&w<2.6,'kick '+v+' '+w);if(was!=='kick')kicks++}
  if(b.kind===a.kind)top=Math.max(top,v)
  was=a.kind
 }
 const jumps={}
 for(const view of ['follow','ski']){
  const film=outing(trip,{view,height});let last,pan=0
  for(const [t] of trip.chapters){
   const before=film.frame(t).rider
   film.view=view==='ski'?'follow':'ski'
   const after=film.frame(t).rider
   if(before){
    assert.equal(after.own,!before.own)
    assert(Number.isFinite(skiBearing(film.course())(after)))
    for(const k of ['x','z','yaw','speed'])assert.equal(after[k],before[k])
   }
   film.view=view
   for(const offset of [0,.02])assert.ok(film.frame(t+offset,1.6).shot.every(Number.isFinite),'Invalid '+view+' chapter on '+id+' at '+t)
  }
  for(let t=0;t<Math.min(near,2500);t+=1/30){
   const {shot:s}=film.frame(t,1.6);assert.ok(s.every(Number.isFinite))
   if(last){const y=Math.atan2(s[3]-s[0],s[5]-s[2]);pan=Math.max(pan,Math.abs(wrap(y-last))*30);last=y}else last=Math.atan2(s[3]-s[0],s[5]-s[2])
  }
  jumps[view]=+pan.toFixed(2)
 }
 assert.ok(jumps.follow<.8&&jumps.ski<2.2,JSON.stringify(jumps))
 crowd.arrive()
 report[id]={hours:+(trip.duration/3600).toFixed(2),kicks,top:+top.toFixed(1),spin:+spin.toFixed(2),pan:jumps,chapters:trip.chapters.length}
}
assert.ok(Object.values(report).every(r=>r.kicks>5))
console.log(report)
// A slot between 3 m samples, followed by a long flat and a short rise.
// A fixed descent must go around the slot on skis, without a hidden crossing.
{
 const slot=(x,z)=>2500-.2*Math.min(z,180)+.03*Math.max(0,z-330)-5*Math.max(0,1-Math.abs(z-91.5))*Math.min(1,Math.max(0,6-Math.abs(x)))
 for(const kind of ['ski','skin','foot']){
  const points=[[0,0],[0,450]]
  const hill=tourers({scene:new T.Scene(),camera:new T.PerspectiveCamera(),u,extra:{},air:'',height:slot,lane:()=>0,drift:()=>0,solid:()=>-1e9,still:{matches:false},routes:[{ids:[0],pieces:[{kind,points}]}],draw(){}})
  const trip=hill.depart(0,0),o={}
  let crossing=false,flat=false
  for(let t=0;t<trip.duration;t+=.015){
   trip.at(t,o)
   if(Math.abs(o.z-91.5)<.5){
    crossing=true
    assert.ok(Math.abs(o.x)>=6&&o.cover===1,`pass the end of the opening ${kind} ${o.x} ${o.cover}`)
   }
   if(kind==='ski'&&o.z>200&&o.z<410){
    flat=true
    assert.equal(o.kind,'ski')
    assert.ok(!o.skid,'glide through the flat')
   }
  }
  assert.ok(crossing&&(kind!=='ski'||flat))
 }
}
// A wall to the left leaves enough room to the right for the party
// to take different lines. A bottleneck in the middle brings them back.
{
 const hill=tourers({scene:new T.Scene(),camera:new T.PerspectiveCamera(),u,extra:{},air:'',
  height:(x,z)=>3000-.28*z,lane:()=>0,drift:()=>0,still:{matches:false},
  solid:(x,z)=>x<-.25||z>500&&z<620&&x>.25?4000:-Infinity,
  routes:[{ids:[0],pieces:[{kind:'ski',points:[[0,0],[0,1200]]}]}],draw(){}})
 const trip=hill.depart(0,99)
 let free=0,distinct=0,tight=0
 for(let t=6;t<trip.duration-4;t+=.1){
  const hero=trip.at(t),{gap}=hero.stretch
  const group=[trip.at(t-2*gap,{},0),trip.at(t-gap,{},1),hero]
  for(const p of group){
   assert(Math.abs(p.d-hero.d)<1e-5)
   assert(p.x>=-1e-6&&p.x<=3.601,'outside the available snow')
  }
  if(hero.z>500&&hero.z<620){
   tight++
   assert(group.every(p=>Math.abs(p.x)<.01),'stay within one centimetre of the centre at the bottleneck')
  }else if(hero.z<450||hero.z>670){
   free++
   if(Math.abs(group[0].x-group[1].x)>.45)distinct++
  }
 }
 assert(tight>20&&free>200&&distinct>.75*free,'use the open shoulder')
}
// A descent on a real slope: fast, large turns that lean into the pull, with
// a stop that brings the skis across, and never a jump.
{
 const steep=(x,z)=>3000-.33*z,line=[];for(let z=0;z<=1500;z+=20)line.push([30*Math.sin(z/400),z])
 const hill=tourers({scene:new T.Scene(),camera:new T.PerspectiveCamera(),u,extra:{},air:'',height:steep,lane:()=>0,drift:()=>0,solid:()=>-1e9,still:{matches:false},routes:[{ids:[0],pieces:[{points:line}]}],draw(){}})
 const trip=hill.depart(0,99),a={},b={};let top=0,lean=0,wide=0,skid=0
 for(let t=0;t<trip.duration-.1;t+=.05){
  trip.at(t,a);trip.at(t+.05,b);if(a.kind!=='ski'||b.kind!=='ski')continue
  const v=Math.hypot(a.x-b.x,a.z-b.z)/.05;top=Math.max(top,v);assert.ok(v<26,'jump '+v)
  assert.ok(Math.abs(a.lean-b.lean)<.2&&Math.abs(wrap(a.yaw-b.yaw))<.25,'jerk at '+t+' '+(a.lean-b.lean)+' '+wrap(a.yaw-b.yaw))
  // Leaning right, the way bends to the right (yaw falls).
  if(Math.abs(a.lean)>.4&&!a.skid)assert.ok(wrap(b.yaw-a.yaw)*a.lean<=1e-6,'leans out of the turn')
  lean=Math.max(lean,Math.abs(a.lean));wide=Math.max(wide,a.wide);skid=Math.max(skid,a.skid)
 }
 assert.ok(top>16&&lean>.6&&wide>9&&skid>.8,JSON.stringify({top,lean,wide,skid}))
 console.log({descent:{top,lean,wide,skid}})
}
// Over a pass: everyone rests at the top, turned towards the way the ground
// falls, and the camera stands behind them with all of them in the picture.
{
 const pass=(x,z)=>3000-.3*Math.abs(z)-.0004*x*x,up=[],down=[];for(let z=-700;z<=0;z+=20)up.push([0,z]);for(let z=0;z<=700;z+=20)down.push([0,z])
 const camera=new T.PerspectiveCamera()
 const hill=tourers({scene:new T.Scene(),camera,u,extra:{},air:'',height:pass,lane:()=>0,drift:()=>0,solid:()=>-1e9,still:{matches:false},routes:[{ids:[0],pieces:[{points:up,kind:'skin'},{points:down}]}],draw(){}})
 for(const woman of [true,false]){
  const trip=hill.depart(0,99,woman),top=trip.chapters.filter(c=>c[1]==='rest'),film=outing(trip,{view:'follow',height:pass})
  assert.equal(top.length,1,'one rest at the top')
  // Same couple in either follow order. Seeking and switching to the
  // skier's eyes must leave no portrait camera or uncovered face behind.
  const at=top[0][0]
  for(const [offset,name] of [[11,'guide'],[16,'her'],[20,'him'],[25,'guide'],[16,'her']]){
   const live=film.frame(at+offset,.46),{scene}=live.rider
   assert.equal(scene.roles[scene.who],name)
   assert.equal(live.rider.tour.portrait.name,woman?'her':'him')
   assert.equal(live.rider.tour.portrait.smoking,false)
   // Pull back along the optical axis with the clock stopped, then
   // return to the exact shot. Focus must follow the same head.
   const paused=99+at+offset
   camera.position.fromArray(live.shot)
   hill.ride({...live.rider,woman});hill.update(()=>true,paused)
   const distance=camera.focus
   assert(distance>1&&distance<2,'initial portrait focus on '+name+' at '+distance)
   camera.translateZ(3)
   hill.update(()=>true,paused)
   assert(Math.abs(camera.focus-distance-3)<.001,'paused portrait lost focus on '+name)
   camera.position.fromArray(live.shot)
   hill.update(()=>true,paused)
   assert(Math.abs(camera.focus-distance)<.001)
   hill.ride(null)
   film.view='ski'
   const first=film.frame(at+offset,.46)
   assert(!first.rider.scene&&!first.rider.tour.portrait)
   film.view='follow'
   assert.deepEqual(film.frame(at+offset,.46).shot,live.shot)
  }
  assert(!film.frame(at+28).rider.scene)
  // 210 m of height at a pace that people can keep up.
  const rate=210/(top[0][0]/3600);assert.ok(rate>200&&rate<400,'climbs '+rate+' m an hour')
  let live;for(let t=top[0][0]-20;t<top[0][0]+30;t+=1/20)live=film.frame(t,1.6)
  const {shot:[x,y,z,X,Y,Z],rider:r}=live,face=Math.atan2(X-x,Z-z)
  assert.equal(live.kind,'rest');assert.ok(Math.abs(wrap(face-r.yaw))<.6,'the camera looks where they look')
  assert.ok(pass(r.x+300*Math.sin(r.yaw),r.z+300*Math.cos(r.yaw))<pass(r.x,r.z)-30,'they face the open side')
  const side=Math.abs(wrap(Math.atan2(r.x-x,r.z-z)-face)),low=Math.atan2(pass(r.x,r.z)-y,Math.hypot(r.x-x,r.z-z))-Math.atan2(Y-y,Math.hypot(X-x,Z-z))
  assert.ok(side<.4&&low>-.39,'skier in the picture '+side+' '+low)
 }
}
// One body serves pistes and tours. Through the skier's own eyes it must be
// hidden, and Three.js only hides what is exactly false.
const guest=skier({scene:new T.Scene(),u,extra:{},air:'',snow:height}),eye=new T.Vector3(0,1001.6,0)
const base={x:0,z:0,yaw:0,lean:.1,tuck:0,skid:0,speed:5,gaze:0,dip:0,roll:0,skis:undefined}
const gait=kind=>({kind,phase:1,go:1,kick:null}),turned=kickTurn(.3,0,2)
for(const woman of [true,false])for(const own of [true,false])for(const tour of [undefined,...['ski','skin','boot','stand','change'].map(gait),{...gait('kick'),kick:turned}]){
 for(let i=0;i<60;i++)guest.update({...base,woman,own,tour,harness:!!tour},eye,1,i/30)
 for(const [name,mesh] of Object.entries(guest.parts)){
  if(name==='rack'||name.startsWith('web'))assert.equal(mesh.visible,!!tour&&!own)
  assert.equal(typeof mesh.visible,'boolean',name)
  if(own&&/^(head|coat|pack|hips|hood|arm|hand|braid)/.test(name))assert.equal(mesh.visible,false,name+' blocks the view')
  assert.ok(mesh.matrix.elements.every(Number.isFinite),name+' '+tour?.kind)
 }
}
// Steep first-person descents must leave the line of sight clear, as on piste.
{
 const slope=(x,z)=>1000-z,trip={at(t,o){Object.assign(o,base,gait('ski'),{stretch:true,lean:0,z:8*t})}}
 const {shot,rider}=outing(trip,{view:'ski',height:slope}).frame(0)
 const camera=new T.PerspectiveCamera(74,1.56,.01,100)
 camera.position.fromArray(shot)
 camera.lookAt(new T.Vector3().fromArray(shot,3))
 camera.updateMatrixWorld()
 guest.update(rider,camera.position,1,10)
 for(const side of [-1,1]){
  const grip=new T.Vector3().setFromMatrixPosition(guest.parts['grip'+side].matrix)
  grip.y+=slope(rider.x,rider.z)
  grip.project(camera)
  assert.ok(grip.y> -1&&grip.y<-.25,'keep downhill grips in the lower frame, got '+grip.y)
 }
}
// The light passes through a day without a jump and is the still light at its marks.
{
 const {daylight,sunWay}=await import('../daylight.js'),m=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3()
 let old=null,sky
 for(let h=0;h<24;h+=1/240){
  sky=daylight(h,m);const sum=m.x+m.y+m.z
  assert.ok(sum>=0&&sum<=1.0001&&Math.min(m.x,m.y,m.z)>=0&&sky.night>=0&&sky.night<=1,'light at '+h)
  if(old)assert.ok(Math.abs(m.x-old.m.x)+Math.abs(m.y-old.m.y)+Math.abs(m.z-old.m.z)<.02&&Math.abs(sky.night-old.night)<.01,'the light jumps at '+h)
  sunWay(m,b);assert.ok(b.y>0&&Math.abs(b.length()-1)<1e-6)
  if(old&&sum>.05)assert.ok(a.angleTo(b)<.03,'the sun jumps at '+h)
  a.copy(b);old={m:m.clone(),night:sky.night}
 }
 for(const [i,want] of [[1,.74,.34],[-1,.57,0],[-1,.255,.32]].entries()){m.set(+(i===0),+(i===1),+(i===2));assert.ok(sunWay(m).angleTo(new T.Vector3(...want))<.001)}
 assert.equal(daylight(2,m).night,1);assert.equal(daylight(12,m).night,0)
}
// With a night at the hut: there by alpenglow, away in the dark with lamps on.
{
 const slope=(x,z)=>2000-.3*z,first=[],second=[];for(let z=0;z>=-400;z-=20)first.push([0,z]);for(let z=-400;z>=-900;z-=20)second.push([0,z])
 const mode=new T.Vector3(),hut=tourers({scene:new T.Scene(),camera:new T.PerspectiveCamera(),u:{...u,mode:{value:mode}},extra:{},air:'',height:slope,lane:()=>0,drift:()=>0,solid:()=>-1e9,still:{matches:false},routes:[{ids:[0],pieces:[{points:first,kind:'foot'},{points:second,kind:'foot',night:[0,-500]}]}],draw(){}})
 const trip=hut.depart(0,99,true),o={};let last=null,slept=0
 for(let t=.2;t<trip.duration;t+=.25){
  trip.at(t,o)
  if(last!==null&&Math.abs(o.hour-last)>.01){slept++;assert.ok(o.dark>.98,'the clock moves on only while it is dark');assert.ok(last>17&&last<18.3&&o.hour<2)}
  last=o.hour
 }
 assert.equal(slept,1)
}

// Boot separation alone misses the tail crossing the standing shin and
// the lifted knee folding through its own ski. Test the animated meshes
// in the plank's local coordinates, including its length and waist scale.
{
 let grade=0
 const model=skier({scene:new T.Scene(),u,extra:{},air:'',snow:x=>grade*x})
 const point=new T.Vector3(),relative=new T.Matrix4(),inverse=new T.Matrix4()
 for(const deg of [-175,-120,-70,61,110,155,180])for(grade of [0,.32,.6,.87,1.05]){
  const delta=deg*Math.PI/180
  for(let i=10;i<=83;i++){
   const kick=kickTurn(i/100,(Math.PI-delta)/2,delta,grade),[x,z]=kick.hip
   model.update({...base,x,z,yaw:kick.yaw,gaze:kick.yaw,lean:0,speed:0,tour:{kind:'kick',phase:0,go:0,kick}},eye,1,i/10)
   const side=Math.sign(delta)*(i<45?1:-1)
   inverse.copy(model.parts['skiPlank'+side].matrix).invert()
   for(const name of ['boot'+(-side),'cuff'+(-side),'leg'+(-side),'leg'+side]){
    const mesh=model.parts[name],pos=mesh.geometry.attributes.position
    relative.multiplyMatrices(inverse,mesh.matrix)
    for(let j=0;j<pos.count;j++){
     point.fromBufferAttribute(pos,j).applyMatrix4(relative)
     if(Math.abs(point.x)>.072||point.z<-.86||point.z>.98)continue
     assert.ok(point.y<-.005||point.y>.03,'ski intersects '+name+' at '+[deg,grade,i])
    }
   }
  }
 }
}

// The Grand Envers return crosses the survey seam on a narrow snow bed.
{
 const {installMottets,trailHeight,onTrail}=await import('../mottets.js')
 const {gunzipSync}=await import('node:zlib')
 const {decode}=await import('../dist/ski/decode.js')
 const {localHeight}=await import('../valley.js')
 const bytes=f=>gunzipSync(readFileSync(new URL('../dist/'+f,import.meta.url)))
 installMottets(bytes('mottets.dat'))
 const raw=bytes('ski/brevent.dat'),data=decode(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))
 const area={...data,data},pieces=read('mottets.json'),[boot,run]=pieces
 assert.deepEqual(boot.points[0],read('lines.json')['Vallée Blanche classique'].at(-1))
 assert.deepEqual(boot.points.at(-1),run.points[0])
 const height=(x,z)=>trailHeight(x,z,x<2500?localHeight(area,x,z):1525)
 const climb=height(...run.points[0])-height(...boot.points[0])
 assert(climb>90&&climb<110)
 const group=tourers({scene:new T.Scene(),camera:new T.PerspectiveCamera(),u,extra:{},air:'',height,lane:()=>0,drift:()=>0,solid:()=>-1e9,still:{matches:false},routes:[{ids:[2],pieces}],draw(){}})
 const trip=group.depart(2,0),o={}
 assert.deepEqual(trip.chapters.map(c=>c[1]),['boot','rest','ski'])
 const follow=outing(trip,{view:'follow',height})
 let clearance=Infinity
 for(let t=trip.chapters.at(-1)[0];t<trip.duration;t+=.1){
  trip.at(t,o)
  assert.equal(o.kind,'ski')
  if(o.x>1030)assert(onTrail(o.x,o.z),'Skiing outside the forest cut at '+o.x)
  const {shot:[x,y,z]}=follow.frame(t)
  clearance=Math.min(clearance,y-height(x,z))
 }
 assert(clearance>.3,'Camera clearance '+clearance)
 assert(Math.hypot(o.x-514,o.z+3420)<3,'Finish at Les Planards')
 console.log({climb,clearance,finish:height(o.x,o.z)})
}

// Inspect the actual rigid parts, including while seeking halfway through a
// changeover. Distances are in metres in the skier's local frame.
{
 const model=skier({scene:new T.Scene(),u,extra:{},air:'',snow:()=>0})
 const at=(name,y=0)=>new T.Vector3(0,y,0).applyMatrix4(model.parts[name].matrix)
 const pose=(t,tour,extra={})=>{
  model.update({...base,speed:0,lean:0,tour,...extra},eye,1,t)
  for(const [name,mesh] of Object.entries(model.parts))if(mesh.visible){
   assert(mesh.matrix.elements.every(Number.isFinite)&&mesh.matrix.determinant()>.001,name+' at '+t)
  }
 }
 // The planted ski stays down when its boot is released. The next
 // binding stays untouched until the first ski is standing in the snow.
 const change=t=>tourPose({kind:t<11||t>89?'change':'stand',rest:t>11&&t<89,
  pause:{from:'skin',to:'ski',part:11,seed:2,wait:t,remaining:100-t,seat:true,rack:0}})
 pose(3.2,change(3.2))
 assert(at('boot-1').y>.1&&Math.abs(at('ski-1').y)<.001)
 pose(5.5,change(5.5))
 assert(at('ski-1').y>.6&&Math.abs(at('ski1').y)<.001)
 const parked=at('ski-1')
 pose(32,change(32))
 assert(at('hips').y<.22&&at('boot1').z>.4)
 assert(parked.distanceTo(at('ski-1'))<.001,'parked equipment moved')
 pose(88,change(88))
 assert(at('hips').y>.92)
 pose(94.5,change(94.5))
 assert(parked.distanceTo(at('ski-1'))<.001&&Math.abs(at('ski1').y)<.001)
 pose(99.9,change(99.9))
 assert(Math.abs(at('ski-1').y)<.001&&at('hips').y>.85)
 // Measure both bones on the rendered sleeve. The first and last
 // thirds are straight, outside the rounded cloth at the elbow.
 const checkArm=(k,t,holding)=>{
  const mesh=model.parts['arm'+k].geometry.attributes.position
  const centre=row=>new T.Vector3().fromBufferAttribute(mesh,row*21)
   .lerp(new T.Vector3().fromBufferAttribute(mesh,row*21+10),.5)
  const upper=centre(0).distanceTo(centre(10))*1.5
  const lower=centre(20).distanceTo(centre(30))*1.5
  assert(Math.abs(upper-.59*.52)<.001&&Math.abs(lower-.59*.48)<.001,'arm length at '+t)
  if(holding){
   const palm=at('hand'+k).applyMatrix4(model.parts['ski'+k].matrix.clone().invert())
   assert(Math.hypot(palm.x,palm.y)<.055&&Math.abs(palm.z)<.72,'lost grip at '+t)
  }
 }
 for(const [from,to,rack] of [['skin','rope',2.6],['boot','ski',-1.42]]){
  for(const start of [true,false])for(let i=0;i<=55;i++){
   const time=i/5,t=start?time:100-time
   pose(t,tourPose({kind:'change',pause:{from,to,part:11,seed:1,wait:t,remaining:100-t,rack}}),{woman:start})
   for(const k of [-1,1])checkArm(k,t,gearCue(time,k).reach===1)
  }
 }
 // Neither foot swivels under load while the party turns to face the view.
 for(const delta of [-2.9,-1.2,.3,1.8,3.1]){
  const last={}
  for(let i=0;i<=300;i++){
   let contact=0
   for(const k of [-1,1]){
    const step=pivotStep({base:0,turning:i/300,delta},k)
    if(step.lift<1e-10){
     contact++
     if(last[k]?.lift<1e-10)assert(Math.abs(last[k].yaw-step.yaw)<1e-7)
    }
    if(i===300)assert(Math.abs(step.yaw-delta)<1e-7)
    last[k]=step
   }
   assert(contact)
  }
 }
 // At the instant of support, the boot moves back by the exact distance
 // the hips travel. The opposite boot swings clear of the ground.
 let support
 for(let i=0;i<=30;i++){
  const phase=Math.PI*(.5+i/30),z=.58*i/30
  pose(i/30,{kind:'boot',phase,go:1,stride:1},{z})
  const foot=at('boot1').z+z
  support??=foot
  assert(Math.abs(foot-support)<.002,'walking foot slipped')
  if(i===15)assert(at('boot-1').y-at('boot1').y>.09)
 }
 // Both tips stay fixed under pressure, then recover with the hands.
 const fixed={}
 let forward
 for(let i=0;i<=95;i++){
  const t=i/100,z=t*1.1
  pose(t,undefined,{z,stroke:t,speed:1.1})
  for(const k of [-1,1]){
   const tip=at('pole'+k,-1.1);tip.z+=z
   assert(at('hand'+k).distanceTo(at('pole'+k))<.001)
   if(i>=20&&i<=57){
    fixed[k]??=tip
    assert(fixed[k].distanceTo(tip)<.002&&Math.abs(tip.y)<.035,'pole slipped at '+t)
   }
   if(i===80)assert(tip.y>.06)
  }
  if(i===20)forward=at('hand1').z
  if(i===59)assert(forward-at('hand1').z>.57&&at('hips').y<.82)
 }
}

// On a rappel the same model stays in both cameras. The cord runs through
// the moving hands and central harness loop. A seek must not leave the
// previous skier's skis in the helmet view.
{
 const wall=(x,z)=>1400-1.6*z,stage=new T.Scene(),camera=new T.PerspectiveCamera(74,1.5,.01,200)
 const pieces=[{points:[[0,0],[0,45]],kind:'rope'},{points:[[0,45],[0,180]],kind:'ski'}]
 const group=tourers({scene:stage,camera,u,extra:{},air:'',height:wall,lane:()=>0,drift:()=>0,solid:()=>-Infinity,still:{matches:false},routes:[{ids:[1],pieces}],draw(){}})
 const trip=group.depart(1,0),film=outing(trip,{view:'follow',height:wall})
 const lines=stage.children.find(m=>m.isInstancedMesh&&m.geometry.type==='CylinderGeometry')
 const actor=skier({scene:new T.Scene(),u,extra:{},air:'',snow:wall})
 for(const view of ['follow','ski']){
  film.view=view
  let hand
  for(const t of [6,6.15,6.3,6.45]){
   const {rider,shot}=film.frame(t)
   assert(rider.tour.line&&rider.tour.kind==='rope')
   camera.position.fromArray(shot);camera.lookAt(new T.Vector3().fromArray(shot,3));camera.updateMatrixWorld()
   group.ride(rider);group.update(()=>false,t)
   assert(lines.visible&&lines.count>=4)
   actor.update({...rider,harness:true},camera.position,1,t,camera)
   const {parts}=actor
   assert.equal(parts.ski1.visible,view==='follow')
   assert.equal(parts['gripPole-1'].visible,false)
   const brake=parts[view==='follow'?'hand-1':'grip-1']
   const pos=new T.Vector3().setFromMatrixPosition(brake.matrix).add(actor.group.position)
   const matrix=new T.Matrix4();lines.getMatrixAt(1,matrix)
   assert(pos.distanceTo(new T.Vector3(0,.5,0).applyMatrix4(matrix))<.007,'rope left the glove')
   if(hand)assert(hand.distanceTo(pos)>.015,'brake hand frozen')
   hand=pos
  }
 }
}

// Picnic guests face down the local slope even on opposite sides of the
// group. With no downhill foothold they remain standing.
{
 const camera=new T.PerspectiveCamera()
 for(const grade of [.28,0,1.3]){
  const hill=tourers({scene:new T.Scene(),camera,u,extra:{},air:'',height:(x,z)=>1000-grade*x,
   lane:()=>0,drift:()=>0,solid:()=>-Infinity,still:{matches:false},routes:[{ids:[0],lunch:[[0,0]]}],draw(){}})
  camera.position.set(0,1003,10)
  hill.update(()=>true,10)
  const {sit}=hill.meshes
  assert.equal(sit.count,grade===.28?hill.picnics[0].seats-1:0)
  for(let i=0;i<sit.count;i++){
   const m=new T.Matrix4();sit.getMatrixAt(i,m)
   assert.ok(new T.Vector3(0,0,1).transformDirection(m).x>.99)
  }
 }
}

// Meet reuses all three touring rigs. The cheaper map figures must not be
// mixed into a close-up, or left behind when the camera moves away.
{
 const stage=new T.Scene(),camera=new T.PerspectiveCamera()
 const hill=tourers({scene:stage,camera,u,extra:{},air:'',height:(x,z)=>1000+.12*z,
  lane:()=>0,drift:()=>0,solid:()=>-Infinity,still:{matches:true},
  routes:[{ids:[3],glacier:true,pieces:[{kind:'skin',points:[[0,0],[0,700]]}],lunch:[[0,30]]}],draw(){}})
 const shown=id=>id===3
 for(const kind of ['skin','sit']){
  const visit=hill.meet(0,0,shown)
  assert.equal(visit.kind,kind)
  assert.deepEqual(visit.team.map(p=>p.look),[looks.guide,looks.her,looks.him])
  assert(visit.team.every(p=>p.group.harness))
  const [x,y,z]=hill.where()
  camera.position.set(x+4,y+2,z-6)
  camera.lookAt(x,y,z);camera.updateMatrixWorld()
  hill.update(shown,37,true)
  const rigs=stage.children.filter(g=>g.isGroup&&g.visible)
  assert.equal(rigs.length,3,'three detailed people at '+kind)
  assert.equal(rigs.filter(g=>g.children.some(m=>m.material?.defines?.GUIDE)).length,1)
  assert(rigs.every(g=>g.position.toArray().every(Number.isFinite)))
  assert(Object.values(hill.meshes).every(m=>!m.count),'distant crowd in close-up')
  hill.update(shown,37)
  assert(rigs.every(g=>!g.visible))
  assert(Object.values(hill.meshes).some(m=>m.count),'map crowd restored')
 }
}
