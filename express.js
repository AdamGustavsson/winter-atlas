// SNCF line 896000. Distance along the IGN centre line, station,
// platform side, arrival in the time-lapse and seconds at the platform.
// The final column is the camera angle from the track axis. Keep the
// camera close to that axis on the narrow approaches through town.
export const stations=[
 [95,'Les Houches',1,0,7,0.105],
 [2770,'Taconnaz',-1,79,4,-0.74],
 [4101,'Les Bossons',1,123,5,0.44],
 [5026,'Les Pélerins',1,159,4,0.066],
 [5936,'Les Moussoux',1,193,4,0.24],
 [6771,'Chamonix Aiguille du Midi',1,225,5,0.048],
 [7436,'Chamonix Mont-Blanc',1,254,9,0.018],
 [9926,'Les Praz de Chamonix',1,331,5,0.37],
 [11416,'Les Tines',1,380,5,0.87],
 [13416,'La Joux',1,442,4,1.08],
 [15717,'Argentière',1,510,7,0.09],
 [17872,'Montroc-le-Planet',-1,577,6,-0.57],
 [20707,'Le Buet',1,658,5,0.097],
 [22488,'Vallorcine',-1,715,10,-0.72]
]
export const express={
 kind:'montBlancExpress',slug:'mont-blanc-express',title:'Mont-Blanc Express',
 sub:'Les Houches to Vallorcine',sectors:['houches','brevent','balme'],
 from:stations[0][0],to:stations.at(-1)[0],duration:725,
 stages:stations.map(([,name,,t])=>[Math.max(0,t-6),name]),
 stops:stations.flatMap(([d,,,t,wait])=>[[t,d],[t+wait,d]])
}
express.stages.splice(12,0,[592,'Tunnel des Montets'])

// A three-part Z 850. The motor car carries two bogies and the outer
// trailers each ride a bogie at the cab and the adjacent articulation.
export function expressPose(track,d,sign){
 const a=track.sample(d+(sign?sign*8.9:-4.6)),b=track.sample(d+(sign?sign*17.6:4.6))
 const x=b.x-a.x,z=b.z-a.z
 return [(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,-Math.atan2(z,x),Math.atan2(b.y-a.y,Math.hypot(x,z))]
}
