export function rescueMix(mix,t){
 const step=(a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a)))
 const swell=(a,b,c,d)=>step(a,b)-step(c,d)
 // From the ledge, a brief look up the shaft opens the sound above.
 const opening=swell(44.72,45.21,46.68,47.26)
 const ice=swell(38.91,40.13,49.94,50.71)-.29*opening
 const slide=swell(64.7,65.19,66.03,cabinClosed)
 mix.slide={gain:.27*slide,cutoff:6500,pan:-.12}

 // Approach, flare, off-station while the screws go in, and return.
 // Let the blade beat carry further than the turbine and the downwash.
 const bank=swell(13.13,14.4,14.4,15.92)+swell(15.91,16.83,16.83,18.75)
 const depart=swell(66.39,68.79,68.79,72.74)
 const away=swell(24.65,28,36.54,43.32)
 const winch=swell(18.86,19.5,20.2,22)+swell(57.7,59,61.1,62.2)
 const near=swell(11.13,15.28,73.75,79.8)
 const ridge=step(95.55,97.32),valley=step(74.9,91)
 const level=.42+.10*bank+.12*depart+.08*winch-.115*slide
 const carry=(.115-.07*valley)*(1-ridge)
 mix.rotor={
  gain:(near*level+(1-near)*carry)*step(10.98,13.42)*(1-.82*away)*(1-.84*ice),
  pan:.4*(1-step(11,15.5))-.31*away-.13*winch+.13*depart-.22*valley,
  cutoff:(1120+near*(7350+2100*winch))*(1-.67*away)*(1-.94*ice)*(1-.68*ridge),
  speed:1+.044*swell(11,13.75,14.52,16.4)-.017*bank-.025*swell(24.9,27,30,34)
    +.018*swell(36.8,39,39,43)-.025*depart-.108*step(73.9,77.65)-.041*valley}
 // Alongside the fairlead the motor winds up before the hook moves.
 // Only a trace of that high whine makes it down to the snow.
 const lower=swell(18.9,19.65,20.32,24.26),reel=swell(24.68,25,25.15,26.01)
 const hoist=swell(46.43,50.45,58.93,60.09),stow=swell(60.97,61.61,62,63.38)
 mix.winch={gain:.28*lower+.084*reel+(.048+.21*winch)*hoist+.13*stow,
  speed:.69+.26*lower+.31*reel+.18*hoist+.33*stow,
  cutoff:7700-6300*ice,pan:-.22*lower+.19*(hoist+stow)}
 // A quieter, filtered return from the opposite wall carries across the
 // valley after the aircraft slips out of sight.
 mix.rotorReturn={gain:(.08+.042*bank+.049*depart)*swell(12.1,16.4,75.2,86)
   *(1-.64*away)*(1-.48*ice)+.036*swell(76,80,95.98,98.84),
  pan:.57*step(72,81)-.39*(1-step(11,16))+.49*away,
  cutoff:2700-2020*ice-1150*valley,speed:mix.rotor.speed*.987}
 const shock=swell(6.76,7.23,8.76,9.79)
 const wash=swell(14.55,18.97,24.5,27.18)+swell(37.8,40.4,66.22,71.64)
 const gust=.8+.15*Math.sin(2.31*t)+.09*Math.sin(4.7*t)+.18*Math.cos(1.37*t)
 mix.wind.gain=(.155+(.39*wash+.12*depart)*gust)*(1-.97*ice-.8*shock)
 mix.wind.cutoff=9800-8900*ice-6200*shock
 mix.wind.speed=.94+.2*wash+.06*gust
 mix.edges={gain:(.35+.095*swell(3.12,3.39,4.27,4.57))*(1-step(4.51,4.98)),speed:.92,cutoff:10700}
 mix.brake={gain:0}
 mix.ice.gain=0
}

// The door meets the jamb on the same frame the cabin occupants disappear.
export const cabinClosed=66.4
export function doorCloses(from,to){
 return from<cabinClosed&&to>=cabinClosed
}

// Outgoing call heard through the phone speaker. Scale the pauses and
// envelopes with the film clock, keeping the dial frequencies unchanged.
export const callStart=9.49,callEnd=12.18
export function callSamples(hz,rate){
 const pcm=new Float32Array(Math.ceil((callEnd-callStart)*hz/rate))
 const wave=(f,t)=>Math.sin(2*Math.PI*f*t)
 for(let i=0;i<pcm.length;i++){
  const t=i/hz*rate
  const key=Math.floor(t/.26)
  if(key<3){
   const u=t-key*.26
   if(u>=.151)continue
   const env=Math.sin(Math.PI*.5*Math.min(1,u/.012,(.151-u)/.022))**2
   pcm[i]=env*(.39*wave(697,u/rate)+.44*wave(key===2?1336:1209,u/rate))
  }else if(t>1.17){
   const u=(t-1.17)/rate
   const env=Math.min(1,(t-1.17)/.04,(callEnd-callStart-t)/.07)
   pcm[i]=env*(.62*wave(440,u)+.051*wave(880,u)+.016*wave(1320,u))
  }
 }
 return pcm
}

