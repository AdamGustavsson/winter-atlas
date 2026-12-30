// Recreational presets, independent of the survey. Depth is fresh cover
// above the prepared base. A flurry softens the ribs. Deep days bury them.
export const conditions=[
 {id:'firm',cm:0, buried:0,fall:0,wind:0},
 {id:'flurries',cm:6,buried:.42,fall:.31,wind:1.9},
 {id:'powder',cm:28,buried:1,fall:0,wind:0},
 {id:'storm',cm:45,buried:1,fall:1,wind:5.8}
]
export let day=conditions[0]
export function selectSnow(id){
 const match=conditions.find(c=>c.id===id)
 if(!match)return false
 day=match
 return true
}
export const groomed=value=>value*(1-day.buried)
// Extra ploughing resistance from loose snow. Wide, long skis plane
// sooner. Costs more when skiing across an edge than in the fall line.
export function powderDrag(speed,edge,flotation){
 const depth=day.cm/45
 return depth*(1-.38*flotation)*(.045*speed+.003*speed*speed)*(1+.4*Math.abs(edge))
}
export function sink(speed,load){
 return day.cm*.0023*(1+.19*load)/(1+speed*.058)
}
