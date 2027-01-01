import {contactPatch,snowForces} from './skiForces.js'
import {canDouble,popFlight} from './skiPop.js'
import {canKick} from './kickAir.js'
import {powderDrag} from './snowDay.js'

// Project an unsteered approach from the current momentum frame. Sample
// the same terrain, obstacle and landing checks as a real release. This
// is a read-only estimate. A steering input or a change of snow can move
// the lip, so the real pop still checks its own position and velocity.
export function checkDrop({x,z,yaw,speed,edge,drift,brace,check,soft,support,gear},height,snow,solid,paused,heldTime){
 const dt=1/120
 let best=null,travel=0
 // Extension takes 15 simulation steps. Only the first live sample can
 // give a release cue. On sharp rolls show an approach hint up to half
 // a second earlier, without promising an immediate trick.
 const release=14
 for(let i=0;i<=(paused?216:release+60);i++){
  if(speed<4)break
  const p=contactPatch(height,x,z,yaw,speed,support,dt)
  if(!Number.isFinite(p.floor))break
  support=p.support
  const pace=Math.min(1,speed/7)
  edge*=Math.exp(-dt*gear.roll*(23-pace*(9+3*soft)))
  brace*=Math.exp(-11*dt)
  check*=Math.exp(-10*dt)
  const forces=snowForces(gear,p,speed,edge,soft,brace,check,drift,dt)
  drift=forces.drift
  if(paused?i>=70&&i%2===0:i>=release&&(i-release)%4===0){
   const layout=(paused?0:heldTime)+(i-release)*dt>=1-1e-8
   const j=popFlight(x,z,yaw,speed/p.scale,1,0,false,snow,solid,false,edge,true,layout)
   if(j){
    const type=j.steep?'straight':j.layout?'layout':canKick(j)?'grab':'straight'
    if(!paused&&i>release){
     if(type!=='straight')return {type:'approach',upcoming:type}
    }else{
     const rank=(j.layout?10:type==='grab'?5:0)+j.duration
     if(!best||rank>best.rank)best={type,rank,travel,drop:j.drop,double:!j.steep&&layout&&!!canDouble(j),spin:!j.steep&&j.speed>=10&&j.duration>=.9&&j.peak>.93}
     if(!paused&&type!=='straight')return best
    }
   }
  }
  yaw+=forces.rate*dt
  const drag=forces.scrub+powderDrag(speed,edge,gear.float)
  speed=Math.max(0,Math.min(Math.max(28,speed),speed+dt*(p.down-.42-.009*speed*speed-drag)))
  const step=dt*speed/p.scale
  travel+=step;x+=step*Math.sin(yaw);z+=step*Math.cos(yaw)
  if(i%3===0&&solid(x,z,.6)>height(x,z)+.45)break
 }
 return best
}
