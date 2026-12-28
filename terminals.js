// The forward (+z) edge is the open side facing the line. All dimensions
// are in metres relative to rope height at the terminal. The slots at the
// front of the deck let descending cars pass below the loading floor.
const alloy=0xb7c4c8,ink=0x202c36,black=0x111921,steel=0x596c78,silver=0xadbcc3,snow=0xf5f9fa,
 wood=0xb0784d,oak=0x815134,concrete=0x93918c,plum=0x783744,safety=0xf9b428,
 blue=0x1b4058,glass=0x294350,red=0xb33629,sides=[-1,1],pi=Math.PI
const timber=[0xa7754e,0xb1845b,0x956244,0x976f4d,0xaa7c58,0xb07950,0x996543]
function rail({rod:r,block:b},x,z,X,Z,y){
 const n=Math.ceil(Math.hypot(X-x,Z-z)/1.44)
 for(const h of [.46,.79,1.053])r(h===1.053?silver:steel,[x,y+h,z],[X,y+h,Z],h===1.053?.064:.031)
 for(let j=0;j<=n;j++)b(steel,x+(X-x)*j/n,y+.532,z+(Z-z)*j/n,.056,1.075,.059)
}
function sign({block:b,transfer},key,x,y,z,w,h,bg=ink){
 b(bg,x,y,z,w,h,.106);transfer(key,x,y,z+.064,w*.937,h*.84)
}
function steps(R,x,y,z,n){
 const {rod:r,block:b}=R
 for(let j=0;j<n;j++){
  const h=y-j*.179
  b(steel,x,h-.061,z+j*.302,1.48,.142,.333)
  b(silver,x,h+.013,z+j*.302+.124,1.49,.029,.045)
  if(j%4===0)for(const s of sides)b(steel,x+s*.716,h+.478,z+j*.302,.062,1.035,.059)
 }
 for(const s of sides)for(const h of [-.202,.532,.996])
  r(h<0?ink:silver,[x+s*.712,y+h,z],[x+s*.712,y+h-.179*n,z+.302*n],h<0?.146:.054)
}
function platform(R,fine,tram,deck,top){
 const {block:b,tube:t,rod:r}=R
 const W=tram?7.34:6.11,gauge=tram?4.25:3.05,slot=tram?1.86:1.55,inner=gauge-slot,outer=gauge+slot
 b(concrete,0,deck-3.63,-8.41,W*2,7.02,12.65)
 b(0x42484a,0,deck-.128,-8.35,W*2+.19,.249,12.79)
 b(0x65696b,0,deck-1.11,1.1,inner*2,2.1,6.6)
 b(steel,0,deck-.118,1.047,inner*2,.24,6.49)
 for(const s of sides){
  const w=W-outer,x=s*(outer+w/2)
  b(0x667380,x,deck-.239,.88,w,.484,6.1)
  b(steel,x,deck-2.47,-.65,w*.73,4.62,.49)
  r(steel,[x,deck-4.3,-1.85],[x,deck-.28,3.54],.255)
  b(black,s*gauge,deck-.04,-5.7,slot*2,.106,7.43)
  if(!fine)continue
  for(const a of [-1,1]){
   const X=s*(gauge+a*(slot+.086))
   b(safety,X,deck+.026,-1.65,.098,.029,10.99)
   b(0xe1e0cf,X+s*a*.102,deck+.024,-1.65,.035,.024,10.99)
  }
  for(let j=0;j<21;j++)b(0x89969d,x,deck+.016,3.795-j*.29,w-.34,.025,.048)
  rail(R,s*(W-.121),-5.3,s*(W-.121),3.84,deck)
  rail(R,s*(W-.121),3.84,s*(outer+.12),3.84,deck)
  rail(R,s*(inner-.096),1.68,s*(inner-.096),4.17,deck)
  // Reader posts and waist-high turnstiles at the boarding edge.
  const gate=s*(inner-.37)
  b(steel,gate,deck+.584,.176,.239,1.176,.321)
  b(0xe55c29,gate,deck+1.116,.16,.27,.325,.364)
  b(ink,gate,deck+1.208,.361,.182,.107,.041,[-.12,0,0])
  b(0x98deab,gate,deck+1.225,.389,.137,.024,.021)
  t(black,gate,deck+.74,.357,.182,.122,.182,[pi/2,0,0])
  for(let i=0;i<3;i++)r(silver,[gate,deck+.74,.357],[gate-s*.518,deck+.74+.26*Math.cos(i*2.094),.357+.225*Math.sin(i*2.094)],.037)
  // Pairs of soft wheel guides at both edges of an arriving car.
  for(let k=0;k<6;k++){
   const Z=1.865-k*.714
   b(black,s*(outer+.042),deck-.22,Z,.145,.22,.341)
   t(steel,s*(outer-.022),deck-.187,Z,.129,.232,.129)
  }
  b(0x344653,s*(W-.61),deck+1.1,-3.98,.65,2.29,.17)
  b(0xe9f3ea,s*(W-.61),deck+1.28,-3.874,.525,.65,.031)
  for(let j=0;j<6;j++)b(steel,s*(W-.61),deck+1.46-j*.069,-3.851,.388,.016,.009)
 }
 if(!fine)return
 rail(R,-inner+.055,4.195,inner-.055,4.195,deck)
 b(ink,0,deck+.018,-3.1,1.28,.031,5.51)
 for(let i=0;i<14;i++)b(steel,0,deck+.041,-.538-.386*i,1.22,.013,.028)
 sign(R,top?'exit':'entry',0,deck+1.79,-2,1.334,.342,blue)
 for(const s of sides)b(steel,s*.583,deck+.874,-2.059,.063,1.825,.063)
}
function drive(R,fine,tram,deck,pigment){
 const {block:b,tube:t,rod:r}=R,L=tram?4.25:3.05
 const shaft=tram?-8.6:-6.15
 for(const s of sides){
  b(steel,s*L,.319,-3.27,.446,.317,7.2)
  b(black,s*L,.127,-3.32,.314,.111,7.24)
  for(const z of [tram?-8.74:-5.91,-2.6]){
   b(steel,s*.87,deck/2+.24,z,.395,1.17-deck,.641)
   b(silver,s*.87,deck+.42,z,.469,.824,.743)
   b(ink,s*(L*.61),.476,z,L*.962,.389,.411)
  }
  if(!fine)continue
  for(let j=0;j<10;j++){
   const z=-6.166+j*.673
   t(black,s*L,.218,z,.425,.196,.425,[0,0,pi/2])
   t(silver,s*L,.218,z,.253,.227,.253,[0,0,pi/2])
   t(steel,s*L,.218,z,.099,.251,.099,[0,0,pi/2])
   b(0x303c42,s*(L+.204),.26,z,.065,.411,.109)
  }
  b(silver,s*1.221,.133,-3.16,.042,.076,7.36)
  b(0xffe6b2,s*1.224,.073,-3.16,.075,.04,6.884)
  r(silver,[s*.88,deck+.93,-2.6],[s*1.542,.316,-2.36],.12)
 }
 // Detachable carriers roll off the rope at the mouth, around the
 // semicircular rail under the hood, then back onto the outbound rope.
 t(pigment,0,.389,shaft,L*1.91,.261,L*1.91)
 t(steel,0,.326,shaft,L*1.665,.342,L*1.665)
 t(ink,0,.355,shaft,.989,.836,.989)
 if(!fine)return
 for(let i=0;i<16;i++){
  const a=i*pi/8
  r(pigment,[0,.143,shaft],[L*.926*Math.sin(a),.143,shaft+L*.926*Math.cos(a)],.117)
 }
 if(!tram)for(let i=0;i<19;i++){
  const a=(i+.5)*pi/19
  t(black,L*Math.cos(a),.232,shaft-L*Math.sin(a),.364,.164,.364,[0,a,pi/2])
 }
}
function gable({block:b,prism,rod:r},fine,x,y,z,w,d,h,colour){
 const L=Math.hypot(w/2,h),slope=Math.atan2(h,w/2)
 const tri=[[x-w*.5,y],[x+w*.5,y],[x,y+h]]
 prism(oak,tri,z-d/2,d)
 for(const s of sides){
  b(colour,x+s*w/4,y+h/2+.051,z,L+.84,.32,d+.67,[0,0,-s*slope])
  b(snow,x+s*w/4,y+h/2+.32,z,L+.785,.263,d+.595,[0,0,-s*slope])
  b(steel,x+s*(w/2+.34),y-.07,z,.142,.226,d+.73)
  if(fine){
   for(let j=0;j<6;j++){
    const u=j/6
    r(wood,[x+s*w*.5*(1-u),y,z+d*.5+.108],[x+s*w*.5*(1-u),y+h*u,z+d*.5+.108],.088)
   }
   for(let j=0;j<9;j++)b(wood,x+s*w/4,y+h/2-.138,z-d/2+j*d/8,L+.88,.141,.174,[0,0,-s*slope])
   r(wood,[x,y+h-.14,z+d*.5+.246],[x+s*(w/2+.49),y-.38,z+d*.5+.246],.266)
   b(wood,x+s*w*.245,y+.053,z+d*.5+.183,w*.528,.258,.217)
  }
 }
}
function tramStation(R,kind,top,fine){
 const {block:b,rod:r}=R,brevent=kind==='brevent',belle=kind==='bellevue',deck=brevent?-6.6:-5.1
 const beam=belle?plum:brevent?0x754133:0x57595a,roof=belle?0x55625e:0x394751
 const face=top?4.42:2.41,cz=(face-14.4)/2,L=face+14.4,edge=brevent?3.5:belle?2.36:2.04
 platform(R,fine,true,deck,top)
 drive(R,fine,true,deck,red)
 b(concrete,0,deck/2,-13.95,14.57,-deck+2,.654)
 b(ink,0,deck+.941,-13.55,9.981,2.24,.104)
 b(beam,0,edge-.364,face,14.621,.932,.55)
 for(const s of sides){
  b(belle?wood:0x66544a,s*7.185,deck/2+edge/2,cz,.254,edge-deck,L)
  b(glass,s*7.33,deck+2.277,cz,.092,2.07,L-.59,null,1)
  for(let j=0;j<=6;j++){
   const z=face-j*L/6
   b(beam,s*7.17,deck/2+edge/2,z,.388,edge-deck,.331)
   if(fine){
    b(silver,s*7.361,deck+2.265,z,.134,2.136,.081)
    for(let i=0;i<8;i++)b(timber[i%7],s*7.34,edge-i*.236-.121,z-L/12,.086,.211,j===6?.104:L/6)
   }
  }
  // Twin channel portals, cross bracing, service balcony and stairs.
  for(const x of [2.089,6.572]){
   b(beam,s*x,(deck+edge)*.5,face,.327,edge-deck,.436)
   if(fine){
    for(const a of sides)b(beam,s*x+a*.207,(deck+edge)*.5,face+.14,.079,edge-deck,.448)
    b(steel,s*x,deck+.091,face,.645,.182,.67)
    b(0xe9ad22,s*x,deck+.603,face+.064,.409,.988,.42)
    for(const dy of [.4,.79])b(black,s*x,deck+dy,face+.285,.417,.098,.026)
   }
  }
  b(ink,s*7.953,deck-.221,cz,1.982,.396,L+.46)
  if(fine){
   r(beam,[s*6.75,deck+.33,face],[s*6.75,edge-.23,face-5.41],.183)
   rail(R,s*8.796,face+.188,s*8.796,-14.5,deck)
   rail(R,s*7.18,face+.188,s*8.793,face+.188,deck)
   for(let j=0;j<6;j++){
    const z=face-j*3.26
    r(beam,[s*7.13,deck-2.057,z],[s*8.777,deck-.25,z],.144)
   }
   for(let k=0;k<3;k++){
    const z=face-.401-k*1.42
    b(steel,s*4.25,edge-.744,z,4.066,.136,.113)
    b(0xffe9ba,s*4.25,edge-.875,z,2.38,.074,.171)
   }
  }
 }
 if(brevent){
  // The cantilever over the old concrete stack, with a glazed deck above it.
  b(ink,0,edge+.091,cz,15.46,.324,L+1.069)
  b(glass,0,edge+1.24,cz,14.162,2.174,L-.358,null,1)
  b(0x5e493d,0,edge+2.385,cz,15.09,.314,L+.408)
  b(snow,0,edge+2.682,cz,15.49,.319,L+.58)
  if(fine){
   for(let a=-5;a<=5;a++)b(alloy,a*1.376,edge+1.238,face-.136,.102,2.108,.163)
   for(const s of sides)for(let i=0;i<12;i++)b(steel,s*7.087,edge+1.28,face-.36-i*(L-.68)/11,.106,2.184,.121)
   rail(R,-7.42,face+.388,7.42,face+.388,edge+2.85)
   for(const s of sides)rail(R,s*7.42,-14.361,s*7.42,face+.388,edge+2.85)
  }
 }else gable(R,fine,0,edge,cz,14.92,L+.302,belle?2.047:1.547,roof)
 if(belle||!top){
  // Offset larch ticket and service volumes on a pale masonry plinth.
  const size=belle?2:1
  for(let j=0;j<size;j++){
   const x=11.624+j*5.96,y=deck+3.516-j*.873,z=-6.52-j*2.156,w=5.823
   b(0xc9c1ae,x,deck-3.264,z,w,6.57,10.966)
   b(wood,x,(deck+y)/2,z,w,y-deck,10.94)
   b(glass,x,deck+1.496,z+5.51,4.751,1.796,.148,null,1)
   if(fine)for(let k=-2;k<=2;k++)b(beam,x+k*1.04,deck+1.501,z+5.617,.079,1.986,.081)
   gable(R,fine,x,y,z,w+.14,11.284,1.392,roof)
  }
 }
 if(fine){
  sign(R,kind+(top?'Top':'Base'),0,edge-.359,face+.353,7.64,.844,belle?plum:ink)
  if(!top)steps(R,9.872,deck,-.974,25)
 }
}

