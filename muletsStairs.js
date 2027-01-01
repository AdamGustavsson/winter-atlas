// The floor of the snow-covered balcony is 15 mm above the surveyed
// building origin. Local +X follows the walk to the door, -Z faces out.
export const muletsSite={x:-562.625,y:3049.46,z:3020.5,a:-1.147}
export const muletsStairs={
 count:17,run:.312,rise:.19,width:1.06,yaw:Math.PI/2-muletsSite.a,
 deck:.015,edge:-4.04,z:-4.9,rail:.55,grip:.98
}

// 0 stands on the rock-side landing, 1..count on open steel treads,
// count+1 on the balcony. Fractions track the moving centre of mass.
export function stairLocal(i,side=0){
 const {count,run,rise,edge,deck,z}=muletsStairs
 return {x:edge+(i-count-.5)*run,y:deck-rise*Math.min(count+1,Math.max(0,count+1-i)),z:z-side}
}
export function stairPoint(i,side=0){
 const {x,y,z}=stairLocal(i,side)
 const {a}=muletsSite,c=Math.cos(a),s=Math.sin(a)
 return {x:muletsSite.x+c*x-s*z,y:muletsSite.y+y,z:muletsSite.z+s*x+c*z,yaw:muletsStairs.yaw}
}
