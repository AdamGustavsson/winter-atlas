import * as T from 'three'
import {drawing,glass,panel,slate,iron,white,stone,zinc,snow} from './architecture.js'
import {apron,deck,plazaHeight} from './blanche.js'
const {sin,cos,PI}=Math
const sides=[-1,1],red=0xc83028,navy=0x173953,blue=0x16568e,alloy=0xc4cbd0,concrete=0xaaa79f,
 dark=0x171e26,amber=0xffb52a,green=0x14ee7a
export const tollAngle=PI/3
export function platform(labels){
 const g=drawing(labels),{box,quad,face,at,beam,sign,loft}=g
 const origin={x:-780,y:deck,z:-800}
 function paint(a,b,w,col=white){
  const [x,z]=a,[X,Z]=b
  const k=w*.5/Math.hypot(X-x,Z-z),dx=(Z-z)*k,dz=(x-X)*k
  const p=(u,v,s)=>[u+dx*s,plazaHeight(u+dx*s)-deck+.05,v+dz*s]
  quad(p(x,z,-1),p(x,z,1),p(X,Z,1),p(X,Z,-1),col,0,1)
 }
 at(780,0,800,0,()=>{
  // Split the paved polygon at the grade break. The east apron is level.
  for(const dir of sides){
   const pts=[]
   for(let i=0;i<apron.length;i++){
    const [x,z]=apron[i],[X,Z]=apron[(i+1)%apron.length]
    if((x+806)*dir>=0)pts.push(new T.Vector2(x,z))
    if((x+806)*(X+806)<0)pts.push(new T.Vector2(-806,z+(Z-z)*(-806-x)/(X-x)))
   }
   const v=pts.map(p=>[p.x,plazaHeight(p.x)-deck-.028,p.y])
   for(const [i,j,k] of T.ShapeUtils.triangulateShape(pts,[]))quad(v[i],v[j],v[k],v[k],0x59595a)
   for(let i=0;i<v.length;i++){
    const a=v[i],b=v[(i+1)%v.length]
    if(a[0]===-806&&b[0]===-806||a[0]>-745&&b[0]>-745)continue
    quad(a,b,[b[0],-19,b[2]],[a[0],-19,a[2]],concrete,stone)
    if(a[0]<-930&&b[0]<-930)continue
    beam(a,b,.48,white,1)
   }
  }
  // Five staggered islands beneath a ribbed, gently cambered roof.
  at(-781,0,-796,tollAngle,()=>{
   const arch=x=>7.42-.0029*x*x
   for(let j=-18;j<18;j++){
    const y=arch(j),Y=arch(j+1)
    quad([j,y,-7],[j+1,Y,-7],[j+1,Y,7],[j,y,7],slate,zinc)
    quad([j,y+.24,-7],[j+1,Y+.24,-7],[j+1,Y+.24,7],[j,y+.24,7],white,snow)
    if(j%3===0)box(j,y+.25,0,.082,.08,14.18,alloy,0,1)
    for(const s of sides)quad([j,y-.5,s*7],[j+1,Y-.5,s*7],[j+1,Y+.25,s*7],[j,y+.25,s*7],navy)
   }
   for(let i=0;i<=5;i++){
    const x=(i-2.5)*6.45
    box(x,.15,0,1.64,.36,17,concrete)
    box(x,.37,0,1.44,.095,16.9,white,snow,1)
    for(const s of sides){
     box(x,3.45,s*4.68,.37,6.6,.41,alloy)
     beam([x,4.7,s*4.68],[x,6.37,s*6.72],.18,alloy,1)
     box(x,.65,s*8.15,1.34,.83,.68,amber)
     for(const k of [-1,0,1])beam([x+k*.41-.13,.31,s*8.51],[x+k*.41+.14,1,s*8.51],.17,dark,1)
    }
    if(i===5)continue
    box(x,1.06,0,1.56,1.45,4.05,blue)
    box(x,2.42,0,1.5,1.34,4,0x285069,250)
    for(const s of sides)for(const k of [-1,0,1])box(x+s*.755,2.43,k*1.97,.085,1.43,.095,alloy,0,1)
    box(x,3.23,0,1.89,.32,4.38,alloy)
    box(x+.81,1.26,1.19,.25,1.38,.67,amber,0,1)
    box(x+.95,1.52,1.19,.07,.29,.45,dark,0,2)
    const lane=x+3.225,open=i!==0&&i!==4
    box(lane,5.71,6.93,2.02,1.31,.33,dark)
    box(lane,6.51,6.88,.125,.53,.14,iron,0,1)
    for(const k of sides){
     beam([lane+k*.43,open?5.76:6.11,7.13],[lane-(open?0:k*.43),5.31,7.13],.19,open?green:red,1,245)
    }
    if(open)box(lane,5.81,7.14,.16,.79,.07,green,245,1)
    box(x+.61,.89,-5.45,.42,1.7,.48,amber,0,1)
    for(let n=0;n<10;n++){
     const a=open?1.49:0,u=.44*cos(a),v=.44*sin(a)
     beam([x+.6+n*u,1.4+n*v,-5.45],[x+.6+(n+1)*u,1.4+(n+1)*v,-5.45],.116,n%2?red:white,1)
    }
    for(const k of sides)box(lane+k*1.6,6.29,0,.115,.09,8,white,251,1)
    for(const k of sides)box(lane+k*2.28,.036,2,.15,.035,22,white,0,1)
   }
   sign('PÉAGE',0,7.12,7.12,5.8,1.43,white,blue)
  })
  at(-769,0,-768,-.49,()=>{
   box(0,2.31,0,24,5.1,6.2,0x939597,zinc)
   box(0,4.99,0,25,.35,7.2,white,snow)
   for(let j=-3;j<=3;j++){
    face(j*3.1,2.85,-3.15,2.84,1.93,0x294555,glass)
    box(j*3.1,2.52,-3.24,.15,4.81,.15,alloy,0,1)
   }
  })
  // Outbound bypass, islands and the truck holding area.
  for(const dz of [-3.6,3.6]){
   const lane=[[-928,-793],[-883,-809],[-845,-819],[-811,-825],[-775,-823.6],[-757,-822.82]]
   for(let i=1;i<lane.length;i++){
    const [x,z]=lane[i-1],[X,Z]=lane[i]
    paint([x,z+dz*(x>=-775?.5:1)],[X,Z+dz*(X>=-775?.5:1)],.2)
   }
  }
  for(let i=0;i<=9;i++)paint([-829+i*1.55,-769+i*4],[-810+i*1.55,-776+i*4],.17,white)
  for(let i=0;i<9;i++)paint([-907+i*3,-746],[-907+i*3,-738],.16)
  for(let i=0;i<8;i++)paint([-809+i*.82,-831],[-809+i*.82,-820],.36)
  for(let i=0;i<7;i++)paint([-857,-780+i],[-848,-780+i],.21)
  at(-786,0,-901,-.64,()=>{
   box(0,.01,0,27,.06,27,0x76777a)
   for(const s of sides){
    box(s*10,.065,0,.82,.04,21,white)
    box(0,.065,s*10,20,.04,.82,white)
    box(s*3,.067,0,1.3,.04,11,white)
   }
   box(0,.067,0,6,.04,1.32,white)
   for(const s of sides)for(let k=-4;k<=4;k++)box(13*s,.07,2.65*k,2.65,.04,.27,amber,0,1)
  })
  // Guide the approach into the three open channels. The two closed
  // islands are protected with a diagonal taper and traffic cones.
  for(const s of sides){
   for(let j=0;j<10;j++){
    const u=j/9,x=-806+u*(15+s*5.8),z=-790+s*9.8-u*(2-s*1.6)
    box(x,.09,z,.51,.11,.5,iron,0,1)
    loft(x,.125,z,.41,.41,x,.87,z,.092,.092,0xf56319,0,1)
    loft(x,.39,z,.325,.325,x,.55,z,.26,.26,white,0,1)
   }
  }
  for(const lane of [-1,0,1]){
   const x=-781+3.225*lane,z=-796+5.586*lane
   at(x,0,z,tollAngle,()=>{
    box(0,.063,15.2,.32,.021,3.45,white,0,1)
    for(const s of sides)beam([0,.07,12.85],[s*.86,.07,14.53],.18,white,1)
    for(const s of sides)box(s*2.28,.052,13.4,.155,.026,5,white,0,1)
   })
  }
  for(let i=0;i<14;i++){
   const x=-864+i*3.9,z=-815+(x+845)*-.155
   paint([x,z],[x+2.6,z+3.4],.29)
  }
  // White chevrons, lane arrows and the central refuge at the bypass.
  for(const x of [-796,-778]){
   paint([x-3,-825],[x+3,-825],.33)
   for(const s of sides)paint([x-3,-825],[x-1,-825+s*1.06],.34)
  }
  paint([-765,-817.48],[-757,-817.48],.17)
  for(let j=0;j<10;j++){
   paint([-850+j*3,-767],[-840+j*3,-754],.16)
   paint([-806+j*3,-860],[-806+j*3,-870],.16)
  }
  for(let j=0;j<7;j++){
   const x=-882+j*6.8
   paint([x,-731],[x+1,-721],.17)
  }
  for(let j=0;j<6;j++){
   const x=-786+j*5.6
   box(x,1.38,-854,.16,2.7,.16,alloy,0,1)
   box(x,2.73,-854,4.5,.36,.25,blue,0,1)
  }
  portal(g)
  buildings(g)
 })
 return {geometry:g.geometry(),origin}
}

