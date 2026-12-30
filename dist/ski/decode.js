// A sector stores 4 m terrain plus half-step corrections along runs and lift corridors.
// Unpack off the render thread, then transfer each buffer exactly once.
export function decode(buffer) {
 const b=new Uint8Array(buffer),len=new DataView(buffer).getUint32(0,true)
 let p=4
 const take=count=>{const out=b.subarray(p,p+count);p+=count;return out}
 const data=JSON.parse(new TextDecoder().decode(take(len)))
 const {n,trees}=data,N=n*n,k=n/2
 if(n!==data.w/2||n>4000||n%4||p+trees*6+N*3.5!==b.length)throw Error('Incomplete area data')
 const stems=new Uint16Array(take(trees*6).slice().buffer),shade=take(N/4).slice()
 const canopy=take(N/4),trail=take(N)
 const unpack=count=>{
  const l=take(count),h=take(count),a=new Int16Array(count)
  for(let i=0;i<count;i++)a[i]=h[i]*256+l[i]
  return a
 }
 const a=new Uint16Array(unpack(N/4).buffer),dx=unpack(N/4),dz=unpack(N/2)
 const field=new Uint8Array(4*N)
 for(let j=0;j<k;j++){
  let sum=0
  for(let i=0;i<k;i++){
   const ix=j*k+i
   sum+=a[ix]
   a[ix]=sum+(j?a[ix-k]:0)
  }
 }
 function row(j){
  const first=j*k
  return i=>{
   const ix=first+(i>>1)
   return (i&1)?dx[ix]+((a[ix]+a[i===n-1?first:ix+1]+1)>>1):a[ix]
  }
 }
 for(let j=0;j<k;j++){
  const cur=row(j),next=row((j+1)%k)
  for(let i=0;i<n;i++){
   const h=cur(i),v=dz[j*n+i]+((h+next(i)+1)>>1)
   const f=(2*j*n+i)*4,g=f+4*n,c=canopy[j*k+(i>>1)]
   field[f]=h>>8;field[f+1]=h;field[f+2]=c;field[f+3]=trail[f>>2]
   field[g]=v>>8;field[g+1]=v;field[g+2]=c;field[g+3]=trail[g>>2]
  }
 }
 // Reuse the full-resolution height differences for distant lighting. A
 // mipmapped slope and cover map keeps ridgelines legible between LODs.
 const relief=new Uint8Array(N)
 const at=i=>(field[i]<<8)+field[i+1]
 for(let j=0;j<k;j++)for(let i=0;i<k;i++){
  const h=(j*n+i)*8,g=(j*k+i)*4
  const dx=at(i?h-4:h)-at(h+4)
  const dz=at(j?h-n*4:h)-at(h+n*4)
  const scale=127/Math.sqrt(40*40+dx*dx+dz*dz)
  relief[g]=Math.round(128+dx*scale);relief[g+1]=Math.round(128+dz*scale)
  relief[g+2]=canopy[j*k+i];relief[g+3]=trail[h>>2]
 }
 // Spatial index for the shared three-level tree renderer.
 const cells=[]
 let last=-1,cell
 for(let i=0;i<stems.length;i+=3){
  const u=stems[i],v=stems[i+1],x=Math.floor(u/80),z=Math.floor(v/80)
  const q=(v*n+u)*4,h=(field[q]*256+field[q+1])*.1
  const hash=x*1000+z
  if(hash!==last){
   cell=[data.x+x*160+80,data.z+z*160+80,h,h+45,i,i]
   cells.push(cell);last=hash
  }
  cell[2]=Math.min(cell[2],h);cell[3]=Math.max(cell[3],h+45);cell[5]=i+3
 }
 return {...data,field,shade,stems,cells,relief}
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
 self.onmessage=async({data:key})=>{
  try{
   const a=await fetch(key+'.dat?v='+(key==='montets'?'arg2':key==='brevent'?'pourrie1':key==='balme'?'lebuet1':'traverses2'))
   if(!a.ok)throw Error('Terrain unavailable')
   const data=decode(await new Response(a.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
   self.postMessage(data,[data.field.buffer,data.shade.buffer,data.stems.buffer,data.relief.buffer])
  }catch(e){self.postMessage({error:e.message})}
 }
}
