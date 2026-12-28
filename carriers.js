// The pivot at the cable is the local origin. Heights, glazing offsets and
// corner radii are visual fits, in metres. Only the running gear follows pitch.
const black=0x0d151e,rubber=0x161e26,ink=0x1e2a35,glass=0x263e52,steel=0x647481,
 alloy=0xb3bfc9,bright=0xe0e7e9,ivory=0xf5f6ef,red=0xc62122,deep=0x8a1319,
 sides=[-1,1],pi=Math.PI,axle=[0,0,pi/2],face=s=>s===1?0:pi
const layers=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n)
const coats=[0xdf462c,0x337f99,0xb7c84c,0x2466a9,0x6a4963,0xe5a939,0x298376,0x283448]

// Small articulated figures keep the interior readable through two layers of
// glass. The local positive v axis faces the middle of the cabin.
export function passenger({block:b,rod:r,tube:t,oval:ball},x,y,z,u,v,j,standing=false){
 const coat=coats[j%coats.length],pants=j%2?0x26313b:0x313e52,hip=standing?.9:.54
 const shrink=(j*7%5)*.021,pt=(a,h,d)=>[x+v*a+u*d,y+h-shrink*Math.max(0,h-hip),z-u*a+v*d],tilt=(j%3-1)*.025
 for(const a of sides){
  const k=pt(a*.105,.49,standing?.05:.365),boot=pt(a*.115,.13,standing?tilt*2:.41)
  r(pants,pt(a*.104,hip,.01),k,.14);r(pants,k,boot,.117)
  b(black,boot[0]+u*.045,y+.08,boot[2]+v*.045,u?.28:.137,.14,u?.137:.28)
  const elbow=pt(a*.227,hip+.15,.085)
  r(coat,pt(a*.166,hip+.48,0),elbow,.123)
  const hand=pt(a*.161,hip+(standing?.23:.104),.267)
  r(coat,elbow,hand,.112);b(pants,...hand,.11,.11,.115)
 }
 // Rounded down jackets, collar, helmet and swept goggles.
 for(let k=0;k<4;k++)ball(coat,...pt(0,hip+.121+k*.112,tilt),u?.301:.394,.26,u?.394:.301)
 for(const a of sides){
  ball(coat,...pt(.164*a,hip+.463,0),.167,.151,.166)
  ball(pants,...pt(.161*a,hip+(standing?.22:.104),.267),.112,.144,.123)
 }
 ball(ink,...pt(0,hip+.54,0),.295,.176,.281)
 const offset=j%3===0?.033:0
 ball(j%3?0xc89270:0x966b51,...pt(offset,hip+.66,.024),.204,.248,.199)
 ball(j%3?ink:bright,...pt(offset,hip+.728,0),.25,.236,.253)
 ball(black,...pt(offset,hip+.692,.087),u?.122:.205,.09,u?.205:.122)
 ball(j%2?0xd2904e:0x609bae,...pt(offset,hip+.694,.107),u?.092:.178,.067,u?.178:.092)

}

function skis({block:b,rod:r},x,y,z,colour,dir=1){
 for(const a of sides){
  const Z=z+a*.019
  b(a===dir?colour:0xb6c4cc,x,y+.77,Z,.087,1.56,.024)
  r(colour,[x-.02,y+1.53,Z],[x-.02,y+1.66,Z+a*.033],.045)
  r(colour,[x+.02,y+1.53,Z],[x+.02,y+1.66,Z+a*.033],.045)
  for(const h of [.59,.88]){
   b(ink,x,y+h,Z+.033*a,.094,.132,.066)
   b(alloy,x,y+h+.04,Z+.062*a,.069,.047,.03)
  }
  b(ivory,x,y+1.374,Z+.012*a,.085,.064,.005)
 }
}

