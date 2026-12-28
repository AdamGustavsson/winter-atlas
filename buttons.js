// Detachable poles. Use the same slot number for the skier, the grip
// and every sound it makes, including on the empty side of a bent line.
const mix=(a,b,t)=>a+(b-a)*t
const clamp=x=>Math.min(1,Math.max(0,x))
function ease(a,b,x){
 const u=clamp((x-a)/(b-a))
 return u*u*(3-2*u)
}
const start=3.8,stand=1.92,pickup=.72
export const queueTime=5.8
export const cueLead=.2,frameLength=1.6
export function buttonSample(sheet,hz,speed,seed,kind){
 const k=({launch:0,spring:3,rack:6})[kind]+seed
 return sheet.subarray(Math.round(k*frameLength*hz),Math.round((k+1)*frameLength*hz))
}

export function buttonLine(l){
 const {speed,climb,descent,gauge}=l,turn=Math.PI*gauge
 const step=l.route/speed/l.count
 let epoch=(l.id%963/963)*step
 const release=(climb-start-5.8)/speed,back=(climb-start+turn)/speed
 const rack=back+(descent+turn)/speed,end=rack+.32
 // The skier traffic is illustrative. A gap at the gate leaves the
 // next pole in the rack. No timer launches unoccupied uphill poles.
 const occupied=n=>(l.id+Math.imul(n,17)+Math.floor(n/5))%7!==0
 const departure=n=>n*step-epoch
 const uphillAge=d=>(d-start)/speed
 const events=[]
 function event(kind,t,point,side=1){
  const id=l.id+'/'+events.length
  events.push({kind,id,t,point,side})
 }
 event('launch',0,l.travel(start,1))
 for(const p of l.pts.slice(1,-1)){
  const m=l.spans.find(s=>s.b===p).end
  const up=l.laneDistance(m,1),down=descent-l.laneDistance(m,-1)
  event('spring',uphillAge(up),l.travel(up,1))
  event('spring',back+down/speed,l.travel(down,-1),-1)
 }
 event('rack',rack,l.travel(0,1),-1)
 function focus(d){
  return departure(occupied(1)?1:2)+uphillAge(d)
 }
 // On a direct link, allow time to turn on sound before the first
 // skier arrives. Normal camera changes keep the ongoing traffic.
 function preview(time,age){
  epoch=(occupied(1)?1:2)*step+age-time-5.3
 }
 return {step,get epoch(){return epoch},release,back,rack,end,occupied,departure,events,focus,preview,uphillAge}
}

// The launch is the instant the latch releases. The skier has already
// collected the button. The sliding stem takes up the slack
// during the first 0.72 s as the skier accelerates from rest.
export function buttonGrip(l,age,out={}){
 const b=l.button
 if(age<=0)return l.travel(mix(1.14,start,ease(-1.85,-.13,age)),1,out)
 const d=start+age*l.speed
 if(d<=l.climb)return l.travel(d,1,out)
 const down=(age-b.back)*l.speed
 if(down>=0&&down<=l.descent)return l.travel(down,-1,out)
 const top=down<0
 const a=top?l.spans.at(-1).yaw:l.spans[0].yaw+Math.PI
 const [x,y,z]=l.pts.at(top?-1:0)
 const r=l.gauge,theta=Math.min(Math.PI,(top?d-l.climb:down-l.descent)/r)
 out.x=x+r*Math.cos(a-theta);out.y=y;out.z=z-r*Math.sin(a-theta)
 out.yaw=a-theta;out.metres=null
 return out
}

export function buttonRider(l,age,height,out={},ahead={},behind={}){
 const t=Math.max(0,age),fromTop=t-l.button.release
 const d=stand+l.speed*(t<pickup?.5*t*t/pickup:t-pickup*.5)
 const pos=Math.min(l.climb,d)
 l.travel(pos,1,out)
 // Approach from outside the rope. Let go before the turnaround
 // and glide clear of the upper wheel on the same side.
 const incoming=1-ease(-queueTime,-.52,age),leaving=ease(0,4.2,fromTop)
 const offset=4.8*incoming*incoming+5.9*leaving
 l.travel(Math.min(l.climb,pos+.85),1,ahead)
 l.travel(Math.max(0,pos-.85),1,behind)
 const yaw=Math.atan2(ahead.x-behind.x,ahead.z-behind.z)
 const dz=Math.max(0,d-l.climb)-incoming*4.4
 out.x+=offset*Math.cos(yaw)+dz*Math.sin(yaw)
 out.z-=offset*Math.sin(yaw)-dz*Math.cos(yaw)
 out.yaw=yaw-Math.atan(2.18*incoming)+Math.atan(1.17*Math.sin(Math.PI*clamp(fromTop/4.2)))
 const dx=.69*Math.sin(out.yaw),ds=.69*Math.cos(out.yaw)
 const front=height(out.x+dx,out.z+ds),rear=height(out.x-dx,out.z-ds)
 out.y=Math.max(height(out.x,out.z),(front+rear)*.5)+.024
 out.pitch=-Math.atan2(front-rear,1.38)
 out.cover=ease(-queueTime,-4.43,age)*(1-ease(2.62,4.16,fromTop))
 out.load=ease(-1.31,-.27,age)*(1-ease(.03,.93,fromTop))
 return out
}
