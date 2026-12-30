import {arrival,arrivalPose} from './refugeClimb.js'
import {tourPose} from './motion.js'
import {bridge} from './outing.js'
import {pair,put} from './i18n.js'

export const storyFilm={
 kind:'muletsStory',title:'Ten more steps',sub:'Grands Mulets · Mont Blanc',duration:146,
 stages:[[0,'Ten more steps'],[17,'La Jonction'],[34,'A place at the table'],[52,'Two in the morning'],[72,'The promise'],[91,'Arête des Bosses'],[115,'One last stop'],[136,'Together']]
}
export const storyLabels={
 'A place at the table':'Une place à table','Two in the morning':'Deux heures du matin',
 'The promise':'La promesse','One last stop':'Une dernière pause','Together':'Ensemble'
}

// Screen seconds, tour seconds, orbit start/end, radius start/end,
// camera height above the subject, aim height and lateral framing.
// Every edit samples the same continuous tour for all three people.
const edits=[
 [0,498,1.12,1.46,3.55,3.85,1.1,.97,.19],
 [6,1044,-.25,-.46,23,36,9,1,1.2],
 // A gentler bend below La Jonction keeps both ski sweeps in view.
 [12,3651.32,1.86,1.71,4.62,4.1,1.55,.97,.16],
 [17,7790,1.6,1.33,26,19,10,.88,1.5],
 [24,10920,-.44,-.89,6,4.4,2.5,1.08,-.32],
 [29,13496,1.79,1.48,3.85,4.25,1.32,.81,.19],
 [34,16882,2.56,2.32,10,7.1,3.9,1.94,.26],
 [40,17071,2.3,1.94,7.2,6.25,2.5,1.53,-.79],
 [46,17077,2.09,2.54,10,21,5.3,1.8,-.52],
 [52,19128,2.62,2.48,7.3,5.9,1.67,1.08,-.32],
 [58,19134,2.16,1.87,3.54,3.24,1.51,1.24,.17],
 [65,29884,2.01,2.56,3.3,3.05,1.84,1.36,-.18],
 [72,35610,-.62,-.28,13,17,5,1.4,.75],
 [79,42230,.46,.91,4.6,3.75,1.55,1.12,-.36],
 [85,44618,-2.06,-1.66,3.9,3.6,1.33,1.08,.17],
 [91,49600,-1.61,-1.98,39,58,14,1.1,-3],
 [98,52325,2.73,2.51,4.8,3.3,1.78,1.21,.26],
 [104,54600,-.71,-.34,6.1,5.6,1.43,1.08,-.4],
 [110,55586,1.38,1.13,4.6,4.15,1.76,1.19,.06],
 // Keep the entire push-in outside the companion camera exclusion radius.
 [115,55639,2.08,2.26,2.34,2.12,1.47,1.29,-.06],
 [122,55646,.65,.81,2.38,2.18,1.61,1.37,.11],
 // Stay on Lou until the smile breaks. Open out on the shared laugh.
 [131.7,55655.7,1.7,1.89,3.8,3.55,1.65,1.19,0],
 [136,55660,1.89,2.38,3.55,25,1.65,1.19,0]
]
// Original fictional first-person account. Leave space for the sound of
// the skins, boots and wind. Captions are also sampled correctly on seek.
const script=[
 [1,5.5,'Dad had a trick for getting me up hills.','Papa avait un truc pour me faire monter.'],
 [6.4,11.5,'Ten more steps','Encore dix pas','Grands Mulets  /  Mont Blanc'],
 [12.4,16.9,'Every ten steps he’d say, “Wait for me, Lou.”','Tous les dix pas, il disait « Attends-moi, Lou. »'],
 [18,23,'He’d lean on his poles and make a big show of breathing.','Il s’appuyait sur ses bâtons et soufflait très fort.'],
 [24.5,28.7,'I was six. I felt terribly strong.','J’avais six ans. Je me croyais invincible.'],
 [34.5,39.6,'My brother and I booked three bunks here last spring.','Au printemps dernier, mon frère et moi avons réservé trois couchettes.'],
 [41,45.8,'In October I rang back and cancelled one.','En octobre, j’ai rappelé pour en annuler une.'],
 [52.3,57.4,'At two, Jules stops in the dark.','À deux heures, Jules s’arrête dans la nuit.'],
 [58.6,63.4,'“We can still go home, Lou.”','« On peut encore rentrer, Lou. »'],
 [66,70.6,'I keep climbing.','Je continue à monter.'],
 [73.1,78.2,'We promised to call Mum from the top.','On a promis à maman de l’appeler du sommet.'],
 [80,84.6,'I’ve been practising what to say.','Je répète ce que je vais lui dire.'],
 [91.6,96.9,'On the Bosses ridge, I run out of words.','Sur l’arête des Bosses, je n’ai plus de mots.'],
 [99,103.7,'Then I run out of steps.','Et puis mes jambes s’arrêtent.'],
 [106,109.8,'Jules is just ahead of me.','Jules est juste devant moi.'],
 [110.5,114.7,'“Wait for me, Lou.”','« Attends-moi, Lou. »'],
 [116,121,'He leans on his poles.','Il s’appuie sur ses bâtons.'],
 [123,128.4,'And makes a big show of breathing.','Et souffle très fort.'],
 [130,135.5,'It’s the first time we’ve laughed about Dad.','C’est la première fois qu’on rit en parlant de papa.'],
 [137,143.8,'When Mum answers, we’re both still laughing.','Quand maman décroche, on rit encore.']
]
const {sin,cos,hypot,min,max,atan2}=Math
const mix=(a,b,t)=>a+(b-a)*t
export function chapterAt(t){return edits.findLastIndex(([at])=>at<=t)}
export function storyTime(t){
 const [cut,start]=edits[chapterAt(t)]
 return start+t-cut
}
// Jules stops on his skins as Lou catches up. Integrate a one-second
// deceleration and restart to keep his camera, boots and lamp together.
export function hesitation(t){
 if(!(t>=52&&t<65))return 0
 const ramp=x=>x<0?0:x<1?.5*x*x:x-.5
 return ramp(t-54.5)-ramp(t-59.25)
}
export function muletsStory(trip,height,snow,solid){
 const caption=document.createElement('div')
 caption.className='muletsCaption'
 const text=document.createElement('span'),credit=document.createElement('small')
 caption.append(text,credit)
 document.body.append(caption)
 let line
 function say(t){
  const next=script.find(([a,b])=>t>=a&&t<b)
  if(next!==line){
   line=next
   if(line){
    put(text,pair(line[2],line[3]))
    credit.textContent=line[4]||''
    caption.classList.toggle('storyTitle',!!line[4])
   }
  }
  caption.style.opacity=line?min(1,(t-line[0])*4,(line[1]-t)*4):0
 }
 const o={},mid={}
 function frame(t,aspect=1.6){
  say(t)
  const i=chapterAt(t),[start,clock,a,b,near,far,eye,aim,off]=edits[i]
  const end=edits[i+1]?.[0]??storyFilm.duration
  const p=(t-start)/(end-start),when=storyTime(t)
  trip.at(when,o);trip.at(clock+(end-start)/2,mid)
  const partner=trip.at(when-hesitation(t),{},1)
  const climb=arrival(t,false,height)
  if(climb){
   arrivalPose(o,climb)
   mid.yaw=climb.yaw
  }
  // After the summit cut, Lou has joined Jules on the same small shelf.
  // Leave them facing one another, a pole length apart.
  if(t>=115){
   const f=min(1,1.72/hypot(o.x-partner.x,o.z-partner.z))
   o.x=mix(partner.x,o.x,f);o.z=mix(partner.z,o.z,f)
  }
  const base=climb?.y??bridge(o,height)??snow(o.x,o.z,o)
  const time=t>=52&&t<72?5.1+(t-52)*.041:o.hour
  const tour=tourPose(o)
  const rider={storyTime:t,x:o.x,z:o.z,glacier:true,yaw:o.yaw,gaze:o.yaw+(tour.scan||0),deck:bridge(o,height),
   lean:o.lean,tuck:o.tuck,skid:o.skid,speed:o.speed,dip:0,own:false,tour}
  const together=t>=115,speaker=t>=52&&t<65||t>=110&&t<122
  const toBrother=atan2(partner.x-o.x,partner.z-o.z)
  if(together){
   rider.yaw=rider.gaze=toBrother
   tour.summit=true
   tour.screenTime=t
   tour.phone=min(1,max(0,(t-134.6)*.82))
   tour.sit=tour.brace=tour.shade=tour.point=0
   tour.laugh=min(1,max(0,t-128))*min(1,max(0,141-t))*sin(13*t+.91)
  }
  const angle=(together?toBrother:mid.yaw)+mix(a,b,p)
  const r=mix(near,far,t>=136?p*p:p)*min(2.05,max(1,(together?1.12:.93)/aspect))
  const weight=speaker?1:t>=122&&t<129?0:together?.5:0
  const mx=mix(o.x,partner.x,weight),mz=mix(o.z,partner.z,weight)
  const x=mx+r*sin(angle),z=mz+r*cos(angle)
  const tx=mx+off*cos(angle),tz=mz-off*sin(angle)
  const ty=mix(base,height(partner.x,partner.z),weight)+aim
  // Dolly on a fixed bearing through the cut. Lift only enough to see
  // over the intervening snow, without driving a lens into the refuge.
  let y=ty-aim+eye+(t>=136?4*p:0)
  for(let k=1;k<=16;k++){
   const f=k/16,u=mix(tx,x,f),v=mix(tz,z,f)
   const top=max(height(u,v),solid(u,v,.19))
   if(top<base+14)y=max(y,ty+(top+.12+.42*f-ty)/f)
  }
  return {rider,shot:[x,y,z,tx,ty,tz],roll:0,kind:o.kind,hour:time,cut:i}
 }
 return {...storyFilm,story:true,frame,valleyTime:storyTime,release(){caption.remove()}}
}
