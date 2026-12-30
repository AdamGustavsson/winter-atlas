// Survey positions are in the same east/south metre grid as the routes.
// See MOUNTAIN-HOMES.md for photographic references and approximations.
import * as T from 'three'
import {requin as refuge,gate} from './requin.js'
import {drawing,mountainMaterial,stone,planks,boards,zinc,snow,glass,panel,
 iron,wood,oak,umber,granite,slate,cream,red,white} from './architecture.js'

const half=Math.PI/2,sides=[-1,1]
function row(n,width,fn){
 for(let i=0;i<n;i++)fn(width*((i+.5)/n-.5),i)
}
function hotel(b){
 const {box,face,at,roof,windowBay,sign,door,rail,chimney,deck}=b
 const rock=0xbeb2a3
 box(0,-3.6,0,29,7.2,12.1,granite,stone)
 box(0,5.75,0,29,11.5,12.1,rock,stone)
 for(const y of [.02,4.76,8.07,11.46])box(0,y,0,29.24,.19,12.37,granite)
 roof(0,11.72,0,30,13,3.98,5.6,.33)
 for(const s of sides){
  at(0,0,6.05*s,s<0?Math.PI:0,()=>{
   for(const x of [-14.14,-4.73,4.73,14.14]){
    box(x,5.7,.1,.51,11.5,.25,granite,stone,1)
    for(let i=0;i<18;i++)box(x,i*.63+.32,.23,i%2?.54:.73,.58,.06,rock,0,2)
   }
   for(const y of [1.73,6.43,9.76])row(9,28.45,(x,i)=>{
    if(y===1.73&&i===4)door(x,.06,.02)
    else windowBay(x,y,0,1.08,y<2?2.09:1.75,red,iron)
   })
   row(9,28.45,x=>windowBay(x,-1.89,0,1.02,1.34,0,iron))
   if(s>0){
    sign('GRAND HÔTEL DU MONTENVERS',0,4,.09,8.65,.83,iron,rock)
    sign('À 1913 MÈTRES',0,3.35,.09,4,.36,iron,rock)
    box(0,2.77,.82,2.65,.15,1.64,slate,0,1)
    for(const k of sides)box(k*1.14,1.37,1.51,.094,2.8,.094,iron,0,2)
   }
   for(const x of [-13.48,13.48])box(x,4.86,.19,.12,13,.12,slate,0,1)
   for(const x of [-8.35,-3,3,8.35]){
    box(x,13.23,-2.61,1.42,1.76,2.58,slate,zinc)
    windowBay(x,13.31,-1.31,.87,1.02,0,iron)
    box(x,14.17,-2.61,1.72,.17,2.88,white,snow,1)
   }
  })
  at(14.5*s,0,0,-s*half,()=>{
   for(const y of [-1.9,1.73,6.43,9.76])windowBay(0,y,0,1.04,1.7,y<0?0:red,iron)
  })
  chimney(5.5*s,15.7,0,.84)
 }
 // Low glazed restaurant and its railed sun terrace on the south end.
 box(-17,-2,0,5.2,4,12,granite,stone)
 box(-17,1.7,0,5.2,3.4,12,iron,zinc)
 box(-17,3.54,0,5.7,.28,12.56,slate)
 box(-17,3.73,0,5.7,.14,12.56,white,snow)
 at(-19.6,0,0,half,()=>{
  row(8,11.55,x=>windowBay(x,1.94,0,1.29,1.87,0,iron))
  rail(0,3.79,0,12)
 })
 row(3,4.88,x=>windowBay(x-17,1.89,6,1.43,2,0,iron))
 rail(-17,3.79,6,5.3)
 deck(-7.3,.04,8.69,24.5,5.3,iron,6)
 box(-7.3,-4.22,8.69,24.4,7.9,5.1,granite,stone)
}

