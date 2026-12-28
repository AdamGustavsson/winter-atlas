// World yaw increases to the skier's left. Sample a ski length either
// side of the bindings so small bumps don't dominate acceleration.
const {sin,cos,min,max,hypot,atan2,exp}=Math
export function freeRun(start,height,solid=()=>-Infinity){
 let {x,z,yaw}=start,speed=0,lean=0,dip=.2,elapsed=0,stroke=1,brace=0
 const grade=(a,r)=>(height(x-r*sin(a),z-r*cos(a))-height(x+r*sin(a),z+r*cos(a)))/(2*r)
 // On a climb, start facing down the fall line.
 const gx=grade(Math.PI/2,4),gz=grade(0,4)
 if(hypot(gx,gz)>.04&&gx*sin(yaw)+gz*cos(yaw)<=0)yaw=atan2(gx,gz)
 return function advance(delta,{left,right,push,brake}){
  const turn=Number(!!left)-Number(!!right)
  for(let remaining=min(.2,delta);remaining>0;){
   const dt=min(remaining,1/60)
   remaining-=dt;elapsed+=dt
   yaw+=turn*dt*1.65/(1+.075*speed)
   // Yaw increases left, but the shared skier banks positive to the right.
   lean+=(-turn*min(.66,speed*.06)-lean)*(1-exp(-7*dt))
   brace+=((brake?1:0)-brace)*(1-exp(-11*dt))
   const slope=grade(yaw,1.8)
   const acc=9.81*slope/hypot(1,slope)
   if(stroke>=1&&push&&!brake&&speed<8)stroke=0
   stroke=min(1,stroke+dt*(.85+.075*speed))
   const thrust=push?max(0,4-speed*.5):0
   speed=max(0,min(28,speed+dt*(acc+thrust-.42-.009*speed*speed-1.6*Math.abs(lean)-(brake?15:0))))
   const step=dt*speed/hypot(1,slope),nx=x+step*sin(yaw),nz=z+step*cos(yaw)
   const floor=height(nx,nz)
   if(!Number.isFinite(floor)||Math.abs(nx)>32000||Math.abs(nz)>32000||solid(nx,nz,.55)>floor+.45||Math.abs(floor-height(x,z))>1.1){speed=0;continue}
   x=nx;z=nz
   dip+=(min(.88,max(-.42,.12+Math.atan(grade(yaw,7))))-dip)*(1-exp(-5*dt))
  }
  const skid=brace*min(1,speed/4),tuck=min(1,max(0,(speed-11)/10))*(1-skid)
  const y=height(x,z)+1.64-.24*tuck-.16*skid
  return {elapsed,state:[x+25*sin(yaw)*cos(dip),y-25*sin(dip),z+25*cos(yaw)*cos(dip),25,-yaw,dip],
   rider:{x,z,yaw,stroke,gaze:yaw,dip,speed,lean,tuck,skid,own:true,roll:lean*.36,tour:null,deck:null}}
 }
}
