export const buttonHand=[0,.49,.59],buttonTip=[0,.856,.82]
// Metres above the snow. The jacket is tinted per rider. The boots and
// skis follow the grade independently from the skier's upper body.
const jacket=0xffffff,ice=0xdce9ed,pant=0x203046,ink=0x13202d,sole=0x0b121d,
 alloy=0x90a4ae,red=0xe33923,orange=0xff9612

export function buttonModel({block:b,oval:o,tube:t,rod:r,roundBox:soft},part,fine){
 if(part==='ski'){
  for(const s of [-1,1]){
   const x=.148*s
   b(ink,x,.004,0,.093,.027,1.58)
   if(!fine)continue
   b(red,x,.022,.55,.09,.009,.43)
   b(ice,x,.024,.48,.088,.011,.036)
   b(alloy,x,.021,-.51,.086,.009,.51)
   b(ink,x,.039,.84,.092,.03,.146,[-.42,0,0])
   b(red,x,.055,.837,.09,.013,.142,[-.42,0,0])
   for(const z of [-.173,.178])b(sole,x,.062,z,.095,.079,.081)
   soft(ink,x,.108,.015,.127,.148,.307,.041,1)
   soft(ink,x,.204,-.048,.136,.185,.164,.035,1)
   for(const y of [.146,.208,.259])b(orange,x,y,y<.16?.082:-.035,.134,.021,y<.16?.092:.153)
  }
 }else if(part==='rider'){
  if(!fine){
   for(const s of [-1,1]){
    r(pant,[s*.15,.06,0],[s*.105,.84,-.09],.157)
    r(jacket,[s*.2,1.35,.055],[s*.21,.98,.18],.113)
   }
   b(jacket,0,1.12,-.009,.448,.62,.342, [.13,0,0])
   b(ink,0,1.578,.074,.258,.302,.29)
   return
  }
  for(const s of [-1,1]){
   const x=.148*s
   o(pant,x,.404,.008,.18,.457,.196,[.28,0,0])
   o(pant,x,.535,.061,.19,.177,.177)
   o(pant,.129*s,.695,-.025,.207,.445,.229,[-.57,0,0])
   t(pant,x,.26,-.036,.18,.067,.185,[.23,0,0])
   b(ink,x+s*.088,.712,-.052,.032,.17,.138,[-.51,0,0])
  }
  o(pant,0,.83,-.116,.467,.274,.32)
  o(jacket,0,1.147,-.014,.493,.702,.378,[.228,0,0])
  o(jacket,0,.963,-.074,.503,.343,.383,[.23,0,0])
  o(ink,0,.873,-.088,.47,.126,.361)
  // Daypack, waist strap, hood, zip and an insulated collar.
  soft(pant,0,1.19,-.216,.314,.455,.185,.069,2)
  soft(ink,0,1.063,-.282,.27,.189,.092,.036,1)
  b(orange,0,1.18,-.312,.085,.027,.012)
  for(const s of [-1,1]){
   r(ink,[s*.165,1.4,.116],[s*.13,1.093,.138],.032)
   r(ink,[s*.165,1.395,.102],[s*.123,1.38,-.194],.043)
  }
  r(ink,[0,.926,.115],[0,1.397,.182],.013)
  o(jacket,0,1.4,-.038,.386,.217,.34)
  t(ink,0,1.47,.067,.239,.189,.234)
  o(ink,0,1.599,.086,.272,.314,.311)
  o(ice,0,1.66,.08,.3,.232,.336)
  o(sole,0,1.647,.191,.305,.056,.21)
  o(ink,0,1.585,.195,.303,.135,.158)
  o(0xee7225,0,1.595,.215,.282,.101,.144,null,.85)
  for(const s of [-1,1])o(ink,s*.129,1.567,.07,.044,.127,.121)
  // Keep the carried poles steep and outside the platter silhouette.
  o(jacket,-.198,1.332,.042,.19,.19,.2)
  o(jacket,.203,1.33,.012,.19,.19,.2)
  r(jacket,[.201,1.33,.012],[.269,1.053,-.09],.143)
  o(jacket,.269,1.053,-.09,.16,.16,.16)
  r(jacket,[.269,1.053,-.09],[.355,1.079,.144],.124)
  o(ink,.355,1.079,.144,.139,.149,.13)
  for(const s of [-1,1]){
   const x=.355+.029*s
   r(ink,[x,1.152,.174],[x,.987,.11],.034)
   r(alloy,[x,1,.115],[x+.043*s,.078,-.232],.016)
   t(ink,x+.04*s,.14,-.209,.085,.019,.085,[.36,0,0])
  }
 }else if(part==='sleeve'){
  o(jacket,0,0,.5,.153,.158,1.36)
 }else if(part==='glove'){
  o(ink,0,0,0,.138,.147,.147)
  o(sole,.049,.015,.041,.067,.079,.084)
 }else if(part==='disk'){
  // A low neck clears the jacket between the thighs. The bright rim
  // extends beyond the seat and the shaft continues through the glove.
  t(red,0,0,0,.322,.059,.322,[.24,0,0])
  t(ink,0,-.033,-.008,.29,.032,.29,[.24,0,0])
  t(orange,0,.022,.005,.325,.018,.325,[.24,0,0])
  r(red,[0,0,0],[0,.12,.343],.057)
  r(orange,[0,.12,.343],buttonHand,.052)
  r(ink,buttonHand,buttonTip,.047)
  if(fine){
   o(red,0,.12,.343,.075,.075,.075)
   r(ice,[0,.281,.451],[0,.321,.477],.054)
   r(alloy,[0,.694,.719],buttonTip,.053)
  }
 }else if(part==='stem'){
  // Local Z runs between the rigid stem and the moving grip.
  const part=(c,a,d,w)=>t(c,0,0,(a+d)/2,w,d-a,w,[Math.PI/2,0,0])
  part(alloy,0,.66,.041)
  part(red,.56,1,.062)
  if(fine){
   part(ink,.55,.589,.078)
   part(ice,.606,.638,.064)
   part(ink,.88,1,.067)
  }
 }else if(part==='grip'){
  b(ink,.075,.035,0,.194,.099,.321)
  b(alloy,.21,-.062,0,.095,.255,.233)
  if(fine){
   b(red,.262,-.092,0,.025,.146,.148)
   for(const z of [-.09,.09])t(alloy,.127,.09,z,.048,.045,.048)
   for(let j=0;j<7;j++)t(alloy,.216,-.19-.018*j,0,.09,.012,.09)
  }
 }
}

