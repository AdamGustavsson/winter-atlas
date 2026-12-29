import {MathUtils} from 'three'
const {smoothstep:S,lerp:L,degToRad}=MathUtils
const {max,min}=Math

// Seconds, degrees and angular velocity in degrees/s. The helmet footage
// suggests a fast first quarter and a long, progressively easing recovery.
const rolls=[
 [43.1,[[0,0,0],[.5,90,214],[1.04,180,148],[1.72,270,115],[2.8,360,0]]],
 [149.9,[[0,0,0],[.5,90,218],[1.03,180,149],[1.7,270,118],[2.85,360,0]]],
 [155.15,[[0,0,0],[.52,90,210],[1.2,180,109],[2.12,270,98],[3.5,360,0]]]
]
function phase(keys,t){
 if(t<=0)return 0
 for(let i=1;i<keys.length;i++){
  const [b,y,n]=keys[i]
  if(t>b)continue
  const [a,x,m]=keys[i-1],u=(t-a)/(b-a)
  return -degToRad(L(x,y,u*u*(3-2*u))+(b-a)*u*(1-u)*(m*(1-u)-n*u))
 }
 return -2*Math.PI
}

// Absolute time keeps the wing lead and harness follow-through identical
// when seeking, playing at different speeds or switching cameras.
export function steering(t,r,calm){
 const {air,setup,steer,trail,flare}=r
 let angle=0,shift=0,draw=0,check=0,tuck=0,swing=0
 if(!calm&&!r.free)for(const [start,keys] of rolls){
  const u=t-start,end=keys.at(-1)[0],inverted=keys[2][0]
  if(u<-.55||u>end+.85)continue
  const pulse=(a,b,c,d)=>S(u,a,b)-S(u,c,d)
  shift=pulse(-.55,-.03,.22,inverted+.15)
  draw=pulse(-.25,.13,.32,inverted+.35)
  check=pulse(inverted+.1,end-.32,end-.06,end+.75)
  tuck=pulse(-.08,.48,inverted,end-.13)
  const turn=phase(keys,u)
  angle=u<end?turn:0
  swing=phase(keys,u+.075)-turn+.105*pulse(end-.45,end,end+.07,end+.85)
 }
 // In the rider's frame +X is left and positive bank turns right.
 const {press=0,pop=0,side=0}=r.tap??{}
 const lean=L(.53,.64,air)*setup-.32*shift+.09*check+side*(.115*press+.23*pop)
 function brake(s){
  const inside=max(0,-s*steer)
  const outside=max(0,s*trail)
  const release=max(0,s*(steer-trail))
  const trim=.105+.11*(1-air)+.57*flare+.19*press+.11*pop
  const input=.94*inside+.17*outside+.23*release
  const roll=s>0?.73*draw-.17*check:.45*check-.09*draw
  return min(1,max(.025,trim+input+roll))
 }
 return {angle,swing,tuck,lean,brake}
}
