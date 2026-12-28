// Station coordinates are relative to the grip at the rope tangent.
// +z looks out along the line. Local +x is to the left when facing out.
import {barY,barZ,chairLayout,chairDeck as deck} from './chairSpecs.js'
const steel=0x5c6e7c,alloy=0xb6c1c5,light=0xdce5e7,iron=0x36434d,dark=0x172532,
 rubber=0x14202b,snow=0xf5f9fb,windowTint=0x294656,oak=0x8c6342,wood=0xb88454,
 marker=0xf6a621,cement=0x959893,signs=[-1,1],pi=Math.PI,gauge=2.85

export function chairVehicle(R,version,fine){
 const {block:b,tube:t,rod:r}=R
 const [count,paint]=version.split('@'),n=Number(count),w=n*.53+.16,pad=parseInt(paint,16)
 R.swivel(false)
 b(iron,0,-2.628,0,w,.123,.493)
 b(pad,0,-2.31,-.224,w,.5,.115,[-.14,0,0])
 // The hanger hooks around the outer face of the sheaves. Local +x
 // is outboard on both journeys because the return carrier faces back.
 r(steel,[.271,-.012,0],[.287,-.592,-.162],.105)
 r(alloy,[.287,-.592,-.162],[0,-.835,-.272],.103)
 for(const s of signs){
  const x=s*(w/2-.055)
  r(alloy,[0,-.806,-.268],[x*.86,-.957,-.27],.058)
  r(alloy,[x*.86,-.957,-.27],[x,-1.114,-.27],.058)
  r(steel,[x,-1.114,-.27],[x,-2.641,-.27],.057)
  if(fine){
   b(steel,x,-2.62,0,.066,.094,.624)
   t(iron,x,barY,barZ,.12,.068,.12,[0,0,pi/2])
   r(iron,[x,-2.63,-.2],[x*.54,-2.687,.11],.036)
  }
 }
 if(fine){
  for(let i=0;i<n;i++){
   const x=(i+.5-n/2)*.53
   b(pad,x,-2.31,-.141,.507,.439,.085,[-.14,0,0])
   b(pad,x,-2.512,.017,.504,.124,.457)
   b(iron,x,-2.48,-.305,.419,.072,.037)
  }
  // The arms, padded crossbar and footrests rotate as one restraint.
  // The vertex shader drives all seats from their existing instance data.
  R.swivel(-1)
  for(const s of signs){
   const x=s*(w/2-.055)
   r(alloy,[x,barY,barZ],[x,-2.184,.44],.046)
   b(rubber,x,-2.014,.09,.068,.07,.29,[.45,0,0])
  }
  b(steel,0,-2.18,.44,w,.057,.062)
  for(let i=0;i<n;i++){
   const x=(i+.5-n/2)*.53
   b(rubber,x,-2.18,.447,.357,.075,.078)
   b(marker,x,-2.171,.489,.097,.046,.012)
   const single=n%2&&i===n-1
   if(i%2||single){
    const mid=single?x:x-.265
    r(steel,[mid,-2.2,.44],[mid,-3.04,.43],.04)
    b(steel,mid,-3.03,.43,single?.413:.91,.05,.11)
    for(const a of single?[0]:signs)b(rubber,mid+a*.223,-3.015,.429,.266,.048,.118)
   }
  }
  R.swivel(false)
  b(dark,0,-.703,-.302,.269,.171,.09)
  b(marker,0,-.701,-.351,.145,.05,.015)
 }
 R.swivel(true)
 b(iron,0,.023,0,.2,.107,.54)
 b(steel,.166,.014,0,.317,.103,.155)
 if(fine)for(const s of signs){
  b(alloy,0,.021,s*.184,.134,.093,.162)
  t(rubber,.114,.048,s*.2,.136,.075,.136,[0,0,pi/2])
 }
}

