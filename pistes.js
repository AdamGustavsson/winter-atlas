import {launch} from './airs.js'
import {brakeSlip} from './skiForces.js'
import {backslap,dropTumble,sampleLanding} from './skiImpact.js'
import {day,powderDrag} from './snowDay.js'
import {mountainLine,insideFinish,cliffJumps,checkSpeed,ridgeTurn} from './bigMountain.js'
// Sample once for the whole run. The same rider survives camera changes,
// scrubbing and restarts. Terrain constrains which styles can appear.
export function riderStyle(run,roll=Math.random()){
 if(run.mountain)return 'mountain'
 if(run.park)return 'jibber'
 if(day.buried===1)return run.level&&roll>.78?'jibber':'carver'
 if(/kandahar|verte des houches|slalom|charles bozon/i.test(run.name))return roll<.91?'racer':'carver'
 if(run.level===0)return 'carver'
 return roll<(run.level>=2?.4:.18)?'racer':roll>(run.width>=8?.68:.88)?'jibber':'carver'
}
import {trickChapters} from './parks.js'
import {trailAirs,trailPose} from './trailAirs.js'
// Named pistes often consist of several mapped ways. Keep disjoint branches
// separate in the drawing, but give each name one search result and camera.
export function namedPistes(runs){
 const names=new Map()
 for(const way of runs){
  const [,name,level,,points]=way
  if(!name)continue
  const id=name.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
  if(!names.has(id))names.set(id,{id,name,parts:[],levels:new Set(),length:0})
  const run=names.get(id)
  run.parts.push(way);run.levels.add(level)
  for(let i=1;i<points.length;i++)run.length+=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1])
 }
 for(const r of names.values()){
  const grades=[...r.levels].sort().map(v=>['Green','Blue','Red','Black'][v].toLowerCase())
  r.grade=grades.join(' / ').replace(/^./,c=>c.toUpperCase())
 }
 return [...names.values()].sort((a,b)=>a.name.localeCompare(b.name,'fr'))
}

export function pisteView(run,h,above,aspect,close){
 const points=run.parts.flatMap(p=>p[4])
 const samples=points.map(([x,z])=>[x,h(x,z),z])
 const high=samples.reduce((a,b)=>a[1]>b[1]?a:b)
 const low=samples.reduce((a,b)=>a[1]<b[1]?a:b)
 if(!close){
  const bounds=[0,1,2].map(j=>{
   const values=samples.map(p=>p[j])
   return [Math.min(...values),Math.max(...values)]
  })
  const center=bounds.map(([a,b])=>(a+b)*.5)
  const size=Math.hypot(...bounds.map(([a,b])=>b-a))
  const yaw=Math.atan2(low[0]-high[0],high[2]-low[2])
  // Look back up the slope. Fit the full set of branches, including the
  // spread of switchbacks across the frame on a portrait screen.
  const elevation=.71
  let range=90
  for(const [x,y,z] of samples){
   const dx=x-center[0],dy=y-center[1],dz=z-center[2]
   const u=dx*Math.cos(yaw)+dz*Math.sin(yaw),v=dx*Math.sin(yaw)-dz*Math.cos(yaw)
   const depth=v*Math.cos(elevation)+dy*Math.sin(elevation)
   const up=dy*Math.cos(elevation)-v*Math.sin(elevation)
   range=Math.max(range,depth+Math.max(Math.abs(u)/aspect,Math.abs(up))/.35)
  }
  center[1]-=.033*size
  return [...center,range,yaw,elevation]
 }
 // Find an open view along a bend with a clear line of sight under the
 // tree crowns. Compute once on selection. No camera corrections in motion.
 let best,score=-Infinity
 const eye=aspect<.83?48:38
 for(const [,,,width,c,profile] of run.parts){
  const d=[0]
  for(let k=1;k<c.length;k++)d.push(d.at(-1)+Math.hypot(c[k][0]-c[k-1][0],c[k][1]-c[k-1][1]))
  const total=d.at(-1)
  if(total<1)continue
  function at(t){
   t=Math.min(total,Math.max(0,t))
   let i=1
   while(i<d.length-1&&t>d[i])i++
   const f=(t-d[i-1])/(d[i]-d[i-1]||1)
   return c[i-1].map((p,j)=>p+f*(c[i][j]-p))
  }
  for(const f of [.52,.34,.68,.22,.79,.42,.6,.16,.87]){
   const t=f*total,[x,z]=at(t),y=h(x,z)+1.4
   const [ax,az]=at(t-16),[bx,bz]=at(t+16)
   const descend=h(ax,az)>=h(bx,bz)?1:-1
   const yaw=Math.atan2(descend*(ax-bx),descend*(bz-az))
   const bend=1-Math.min(1,Math.hypot(ax-bx,az-bz)/Math.min(total,32))
   const r=profile?.[d.findIndex(s=>s>=t)]??width
   const distance=eye+Math.min(16,r)
   for(const turn of [0,.16,-.16,.41,-.41,Math.PI]){
    const a=yaw+turn
    let rise=.25
    for(let i=1;i<=16;i++){
     const l=distance*i/16,px=x+Math.sin(a)*l,pz=z-Math.cos(a)*l
     rise=Math.max(rise,(Math.max(h(px,pz)+1.7,above(px,pz,1.9)+1.3)-y)/l)
    }
    const value=Math.min(1,total/200)*.65+Math.min(.3,bend*2)-Math.abs(f-.5)*.24-Math.abs(turn)*.052-rise
    if(value>score){
     const angle=Math.min(1.48,Math.atan(rise)+.061)
     best=[x,y,z,distance/Math.max(.7,Math.cos(angle)),a,angle];score=value
    }
   }
  }
 }
 return best||pisteView(run,h,above,aspect,false)
}