// The French portal sits behind the toll fan. A folded concrete slab
// flares over the waiting lanes, narrowing to a single two-way bore.
function portal({at,box,beam,face,quad,sign}){
 at(-757,0,-821,PI/2,()=>{
  const arc=(a,k,z)=>[k*cos(a),3.22+k*.77*sin(a),z]
  for(let i=0;i<24;i++){
   const a=i*PI/24,b=a+PI/24
   quad(arc(a,5.25,0),arc(b,5.25,0),arc(b,6.32,0),arc(a,6.32,0),concrete)
   quad(arc(a,6.32,-.1),arc(b,6.32,-.1),[6.32*cos(b),10,-.1],[6.32*cos(a),10,-.1],0x777d81)
  }
  // Snow-covered ventilation house over the cut-and-cover section.
  box(0,10.13,-26,21,3.18,31,concrete)
  box(0,11.89,-26,21.5,.4,31.4,white,snow)
  for(const s of sides){
   box(s*9.24,3.7,-21.5,2.4,10.1,24,concrete,stone)
   box(s*10.58,9.73,-25, .16,2.52,25,iron)
   for(let j=0;j<9;j++)box(s*10.72,8.71+j*.26,-25,.32,.115,25,alloy,0,1)
   box(s*10.65,4.1,-6,8.7,11.8,11.7,concrete)
   for(let i=0;i<10;i++){
    box(s*(6.78+i*.85),4.4,.01,.28,9.3,.28,0x818487)
   }
   for(let i=0;i<3;i++)box(s*4.63,.67,-.5+i*.97,.22,1.4,.22,i%2?white:red,0,1)
   box(s*5.27,3.27,.39,.61,1.61,.44,dark)
   for(let i=-1;i<=1;i++)box(s*5.27,3.28+i*.5,.63,.36,.33,.06,i===-1?green:0x492e28,i===-1?245:0,1)
   box(s*14.14,3,-1,1.3,9,13,concrete,stone)
  }
  // Serrated leading edge of the avalanche canopy.
  for(let j=-16;j<16;j++){
   const h=x=>9.75-.012*x*x+.79*(Math.abs(x)%2)
   const a=[j,h(j),6.2],b=[j+1,h(j+1),6.2],c=[j+1,h(j+1),-13],d=[j,h(j),-13]
   quad(a,b,c,d,white,snow)
   const down=p=>[p[0],p[1]-.35,p[2]]
   quad(a,b,down(b),down(a),alloy)
   quad(down(a),down(b),down(c),down(d),0x63696d)
  }
  for(const s of sides)for(const z of [-8,3])box(s*13.72,3.1,z,.82,8.8,.82,concrete)
  box(0,8.15,5.69,16,.22,.21,slate)
  sign('TUNNEL DU MONT BLANC',0,7.53,5.97,15.62,1.42,white,navy)
  for(const s of sides){
   box(s*3,6.09,4,1.22,1.01,.26,dark)
   if(s>0)box(s*3,6.17,4.15,.12,.65,.065,green,245,1)
   for(const k of sides)beam([s*3+k*.32,s>0?6.12:6.42,4.15],[s*3-(s>0?0:k*.32),5.79,4.15],.125,s>0?green:red,1,245)
  }
 })
}
function buildings({at,box,face,beam,loft,sign,quad,rail}){
 // Control rooms, glazed stairwell and workshops.
 at(-780,0,-848,.045,()=>{
  box(0,4.3,0,45,9.4,16,concrete)
  box(0,9.23,0,46,.52,17,slate,zinc)
  box(0,9.58,0,46,.22,17,white,snow)
  for(let j=-7;j<=7;j++){
   face(2.84*j,6.53,8.12,2.62,2.58,0x294555,glass)
   face(2.84*j,2.98,8.12,2.62,1.52,0x253d4d,glass)
  }
  for(const h of [4.72,8.4])box(0,h,8.26,45,.22,.7,navy)
  box(-17,5.3,-1,12,11,18.3,slate,zinc)
  box(-17,10.94,-1,12.58,.33,18.7,white,snow)
  for(let i=0;i<3;i++)face(-17,2.1+i*3.4,8.22,10,2.6,0x334555,glass)
  sign('TUNNEL DU MONT BLANC',2,3.96,8.61,12,1.13,white,blue)
  for(let i=-2;i<=2;i++){
   box(i*4,10,1,2.73,1.27,4,alloy,zinc,1)
   for(let k=0;k<4;k++)box(i*4,9.91+.2*k,3.06,2.46,.11,.08,iron,0,2)
  }
  rail(0,9.74,7.95,39)
  for(const i of [0,1,2]){
   const x=-19+i*2
   box(x,14,-3,.072,6.3,.072,alloy,0,1)
   for(let j=0;j<3;j++)face(x+.22+.43*j,16.43,-3,.45,.91,[[blue,white,red],[blue,blue,blue],[0x15845b,white,red]][i][j],0,1)
  }
 })
 at(-736,0,-903,-.61,()=>{
  box(0,2.5,0,23,7,10,slate,zinc)
  box(0,6.1,0,24,.34,11,white,snow)
  for(const i of [-1,0,1]){
   face(i*7,2.37,5.1,5.8,4.76,red,panel)
   face(i*7,3.24,5.13,5.4,.64,navy,250)
  }
 })
 // Floodlights, an illuminated information panel and ploughed snow.
 for(const [x,z] of [[-818,-812],[-794,-747],[-801,-870],[-875,-780]]){
  at(x,plazaHeight(x)-deck,z,0,()=>{
   loft(0,0,0,.4,.4,0,17,0,.18,.18,alloy)
   box(0,17,0,2.4,.22,.48,slate,0,1)
   for(const k of [-1,0,1])box(k*.8,16.69,0,.69,.34,.64,white,251,1)
  })
 }
 at(-808,0,-810,PI/2,()=>{
  box(0,1.93,0,.41,4.2,.37,slate)
  box(0,3.78,0,6.6,2.73,.45,alloy)
  sign('ÉCOUTEZ LA RADIO',0,4.37,.25,6.41,1.19,amber,dark)
  sign('ASCOLTATE LA RADIO',0,3.19,.25,6.41,1.19,amber,dark)
 })
 for(let i=0;i<22;i++){
  const x=-844+i*2
  loft(x,plazaHeight(x)-deck-.38,-811,3.7,3.3,x+.24,plazaHeight(x)-deck+.78+.25*sin(i*7),-811,1.96,1.15,white,snow,1)
 }
}