function sheaves(R,spec,fine){
 const {block:b,rod:r,tube:t}=R
 const z=-spec.straight
 const shade=spec.trim??marker
 // Bearing pedestal stays between the straight lanes, in front of the turn.
 b(cement,0,deck+.264,z,1.58,.568,1.39)
 b(alloy,0,deck*.5,z,1.175,-deck,1.08)
 b(iron,0,-.098,z,1.45,.306,1.24)
 t(steel,0,.202,z,1.203,.629,1.203)
 t(shade,0,.16,z,5.67,.192,5.67)
 t(rubber,0,.042,z,5.72,.094,5.72)
 t(iron,0,.248,z,4.989,.072,4.989)
 for(const s of signs){
  const length=spec.straight+3.45
  b(steel,s*gauge,.344,z+length/2,.281,.312,length)
  b(iron,s*gauge,.134,z+length/2,.179,.104,length)
  b(steel,s*1.52,.46,z,3.124,.37,.45)
 }
 if(!fine)return
 for(let k=0;k<12;k++){
  const a=pi*k/6
  r(shade,[.566*Math.cos(a),.298,z+.566*Math.sin(a)],[2.65*Math.cos(a),.298,z+2.65*Math.sin(a)],.121)
  t(alloy,.389*Math.cos(a),.519,z+.389*Math.sin(a),.055,.046,.055)
 }
 for(const s of signs){
  for(let d=.28;d<spec.straight+3.35;d+=.59){
   t(rubber,s*gauge,.221,z+d,.34,.175,.34,[0,0,pi/2])
   t(alloy,s*gauge,.221,z+d,.171,.236,.171,[0,0,pi/2])
  }
  r(light,[s*.43,-1.134,z],[s*.857,.42,z+1.6],.085)
  b(steel,s*.71,deck+.37,z,.11,.73,.75)
 }
 if(!spec.fixed)for(let k=0;k<=16;k++){
  const a=pi*k/16
  t(rubber,gauge*Math.cos(a),.19,z-gauge*Math.sin(a),.363,.16,.363,[0,a,pi/2])
 }
}

