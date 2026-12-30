// Merge a standard gamepad into existing keyboard and touch commands.
// Remap stick travel outside the dead zone for fine edge adjustments.
// Losing the controller while crouched must never count as a release.
export function skiInput(){
 let lastJump=false
 return (keys,pads)=>{
  let pad
  for(const candidate of pads){
   if(candidate?.connected&&candidate.mapping==='standard'){pad=candidate;break}
  }
  if(!pad){
   if(lastJump)keys.cancelJump=true
   lastJump=false
   return
  }
  const {axes,buttons}=pad,x=axes[0]||0
  const steer=Math.min(1,Math.max(0,(Math.abs(x)-.13)/.87))
  if(!keys.left&&!keys.right){
   if(buttons[14]?.pressed)keys.left=true
   else if(buttons[15]?.pressed)keys.right=true
   else if(steer)keys[x<0?'left':'right']=steer*(.64+.36*steer)
  }
  const brake=buttons[6]?.value||0
  if(brake>.05&&!keys.brake)keys.brake=Math.min(1,(brake-.05)/.95)
  if(buttons[7]?.value>.18)keys.push=true
  lastJump=!!buttons[0]?.pressed
  if(lastJump)keys.jump=true
  return !!(steer||brake>.05||lastJump||buttons[7]?.value>.18||buttons[14]?.pressed||buttons[15]?.pressed)
 }
}
