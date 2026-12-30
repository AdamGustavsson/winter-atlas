// Compare the two conservative shader shortcuts to their unabridged CPU
// expressions. The random values cover the entire normalised texture range.
import assert from 'node:assert/strict'
let state=0x594157
function random(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
const mix=(a,b,t)=>a*(1-t)+b*t
const smooth=(a,b,x)=>{
 const v=Math.max(0,Math.min(1,(x-a)/(b-a)))
 return v*v*(3-2*v)
}

// main.js, open snow. At rockWeight == 0 both peak and large vanish.
// jointsAt leaves seams.z == .5, so its contribution to lies is zero.
// The lower bound is monotone in up. Test the lowest up against the
// largest possible smoothstep edge, with both texture terms fully dark.
const minUp=.85
const lower=minUp-.0502-.07*Math.sqrt(1-minUp**2)-.05-.22*(1-smooth(.72,.88,minUp))
const upper=.585+8*.012
assert.ok(lower>upper)
const samples=200000
for(let i=0;i<samples;i++){
 const up=minUp+(1-minUp)*random(),nz=(2*random()-1)*Math.sqrt(1-up*up)
 const etch=(random()-.502)*random(),altitude=4500*random(),mid=random()
 const photo=random(),coverage=random(),wide=random(),pixel=random()*20
 const snow=random(),near=i%3?random():0,alpine=i%2?random():0,cliff=alpine?0:random()
 const coarse=random(),fine=random()
 const crag=near?mix(mix(coarse,random(),cliff),mix(fine,random(),cliff),.42):.5
 const shortCrag=alpine&&near?mix(coarse,fine,.42):.5
 assert.equal(1+alpine*.24*(crag-.5),1+alpine*.24*(shortCrag-.5))
 const lies=up+.1*etch+.07*nz+.05*smooth(3100,4400,altitude)+(.24*(crag-.5)+.2*(mid-.5))*(1-smooth(.72,.88,up))
    +coverage*(.38*smooth(.74,.93,photo)*smooth(.34,.6,up)+.4*smooth(.80,.91,wide)*smooth(.55,.72,photo)-.05)
 assert.equal(mix(snow,smooth(.535,.585+Math.min(pixel,8)*.012,lies),near),mix(snow,1,near))
}

// snow.js, driftSun. Both layers have nonnegative weights. Their combined
// height range is twice their sum. A strictly rising ray cannot re-enter
// after crossing the maximum height. Compare the raw shadow before easing.
let skipped=0,total=0
for(let i=0;i<samples;i++){
 const w=(.3+1.3*random())*(i%2?.035:1)
 const rise=.013+3.1*random()**2
 let t=(1+.4*random())*Math.max(.12,.0017*random()*420)
 const h=2*(random()-.502)*w,limit=Math.min(5.5,(w-h)/rise)
 const empty=rise*t>=2*w
 let test=0,base=0
 for(let j=0;j<8;j++){
  const height=2*(random()-.502)*w
  const v=(height-h-rise*t)/(.02+.085*t)
  total++
  if(empty||t>limit)skipped++
  else test=Math.max(test,v)
  base=Math.max(base,v)
  t*=1.55
  if(base>=1||t>5.5)break
 }
 assert.equal(base,test)
}
console.log({samplesPerBound:samples,lower,upper,skipped,total})