// Joins the mapped piste pieces into whole descents and films them, either
// from the skier's own eyes or from a camera that follows a skier down.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),lerp=(a,b,t)=>a+(b-a)*t
const S=(v,a,b)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)}
// Bell-shaped average over r neighbours to each side, held at both ends.
function ease(list,r){
 const last=list.length-1,w=[];let sum=0
 for(let j=-r;j<=r;j++){const a=1+Math.cos(Math.PI*j/(r+1));w.push(a);sum+=a}
 return list.map((_,i)=>{let t=0;for(let j=-r;j<=r;j++)t+=w[j+r]*list[clamp(i+j,0,last)];return t/sum})
}
const span=(c,a=0,b=c.length-1)=>{let L=0;for(let i=a;i<b;i++)L+=Math.hypot(c[i+1][0]-c[i][0],c[i+1][1]-c[i][1]);return L}
// OpenStreetMap often names the upper and lower half of one run separately.
const title=name=>name.replace(/\s*\(.*\)/,'').replace(/\s+(Supérieur|Intermédiaire|Inférieur|Haut|Bas)(\s.*)?$/,'').trim()
const plain=name=>name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
export function descents(runs,h,stations=[]){
 const groups=new Map()
 for(const [id,name,level,width,c] of runs){
  if(!name)continue
  const label=title(name),key=plain(label)
  const points=h(...c[0])<h(...c.at(-1))?c.slice().reverse():c
  if(!groups.has(key))groups.set(key,{label,parts:[]})
  groups.get(key).parts.push({id,level,width,points})
 }
 const pieces=runs.map(([id,name,level,width,c])=>({id,name:name&&title(name),width,c:h(...c[0])<h(...c.at(-1))?c.slice().reverse():c}))
 // Only where one can get on: the lower end of a lift.
 const lifts=stations.filter(s=>s[3]),base=(x,z)=>lifts.some(([X,Z,r])=>Math.hypot(X-x,Z-z)<r+45)
 // Many pistes end on the map where they join another one, in the middle of
 // the slope. Carry on down from there until a lift or the valley.
 function onward(points,used,name){
  const tail=[],next=[];let width=99
  for(let hop=0;hop<12;hop++){
   const all=[...points,...tail],[x,z]=all.at(-1)
   if(base(x,z))break
   let k=all.length-2;while(k>0&&Math.hypot(all[k][0]-x,all[k][1]-z)<15)k--
   const ux=x-all[k][0],uz=z-all[k][1],ul=Math.hypot(ux,uz)||1
   let best=null
   for(const p of pieces){
    if(used.has(p.id))continue
    let d=1e9,at,seg=0
    for(let i=1;i<p.c.length;i++){
     const [a,b]=p.c[i-1],[A,C]=p.c[i],t=clamp(((x-a)*(A-a)+(z-b)*(C-b))/((A-a)**2+(C-b)**2||1),0,1),u=lerp(a,A,t),v=lerp(b,C,t),e=Math.hypot(u-x,v-z)
     if(e<d){d=e;at=[u,v];seg=i}
    }
    if(d>60)continue
    // Join a little further down, so the way bends into the new piste.
    const rest=[at,...p.c.slice(seg)],L=span(rest)
    if(L<40||h(...at)-h(...rest.at(-1))<3||h(x,z)-h(...at)<-3)continue
    let q=1;while(q<rest.length-1&&Math.hypot(rest[q][0]-x,rest[q][1]-z)<d+15)q++
    const vx=rest[q][0]-x,vz=rest[q][1]-z,turn=(ux*vx+uz*vz)/ul/(Math.hypot(vx,vz)||1)
    if(turn<-.5)continue
    const score=d*2-turn*60-Math.min(L,600)*.08
    if(!best||score<best.score)best={score,p,rest:d>4?rest.filter(([a,b],i)=>i===rest.length-1||(a-x)*vx+(b-z)*vz>0&&Math.hypot(a-x,b-z)>d*1.2):rest.slice(1)}
   }
   if(!best)break
   used.add(best.p.id);width=Math.min(width,best.p.width)
   if(best.p.name&&plain(best.p.name)!==plain(next.at(-1)?.name??name))next.push({name:best.p.name,from:[x,z]})
   const stop=best.rest.findIndex(p=>base(...p))
   tail.push(...(stop<0?best.rest:best.rest.slice(0,stop+1)))
   if(stop>=0)break
  }
  // The last stretch goes right up to the lift, over open snow if need be.
  const all=[...points,...tail],[x,z]=all.at(-1);let k=all.length-2
  while(k>0&&Math.hypot(all[k][0]-x,all[k][1]-z)<25)k--
  const ux=x-all[k][0],uz=z-all[k][1],ul=Math.hypot(ux,uz)||1
  const reach=list=>list.map(([X,Z,r])=>{
   const d=Math.hypot(X-x,Z-z),turn=((X-x)*ux+(Z-z)*uz)/(d||1)/ul;let climb=0
   for(let t=.1;t<1;t+=.1)climb=Math.max(climb,h(lerp(x,X,t),lerp(z,Z,t))-h(x,z))
   return {X,Z,r,d,climb,cost:d*(turn<-.2?3:1)}
  }).filter(g=>g.d<g.r+230&&g.climb<7).sort((a,b)=>a.cost-b.cost)[0],goal=reach(lifts)||reach(stations)
  const gap=goal&&goal.d-goal.r-7
  if(gap>2)tail.push([lerp(x,goal.X,gap/goal.d),lerp(z,goal.Z,gap/goal.d)])
  return {tail,next,narrow:width}
 }
 const out=[]
 for(const {label,parts} of groups.values()){
  // Split at both forks and merges. A longer detour can return to
  // the middle of the same surveyed way and share its entire runout.
  const legs=[]
  for(const p of parts){
   const cuts=new Set([0,p.points.length-1])
   for(const q of parts)if(q!==p){
    for(const [x,z] of [q.points[0],q.points.at(-1)]){
     let nearest=-1,d=5
     p.points.forEach(([u,v],i)=>{
      const gap=Math.hypot(x-u,z-v)
      if(gap<d){nearest=i;d=gap}
     })
     if(nearest>0)cuts.add(nearest)
    }
   }
   let start=0
   for(const end of [...cuts].sort((a,b)=>a-b)){
    if(end>start)legs.push({...p,start,whole:cuts.size===2,points:p.points.slice(start,end+1)})
    start=end
   }
  }
  // Survey noise can reverse a nearly flat connector (e.g. Chamois).
  for(const p of [...legs])if(p.whole&&Math.abs(h(...p.points[0])-h(...p.points.at(-1)))<2&&span(p.points)<80)
   legs.push({...p,points:p.points.slice().reverse(),reverse:true})
  const links=new Map()
  for(const p of legs){
   const exits=[]
   for(const q of legs){
    if(q.id===p.id&&q.start===p.start)continue
    const [u,v]=q.points[0],[U,V]=q.points[1]
    let j=-1,d=(q.start||q.reverse||p.reverse||q.id===p.id)?5:30
    p.points.forEach(([x,z],i)=>{
     const e=Math.hypot(x-u,z-v)
     if(e<d&&(e<5||(u-x)*(U-u)+(v-z)*(V-v)>0)&&h(u,v)<=h(x,z)+3){d=e;j=i}
    })
    if(j>0)exits.push({q,j})
   }
   links.set(p,exits)
  }
  // Compare complete routes. Never count either direction of a leg twice.
  let pick={L:0}
  const path=[]
  function visit(p,L){
   if(path.some(([q])=>p.id===q.id&&p.start===q.start))return
   // A second branch through a junction already visited forms a loop.
   if(path.length){
    const visited=new Set()
    for(const [q,n] of path)for(let i=0;i<n;i++)visited.add(String(q.points[i]))
    const [last,n]=path.at(-1)
    if(p.points.some((point,i)=>visited.has(String(point))&&(i||String(point)!==String(last.points[n-1]))))return
   }
   const total=L+span(p.points)
   if(total>pick.L)pick={L:total,legs:[...path,[p,p.points.length]]}
   for(const {q,j} of links.get(p)){
    path.push([p,j+1])
    visit(q,L+span(p.points,0,j))
    path.pop()
   }
  }
  for(const p of legs)visit(p,0)
  if(pick.L<300)continue
  const points=pick.legs.flatMap(([p,n])=>p.points.slice(0,n)).filter(([x,z],i,all)=>!i||Math.hypot(x-all[i-1][0],z-all[i-1][1])>.5)
  // Where pieces differ, the hardest grade over a fair share of the way counts.
  const share=[0,0,0,0];for(const [p,n] of pick.legs)share[p.level]+=span(p.points,0,n-1)
  const level=share.findLastIndex(L=>L>pick.L*.25),width=Math.min(...pick.legs.map(([p])=>p.width))
  out.push({id:pick.legs[0][0].id,members:parts.map(p=>p.id),name:label,level,width,points,...onward(points,new Set(pick.legs.map(([p])=>p.id)),label),length:pick.L,drop:h(...points[0])-h(...points.at(-1))})
 }
 return out.filter(r=>r.drop>25).sort((a,b)=>a.name.localeCompare(b.name,'fr'))
}
// The directory preserves named variants. A single downhill link can
// connect several of those variants, each with a separate map view.
// Lift paths have a numeric 'descent' length, never a playable piste.
export function skiTrack(selection,tracks){
 if(!selection?.parts)return
 if(selection.park||selection.mountain)return selection
 return tracks.find(d=>selection.parts.some(p=>d.members.includes(p[0])))
}
// Marker poles, snow guns and safety nets along the edges. Pistes meet, cross
// and bend back, so whatever would stand on groomed snow is left out.
export function margins(runs){
 const cells=new Map(),key=(x,z)=>Math.floor(x/40)*4096+Math.floor(z/40)
 for(const [,,,width,c,profile] of runs)for(let i=1;i<c.length;i++){
  const [x,z]=c[i-1],[X,Z]=c[i],n=Math.max(1,Math.ceil(Math.hypot(X-x,Z-z)/3))
  for(let k=0;k<=n;k++){const u=lerp(x,X,k/n),v=lerp(z,Z,k/n),j=key(u,v);if(!cells.has(j))cells.set(j,[]);cells.get(j).push(u,v,profile?lerp(profile[i-1],profile[i],k/n):width)}
 }
 const free=(x,z,share)=>{
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
   const near=cells.get(key(x+40*a,z+40*b))||[]
   for(let i=0;i<near.length;i+=3)if(Math.hypot(near[i]-x,near[i+1]-z)<near[i+2]*share)return false
  }
  return true
 }
 const poles=[],guns=[],nets=[]
 for(const [id,,level,halfWidth,c,profile] of runs){
  let along=18
  for(let j=1;j<c.length;j++){
   const [x,z]=c[j-1],[X,Z]=c[j],L=Math.hypot(X-x,Z-z)
   if(L<.01)continue
   const dx=(X-x)/L,dz=(Z-z)/L,yaw=Math.atan2(dx,dz)
   for(;along<L;along+=52)for(const dir of [-1,1]){
    const width=profile?lerp(profile[j-1],profile[j],along/L):halfWidth
    const a=x+dx*along+dir*width*dz,b=z+dz*along-dir*width*dx
    // Mark the outside of tight bends on narrow traverses. The inside
    // bank is crossed by the smooth skier line as it rounds the corner.
    const inside=width<7&&[-1,1].some(sign=>{
     let d=sign<0?along:L-along
     for(let k=sign<0?j-1:j;d<23&&c[k+sign];k+=sign){
      const [u,v]=c[k],[U,V]=c[k+sign],l=Math.hypot(U-u,V-v)
      const t=Math.min(1,(23-d)/(l||1))
      if(dir*((lerp(u,U,t)-x)*dz-(lerp(v,V,t)-z)*dx)>width*.5)return true
      d+=l
     }
     return false
    })
    if(!inside&&!insideFinish(a,b)&&free(a,b,.9))poles.push({x:a,z:b,yaw,level})
    if(dir!==((j+id)%2?1:-1))continue
    if((id+j)%11===2&&width>=8&&free(a+dir*2*dz,b-dir*2*dx,1))guns.push({x:a+dir*2*dz,z:b-dir*2*dx,yaw:yaw-dir*1.2})
    if((id+j)%6===1&&level>0&&width>=7){
     const posts=[-2,-1,0,1,2].map(k=>[a+k*4*dx+dir*dz,b+k*4*dz-dir*dx])
     if([0,1,2,3,4,5,6,7,8].every(k=>{const [u,v]=posts[k>>1],[U,V]=posts[k+1>>1];return free((u+U)/2,(v+V)/2,1)}))nets.push({yaw,posts})
    }
   }
   along-=L
  }
 }
 return {poles,guns,nets}
}
// The same height query as for trees and houses, with the piste edges added.
export function fenced(above,{poles,guns,nets,rails=[]},h){
 const cells=new Map(),key=(x,z)=>Math.floor(x/30)*4096+Math.floor(z/30)
 const add=(x,z,r,tall,feature)=>{const j=key(x,z);if(!cells.has(j))cells.set(j,[]);cells.get(j).push([x,z,r,h(x,z)+tall,feature])}
 for(const {x,z,feature} of poles)add(x,z,feature?.4:.2,feature?1:2.1,feature)
 for(const {x,z} of guns)add(x,z,1.1,2.9)
 for(const {posts} of nets)for(let i=1;i<posts.length;i++)for(let k=i>1?1:0;k<=4;k++)add(lerp(posts[i-1][0],posts[i][0],k/4),lerp(posts[i-1][1],posts[i][1],k/4),.5,1.7)
 const query=(x,z,r,ignore)=>{
  let top=above(x,z,r)
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const [u,v,s,y,feature] of cells.get(key(x+30*a,z+30*b))||[])if(y>top&&(!ignore||feature!==ignore)&&Math.hypot(u-x,v-z)<r+s)top=y
  return top
 }
 query.rails=rails
 return query
}
// Ground that the lift stations take up: x, z and radius at both ends of a lift.
export const terminals=paths=>paths.filter(l=>!l.belt).flatMap(l=>[0,-1].map(k=>[l.pts.at(k)[0],l.pts.at(k)[2],l.tri?34:l.big?30:l.gondola?25:l.seat?16:l.rail?8:5,l.pts.at(k)[1]<=l.pts.at(-1-k)[1]]))
// Plan only actual encounters. The filmed line stays on its checked trajectory.
// Other skiers give way over two seconds, even after a seek or a speed change.
function overtake(sx,sz,crowd,clock,blocked){
 const N=sx.length,all=Array.from({length:N},()=>[]),yields=[],spot={}
 for(let j=0;j<crowd.length;j++){
  const s=crowd[j],meet=[]
  if(!sx.some((x,i)=>i%20===0&&(x-s.x)**2+(sz[i]-s.z)**2<(s.size+65)**2))continue
  for(let i=0;i<N;i+=5){
   s.at(clock+i/10,spot)
   if((spot.x-sx[i])**2+(spot.z-sz[i])**2>45**2&&spot.t+.7<s.duration)continue
   for(let k=i;k<Math.min(N,i+5);k++){
    const {x,z,cover}=s.at(clock+k/10,spot)
    if(!cover)continue
    all[k].push([x,z,j])
    if((x-sx[k])**2+(z-sz[k])**2>3**2)continue
    const last=meet.at(-1)
    if(last&&k-last.b<=40)last.b=k
    else meet.push({a:k,b:k})
   }
  }
  for(const {a,b} of meet){
   const points=[]
   for(let i=Math.max(0,a-20);i<=Math.min(N-1,b+20);i++){
    const {x,z,cover}=s.at(clock+i/10,spot)
    if(cover)points.push({x,z,dx:x-sx[i],dz:z-sz[i],w:S(i,a-20,a)*(1-S(i,b,b+20))})
   }
   let best=Infinity,move
   for(let k=0;k<16;k++){
    const u=Math.cos(k*Math.PI/8),v=Math.sin(k*Math.PI/8)
    // Solve the separation along each possible direction for the whole pass.
    let r=0
    for(const {dx,dz,w} of points){
     const d=2.65**2-(dx*v-dz*u)**2
     if(d>0&&w>0)r=Math.max(r,(Math.sqrt(d)-dx*u-dz*v)/w)
    }
    if(r>=best||r>7)continue
    const x=r*u,z=r*v
    let cost=r
    for(let i=0;i<points.length;i+=3){
     const p=points[i]
     if(blocked(p.x+x*p.w,p.z+z*p.w))cost+=2
    }
    if(cost<best){best=cost;move={j,from:clock+a/10,to:clock+b/10,x,z}}
   }
   if(move)yields.push(move)
  }
 }
 return {clock,yields,all}
}
// How far skier j has stepped aside at this moment.
export function aside(film,j,time,out=[0,0]){
 for(const y of film.yields)if(y.j===j){
  const k=S(time,y.from-2,y.from)*(1-S(time,y.to,y.to+2))
  out[0]+=y.x*k;out[1]+=y.z*k
 }
 return out
}
function pisteLine(run,h,above,stations,style,wall){
 const line=[],step=1,course=[...run.points,...run.tail||[]]
 if(run.tail?.length)run={...run,width:Math.min(run.width,run.narrow)}
 let left=0
 for(let i=1;i<course.length;i++){
  const [x,z]=course[i-1],[X,Z]=course[i],L=Math.hypot(X-x,Z-z)
  let d=left;for(;d<L;d+=step)line.push([lerp(x,X,d/L),lerp(z,Z,d/L)])
  left=d-L
 }
 // Begin and end on open snow. The follower stands behind the skier, so the
 // start also leaves room for the camera outside the lift station.
 const indoors=(x,z,room)=>above(x,z,2.4)>h(x,z)+1||stations.some(([X,Z,r])=>Math.hypot(x-X,z-Z)<r+room)
 for(const start of [true,false]){
  const far=Math.min(150,line.length*.3|0),k=line.slice(0,far).findLastIndex(([x,z],i)=>{
   if(indoors(x,z,start?4:1))return true
   if(!start)return false
   const [u,w]=line[Math.min(line.length-1,i+14)],l=Math.hypot(u-x,w-z)||1
   return indoors(x-(u-x)/l*11,z-(w-z)/l*11,2)
  })
  if(k>=0)line.splice(0,k+3)
  line.reverse()
 }
 // A racing line: corners are cut, but never further out than the groomed snow.
 let X=ease(line.map(p=>p[0]),14),Z=ease(line.map(p=>p[1]),14)
 const wide=[ease(X,46),ease(Z,46)],keep=ease(X.map((x,i)=>Math.min(1,run.width*.5/Math.max(.01,Math.hypot(wide[0][i]-x,wide[1][i]-Z[i])))),20).map((k,i,all)=>k*S(all.length-1-i,4,60))
 X=X.map((x,i)=>lerp(x,wide[0][i],keep[i]));Z=Z.map((z,i)=>lerp(z,wide[1][i],keep[i]))
 const n=X.length,at=(a,s)=>{const i=clamp(s,0,n-1.001),k=i|0;return lerp(a[k],a[k+1],i-k)}
 // Pass beside a tree, tower, house or station that stands on the mapped line,
 // and beside nets, snow guns and marker poles.
 const pass=(X,Z,near)=>{
  const aside=X.map((x,i)=>{
   const a=Math.max(0,i-3),b=Math.min(n-1,i+3),dx=X[b]-X[a],dz=Z[b]-Z[a],l=Math.hypot(dx,dz)||1
   for(let o=0;o<=18;o+=1.5)for(const s of [1,-1]){
    const u=x+s*o*dz/l,v=Z[i]-s*o*dx/l
    if(above(u,v,near)<h(u,v)+1&&!wall?.(u,v,near)&&!stations.some(([p,q,r])=>Math.hypot(u-p,v-q)<r*.62))return [s*o*dz/l,-s*o*dx/l]
   }
   return [0,0]
  })
  if(!aside.some(([a,b])=>a||b))return [X,Z]
  const [ox,oz]=[0,1].map(k=>{
   const v=aside.map(p=>p[k]),wide=v.map((_,i)=>{let m=0;for(let j=Math.max(0,i-14);j<Math.min(n,i+15);j++)if(Math.abs(v[j])>Math.abs(m))m=v[j];return m})
   return ease(wide,14)
  })
  return [X.map((x,i)=>x+ox[i]),Z.map((z,i)=>z+oz[i])]
 }
 ;[X,Z]=pass(X,Z,1.9)
 const bed=X.map((x,i)=>h(x,Z[i])),ground=ease(bed,8)
 const grade=ease(ground.map((_,i)=>{const a=Math.max(0,i-9),b=Math.min(n-1,i+9);return (ground[a]-ground[b])/(b-a)}),12)
 // Few, long, sweeping turns that use the width of the piste, straight on
 // flat paths and narrower wherever a tree, tower or house stands beside the track.
 const wave=style==='jibber'?112:style==='racer'?196:[130,150,175,180][run.level],room=clamp((run.width-3)*.78,.8,9)
 const free=X.map((x,i)=>{
  if(i%4)return null
  for(const r of [room+2.2,room*.55+1.8])if(above(x,Z[i],r)<ground[i]+1)return r===room+2.2?1:.55
  return .12
 })
 for(let i=0;i<n;i++)free[i]??=free[i-i%4]
 const narrow=free.map((_,i)=>Math.min(...free.slice(Math.max(0,i-12),i+13)))
 const swing=ease(grade.map((g,i)=>room*S(g,.035,.17)*narrow[i]*S(Math.min(i,n-1-i),10,90)),24)
 let px=[],pz=[]
 for(let i=0;i<n;i++){
  const a=Math.max(0,i-2),b=Math.min(n-1,i+2),dx=X[b]-X[a],dz=Z[b]-Z[a],l=Math.hypot(dx,dz)||1,o=swing[i]*Math.sin(i/wave*Math.PI*2)
  px.push(X[i]+o*dz/l);pz.push(Z[i]-o*dx/l)
 }
 // The turns themselves may have swung back towards something.
 [px,pz]=pass(px,pz,1.1)
 // Round off the small loops that this leaves in the tightest switchbacks,
 // smoothing over real metres instead of over points.
 for(let k=0;k<2;k++){
  const far=[0];for(let i=1;i<n;i++)far.push(far[i-1]+Math.hypot(px[i]-px[i-1],pz[i]-pz[i-1]))
  const ex=[],ez=[];for(let d=0,i=0;d<=far[n-1];d++){while(i<n-2&&far[i+1]<d)i++;const f=(d-far[i])/Math.max(.001,far[i+1]-far[i]);ex.push(lerp(px[i],px[i+1],f));ez.push(lerp(pz[i],pz[i+1],f))}
  const qx=ease(ex,7),qz=ease(ez,7),get=(a,d)=>{const i=Math.min(a.length-2,d|0);return lerp(a[i],a[i+1],d-i)}
  px=far.map(d=>get(qx,d));pz=far.map(d=>get(qz,d))
 }
 // Metres a second along the line. Everyone starts and stops standing.
 // Hairpins are taken gently.
 const bend=X.map((_,i)=>{
  const a=Math.max(0,i-9),b=Math.min(n-1,i+9),u=Math.atan2(X[i]-X[a],Z[i]-Z[a]),v=Math.atan2(X[b]-X[i],Z[b]-Z[i])
  return i===a||i===b?0:Math.abs(Math.atan2(Math.sin(v-u),Math.cos(v-u)))/9
 })
 // Check speed before compressions as well as bends. Average the
 // change in pitch over ten metres to ignore individual snow ripples.
 const compression=bed.map((y,i)=>i<5||i+5>=n?0:Math.max(0,(bed[i-5]+bed[i+5]-2*y)/25))
 const speed=ease(grade.map((g,i)=>{
  const a=Math.max(0,i-12),b=i+30
  const corner=Math.max(.004,...bend.slice(a,b))
  const hollow=Math.max(.004,...compression.slice(a,b))
  return Math.min(clamp(9+52*g,i>n-90?11.5:8,28),
   Math.max(i>n-45?8:5.5,Math.sqrt(8.5/corner)),Math.sqrt(12/hollow))
 }),30).map((v,i)=>Math.min(v*(run.park?1:1-.2*day.cm/45),1.2+Math.sqrt(6*i),i>n-45?14:99))
 // The last metres are one hard stop turn, at more than half a g.
 const brake=s=>Math.max(.5,Math.sqrt(12*Math.max(0,n-2-s)))
 // Smoothing draws the points of a hairpin together, so count real metres.
 const metres=[0];for(let i=1;i<n;i++)metres.push(metres[i-1]+Math.hypot(px[i]-px[i-1],pz[i]-pz[i-1]))
 const dist=[0]
 for(let gone=0,i=0;dist.at(-1)<n-1.5&&dist.length<9000;){
  gone+=Math.min(at(speed,dist.at(-1)),brake(dist.at(-1)))*.1
  while(i<n-2&&metres[i+1]<gone)i++
  dist.push(Math.min(n-1,i+(gone-metres[i])/Math.max(.01,metres[i+1]-metres[i])))
 }
 const pace=dist.map(s=>Math.min(at(speed,s),brake(s))),skids=Math.max(0,pace.findIndex((v,i)=>i>30&&v<at(speed,dist[i])-.01))
 return {dist,pace,skids,X,Z,px,pz,speed}
}

