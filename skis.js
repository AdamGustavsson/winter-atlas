import * as T from 'three'

// The 2026/27 ranges of two real makers, their tops redrawn from photographs.
// Names and designs belong to Black Crows and Dynastar. Everything is drawn in
// millimetres: u runs from tail (0) to tip (1840), w across from -71 to 71.
const {lerp}=T.MathUtils
const dice=seed=>()=>(seed=seed*48271%2147483647)/2147483647
const shape=(g,color,points)=>{g.fillStyle=color;g.beginPath();points.forEach(([u,w],i)=>i?g.lineTo(u,w):g.moveTo(u,w));g.closePath();g.fill()}
const fill=(g,color,a=0,b=1840)=>{g.fillStyle=color;g.fillRect(a,-75,b-a,150)}
// An arrowhead with its point at u. way 1 points to the tip, -1 to the tail.
const chevron=(g,color,u,half,thick,way=1)=>shape(g,color,[[u,0],[u-way*half,-half],[u-way*(half+thick/2),-half+thick/2],[u-way*thick,0],[u-way*(half+thick/2),half-thick/2],[u-way*half,half]])
function flock(g,color,u,k){
 for(const [a,b] of [[0,0],[14,-14],[14,14],[28,-28],[28,0],[28,28]])shape(g,color,[[u+a*k,b*k],[u+(a+10)*k,(b-10)*k],[u+(a+16)*k,(b-4)*k],[u+(a+12)*k,b*k],[u+(a+16)*k,(b+4)*k],[u+(a+10)*k,(b+10)*k]])
}
// Name, birds and figures, common to the whole range.
function crow(g,text,s,top,tail){
 g.fillStyle=top;text('black',1624,-8,40,{across:true,length:84});text('crows',1592,0,40,{across:true,length:104});flock(g,top,1508,1.25)
 flock(g,tail,162,.8);g.fillStyle=tail
 const words=['blackcrows',...s.name.split(' ')];words.forEach((word,i)=>text(word,134-i*15,0,14,{across:true,length:word.length*7.6}))
 const u=134-words.length*15-3;text(s.length.toFixed(1),u,0,13,{across:true});text((s.waist/10).toFixed(1),u-19,-24,13,{across:true});text(String(s.radius),u-19,24,13,{across:true})
}
// One colour on the other at the tip, the other way round at the tail.
const arrows=(a,b,{way=1,top=b,tail=a}={})=>(g,text,s)=>{
 const pitch=50.5,n=25,first=1488,half=i=>Math.min(90,42+i*10)
 fill(g,a);const u=i=>first-i*pitch-(way<0?48:0)
 shape(g,b,[[u(12),0],[u(12)-way*80,-80],[0,-80],[0,80],[u(12)-way*80,80]])
 for(let i=0;i<13;i++)chevron(g,b,u(i),half(i),lerp(39,27,i/12),way)
 for(let i=12;i<n;i++)chevron(g,a,u(i)-26,half(n-1-i),lerp(25,37,(i-12)/12),way)
 crow(g,text,s,top,tail)
}
// Broad brush strokes that run dry towards the tail.
const brush=(base,paint,{top=paint,tail=paint,rim}={})=>(g,text,s)=>{
 fill(g,base);const rnd=dice(s.waist*97+7)
 for(let i=0;i<15;i++){
  const u=1432-i*84,dry=i/14,thick=lerp(58,9,dry**.8),half=lerp(60,42,dry**2)
  if(i<2){chevron(g,paint,u-20,half,thick,-1);continue}
  g.strokeStyle=paint;g.lineCap='butt'
  const lines=Math.ceil(lerp(17,3,dry))
  for(const k of [-1,1])for(let j=0;j<lines;j++){
   const off=(lines<2?0:j/(lines-1))*thick+(rnd()-.5)*5,tilt=(rnd()-.5)*13*Math.min(1,i/5),from=rnd()<.2+.25*dry?rnd()*lerp(4,14,dry):-2,to=half-rnd()*lerp(5,22,dry)
   g.lineWidth=thick/lines*(.7+.7*rnd());g.beginPath();g.moveTo(u-20+from+off,k*from);g.lineTo(u-20+to+off+tilt,k*to);g.stroke()
  }
 }
 if(rim){g.fillStyle=rim;for(const w of [-71,68.5])g.fillRect(0,w,1840,2.5)}
 crow(g,text,s,top,tail)
}
// Touring skis: one clear colour, with the mounting marks left showing.
const plain=(base,ink='#101312',end=ink)=>(g,text,s)=>{
 fill(g,base);crow(g,text,s,ink,ink);fill(g,end,0,16);chevron(g,ink==='#101312'?'#ffffff':ink,1812,8,7,-1)
 for(let r=0;r<5;r++)for(let i=0;i<=r;i++)shape(g,ink,[[905-r*7,(i-r/2)*13],[899-r*7,(i-r/2)*13-5.5],[893-r*7,(i-r/2)*13],[899-r*7,(i-r/2)*13+5.5]])
 g.fillStyle=ink;for(let i=0;i<9;i++)for(const w of [-32,8])if(w<0||i>3)g.fillRect(850-i*7,w,2,18+(i*7%9))
 g.fillRect(836,14,16,16);for(const u of [1090,560]){g.fillRect(u,-16,1.6,32);for(const w of [-34,26])g.fillRect(u,w,1.6,8)}
}
// Letters as tall as the ski is wide, over a chequered ground.
function letters(g,text,s){
 const white='#f3f3f1',yellow='#e3d33c',step=184
 ;[...'blackcrows'].forEach((letter,i)=>{
  const a=1840-(i+1)*step
  for(const k of [0,1]){
   const on=(i+k)%2;g.save();g.beginPath();g.rect(a,k?0:-75,step,75);g.clip();fill(g,on?yellow:white,a,a+step)
   g.translate(a+step/2,0);g.rotate(Math.PI/2);g.font='800 100px Helvetica,Arial,sans-serif';g.textAlign='center';g.textBaseline='alphabetic';const m=g.measureText(letter),h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent
   g.scale(146/m.width,step*1.02/h);g.fillStyle=on?white:yellow;g.fillText(letter,0,h/2-m.actualBoundingBoxDescent);g.restore()
  }
 })
 for(const w of [-71,67]){g.fillStyle='#17181a';g.fillRect(0,w,1840,4)}
 crow(g,text,s,'#101112','#101112')
}
// Chevrons that flatten out under the boot.
function ripples(g,text,s){
 const base='#ee5a26',line='#f8e6d8';fill(g,base)
 for(let i=0;i<48;i++){
  const u=1490-i*25.5,k=Math.abs(i-24)/24,h=lerp(0,56,k**1.3),t=lerp(.9,12,k**2)
  g.strokeStyle=line;g.lineWidth=t;g.lineJoin='miter';g.beginPath();g.moveTo(u-h,-Math.min(66,50+i*4));g.lineTo(u,0);g.lineTo(u-h,Math.min(66,50+i*4));g.stroke()
 }
 crow(g,text,s,line,line)
}
// Marks shared by all Dynastar tops.
function star(g,text,s,word,dark,small='#f4f4f4'){
 const round='Futura,"Century Gothic","Avenir Next",Helvetica,Arial,sans-serif'
 g.lineCap='round';g.strokeStyle=dark;g.lineWidth=4;g.beginPath();g.moveTo(245,-62);g.bezierCurveTo(330,45,420,38,505,-62);g.stroke()
 g.fillStyle=word;text('DYNASTAR',1610,34,25,{font:round,length:176});text(s.name.match(/\d+/)[0],186,0,30,{across:true,font:round,weight:800})
 text(s.name.replace(/ \d.*/,''),160,0,9,{across:true,font:round})
 shape(g,small,[[88,-15],[118,0],[88,15],[97,0]]);g.fillStyle=small;text('DYNASTAR',66,0,11,{across:true,font:round,length:56})
}
// A soft run of colours from tail to tip, crossed by one long wave.
const fade=(stops,wave,word,dark,small)=>(g,text,s)=>{
 const f=g.createLinearGradient(0,0,1840,45);for(const [t,c] of stops)f.addColorStop(t,c);g.fillStyle=f;g.fillRect(0,-75,1840,150)
 // Broad where it rises, a thin line by the tip.
 g.fillStyle=wave;g.beginPath();g.moveTo(905,75);g.bezierCurveTo(1010,-40,1090,-58,1200,-34);g.bezierCurveTo(1300,-8,1370,34,1475,60);g.bezierCurveTo(1370,38,1290,8,1195,-14);g.bezierCurveTo(1100,-30,1040,0,965,75);g.closePath();g.fill()
 star(g,text,s,word,dark,small)
}
// Blurred colours crossed by cracked dark bands.
const blur=(base,spots,word,crack)=>(g,text,s)=>{
 fill(g,base);const rnd=dice(s.waist*131+5)
 for(let i=0;i<44;i++){
  const u=1840*rnd(),w=(rnd()-.5)*150,r=70+130*rnd(),c=spots[i%spots.length],f=g.createRadialGradient(0,0,0,0,0,r)
  f.addColorStop(0,c+'e0');f.addColorStop(.45,c+'90');f.addColorStop(1,c+'00');g.save();g.translate(u,w);g.rotate(.5);g.scale(1.25,.62);g.fillStyle=f;g.fillRect(-r,-r,2*r,2*r);g.restore()
 }
 for(const [a,b] of [[505,690],[1010,860],[1020,1290],[1290,1560]]){
  const down=a<900||a===1290,y=t=>(down?1:-1)*lerp(74,-74,t),n=22,edge=k=>Array.from({length:n+1},(_,i)=>[lerp(a,b,i/n)+k*(7+9*rnd()),y(i/n)])
  shape(g,'#0b0c12',[...edge(-1),...edge(1).reverse()])
  g.strokeStyle=crack;g.lineCap='round'
  for(let i=0;i<16;i++){const t=rnd(),u=lerp(a,b,t)+(rnd()-.5)*16,w=y(t);g.lineWidth=.8+1.6*rnd();g.beginPath();g.moveTo(u,w);g.lineTo(u+(rnd()-.5)*26,w+(rnd()-.5)*22);g.stroke()}
 }
 star(g,text,s,word,'#0b0c12')
}
const list=[]
const add=(maker,woman,name,waist,length,radius,draw)=>list.push({id:(maker+'-'+name).toLowerCase().replace(/ /g,'-'),maker,woman,name,waist,length,radius,draw})
const crows=(...a)=>add('Black Crows',...a),dyna=(...a)=>add('Dynastar',...a)
crows(false,'atris',105,184.3,20,brush('#0c2130','#5fd6ab',{top:'#e8dc35',tail:'#e8dc35',rim:'#c9d23a'}))
crows(false,'nocta',122,185.4,19,brush('#cc2440','#e09a2c',{top:'#f6f1ee',tail:'#f0c9b8',rim:'#e09a2c'}))
crows(false,'corvus',110,186.2,25,brush('#0a090c','#d42f8e',{rim:'#6d2a86'}))
crows(false,'anima',115,189.2,19,arrows('#c5d68f','#1f3527',{way:-1}))
crows(false,'vena cor',100,181.1,17,letters)
crows(false,'mirus cor',87,178,13,ripples)
crows(false,'serpo',93,180.1,20,arrows('#f5f6f8','#0a1482'))
crows(false,'camox',98,182.1,18,arrows('#c92a2c','#f7f7f7',{tail:'#c92a2c'}))
crows(false,'sato',88,173.4,17,arrows('#64653a','#f5f5f3'))
crows(false,'octo',84,173.4,14,arrows('#dcee4a','#0e1112'))
crows(false,'captis',90,178.4,18,arrows('#f6f8f7','#7df290'))
crows(false,'draco freebird',110,181.7,21,plain('#cf3f3f'))
crows(false,'navis freebird',104,179.4,21,plain('#62e63e'))
crows(false,'orb freebird',91,173.2,18,plain('#f2ee45'))
crows(false,'camox freebird',97,179.2,18,plain('#dd2a20'))
crows(false,'ova freebird',85,176,17,plain('#4596e0','#f3f7fb','#23282c'))
crows(false,'mentis freebird',80,171,19,plain('#93e6e6'))
crows(true,'atris birdie',105,172.1,19,brush('#b5dcd3','#eceeec',{top:'#14203f',tail:'#14203f'}))
crows(true,'anima birdie',115,176.6,19,arrows('#e8449c','#dcd6d8',{way:-1}))
crows(true,'camox birdie',97,169.1,18,arrows('#ee5338','#f8f7f8'))
crows(true,'sato birdie',88,167.2,17,arrows('#2f0878','#f6f5f9'))
crows(true,'octo birdie',84,167.2,14,arrows('#7a88d8','#f2f3f8'))
crows(true,'captis birdie',90,166.2,17,arrows('#a5e3df','#f4f7f8'))
dyna(false,'M-Free 94',94,179,18,blur('#3a4a4b',['#12171a','#5c7272','#3c2d70','#1c2426','#6a5596'],'#b56fdc','#3a3560'))
dyna(false,'M-Free 100',100,179,18,blur('#143f96',['#37b6ee','#0a1330','#2a7ad8','#0d1c4c','#3fa6cc'],'#ee3550','#3f86d8'))
dyna(false,'M-Free 108',108,182,18,blur('#dc431d',['#f2a441','#2c0c10','#f06b20','#e93b90','#1b0b0d','#f0801f'],'#4fc9f0','#7a2a18'))
dyna(false,'M-Free 112',112,181,18,blur('#3b35cc',['#f03ca8','#49c6f7','#2219a4','#7c4ce2','#2a5ae0'],'#f2cb3a','#5a3a90'))
dyna(false,'M-Pro 94 Ti',94,178,18,fade([[0,'#141310'],[.13,'#25231c'],[.34,'#4a5e57'],[.6,'#5b7169'],[.85,'#4a5c58'],[1,'#323d3d']],'#4a7a32','#d0902c','#0e0e0c'))
dyna(false,'M-Pro 100 Ti',100,180,18,fade([[0,'#1b1424'],[.25,'#3a1c2e'],[.42,'#85213a'],[.55,'#c9343e'],[.72,'#93293c'],[.88,'#54283c'],[1,'#33222f']],'#cb171d','#dc3c50','#0f0b14'))
dyna(false,'M-Cross 82',82,176,15,fade([[0,'#171730'],[.12,'#2a2038'],[.3,'#a5634f'],[.5,'#ee9b7a'],[.72,'#f0953f'],[.9,'#e08a52'],[1,'#33264a']],'#f28a26','#ffdca6','#15142c'))
dyna(false,'M-Cross 88',88,180,16,fade([[0,'#141644'],[.13,'#1f2466'],[.3,'#4a48ac'],[.5,'#8d76ce'],[.75,'#6f58b8'],[1,'#282060']],'#3a197a','#f26c3e','#11113a'))
dyna(true,'M-Pro W 92',92,162,15,fade([[0,'#b7a2da'],[.1,'#f0d4ca'],[.24,'#b9b5ea'],[.45,'#9ec3ee'],[.65,'#b7d1f2'],[.9,'#d2defa'],[1,'#c6d4f6']],'#5a92e0','#5a3fc4','#8f7fd0','#ffffff'))
dyna(true,'M-Pro W 98',98,170,16,fade([[0,'#130c12'],[.07,'#1d0f1a'],[.13,'#8a1b5a'],[.2,'#e79cd7'],[.28,'#bf2f69'],[.36,'#1f142b'],[.45,'#183f9e'],[.56,'#e18be0'],[.68,'#8b6bd1'],[.8,'#8fa3a0'],[.9,'#dcda5e'],[1,'#f5e24a']],'#b768e0','#ec3f7c','#2a0d20'))
dyna(true,'M-Cross W 82',82,162,14,fade([[0,'#6c7bcc'],[.1,'#70b4f0'],[.25,'#8f95dc'],[.5,'#bab0e7'],[.7,'#b3b0e8'],[.9,'#6aa0e8'],[1,'#5a8ee0']],'#a297de','#f2e8d2','#4a56a8'))
dyna(true,'M-Cross W 88',88,162,15,fade([[0,'#8fc4c6'],[.07,'#94bfc0'],[.16,'#b9433f'],[.35,'#e08b8b'],[.55,'#f8bbc9'],[.76,'#f3b5d6'],[.9,'#8fc6c8'],[1,'#8fc4c6']],'#f0949f','#ea3f96','#8a2424'))
export const skis=Object.fromEntries(list.map(s=>[s.id,s]))
// Every model comes up once, in a new order, before any comes back.
const decks={}
export function draw(woman){
 const key=woman?'woman':'man',last=decks[key]?.last;let deck=decks[key]?.cards
 if(!deck?.length){
  deck=list.filter(s=>s.woman===!!woman).map(s=>s.id)
  for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
  if(deck.at(-1)===last)deck.reverse()
 }
 const id=deck.pop();decks[key]={cards:deck,last:id};return id
}
// One texture, repainted when the skis change.
export function skiTop(width=512){
 const c=document.createElement('canvas');c.width=width;c.height=width*8;const g=c.getContext('2d'),t=new T.CanvasTexture(c);t.flipY=false;t.anisotropy=8;t.colorSpace=T.NoColorSpace
 const text=(word,u,w,size,{across=false,font='Helvetica,Arial,sans-serif',weight=700,length}={})=>{
  g.save();g.translate(u,w);if(across)g.rotate(Math.PI/2);g.textAlign='center';g.textBaseline='middle';g.font=`${weight} ${size}px ${font}`
  if(length)g.scale(length/g.measureText(word).width,1);g.fillText(word,0,0);g.restore()
 }
 let shown
 return {texture:t,show(id){
  const s=skis[id]||list[0];if(s===shown)return s
  g.setTransform(0,-c.height/1840,c.width/142,0,c.width/2,c.height);g.save();s.draw(g,text,s);g.restore();t.needsUpdate=true;return shown=s
 }}
}