// Slender glazed gable behind the equipment hood. The public hall and
// maintenance annex are offset to keep the turnaround clear.
function lodge(R,fine,kind,top,deck,side){
 const {block:b,rod:r}=R
 const W=kind==='flegere'?10.64:kind==='charamillon'?9.52:7.18
 const x=side*(W*.5+6.151),z=top?-9.814:-8.729,d=top?12.42:14.8
 const h=top?4.557:5.97,sill=deck+h,front=z+d*.5
 const upright=kind==='flegere'?0x514f47:0x654e3a
 b(concrete,x,deck-3.98,z,W,8.018,d)
 b(oak,x,deck+h/2,z,W,h,d)
 b(0x2a4554,x,deck+1.714,front+.011,W-.59,3.051,.109,null,1)
 b(glass,x+side*W*.5,deck+2.033,z,.112,2.788,d-.603,null,1)
 if(fine){
  for(let j=0;j<10;j++)b(upright,x+(W-.499)*(j/9-.5),deck+1.744,front+.089,.073,3.21,.134)
  for(let j=0;j<11;j++)b(steel,x+side*(W*.5+.036),deck+2.045,z+(d-.551)*(j/10-.5),.152,2.981,.106)
  for(let i=0;i<Math.floor((h-3.299)/.182);i++){
   const Y=deck+3.377+i*.182
   b(timber[(i*3)%7],x,Y,front+.047,W,.167,.096)
   b(timber[i%7],x+side*(W*.5+.032),Y,z,.097,.167,d)
  }
  for(const s of sides){
   b(wood,x+s*W*.424,deck+h*.5,front+.607,.296,h,.27)
   r(wood,[x+s*W*.424,sill-1.566,front+.607],[x+s*W*.27,sill+.048,front+.607],.176)
  }
  b(ink,x,deck-.122,front+.959,W+.354,.31,2.38)
  sign(R,top?'exit':'entry',x,deck+2.982,front+.23,1.98,.424)
  rail(R,x-.495*W,front+2.031,x+.141*W,front+2.031,deck+.038)
  steps(R,x+.331*W,deck+.026,front+2.123,top?17:20)
 }
 gable(R,fine,x,sill,z+.282,W+.312,d+1.859,kind==='charamillon'?1.93:1.55,0x41494b)
}
function gondolaStation(R,kind,top,fine){
 const {block:b,loft,rod:r,transfer}=R
 const prarion=kind==='prarion',balme=kind==='charamillon',val=kind==='vallorcine',plan=kind==='planpraz',flegere=kind==='flegere'
 const deck=-4.03,body=val||prarion?wood:balme?0x193650:flegere?0x303d43:0x5b6366
 const hood=val?1.961:prarion?2.287:2.581
 const radius=prarion?4.35:val?1.27:plan?.71:2.472
 const front=top?4.339:1.243,back=-12.982,mid=(front+back)*.5,L=front-back
 platform(R,fine,false,deck,top);drive(R,fine,false,deck,plan?red:safety)
 const segment=(y,o=0)=>[y,10.384-o*2,L-o*2,radius-.6*o,0,mid]
 loft(ink,[segment(.438,.719),segment(.732,.219),segment(.831,.06)],.11)
 loft(body,[segment(.789,.083),segment(1.026),segment(hood,.057)],.112)
 loft(steel,[segment(hood-.04,.023),segment(hood+.135,.039)],.15)
 loft(snow,[segment(hood+.113,.075),segment(hood+.317,.197),segment(hood+.389,.51)])
 if(!prarion)loft(val?0x36434c:balme?0x1b3958:0x243b4f,[segment(val?1.29:1.04,-.026),segment(hood-.12,.005)],1)
 if(fine){
  const frontRib=5.164-radius
  for(const a of sides){
   const x=a*5.19
   for(let j=0;j<12;j++){
    const z=back+radius+(L-2*radius)*j/11
    b(val?wood:prarion?oak:ink,x,(hood+.961)/2,z,.088,hood-.888,.058)
   }
   for(let j=0;j<8;j++){
    const theta=j*pi/16
    b(prarion?oak:ink,a*(frontRib+Math.sin(theta)*radius),hood*.5+.447,front-radius*(1-Math.cos(theta)),.079,hood-.868,.074)
   }
   if(a>0&&(prarion||val)){
    const n=prarion?10:4
    for(let i=0;i<n;i++)loft(timber[i%7],[segment(.846+i*.133,-.031),segment(.964+i*.133,-.031)])
   }
   for(let j=0;j<9;j++){
    const z=mid+(L-2)*(.5-j/8)
    b(steel,a*2.7,.53,z,3.08,.124,.092)
   }
   const sideSign=kind+(top?'Top':'Base')
   b(val||prarion?oak:body,a*5.252,1.473,mid,.076,.731,L*.412)
   transfer(sideSign,a*5.305,1.479,mid,L*.388,.646,a*pi/2)
  }
  if(prarion){
   b(wood,0,1.553,front+.101,3.393,.895,.138)
   transfer(top?'prarionTop':'prarionBase',0,1.546,front+.183,3.193,.759)
  }else sign(R,kind+(top?'Top':'Base'),0,(hood+1.024)*.5,front+.183,Math.min(7.5,frontRib*1.98),hood-1.136,balme?0x122e4c:ink)
  // Glazed operator's booth with a projecting roof, daylight edge and a
  // timber apron. The small cabinets stay outside the carrier envelope.
  b(0x52483e,0,deck+.54,-4.731,2.166,1.092,2.93)
  b(glass,0,deck+1.733,-4.731,2.106,1.354,2.88,null,1)
  b(steel,0,deck+2.507,-4.731,2.44,.199,3.191)
  for(const a of sides)for(const e of sides)b(silver,a*1.031,deck+1.749,-4.731+e*1.408,.063,1.366,.069)
  for(let i=0;i<5;i++)b(timber[i],0,deck+.105+.206*i,-3.246,2.166,.177,.056)
 }
 const side=plan||val?-1:1
 lodge(R,fine,kind,top,deck,side)
 // A lower timber hall encloses the return end of each installation.
 const W=balme||flegere?15.957:13.33
 const x=balme?-.66:0,y=hood+.684
 b(concrete,x,deck-3.081,-16.73,W,6.108,8.407)
 b(oak,x,(y+deck)/2,-16.73,W,y-deck,8.407)
 for(const s of sides){
  const z=-12.483
  b(glass,x+s*(W/2-.916),deck+2.35,z,1.435,3.081,.169,null,1)
  b(wood,x+s*(W/2-.15),(deck+y)/2,z+.065,.232,y-deck,.288)
  if(fine){
   for(let j=0;j<15;j++)b(timber[j%7],x+s*W*.5,deck+(j+.53)*.433,-16.747,.097,.397,8.375)
   for(let j=0;j<8;j++)b(ink,x+s*(W/2-.894),deck+.81+j*.443,z+.121,1.542,.048,.062)
  }
 }
 if(balme){
  for(const a of sides)gable(R,fine,x+a*W*.25,y,-16.383,W*.502,9.236,1.834,steel)
 }else if(plan) {
  b(steel,x,y,-16.574,W+.65,.32,9.22)
  b(snow,x,y+.256,-16.574,W+.809,.289,9.262)
 }else gable(R,fine,x,y,-16.411,W+.308,9.245,val?2.338:1.77,0x4a5152)
 if(val){
  b(ink,-8.713,deck-.197,6.73,3.724,.4,13.87)
  if(fine)for(const a of sides){
   rail(R,-8.713+a*1.791,.677,-8.713+a*1.791,13.549,deck)
   for(let j=0;j<4;j++)b(wood,-8.713+a*1.793,deck+.196+j*.193,7,.139,.166,13.29)
   for(const z of [1.681,6.1,10.94])b(steel,-8.713+a*1.253,deck-2.744,z,.292,5.483,.328)
  }
 }
}
export function approach(R,type,kind,end,fine){
 if(type==='cable_car')tramStation(R,kind,end,fine)
 else gondolaStation(R,kind,end,fine)
}