function cosmiques(b){
 const {box,loft,at,face,beam,windowBay,door,rail,deck,sign}=b
 const dark=0x54443b,rust=0xad5729,blue=0x669fc9
 // The upper face rises to the NW. Two offsets follow the 0.5 m surface
 // returns. Leave daylight under the cantilever on the glacier side.
 function wing(x,z,w,d,bottom,top,fall){
  const front=z+d/2,back=z-d/2
  box(x,(bottom+top)/2,z,w,top-bottom,d,dark,planks)
  for(const s of sides){
   const u=x+s*w/2
   b.quad([u,top,front],[u,top,back],[u,top+fall,back],[u,top,front],dark,planks)
  }
  face(x,top+fall/2,back,-w,fall,dark,planks,0)
  const l=x-w/2-.23,r=x+w/2+.23
  b.quad([l,top,front+.23],[r,top,front+.23],[r,top+fall,back-.23],[l,top+fall,back-.23],slate,zinc)
  b.quad([l,top+.13,front+.23],[r,top+.13,front+.23],[r,top+fall+.13,back-.23],[l,top+fall+.13,back-.23],white,snow)
  for(const k of sides)beam([x+k*(w/2+.21),top,front+.23],[x+k*(w/2+.21),top+fall,back-.23],.29,iron,0)
  box(x,top,front+.16,w+.5,.25,.23,iron)
  box(x,top+fall,back-.16,w+.5,.26,.23,iron)
  box(x,bottom-.19,z,w+.14,.38,d+.1,rust,boards)
 }
 loft(-.9,-18,-2.6,7.2,5,-.9,.05,-2.6,10.8,7.5,0x64574c,stone)
 wing(-.55,-2.77,17.1,9.9,.1,11.86,2.46)
 wing(.58,4.08,16.9,5.98,-.25,8.98,1.85)
 for(let x=-7;x<9;x+=2.45){
  beam([x,-.55,6.95],[x,-6,-.52],.38,rust,0)
  beam([x,-.55,6.95],[x,-.55,-1],.35,rust,0)
  beam([x,-5,-.4],[x*.45,-9.6,-2.1],.39,iron,1)
  beam([x,-.55,6.95],[x*.55,-2.7,1.61],.25,rust,1)
 }
 for(const s of sides){
  at(s<0?-9.1:8,0,-2.77,-s*half,()=>{
   for(const y of [2.26,5.78,9.73])row(4,9.2,(x,i)=>{
    if(y!==9.73||i%3===0)windowBay(x,y,0,.94,1.39,0,umber)
   })
   if(s<0){
    deck(0,2.75,1,9.68,2,iron,0,true)
    for(const x of [-4,0,4])beam([x,2.44,1.85],[x,.2,0],.17,rust,1)
   }
  })
  at(s<0?-7.87:9.03,0,4.09,-s*half,()=>{
   for(const y of [2.22,5.91])row(2,5,x=>windowBay(x,y,0,1.12,1.57,0,umber))
  })
 }
 at(-.55,0,-7.72,Math.PI,()=>{
  for(const y of [6.8,10.43])row(7,16.3,(x,i)=>{if(i!==3)windowBay(x,y,0,.93,1.36,0,iron)})
  door(0,5.14,0,oak)
  sign('REFUGE DES COSMIQUES',0,7.95,.12,5.6,.58)
  deck(0,5.16,1.06,5.45,2.17)
 })
 for(const x of [-6.38,-4.24,-2.1,6,7.82])for(const y of [2.3,5.79])windowBay(x,y,7.07,.95,1.41,0,umber)
 // Faceted blue oriel, including the copper-coloured folded soffit.
 loft(1.9,-2.45,6.25,3.4,2,1.9,-.28,7.67,5.68,3.34,rust,boards)
 box(1.9,4.43,7.65,5.68,9.46,3.34,blue,zinc)
 box(1.9,9.21,7.65,5.97,.23,3.57,iron)
 box(1.9,9.4,7.65,5.97,.15,3.57,white,snow)
 for(let i=0;i<3;i++){
  const y=1.28+3.06*i
  row(3,5.56,(x,j)=>face(1.9+x,y,9.34,1.79,3,blue,panel))
  for(const s of sides)at(1.9+2.84*s,y,7.78,-s*half,()=>face(0,0,.018,2.93,2.98,blue,panel))
 }
 for(const x of [-6.8,-4.5,-2.2,.1,2.4,4.7,7])windowBay(x,11.21,2.18,.92,1,0,umber)
 box(-5.41,12.6,-4.48,.55,4,.57,slate,zinc,1)
 beam([6,13,-6],[6,17,-6],.065,iron)
 box(-4.44,9.69,4.8,5.97,.23,1.3,iron,0,1)
 rail(-4.44,9.8,5.36,5.77)
 for(const x of [-7.58,-5.17,-2.94,-1.03,4.84,6.96,8.85]){
  box(x,4.35,7.14,.135,9.22,.19,umber,0,1)
 }
 for(const y of [.23,4.05,8.35])box(.58,y,7.14,16.9,.108,.156,umber,0,1)
 for(const y of [1.71,4.77,7.83])for(const x of [.05,3.75])face(x,y,9.375,.76,.62,0x416585,glass)
}

function mulets(b){
 const {box,at,windowBay,door,deck,sign,beam,rail}=b
 box(0,-7,0,19.5,14,7.8,0x746859,stone)
 box(0,2.76,0,19.55,5.52,7.94,0x97918b,zinc)
 for(const s of sides)at(0,0,3.97*s,s<0?Math.PI:0,()=>{
  deck(0,0,.92,19.6,1.83,iron,0,true)
  for(const y of [1.57,4.17])row(9,18.86,(x,i)=>{
   if(i===4&&y<2)door(x,.05,.01,0xd39829)
   else if(y<2||i%2===0)windowBay(x,y,0,.95,y<2?1.04:.75,0,iron)
  })
  sign('GRANDS MULETS',0,2.84,.12,4,.48)
 })
 box(0,5.61,0,19.94,.26,8.42,slate)
 box(0,5.86,0,19.94,.24,8.42,white,snow)
 for(const s of sides)at(s*9.775,0,0,-s*half,()=>{
  box(0,3.58,.08,7.92,3.89,.18,0x7b746e,boards)
  for(const x of [-2.4,0,2.4])windowBay(x,3.69,.2,1.31,1.14,0,iron)
  rail(0,5.94,0,7.93)
 })
 for(const x of [-6,-3,0,3,6])beam([x,5.85,-1.75],[x,6.74,1.7],.15,iron,1)
 b.quad([-6,5.95,-1.75],[6,5.95,-1.75],[6,6.84,1.7],[-6,6.84,1.7],0x293f53,panel,1)
 rail(0,5.93,-3.94,19.66)
 b.chimney(-7.12,6,0,.44)
}

// A wing may have a stone ground floor, a cross gable, or an open veranda.
// Only the visible front gets furniture. The other walls have their own bays.
function lodge(b,{w,d,e,r,n=1,bays=4,wall=wood,kind=planks,lower=0,shutters=0,
 terrace=0,name='',entry=true,hip=0,flue=true,glazed=false,ends=2,trim=cream}){
 const {at,loft,box,roof,windowBay,door,deck,chimney,sign}=b
 const pitch=e/n,split=lower?pitch:0
 box(0,-7.5,0,w,15,d,granite,stone)
 if(lower)box(0,split/2,0,w,split,d,lower,stone)
 if(e>split)box(0,(e+split)/2,0,w,e-split,d,wall,kind)
 if(!hip)loft(0,e,0,w,d,0,e+r,0,w,.001,wall,kind)
 roof(0,e-.15,0,w+.94,d+.94,r+.25,hip)
 if(flue)chimney(-w*.26,e+r-.02,-d*.13,Math.min(.94,d*.092))
 for(const s of sides){
  at(0,0,d*s/2,s===1?0:Math.PI,()=>{
   for(let j=0;j<n;j++)row(bays,w,(x,i)=>{
    const main=s===1&&j===0
    if(main&&entry&&i===Math.floor(bays/2))door(x,.06,0)
    else{
     const broad=glazed&&main
     windowBay(x,pitch*(j+.49),0,broad?w/bays-.34:Math.min(1.13,w/bays*(shutters?.36:.56)),
      pitch*(broad?.62:.395),broad?0:shutters,trim)
    }
   })
   // The edge of the roof shades a continuous wall plate and rafter tails.
   box(0,e-.24,.08,w+.52,.23,.22,umber,boards,1)
   row(Math.ceil(w/.86),w,x=>box(x,e-.24,.245,.124,.18,.5,wood,0,2))
   for(const k of sides)box(k*(w/2-.104),e/2,.055,.18,e,.156,kind===stone?granite:umber,kind,1)
   if(s===1){
    if(terrace)deck(0,.03,terrace/2,w,terrace,umber,terrace>=3?Math.floor(w/4):0)
    if(name)sign(name,0,n===1?pitch-.67:pitch-.22,.27,Math.min(w*.82,.36*name.length+.95),.54,...(name.includes('LOGNAN')?[iron,cream]:[]))
   }
  })
  at(s*w/2,0,0,-s*half,()=>{
   for(let j=0;j<n;j++)row(ends,d,x=>windowBay(x,pitch*(j+.51),0,Math.min(1,d/ends*.38),pitch*.38,shutters,trim))
   if(r>1.56&&!hip)windowBay(0,e+r*.38,0,.68,.67,0,umber)
  })
 }
}