function hood(R,spec,fine,top){
 const {block:b,rod:r,tube:t,prism,loft,transfer}=R
 const {family,paint,trim,key,straight}=spec
 const balme=key.startsWith('chair23186406')
 const rim=spec.rim??alloy,open=family==='open',shed=family==='shed'
 const length=Math.max(7.85,spec.length??(open?8:shed?9.8:spec.fixed?11.8:17.2))
 // The grip is the tangent of our loop. If the surveyed building
 // extends farther down the rope, keep its extra area over the wings.
 const front=Math.min(spec.front??(spec.fixed?1.73:3.37),length-straight-3.23,top?8:3.44),back=front-length,mid=(front+back)*.5
 if(open||shed){
  // Fixed grips stay attached as they run round the horizontal bullwheel.
  const z=-straight
  b(steel,0,.59,z,7.23,.42,1.144)
  for(const s of signs){
   b(steel,s*1.72,.774,z+.31,.39,.39,6.34)
   r(iron,[s*.426,-1.115,z],[s*.87,.58,z-1.6],.149)
   if(fine){
    b(alloy,s*1.76,.97,z-.83,.78,.073,4.4)
    for(let i=-2;i<=1;i++)b(steel,s*2.08,1.442,z+i*1.37-.419,.053,1,.053)
    for(const y of [1.435,1.931])b(alloy,s*2.08,y,z-1.116,.047,.046,4.26)
   }
  }
  if(spec.motor==='drum'){
   t(steel,0,-.282,z,1.738,.56,1.738)
   t(paint,0,-.791,z,1.641,.658,1.641)
   t(dark,0,-1.146,z,1.739,.103,1.739)
   if(fine)for(let k=0;k<12;k++){
    const a=pi*k/6
    b(trim,.823*Math.sin(a),-.78,z+.823*Math.cos(a),.044,.56,.056,[0,a,0])
   }
   if(fine){
    b(iron,0,1.154,z+.772,3.124,.586,.136)
    transfer(key,0,1.154,z+.851,3.03,.539)
   }
   return
  }
  if(spec.motor==='arched'||spec.motor==='trapezoid'){
   const arch=spec.motor==='arched',d=4.107
   loft(paint,[[.732,2.966,d-.432,.102,0,z],[1.178,3.412,d-.093,.133,0,z]],.094)
   loft(windowTint,[[1.17,3.41,d-.072,.149,0,z],[2.312,arch?3.432:3.98,d,.142,0,z]],1)
   if(arch){
    const arc=y=>Array.from({length:13},(_,i)=>[1.826*Math.cos(i*pi/12),y+.65*Math.sin(i*pi/12)])
    prism(paint,arc(2.31),z-d/2,d)
    prism(snow,[...arc(2.332),...arc(2.475).reverse()],z-d/2-.046,d+.092)
   }else{
    b(trim,0,2.362,z,4.111,.136,d+.166)
    b(snow,0,2.495,z,4.079,.163,d+.126)
   }
   if(fine){
    for(const s of signs)for(let k=-2;k<=2;k++)b(iron,s*(arch?1.716:1.858),1.75,z+k*.472,.058,1.17,.067,[0,0,arch?0:-s*.24])
    b(dark,0,1.475,z+d*.5+.047,3.277,.525,.086)
    transfer(key,0,1.475,z+d*.5+.117,3.103,.492)
   }
   return
  }
  const cover=shed?5.08:2.41,wide=shed?3.73:2.44
  loft(paint,[[.732,wide-.47,cover-.29,.122,0,z],[.99,wide,cover,.197,0,z],[shed?2.54:1.75,wide,cover,.197,0,z]],.07)
  const cap=shed?2.62:1.811
  b(rim,0,cap,z,wide+.21,.146,cover+.19)
  b(snow,0,cap+.124,z,wide+.075,.122,cover+.06)
  b(trim,0,1.216,z+cover*.5,wide,.24,.086)
  if(fine)for(const s of signs)for(let i=0;i<8;i++)b(iron,s*wide*.5,cap-.433,z+(i-3.5)*.084,.044,.39,.045)
  return
 }
 const herse=key.startsWith('chair23266370'),autannes=key.startsWith('chair23186402')
 const satellit=key.startsWith('chair22876846')||key.startsWith('chair25283855')
 const w=spec.fixed?8.21:9.47,topY=spec.fixed?2.48:herse?3.66:3.17
 const radius=family==='round'?Math.min(w*.47,length*.36):family==='facet'?1.72:.25
 const corners=fine&&family==='round'?9:family==='facet'?1:3
 const ring=(y,cut=0)=>[y,w-cut*2,length-cut*2,Math.max(.09,radius-cut),0,mid]
 loft(balme?light:iron,[ring(.402,.63),ring(.558,.325),ring(.718,.166)],.06,0,corners)
 if(spec.low){
  loft(paint,[ring(.684,.184),ring(1.057),ring(1.628,.094)],.126,0,corners)
  loft(rim,[ring(1.567,-.039),ring(1.714,-.055)],.116,0,corners)
  loft(snow,[ring(1.712),ring(1.91,.222)],0,0,corners)
  if(fine){
   b(iron,0,1.145,front+.078,3.81,.538,.115)
   transfer(key,0,1.15,front+.168,3.702,.536)
   for(const s of signs){
    r(steel,[s*(w*.5-.4),1.96,mid],[s*(w*.5-.4),2.757,mid],.058)
    r(steel,[s*(w*.5-.4),2.757,mid],[s*(w*.5-.4),2.757,back+radius],.058)
    r(steel,[s*(w*.5-.4),2.757,back+radius],[s*(w*.5-.4),1.766,back+radius],.058)
   }
  }
  return
 }
 if(family==='vault'||family==='timber'){
  const timber=family==='timber',eave=timber?2.35:1.51
  const ridge=(d)=>Array.from({length:timber?3:17},(_,j)=>{
   const u=2*j/(timber?2:16)-1
   return [u*(w*.5+.131),eave+(timber?1-Math.abs(u):Math.sqrt(Math.max(0,1-u*u)))*(timber?1.6:1.75)+d]
  })
  b(paint,0,(eave+.701)/2,mid,w,eave-.701,length)
  prism(timber?paint:windowTint,ridge(0),back,length,timber?0:1)
  if(!timber)for(const s of signs)b(windowTint,s*(w*.5+.02),eave-.19,mid,.055,.363,length-.068,null,1)
  for(const [base,h,color] of [[0,.143,rim],[.143,.27,snow]]){
   prism(color,[...ridge(base),...ridge(h).reverse()],back-.156,length+.312)
  }
  if(fine){
   for(const s of signs)for(let k=0;k<length-.5;k+=.69)b(timber?oak:alloy,s*w/2,(eave+.708)*.5,back+.4+k,.068,eave-.718,.061)
   if(balme){
    for(let z=back+.182;z<front;z+=.634)for(const a of signs)
     r(rim,[a*w*.517,eave,z],[a*w*.477,eave+.785,z],.081)
   }
   if(!timber){
    for(let j=2;j<=14;j++)b(iron,...ridge(.008)[j],front+.014,.049,.12,.054)
    for(let j=1;j<8;j++){
     const x=(j/4-1)*w*.5,H=Math.sqrt(1-(j/4-1)**2)*1.71
     b(balme?light:iron,x,eave+H/2,front+.011,.059,H,.052)
    }
   }
  }
 }else{
  loft(paint,[ring(.692,.187),ring(1.054),ring(topY-.21,.058)],.105,0,corners)
  loft(herse?0x493e34:windowTint,[ring(herse?.972:1.351,-.018),ring(topY-.46,.008)],1,0,corners)
  if(herse||satellit){
   b(herse?0x4a403b:windowTint,0,topY*.5+.256,front+.037,w-2*radius,topY-1.11,.061,null,1)
   if(fine){
    for(let i=-3;i<=3;i++)b(iron,i*(w-2*radius)/6,topY*.5+.256,front+.086,.067,topY-1.09,.054)
    b(iron,0,topY*.5+.26,front+.086,w-2*radius,.073,.058)
    if(satellit)for(const a of signs)for(let k=0;k<4;k++)b(k%2?oak:wood,a*(w*.5+.071),.818+k*.143,mid,.126,.127,length-2*radius)
   }
  }
  loft(trim,[ring(1.137,-.04),ring(1.28,-.028)],.1,0,corners)
  loft(rim,[ring(topY-.281,-.038),ring(topY,-.071)],.137,0,corners)
  loft(snow,[ring(topY-.01,-.037),ring(topY+.136,.069),ring(topY+.196,.27)],0,0,corners)
  if(fine)for(const s of signs){
   for(let z=back+radius;z<=front-radius;z+=1.13)b(autannes?light:dark,s*w/2,topY*.5+.448,z,.102,topY-1.74,.06,autannes?[.29,0,0]:null)
   const Rr=radius+.024
   if(family==='round')for(let j=0;j<=6;j++){
    const a=pi*j/12
    b(iron,s*(w/2-radius+Rr*Math.sin(a)),topY*.5+.448,front-radius+Rr*Math.cos(a),.075,topY-1.74,.073)
   }
  }
 }
 if(!fine)return
 for(const s of signs){
  b(dark,s*(w*.5+.083),1.566,mid,.096,.883,5.06)
  transfer(key,s*(w*.5+.147),1.566,mid,4.74,.79,s*pi/2)
  b(trim,s*(w*.5+.148),1.12,mid,.064,.066,5.02)
 }
 const signWidth=Math.min(5.88,2.38+spec.sign.length*.209)
 const ledge=front+.156
 b(dark,0,1.824,ledge,signWidth,.846,.17)
 transfer(key,0,1.83,ledge+.113,signWidth-.14,.75)
 b(trim,0,1.379,ledge,signWidth,.074,.187)
 if(top)for(const s of signs)t(light,s*2.64,.627,front-1.62,.147,.16,.147)
}

