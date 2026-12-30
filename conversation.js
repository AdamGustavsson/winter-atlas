// Short reverse angles on a shared rest clock. The camera, expression and
// eyeline at a given moment are identical on playback, pause and seek.
import {MathUtils} from 'three'
const {smoothstep:S,lerp}=MathUtils
const {sin,cos}=Math
export const partyRoles=woman=>woman?['guide','him','her']:['guide','her','him']

export function conversation(trip,t,aspect,height,solid){
 const chapter=trip.chapters.find(([start,kind])=>kind==='rest'&&t>=start&&t<start+28)
 if(!chapter)return
 const bench=chapter[2]==='requin',time=t-chapter[0]-(bench?4:9)
 if(time<0||time>=18)return
 const roles=partyRoles(trip.woman)
 // A story from the guide, a look between the two guests, his dry reply.
 const beat=Math.floor(time/4.5),phase=time/4.5-beat
 const who=roles.indexOf(['guide','her','him','guide'][beat])
 const actor=trip.at(t,{},who)
 if(!actor.rest||!actor.pause||actor.pause.pivot)return
 const a=actor.yaw,side=bench?[1,-1,1][who]:[1,1,-1][who]
 const angle=a+side*(.29+.12*phase+(beat===3?.28:0))
 const [x,z]=[actor.x,actor.z],sit=!!actor.pause.seat
 const back=sit?(bench?.41:.21):0
 const cx=x-back*sin(a),cz=z-back*cos(a)
 const y=height(cx,cz)+(sit?(bench?1.26:.87):1.63)
 const d=1.48,ex=cx+d*sin(angle),ez=cz+d*cos(angle)
 // Reject an obstructed lens on a steep or crowded summit.
 for(const f of [.33,.67,1]){
  const u=lerp(cx,ex,f),v=lerp(cz,ez,f)
  if(Math.max(height(u,v),solid(u,v,.15))>y-.29)return
 }
 const size=(beat===3?.68:.49)+.055*(1-phase)+Math.max(0,.84-aspect)*.53
 return {time,who,roles,bench,side,beat,size,shot:[ex,y+.083,ez,cx,y,cz]}
}
export function reaction(scene,k){
 const {roles,time,bench}=scene
 const name=roles[k],guide=k===0
 // On the terrace the guide sits at one end. On snow he stands between them.
 const side=bench?[1,-1,1][k]:[1,1,-1][k]
 const laugh=name==='her'?6.1:name==='him'?10.1:14.4
 const grin=S(time,laugh-1.1,laugh+.7)*(1-S(time,laugh+2,laugh+4))
 const attention=S(time,laugh-1.45,laugh-.1)*(1-S(time,laugh+1.6,laugh+3.45))
 const look=side*(.28+.47*attention+.072*sin(1.38*time+k))
 return {name,time,smoking:guide&&bench,glance:side*(.24+.56*attention),
  smile:.31+.58*grin+.085*sin(time*2.8+k),
  nod:.035*sin(time*2+k)+.077*grin*sin(time*6.6),look}
}
