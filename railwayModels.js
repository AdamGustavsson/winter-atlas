import {stations} from './express.js'
import {expressPlatform} from './expressModels.js'
import {drawing,stone,snow,planks,iron,wood,granite,slate,cream,white,umber} from './architecture.js'
import {tracks,bellevueWinter} from './montenversTrack.js'
const sides=[-1,1],half=Math.PI/2
const {cos,sin,PI}=Math
const sleeper=0x594638,steel=0x919493,ballast=0x605852
const stops=[
 [[156,'CHAMONIX • MONTENVERS',1],[1432,'LES PLANARDS',-1]],
 [[680,'MOTIVON',-1],[3798,'COL DE VOZA',-1],[bellevueWinter,'BELLEVUE',-1],
  [5197,'BELLEVUE',-1],[6770,'MONT LACHAT',1],[8326,'NID D’AIGLE',1]],
 stations
]
// End the cleared bed just beyond the nose of the stopped tram. A shallow
// wind-scoured layer covers sleepers first, leaving most rail heads visible.
// Heights depend on chainage, so adjacent spans and batches share an edge.
export function snowDepth(d,lateral){
 const t=Math.max(0,Math.min(1,(d-bellevueWinter-19)/28))
 const drift=.113+.035*sin(d*.13+lateral*.87)+.023*sin(d*.38-lateral*1.6)+.018*cos(d*.052)
 return t*t*(3-2*t)*(drift+.024*lateral*lateral)
}
function platform(b,name,k){
 const {at,box,roof,sign,windowBay,door,rail}=b
 const city=name.startsWith('CHAMONIX'),big=city||name==='NID D’AIGLE'||name==='COL DE VOZA'
 const length=city?53:big?43:name==='BELLEVUE'?34:20
 at(0,.29,3.52*k,k>0?PI:0,()=>{
  box(0,-2.14,0,length,4.2,3.6,granite,stone)
  box(0,-.04,0,length,.08,3.6,white,snow)
  box(0,.02,1.46,length,.02,.17,cream)
  if(length>28)rail(9,0,-1.62,12,iron)
  if(name==='NID D’AIGLE'){
   // An open terminal beside the refuge, with an uphill retaining wall.
   box(0,-2.16,-1.78,length,6.5,.51,granite,stone)
   box(0,1.16,-1.78,length,.19,.61,white,snow)
   for(const x of [-10.5,9.55]){
    for(const s of sides)box(x+1.94*s,1.47,-1.38,.14,2.94,.14,umber)
    sign(name,x,2.42,-1.28,4.36,.74,white,iron)
    at(x,2.42,-1.48,PI,()=>sign(name,0,0,0,4.36,.74,white,iron))
    box(x,.49,-.67,4.32,.16,.71,wood,planks)
    for(const k of sides)box(x+k*1.7,.26,-.67,.17,.5,.5,iron)
   }
   return
  }
  const w=city?17:big?9.8:6.8
  if(big){
   box(-3,-.48,-3.45,w,6.38,4.5,wood,planks)
   for(const dx of [-.43,.43])windowBay(-3+w*dx,1.51,-1.2,.92,1.25,0,cream)
   for(const dx of [-1,1])windowBay(-3+w*.264*dx,1.51,-1.2,1.4,1.25,0,cream)
   door(-3,.01,-1.21)
  }else{
   box(-3,1.38,-1.58,w,2.77,.16,wood,planks)
   box(-3,.46,-.93,w-.5,.14,.56,wood)
   for(const k of sides)box(-3+2.7*k,.23,-.93,.19,.46,.54,iron)
  }
  for(const s of sides)box(-3+(w/2-.16)*s,1.42,.93,.16,2.84,.16,umber)
  roof(-3,2.85,big?-1.98:-.32,w+1,big?7.4:3.85,1.04)
  sign(name,-3,2.51,1.08,city?6.6:4.56,.62,white,0x243b49)
  for(const x of [-length*.45,length*.45]){
   box(x,1.46,-1.24,.095,2.95,.095,iron)
   box(x,2.98,-1.24,.43,.13,.43,cream)
  }
 })
}
// The Montenvers viaduct has a reverse curve. Build the arches as vertical
// ribbons in the moving track frame so the inside and outside meet exactly.
function girder(b,at,d0,d1){
 for(const s of sides)for(let i=0;i<8;i++){
  const p=d0+(d1-d0)*i/8,q=p+(d1-d0)/8,z=s*1.83
  b.beam(at(p,-.64,z),at(q,-.64,z),.32,iron,0)
  b.beam(at(p,-2.62,z),at(q,-2.62,z),.26,iron,0)
  b.beam(at(p,-.64,z),at(q,-2.62,z),.15,slate,0)
  b.beam(at(q,-.64,z),at(p,-2.62,z),.15,slate,0)
  b.beam(at(p,-.64,z),at(p,-2.62,z),.16,iron,0)
 }
}
function arch(b,at,d0,d1){
 const n=10
 function ring(i){
  const a=PI*i/n,d=(d0+d1)/2-(d1-d0-1.6)*.5*cos(a)
  return (z,h)=>at(d,h+5.25*sin(a)-6.66,z)
 }
 for(let i=0;i<n;i++){
  const p=ring(i),q=ring(i+1)
  b.quad(p(-1.92,0),q(-1.92,0),q(1.92,0),p(1.92,0),slate,stone)
  for(const s of sides){
   const z=s*1.92
   b.quad(p(z,0),q(z,0),q(z,.49),p(z,.49),0xb09d87,stone)
   b.quad(p(z,.49),q(z,.49),q(z,6-5.25*sin(PI*(i+1)/n)),p(z,6-5.25*sin(PI*i/n)),0x857867,stone)
  }
 }
 for(const d of [d0,d1]){
  const [x,y,z]=at(d,0,0)
  b.at(x,y,z,tracks[0].sample(d).a,()=>{
   b.loft(0,-21,0,2.7,5.1,0,-6.61,0,1.64,3.84,granite,stone)
   b.box(0,-6.65,0,2.02,.37,4.21,cream,stone,1)
   b.box(0,-3.6,0,1.64,6.2,3.84,granite,stone)
  })
 }
}
// Build in short local batches, sharing a cross section at every joint.
export function railSections(){
 const sections=[]
 for(const [index,{points,sample,length}] of tracks.entries()){
  const valley=index===2
  for(let start=0;start<points.length-1;start+=32){
   const end=Math.min(start+32,points.length-1),origin=points[(start+end)>>1]
   const {x,y,z}=origin
   const near=d=>d>=points[start].d&&d<points[end].d
   const draw=labels=>{
    const b=drawing(labels)
    const loc=(p,h,l)=>[p.x-x-sin(p.a)*l,p.y-y+h,p.z-z+cos(p.a)*l]
    const at=(d,h,l)=>loc(sample(d),h,l)
    for(let i=start;i<end;i++){
     const p=points[i],q=points[i+1],bridge=p.type===1,tunnel=p.type===-1
     const gallery=p.type===-2||index===1&&p.d>8072&&p.d<8172
     const snowy=index===1&&!tunnel&&!gallery&&q.d>bellevueWinter+19
     const span=(h,l,H,L,col,kind=0,lod=0)=>b.quad(loc(p,h,l),loc(q,h,l),loc(q,H,L),loc(p,H,L),col,kind,lod)
     span(0,-1.84,0,1.84,ballast)
     if(snowy){
      const cover=(point,l)=>loc(point,Math.max(.006,snowDepth(point.d,l)),l)
      for(const s of sides)for(const [a,c] of [[0,.5],[.5,1.23],[1.23,1.84]]){
       b.quad(cover(p,s*a),cover(q,s*a),cover(q,s*c),cover(p,s*c),0xe6edf5,snow)
      }
     }
     for(const s of sides){
      span(0,1.84*s,bridge?-.72:-7,1.84*s,0x7d746a,stone)
      if(!snowy)span(.045,1.3*s,.095,1.85*s,white,snow,1)
      if(bridge){
       b.beam(loc(p,1.12,1.81*s),loc(q,1.12,1.81*s),.079,iron,1)
       for(let j=0;j<3;j++){
        const d=p.d+(q.d-p.d)*j/3
        b.beam(at(d,0,1.81*s),at(d,1.12,1.81*s),.067,iron)
       }
      }
     }
     if(bridge)span(-.71,-1.84,-.71,1.84,slate)
     for(const k of valley?[-.5,.5]:[-.5,0,.5]){
      const r=k?.043:.079
      span(.18,k-r,.18,k+r,k?steel:0x88705c,0,1)
      span(.18,k-r,.057,k-r,iron,0,1)
      span(.18,k+r,.057,k+r,iron,0,2)
     }
     for(let j=0;j<7;j++){
      const d=p.d+(q.d-p.d)*(j+.5)/7
      b.quad(at(d-.091,.081,-1.06),at(d-.091,.081,1.06),at(d+.091,.081,1.06),at(d+.091,.081,-1.06),sleeper,0,2)
     }
     // Covered galleries alternate solid wall and open bays. Dark bores
     // run through unmodified terrain beyond their stone portals.
     if(tunnel||gallery){
      const k=index?-1:1
      span(5.58,-2.67,5.83,2.67,white,snow)
      span(5.24,-2.64,5.24,2.64,slate)
      for(const s of sides){
       span(5.705+.125*s,2.67*s,5.23,2.67*s,granite,stone)
       if(tunnel||k===s)span(5.24,2.32*s,-1.23,2.32*s,slate,stone)
       b.box(...loc(p,2.4,2.33*s),.53,5.98,.53,granite,stone)
      }
      if(points[i-1]?.type!==p.type||q.type!==p.type){
       const end=points[i-1]?.type!==p.type?p:q
       b.at(...loc(end,0,0),end.a,()=>{
        b.box(0,5.67,0,1.07,1.15,7,granite,stone)
        for(const s of sides)b.box(0,2.24,2.94*s,1.05,6.04,1.16,granite,stone)
       })
      }
     }
     if(valley){
      // The French valley line collects power from a side conductor.
      // Keep that conductor opposite the boarding edge at platforms.
      const k=-(stations.find(([d])=>Math.abs(p.d-d)<37)?.[2]??1)
      span(.32,k*.99,.32,k*1.14,steel,0,1)
      span(.32,k*1.09,.16,k*1.09,iron,0,1)
      for(const f of [.25,.75])b.box(...at(p.d+f*(q.d-p.d),.13,k*1.06),.16,.25,.16,slate,0,2)
      continue
     }
     if(!index&&p.d>5240)continue
     b.beam(loc(p,4.49,0),loc(q,4.49,0),.038,iron,1)
     if(!tunnel&&!gallery&&i%5===0){
      const k=index&&p.d<8306?1:-1
      b.at(...loc(p,0,0),p.a,()=>{
       b.box(0,bridge?2.54:1.52,k*(bridge?1.79:2.35),.17,bridge?6.25:8.52,.17,0x544e41,0,1)
       b.box(0,5.24,k*.96,.097,.106,3.22,iron,0,1)
       b.beam([0,4.08,(bridge?1.79:2.35)*k],[0,5.24,k*.55],.078,iron)
       b.box(0,4.88,0,.06,.77,.06,iron,0,1)
       b.box(0,5.03,0,.15,.25,.15,slate,0,2)
      })
     }
    }
    if(!index&&near(4588))girder(b,at,4588,4616)
    if(!index)for(const [lo,hi,n] of [[4561,4588,3],[4780,4932,11]]){
     const step=(hi-lo)/n
     for(let j=0;j<n;j++)if(near(lo+step*j))arch(b,at,lo+step*j,lo+step*(j+1))
    }
    for(const [d,name,k] of stops[index])if(near(d)){
     b.at(...at(d,0,0),sample(d).a,()=>valley?expressPlatform(b,name,k):platform(b,name,k))
    }
    // Snow-covered stone stair to the terrace beyond the buffer stop.
    if(index===1&&near(8326)){
     const route=[[-5306.1,2412.29,4395.1],[-5305.9,2412.81,4399.6],
      [-5300.1,2413.69,4407],[-5297.8,2414.04,4415.5],[-5295,2414.31,4420.2]]
     for(let i=1;i<route.length;i++){
      const [u,h,v]=route[i-1],[U,H,V]=route[i],len=Math.hypot(U-u,V-v)
      b.at(u-x,h-y,v-z,Math.atan2(V-v,U-u),()=>{
       const n=Math.ceil(len/1.26)
       for(let j=0;j<n;j++){
        const d=(j+.5)*len/n,r=(H-h)*j/n
        b.box(d,r-3.52,0,len/n+.18,7,2.38,granite,stone)
        b.box(d,r,0,len/n+.18,.11,2.42,white,snow,1)
        if(!(j%2))b.box(d,r+.52,1.12,.13,1.09,.13,wood,0,1)
       }
       b.beam([0,1,1.12],[len,H-h+1,1.12],.11,wood,1)
      })
     }
    }
    if(!valley)for(const d of index?[length-2]:[2,length-2])if(near(d)){
     b.at(...at(d,0,0),sample(d).a,()=>{
      b.box(0,.91,0,.29,.26,2.18,0xb12e1e)
      for(const s of sides)b.box(0,.44,s*.53,.18,.88,.18,iron)
     })
    }
    return b.geometry()
   }
   sections.push({x,y,z,draw})
  }
 }
 return sections
}

