// Fit the animated track to the snow surface in the illustration. Metres in
// the atlas mesh only. This is not a glacier conditions or navigation model.
const sq=x=>x*x
const fractions=[.25,.5,.75]
export function detours(s,height,solid){
 const {xs,zs,step}=s,n=xs.length
 if(s.kind==='rope'||n<8)return
 // A mapped ski line can pass through a stem even on smooth snow.
 // Leave room for branches, ski tips and interpolation between rows.
 const ski=s.kind==='ski'
 const blocked=(x,z,y)=>ski?solid(x,z,3.8)>y+.45:solid(x,z,1)>y+1
 const skip=Math.max(1,Math.round(3/step)),h=xs.map((x,i)=>height(x,zs[i]))
 const rough=new Uint8Array(n),narrow=new Float32Array(n)
 // Test between survey vertices too. A thin slot may fit entirely between
 // two consecutive samples of the track.
 for(let i=skip;i<n-skip;i++){
  let dip=(h[i-skip]+h[i+skip])*.5-h[i]
  if(step>=2){
   for(const f of fractions){
    const x=xs[i]+(xs[i+1]-xs[i])*f,z=zs[i]+(zs[i+1]-zs[i])*f
    dip=Math.max(dip,h[i]+(h[i+1]-h[i])*f-height(x,z)+.23)
   }
  }
  const sag=r=>i>=r&&i<n-r?(h[i-r]+h[i+r])*.5-h[i]:0
  const obstructed=ski&&solid(xs[i],zs[i],2.65)>h[i]+.45
  if(obstructed||dip>.54||(i>=6&&i<n-6&&s.open[i])||sag(2*skip)>1.2||sag(4*skip)>2.6)rough[i]=1
 }
 // Join nearby hollows into a single bend. Each row of candidates spans
 // the track normal. Minimise roughness, sideways motion and extra distance.
 const pad=Math.ceil(21/step)
 for(let i=1;i<n-1;i++){
  if(!rough[i])continue
  let end=i
  for(let j=i+1;j<Math.min(n-1,end+2*pad);j++)if(rough[j])end=j
  const a=Math.max(0,i-pad),b=Math.min(n-1,end+pad)
  i=end
  let prior=[]
  for(let j=a;j<=b;j++){
   const lo=Math.max(0,j-skip),hi=Math.min(n-1,j+skip)
   const dx=xs[hi]-xs[lo],dz=zs[hi]-zs[lo],l=Math.hypot(dx,dz)||1
   const span=Math.min(25,Math.floor(Math.min(j-a,b-j)*step*.85),Math.floor(l*4))
   const row=[]
   for(let k=-span;k<=span;k++){
    const x=xs[j]+k*dz/l,z=zs[j]-k*dx/l,y=height(x,z)
    const hollow=Math.max((height(x-3,z)+height(x+3,z))/2-y,(height(x,z-3)+height(x,z+3))/2-y)
    const bowl=(height(x-9,z)+height(x+9,z)+height(x,z-9)+height(x,z+9))/4-y
    const cost=.009*k*k+4*sq(Math.max(0,bowl-1))+5*sq(Math.max(0,hollow-.45))+((k||ski)&&blocked(x,z,y)?1e5:0)
    let prev=null,best=j===a?0:Infinity
    const center=k+(prior.length-1)/2,reach=Math.ceil(step*.95)
    for(let index=Math.max(0,center-reach);index<=Math.min(prior.length-1,center+reach);index++){
     const p=prior[index]
     const u=x-p.x,v=z-p.z,d=Math.hypot(u,v),rise=y-p.y
     let score=p.cost+.55*sq(k-p.k)+sq(d-step)+9*sq(Math.max(0,Math.abs(rise)-.65*d))
     if(p.prev)score+=1.3*(sq(u-p.x+p.prev.x)+sq(v-p.z+p.prev.z))+65*sq(Math.max(0,rise-p.y+p.prev.y-.42))
     if(p.prev?.prev?.prev)score+=6*sq(Math.max(0,(y+p.prev.prev.prev.y)*.5-p.prev.y-1))
     if(score>=best)continue
     if(step>1)for(const f of fractions){
      const X=p.x+u*f,Z=p.z+v*f,H=p.y+rise*f
      score+=100*sq(Math.max(0,H-height(X,Z)-.1))
      // Give both skis room at the lip, not just the centre of the track.
      if(f===.5&&score<best){
       const dxSide=.85*dz/l,dzSide=.85*dx/l
       const edge=Math.min(height(X+dxSide,Z-dzSide),height(X-dxSide,Z+dzSide))
       score+=15*sq(Math.max(0,H-edge-.8))
      }
     }
     if(score<best){best=score;prev=p}
    }
    row.push({x,z,y,k,cost:cost+best,prev})
   }
   prior=row
  }
  let p=prior[0]
  for(let j=b;j>=a;j--,p=p.prev){xs[j]=p.x;zs[j]=p.z;s.open[j]=0}
  refine(s,a,b,height,blocked)
  for(let j=Math.max(0,a-pad);j<=Math.min(n-1,b+pad);j++)narrow[j]=Math.max(narrow[j],Math.min(1,1+Math.min(j-a,b-j)/pad))
 }
 return narrow
}

