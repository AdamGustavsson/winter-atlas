import assert from 'node:assert/strict'

// Sample all the way through each descent. The guide must be the first
// to set off, the first to reach each turn and the first to finish.
export function checkGlacierOrder(trip){
 let legs=0,samples=0,under=0,pairs=0,minimum=Infinity,largest=0
 for(const [t,kind] of trip.chapters){
  if(kind!=='ski')continue
  const s=trip.at(t+.01).stretch
  if(!s.glacier)continue
  legs++
  const start=t-trip.at(t+.01).elapsed+.01
  for(let time=Math.max(0,start-2*s.gap);time<start+s.time;time+=.1){
   const party=[0,1,2].map(k=>trip.at(time,{},k))
   const progress=party.map((p,k)=>{
    if(p.stretch===s&&p.kind==='ski')return p.d
    if(time<start-(2-k)*s.gap+1e-6)return 0
    assert(time>=start+s.time-(2-k)*s.gap-1e-6,'skier missing at '+time)
    return s.L
   })
   for(const k of [1,2]){
    const ahead=progress[k-1],behind=progress[k]
    assert(ahead>behind||behind===0||ahead===s.L,'glacier party out of order at '+time)
   }
   // Compare simultaneous positions in plan view once all three
   // are clear of the push-off and before anyone starts to regroup.
   if(progress[2]>=40&&progress[0]<=s.L-40){
    for(const k of [1,2]){
     const a=party[k-1],b=party[k],gap=Math.hypot(a.x-b.x,a.z-b.z)
     minimum=Math.min(minimum,gap);largest=Math.max(largest,gap)
     pairs++;if(gap<30)under++
    }
   }
   samples++
  }
 }
 assert(legs&&samples&&pairs)
 assert.equal(under,0,'maintain 30 m between adjacent skiers mid-descent')
 console.log({pairs,under,minimum,largest})
 console.log('Guide first throughout',legs,'glacier descents across',samples,'samples')
}