function barrel(R,x,z,w,d,y,rim,h,fine){
 const {prism,rod:r}=R
 const arc=t=>Array.from({length:17},(_,j)=>[x+w*.5*Math.cos(j*pi/16),y+t+h*Math.sin(j*pi/16)])
 prism(rim,arc(0),z-d/2,d)
 prism(snow,[...arc(.061),...arc(.267).reverse()],z-d/2-.011,d+.022)
 if(fine)for(const a of signs)for(let k=0;k<d;k+=.562)
  r(rim,[x+a*w*.5,y,z-d/2+k],[x+a*w*.438,y+h*.515,z-d/2+k],.061)
}
function booth(R,spec,fine,top){
 const {block:b,rod:r,prism,transfer}=R
 const {side:s,hut='wood',roof='gable',key}=spec
 if(hut==='none'||spec.rearHut||spec.garage===s)return
 const x=s*7.11,z=top?-1.35:-2.28
 // Some operator rooms are the front bay of a longer equipment store.
 if(roof==='vault'){
  const w=top?4.7:6.97,d=spec.hutLength||6,X=s*(5.549+w/2),Z=1.714-d/2
  b(cement,X,deck-2.11,Z,w,4.281,d)
  b(spec.paint,X,deck+1.822,Z,w,3.654,d)
  b(windowTint,X,deck+2.139,Z,w+.054,1.73,d+.079,null,1)
  barrel(R,X,Z,w+.129,d+.489,deck+3.613,spec.rim,1.545,fine)
  if(fine)for(let j=0;j<=6;j++)b(alloy,X+(j/6-.5)*w,deck+2.209,1.769,.079,1.899,.072)
  return
 }
 if(spec.hutLength>5){
  const n=spec.hutLength-4.364,mid=z-2.182-n/2
  b(cement,x,deck-1.6,mid,3.27,3.3,n)
  b(roof==='gable'?oak:steel,x,deck+1.253,mid,3.27,2.53,n)
  b(windowTint,x,deck+1.752,mid,3.305,1.057,n-.125,null,1)
  b(iron,x,deck+2.647,mid,3.632,.374,n+.15)
  b(snow,x,deck+2.906,mid,3.597,.165,n+.093)
  if(fine)for(let k=0;k<n;k+=1.2)b(alloy,x+s*1.651,deck+1.77,z-2.182-k,.079,1.32,.081)
 }
 const stone=hut==='stone',wooden=hut==='wood',frame=wooden?oak:iron
 const cladding=wooden?wood:stone?cement:hut==='glass'?dark:steel
 b(cement,x,deck-1.326,z,3.138,2.81,4.463)
 b(cladding,x,deck+.58,z,3.12,1.17,4.364)
 b(windowTint,x,deck+1.818,z,3.093,1.438,4.351,null,1)
 for(const a of signs)for(const k of signs)b(frame,x+a*1.538,deck+1.816,z+k*2.137,.135,1.52,.133)
 b(frame,x,deck+2.586,z,3.418,.223,4.617)
 if(roof==='gable'){
  prism(cladding,[[x-1.581,deck+2.671],[x,deck+3.434],[x+1.581,deck+2.671]],z-2.182,4.364)
  for(const a of signs){
   b(iron,x+a*.944,deck+2.993,z,2.154,.159,5.143,[0,0,-a*.45])
   b(snow,x+a*.944,deck+3.138,z,2.107,.194,5.095,[0,0,-a*.45])
  }
 }else{
  const a=roof==='mono'?-s*.125:0
  b(iron,x,deck+2.846,z,3.842,.184,5.12,[0,0,a])
  b(snow,x,deck+2.99,z,3.81,.171,5.05,[0,0,a])
 }
 if(!fine)return
 if(wooden||stone)for(let i=0;i<7;i++){
  const c=(stone?[0x878786,cement,0x807d79]:[oak,wood,0xa7764e])[i%3]
  b(c,x,deck+.09+i*.148,z,3.163,.137,4.427)
 }
 for(let j=-1;j<2;j++)b(frame,x-s*1.551,deck+1.79,z+1.036*j,.106,1.434,.078)
 b(frame,x,deck+1.814,z+2.17,.102,1.436,.128)
 b(frame,x-s*1.55,deck+1.102,z,.159,.112,4.45)
 b(dark,x,deck+.787,z+2.243,2.961,.604,.112)
 transfer(key,x,deck+.787,z+2.329,2.867,.556)
 b(steel,x+s*1.555,deck+.944,z,.134,1.988,1.152)
 b(windowTint,x+s*1.631,deck+1.512,z,.072,.676,.913,null,1)
 r(alloy,[x+s*1.721,deck+.884,z-.41],[x+s*1.721,deck+1.156,z-.41],.035)
}