function hanger({block:b,tube:t,rod:r,swivel},top,w,d,fine,omega,small){
 swivel(false)
 const bend=omega?.37:.25,tone=omega?0x394550:steel
 // Offset forged hanger, knee pivot and the elastomer bearing on the roof.
 const elbow=[bend,-.42,0],pivot=[0,top+.25,0]
 r(tone,[0,-.045,0],elbow,.113)
 r(tone,elbow,[.052,top+.51,0],.125);r(tone,[.052,top+.53,0],pivot,.132)
 b(ink,0,top+.14,0,.273,.185,.33)
 if(fine){
  for(const [x,y,z] of [elbow,pivot]){
   t(tone,x,y,z,.17,.176,.17,[pi/2,0,0]);t(bright,x,y,z,.064,.195,.064,[pi/2,0,0])
  }
  for(const a of sides){
   b(steel,0,top+.077,a*d*.25,w*.63,.067,.112)
   for(const e of sides)b(rubber,w*.274*e,top+.05,a*d*.25,.145,.128,.145)
   r(alloy,[0,top+.235,.04*a],[0,top+.109,d*.25*a],.076)
   b(steel,w*.29*a,top+.125,0,.047,.048,.52*d)
  }
  b(ink,-.31,top+.097,0,.43,.115,d*.35)
  for(let i=0;i<6;i++)b(steel,-.31,top+.161,(i-2.5)*.084,.38,.018,.021)
 }
 swivel(true)
 if(small){
  // Y-shaped two-wheel trolley on the Panoramic.
  b(steel,0,-.028,0,.085,.091,.77)
  for(const a of sides){
   r(ink,[0,-.264,0],[0,.08,a*.354],.069)
   t(black,0,.118,a*.354,.226,.103,.226,axle)
   t(alloy,0,.118,a*.354,.157,.124,.157,axle)
   t(red,0,.118,a*.354,.089,.148,.089,axle)
  }
  return
 }
 b(ink,0,-.036,0,.177,.142,.64)
 if(!fine)return
 for(const a of sides){
  b(steel,.052,-.026,a*.306,.18,.114,.18)
  b(bright,-.064,-.012,a*.26,.044,.075,.319)
  r(alloy,[.083,-.03,a*.277],[.308,.178,a*.336],.053)
  for(const z of [.185,.413]){
   t(black,.28,.176,z*a,.177,.106,.177,axle)
   t(alloy,.28,.176,z*a,.117,.125,.117,axle)
   t(steel,.28,.176,z*a,.046,.16,.046,axle)
  }
  for(let i=0;i<7;i++)t(i%2?steel:ink,.13,.076,a*(.059+i*.024),.081,.023,.081,[pi/2,0,0])
 }
 b(tone,.285,.157,0,.079,.114,.865)
 r(steel,[.13,.052,0],[-.265,.23,0],.066)
 t(black,-.257,.238,0,.126,.112,.126,axle)
}
// w, d, floor, roof, waist taper toward floor and eave, lower panel height,
// corner radius, corner post, base paint, people per bench, exterior pockets.
const gondolas={
 montenvers:[2.47,2.42,-3.76,-1.435,.21,.23,.204,.17,0x59666e,0x882328,5,0],
 planpraz: [2.41,2.38,-3.76,-1.44,.197,.229,.59,.14,bright,0xd7dcdc,5,1],
 vallorcine:[2.13,2.12,-3.75,-1.52,.194,.215,.575,.106,0xcdd4da,0xbfc6cc,4,1],
 joran:    [2.44,2.38,-3.74,-1.43,.197,.218,.598,.132,0xc3cdd5,0x9ca6ad,5,0],
 prarion:  [2.48,2.41,-3.765,-1.385,.185,.178,.117,.105,0x182027,0x1d242f,4,0],
 flegere:  [2.47,2.42,-3.76,-1.435,.21,.23,.204,.17,0x898e91,ink,5,0],
 charamillon:[2.46,2.37,-3.755,-1.43,.214,.23,.205,.157,0x4f616e,0x182435,5,0],
 lognan:   [2.48,2.42,-3.75,-1.395,.2,.214,.18,.135,0x63707b,ink,5,0],
 bochard:  [2.6,2.69,-3.76,-1.38,.207,.232,.235,.143,0x82909d,0x242e37,4,0],
 panoramic:[1.71,1.68,-3.17,-1.07,.152,.175,.654,.199,ink,red,2,0]
}
function gondola(R,kind,fine,clear){
 const {block:b,tube:t,rod:r,loft,transfer}=R
 const [w,d,floor,top,lo,hi,skirt,rad,frame,paint,count,racks]=gondolas[kind]
 const small=kind==='panoramic',silver=!!racks,evo=kind==='prarion'
 const joran=kind==='joran',sigma=silver||evo||joran,omega=!sigma
 const sill=floor+skirt,waist=floor+(top-floor)*.43,eave=top-(small?.156:silver?.175:.14)
 const grow=y=>Math.pow(Math.abs((y-waist)/(y<waist?floor-waist:eave-waist)),sigma?1.66:2.06)*(y<waist?lo:hi)
 const ring=(y,o=0)=>[y,w-2*(grow(y)+o),d-2*(grow(y)+o),Math.max(.05,rad-o*.45)]
 const path=(a,c,n,o)=>layers(a,c,n).map(y=>ring(y,o))
 if(clear){loft(glass,path(sill-.02,eave+.025,10,.024),1.29);return}
 R.swivel(false)
 const K=fine?5:1
 loft(paint,[ring(floor,.065),...path(floor+.069,sill,fine?4:1,0)],0,0,K)
 loft(sigma?frame:ink,[ring(eave),ring(top-.046,.031),ring(top,.126)],.122,0,K)
 loft(frame,path(sill,eave,fine?9:4,-.006),.115,evo?.041:.018,K)
 if(!fine){
  loft(0x172636,path(sill,eave,4,.023),1,0,1)
  hanger(R,top,w,d,false,omega,small);return
 }
 loft(black,[ring(floor-.074,.116),ring(floor,.043),ring(floor+.045,-.012)])
 loft(rubber,[ring(sill-.026,-.008),ring(sill+.026,-.011)])
 loft(black,[ring(eave-.052,-.012),ring(eave+.021,-.012)])
 loft(0x313d44,[ring(top-.039,.062),ring(top+.033,.18)],.182)
 b(ink,0,floor-.062,0,w-.56,.093,d-.54)
 b(0x35414b,0,floor+.098,0,w-.49,.057,d-.48)
 if(evo)b(steel,0,top+.064,0,1.52,.12,1.51)
 for(const s of sides){
  const X=y=>s*(w/2-grow(y)),Z=y=>s*(d/2-grow(y))
  // The door blades, centre seam and rubber edges follow the same bowed
  // profile as the glass. The opening is perpendicular to the haul rope.
  const span=small?.4:evo?.64:.545
  for(const j of [-1,0,1]){
   const rows=layers(floor+.073,eave+.024,11)
   for(let i=1;i<rows.length;i++){
    const a=rows[i-1],c=rows[i]
    r(black,[X(a),a,j*span],[X(c),c,j*span],j===0?.033:.052)
    if(sigma&&j)r(frame,[X(a)+.016*s,a,j*span],[X(c)+.016*s,c,j*span],.034)
   }
  }
  for(const side of sides){
   b(steel,X(waist)+.014*s,waist-.035,side*.063,.044,.278,.043)
   b(rubber,X(waist)+.033*s,waist,side*.066,.017,.19,.018)
   b(black,X(eave)+.038*s,eave+.043,side*.4,.12,.112,.138)
   b(alloy,X(eave)+.062*s,eave+.05,side*.4,.09,.037,.092)
   // Half-round bumper pads either side of the front pane.
   const x=(w/2-rad)*side
   t(silver?alloy:black,x,waist,Z(waist),.196,.092,.196,[pi/2,0,0])
   t(steel,x,waist,Z(waist),.054,.103,.054,[pi/2,0,0])
  }
  b(black,X(eave),eave+.08,0,.087,.089,d*.596)
  b(steel,X(eave)+.048*s,eave+.077,0,.036,.031,d*.575)
  const rail=waist+.187,vent=eave-.301
  b(alloy,0,rail,Z(rail)-.134*s,w-.36,.035,.038)
  // Opening light and its two catches.
  b(black,0,vent,Z(vent)-.015*s,w-2*grow(vent)-2*rad,.046,.049)
  b(steel,0,vent+.013,Z(vent)+.007*s,w-2*grow(vent)-2*rad,.009,.017)
  for(const a of sides)b(black,a*.32,vent+.068,Z(vent)-.014*s,.086,.091,.044)
  if(silver){
   for(const h of [.134,.474]){
    b(steel,0,floor+h,Z(floor+h)+.009*s,w-.55,.012,.02)
    b(alloy,0,floor+h+.009,Z(floor+h)+.01*s,w-.55,.008,.02)
   }
  }
  // Fit each transfer to the local slope of the convex surface.
  function mark(key,y,width,height,offset=0,side=false){
   const slope=Math.atan2(grow(y-.02)-grow(y+.02),.04)
   const delta=offset+s*(.014+height*height*.079)
   if(side)transfer(key,X(y)+delta,y,0,width,height,s*pi/2,slope)
   else transfer(key,0,y,Z(y)+delta,width,height,face(s),slope)
  }
  if(small){
   mark('panoramic',floor+.346,1.18,.509)
   mark('chamonix',floor+.367,1.22,.39,0,true)
  }else if(kind==='montenvers'){
   mark(kind,waist-.18,1.52,.32);mark(kind,waist-.18,1.45,.31,0,true)
  }else if(silver){
   mark('valley',floor+.308,1.08,.372)
   transfer('diamond',s*(w*.5-.46),floor+.158,Z(floor+.158)+s*.022,.18,.1,face(s),.31)
  }else if(joran){
   b(ink,0,floor+.402,Z(floor+.402)+s*.002,1.851,.233,.025,[(s>0?.16:-.16),0,0])
   mark('joran',floor+.401,1.74,.174,s*.023)
   mark('circle',waist-.118,1.07,.327)
   mark('chamonix',floor+.273,.907,.161,0,true)
  }else if(evo){
   mark('houches',waist-.16,1.64,.313);mark('natural',waist-.22,.94,.273,0,true)
  }else{
   const gm=kind==='lognan'||kind==='bochard'
   mark(gm?'montets':'circle',waist-.164,1.92,.574)
   if(kind==='lognan')mark('lognanLine',eave-.195,1.624,.147)
   mark(kind,waist-.364,.971,.154,0,true)
   if(kind==='bochard')transfer('number',0,floor-.116,0,1.44,.73,0,pi/2)
  }
  if(racks){
   const n=count*2,mid=X(floor+.262)+s*.1
   b(black,mid,floor+.212,0,.184,.302,1.54)
   for(let j=0;j<=n;j++){
    const z=(j/n-.5)*1.58
    b(alloy,mid+.035*s,floor+.254,z,.219,.384,.023)
    if(j!==n)b(steel,mid+.122*s,floor+.188,z+.79/n,.021,.274,1.55/n)
   }
   for(const y of [.054,.336])b(bright,mid+.124*s,floor+y,0,.041,.027,1.62)
   for(const a of sides)skis(R,mid,floor+.127,a*(.79-.79/n),a>0?0xc04623:0x226fa0,a)
  }
  b(black,0,floor+.387,s*(d/2-.49),w-.41,.128,.421)
  b(0x29394a,0,floor+.735,s*(d/2-.272),w-.385,.652,.108,[-s*.119,0,0])
  const width=(w-.421)/count
  for(let j=0;j<count;j++){
   const x=width*(j-(count-1)/2)
   b(j%2?0x495867:0x394955,x,floor+.487,s*(d/2-.493),width-.016,.093,.42)
   b(steel,x,floor+.816,s*(d/2-.211),width-.031,.437,.056,[-s*.119,0,0])
   if((j+kind.length+(s>0?1:0))%3!==0)passenger(R,x,floor+.066,s*(d/2-.493),0,-s,j+(s>0?4:0)+kind.length)
  }
  if(!small&&!racks){
   for(const e of sides)b(steel,e*(w/2-.319),floor+.654,s*.246,.034,1.029,.036)
   if(s>0)for(const e of sides)skis(R,e*(w/2-.343),floor+.126,-.15,e>0?0xb92f22:0x427da1)
  }
 }
 hanger(R,top,w,d,true,omega,small)
}
// Reversible trams. The low red tub, the arched main light and the ladder
// above the roof have quite different proportions on the two Midi sections.
const trams={
 //         width, length, floor,  roof, sill,  taper,  corner, skirt,  posts
 brevent:  [3.23,5.43,-6.33,-3.69,.67,.174,.136,red,bright],
 liaison:  [2.91,4.87,-4.78,-2.14,.58,.161,.132,red,0xc0c6c6],
 bellevue: [2.86,4.68,-4.77,-2.19,.73,.106,.157,red,red],
 midi:     [3.24,6.37,-7.98,-4.81,.61,.249,.114,0x151f29,red],
 midiLower:[3.21,6.31,-7.98,-4.86,.631,.144,.123,0x232e36,0x87909a]
}
function tram(R,kind,fine,clear){
 const {block:b,rod:r,tube:t,loft,transfer,swivel}=R
 const belle=kind==='bellevue',upper=kind==='midi'
 const [w,d,floor,top,base,taper,rad,paint,post]=trams[kind],midi=kind.startsWith('midi'),liaison=kind==='liaison'
 const sill=floor+base,eave=top-.232,steelwork=kind==='brevent'?alloy:liaison?0x9da6a7:steel
 const inset=y=>taper*Math.pow(Math.max(0,(y-sill)/(eave-sill)),1.52)
 const section=(y,o=0)=>[y,w-2*(inset(y)+o),d-2*(inset(y)+o),rad-Math.min(o*.47,.075)]
 const panes=layers(sill-.03,eave+.025,fine||clear?8:3)
 if(clear){loft(glass,panes.map(y=>section(y,.046)),1.29);return}
 swivel(false)
 const K=fine?5:1
 loft(paint,[section(floor,.127),section(floor+.13),section(sill)],0,0,K)
 loft(post,panes.map(y=>section(y)),.075,liaison?.14:.042,K)
 loft(liaison?alloy:kind==='brevent'?bright:belle?red:ink,[section(eave),section(top-.094),section(top,.063)],.136,0,K)
 loft(midi?red:rubber,[section(floor-.111,.171),section(floor+.091,.025)],0,0,K)
 if(!fine)loft(ink,panes.map(y=>section(y,.036)),1,0,1)
 else{
  // Extruded bumper rails, red undertray, roof hatch and roof walk.
  b(midi?deep:belle?steel:ink,0,floor-.121,0,w-.61,.024,d-.664)
  if(belle){
   for(const a of sides){
    b(alloy,a*.624,floor-.144,0,.082,.046,d-.568)
    b(alloy,0,floor-.141,a*.713,w-.402,.05,.089)
   }
   for(let j=-22;j<=22;j++)b(0x48515b,0,floor-.135,j*.088,w-.54,.015,.025)
  }
  for(const z of [-1.74,-.87,0,.87,1.74])b(midi?red:steel,0,floor-.137,z,w-.47,.04,.074)
  b(0x596773,0,floor+.12,0,w-.31,.068,d-.316)
  b(steel,0,top-.037,0,w-taper*2-.25,.126,d-taper*2-.26)
  b(rubber,.54,top+.048,d*.212,.81,.068,.973)
  b(alloy,.54,top+.089,d*.212,.734,.069,.866)
  for(const y of [sill,eave])loft(black,[section(y-.034,-.006),section(y+.034,-.006)])
  for(const s of sides){
   const X=y=>s*(w*.5-inset(y)),Z=y=>s*(d*.5-inset(y))
   const centre=floor+base*.566,signD=d-(midi?.78:.675)
   const decalHeight=base*.785
   transfer(kind,s*(w/2+.022),centre,midi?0:-.296,signD-(midi?0:.572),decalHeight,s*pi/2)
   if(!midi)transfer(belle?'disc':'circle',s*(w/2+.023),centre,d*.5-.655,decalHeight*3.18,decalHeight,s*pi/2)
   transfer(midi?'chamonix':liaison?'liaison':belle?'natural':kind,0,centre,s*(d/2+.012),w-.362,base*.788,face(s))
   b(midi?deep:steel,s*(w/2+.009),floor+.129,0,.044,.054,d-.27)
   b(midi?red:black,0,floor+.111,s*(d/2+.012),w-.292,.062,.047)
   b(alloy,0,top+.033,s*d*.259,w-2*taper-.197,.068,.125)
   b(ink,s*(w*.5-taper-.316),top+.055,0,.123,.082,d-.782)
   for(let j=-2;j<=2;j++){
    const x=s*(w/2-taper-.29),z=j*(d-.921)*.25
    b(alloy,x,top+.205,z,.035,.337,.035)
    b(steel,x,top+.053,z,.096,.092,.096)
   }
   b(alloy,s*(w/2-taper-.29),top+.38,0,.042,.044,d-.9)
   for(const y of [.391,.747,1.048]){
    b(alloy,0,floor+.18+y,s*(d/2-.227),w-.42,.031,.034)
    for(const a of sides)b(alloy,s*(w/2-.197),floor+.18+y,a*(d/4+.288),.034,.035,d/2-1.024)
   }
   const divisions=liaison?[-1.28,0,1.28]:[-d*.329,-.751,0,.751,d*.329]
   for(const z of divisions){
    for(let i=1;i<panes.length;i++){
     const a=panes[i-1],k=panes[i]
     r(black,[X(a)-s*.016,a,z],[X(k)-s*.016,k,z],z===0?.054:.083)
     if(liaison||Math.abs(z)===.751)r(alloy,[X(a)+s*.021,a,z],[X(k)+s*.021,k,z],.021)
    }
    if(Math.abs(z)<.8){
     b(black,X(sill),floor+.323,z,.021,.554,.018)
     b(steel,X(sill)+s*.015,sill+.04,z,.028,.084,.085)
    }
   }
   for(const a of sides){
    b(black,X(sill+.341),sill+.341,a*.093,.056,.418,.041)
    b(alloy,X(sill+.341)+s*.032,sill+.341,a*.093,.019,.286,.034)
    b(steel,X(eave),eave+.084,a*.847,.141,.148,.409)
    const x=a*(w/2-.5)
    b(ink,x,floor+.25,s*(d/2+.013),.25,.139,.058)
    b(a>0?0xffbe5b:0xecf5e8,x,floor+.254,s*(d/2+.044),.16,.075,.028)
    b(alloy,x,floor+1.35,s*(d/2-.228),.042,2.38,.043)
    // Hand loops on short webbing straps.
    for(const k of [.76,1.22,1.68]){
     const z=a*k
     b(ink,x*.77,top-.414,z,.031,.315,.026)
     b(ink,x*.77,top-.568,z,.139,.027,.039)
    }
   }
   const y=eave-.321
   b(black,0,y,Z(y)-s*.019,w-.69,.054,.072)
   b(black,X(y)-s*.028,y,0,.055,.038,d-.781)
   if(!upper&&midi){
    b(steel,0,eave-.27,s*(d/2-.133),w-.59,.568,.069)
    b(ink,0,eave-.335,s*(d/2-.091),1.95,.287,.046)
   }
   for(const k of [-1,0,1])b(alloy,.68*k,y+.071,Z(y),.074,.042,.037)
   if(liaison){
    // Wide silver cheeks and the circular white crest on the end light.
    transfer('circle',0,sill+.54,Z(sill+.54)+s*.031,2.954,1.03,face(s),.047)
   }
   b(steel,0,top+.129,s*.733,.772,.21,.56)
   for(let k=0;k<8;k++)b(ink,0,top+.24,s*(.528+k*.057),.65,.026,.026)
  }
  for(const a of sides)for(const z of sides){
   b(alloy,a*.812,(eave+floor)*.5,z*1.04,.045,eave-floor,.046)
   skis(R,a*.84,floor+.177,z*1.153,z===1?0x256d94:0x9c2635)
  }
  for(let j=0;j<(midi?18:12);j++){
   const k=j%3-1,s=j%2?1:-1,z=(Math.floor(j/3)-(midi?2.5:1.5))*.743+s*.093
   passenger(R,k*.664+s*.075,floor+.157,z,k?-k:0,k?0:s,j+kind.length,true)
  }
 }
 // The liaison has a short split A-frame. The Midi has a tall mast
 // and an exposed access ladder running up its front edge.
 const radius=midi?.32:.25,height=top+.09
 if(kind==='brevent'){
  for(const a of sides){
   b(alloy,a*.161,height*.5,0,.148,-height,.175)
   r(bright,[0,height+.86,0],[0,height,a*.991],.11)
  }
 }else if(midi){
  b(steelwork,0,height*.5,0,.379,-height,.397)
  for(const s of sides){
   r(steel,[0,top+1.24,0],[0,height,s*1.164],.178)
   b(alloy,s*.212,height*.5,.34,.044,-height,.044)
   if(fine){
    for(let y=-.52;y>height;y-=.32)b(bright,0,y,.34,.426,.035,.043)
    for(let y=-.48;y>height;y-=.76)b(ink,s*.18,y,.267,.059,.048,.22)
   }
  }
 }else for(const s of sides){
  const y=liaison||belle?-.327:height*.41
  r(steelwork,[0,-.076,.13*s],[0,y,.13*s],.134)
  r(steelwork,[0,y+.04,.126*s],[0,height,s*d*(belle?.186:.318)],.143)
  b(steel,0,height,s*d*.318,.313,.166,.296)
  if(fine){
   if(belle){
    for(let i=1;i<=3;i++)b(alloy,0,y+(height-y)*i/4,0,.09,.077,.29+i*.359)
   }
   r(alloy,[0,y,.15*s],[0,height,.481*s],.065)
   for(const k of sides)b(alloy,k*.102,y*.5,.146*s,.032,-y,.035)
  }
 }
 b(steelwork,0,height,0,.196,.149,d*.682)
 t(steelwork,0,-.168,0,.288,.56,.288,axle)
 swivel(true)
 const length=midi?5.15:liaison?2.945:3.74
 b(ink,0,-.191,0,.26,.179,length)
 for(const s of sides){
  b(steelwork,radius*s,-.056,0,.081,.176,length)
  if(fine)for(const a of sides){
   const n=midi?6:4,c=a*length*.299
   b(steelwork,radius*s,.195,c,.094,.084,length*.404)
   for(let j=0;j<n;j++){
    const z=c+length*.391*((j+.5)/n-.5)
    t(black,s*radius,.137,z,.269,.128,.269,axle)
    t(steel,s*radius,.137,z,.205,.152,.205,axle)
    t(alloy,s*radius,.137,z,.085,.18,.085,axle)
   }
   b(steel,0,-.127,c,.744,.14,.139)
  }
 }
}

