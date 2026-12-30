// Plan the turns in metres of snow. The tour clock consumes map metres
// per second, so convert the result only once the work integral is done.
const {hypot,sqrt,min,max,sin,cos,abs}=Math
function S(x,a,b){const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
const mix=(a,b,t)=>a+(b-a)*t

// Match the centre and width used by tour playback. On a tight bend the
// skier traces a shorter chord than the surveyed polyline. It can still
// be longer than the original route step at a glacier detour.
function arcPoint({xs,zs,wide,height,narrow,h},i,step,offset){
 const length=xs.length-1
 const r=min(mix(8,1.3,narrow?.[i]||0)/step,i,length-i)
 function sample(a,j){return mix(a[Math.floor(j)],a[Math.ceil(j)],j%1)}
 const x0=sample(xs,i-r),x1=sample(xs,i+r)
 const z0=sample(zs,i-r),z1=sample(zs,i+r)
 const side=min(1.9,wide[i]*S(i*step,4,50))*offset/(hypot(x1-x0,z1-z0)||1)
 const X=(x0+xs[i]+x1)/3+side*(z1-z0)
 const Z=(z0+zs[i]+z1)/3-side*(x1-x0)
 return [X,Z,height?height(X,Z):h[i]]
}

export function steepRun(v,grade,bend,room,step,path){
 const n=v.length,phase=[],pitch=[],check=[],scale=[],target=[],ds=[],drop=[],load=[]
 // The long survey grade describes the character of the slope. A short
 // roll in the snow should change the speed without switching techniques.
 const {xs,zs}=path||{}
 let arc=-.7,x,z,y
 for(let i=0;i<n;i++){
  const g=grade[i],pinch=1-S(room[i],1,6)
  const strength=pitch[i]=S(g,.31,.72)
  const k=max(.001,...bend.slice(max(0,i-3),i+5))
  const tight=.63*pinch+.37*S(k,.009,.05)
  const span=i&&xs?max(.3,hypot(xs[i]-xs[i-1],zs[i]-zs[i-1])):step
  const length=97-23*pinch+9*sin(i*step*.016)
  if(i)arc+=2*Math.PI*span*hypot(1,g)/length
  phase[i]=arc
  check[i]=(.63+.32*tight)*sin(arc)**2
  // Project the same bounded arcs as playback onto the local snow.
  // Horizontal spans alone miss both the pitch and the lateral travel.
  const [X,Z,Y]=path?arcPoint(path,i,step,-cos(arc)*strength):[0,i*step,(y??0)-span*g]
  drop[i]=i?y-Y:0
  ds[i]=i?max(.3,hypot(X-x,Z-z,drop[i])):0
  scale[i]=i?ds[i]/span:hypot(1,g)
  x=X;z=Z;y=Y
  const turn=hypot(1,g)*sqrt(8.7/k)
  const limit=min(28-5.8*pinch,max(7.5,turn))
  target[i]=mix(v[i]*hypot(1,g),limit,strength)
 }
 // Preserve the clock on the shared, shallow glacier runout. Feather
 // its influence over several seconds on either side of the steep cut.
 const radius=Math.ceil(47/step)
 const active=pitch.map((_,i)=>{
  let power=0
  for(let j=max(0,i-radius);j<=min(n-1,i+radius);j++)
   power=max(power,S(pitch[j],0,.17)*(1-S(abs(j-i)*step,12,47)))
  return power
 })
 if(!active.some(Boolean))return {phase,pitch,check,v}
 // At a bend or a constriction reserve the snow needed to brake. Leave
 // the terminal across-slope stop to the common tour routine.
 for(let i=n-2;i>=0;i--)
  target[i]=min(target[i],sqrt(target[i+1]**2+2*ds[i+1]*5.1))
 // Share the conversion between the two spans meeting at each vertex.
 // A small correction for the neighbouring spans keeps the clock from
 // spending a metre too little on a steep roll, then too much below it.
 const metric=v.map((_,i)=>{
  if(i===0)return scale[1]||scale[0]
  if(i===n-1)return scale[i]
  const centre=.5*(scale[i]+scale[i+1])
  const outer=.5*(scale[i-1]+(scale[i+2]??scale[i+1]))
  return centre+max(-.07,min(.07,(centre-outer)*.19))
 })
 const pace=[v[0]*metric[0]*(1-active[0])]
 let energy=.5*pace[0]**2
 for(let i=1;i<n;i++){
  // Kinetic energy per kilogram. Snow friction scales with normal load,
  // drag with speed squared, a deliberate tail wash with edge pressure.
  const grip=(check[i]*pitch[i]+check[i-1]*pitch[i-1])*.5
  const work=9.81*drop[i]-ds[i]*(.45/metric[i]+.0048*2*energy)
  const edge=9.3*grip*S(sqrt(2*energy),7,16)
  const push=1.5*(1-S(sqrt(2*energy),1,4))*(1-pitch[i])
  const next=energy+work+ds[i]*(push-edge)
  // Walk a short reverse instead of coming to rest on a survey bump.
  energy=min(.5*target[i]**2,max(.5,next))
  energy=mix(.5*(v[i]*metric[i])**2,energy,active[i])
  load[i]=max(0,next-energy)/ds[i]
  pace[i]=sqrt(2*energy)
 }
 const speed=v.map((s,i)=>{
  const braking=(load[i]||0)+(load[i+1]||0)
  check[i]=min(1,check[i]*mix(.45,1,S(pace[i],7,16))+.29*S(braking,2,14))
  return active[i]?pace[i]/metric[i]:s
 })
 return {phase,pitch,check,v:speed}
}

export function steepPose(s,i,f,v,clearance){
 const read=a=>mix(a[i],a[i+1],f)
 const power=read(s.pitch)*S(clearance,2,27)*S(v,1,6)
 const arc=read(s.phase),bite=read(s.check)*power
 // The tips come across first. Load the new edge and catch up with
 // the hips a fraction later, then release before the next pivot.
 const slip=sin(arc+.16)*(.29*power+.37*bite)
 const bank=sin(arc-.16)*(.16*power+.22*bite)
 return {slip,brake:.68*bite,bank,power}
}