// Both the rendered handle and the cutting sound follow this crank travel.
export const screwDuration=1.27
export function screwStart(side){return side<0?26.74:28.49}
export function screwTurns(elapsed){
 const u=Math.min(1,Math.max(0,elapsed/screwDuration))
 return 3*u*u*(3-2*u)
}

// Irregular chips excite the same hollow steel tube as the initial bite
// and final stop. Keep the resonances in real time even in slow motion.
const screwTail=.16
function screwSamples(hz,rate,side){
 const pcm=new Float32Array(Math.ceil((screwDuration+screwTail)*hz/rate))
 let seed=side<0?7143:2186
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function mode(freq,decay){
  const r=Math.exp(-1/(hz*decay)),a=2*r*Math.cos(2*Math.PI*freq/hz)
  let y=0,z=0
  return x=>{const next=a*y-r*r*z+x;z=y;y=next;return y-z}
 }
 const body=mode(368+side*24,.004),grit=mode(1720-side*113,.0012)
 const tube=mode(3180+side*127,.019),rim=mode(5170+side*189,.009)
 const biteAt=Math.round(.019*hz/rate),stopAt=Math.round(screwDuration*hz/rate)
 const catchAt=stopAt+Math.round(.033*hz)
 const fracture=mode(960+side*87,.0026)
 let crush=0,pressure=0,noise=0,crackle=0
 for(let i=0;i<pcm.length;i++){
  const t=i/hz*rate,u=Math.min(1,t/screwDuration)
  const speed=4*u*(1-u),phase=2*Math.PI*screwTurns(t)
  const force=.65+.35*Math.cos(phase-1.6)+.12*Math.sin(2*phase+.3*side)
  pressure+=.003*(rand()-.5-pressure)
  const bite=Math.sqrt(speed)*force*Math.max(.2,1+pressure*24)
  const chip=rand()<bite*560/hz?rand()**3:0
  const impact=i===biteAt?1.12:i===stopAt?1.4:i===catchAt?.38:0
  crush=crush*.986+chip
  crackle=crackle*.996+impact*.65+(rand()<bite*46/hz?rand()*.38:0)
  const white=rand()*2-1
  noise+=.46*(white-noise)
  const scrape=noise*(.115*bite+.21*crush+.23*crackle)
  const strike=impact+.038*scrape+.046*chip
  const cut=.49*scrape+.19*grit(scrape+chip)+.26*body(scrape+chip+impact)
   +.34*fracture(white*crackle*.36+chip*.38+impact)
  const fade=Math.min(1,(pcm.length-1-i)/(.012*hz))
  pcm[i]=fade*Math.tanh(cut+.26*tube(strike)+.149*rim(strike))
 }
 return pcm
}

// Two low impacts per heartbeat, gathering pace until the first key.
// Keep the chest resonance independent of playback speed.
const shockStart=7.12
function shockSamples(hz,rate){
 const pcm=new Float32Array(Math.ceil((callStart-shockStart)*hz/rate))
 const beats=[.126,.751,1.314,1.835]
 for(const [index,beat] of beats.entries()){
  for(const second of [false,true]){
   const at=Math.round((beat+(second?.164-.009*index:0))*hz/rate)
   const f=(second?92:68)+index*2
   for(let i=at;i<Math.min(pcm.length,at+.24*hz);i++){
    const u=(i-at)/hz
    const env=Math.min(1,u/.013)*Math.exp(-u*(second?36:24))
    const phase=2*Math.PI*f*(u+.004*(1-Math.exp(-u*130)))
    pcm[i]+=(second?.56:.87)*env*(Math.sin(phase)+.35*Math.sin(phase*1.93))
   }
  }
 }
 // Jacket folds crackle at the recoil and again as the phone comes up.
 let seed=814,low=0,high=0
 for(let i=0;i<pcm.length;i++){
  const t=i/hz*rate
  const rand=(seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1
  low+=.068*(rand-low)
  high+=.49*(rand-high)
  const cloth=Math.exp(-(((t-.245)/.105)**2))+.63*Math.exp(-(((t-1.22)/.18)**2))
  pcm[i]=(pcm[i]+.245*cloth*(high-low)*(.77+.23*Math.cos(95*t)))*Math.min(1,i/160,(pcm.length-1-i)/240)
 }
 return pcm
}

// Only one foreground close-up is audible at a time.
const cues=[{start:shockStart,end:callStart,samples:shockSamples,pan:.08,gain:.295,cutoff:4200},
 {start:callStart,end:callEnd,samples:callSamples,pan:-.12,gain:.105,cutoff:3200},
 ...[-1,1].map(side=>({start:screwStart(side),end:screwStart(side)+screwDuration+screwTail,
  samples:(hz,rate)=>screwSamples(hz,rate,side),pan:side*.31,gain:.285,cutoff:9400}))]
export function rescueCue(t){
 return cues.find(c=>t>=c.start&&t<c.end)
}