function funi(R,fine,clear){
 const {loft,block:b,rod:r,tube:t,transfer,swivel}=R
 swivel(false)
 const grow=y=>.121*Math.pow((y-1.987)/1.21,2)
 const ring=(y,o=0)=>[y,2.54-2*(grow(y)+o),2.72-2*(grow(y)+o),.13]
 const path=layers(.782,3.126,fine||clear?10:4)
 if(clear){loft(glass,path.map(y=>ring(y,.026)),1.29);return}
 // The car stays level while its tapered chassis follows the inclined rails.
 const section=(z,h)=>[[-1.111,h,z],[1.111,h,z],[1.111,.803,z],[-1.111,.803,z]]
 R.hexa(ivory,[...section(1.165,.588),...section(-1.165,-.603)])
 loft(bright,[ring(.615,.076),ring(.753),ring(.875)])
 loft(ink,path.map(y=>ring(y)),0,.037)
 loft(ivory,[ring(3.043),ring(3.206),ring(3.248,.055)])
 if(!fine)loft(glass,path.map(y=>ring(y,.02)),1,0,1)
 for(const s of sides){
  b(black,s*.83,.139,0,.232,.19,2.61,[-.48,0,0])
  for(const a of sides){
   const x=s*.834,z=a*.888
   t(black,x,.112+z*.525,z,.253,.171,.253,axle)
   t(alloy,x,.112+z*.525,z,.175,.184,.175,axle)
  }
  if(!fine)continue
  for(const k of [-1,0,1]){
   const y=1.864+.417*k
   b(alloy,0,y,s*(1.217-grow(y)),2.24,.037,.039)
   for(let j=1;j<path.length;j++){
    const a=path[j-1],c=path[j],z=k*.746
    r(ink,[s*(1.27-grow(a)),a,z],[s*(1.27-grow(c)),c,z],.057)
    if(k)r(bright,[s*(1.292-grow(a)),a,z],[s*(1.292-grow(c)),c,z],.03)
   }
  }
  b(ivory,s*1.223,1.119,0,.087,.552,1.369)
  b(black,s*1.274,1.12,0,.028,.598,.034)
  for(const a of sides){
   b(ink,s*1.285,1.765,a*.084,.054,.31,.033)
   b(steel,s*.96,1.956,a*1.07,.049,2.136,.055)
   b(steel,s*.45,3.256,a*.662,.172,.07,.224)
  }
  b(steel,0,2.817,s*1.275,2.15,.058,.044)
  b(black,0,3.015,s*1.28,2.15,.067,.041)
  if(s<0)transfer('funiFront',0,.245,-1.177,1.825,.669,pi)
  if(s<0)transfer('funi',0,-.329,-1.179,1.21,.185,pi)
  transfer('valley',s*1.123,.191,-.456,1.45,.616,s*pi/2)
 }
 if(!fine)return
 loft(ink,[ring(3.266,.405),ring(3.341,.474)])
 for(let j=-3;j<=3;j++)b(alloy,0,3.35,j*.153,1.217,.026,.027)
 for(let j=0;j<5;j++)passenger(R,(j%3-1)*.674,.877,j<3?-.628:.496,0,j<3?-1:1,j,true)
}

export function carrier(R,key,level){
 const lod=[level==='1',level==='clear']
 if(key in gondolas)gondola(R,key,...lod)
 else if(key in trams)tram(R,key,...lod)
 else if(key==='funi')funi(R,...lod)
 else return false
 return true
}