// Camera frames, ten a second: eye, target, roll, and the skier's place,
// heading, lean, tuck and how hard the skis skid in the stop turn.
export function descend(run,h,above,view,stations=[],crowd=[],now=0,{lane,snow=h,trees,wall,style=riderStyle(run,.5)}={}){
 // Leave room for branches beyond the mapped trunks and for stations.
 const blocked=(x,z,r,ignore)=>stations.some(([a,b,size])=>Math.hypot(x-a,z-b)<size+r)?
  Infinity:Math.max(above(x,z,r,ignore),trees?.(x,z,3.8)??-Infinity)
 const line=run.mountain?mountainLine(run,snow,above,Math.random,lane,blocked):pisteLine(run,h,above,stations,style,wall)
 let skids=line.skids
 const {dist,pace,X,Z,px,pz,speed}=line,n=X.length,brisk=S(pace[skids],4,8)
 const at=(a,s)=>{const i=clamp(s,0,n-1.001),k=i|0;return lerp(a[k],a[k+1],i-k)}
 // Then a moment to stand while the snow settles.
 for(let k=0;k<26;k++){dist.push(dist.at(-1));pace.push(0)}
 const get=(a,off=0)=>dist.map(s=>at(a,s+off))
 let sx=ease(get(px),2),sz=ease(get(pz),2)
 const jumps=line.jumps??(lane&&style!=='racer'?trailAirs(sx,sz,skids,snow,blocked,lane,Math.random,above.rails,style):[])
 if(run.mountain)for(const jump of jumps){
  const n=Math.round(jump.time*10)
  const extra=run.competition?0:3
  for(let i=n-extra;i<=n+Math.ceil(jump.duration*10)+extra;i++){
   const r=(i-n)*jump.speed*.1
   sx[i]=jump.x+r*Math.sin(jump.yaw);sz[i]=jump.z+r*Math.cos(jump.yaw)
  }
 }
 // Keep the numbered highlights and their camera moves stable.
 // Both views and the skier use the complete flight schedule.
 const flights=run.mountain?cliffJumps(sx,sz,skids,jumps,snow,blocked,lane):jumps
 if(run.mountain)skids+=checkSpeed(flights,sx,sz,dist,pace)
 let highlights=jumps
 if(run.id==='pourrie-ridge'){
  ridgeTurn(flights,sx,sz)
  // The roll above the finish moves slightly with snow and approach.
  const roll=flights.find(j=>j.steep&&Math.hypot(j.x+806,j.z+6742)<10&&j.duration>=1.15)
  if(roll){
   Object.assign(roll,{trick:'360',withGrab:true})
   highlights=[...jumps,roll].sort((a,b)=>a.time-b.time)
  }
 }
 // Stretch one second of runout across the moving fall. Both cameras,
 // chapter times and the next takeoff follow the same resampled path.
 const falls=[]
 for(const j of flights){
  const tumble=dropTumble(j)
  if(!tumble)continue
  const touch=j.time+j.duration,start=Math.ceil(touch*10)
  falls.push({...tumble,touch})
  for(const a of [sx,sz,dist,pace]){
   const frames=[]
   for(let k=1;k<18;k++){
    const u=k/18,d=k-8*u*u*(3-2*u),i=start+Math.floor(d)
    frames.push(lerp(a[i],a[i+1],d%1))
   }
   a.splice(start+1,9,...frames)
  }
  for(const p of flights)if(p.time>touch)p.time+=.8
  skids+=8
 }
 const N=dist.length
 const crash=t=>{
  const fall=falls.find(f=>t>=f.touch&&t<f.touch+f.duration)
  return fall?{...fall,time:t-fall.touch}:null
 }
 const air=t=>crash(t)?null:trailPose(flights,t)
 // Cache only the map sample. The snow preset can change during playback.
 for(const j of flights)if(!j.rail&&j.baseGrooming==null)sampleLanding(j,lane)
 const slaps=()=>flights.filter(backslap).map(j=>j.time+j.duration)
 const poses=flights.length?sx.map((_,i)=>air(i/10)):[]
 // Reserve any public piste that crosses the finish corral for the
 // whole heat. This also keeps passers from popping out at a fence.
 const reserved=new Set()
 if(run.competition){
  const [x,z]=run.competition.finish
  for(const s of crowd){
   if(Math.hypot(s.x-x,s.z-z)>s.size+48)continue
   const {samples}=s.path
   for(let j=0;j<samples.length;j+=6){
    if((samples[j]-x)**2+(samples[j+1]-z)**2<48**2){reserved.add(s);break}
   }
  }
 }
 const traffic=overtake(sx,sz,crowd,now,(x,z)=>above(x,z,1.1)>h(x,z)+1)
 let yaw=sx.map((x,i)=>{const a=Math.max(0,i-1),b=Math.min(N-1,i+1);return Math.hypot(sx[b]-sx[a],sz[b]-sz[a])<.06?null:Math.atan2(sx[b]-sx[a],sz[b]-sz[a])})
 for(let i=1;i<N;i++)yaw[i]??=yaw[i-1]
 for(let i=1;i<N;i++)yaw[i]=yaw[i-1]+Math.atan2(Math.sin(yaw[i]-yaw[i-1]),Math.cos(yaw[i]-yaw[i-1]))
 yaw=ease(yaw,3)
 // Lean against the pull of the turn, positive to the right.
 const pull=ease(yaw.map((_,i)=>{
  const a=Math.max(0,i-1),b=Math.min(N-1,i+1);return -(yaw[b]-yaw[a])/((b-a)*.1)*Math.hypot(sx[b]-sx[a],sz[b]-sz[a])/((b-a)*.1)/9.81
 }),4)
 let lean=pull.map((v,i)=>clamp(Math.atan(v)*1.05,-.78,.78)*(1-(poses[i]?.ready||0)))
 // Skis across, edges in, weight away from the way they slide. Someone too
 // slow for that simply glides to a halt.
 // Turn the skis and both views towards the refuge on the final apron.
 const lognan=run.id==='italian-bowl'
 const arrival=i=>lognan?S(i,skids-25,N-15):0
 const faceHut=(a,i)=>{
  const d=Math.atan2(6253.5-sx[i],-8907.1-sz[i])-a
  return a+arrival(i)*Math.atan2(Math.sin(d),Math.cos(d))
 }
 const across=lognan||lean[Math.max(0,skids-12)]>0?-1:1,skid=yaw.map((_,i)=>brisk*S(i,skids-4,skids+3))
 yaw=yaw.map((a,i)=>a+across*1.45*skid[i])
 lean=lean.map((a,i)=>lerp(a,-across*.62*S(pace[i],.3,4.5),skid[i]))
 // Keep looking down the line as the skis pivot. Only the finish
 // stop brings the helmet around with them.
 const travel=yaw.map((a,i)=>a-across*1.45*skid[i])
 const stopSkid=run.mountain?skid.slice():skid
 const slip=run.mountain?new Float32Array(N):null
 if(run.mountain){
  // Natural drops carry an explicit check from the flight solver. For
  // scripted tricks, test carrying the approach speed into the landing.
  function needsCheck(jump,approach,end){
   if(!jumps.includes(jump))return false
   const speed=Math.max(...pace.slice(approach,end))
   if(speed<=jump.speed+1.3)return false
   const arc=launch(jump.x,jump.z,jump.yaw,speed,snow,blocked,0,null,jump.pop,true,Infinity)
   if(arc)sampleLanding(arc,lane)
   return !arc||!!dropTumble(arc)
  }
  let landed=0
  for(const jump of [...flights,null]){
   const start=landed,end=jump?Math.round(jump.time*10):skids-5
   if(jump)landed=Math.ceil((jump.time+jump.duration)*10)
   const approach=Math.max(start,end-25)
   const check=jump?.extra?Math.min(.85,.34+.1*jump.extra):0
   const hard=jump&&!check&&needsCheck(jump,approach,end)
   let side=0
   for(let i=start+1;i<end-1;i++){
    // Centre a shallow tail drift on the turn. Grade and loose snow
    // can slow the skier without any extra edge pressure.
    const p=Math.max(start,i-7),q=Math.min(end,i+7),dt=(q-p)*.1
    const drag=powderDrag(pace[i],0,.5)
    const rise=Math.max(0,snow(sx[q],sz[q])-snow(sx[p],sz[p]))
    const scrub=(pace[p]-pace[q]-9.81*rise/Math.max(4,pace[i]))/dt-drag
    const drift=.18*S(scrub,.15,2.7)
    const a=Math.max(start,i-8),b=Math.min(end,i+2)
    const loss=pace[a]-pace[b]-drag*(b-a)*.1
    const brake=hard ? .85*S(loss,1.3,4)*S(i,approach,approach+4):check*S(i,end-12,end-6)
    const load=Math.max(drift,brake)*S(i,start+1,start+6)*(1-S(i,end-6,end-1))
    if(!load){side=0;continue}
    side||=travel[q]>travel[p]?1:-1
    skid[i]=load
    slip[i]=brakeSlip(side*load,pace[i])
    yaw[i]+=slip[i]
    lean[i]=lerp(lean[i],-.57*side,load)
   }
  }
 }
 // On the straights, a racer folds into a tuck.
 const tuck=ease(dist.map((s,i)=>(1-S(i,skids-22,skids-10))*(style==='racer'?S(at(speed,s),8,14)*(1-S(Math.abs(lean[i]),.32,.68)):
   (run.competition?.skier.tuck??(style==='jibber'?.12:style==='mountain'?.18:.65))*S(at(speed,s),13,18)*(1-S(Math.abs(lean[i]),.24,.5)))),9)
 // Both cameras use the exact same turns, traffic decisions and clock.
 // Only compute the second camera if the skier switches perspective.
 // The hips cross the skis on gentle bends even when the head stays
 // nearly level. Keep the camera bank and the mapped trajectory unchanged.
 const bank=lean.map((a,i)=>a+.15*Math.tanh(9*a)*(1-S(Math.abs(a),.18,.55))*(1-skid[i])*S(pace[i],2,10))
 const feet=ease(sx.map((x,i)=>{
  const pose=poses[i]
  return pose?.y??(pose?snow(x,sz[i]):h(x,sz[i]))
 }),2)
 // Absorb a hollow, extend over a crest. Sample in film time so scrubbing,
 // replay speed and both cameras all give the same leg compression.
 const compression=ease(feet.map((y,i)=>{
  const change=feet[Math.max(0,i-4)]+feet[Math.min(N-1,i+4)]-2*y
  return Math.tanh(change*2)*S(pace[i],3,10)*(1-skid[i])
 }),3)
 const flex=(i,f)=>lerp(compression[i],compression[Math.min(N-1,i+1)],f)
 const cameras={}
 function cameraFor(mode){
  return cameras[mode]??=mode==='ski'?helmet():chase()
 }
 const course=t=>({xs:sx,zs:sz,index:Math.round(t*10)})
 const finish=film=>Object.assign(film,{reserved,cameraFor,course,view,flex,slip,air,crash,jumps,flights,slaps,style,destination:lognan?'Chalet Refuge de Lognan':null,mountain:run.mountain,competition:run.competition,park:run.park,stop:skids/10,brisk,clock:traffic.clock,yields:traffic.yields,
  // When the ride moves on to the next piste, in seconds.
  next:run.park||run.mountain?trickChapters(highlights):(run.next||[]).map(({name,from:[x,z]})=>{let best=0,d=1e9;sx.forEach((u,i)=>{const e=Math.hypot(u-x,sz[i]-z);if(e<d){d=e;best=i}});return [best/10,name]})})
 return finish(cameraFor(view))
 function helmet(){
  // Eyes on the way ahead: mostly down the piste, partly into the turn.
  const look=dist.map((s,i)=>12+1.25*at(speed,s))
  let gaze=dist.map((s,i)=>{
   const t=Math.min(s+look[i],n-1),e=s+look[i]-t,k=n-1,j=Math.max(0,k-12),l=Math.hypot(X[k]-X[j],Z[k]-Z[j])||1
   return Math.atan2(at(X,t)+e*(X[k]-X[j])/l-sx[i],at(Z,t)+e*(Z[k]-Z[j])/l-sz[i])
  })
  for(let i=1;i<N;i++)gaze[i]=gaze[i-1]+Math.atan2(Math.sin(gaze[i]-gaze[i-1]),Math.cos(gaze[i]-gaze[i-1]))
  gaze=ease(gaze.map((g,i)=>g+.42*Math.atan2(Math.sin(travel[i]-g),Math.cos(travel[i]-g))),13)
  // In the stop turn the head comes partly round with the skis and glances down
  // at them, the knees give, and all of it eases off as the speed runs out.
  const slow=(a,k)=>{for(let i=1;i<N;i++)a[i]=Math.max(a[i],a[i-1]*k);return a}
  const brace=ease(slow(skid.map((k,i)=>k*S(pace[i],.4,5)),.87),3),round=ease(slow(stopSkid.map((k,i)=>k*(.2+.55*S(pace[i],.2,4))),.94),4)
  // Sharp dips are ridden out, so the snow never comes up to the chin.
  const low=feet.map((v,i)=>v+1.7-(poses[i]?.compression||0)-.3*tuck[i]*(1-(poses[i]?.ready||0))-.2*S(Math.abs(lean[i]),.2,.8)-(.2-.013*Math.sin(i*2.6))*brace[i]),lift=low.map((v,i)=>Math.max(0,h(sx[i]-.25*Math.sin(yaw[i]),sz[i]-.25*Math.cos(yaw[i]))+1.08-v))
  const raise=ease(lift.map((_,i)=>Math.max(...lift.slice(Math.max(0,i-3),i+4))),3),eye=low.map((v,i)=>v+raise[i])
  const dip=ease(gaze.map((g,i)=>clamp(Math.atan2(h(sx[i]+look[i]*Math.sin(g),sz[i]+look[i]*Math.cos(g))+.9-eye[i],look[i]),-.75,.3)),9)
  return sx.map((x,i)=>{
   const g=faceHut(gaze[i]+across*round[i],i),e=lerp(dip[i]-.1-.4*brace[i],.26,arrival(i))
   // The eyes are a little behind the middle of the skis.
   const ex=x-.25*Math.sin(yaw[i]),ez=sz[i]-.25*Math.cos(yaw[i])
   return [ex,eye[i],ez,ex+25*Math.sin(g)*Math.cos(e),eye[i]+25*Math.sin(e),ez+25*Math.cos(g)*Math.cos(e),-lean[i]*lerp(.36,.3,skid[i]),x,sz[i],yaw[i],bank[i],tuck[i],skid[i]*S(pace[i],1,4)]
  })
 }
 function chase(){
  // The follower stays behind and above. Its bearing turns more slowly than
  // the piste, so it swings wide round a hairpin instead of spinning.
  // It sinks for the stop turn, to see the snow fly against the background.
  const back=run.park?6.6:run.mountain?8.35:10.5
  let way=dist.map(s=>{const a=clamp(s-9,0,n-1),b=clamp(s+9,0,n-1);return Math.atan2(at(X,b)-at(X,a),at(Z,b)-at(Z,a))})
  for(let i=1;i<N;i++)way[i]=way[i-1]+Math.atan2(Math.sin(way[i]-way[i-1]),Math.cos(way[i]-way[i-1]))
  way=ease(way,24)
  if(run.park)way=way.map(a=>a+.28)
  // Cross to the opposite side for the grab and the ridge's eagle.
  // Keep the skier against the snowy apron, clear of the rock rib.
  const orbit=(i,t,d)=>S(i/10,t-3,t+.6)*(1-S(i/10,t+d,t+d+3))
  const close=run.competition&&jumps.find(j=>j.withGrab)
  const double=run.competition&&jumps.find(j=>j.trick==='720')
  if(run.mountain)for(const jump of jumps){
   const reverse=jump===close||run.id==='pourrie-ridge'&&jump.trick==='spread eagle'
   const angle=reverse?-.62:jump===double?1.24:.88
   way=way.map((a,i)=>a+angle*orbit(i,jump.time,jump.duration))
  }
  if(lognan)way=way.map(faceHut)
  const trail=i=>back+3.45*arrival(i)-(close?2*orbit(i,close.time,close.duration):0)+(run.competition?5.15*S(i,skids-75,skids-15)-1.4*S(i,35,54)*(1-S(i,140,183)):0)
  const mx=ease(get(X),12),mz=ease(get(Z),12),cx=mx.map((x,i)=>x-trail(i)*Math.sin(way[i])),cz=mz.map((z,i)=>z-trail(i)*Math.cos(way[i]))
  // The skier may clear a terminal while the following lens cuts inside
  // the bend at cable height. Ease the lens to the outside of its closest
  // approach before checking sightlines and ground clearance.
  for(const [x,z,r] of stations){
   let j=-1,best=(.45*r)**2
   for(let i=0;i<N;i++){
    const dx=cx[i]-x
    if(dx*dx>=best)continue
    const d=dx*dx+(cz[i]-z)**2
    if(d<best){best=d;j=i}
   }
   if(j<0)continue
   const a=Math.max(0,j-1),b=Math.min(N-1,j+1)
   const normal=Math.atan2(cz[b]-cz[a],cx[b]-cx[a])
   const X=Math.sin(normal),Z=-Math.cos(normal)
   const side=X*(cx[j]-x)+Z*(cz[j]-z),offset=Math.sign(side||1)*r*.62-side
   for(let i=Math.max(0,j-16);i<=Math.min(N-1,j+16);i++){
    const k=offset*(1-S(Math.abs(i-j),3,16))
    cx[i]+=k*X;cz[i]+=k*Z
   }
  }
  const tx=ease(sx,9),tz=ease(sz,9),ty=ease(feet.map(v=>v+(run.park?.95:1.15)),run.park||run.mountain?3:7),low=yaw.map((_,i)=>brisk*S(i,skids-26,skids+2)),base=ease(feet.map(v=>v+(run.park?2.65:3.9)),12).map((v,i)=>v-(run.competition?.7:2.3)*low[i])
  if(lognan)for(let i=0;i<N;i++){
   ty[i]+=2.27*arrival(i)
   base[i]+=1.92*arrival(i)
  }
  // For a double rotation swing below the skier so the arc clears the
  // skyline. Solve terrain and sightline clearance after this dip.
  if(double){
   const {time:t,duration:d}=double
   for(let i=0;i<base.length;i++)base[i]-=6.6*S(i/10,t-1.42,t+.75)*(1-S(i/10,t+d-.74,t+d+1.6))
  }
  const need=base.map((v,i)=>{
   let up=Math.max(0,h(cx[i],cz[i])+2.5-.9*low[i]-v,above(cx[i],cz[i],2.6)+1.8-v)
   // Well over the heads of those just overtaken.
   for(const [x,z] of traffic.all?.[i]||[])if(Math.hypot(x-cx[i],z-cz[i])<4.5)up=Math.max(up,h(x,z)+4.6-v)
   // Nothing may stand between the camera and the skier.
   for(const t of run.competition?[.2,.35,.5,.65,.8,.9]:[.3,.55,.75]){
    const x=lerp(cx[i],tx[i],t),z=lerp(cz[i],tz[i],t),y=lerp(v,ty[i],t)
    up=Math.max(up,(Math.max(h(x,z)+.7,above(x,z,.8)+.5)-y)/(1-t))
    // At a convex drop the chest can still be in sight while the lip
    // hides the skis. Check the actual boots, including airborne height.
    if(run.competition){
     const floor=h(lerp(cx[i],sx[i],t),lerp(cz[i],sz[i],t))
     up=Math.max(up,(floor+.21-lerp(v,feet[i]+.11,t))/(1-t))
    }
   }
   return Math.max(Math.min(up,26),above(cx[i],cz[i],1.2)+1.2-v)
  })
  const reach=16,raise=ease(need.map((_,i)=>Math.max(...need.slice(Math.max(0,i-reach),i+reach+1))),reach)
  return sx.map((x,i)=>[cx[i],base[i]+raise[i],cz[i],tx[i],ty[i],tz[i],0,x,sz[i],yaw[i],bank[i],tuck[i],skid[i]*S(pace[i],1,4)])
 }
}
