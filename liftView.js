// The Line preset uses the same orbit and perspective projection as the viewer.
// Work only when framing the lift, never during a drag or a flight.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi))
export const fieldOfView=(w,h)=>w<h?62:clamp(40000/h,54,68)

function aperture(w,h){
 const phone=w<=960,wide=h<=530&&w>h
 const top=wide?69:phone?96:114,bottom=wide?96:phone?224:140
 const t=Math.tan(fieldOfView(w,h)*Math.PI/360)
 // Reserve space for the station names, side controls and the lift picker.
 return {left:t*w/h*.83,right:t*w/h*clamp(1-(phone?132:188)/w,.54,.83),
  top:t*clamp(1-2*top/h,.44,.72),bottom:t*clamp(1-2*bottom/h,.25,.64)}
}

// For each point, project the four edges of the usable screen onto the
// plane through the target. Their intersection gives the closest distance
// and the lens offset that keep even the nearer terminal inside the frame.
function frame(points,center,box,a,e){
 const sa=Math.sin(a),ca=Math.cos(a),se=Math.sin(e),ce=Math.cos(e)
 const {left,right,top,bottom}=box
 let L=-Infinity,R=L,U=L,B=L,front=L
 for(const [x,y,z,pad] of points){
  const u=-x*ca-z*sa,v=x*sa-z*ca
  const up=y*ce-v*se,d=v*ce+y*se
  L=Math.max(L,-u+left*d+pad)
  R=Math.max(R, u+right*d+pad)
  U=Math.max(U,up+top*d+pad)
  B=Math.max(B,-up+bottom*d+pad)
  front=Math.max(front,d+pad)
 }
 const range=Math.max(42,front+20,(L+R)/(left+right),(U+B)/(top+bottom))
 const across=(R-L+range*(left-right))*.5,rise=(U-B+range*(bottom-top))*.5
 const x=center.x-across*ca-rise*sa*se,y=center.y+rise*ce,z=center.z-across*sa+rise*ca*se
 const eye=[x+sa*ce*range,y+se*range,z-ca*ce*range]
 const project=([x,y,z])=>{
  const v=x*sa-z*ca,d=range-v*ce-y*se
  return [(-x*ca-z*sa-across)/d,(y*ce-v*se-rise)/d]
 }
 const [ax,ay]=project(points[0]),[bx,by]=project(points.at(-1))
 // Prefer a broad diagonal, rising towards the top station. Limit perspective
 // compression so the far half of the line remains legible.
 const width=Math.abs(ax-bx)/(left+right),height=(by-ay)/(top+bottom)
 const score=1.1-width*.47-height*.37+e*.29+front/range*.23
 return {view:[x,y,z,range,a,e],eye,score}
}

export function liftView(l,ground,above,w,h,survey){
 const first=l.pts[0],last=l.pts.at(-1),center=l.point(l.length*.5)
 const heading=Math.atan2(first[0]-last[0],last[2]-first[2])
 const box=aperture(w,h)
 const pad=l.tri?32:l.big?22:l.gondola?16:l.seat?12:l.rail?6:4
 const n=clamp(Math.ceil(l.length/20),24,96)
 const samples=Array.from({length:n+1},(_,i)=>l.point(l.length*i/n))
 const points=samples.map(({x,y,z},i)=>[x-center.x,y-center.y,z-center.z,i===0||i===n?pad:l.gauge+1])
 // Include the terrain below tall supports, not just the line of grips.
 const terminal=points.pop()
 for(const [x,,z,foot] of l.pts)points.push([x-center.x,foot-center.y,z-center.z,2])
 points.push(terminal)
 const candidates=[]
 const portrait=w<h
 const angles=portrait?[.25,.42,.6,.81,1.08,1.38]:[1.46,1.22,1.64,.96,.68,.38,.16]
 for(const angle of angles)for(const side of [-1,1])for(const tilt of [.4,.56,.74,.96,1.21,1.4]){
  const shot=frame(points,center,box,heading+angle*side,tilt)
  const [x,y,z]=shot.eye
  if(survey&&Math.min(x-survey.x,z-survey.z,survey.x+survey.w-x,survey.z+survey.w-z)<135)continue
  if(y<Math.max(ground(x,z)+Math.min(31,shot.view[3]*.075+1),above(x,z,3)+3))continue
  candidates.push(shot)
 }
 candidates.sort((a,b)=>a.score-b.score)
 // Test the actual sagged rope against the height field. Only test roofs
 // and individual crowns where the ray is low enough to intersect them.
 // Check the two outer ropes separately for the leading candidates.
 // Small rocky shelves by a single grip can miss a centre-line check.
 const ropes=[]
 if(!l.rail&&!l.belt){
  const count=Math.ceil(l.length/6)
  for(const side of [-l.gauge,l.gauge])for(let i=0;i<=count;i++)ropes.push(l.point(l.length*i/count,side))
 }
 function clearsRopes([X,Y,Z]){
  for(const p of ropes){
   const dx=X-p.x,dy=Y-p.y,dz=Z-p.z,length=Math.hypot(dx,dz)
   for(let j=1;j<length;){
    const t=j/length
    const gap=p.y+t*dy-ground(p.x+t*dx,p.z+t*dz)
    if(gap<Math.min(.95,.05*j+.25))return false
    j+=clamp(.17*gap,1.5,16)
   }
  }
  return true
 }
 let best,cost=Infinity
 for(const shot of candidates){
  if(shot.score>=cost)break
  const [X,Y,Z]=shot.eye
  let score=shot.score
  for(const p of samples){
   const dx=X-p.x,dy=Y-p.y,dz=Z-p.z
   const steps=Math.max(2,Math.ceil(Math.hypot(dx,dz)/5))
   let blocked=false
   for(let j=1;j<steps;j++){
    const t=j/steps,x=p.x+dx*t,z=p.z+dz*t,y=p.y+dy*t
    const gap=y-ground(x,z)
    if(gap<.24){score+=3;break}
    if(!blocked&&gap<38&&above(x,z,2.4)>y)blocked=true
   }
   if(blocked)score+=3.8/samples.length
   if(score>=cost)break
  }
  if(score<cost&&!clearsRopes(shot.eye))score+=4
  if(score<cost){best=shot.view;cost=score}
 }
 return best||frame(points,center,box,heading+.3,1.4).view
}
