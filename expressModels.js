import {drawing,wood,iron,granite,cream,white,slate,planks,stone,snow} from './architecture.js'

const sides=[-1,1],red=0xc52530,ink=0x202c38,silver=0xb6bfc4,blue=0x173961
export function expressCar(labels,sign){
 const b=drawing(labels),{box,loft,at,beam,face,quad}=b
 const trailer=sign!==0
 // Long upper windows wrap into the roof. The cab noses rake back
 // above the white bands on the skirt.
 const nose=trailer?5.39:6.42,width=nose+6.42,cx=(nose-6.42)/2
 box(cx,.68,0,width,.47,2.14,ink)
 box(cx,1.29,0,width,.99,2.58,red)
 box(cx,2.41,0,width,1.41,2.58,ink)
 loft(cx,3.11,0,width,2.58,cx,3.65,0,width,1.92,silver)
 box(cx,3.68,0,width,.1,1.93,slate)
 const pane=(x,y,w,h,z=.036)=>face(x,y,z,w,h,0x293f53,250)
 for(const s of sides){
  at(cx,0,1.29*s,s<0?Math.PI:0,()=>{
   face(0,1.58,.01,width,.23,white,0,0)
   face(0,1.37,.01,width,.052,white)
   face(0,3.06,.01,width,.12,red)
   for(let j=0;j<8;j++){
    const step=width/8,x=(j-3.5)*step
    if(trailer&&j===(s===1?2:5)){
     box(x,1.91,.042,step,2.31,.09,white,0,1)
     for(const k of sides)pane(x+.332*k,2.32,.48,1.22,.094)
     face(x,1.93,.097,.044,2.29,iron)
     box(x,.73,.01,1.5,.1,.25,silver,0,2)
    }else{
     pane(x,2.34,step-.13,1.16)
     if(!trailer||j===(s===1?7:0))continue
     const edge=step*.46
     quad([x-edge,3.13,.01],[x+edge,3.13,.01],[x+edge,3.55,-.25],[x-edge,3.55,-.25],0x293f53,250,1)
    }
   }
   if(!trailer)b.sign('MONT-BLANC EXPRESS',0,1.1,.047,5.77,.4,white,red)
  })
  if(trailer&&s<0)continue
  const axle=trailer?4.35:4.6*s
  box(axle,.53,0,2.6,.48,2.16,iron,0,1)
  for(const k of sides)for(const dz of sides){
   const x=axle+.81*k
   for(let j=0;j<10;j++){
    const pt=(i,r)=>[x+Math.cos(i*Math.PI/5)*r,.495+Math.sin(i*Math.PI/5)*r,1.09*dz]
    quad(pt(j,.317),pt(j+1,.317),pt(j+1,.127),pt(j,.127),ink,0,2)
   }
   box(x,.495,1.095*dz,.2,.2,.09,silver,0,2)
  }
 }
 if(trailer){
  box(-6.64,1.95,0,.61,2.8,2.13,iron)
  for(let i=0;i<5;i++)box(-6.86+i*.114,1.95,0,.054,2.86,2.24,ink,0,1)
  loft(5.89,.52,0,1.01,2.32,5.94,1.71,0,1.13,2.58,red)
  loft(5.94,1.71,0,1.13,2.58,5.52,3.6,0,.32,1.94,red)
  for(const [h,w] of [[1.31,.09],[1.51,.18]])box(5.96,h,0,1.09,w,2.603,white)
  const glass=(u,v)=>[6.526-(v-1.71)*.433,v,u]
  quad(glass(-1.13,1.79),glass(1.13,1.79),glass(.9,3.31),glass(-.9,3.31),0x1c3147,250)
  for(const k of sides){
   beam(glass(k*.06,1.8),glass(k*.64,2.54),.036,ink,2)
   box(6.51,1.14,k*.91,.15,.23,.44,ink)
   for(const u of [.82,1])box(6.59,1.14,k*u,.06,.12,.135,sign>0?0xffefb5:0xb21923,251,1)
  }
  at(5.91,3.11,0,-Math.PI/2,()=>b.sign(sign>0?'VALLORCINE':'LES HOUCHES',0,0,0,1.42,.25,0xffdb83,ink))
  box(6.45,.64,0,.85,.21,.37,iron,0,1)
 }else{
  for(const k of sides){
   box(3.13*k,3.83,0,3.71,.29,1.78,silver,0,1)
   for(let j=-6;j<=6;j++)box(3.13*k+.21*j,4,0,.126,.05,1.31,slate,0,2)
   beam([-.7,3.77,k*.41],[.98,3.97,k*.35],.075,iron,1)
   box(.98,3.99,0,.11,.08,1.77,ink,0,1)
  }
 }
 return b.geometry()
}

// Short timber shelters at halts, larger snow-capped station houses at
// the principal stops. The track lies along X with the façade facing +Z.
export function expressPlatform(b,name,k){
 const {at,box,roof,windowBay,door,sign,beam}=b
 const city=name==='Chamonix Mont-Blanc',end=name==='Vallorcine'||name==='Les Houches'
 const big=city||end||name==='Argentière'
 const w=city?28:end?16:big?14:7.6
 const label=name.toUpperCase(),board=Math.min(7.5,Math.max(3.3,name.length*.29))
 at(0,.39,3.68*k,k>0?Math.PI:0,()=>{
  const length=big?61:46
  box(0,-2.14,0,length,4.2,3.84,granite,stone)
  box(0,-.04,0,length,.08,3.84,white,snow)
  box(0,.017,1.49,length,.032,.15,0xe8c26a)
  if(big){
   const h=city?9:6.36
   box(0,h/2-1.5,-5.7,w,h+3,7.8,cream,stone)
   box(0,h-.84,-5.7,w+.09,1.77,7.88,wood,planks)
   roof(0,h,-5.7,w+1.6,9.3,2.6,city?2.4:0)
   for(let j=-Math.floor(w/6)+1;j<=Math.floor(w/6)-1;j++){
    const x=j*3
    if(j%3===0)door(x,0,-1.79)
    else windowBay(x,1.61,-1.79,1.28,1.69,0,white)
    for(let y=4.62;y<h;y+=2.63)windowBay(x,y,-1.69,1.04,1.45,red,white)
   }
   for(const s of sides)b.chimney(s*w*.33,h+2,-6.8)
  }else{
   box(0,1.39,-1.55,w,2.78,.18,wood,planks)
   for(const s of sides)box(s*(w/2-.15),1.31,-.57,.14,2.62,2,wood,planks)
   box(0,.45,-1.07,w-1,.16,.58,wood)
   for(const s of sides)box(2.6*s,.23,-1.07,.15,.46,.48,iron)
  }
  const span=w+1.3
  for(let x=-span/2+.5;x<span/2;x+=4){
   box(x,1.53,.81,.12,3.09,.12,iron)
   beam([x,2.26,.81],[x,3,-.13],.094,iron,1)
  }
  box(0,3,-.22,span,.17,3.63,wood)
  box(0,3.15,-.22,span+.11,.18,3.73,white,snow)
  sign(label,0,2.58,1.13,board,.64,white,blue)
  for(const s of sides){
   const x=s*(length/2-4.7)
   for(const u of sides)box(x+u*board*.44,1.36,-1,.084,2.74,.084,iron)
   sign(label,x,2.37,-.91,board,.65,white,blue)
   box(x,2.74,-1,board+.13,.09,.24,white,snow,1)
  }
 })
}