function trainStation(b){
 const {at,box,roof,beam,rail,sign}=b
 lodge(b,{w:14,d:9,e:9,r:3.1,n:3,bays:4,wall:granite,kind:stone,trim:iron,flue:false})
 at(-14.35,0,0,0,()=>lodge(b,{w:14.5,d:12,e:4.15,r:1.88,bays:5,wall:granite,kind:stone,glazed:true,flue:false,name:'BAR DES GLACIERS'}))
 at(14.55,0,0,0,()=>lodge(b,{w:15,d:10,e:3.67,r:2.3,bays:4,wall:granite,kind:stone,flue:false}))
 rail(0,0,7.44,47)
 // Open platform, trussed canopy above the moving rack train.
 box(0,-.64,-6.15,55,1.28,3,granite,stone)
 box(0,-3.15,5.8,46,6.18,3.8,granite,stone)
 box(0,-.05,5.8,46,.13,3.8,white,snow)
 roof(2,5.24,-8,40,7,1.52)
 for(let x=-17;x<23;x+=4.75){
  for(const z of [-5,-11]){
   box(x,2.60,z,.19,5.46,.19,iron)
   beam([x,4.13,z],[x,5.23,z+(z===-5?-1:1)],.14,iron,1)
  }
  beam([x,5.14,-11],[x,5.14,-5],.15,iron,1)
  beam([x,5.14,-11],[x,6.62,-8],.15,iron,1)
  beam([x,5.14,-5],[x,6.62,-8],.15,iron,1)
 }
 at(21.3,0,-8,-half,()=>sign('MONTENVERS',0,5.10,.04,4.38,.73,white,iron))
}
function requin(b){
 const {at,box,loft,quad,face,beam,roof,windowBay,door,sign,rail,chimney}=b
 const gneiss=0x938a7e,lintel=0xc4b9a6,oxblood=0x882e26,larch=0xa7754b
 // The survey point sits near eaves height. All dimensions below are
 // measured from the walking surface of the terrace, at 2517.22 m.
 at(0,-6.1,0,0,()=>{
  // The tall end gable abuts a lower wing with its ridge at right angles.
  function shell(w,d,e,r){
   box(0,-6.2,0,w,12.4,d,0x70685f,stone)
   box(0,e/2,0,w,e,d,gneiss,stone)
   loft(0,e,0,w,d,0,e+r,0,w,.001,gneiss,stone)
   roof(0,e-.12,0,w+.94,d+.92,r+.22,0,.31)
   for(const s of sides){
    box(0,e-.25,s*(d/2+.055),w+.42,.21,.23,umber,boards,1)
    row(Math.ceil(w/.8),w,x=>box(x,e-.26,s*(d/2+.24),.135,.19,.48,wood,0,2))
    for(const k of sides){
     // Alternating long and short dressed blocks wrap each external corner.
     for(let i=0;i<Math.floor(e/.4);i++){
      const length=i%2?.28:.49
      box(k*(w/2-length/2+.038),i*.4+.2,s*(d/2+length/2-.49),
       length,.365,1.06-length,i%3?granite:lintel,stone,2)
     }
    }
   }
  }
  at(-4.2,0,0,half,()=>shell(10.6,7.6,6.21,2.09))
  at(3.95,0,-.05,0,()=>shell(8.7,9.6,5.54,1.71))
  chimney(-5.1,8.61,-2.16,.64)
  chimney(6.91,7.86,-.9,.45)
  beam([-2.03,7.22,-3.3],[-2.03,10.02,-3.3],.056,iron,1)
  for(const y of [9.47,9.87])box(-2.03,y,-3.3,.9,.035,.038,iron,0,2)

  function bay(x,y,w=.89,h=1.21){
   windowBay(x,y,0,w,h,oxblood,cream)
   box(x,y+h/2+.19,.049,w+.51,.16,.17,lintel,stone,2)
   for(const k of sides){
    const u=x+k*(w*.75+.13)
    beam([u-w*.19,y-k*h*.30,.08],[u+w*.19,y+k*h*.30,.08],.052,0xb14a32)
   }
  }
  // Photovoltaic banks on the gable, flanking the dormitory window.
  at(-4.2,0,5.3,0,()=>{
   for(const s of sides){
    bay(s*2.31,1.44,.95,1.37)
    const x=s*2.04
    box(x,4.76,.13,2.85,1.76,.19,iron,0,1)
    row(3,2.79,(dx,i)=>{
     face(x+dx,4.76,.234,.901,1.68,i===1?0x233d59:0x1d344c,panel)
     for(const k of sides)face(x+dx+k*.145,4.76,.24,.009,1.65,0x62768b,0,2)
    })
    box(x,5.66,.14,2.9,.075,.22,white,snow,2)
    beam([0,8.23,.38],[4.18*s,5.98,.38],.23,wood,1)
    beam([2.68*s,6.07,.2],[1.45*s,7.23,.2],.145,umber,1)
   }
   box(0,6.06,.21,8.14,.24,.24,umber,boards,1)
   box(0,7.09,.21,.19,2.15,.24,wood,0,1)
   for(const s of sides)windowBay(.69*s,6.83,.03,.64,.65,0,umber)
   windowBay(0,4.72,0,.78,1.49,0,umber)
   door(0,.11,0,0x743c26)
   for(const s of sides)box(s*.82,1.17,.085,.19,2.34,.22,lintel,stone,1)
   box(0,2.47,.12,2.13,.21,.33,lintel,stone,1)
   box(0,3.24,.14,6.16,.82,.16,umber,boards,1)
   sign('REFUGE DU REQUIN',0,3.24,.235,5.97,.68,cream,oxblood)
   sign('2516 m',0,2.49,.309,1.15,.29,cream,iron)
   for(const s of sides){
    box(s*1.14,2.18,.19,.18,.27,.15,0xf5c776,251,2)
    box(s*1.14,2.34,.19,.25,.07,.22,iron,0,2)
   }
  })
  at(-4.2,0,-5.3,Math.PI,()=>{
   for(const y of [1.46,4.49])row(3,7.04,x=>bay(x,y,.76))
   windowBay(0,6.78,0,.71,.83,0,umber)
  })
  at(-8,0,0,half,()=>{for(const y of [1.52,4.51])row(4,10.15,x=>bay(x,y))})
  at(8.3,0,-.05,-half,()=>{
   for(const y of [1.41,4.05])row(3,9.1,x=>bay(x,y))
   windowBay(0,6.07,0,.79,.69,0,umber)
  })
  at(3.95,0,-4.85,Math.PI,()=>{for(const y of [1.41,4.05])row(4,8.31,x=>bay(x,y,.67))})
  // Shallow covered gallery. Clear the dining windows and their shutters.
  at(3.95,0,4.75,0,()=>{
   for(const y of [1.42,4.06])row(3,8.31,x=>bay(x,y,1.02,y<2?1.32:1.04))
   for(const x of [-4.16,-1.36,1.36,4.16]){
    box(x,1.19,1.25,.148,2.38,.16,wood,planks,1)
    beam([x,1.76,1.23],[x,2.56,.36],.125,wood,1)
    box(x,.15,1.25,.205,.3,.22,iron,0,2)
   }
   box(0,2.42,1.27,8.75,.2,.17,umber,boards,1)
   for(const h of [0,.16])quad([-4.4,2.54+h,1.56],[4.4,2.54+h,1.56],
    [4.4,2.94+h,0],[-4.4,2.94+h,0],h?white:slate,h?snow:zinc,1)
   box(0,2.61,1.56,8.8,.18,.1,slate,0,1)
   box(0,2.72,1.56,8.8,.065,.115,white,snow,1)
   for(const s of sides)box(s*4.29,2.59,.18,.105,5.22,.11,slate,0,2)
  })
  // Exposed solar collectors follow the roof pitch just above the snow.
  row(6,6.48,(x,i)=>{
   const l=x+3.36-.519,r=l+1.038
   quad([l,6.22,4.08],[r,6.22,4.08],[r,7.37,.94],[l,7.37,.94],
    i%2?0x243553:0x233950,panel,1)
   for(const u of [l,r])beam([u,6.22,4.08],[u,7.37,.94],.036,slate)
  })

  // Granite retaining wall and a short timber cantilever. The first
  // strip also bridges the setback in front of the dining room.
  box(0,-6.32,8.49,17.58,12,7.53,0x766e65,stone)
  box(0,-.235,8.87,18,.29,8.26,umber,boards)
  box(0,-.049,8.87,18,.078,8.26,wood,0,1)
  row(36,8.26,(z,i)=>box(0,-.045,8.87+z,18,.09,.221,
   [0x966b4d,0x886047,0x996c49,0x926446,0x815b43][i%5],249,1))
  row(10,17.9,x=>{
   box(x,-.45,12.46,.17,.22,1.08,wood,0,1)
   beam([x,-1.45,12.21],[x,-.51,12.88],.14,umber,1)
  })
  // Continuous front guardrail. The approach is now on the left end.
  rail(0,0,12.87,17.78,iron)
  box(0,1.06,12.87,17.88,.086,.14,wood,0,2)
  box(0,1.117,12.87,17.88,.037,.13,white,snow,2)
  const {edge,center,halfWidth,length,drop}=gate
  function guard(side,start,end){
   at(side*8.89,0,(start+end)/2,half,()=>rail(0,0,0,end-start,iron))
   row(Math.ceil((end-start)/.8),end-start,(z,i)=>{
    const h=.12+.06*Math.sin(i*1.98+side),w=.39+.175*Math.cos(i*1.4)
    const v=z+(start+end)/2
    loft(side*8.73,-.03,v,w+.24,.76,side*8.78,h,v,w*.55,.6,white,snow,2)
   })
  }
  guard(1,4.9,12.87)
  guard(-1,4.9,center-halfWidth-.1)
  guard(-1,center+halfWidth+.1,12.87)
  // Rotate just the ramp back towards the glacier. Its local +Z points
  // out through the gate, along the same grade used by the boot track.
  at(edge,0,center,half,()=>{
   const ramp=(x,z)=>[x,-z*drop/length,z]
   for(let i=0;i<20;i++){
    const z=i*length/20,end=(i+1)*length/20
    quad(ramp(-halfWidth,end),ramp(halfWidth,end),ramp(halfWidth,z),ramp(-halfWidth,z),
     [0x996c49,0x815b43,0x926446,0x896147][i%4],0,1)
   }
   for(const s of sides){
    const x=s*halfWidth
    quad(ramp(x,0),ramp(x,length),[x,-drop-.12,length],[x,-.12,0],wood,0,1)
   }
   box(0,-drop-.06,length,halfWidth*2,.12,.008,wood,0,1)
   for(const x of [-.98,0,.98])beam([x,-.15,0],[x,-drop-.15,length],.16,umber,1)
  })
  // The three visitors share this five-metre seat.
  box(0,.386,8.5,5,.108,.45,larch,boards,1)
  box(0,.214,8.5,4.53,.125,.095,wood,boards,1)
  for(const x of [-2.26,0,2.26]){
   box(x,.168,8.5,.165,.336,.396,wood,planks,1)
   box(x,.386,8.73,.038,.038,.014,iron,0,2)
  }
  // A vacuum flask and two enamel cups on the free end of the bench.
  at(-2.24,.44,8.5,0,()=>{
   function cylinder(x,z,y,h,r,col){
    const p=(a,t)=>[x+r*Math.cos(a),t,z+r*Math.sin(a)]
    for(let i=0;i<12;i++){
     const a=i*Math.PI/6,b=a+Math.PI/6
     quad(p(a,y),p(a,y+h),p(b,y+h),p(b,y),col,0,2)
     quad([x,y+h,z],p(a,y+h),p(b,y+h),[x,y+h,z],col,0,2)
    }
   }
   cylinder(-.1,-.03,0,.29,.052,0xab2822)
   cylinder(-.1,-.03,.29,.022,.044,iron)
   cylinder(-.1,-.03,.312,.058,.048,0xc0c6c7)
   for(const z of [-.08,.085]){
    cylinder(.072,z,0,.083,.05,cream)
    cylinder(.072,z,.083,.006,.052,iron)
    cylinder(.072,z,.089,.002,.046,0x522917)
    box(.132,.043,z,.041,.046,.017,cream,0,2)
   }
  })
  // Trestle tables, two benches apiece. Leave the main doorway clear.
  for(const s of sides)at(s<0?-6.1:5.57,0,s<0?11.15:10.04,-s*.068,()=>{
   for(const k of sides){
    box(0,.423,k*.808,2.72,.092,.33,larch,0,2)
    box(k*.94,.318,0,.106,.12,1.85,wood,0,2)
    for(const t of sides)beam([k*.94,0,t*.66],[k*.94,.737,t*.206],.11,wood)
   }
   row(5,.9,(z,i)=>box(0,.766,z,2.72,.077,.171,i%2?oak:larch,0,2))
   box(.71,.96,-.13,.106,.31,.106,s<0?red:slate,250,2)
   box(.71,1.13,-.13,.088,.05,.088,iron,0,2)
   for(const k of sides){
    box(k*.44,.86,k*.16,.109,.11,.11,cream,0,2)
    box(k*.44,.917,k*.16,.093,.008,.094,umber,0,2)
    box(k*.44+.068,.86,k*.16,.038,.052,.025,cream,0,2)
   }
  })
  // A pair of chalk slates on a timber easel beside the entrance.
  at(-1.63,0,6.29,-.16,()=>{
   for(const s of sides)for(const k of sides)beam([s*.47,0,k*.32],[s*.47,1.38,0],.065,oak)
   box(0,.843,.13,1.035,1.09,.09,oak,0,2)
   face(0,.842,.18,.932,1,0x282e2e,0,2)
   const menu=['À LA CARTE','Soupe','Omelette','Tarte du jour']
   menu.forEach((name,i)=>
    sign(name,0,1.211-.218*i,.19,.85,i?.14:.18,i?cream:0xfbc56b,0x282e2e))
  })
  // Paired skis with turned tips, heel pieces and poles leaning into the rack.
  at(7.31,0,7.37,.1,()=>{
   for(const s of sides)box(s*1.09,.54,0,.106,1.08,.14,wood,0,2)
   box(0,1,0,2.38,.13,.105,oak,0,2)
   row(3,2.12,(x,i)=>{
    const tint=[0xb23027,0xd78f32,0x1f5866][i],h=1.64+.057*i
    for(const s of sides){
     const a=x+s*.074,t=a+.048*(i-1)
     const blade=(u,y,z,U,Y,Z,w,col)=>quad([u-w,y,z],[u+w,y,z],[U+w,Y,Z],[U-w,Y,Z],col,0,2)
     blade(a,0,.31,t,h,.01,.054,tint)
     blade(t,h,.01,t,h+.13,.089,.057,tint)
     blade(t,h+.13,.089,t,h+.163,.12,.041,iron)
     for(const y of [.61,.94])box(a+(t-a)*y/h,y,.335-.3*y/h,.083,.087,.09,iron,0,2)
    }
    beam([x+.235,0,.4],[x+.151,1.27,.04],.019,slate)
    box(x+.151,1.25,.04,.046,.16,.052,iron,0,2)
   })
  })
 })
}
function mottets(b){
 lodge(b,{w:8.28,d:5.68,e:3.28,r:1.88,bays:3,kind:boards,ends:0,wall:wood,trim:umber})
 b.at(-4.14,0,0,half,()=>{
  b.door(1.56,.04,.05)
  b.face(-.68,1.58,.08,2.92,1.27,iron,glass)
  b.box(-.68,.92,.34,3.34,.16,.78,oak)
  b.sign('BUVETTE DES MOTTETS',0,2.83,.21,4.74,.51)
  b.beam([0,5,0],[0,6.52,0],.07)
  for(let j=0;j<3;j++)b.face(.22+j*.44,6.08,0,.44,.74,[0x224684,white,red][j])
 })
}
function lacBlanc(b){
 lodge(b,{w:14.4,d:10.3,e:5.35,r:2.2,bays:5,n:2,wall:umber,lower:granite,trim:wood,terrace:2.35,name:'REFUGE DU LAC BLANC'})
 b.chimney(2.7,7.54,.41,1.12)
}
function balme(b){
 lodge(b,{w:16.5,d:10.8,e:5.66,r:2.42,bays:4,n:2,wall:0xb8ae96,kind:stone,shutters:red,trim:umber,ends:0,entry:false})
 for(const s of sides)b.at(s*8.25,0,0,-s*half,()=>{
  for(const y of [1.38,4.18])row(3,10.36,(x,i)=>{
   if(i===1&&y<2)b.door(x,.04,0,red)
   else b.windowBay(x,y,0,1.15,1.43,red,umber)
  })
  b.rail(0,.04,2.55,9,red)
 })
}
function joran(b){
 lodge(b,{w:41,d:15.5,e:5.4,r:4.2,bays:11,n:2,wall:wood,kind:boards,glazed:true,trim:oak})
 for(const s of sides)b.at(14*s,0,7,half,()=>{
  lodge(b,{w:13,d:11.2,e:3.78,r:3.35,bays:4,wall:wood,glazed:true,trim:oak,flue:false})
  b.at(6.5,0,0,-half,()=>{
   b.door(0,0,.1)
   b.at(0,0,2,half,()=>b.roof(0,3.62,0,5.8,5.52,1.5))
   for(const x of [-2.5,2.5])b.beam([x,2.52,4.5],[.55*x,3.62,4.5],.15,oak)
   for(const x of [-2.5,2.5])b.box(x,1.8,4.5,.27,3.64,.27,wood)
   b.sign('PLAN JORAN',0,3.01,4.58,4.78,.85,cream,0x244545)
  })
 })
 b.deck(0,.08,10.52,15.8,5.4,wood,4)
}
function prarion(b){
 lodge(b,{w:27,d:14,e:8.71,r:2.6,n:3,bays:9,wall:umber,lower:0xc9bca1,kind:boards,glazed:true,terrace:4})
 b.box(0,5.25,7.1,27.15,1.18,.27,cream)
 b.sign('HÔTEL  ·  RESTAURANT  LE PRARION',0,5.25,7.28,24.4,1.16,iron,cream)
 b.rail(0,5.92,7.31,26.8,umber,.83)
 b.at(0,0,-10.65,0,()=>lodge(b,{w:19,d:7.4,e:3.64,r:1.99,wall:oak,flue:false}))
}
// These two retain the snow-fitted ridgeShelters foundations and roofs.
// Clad the measured gable boxes, leaving the stone below the floor exposed.
function simond(b){
 const cladding=0x59453a
 b.box(0,1.35,0,10.17,2.7,4.58,cladding,boards)
 for(const s of sides)b.at(0,0,s*2.29,s<0?Math.PI:0,()=>{
  for(const x of [-4.94,-2.61,.12,2.56,4.94])b.box(x,1.34,.04,.108,2.67,.11,iron,0,1)
  for(const x of [-3.84,-1.23,1.39])b.windowBay(x,1.54,0,1.11,.8,0,slate)
  if(s===1){
   b.door(3.83,.08,0,wood)
   b.sign('ABRI SIMOND',1.31,2.31,.1,2.37,.39,iron,cream)
   b.deck(0,.01,.74,10.1,1.52,iron,0,true)
  }
 })
 b.chimney(-3.24,3.98,0,.36)
}
function ridgeCabin(b){
 b.box(0,1.36,0,4.46,2.72,3.65,0x939698,zinc)
 b.at(0,0,-1.825,Math.PI,()=>{
  b.windowBay(-.93,1.63,.02,.72,.72,0,slate)
  b.door(.8,.03,.02,red)
 })
 b.at(2.23,0,0,-half,()=>b.windowBay(0,1.66,0,.82,.67,0,iron))
 for(const s of sides)b.box(s*2.14,1.32,1.84,.104,2.71,.15,iron,0,1)
}
// Nid d’Aigle. The IGN outline follows two arcs with different eave
// heights. Fan the roof segments towards a ridge above the uphill side.
function nid(b){
 const {sin,cos,PI}=Math,n=24,r=8.21,step=2*PI/n
 const corner=(a,R,Y)=>[-R*sin(a),Y,R*cos(a)]
 const eave=a=>4.53-1.83*cos(a)
 for(let i=0;i<n;i++){
  const a=i*step,l=a-step*.5,h=a+step*.5
  const p=(u,v)=>corner(u,r,v)
  b.quad(p(l,-8),p(h,-8),p(h,0),p(l,0),granite,stone)
  b.quad(p(l,0),p(h,0),p(h,eave(h)),p(l,eave(l)),oak,planks)
  const lip=(u,y)=>corner(u,r+.65,eave(u)+y)
  b.quad(lip(l,-.06),lip(h,-.06),lip(h,.21),lip(l,.21),slate)
  const peak=[0,5.48,-1.62]
  b.quad(lip(l,.21),lip(h,.21),peak,peak,white,snow)
  b.at(...corner(a,r*cos(step/2),0),a,()=>{
   b.box(1.05,eave(l)/2,.022,.096,eave(l),.142,umber,0,1)
   if(i===2)b.door(0,.01,0,red)
   else if(cos(a)>-.27)b.windowBay(0,1.42,.022,1.55,1.34,0,umber)
   if(cos(a)<.16)b.windowBay(0,3.54,.02,1.19,.74,0,umber)
   if(i===0)b.sign('NID D’AIGLE',0,2.4,.13,2.03,.39,cream,umber)
   if(i>=19&&i<=21)b.face(0,2.8,.084,1.85,.94,0x263e59,panel)
  })
 }
 b.chimney(2.4,5.81,-2.05,.51)
 b.box(0,-5.05,9.45,17.1,10.05,6.14,granite,stone)
 b.deck(0,.01,9.45,17,6.14,wood,5)
}
function vallot(b){
 const shell=0xbcc3ca
 b.box(0,-.22,0,6.12,.41,4.52,iron)
 b.box(0,1.58,0,6.1,3.16,4.5,shell,zinc)
 b.loft(0,3.16,0,6.1,4.5,0,3.84,0,6.1,.001,shell,zinc)
 b.roof(0,3.12,0,6.34,4.73,.79,0,.11)
 for(const s of sides){
  for(const x of [-2.64,0,2.64]){
   b.box(x,-4.28,s*1.72,.24,8,.24,iron)
   b.beam([x,-.32,s*1.74],[x,-2.61,-s*1.74],.12,iron,1)
  }
  b.at(0,0,s*2.25,s===1?0:Math.PI,()=>{
   for(const x of [-1.52,1.52])b.windowBay(x,1.86,0,.69,.78,0,slate)
   for(let j=1;j<=6;j++)b.face(0,.46*j,.012,6.1,.036,slate)
  })
 }
 b.at(3.05,0,0,-half,()=>{
  b.door(0,.04,0,slate)
  b.box(0,-.07,.62,1.83,.18,1.25,iron)
  for(const x of [-.4,.4])b.box(x,-1.7,1.14,.065,4.3,.065,iron)
  for(let i=0;i<13;i++)b.box(0,-i*.29,1.14,.88,.056,.055,iron)
 })
}
function laCha(b){
 lodge(b,{w:15.5,d:10.85,e:5.12,r:2.24,n:2,bays:4,lower:granite,wall:oak,kind:boards,ends:0,shutters:wood})
 b.at(7.75,0,0,-half,()=>{
  for(const y of [1.32,3.98])row(3,10,(x,i)=>{
   if(i===1&&y<2)b.door(x,0,0)
   else b.windowBay(x,y,0,1.14,1.19,oak,umber)
  })
  b.sign('LA CHA',0,2.84,.14,3.2,.56)
  b.deck(0,.01,2.05,10.4,4.1,wood,3)
 })
 b.at(-1,.03,7.37,0,()=>lodge(b,{w:13.6,d:4.15,e:2.87,r:1.04,kind:boards,flue:false}))
}