function apron(R,spec,fine,top){
 const {block:b,rod:r,tube:t,transfer}=R
 const back=-spec.straight-5.22,front=3.27,L=front-back,z=(front+back)/2
 b(cement,0,deck-1.818,z,10.43,3.293,L-.094)
 b(snow,0,deck-.132,z,10.839,.26,L+.361)
 for(const s of signs){
  b(iron,s*5.31,deck-.27,z,.238,.357,L+.288)
  b(steel,s*5.32,deck+.55,-spec.straight,.075,1.159,.088)
  if(!fine)continue
  for(let j=0;j<6;j++){
   const p=back+.25+(L-.513)*j/5
   b(j<4?alloy:marker,s*5.286,deck+.508,p,.062,1.138,.061)
  }
  for(const y of [.437,.974])r(alloy,[s*5.286,deck+y,back+.25],[s*5.286,deck+y,front-.263],.044)
  b(steel,s*5.224,deck+.55,front-1.06,.273,1.179,.241)
  b(marker,s*5.224,deck+1.171,front-1.06,.284,.272,.246)
 }
 if(!fine)return
 const x=(top?-1:1)*gauge
 // Grated loading carpet, snow lip, stop line and traffic light.
 b(top?0xb7d2da:0x394751,x,deck+.007,.381,3.684,.031,4.841)
 for(let j=0;j<=20;j++)b(top?0xcde1e8:0x596c78,x,deck+.026,2.604-j*.221,3.616,.019,.027)
 b(marker,x,deck+.032,.48,3.677,.026,.153)
 b(iron,0,deck+.85,.624,.09,1.714,.09)
 b(iron,0,deck+1.697,.635,1.563,.488,.123)
 transfer(top?'exit':'entry',0,deck+1.697,.701,1.398,.397)
 b(iron,0,deck+1.056,.765,.237,.471,.205)
 for(const a of signs)t(a===1?0xc33424:0x52cf7c,0,deck+1.061+a*.098,.884,.143,.044,.143,[pi/2,0,0])
 if(!top)for(const s of signs)for(let j=0;j<=3;j++){
  const X=s*(1.015+j*.54),Z=back-.063
  b(alloy,X,deck+.487,Z,.091,.983,.132)
  b(spec.paint,X,deck+.947,Z,.136,.276,.243)
  if(j<3)r(marker,[X,deck+.784,Z],[X+s*.414,deck+.784,Z],.047)
 }
}
// Equipment stores and service bays sit off the passenger lanes.
function outbuildings(R,spec,fine){
 const {block:b,rod:r,loft}=R
 if(spec.garage){
  // Raised storage on steel legs, with the chair rails visible below.
  const corn=spec.key.startsWith('chair22876846'),side=spec.garage
  const x=side*10.56,z=corn?-16.13:-8.1,d=corn?17.44:22.3
  const ring=(y,t)=>[y,8.75-t,d-t,1.66, x,z]
  loft(iron,[ring(.319,1.35),ring(.718,0)],0,0,1)
  loft(wood,[ring(.71,0),ring(1.619,.04)],0,0,1)
  loft(windowTint,[ring(1.612,.083),ring(2.764,.21)],1,0,1)
  loft(alloy,[ring(2.73,0),ring(2.953,-.163)],0,0,1)
  loft(snow,[ring(2.938,.017),ring(3.163,.28)],0,0,1)
  b(iron,x/2,.653,z-d*.245,Math.abs(x),.622,2.1)
  for(const a of signs){
   for(const k of [-.36,0,.36]){
    b(steel,x+a*3.661,-2.14,z+k*d,.32,5.51,.382)
    b(cement,x+a*3.661,-5.24,z+k*d,.83,1.37,.816)
    if(fine)r(alloy,[x+a*3.661,-1.7,z+k*d],[x+a*2.087,.81,z+k*d],.156)
   }
   for(const k of [1.32,2.54])b(iron,x+a*k,.249,z,.099,.206,d-2.95)
   if(fine){
    for(let i=0;i<6;i++)b(i%2?oak:wood,x+a*4.381,.789+i*.14,z,.089,.129,d-3.32)
    for(let j=2;j<d-1.6;j+=1.322)b(iron,x+a*4.31,2.15,z-d/2+j,.084,1.247,.085)
   }
  }
 }
 if(spec.rearHut){
  const z=-spec.length-3.48
  b(cement,0,deck-2.38,z,8.29,4.87,6.177)
  b(oak,0,deck+1.576,z,8.29,3.151,6.177)
  barrel(R,0,z,8.67,6.49,deck+3.146,steel,1.42,fine)
  for(const a of signs){
   b(windowTint,a*2.29,deck+1.862,z+3.126,3.17,1.362,.094,null,1)
   b(windowTint,a*4.17,deck+1.862,z,.094,1.362,5.748,null,1)
  }
 }
 if(spec.key==='chair23186402Base'){
  // Open-sided covered storage alongside Autannes.
  const x=-spec.side*9.36
  b(steel,x,.748,-6,6.328,.269,19.5)
  b(snow,x,.958,-6,6.434,.169,19.5)
  for(const a of signs)for(const z of [-14,-6,2]){
   b(steel,x+a*2.787,-2.514,z,.209,6.485,.22)
   b(iron,x+a*1.697,.546,z,.179,.231,6.485)
  }
 }
 if(spec.rearHall){
  const z=-13.5,roof=4.24
  b(iron,0,roof,z,15.23,.47,19.12)
  b(snow,0,roof+.347,z,15.382,.311,19.217)
  for(const s of signs){
   b(spec.trim,s*7.276,roof-.381,z,.333,.423,18.954)
   b(light,s*7.179,deck-.63,z,.378,4.967,18.93)
   b(iron,s*7.181,2.687,z,.382,2.419,18.935)
   b(windowTint,s*7.194,1.005,z,.365,1.365,18.758,null,1)
   b(light,s*7.179,-.7,z,.38,2.195,18.88)
   for(let j=0;j<4;j++){
    const Z=z-8.945+5.898*j
    b(steel,s*7.112,-1.146,Z,.338,10.48,.325)
    if(fine)r(alloy,[s*7.112,1.7,Z],[s*5.481,4,Z],.153)
   }
  }
 }
}

export function chairStation(R,id,top,fine){
 const spec=chairLayout(id,top)
 apron(R,spec,fine,top)
 sheaves(R,spec,fine)
 hood(R,spec,fine,top)
 booth(R,spec,fine,top)
 outbuildings(R,spec,fine)
}
