import {mappedRuns,pisteId} from './pisteMap.js'
import {onBusRoad} from './skiBusPath.js'
import {mountainLines,trimLips,clearGlade} from './bigMountain.js'
import {parkLines,shapeParks} from './parks.js'
import {onRoad} from './blanche.js'
import {onTrack} from './montenversTrack.js'
import {makeHomes,homeBounds,replacesLodge,replacesShell} from './mountainHomes.js'
import {hotelHeight} from './hotelRock.js'
import {onTrail} from './mottets.js'
import {onNordic} from './nordicPath.js'
import {draw as drawSkis} from './skis.js'
import * as T from 'three'
import {chairLayout,prepareChairSnow} from './chairSpecs.js'
import {stationModel} from './village.js'
import {skiWalls} from './skiWalls.js'
import {namedPistes,pisteView,descents,descend,riderStyle,terminals,fenced,skiTrack} from './pistes.js'
import {buttonRider} from './buttons.js'
import {equipment,liftPath} from './lifts.js'
import {liftView} from './liftView.js'
import {put,pair,french,joinLabels,gradeLabel,option} from './i18n.js'
const clamp=T.MathUtils.clamp,smooth=T.MathUtils.smoothstep,lerp=T.MathUtils.lerp
const $=s=>document.getElementById(s)
export const regions=[
 ['brevent',-4600,-10000,7200],
 ['montets',2600,-11600,6400],
 ['balme',1800,-18000,6400],
 ['houches',-11800,-2800,7200],
 // Ski touring terrain behind Flégère. It has no lifts, so it is not a destination.
 ['berard',-3000,-14800,4800],
 ['montenvers',3000,-4800,1280]
]
// A destination, a survey, an orbit target and a representative lift.
export const destinations=[
 ['Brévent – Flégère','brevent-flegere',0,[-630,1770,-6070,4870,2.38,.56],4821092],
 ['Grands Montets','grands-montets',1,[5145,2230,-7830,3650,-.52,.47],23266367],
 ['Balme · Le Tour','balme',2,[5870,1910,-14500,3970,-1.69,.55],23186074],
 ['Les Houches','les-houches',3,[-8140,1570,1290,3420,.44,.49],23575302],
 ['Flégère · Les Praz','flegere',0,[737,1880,-7380,1950,2.87,.53],25283855],
 ['Vallorcine','vallorcine',2,[5060,1660,-15800,2350,-1.29,.49],37281908],
 ['Le Savoy','savoy',0,[-608,1065,-3571,590,2.82,.57],217804698],
 ['Les Planards','planards',0,[840,1140,-3550,625,-1.03,.54],42681322],
 ['Les Chosalets','chosalets',1,[3802,1245,-9194,342,.38,.54],252860368],
 ['La Vormaine','vormaine',2,[5670,1540,-12555,790,-1.98,.49],39222100],
 ['La Poya','la-poya',2,[2880,1460,-13840,656,-2.14,.6],252864516],
 ['Le Tourchet','tourchet',3,[-5286,1044,519,460,-.34,.66],249342909],
 ['Lognan station','lognan',1,[5238,1979,-8606,150,2.6,.2],1447077066],
 ['Grands Montets summit','montets-summit',1,[6612,3246,-6396,92,-.95,.24],1447084429],
 ['Montenvers','montenvers',5,[3630,1794,-4126,780,1.02,.37],1183440386]
]
export const typeNames={tricable:'3S, due 2027–28',inclined_lift:'Inclined lift',chair_lift:'Chairlift',gondola:'Gondola',cable_car:'Cable car',platter:'Button lift',drag_lift:'Drag lift',rope_tow:'Rope tow',magic_carpet:'Carpet'}
export function chairLabel(id){
 const detail=chairLayout(id,false)
 return joinLabels(detail.fixed?'Fixed-grip chairlift':'Detachable chairlift',pair(detail.chairs+' seats',detail.chairs+' places'))
}
// The Bérard survey has terrain and huts, but no lift directory.
export const liftRegions=[...new Set(destinations.map(d=>d[2]))]
// Survey indices and menu positions differ after the four main ski areas.
export const areaIndex=k=>destinations.findIndex(d=>d[2]===k)
const catalog=new Map()
export function areaLines(i){
 const key=regions[i][0]
 if(!catalog.has(key))catalog.set(key,fetch('ski/'+key+'.json?v=terminals1').then(r=>{
  if(!r.ok)throw Error('Missing ski map')
  return r.json()
 }).then(data=>({...data,runs:mappedRuns(key,data.runs)})).catch(e=>{catalog.delete(key);throw e}))
 return catalog.get(key)
}
const blank=new T.DataTexture(new Uint8Array([0,0,0,0]),1,1)
blank.needsUpdate=true
export function areaUniforms(){
 return {sector:{value:new T.Vector4(0,0,1,0)},skiGround:{value:blank},skiLight:{value:blank}}
}
function texture(data,n){
 const tex=new T.DataTexture(data,n,n)
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;return tex
}
function inside(s,x,z){
 return Math.min(x-s.x,z-s.z,s.x+s.w-x,s.z+s.w-z)
}
export function localHeight(s,x,z){
 const {field,n}=s.data,i=clamp((x-s.x)*.5,0,n-1.0001),j=clamp((z-s.z)*.5,0,n-1.0001)
 const q=((j|0)*n+(i|0))*4
 const h=k=>field[k]*256+field[k+1]
 const base=lerp(lerp(h(q),h(q+4),i%1),lerp(h(q+4*n),h(q+4*n+4),i%1),j%1)*.1
 return hotelHeight(x,z,base)
}
export function localLane(s,x,z){
 const {field,n}=s.data,k=4*(Math.round((z-s.z)*.5)*n+Math.round((x-s.x)*.5))+3
 return smooth(field[k]/255,.14,.29)
}
function load(key){
 const worker=new Worker('ski/decode.js?v=pourrie1',{type:'module'})
 let timer
 const job=new Promise((resolve,reject)=>{
  worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data)
  worker.onerror=()=>reject(Error('Could not decode '+key))
  timer=setTimeout(()=>reject(Error('Timeout loading '+key)),55000)
  worker.postMessage(key)
 })
 return job.finally(()=>{clearTimeout(timer);worker.terminate()})
}
// Check the side path against the same stem cells used by the renderer.
// The frame envelope starts climbing before a clearing ends.
export function obstacles(data,shells,paths){
 const {stems,field,n}=data,roofs=new Map()
 const key=(x,z)=>Math.floor((x-data.x)/160)*1000+Math.floor((z-data.z)/160)
 // Film planning asks about metre-wide clearances thousands of times.
 // Bin stems at 16 m instead of walking a whole 160 m rendering cell.
 const side=Math.ceil(n/8),heads=new Int32Array(side*side),links=new Int32Array(stems.length/3)
 for(let p=0;p<stems.length;p+=3){
  const x=data.x+2*stems[p],z=data.z+2*stems[p+1]
  if(onTrail(x,z)||onTrack(x,z)||onRoad(x,z)||onBusRoad(x,z)||onNordic(x,z))continue
  const cell=(stems[p]>>3)+(stems[p+1]>>3)*side
  links[p/3]=heads[cell];heads[cell]=p+1
 }
 const grid={x:data.x,z:data.z,data}
 for(const site of makeHomes().models){
  if(inside(data,site.x,site.z)<-80)continue
  const roof=homeBounds(site,(x,z)=>localHeight(grid,x,z)),k=key(roof[0],roof[2])
  if(!roofs.has(k))roofs.set(k,[])
  roofs.get(k).push(roof)
 }
 for(const [x,h,z,w,d,a,y] of data.lodges){
  if(replacesLodge(x,z))continue
  const k=key(x,z)
  if(!roofs.has(k))roofs.set(k,[])
  roofs.get(k).push([x,h+y*1.12,z,w*.57,d*.56,Math.cos(a),Math.sin(a)])
 }
 for(const obj of shells){
  const {x,z,top,w,d}=obj
  if(inside(data,x,z)<-80||replacesShell(x,z)||stationModel(obj,paths))continue
  const k=key(x,z)
  if(!roofs.has(k))roofs.set(k,[])
  roofs.get(k).push([x,top,z,w,d,1,0])
 }
 function above(x,z,r){
  let top=-Infinity
  const k=key(x,z)
  for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
   const j=k+u*1000+v,near=roofs.get(j)
   if(near)for(const [X,h,Z,w,d,c,s] of near){
    if(Math.abs((x-X)*c+(z-Z)*s)<w+r&&Math.abs((z-Z)*c-(x-X)*s)<d+r)top=Math.max(top,h)
   }
  }
  return trees(x,z,r,top)
 }
 function trees(x,z,r,top=-Infinity){
  const u=x-data.x,v=z-data.z
  const right=Math.min(side-1,Math.floor((u+r)/16)),bottom=Math.min(side-1,Math.floor((v+r)/16))
  for(let a=Math.max(0,Math.floor((u-r)/16));a<=right;a++)for(let b=Math.max(0,Math.floor((v-r)/16));b<=bottom;b++){
   for(let p=heads[a+b*side]-1;p>=0;p=links[p/3]-1){
    const dx=data.x+2*stems[p]-x,dz=data.z+2*stems[p+1]-z
    if(dx*dx+dz*dz>r*r)continue
    const a=4*(stems[p]+n*stems[p+1])
    top=Math.max(top,(field[a]*256+field[a+1])*.1+stems[p+2]/20)
   }
  }
  return top
 }
 above.trees=trees
 return above
}
// Share the camera's tree index and all the same on-piste fixtures, but
// replace its roof boxes with wall footprints for free skiing.
export function skierObstacles(area,shells){
 const h=(a,b)=>localHeight(area,a,b)
 const walls=skiWalls(area.data,shells,area.scene.paths,h)
 const check=fenced((x,z,r)=>Math.max(walls(x,z,r),area.above.trees(x,z,r)),area.scene.edges,h)
 check.wall=walls.wall
 return check
}
const inclinePosition=t=>.023+.954*(.5*t+.5*t*t*(3-2*t))
// Bell-shaped average over the frames within r, held at both ends.
function ease(list,r){
 const last=list.length-1
 return list.map((v,i)=>{
  let w=0,t=0
  for(let j=-r;j<=r;j++){const a=1+Math.cos(Math.PI*j/(r+1));w+=a;t+=a*list[clamp(i+j,0,last)]}
  return t/w
 })
}
export function flight(lift,h,above){
 // Follow alongside the rope. Everything is eased, so towers, bends and
 // single trees never kick the camera.
 const L=lift.length,frames=Math.round(clamp(8+L/39,13,70)*10),route=[]
 // Bellevue crosses a dense forest. Slow alongside the uphill car and
 // start the rope at the phase that puts it in shot, including on seeks.
 const bellevue=lift.skin==='bellevue',mid=.605
 const distance=t=>L*(.055+.89*(.58*t+.42*t*t*(3-2*t)))
 const phase=bellevue?Math.acos((.5-(distance(mid)+21)/lift.route)/.4994)/Math.PI:0
 const pad=bellevue?11:lift.big||lift.tri?22:lift.gondola?16:lift.seat?13:9
 for(let j=0;j<=frames;j++){
  const t=j/frames,dt=(t-mid)*frames/10
  let d=distance(t)
  if(bellevue){
   // Track the actual car through the forest before easing ahead again.
   const car=lift.route*(.5-.4994*Math.cos(Math.PI*(phase+dt*lift.speed/lift.route)))
   d=lerp(d,car-21,Math.exp(-.5*(dt/11)**4))
  }
  const a=lift.point(d),b=lift.point(lift.rail?L*(inclinePosition(t)+.017):Math.min(L,d+(bellevue?21:Math.min(.091*L,63))))
  const side=pad+(bellevue?0:4*Math.sin(t*3.14))
  const x=a.x+Math.cos(a.yaw)*side-Math.sin(a.yaw)*pad*.72,z=a.z-Math.sin(a.yaw)*side-Math.cos(a.yaw)*pad*.72
  route.push([x,a.y+pad*.35+4,z,b.x,b.y+(lift.rail?1.32:bellevue?-3:-1),b.z])
 }
 const [x,y,z,...target]=[0,1,2,3,4,5].map(k=>ease(route.map(p=>p[k]),24))
 // Lift the eased path over ground, trees and roofs. Each frame takes the
 // highest need within reach, and the average has the same reach, so the
 // result is smooth and never below what any frame needs.
 const reach=30,need=y.map((v,i)=>Math.max(0,h(x[i],z[i])+11-v,above(x[i],z[i],9)+6-v))
 const raise=ease(need.map((_,i)=>Math.max(...need.slice(Math.max(0,i-reach),i+reach+1))),reach)
 const path=x.map((v,i)=>[v,y[i]+raise[i],z[i],...target.map(k=>k[i])])
 if(bellevue){
  path.epoch=(2+phase-lift.id%963/963)*lift.route/lift.speed-mid*frames/10
 }
 return path
}
// Look across the uphill lane. Fit the rider and the overhead gear,
// with the wheel train above the skier even on a steep apron.
export function buttonView(l,where,h,above,aspect){
 const b=l.button
 const candidates=where==='pylon'?b.events.filter(e=>e.kind==='spring'&&e.side===1):
  where==='top'?[{point:l.travel(l.climb-4.8,1),t:b.release}]:[{point:l.travel(2.36,1),t:0}]
 let best=Infinity,choice
 for(const {point:p,t} of candidates){
  const {x,z,yaw}=p,base=h(x,z),rise=p.y-base
  const y=base+rise*(aspect<1?.32:.426)
  const range=Math.max(6.7,rise*1.52+.78)*(where==='top'?1.24:1)*clamp(.8/aspect,1,1.56)
  const bias=where==='top'?-.41:where==='pylon'?.63:.45
  for(const angle of [bias,.16,.85,-.41,-.73,1.15,-1.05]){
   const a=Math.PI/2-yaw+angle
   let slope=.106
   for(let j=1;j<=16;j++){
    const d=j*range/16,u=x+d*Math.sin(a),v=z-d*Math.cos(a)
    slope=Math.max(slope,(Math.max(h(u,v)+(j===16?2.54:.35),above(u,v,1.34)+.65)-y)/d)
   }
   const e=Math.atan(slope)+.052
   const gap=(b.events.find(ev=>ev.side<0&&ev.point.metres!=null&&Math.abs(ev.point.metres-p.metres)<.1)?.t-t)/b.step
   const score=e+Math.abs(angle-bias)*.14+(where==='pylon'?
     .35*Math.abs(t/b.release-.52)+.23*(.5-Math.abs(gap-Math.round(gap)))+.034*Math.max(0,rise-5):0)
   if(score<best){best=score;choice={view:[x,y,z,range,a,e],age:t}}
  }
 }
 return choice
}
// Watch the outer bank against the valley. Prefer a mid-line tower
// with some time between the uphill and downhill chair crossings.
export function pylonView(l,h,above,aspect){
 const range=7.65*clamp(.65/aspect,1,1.55)
 let best=-Infinity,view
 for(const {metres,lanes} of l.towers){
  const gap=(2*metres-l.length)*l.count/l.route
  const score=Math.abs(gap-Math.round(gap))-.56*Math.abs(metres/l.length-.59)
  const {x,y,z,yaw}=lanes[0].point
  const u=x-.62*Math.cos(yaw),v=z+.62*Math.sin(yaw)
  for(const [angle,e] of [[.58,.096],[.91,.24],[.24,.23],[-.34,.14],[.52,.46]]){
   const a=Math.PI/2-yaw+angle
   let clearance=2
   for(let j=1;j<=9;j++){
    const r=range*j/9,U=u+r*Math.sin(a)*Math.cos(e),V=v-r*Math.cos(a)*Math.cos(e)
    clearance=Math.min(clearance,y-.94+r*Math.sin(e)-Math.max(h(U,V)+2.5,above(U,V,1.5)+1))
   }
   const rank=score+Math.min(clearance,0)*5-.2*Math.abs(angle-.58)-.38*e
   if(rank>best){best=rank;view=[u,y-.94,v,range,a,e]}
   if(clearance>=0)break
  }
 }
 return view
}
// Prefer the scenic angle. If the ray goes through a roof, a pylon or
// a stand of trees, move along the actual cable or look from the other side.
export function inspection(l,h,above){
 const dir=l.big?-1:1,range=l.button?4.95:l.big?12.4:l.tri?11.8:l.rail?7.53:l.gondola?7.27:l.belt?14:10.4
 const low=l.rail?-1.57:l.belt||l.tow?0:l.skin==='brevent'?4.05:l.big?3:l.tri?2.9:l.gondola?2:1.75
 let best=null
 for(const t of [l.big?.56:l.rail?.51:.78,.65,.49,.35,.23,.57,.7,.42,.29,.45,.69,.36,.83,.725,.31,.525]){
  if(l.gondola){
   const beat=l.route/l.count,v=2*l.length*t/beat
   if(Math.abs(v-Math.round(v))*beat<10)continue
  }
  if((l.gondola||l.big||l.tri)&&l.spans.some(span=>Math.abs(span.end-t*l.length)<20))continue
  const mid=l.button?
   buttonRider(l,l.button.uphillAge(l.laneDistance(t*l.length,1)),h):
   l.point(l.length*t,l.rail||l.belt?0:l.gauge*dir)
  const angle=l.skin==='brevent'?-.67:l.rail?-mid.yaw+.88:l.big?-mid.yaw-1.11:-mid.yaw+.884
  for(const [a,e] of [[angle,l.skin==='brevent'?.104:l.rail?.28:.17],[-mid.yaw+dir*1.14,.28],[-mid.yaw+dir*1.94,.39],[-mid.yaw-dir*1.22,.46],[-mid.yaw+dir*.6,.61]]){
   const view=[mid.x,l.button?mid.y+1.24:mid.y-low,mid.z,range,a,e]
   let margin=Infinity
   for(let j=1;j<=12;j++){
    const d=j/12*range,x=view[0]+d*Math.sin(a)*Math.cos(e),z=view[2]-d*Math.cos(a)*Math.cos(e),y=view[1]+d*Math.sin(e)
    margin=Math.min(margin,y-above(x,z,2.1)-1,y-h(x,z)-(j===12?2.45:l.tow||l.belt?.08:.36))
    for(const [X,Y,Z] of l.pts)if(y<Y+1.5)margin=Math.min(margin,Math.hypot(X-x,Z-z)-2)
   }
   if(!best||margin>best.margin)best={view,t,margin}
   if(margin>0)return best
  }
 }
 return best
}
// Two rectangular proxies for irregular buildings leave less than two
// metres of the D213 opposite Les Houches Mairie. Trim the road-facing
// dimensions before the rendering, camera and wall indices diverge.
export function fitMairieLodges(data){
 if(data.key!=='houches')return
 for(const p of data.lodges){
  if(p[0]===-5543.9&&p[2]===619.3)p[4]=Math.min(p[4],12)
  if(p[0]===-5569.1&&p[2]===612)p[3]=Math.min(p[3],21.4)
 }
}
export function skiValley({tracks,scene,camera,shells,renderer,material,filtering=4,base,extra,air,draw,focus,ride,still,snow}){
 const sectors=regions.map(([key,x,z,w])=>({key,x,z,w,amount:0,stamp:0,retry:0}))
 let active=null,index=-1,generation=0,highlight=false,mode='map',selected,focusTime=0
 const ui=$('skiUI'),panel=$('skiTools'),label=$('areaTitle'),status=$('skiStatus'),list=$('liftSelect')
 const show=$('skiLines')
 const residents=()=>sectors.filter(s=>s.data||s.promise)
 function request(s,pinned=[]){
  if(s.data)return Promise.resolve(s)
  if(s.promise)return s.promise
  if(performance.now()<s.retry)return Promise.reject(Error('Retry later'))
  if(residents().length>=3){
   const old=residents().filter(p=>p!==active&&!p.promise&&!pinned.includes(p)).sort((a,b)=>a.stamp-b.stamp)[0]
   if(old)dispose(old)
   else{
    // A user may have picked a different area while the workers were busy.
    const pending=residents().filter(p=>p.promise)
    if(!pending.length)return Promise.reject(Error('Survey no longer requested'))
    return Promise.allSettled(pending.map(p=>p.promise)).then(()=>request(s,pinned))
   }
  }
  const lines=areaLines(sectors.indexOf(s))
  s.promise=Promise.all([load(s.key),lines]).then(([data,raw])=>{
   if(data.key!==s.key||s.x!==data.x||s.z!==data.z||s.w!==data.w)throw Error('Survey mismatch')
   fitMairieLodges(data)
   const paths=raw.lifts.map(liftPath)
   prepareChairSnow(data,paths)
   s.data=data
   const parks=parkLines(s.key),faces=mountainLines(s.key)
   clearGlade(data,faces)
   trimLips(data,faces,(x,z)=>localHeight(s,x,z))
   shapeParks(data,parks,(x,z)=>localHeight(s,x,z))
   const uniforms={...base,...areaUniforms()}
   uniforms.sector.value.set(s.x,s.z,s.w,0)
   uniforms.skiGround.value=texture(data.field,data.n)
   uniforms.skiLight.value=texture(data.shade,data.n/4)
   const map=texture(data.relief,data.n/2)
   map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=filtering
   uniforms.midiC={value:map}
   s.mat=material(uniforms)
   s.scene=equipment(data,raw,paths,uniforms,extra,air,(x,z)=>localHeight(s,x,z),parks,tracks)
   s.raw=raw;s.pistes=[...parks,...faces,...namedPistes(raw.runs)]
   s.above=obstacles(data,shells,s.scene.paths)
   s.descents=descents(raw.runs,(x,z)=>localHeight(s,x,z),terminals(s.scene.paths))
   scene.add(s.scene.group)
   s.stamp=s.fade=performance.now()
   draw()
   return s
  }).catch(e=>{
   s.retry=performance.now()+4000
   dispose(s);throw e
  }).finally(()=>{s.promise=null})
  return s.promise
 }
 function dispose(s){
  if(s.scene)s.scene.dispose()
  if(s.mat){
   s.mat.uniforms.midiC.value.dispose()
   s.mat.uniforms.skiGround.value.dispose();s.mat.uniforms.skiLight.value.dispose()
   s.mat.dispose()
  }
  s.mat=s.scene=s.data=s.raw=s.above=s.fenced=s.skier=s.pistes=s.descents=null;s.amount=0
 }
 function height(x,z,h){
  for(const s of sectors)if(s.amount>0){
   const d=inside(s,x,z)
   if(d<4)continue
   const w=s.amount*smooth(d,4,130)*(1-smooth(z,-3230,-3010)*(1-smooth(Math.abs(x),470,680)))
   return lerp(h,localHeight(s,x,z),w)
  }
  return h
 }
 // How groomed the snow is, as the terrain shader reads it.
 function lane(x,z){
  const s=sectors.find(s=>s.amount>0&&inside(s,x,z)>4)
  if(!s)return 0
  return localLane(s,x,z)*s.amount
 }
 // Top of any roof or tree within r metres.
 const solid=(x,z,r)=>sectors.find(s=>s.data&&inside(s,x,z)>4)?.above?.(x,z,r)??-Infinity
 // Changes whenever a survey square has arrived or left.
 const revision=()=>sectors.map(s=>s.amount===1?1:0).join('')
 // An outing may stream a different survey and evict this one. Restore
 // the exact UI selection with the saved camera, reloading only if needed.
 function suspend(){
  if(!active||!selected){clear();return null}
  const area=active,scene=active.scene,i=index,item=selected,view=mode
  clear()
  const token=generation
  return hash=>{
   if(token!==generation)return
   if(!scene||scene!==area.scene)return init(hash)
   active=area;selected=item;index=i;mode=view
   ui.classList.add('inArea');panel.hidden=false
   selectUI()
  }
 }
 function clear(){
  generation++;index=-1;active=selected=null;mode='map';put(label,'Ski areas')
  status.hidden=true;panel.hidden=true
  ui.classList.remove('inArea','studying')
 }
 function overlay(on){
  highlight=on;show.setAttribute('aria-pressed',String(on))
  $('pisteKey').hidden=!on||!!selected?.parts;draw()
 }
 const labels=[]
 function pin(name,x,y,z,id){
  const el=document.createElement('button')
  put(el,name);el.className='skiPin'
  el.addEventListener('click',()=>selectLift(id))
  $('skiSpots').append(el)
  labels.push({el,id,p:new T.Vector3(x,y+9,z)})
 }
 function selectUI(){
  const run=!!selected.parts
  active.scene.mark(run?selected:null)
  if(!list.options.length||run!==list.classList.contains('runs')){
   list.classList.toggle('runs',run)
   const items=run?active.pistes:[...active.scene.paths].sort((a,b)=>a.name.localeCompare(b.name,'fr'))
   list.replaceChildren(...items.map(l=>option(joinLabels(l.name,l.grade?gradeLabel(l.grade):l.seat?chairLabel(l.id):typeNames[l.type]),l.id)))
  }
  list.value=String(selected.id)
  put(list,run?'Choose a piste':'Choose a lift','aria-label')
  put($('liftName'),selected.name)
  $('rideLift').hidden=run
  $('liftPylon').hidden=!(selected.seat||selected.button&&selected.pts.length>2)
  $('skiPiste').hidden=$('followPiste').hidden=!skiTrack(selected,active.descents)
  put($('lineView'),run?'Whole run':'Line')
  put(show.querySelector('span'),run?'Trace':'Pistes')
  for(const attr of ['aria-label','title'])put(show,run?'Trace this piste':'Piste map',attr)
  show.hidden=!active.pistes.length
  $('pisteKey').hidden=show.hidden||run||!highlight
  const area=destinations[areaIndex(sectors.indexOf(active))][0]
  put(label,run?joinLabels(area,gradeLabel(selected.grade)):destinations[index][0]===selected.name?area:destinations[index][0])
  $('stationRow').hidden=!(selected.gondola||selected.big||selected.rail||selected.tri||selected.seat||selected.button)
  const detailed=mode==='inspect'||mode==='pylon'||mode==='base'||mode==='top'
  ui.classList.toggle('studying',detailed)
  for(const [id,m] of [['lineView',run?'piste':'lift'],['skiReset','map'],['inspectLift',run?'snow':'inspect'],['liftBase','base'],['liftPylon','pylon'],['liftTop','top']])$(id).setAttribute('aria-pressed',String(m===mode))
 }
 // Prefer a sunlit snow surface for the first close-up. The viewer's
 // explicit time of day always wins, including during a flight.
 function closeLight([x,,z]){
  const {shade,n}=active.data
  let difference=0
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const k=(Math.round((x-active.x)/8)+i+(Math.round((z-active.z)/8)+j)*n/4)*4
   difference+=shade[k+1]-shade[k]
  }
  return difference>280?1:0
 }
 function selectPiste(id,close=false,direct=false){
  const run=active.pistes.find(r=>r.id===id)||
    active.pistes.find(r=>r.parts.some(p=>p[0]===+id)&&skiTrack(r,active.descents)?.members?.includes(+id))
  if(!run)return frame(direct)
  selected=run;mode=close?'snow':'piste'
  const view=pisteView(run,(x,z)=>localHeight(active,x,z),active.above,innerWidth/innerHeight,close)
  selectUI();overlay(!close)
  focus(view,active.key+'-'+mode+'-'+run.id,direct,close?closeLight(view):0);draw()
 }
 let lastLine
 function frameLine(){
  return lastLine=liftView(selected,(x,z)=>localHeight(active,x,z),active.above,innerWidth,innerHeight,active)
 }
 function reframeLine(view){
  if(mode==='lift'&&selected&&active?.data&&lastLine?.every((v,k)=>Math.abs(view[k]-v)<.001))return frameLine()
  return view
 }
 function selectLift(id,direct=false){
  const path=active.scene.paths.find(l=>l.id===+id)
  if(!path)return
  selected=path
  const view=frameLine()
  mode='lift';selectUI()
  focus(view,active.key+'-lift-'+id,direct)
  draw()
 }
 let woman=Math.random()<.5
 function skiRun(view,enter=false){
  const run=skiTrack(selected,active?.descents)
  if(!run||!active?.data)return
  const h=(x,z)=>localHeight(active,x,z)
  active.fenced??=fenced(active.above,active.scene.edges,h)
  // Plan the same clear passage a player needs if taking over mid-turn.
  const wall=run.mountain?null:(active.skier??=skierObstacles(active,shells)).wall
  const path=descend(run,h,active.fenced,view,terminals(active.scene.paths),active.scene.crowd,still.matches?37:performance.now()*.001+skew,{lane,snow,trees:active.above,wall,style:riderStyle(run)})
  // Every other ride is a woman's. Who goes first is left to chance.
  // The skis are drawn from the men's or the women's range.
  const skier=run.competition?.skier
  path.view=view
  path.woman=skier?.woman??(woman=!woman)
  path.skis=skier?.skis??drawSkis(woman)
  return ride(path,run.name,active.key+'-'+view+'-'+run.id,enter)
 }
 function nearView(direct=false){
  if(!selected)return
  const l=selected,{view,t}=inspection(l,(x,z)=>localHeight(active,x,z),active.above)
  const f=l.laneDistance(t*l.length,1)/l.route
  focusTime=(l.rail?Math.acos((.5-t)/.477)/Math.PI:l.big?Math.acos((.5-(1-t))/.4994)/Math.PI:l.tri?t:f-Math.round(f*l.count)/l.count)-l.id%963/963
  focusTime=(focusTime+2)*l.route/l.speed
  if(l.button)focusTime=l.button.focus(f*l.route)
  mode='inspect';selectUI()
  view[3]*=clamp(.65*innerHeight/innerWidth,1,1.72)
  focus(view,active.key+'-cabin-'+l.id,direct,closeLight(view));draw()
 }
 function towView(where,direct){
  const {view,age}=buttonView(selected,where,(x,z)=>localHeight(active,x,z),active.above,innerWidth/innerHeight)
  if(direct&&!still.matches)selected.button.preview(performance.now()*.001,age)
  mode=where;selectUI();overlay(false)
  focus(view,active.key+'-'+mode+'-'+selected.id,direct,closeLight(view));draw()
 }
 function pylon(direct=false){
  if(selected?.button&&selected.pts.length>2)return towView('pylon',direct)
  if(!selected?.seat)return selectLift(selected.id,direct)
  const view=pylonView(selected,(x,z)=>localHeight(active,x,z),active.above,innerWidth/innerHeight)
  mode='pylon';selectUI();overlay(false)
  focus(view,active.key+'-pylon-'+selected.id,direct,closeLight(view));draw()
 }
 function terminal(top,direct=false){
  const l=selected
  if(l?.button)return towView(top?'top':'base',direct)
  if(!l||!(l.gondola||l.big||l.rail||l.tri||l.seat))return
  const chair=l.seat?chairLayout(l.id,top):null
  const [x,y,z]=l.pts.at(top?-1:0),yaw=l.spans.at(top?-1:0).yaw+(top?Math.PI:0)
  // Look back from the open side, clear of the actual trees and rooftops.
  const length=chair?chair.straight:l.rail?0:l.tri?5:l.big?4.7:4.22
  const X=x-length*Math.sin(yaw),Z=z-length*Math.cos(yaw)
  const Y=y+(l.rail?(top?1.31:3.15):l.tri?1.82:l.skin==='brevent'?-2.01:-.64)
  const d=(chair?(chair.fixed?23:28):l.rail?17:l.tri?65:l.gondola?36:32)*clamp(.99*innerHeight/innerWidth,1,1.95)
  let best,score=Infinity
  const bias=chair?chair.side:l.skin==='vallorcine'||l.skin==='planpraz'?-1:1
  for(const offset of [.56,-.44,.23,-.81,.92,.07,1.12,-1.16]){
   const a=Math.PI-yaw-offset*bias
   let rise=.183
   for(let j=3;j<=16;j++){
    const u=d*j/16,px=X+u*Math.sin(a),pz=Z-u*Math.cos(a)
    rise=Math.max(rise,(Math.max(localHeight(active,px,pz)+2.96,active.above(px,pz,2.1)+1.4)-Y)/u)
   }
   const cost=rise+Math.abs(offset-.55)*.084
   if(cost<score){score=cost;best=[X,Y,Z,d,a,Math.min(1.13,Math.atan(rise)+.061)]}
  }
  mode=top?'top':'base';selectUI();overlay(false)
  focus(best,active.key+'-'+mode+'-'+l.id,direct,closeLight(best));draw()
 }
 function frame(direct=false){
  if(index<0)return
  const [,hash,,view]=destinations[index]
  const end=view.slice()
  end[3]*=Math.max(1,Math.min(2.1,1.08*innerHeight/innerWidth))*(index<4?1.12:1)
  // Keep the summit station outside the controls without sacrificing
  // the Flégère side of the panorama on narrower displays.
  if(index===0){
   const ratio=innerWidth/innerHeight
   if(ratio>=1.26){
    const shift=clamp(875+(1440-innerWidth)*.66,0,1240)
    end[0]+=Math.cos(end[4])*shift;end[2]+=Math.sin(end[4])*shift
    end[3]*=clamp(1.73/ratio,1,1.36)
   }else{
    end[3]*=1.1
    end[1]+=clamp((870-innerHeight)*5,0,1200)
   }
  }
  if(index>=6&&index<12)end[1]=localHeight(active,end[0],end[2])+30
  if(selected?.parts){
   selected=active.scene.paths.find(l=>l.id===destinations[index][4])||active.scene.paths[0]
   overlay(false)
  }
  mode='map';selectUI()
  focus(end,hash,direct)
 }
 async function visit(i,direct=false,liftId=null,near=false){
  const token=++generation
  const [name,hash,k,,def]=destinations[i]
  const s=sectors[k]
  active=s;index=i;selected=null;mode='map';put(label,name)
  $('routes').classList.remove('marked')
  status.hidden=false;put(status,pair('Loading '+name+'…','Chargement · '+french(name)+'…'))
  panel.hidden=true;ui.classList.add('inArea')
  $('skiSpots').replaceChildren();labels.length=0
  s.retry=0
  try{await request(s)}catch(e){
   if(token===generation){
    put(status,'Area could not load. Choose it again to retry.')
    panel.hidden=true;console.error(e)
   }
   return
  }
  if(token!==generation)return
  status.hidden=true;panel.hidden=false
  const sorted=[...s.scene.paths].sort((a,b)=>a.name.localeCompare(b.name,'fr'))
  list.replaceChildren();list.classList.remove('runs')
  selected=sorted.find(l=>l.id===(liftId||def))||sorted[0]
  for(const l of sorted){
   if(l.length<500&&i<6)continue
   const [x,y,z]=l.pts.at(-1)
   pin(l.name,x,y,z,l.id)
  }
  if(direct||still.matches){s.amount=1;s.fade=performance.now()-1000;s.mat.uniforms.sector.value.w=1}
  if(near==='follow'){
   selectPiste(liftId,false,direct)
   if(selected?.id===liftId)skiRun('follow')
  }else if(near==='piste'||near==='snow')selectPiste(liftId,near==='snow',direct)
  else if(near==='pylon')pylon(direct)
  else if(near==='top'||near==='base')terminal(near==='top',direct)
  else if(near)nearView(direct)
  else if(liftId)selectLift(selected.id,direct)
  else frame(direct)
 }
 async function init(hash,enter=false){
  const n=destinations.findIndex(a=>a[1]===hash)
  if(n>=0)return visit(n,true)
  const run=hash.match(/^([a-z]+)-(piste|snow|ski|follow)-([a-z0-9-]+)$/)
  if(run){
   const k=regions.findIndex(([key])=>key===run[1])
   if(!liftRegions.includes(k))return
   run[3]=pisteId(run[1],run[3])
   const play=run[2]==='ski'||run[2]==='follow'
   await visit(areaIndex(k),true,run[3],play?'piste':run[2])
   if(play&&active?.key===run[1]&&(selected?.id===run[3]||skiTrack(selected,active.descents)?.members?.includes(+run[3])))return skiRun(run[2],enter)
   return
  }
  const m=hash.match(/^([a-z]+)-(cabin|lift|ride|base|top|pylon)-(\d+)$/)
  if(m){
   const i=destinations.findIndex(a=>regions[a[2]][0]===m[1])
   if(i>=0){
    await visit(i,true,+m[3],m[2]==='lift'?false:m[2])
    if(m[2]==='ride'&&active?.key===m[1]&&selected?.id===+m[3])flyLift()
   }
  }
 }
 async function prepare(track,route=[]){
  // The Bérard films cross three surveys. Load them before the camera
  // clock starts and keep their shared edges fixed through chapter jumps.
  const first=track.slice(0,110).find(p=>sectors.some(s=>inside(s,p[0],p[2])>130))
  const start=first&&sectors.find(s=>inside(s,first[0],first[2])>130)
  const wanted=[...new Set([start,...route.map(key=>sectors.find(s=>s.key===key))].filter(Boolean))]
  const pinned=[...new Set([active,...wanted].filter(Boolean))].slice(0,3)
  const ready=await Promise.allSettled(wanted.filter(s=>pinned.includes(s)).map(s=>request(s,pinned)))
  // A failed download leaves the regional terrain available. The user
  // can also navigate elsewhere while the worker is preparing this film.
  for(const item of ready){
   if(item.status!=='fulfilled'||!item.value.mat)continue
   const s=item.value
   s.stamp=performance.now();s.amount=1;s.fade=s.stamp-1000;s.mat.uniforms.sector.value.w=1
   renderer.initTexture(s.mat.uniforms.skiGround.value)
   renderer.initTexture(s.mat.uniforms.skiLight.value)
   renderer.initTexture(s.mat.uniforms.midiC.value)
  }
 }
 let skew=0
 function update(state,touring,liftTime,ahead,kind,fraction,viewChanged,tour=[],film=null,progress=0){
  const pos=camera.position,now=performance.now()
  let animate=false,cast=false,streaming=false
  const destination=state[3]<2800&&!touring
  const roam=sectors.find(s=>(destination&&inside(s,state[0],state[2])>130)||
    (pos.y<3400&&state[3]<1100&&inside(s,pos.x,pos.z)>170))
  const next=ahead&&sectors.find(s=>inside(s,ahead[0],ahead[2])>190&&ahead[1]<3250)
  // Keep the current area, camera and next flight segment ahead of
  // optional map coverage. Never evict another square needed this frame.
  const wanted=[...new Set([active,roam,next,...tour.map(key=>sectors.find(s=>s.key===key))].filter(Boolean))].slice(0,3)
  for(const s of sectors){
   if(wanted.includes(s)){
    s.stamp=now
    if(!s.data&&!s.promise&&now>s.retry&&(!active||active.data)&&(!s.retry||now-s.retry<30000))request(s,wanted).catch(()=>{})
   }
   if(!s.data)continue
   const age=now-s.stamp
   if(age>18000){dispose(s);streaming=true;continue}
   s.amount=still.matches?1:smooth(now-s.fade,0,630)
   s.mat.uniforms.sector.value.w=s.amount
   const selectedHere=s===active
   // Use the flight timeline for both sides, including pause, scrub and replay.
   const t=selectedHere&&mode==='inspect'&&!touring?focusTime:still.matches?37:liftTime
   s.gripTime=still.matches||selectedHere&&mode==='inspect'&&!touring?null:t
   const showPistes=selectedHere&&highlight&&!touring
   const riding=film?.clock!=null&&selectedHere
   if(riding)skew=film.clock+progress-now*.001
   // The short Planpraz ride follows one car all the way to its berth.
   const incline=selectedHere&&kind==='area'&&touring&&selected?.rail?
     inclinePosition(fraction):null
   const motion=s.scene.update(camera,t,showPistes,incline,selectedHere&&mode==='lift'&&!touring?selected:null,
     riding?film.clock+progress:still.matches||selectedHere&&mode==='inspect'&&!touring?t:t+skew,riding?film:null)
   streaming ||= s.amount<1
   cast ||= motion.casts
   animate ||= motion.moving&&!still.matches&&(!selectedHere||mode!=='inspect')&&!touring
  }
  $('skiSpots').hidden=touring||!active||!!selected?.parts||$('spots').hidden||mode==='inspect'||mode==='pylon'
  if(viewChanged&&!$('skiSpots').hidden){
   const used=[]
   // Keep other station buttons clickable except where they would cover
   // the selected rope. Reserve the projected corridor before placing pins.
   if(mode==='lift'&&selected){
    let prev
    for(const [x,y,z] of selected.pts){
     const t=new T.Vector3(x,y,z).project(camera)
     if(t.z<0||t.z>1){prev=null;continue}
     const X=(t.x+1)*innerWidth/2,Y=(1-t.y)*innerHeight/2
     if(prev){
      const steps=Math.min(100,Math.ceil(Math.hypot(X-prev[0],Y-prev[1])/32))
      for(let j=1;j<steps;j++)used.push([lerp(prev[0],X,j/steps),lerp(prev[1],Y,j/steps)])
     }
     prev=[X,Y];used.push(prev)
    }
   }
   for(const {el,id,p} of labels){
    const t=p.clone().project(camera),x=(t.x+1)*innerWidth/2,y=(1-t.y)*innerHeight/2
    el.hidden=true
    if(t.z>1||t.z<0||x<70||x>innerWidth-88||y<105||y>innerHeight-172||state[3]<175||(mode!=='lift'||id!==selected?.id)&&used.some(([a,b])=>Math.abs(a-x)<115&&Math.abs(b-y)<38))continue
    let visible=true
    for(let k=.05;k<.99;k+=.065){
     const u=lerp(p.x,pos.x,k),v=lerp(p.z,pos.z,k)
     if(inside(active,u,v)>100&&active.data&&localHeight(active,u,v)>lerp(p.y,pos.y,k)+7){visible=false;break}
    }
    if(!visible)continue
    used.push([x,y]);el.hidden=false;el.style.left=x+'px';el.style.top=y+'px'
   }
  }
  return {animate,cast,streaming}
 }
 $('lineView').onclick=()=>selected.parts?selectPiste(selected.id):selectLift(selected.id)
 $('skiReset').onclick=()=>frame()
 $('inspectLift').onclick=()=>{
  if(selected.parts)return selectPiste(selected.id,true)
  overlay(false);nearView()
 }
 function flyLift(){
  if(!selected||selected.parts||!active?.data)return
  const path=flight(selected,(x,z)=>localHeight(active,x,z),active.above)
  ride(path,selected.name,active.key+'-ride-'+selected.id)
 }
 $('liftBase').onclick=()=>terminal(false)
 $('liftPylon').onclick=()=>pylon()
 $('liftTop').onclick=()=>terminal(true)
 $('rideLift').onclick=flyLift
 $('skiPiste').onclick=()=>skiRun('ski')
 $('followPiste').onclick=()=>skiRun('follow')
 $('closeArea').onclick=()=>{clear();focus(null,'');draw()}
 list.onchange=()=>selected.parts?selectPiste(list.value):selectLift(+list.value)
 show.onclick=()=>overlay(!highlight)
 function skiSolid(x,z,r,ignore){
  const area=sectors.find(s=>s.data&&inside(s,x,z)>4)
  if(!area)return -Infinity
  area.fenced??=fenced(area.above,area.scene.edges,(a,b)=>localHeight(area,a,b))
  return area.fenced(x,z,r,ignore)
 }
 // The skier and line planner use wall clearances. The lift and guided cameras
 // and the wing still need the larger envelopes including projecting roofs.
 let outside
 function manual(x,z){
  const area=sectors.find(s=>s.data&&inside(s,x,z)>4)
  if(!area)return outside??=skiWalls(null,shells,[],snow)
  return area.skier??=skierObstacles(area,shells)
 }
 skiSolid.skier=(x,z,r,ignore)=>manual(x,z)(x,z,r,ignore)
 skiSolid.skier.wall=(x,z,r)=>manual(x,z).wall(x,z,r)
 return {get rails(){return sectors.flatMap(s=>s.scene?.edges.rails??[])},sectors,height,lane,solid,skiSolid,revision,init,update,clear,suspend,prepare,visit,reframeLine,get viewingPiste(){return !!selected?.parts},get region(){return destinations[index]?.[2]??0},get active(){return !!active}}
}