export function buttonStation({block:b,rod:r,tube:t,roundBox:soft},base,fine){
 b(alloy,0,-3.9,0,.37,8.2,.37)
 b(red,0,-3.41,0,.64,3.98,.64)
 t(ink,0,0,0,2.44,.125,2.44)
 t(red,0,.105,0,2.32,.128,2.32)
 t(ink,0,.175,0,.423,.204,.423)
 if(fine)for(let i=0;i<6;i++)b(alloy,0,-.094,0,2.27,.1,.091,[0,i*Math.PI/6,0])
 if(!base)return
 soft(red,0,.603,0,2.16,.83,1.75,.084,1)
 b(ice,0,1.068,0,2.239,.123,1.851)
 b(ink,0,.599,.878,1.86,.367,.021)
 b(alloy,1.268,.252,1.61,.192,.157,4.52)
 b(red,1.204,.126,3.731,.41,.352,.405)
 r(alloy,[.73,.79,.43],[1.274,.294,2.936],.093)
 if(!fine)return
 for(let j=-7;j<=7;j++)b(alloy,j*.112,.609,.897,.033,.279,.027)
 b(orange,1.435,.121,3.73,.067,.161,.222)
 for(const z of [.03,.404,.78]){
  b(ink,1.256,-.086,z,.176,.282,.197)
  r(red,[1.26,-.148,z],[1.26,-1.965,z-.23],.065)
  r(alloy,[1.26,-1.947,z-.23],[1.26,-2.613,z-.32],.045)
  t(red,1.26,-2.626,z-.321,.257,.056,.257)
 }
}
