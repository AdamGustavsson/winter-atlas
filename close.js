export const closeViews=[
 ['Montenvers forest',3400,1868,-4730,79,-1.46,.132],
 ['Chamonix rooftops',-262,1051,-3295,168,.62,.365],
 ['Glacier ice',4995,2318,885,143,.55,.217],
 ['Plan de l’Aiguille',1076,2312,-947,80,2.67,.202],
 ['Piton Nord station',1368,3787,1516,82,.35,.17],
 ['Grands Mulets refuge',-563,3051,3021,47,1.08,.24],
 ['Summit terrace',1395,3841,1584,59,-1.47,.22],
 ['Beside the séracs',4982,2335.6,946,25,.75,.211],
 ['Chamonix station',-153,1038,-2732,62,2.41,.2],
 ['Lower pylon',642,1963,-1583,123,-1.47,.19],
 ['Upper cabin',1339.056,3579.84,1314.996,15.2,1.072,.104],
 ['Wind lips',5004,2341.5,1073,10.5,-1.93,.246],
 ['West face',839,3140,2020,1640,-1.35,.405],
 ['Couloir des Cosmiques',976,3264,2201,498,-1.32,.428],
 ['Glacier Rond',1037,3327,1856,567,-1.96,.48],
 ['Midi to Plan',838,2920,746,3510,-1.34,1.46],
 ['Dent du Géant',6484,3945,3192,330,3.6,.1],
 ['Tour des Périades',6890,2530,175,6200,-.17,1.30],
 ['Périades ascent',6500,2855,1727,980,-1.05,.405],
 ['Grands Mulets',100,3340,3190,6700,-1.30,1.02],
 ['Grands Mulets ascent',-685,2900,2840,715,.49,.59],
 ['Flambeaux pylon',4698.4,3471.9,4706.3,39,.99,.17],
 ['Mont Blanc summit',-150,4720,6680,560,-.45,.36],
 ['Lower cabin',37.049,1205.64,-2462.687,15.15,.66,.14],
 ['Panoramic cabins',3534.64,3264.82,3430.77,14.7,.215,.146],
 ['Crochues Bérard',300,2100,-11400,7600,-.9,.95],
 ['Col des Crochues',-200,2590,-9290,640,2.25,.4],
 ['Col du Belvédère map',500,2100,-11500,7600,-.9,.95],
 ['Col du Belvédère',170,2610,-10480,980,2.2,.42],
 ['Arve',-81,1042,-3769,39,3.32,.42],
 ['Rue du Docteur Paccard',-303,1037,-3170,44,.55,.12],
 ['Place Balmat',-217,1036,-3276,42,6.25,.15],
 ['Rue des Moulins',-163,1036,-3432,34,3.4,.17],
 ['Chamonix Sud',-300,1036,-2788,62,4.55,.2],
 ['ENSA Couloir',-2330,2020,-3960,2050,1.98,.42],
 ['Pente de l’Hôtel',-2200,2280,-5170,2360,1.29,.88],
 ['Col du Passon',6770,2400,-9250,8000,-1.34,1.10],
 ['Couloir du Passon',8320,2940,-9510,590,3.04,.45],
 ['Séracs d’Argentière',7040,2170,-8470,395,-1.03,.51],
 ['Midi Z',1466,3748,1529,65,-.25,.78],
 ['Refuge des Cosmiques',1300,3606,2190,49,2.82,.045],
 ['Grand Hôtel du Montenvers',3408,1915,-4607,48,2.63,.127],
 ['Gare du Montenvers',3434,1916.7,-4430,36,-.45,.185],
 ['Refuge du Requin',4645.75,2520.8,755.5,32,-2.34-Math.PI/2,.235],
 ['Refuge du Lac Blanc',1190,2359,-9860,51,-2.65,.24],
 ['Chalet de Lognan',6253,2037,-8907,41,-1.52,.149],
 ['Refuge du Col de Balme',6978,2209,-15157,44,-1.59,.18],
 ['Hôtel du Prarion',-9100,1866,1440,61,-.87,.074],
 ['La Chavanne',975,1871,-7909,47,-2.98,.25],
 ['Plan Joran',4568,1920,-8354,68,2.46,.48],
 ['Train du Montenvers',186,1044,-3198,38,-1.61,.197],
 ['Tramway du Mont-Blanc',-7328,1772.4,2568,36,2.23,.139],
 ['Viaduc du Montenvers',3284,1854.6,-4706,67,-.526,.077],
 ['Nid d’Aigle',-5299,2415,4400,68,-2.16,.19],
 ['Mont-Blanc Express',-5690.87,981.8,252.97,47,-2.015,.4],
 ['Gare de Vallorcine',4070.91,1262.1,-15642.95,44,3.06,.39],
 ['Tunnel du Mont Blanc',-758,1278,-821,29,-1.62,.105],
 ['Péage du Mont Blanc',-781,1277,-796,48,-2.14,.167],
 ['Plateforme du tunnel',-798,1273,-814,200,-1.16,.83],
 ['Lacets de la N205',-972,1160,-1190,920,-.18,.74],
 ['Route Blanche',-3061,1015,-666,129,-2.18,.25],
 ['Viaduc des Égratz',-10825,689,-3460,373,-1.02,.29],
 ['Pas de Chèvre',5540,2590,-5910,1120,-1.94,.45],
 ['Moyen Envers du Plan',3450,2930,720,3850,2.28,1.06],
 ['Vallée Blanche classique',3600,2520,-450,7890,1.52,1.24]
]
export function tourForView(i){
 if(i===17||i===18)return 'tour'
 if(i===19||i===20)return 'mulets'
 if(i===25||i===26)return 'crochues'
 if(i===27||i===28)return 'belvedere'
 return ''
}
// Turn the long station-to-station axis up the screen in portrait.
export function detailFrame(index,aspect=innerWidth/innerHeight){
 // The classic line curves around the icefall before running down the
 // Mer de Glace. Look along the glacier in portrait and across it in landscape.
 if(index===64){
  if(aspect<.68)return [3730,2170,-1820,Math.max(11600,4170/aspect),.22,1.22]
  if(aspect<1.25)return [3870,2280,-1300,aspect<1?10350:12100,.73,1.24]
  const frame=closeViews[index].slice(1)
  frame[3]=Math.max(frame[3],11900/aspect)
  return frame
 }
 // Look across the descent from the Géant side, clear of the Plan ridge.
 // On narrow screens align the descent with the long axis of the viewport.
 if(index===63){
  if(aspect<.68)return [3850,2640,485,Math.max(5930,2240/aspect),1.37,1.02]
  if(aspect<1.25)return [3770,2650,430,Math.max(5150,3300/aspect),1.65,.94]
  const frame=closeViews[index].slice(1)
  frame[3]=Math.max(frame[3],4920/aspect)
  return frame
 }
 if(index>=40){
  const frame=closeViews[index].slice(1)
  frame[3]*=Math.max(1,(index===42?.71:index===40?.78:1.04)/aspect)
  return frame
 }
 if(index===36)return aspect<1.17?[7000,2400,-9250,Math.max(10000,5000/aspect),-.08,1.32]:[6770,2400,-9250,Math.max(7350,9800/aspect),-1.34,1.10]
 if(index===15){
  if(aspect<1.09)return [765,2920,372,Math.max(4740,1935/aspect),-.08,1.51]
  return [838,2920,746,Math.max(3510,4550/aspect),-1.34,1.46]
 }
 if(index===17)return [6890,2530,175,Math.max(6200,4950/aspect),-.17,1.30]
 if(index===18&&aspect<.85)return [6490,2845,1720,1080,-1.02,.52]
 if(index===35){
  const frame=closeViews[index].slice(1)
  frame[3]=Math.max(2360,2760/aspect)
  if(aspect<1.1)return [-2220,2310,-5200,Math.max(3050,1840/aspect),2.87,1.24]
  return frame
 }
 if(index===34&&aspect<.75){
  const frame=closeViews[index].slice(1)
  frame[3]*=.75/aspect
  return frame
 }
 if(index===19){
  if(aspect<1.20)return [-40,3430,2700,Math.max(11300,4300/aspect),-.17,.77]
  return [100,3340,3190,Math.max(6200,11900/aspect),-1.30,1.02]
 }
 // Look up the Bérard valley's long axis when the screen is narrow.
 if((index===25||index===27)&&aspect<1)return [1000,2000,-11500,Math.max(8200,4500/aspect),3.72,1.02]
 if((index===26||index===28)&&aspect<.85)return [...closeViews[index].slice(1,4),closeViews[index][4]*1.3,...closeViews[index].slice(5)]
 if(index===20&&aspect<.85)return [-680,2900,2840,855,.35,.67]
 return closeViews[index].slice(1)
}