// Recheck the fitted line at sub-metre intervals. Refine the bend in both
// directions when the best crossing lies between the lateral candidates.
function refine(s,a,b,height,blocked){
 const {xs,zs,step}=s
 if(step<2)return
 // Cache all unchanged samples. Moving one point affects only two spans.
 const floor=new Float64Array(4*(xs.length-1)+1)
 function sample(j){
  const x=xs[j],z=zs[j],u=xs[j+1]-x,w=zs[j+1]-z
  for(let f=0;f<1;f+=.25)floor[4*j+4*f]=height(x+u*f,z+w*f)
 }
 for(let j=Math.max(0,a-5);j<Math.min(xs.length-1,b+5);j++)sample(j)
 floor[floor.length-1]=height(xs.at(-1),zs.at(-1))
 function score(i){
  const first=Math.max(0,i-5),last=Math.min(xs.length-1,i+5)
  sample(i-1);sample(i)
  let v=0
  for(let j=first;j<last;j++){
   const x=xs[j],z=zs[j],u=xs[j+1]-x,w=zs[j+1]-z
   v+=sq(Math.hypot(u,w)-step)
   if(j>first)v+=.55*(sq(u-x+xs[j-1])+sq(w-z+zs[j-1]))
  }
  for(let j=4*first+1;j<4*last;j++){
   v+=3*sq(Math.max(0,Math.abs(floor[j]-floor[j-1])-.49))
   for(let r=1;r<=Math.min(16,j-4*first,4*last-j);r*=2){
    const dip=(floor[j+r]+floor[j-r])*.5-floor[j]
    v+=(r<=4?160:18)*sq(Math.max(0,dip-.16*r))
   }
  }
  return v
 }
 for(const stride of [1.5,.75,.375]){
  for(let i=a+1;i<b;i++){
   let best=score(i)
   if(best<4)continue
   const x=xs[i],z=zs[i]
   let X=x,Z=z
   for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
    if(!u&&!v)continue
    xs[i]=x+u*stride;zs[i]=z+v*stride
    const c=score(i)
    if(c<best&&!blocked(xs[i],zs[i],height(xs[i],zs[i]))){best=c;X=xs[i];Z=zs[i]}
   }
   xs[i]=X;zs[i]=Z;sample(i-1);sample(i)
  }
 }
}

// The rock band above the icefall is wider than the local detour search.
// Take the whole party around its eastern shoulder before fitting individual
// turns. Use the same bend on the shared approach to the Périades, leaving
// map vertices and their junction indices intact.
export function classicUpper(classic){
 return [
  ...classic.slice(25,1064),
  [4251.9,1321.2],[4266.7,1313.3],[4271.8,1311.7],[4280.9,1312.8],[4291.0,1320.2],[4296.1,1320.4],
  [4299.9,1318.9],[4309.1,1308.0],[4318.3,1289.5],[4320.7,1285.4],[4328.8,1279.9],[4335.7,1271.5],
  [4341.0,1254.4],[4343.5,1249.7],[4353.5,1245.3],[4371.0,1232.8],[4381.6,1230.3],[4399.5,1218.0],
  [4403,1215],[4412,1194]
 ]
}
export function classicLower(classic,end){
 return [
  [4650.5,891.1],[4659.7,882.8],[4664.6,881.7],[4684.0,886.3],[4687.4,888.0],
  [4689.0,890.5],[4689.3,896.4],[4687.4,902.8],[4684.2,908.7],[4673.8,924.0],[4670.2,930.0],
  [4667.3,939.5],[4668.5,943.1],[4670.9,945.6],[4683.9,947.3],[4690.9,950.7],[4694.8,954.3],
  [4697.2,961.0],[4696.2,976.0],[4697.9,981.3],[4702.2,981.8],[4711.9,978.6],[4714.9,976.4],
  [4730.4,961.6],[4734.4,959.4],[4739.0,958.9],[4743.2,960.0],[4750.3,965.8],[4760.7,968.8],
  [4771.5,983.6],
  ...classic.slice(1239,end)
 ]
}

export function classicSkiLine(classic,end=classic.length){
 return [
  ...classicUpper(classic),[4413,1168],[4415,1151],[4421,1131],[4430,1110],
  [4440,1092],[4447,1075],[4455,1057],[4477,1037],[4487,1023],[4494,1009],[4506,996],
  ...classic.slice(1165,1181),
  // Cross above the exposed rib below Le Requin, then turn back across
  // the gentler snow below it before rejoining the icefall traverse.
  [4586.7,940.4],[4593.9,932.1],[4601.7,922.0],[4611.5,915.7],[4621.6,908.1],[4636.4,898.7],
  [4641.9,894.1],...classicLower(classic,end)
 ]
}
