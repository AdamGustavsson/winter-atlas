import * as T from 'three'
import {chairLines,chairLayout} from './chairSpecs.js'

// One shared, mipmapped sheet. The transparent transfers sit on the actual
// glass, so lettering doesn't replace the reflection across a whole pane.
export const fleet={
 1183440386:'montenvers',
 4821092:'brevent',187932942:'planpraz',217343492:'liaison',368611365:'funi',25277191:'flegere',
 23266367:'bochard',305162724:'joran',1447077066:'lognan',1447084429:'tricable',
 37281908:'vallorcine',23186074:'charamillon',23575302:'prarion',23575314:'bellevue'
}
const names={
 montenvers:['MER DE GLACE','MER DE GLACE','MONTENVERS'],
 brevent:['LE BRÉVENT','PLANPRAZ   •   2 000 m','LE BRÉVENT   •   2 525 m'],
 liaison:['BRÉVENT – FLÉGÈRE','LIAISON   •   FLÉGÈRE','LIAISON   •   BRÉVENT'],
 planpraz:['CHAMONIX','CHAMONIX   •   PLANPRAZ','PLANPRAZ   •   2 000 m'],
 flegere:['LA FLÉGÈRE','LES PRAZ   •   LA FLÉGÈRE','LA FLÉGÈRE   •   1 894 m'],
 funi:['Funi 2000','F U N I   2 0 0 0','F U N I   2 0 0 0'],
 lognan:['GRANDS MONTETS','ARGENTIÈRE   •   LOGNAN','LOGNAN   •   1 972 m'],
 tricable:['GRANDS MONTETS','LES GRANDS MONTETS','GRANDS MONTETS   •   3 275 m'],
 joran:['Grands Montets 3300m','PLAN JORAN','PLAN JORAN   •   2 141 m'],
 bochard:['GRANDS MONTETS','BOCHARD','BOCHARD   •   2 765 m'],
 vallorcine:['VALLORCINE','TÉLÉCABINE DE VALLORCINE','VALLORCINE   •   BALME'],
 charamillon:['DOMAINE DE BALME','LE TOUR – CHARAMILLON','CHARAMILLON   •   BALME'],
 prarion:['LES HOUCHES','Le Prarion','Le Prarion   •   1 900 m'],
 bellevue:['BELLEVUE','TÉLÉPHÉRIQUE DE BELLEVUE','BELLEVUE   •   1 800 m'],
 midi:['AIGUILLE DU MIDI'],midiLower:['AIGUILLE DU MIDI'],panoramic:['PANORAMIC']
}
const extra=['lognanLine','disc','chamonix','circle','valley','montets','houches','natural','funiFront','number','diamond','exit','entry','poma']
const keys=Object.keys(names).flatMap(k=>names[k].map((_,i)=>k+(i===0?'':i===1?'Base':'Top'))).concat(extra)
const chairLabels=new Map()
for(const id in chairLines)for(const top of [false,true]){
 const {key,sign}=chairLayout(id,top)
 keys.push(key);chairLabels.set(key,sign)
}
const cols=4,rows=Math.ceil(keys.length/cols)
export function decalUV(key){
 const i=keys.indexOf(key)
 if(i<0)throw Error('Missing lift transfer '+key)
 return [i%cols/cols,1-(1+Math.floor(i/cols))/rows,1/cols,1/rows]
}
let atlas
export function cabinLettering(){
 if(atlas)return atlas
 const el=document.createElement('canvas');el.width=cols*512;el.height=rows*160
 const g=el.getContext('2d')
 for(const [i,key] of keys.entries()){
  g.save();g.translate((i%cols)*512,Math.floor(i/cols)*160)
  g.fillStyle=g.strokeStyle='#fcfeff';g.textAlign='center';g.textBaseline='middle'
  g.lineJoin='round';g.lineCap='round'
  function label(msg,x,y,width,h,weight=800){
   g.save();g.translate(x,y);g.font=weight+' '+h+'px Helvetica,Arial,sans-serif'
   g.scale(width/g.measureText(msg).width,1);g.fillText(msg,0,4);g.restore()
  }
  function peaks(x,y,s){
   g.save();g.translate(x,y);g.scale(s,s);g.lineWidth=7
   g.beginPath();g.moveTo(-48,25);g.lineTo(-14,-28);g.lineTo(22,25);g.lineTo(-18,25);g.lineTo(13,-21);g.lineTo(45,25);g.lineTo(35,25);g.stroke();g.restore()
  }
  function circle(x,y,s){
   g.save();g.translate(x,y);g.scale(s,s);g.lineWidth=6
   g.beginPath();g.arc(0,0,65,0,2*Math.PI);g.stroke();peaks(0,0,1.14);g.restore()
  }
  if(chairLabels.has(key)){
   const txt=chairLabels.get(key)
   peaks(52,80,.79)
   label(txt,295,80,Math.min(399,txt.length*55),98,700)
  }else if(key.endsWith('Base')||key.endsWith('Top')){
   const base=key.endsWith('Base'),kind=key.slice(0,base?-4:-3)
   const txt=names[kind][base?1:2]
   if(kind==='charamillon'){
    circle(77,80,.89);label(txt,321,54,337,57);label('Domaine de Balme',321,112,251,36,500)
   }else if(kind==='prarion'){
    g.lineWidth=8;g.beginPath();g.roundRect(35,62,70,69,13);g.moveTo(20,29);g.lineTo(127,21);g.moveTo(68,25);g.lineTo(68,61);g.moveTo(35,104);g.lineTo(105,104);g.moveTo(70,62);g.lineTo(70,104);g.stroke()
    label(txt,315,81,332,105)
   }else{
    circle(65,80,.76);label(txt,307,80,360,100)
   }
  }else if(key==='lognanLine'){
   label('ARGENTIÈRE   1236 m',116,81,184,99);label('LOGNAN   1967 m',399,81,174,99)
  }else if(key==='disc'){
   g.beginPath();g.arc(256,80,74,0,Math.PI*2);g.fill()
   g.strokeStyle=g.fillStyle='#19232c';g.lineWidth=4
   g.beginPath();g.arc(256,80,67,0,Math.PI*2);g.stroke()
   label('LES',256,53,56,22);label('HOUCHES',256,79,115,31);label('SAINT-GERVAIS',256,106,88,16,500)
  }else if(key==='montets'){
   g.save();g.translate(256,80);g.lineWidth=6;g.beginPath();g.arc(0,0,66,-1.7,3.8);g.stroke()
   label('GM',0,-15,105,73,900);label('74',12,28,63,43);g.restore()
  }else if(key==='circle')circle(256,80,1.04)
  else if(key==='valley'||key==='planpraz'){
   g.fillStyle=g.strokeStyle='#242c38';circle(256,54,.63);label('CHAMONIX',256,122,258,37)
  }else if(key==='houches'||key==='prarion'){
   label('LES HOUCHES',180,66,305,65);label('SAINT-GERVAIS',180,110,211,25,500);peaks(413,79,1.47)
  }else if(key==='natural'){
   label('MONT   BLANC',255,48,397,62);label('N A T U R A L   R E S O R T',255,110,382,44,500)
  }else if(key==='funiFront'){
   g.fillStyle=g.strokeStyle='#162532';label('CHAMONIX',256,28,326,43);label('Brévent - Flégère',256,68,260,30,500);circle(256,117,.37)
  }else if(key==='funi'){
   g.fillStyle='#192330';label('Funi 2000',256,80,358,100,600)
  }else if(key==='chamonix'){
   label('M O N T   B L A N C    4810 m',256,34,297,28);label('CHAMONIX',256,97,451,100)
  }else if(key==='panoramic'){
   label('P A N O R A M I C',256,33,396,37);label('MONT-BLANC',256,82,458,67,900);label('4810 M',256,133,239,41)
  }else if(key==='midi'||key==='midiLower'){
   label('1030 m',46,94,67,52);label('AIGUILLE DU MIDI',256,77,336,123);label('3842 m',466,94,67,52)
  }else if(key==='number')label('28',256,79,335,165)
  else if(key==='diamond'){g.fillStyle='#18252c';label('27',256,80,287,145)}
  else if(key==='poma')label('P O M A',256,80,409,99)
  else if(key==='exit'||key==='entry')label(key==='exit'?'SORTIE    →':'ACCÈS    ↑',256,80,446,111)
  else if(key==='brevent'||key==='liaison'||key==='bellevue'){
   label(names[key][0],256,80,481,127)
  }else label(names[key][0],256,80,463,111)
  g.restore()
 }
 atlas=new T.CanvasTexture(el);atlas.anisotropy=4;return atlas
}