// A straight interpolation of two clear views can still cross a spur.
// Survey the curved approach once, then ease the arc up ahead of each
// obstruction. Leave the endpoints untouched, even on very short moves.
export function approach(start,end,height){
 const from=start.slice(),span=Math.hypot(end[0]-from[0],end[2]-from[2])
 const arc=Math.min(1450,span*.27)
 from[4]+=Math.round((end[4]-from[4])/(2*Math.PI))*Math.PI*2
 function pose(f){
  const p=from.map((v,i)=>v+(end[i]-v)*f)
  const lift=Math.sin(f*Math.PI)**2*arc
  p[1]+=lift;p[3]+=lift*.76
  return p
 }
 const bumps=[]
 if(span>300||Math.abs(end[3]-from[3])>500)for(let i=1;i<128;i++){
  const f=i/128,[x,y,z,d,a,e]=pose(f)
  let need=0
  for(const t of [.2,.4,.6,.75,.9,1]){
   const r=t*d*Math.cos(e),ground=height(x+r*Math.sin(a),z-r*Math.cos(a))
   need=Math.max(need,ground+Math.min(85,d*.09)*t-y-t*d*Math.sin(e))
  }
  if(need>0)bumps.push([f,need])
 }
 return f=>{
  const p=pose(f)
  let rise=0
  for(const [at,need] of bumps){
   const t=Math.min(1,Math.abs(f-at)/Math.min(.22,f<at?at:1-at))
   rise=Math.max(rise,need*(1-t*t*(3-2*t)))
  }
  p[1]+=rise
  return p
 }
}

// Keep the descent beyond Pierre à Bérard visible over the snow roll.
// The ink stays on the terrain, with the original depth test.
export function berardEye(seconds){
 const t=Math.min(1,Math.abs(seconds-79)/11)
 return 155*(1-t*t*(3-2*t))
}

// Choose the sun facing each elevation on first arrival.
export function detailLight(i){
 if(i>=40)return [42,43,44,45,46,47,50,52,56,57,58,59,62].includes(i)?1:0
 return i===9||i>=12&&i<16||i===18||i>=30?1:0
}
