import {day} from './snowDay.js'

// A low gust brushing the hood with a finer layer of windblown grains.
// The broad bands come from differently sized eddies of noise. Pressure
// changes more slowly than the thin hiss on the leading edge of a gust.
export function spindriftNoise(hz){
 const pcm=new Float32Array(Math.round(hz*11))
 let state=382144,low=0,sub=0,hiss=0,air=0,swell=0,flutter=0
 const noise=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/2147483648-1)
 const pole=f=>1-Math.exp(-2*Math.PI*f/hz)
 const rumble=pole(191),cut=pole(46),mid=pole(1030),high=pole(5160),slow=pole(.74),quick=pole(5.1)
 for(let i=0;i<pcm.length;i++){
  const n=noise()
  low+=rumble*(n-low)
  sub+=cut*(low-sub)
  air+=mid*(n-air)
  hiss+=high*(n-hiss)
  swell+=slow*(noise()-swell)
  flutter+=quick*(noise()-flutter)
  const buffeting=1+Math.max(-.34,Math.min(.52,22*swell+5*flutter))
  const pressure=(low-sub)*.94+(air-low)*.174
  const grains=(hiss-air)*.037
  pcm[i]=pressure*buffeting+grains*buffeting*buffeting
 }
 return pcm
}

// Respect the existing shelter, active film, and indoor mix by following
// their wind channel. The gust and its upwind direction match the flakes.
export function spindriftMix(wind,t,rx,rz){
 if(!day.fall||wind.gain<=0)return {gain:0}
 const gust=.124*Math.sin(.91*t)+.076*Math.sin(1.77*t)
 const side=(.555*rz-.832*rx)*Math.sign(day.wind)
 const force=day.fall*(1+gust)
 const gain=Math.min(.83,wind.gain*(.94+.66*gust))*force
 return {gain,pan:.47*side,speed:.79+.18*force,
  cutoff:Math.min(wind.cutoff??9200,1200+3500*force)}
}