// Match each replacement only to the surveyed shell(s) that belong to it.
// The small second Lac Blanc building is missing in the sector margin.
const surveyed=(x,z,y,a,draw,also=[])=>({x,z,y,a,draw,shells:[[x,z],...also]})
const slope=(x,z,offset,a,draw,also=[])=>({x,z,offset,a,draw,lodges:[[x,z],...also]})
const chalet=opts=>b=>lodge(b,opts)
export const mountainHomes=[
 {x:-5285,z:4419,y:2414.29,a:.61,draw:nid},
 {x:1225.25,z:1994.25,a:-.542,draw:simond,ridge:true},
 {x:1214.75,z:2011.375,a:1.221,draw:ridgeCabin,ridge:true},
 surveyed(1300.125,2190.125,3600,-.54,cosmiques),
 surveyed(3408.125,-4607.125,1909.58,-1.082,hotel,[[3400.25,-4592.25]]),
 surveyed(3442.875,-4423.875,1914.17,-1.803,trainStation,[[3435.625,-4422.125],[3444.875,-4408.75],[3438.125,-4437.5]]),
 surveyed(3407.75,-4564.75,1917.8,-1.14,chalet({w:13.6,d:8.3,e:5.25,r:2.16,n:2,wall:granite,kind:stone,hip:3.34,shutters:umber})),
 surveyed(3402.75,-4551.25,1919.44,.88,chalet({w:9.75,d:5.82,e:2.94,r:1.34,bays:3,wall:granite,kind:stone,trim:umber,flue:false,name:'TEMPLE DE LA NATURE'})),
 surveyed(-1117,6105.125,4361.35,-.84,vallot),
 surveyed(-1112.375,6092.125,4358.83,-.64,chalet({w:5.48,d:3.64,e:2.25,r:.68,bays:2,ends:0,kind:zinc,wall:slate,flue:false})),
 // A few metres east of the centroid to keep the illustrated ascent clear.
 {x:-1115.7,z:6067,y:4347.35,a:-1.318,shells:[[-1121.75,6067]],draw:chalet({w:8.11,d:4.34,e:3.65,r:1.04,bays:3,ends:1,wall:0x848582,kind:zinc,trim:iron,flue:false})},
 surveyed(3332.25,-4580.75,1907.82,-.166,chalet({w:25,d:7.85,e:5.86,r:2.47,n:2,bays:8,wall:0x908679,kind:stone,trim:iron,glazed:true,flue:false,name:'GLACIORIUM'})),
 surveyed(-2742.375,-4333.875,2506.03,-.52,chalet({w:7.45,d:6.43,e:3.68,r:1.87,bays:3,wall:umber,kind:boards,trim:oak,name:'CABANE DU BRÉVENT'})),
 surveyed(-2761.875,-4332,2510.39,.79,chalet({w:7.68,d:6.62,e:3.45,r:1.75,bays:3,wall:granite,kind:stone,trim:wood,flue:false,entry:false})),
 surveyed(947,-7440.125,1878.45,.89,chalet({w:16.55,d:9.78,e:5.78,r:2.65,bays:5,n:2,wall:wood,lower:granite,trim:oak,shutters:umber,terrace:2.43,name:'LA FLÉGÈRE'}),[[953.375,-7445.375]]),
 surveyed(944.375,-7455.375,1880.04,.93,chalet({w:16.66,d:8.21,e:3.59,r:2.33,bays:5,wall:wood,kind:boards,trim:umber,flue:false})),
 surveyed(-562.625,3020.5,3049.46,-1.147,mulets),
 surveyed(refuge.x,refuge.z,refuge.deck+6.1,refuge.angle,requin),
 surveyed(3388.25,-5343,1622.06,1.344,mottets),
 surveyed(-1753.375,-4857.125,2062.79,-.64,chalet({w:22,d:17,e:6.14,r:3.84,n:2,bays:7,wall:wood,kind:boards,terrace:4,glazed:true,name:'ALTITUDE 2000'})),
 surveyed(-1517.75,-4680.625,2016.15,-.72,chalet({w:22,d:13.96,e:3.56,r:3.22,bays:7,wall:granite,kind:stone,terrace:4.45,glazed:true,trim:oak,name:'LA BERGERIE DE PLANPRAZ'})),
 surveyed(859.625,-7478.875,1889.51,-.22,chalet({w:18.1,d:8.35,e:3.68,r:2.23,bays:7,wall:umber,glazed:true,terrace:3.85,name:'L’ADRET'})),
 slope(1183.5,-9865.3,1.25,.92,lacBlanc),
 {x:1199,z:-9854,offset:.85,a:.71,draw:chalet({w:9.2,d:7.7,e:4.52,r:1.91,n:2,bays:3,trim:umber,flue:false})},
 slope(-727.1,-12141.2,-.77,-2.259,chalet({w:18.9,d:7,e:4.95,r:.78,n:2,bays:5,lower:0x807368,shutters:umber,trim:umber,terrace:2.55,name:'PIERRE À BÉRARD'})),
 slope(975,-7909,.36,-.68,chalet({w:26.3,d:9.83,e:3.87,r:2.47,bays:7,kind:boards,glazed:true,trim:umber,terrace:4.05,name:'LA CHAVANNE'})),
 slope(-72,-8377.3,.32,.736,chalet({w:27.5,d:13.6,e:4.3,r:2.54,bays:8,wall:slate,kind:zinc,trim:iron,glazed:true,flue:false})),
 slope(-222,-8366.3,.1,-.131,chalet({w:7.7,d:7.1,e:3.21,r:1.4,bays:3,wall:wood,glazed:true,name:'INDEX'})),
 slope(6253.5,-8907.1,.38,1.175,chalet({w:18.2,d:10.7,e:8.3,r:2.43,n:3,bays:5,shutters:oak,trim:umber,wall:granite,kind:stone,name:'CHALET REFUGE DE LOGNAN'})),
 slope(4567.6,-8354,1.58,-.266,joran),
 slope(6977.5,-15157.2,.97,-.395,balme),
 slope(5972.3,-13643.1,.65,1.813,chalet({w:31,d:17.5,e:4.48,r:2.94,bays:10,wall:wood,kind:boards,hip:6.9,terrace:3.45,glazed:true,name:'CHARAMILLON'})),
 slope(6168.3,-13892.2,.22,Math.PI+.092,chalet({w:10.43,d:7.51,e:3.18,r:2.3,bays:3,wall:granite,kind:stone,trim:umber,name:'LES ÉCURIES'})),
 slope(-9100.1,1440,.68,2.102,prarion),
 slope(-10112.2,1034.6,.24,-1.48,laCha,[[-10107,1041.6],[-10106.9,1037.1]]),
 slope(-8294.6,1405.7,1.91,1.425,chalet({w:16.4,d:11.7,e:5.64,r:2.68,n:2,bays:5,kind:boards,lower:granite,glazed:true,terrace:3.35,name:'LE HORS PISTES'})),
 slope(-10916.3,744.3,.45,1.77,chalet({w:12,d:10,e:3.85,r:2.48,wall:umber,kind:boards,glazed:true,terrace:3.95,name:'LA TANIÈRE'})),
 slope(-8228.2,1447.1,.26,-1.902,chalet({w:12.7,d:10.5,e:3.46,r:2.28,wall:oak,trim:umber,terrace:3.42,name:'LA FRÉ’MI'})),
 slope(-8346.6,2280,.29,-2.624,chalet({w:9.9,d:8.6,e:3.06,r:1.93,bays:3,kind:boards,wall:umber,shutters:oak,name:'LE DÉLEVRET'}))
]
const shellKeys=new Set(mountainHomes.flatMap(s=>s.shells||[]).map(([x,z])=>x+','+z))
export const replacesShell=(x,z)=>shellKeys.has(x+','+z)
// Replace the low trackside huts with platforms and waiting rooms.
shellKeys.add('233,-3242')
const replacements=new Set(mountainHomes.flatMap(s=>s.lodges||[]).map(([x,z])=>x+','+z))
// The valley station models include the surveyed houses at both ends.
replacements.add('-5686.6,265.8')
replacements.add('4087.2,-15672.7')
replacements.add('-7057.3,2608')
replacements.add('-8386.8,2255.5')
export const replacesLodge=(x,z)=>replacements.has(x+','+z)
let catalogue
export function makeHomes(){
 if(catalogue)return catalogue
 const labels=[]
 const models=mountainHomes.map(site=>{
  const b=drawing(labels)
  site.draw(b)
  return {...site,g:b.geometry()}
 })
 return catalogue={labels,models}
}
// Oriented envelopes for the ski and lift cameras. The centre of a
// building with a wing or a veranda differs from its surveyed anchor.
export function homeBounds({x,z,a,g,y,offset=0},ground){
 const {min,max}=g.boundingBox,u=(max.x+min.x)/2,v=(max.z+min.z)/2
 const c=Math.cos(a),s=Math.sin(a)
 return [x+c*u-s*v,(y??ground(x,z)+offset)+max.y,z+s*u+c*v,(max.x-min.x)/2,(max.z-min.z)/2,c,s]
}
// Near-field occlusion from the front wall, benches and trestle tables.
const terraceWood=`
  }else if(code==249){
   vec2 q=local.xz;
   float shade=1.-smoothstep(5.,6.9,q.y);
   vec2 b=max(abs(q-vec2(0.,8.5))-vec2(2.42,.14),0.);
   shade+=.77*(1.-smoothstep(0.,.59,length(b)));
   vec2 table=max(abs(vec2(abs(q.x)-(q.x<0.?6.1:5.57),q.y-(q.x<0.?11.15:10.04)))-vec2(1.28,.88),0.);
   shade+=.76*(1.-smoothstep(0.,.63,length(table)));
   vec2 uv=q*vec2(.45,4.35);
   float grainLine=texture2D(grain,uv*.08).r-.5;
   c*=1.+grainLine*.31-.235*smoothstep(.874,.999,abs(fract(uv.y-.08)-.5)*2.);
   c*=1.-.49*min(1.,shade);
`
export function mountainScene(scene,camera,u,extra,vertices,shells,ground){
 const canopy=shells.find(s=>s.x===233&&s.z===-3242)
 if(canopy)vertices.fill(0,canopy.a,canopy.b)
 const {labels,models}=makeHomes(),mat=mountainMaterial(labels,u,extra,undefined,terraceWood),placed=[]
 for(const site of models){
  const {g,x,y,z,a}=site
  const mesh=new T.Mesh(g,mat)
  const floor=site.ridge?shells.find(s=>s.x===x&&s.z===z).ridgeFloor:y
  placed.push({...site,mesh,y:floor})
  mesh.position.set(x,y??0,z);mesh.rotation.y=-a
  mesh.layers.enable(1);scene.add(mesh)
  for(const [X,Z] of site.shells||[]){
   const shell=shells.find(s=>s.x===X&&s.z===Z)
   if(!shell)continue
   shell.top=Math.max(shell.top,y+g.boundingBox.max.y)
   vertices.fill(0,shell.a,shell.b)
  }
 }
 return ()=>{
  for(const {mesh,x,y,z,g,offset} of placed){
   const dx=camera.position.x-x,dz=camera.position.z-z
   if(dx*dx+dz*dz>4500**2){mesh.visible=false;continue}
   // Follow the same sector fade used under the skis, even in the
   // overlapping margins of Bérard and Brévent.
   mesh.position.y=y??ground(x,z)+offset
   const d=camera.position.distanceTo(mesh.position)-g.boundingSphere.radius
   mesh.visible=d<4350
   g.setDrawRange(0,g.userData.counts[d<290?2:d<1120?1:0])
  }
 }
}
