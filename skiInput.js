// Merge a standard gamepad into existing keyboard and touch commands.
// Remap stick travel outside the dead zone for fine edge adjustments.
// Losing the controller while crouched must never count as a release.
export function skiInput(){
 let lastJump=false
 return (keys,pads)=>{
  const pad=standardPad(pads)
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


export function standardPad(pads){
 for(const pad of pads)if(pad?.connected&&pad.mapping==='standard')return pad
}

// These buttons have a single action on press. Keep their history
// across retries and pauses, and ignore buttons held on connection.
const commands=[[8,'help'],[9,'pause'],[1,'back'],[3,'retry'],[2,'camera'],[0,'accept'],[14,'prev'],[15,'next'],[12,'up'],[13,'down']]
export function skiButtons(){
 let last=null,previous=0
 return pad=>{
  let mask=0
  if(pad)for(const [i] of commands)if(pad.buttons[i]?.pressed)mask|=1<<i
  const fresh=last===pad?.index?mask&~previous:0
  last=pad?.index;previous=mask
  if(fresh)for(const [i,action] of commands)if(fresh&(1<<i))return action
 }
}