// Both car bodies ride the chord between their own bogies. +X points
// uphill on the lead car. Rotate the downhill cab to face the valley.
export function coach(labels,tram,motor){
 const b=drawing(labels),{box,loft,at,beam,face,sign}=b
 const body=tram?0x205444:0xd3291b,trim=tram?0xd4dedb:0xf4ddae
 const rim=0x20262d,light=0xe6e6df
 const side=tram?1.31:1.28
 const glassPane=250
 const pane=(x,y,z,w,h)=>{
  face(x,y,z,w+.096,h+.11,rim)
  face(x,y,z+.012,w,h,0x243b52,glassPane)
 }
 box(0,.68,0,16.32,.41,2.18,rim)
 box(0,1.98,0,16.54,2.56,side*2,body)
 loft(0,3.26,0,16.67,side*2+.06,-.02,3.55,0,16.22,2.18,tram?0xb7bfbc:0x9a9791)
 for(const s of sides){
  at(0,0,s*side,s<0?PI:0,()=>{
   face(0,1.57,.013,16.53,tram?.058:.109,trim)
   if(tram)face(0,1.48,.014,16.53,.036,trim)
   for(const k of sides){
    box(6.11*k,1.86,.02,1.47,2.29,.055,tram?0x929999:0xb4241c,0,1)
    for(const t of sides)pane(6.11*k+t*.332,2.13,.062,.5,1.31)
    box(6.11*k,.66,.05,1.48,.11,.21,slate,0,2)
    pane(7.5*k,2.37,.025,.97,1.21)
   }
   for(let j=-3;j<=3;j++)pane(j*1.48,2.36,.025,1.325,1.17)
   sign(tram?'TRAMWAY DU MONT-BLANC':'CHAMONIX   •   MONTENVERS',0,1.17,.072,4.87,.36,white,body)
  })
  // Bogie, axles and paired wheel faces.
  box(s*5.45,.53,0,2.96,.45,2.08,iron,0,1)
  for(const t of sides)for(const k of sides){
   const x=s*5.45+t*.86
   for(let j=0;j<10;j++){
    const pt=(i,r)=>[x+cos(i*PI/5)*r,.48+sin(i*PI/5)*r,k*1.08]
    b.quad(pt(j,.31),pt(j+1,.31),pt(j+1,.114),pt(j,.114),rim,0,2)
   }
   box(x,.48,k*1.084,.2,.2,.093,slate,0,2)
  }
  box(8.264,.66,s*.89,.21,.69,.79,tram?0xb53128:0x72231d)
 }
 box(-8.57,1.66,0,.68,2.41,1.91,rim)
 box(8.49,.73,0,.59,.22,.33,iron,0,1)
 at(8.28,0,0,-half,()=>{
  face(0,2.38,.01,2.49,1.54,rim)
  for(const k of sides){
   pane(k*.608,2.38,.03,1.105,1.28)
   beam([k*.17,1.76,.08],[k*.82,2.6,.08],.034,rim,2)
   for(let j=0;j<12;j++){
    const pt=(i,r)=>[k*.966+cos(i*PI/6)*r,1.35+sin(i*PI/6)*r,.051]
    b.quad(pt(j,.183),pt(j+1,.183),pt(j+1,.127),pt(j,.127),iron,0,1)
    b.quad(pt(j,.129),pt(j+1,.129),pt(0,0),pt(0,0),0xffedb5,251,1)
   }
  }
  sign(tram?'ANNE':motor?'42':'MONTENVERS',0,1.28,.071,tram?.78:motor?.52:1.41,.24,light,body)
 })
 for(const x of [-4,3]){
  box(x,3.64,0,1.53,.22,1.58,slate,0,1)
  for(let j=-3;j<=3;j++)box(x+j*.18,3.77,0,.075,.044,1.26,iron,0,2)
 }
 if(motor)for(const k of sides){
  beam([.22,3.57,k*.53],[-.96,4.04,k*.46],.064,iron,1)
  beam([-.96,4.04,k*.46],[.07,4.47,k*.28],.059,iron,1)
  box(.07,4.47,0,.086,.055,1.89,iron,0,1)
 }
 return b.geometry()
}
