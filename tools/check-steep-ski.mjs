import assert from 'node:assert/strict'
import {steepRun,steepPose} from '../steepSki.js'

const row=(f,n=280)=>Array.from({length:n},(_,i)=>typeof f==='function'?f(i):f)
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length
const v=row(14),straight=row(0),open=row(8),grade=row(.84),step=3
const metric=Math.hypot(1,grade[0]),ds=step*metric
const riding=steepRun(v,grade,straight,open,step)
const tight=steepRun(v,grade,straight,row(1),step)
assert.equal(riding.v[0],0)
assert(mean(riding.v.slice(120))>mean(tight.v.slice(120))+3,'narrow face should check harder')
assert(Math.max(...riding.v)*metric<=28+1e-8)
assert.deepEqual(steepRun(v,row(.24),straight,open,step).v,v,'preserve shallow glacier clock')
assert.deepEqual(steepRun(v,grade,straight,open,step),riding,'arbitrary seeks must agree')

const bite=[],release=[],slip=[]
for(let i=1;i<v.length;i++){
 const a=(riding.v[i]**2-riding.v[i-1]**2)*metric**2/(2*ds)
 assert(a<=9.81*grade[i]/metric,'no free energy down the fall line')
 assert(a>=-5.10001,'braking must fit the slope')
 const pose=steepPose(riding,i-1,.5,riding.v[i],100)
 assert(pose.brake>=0&&pose.brake<=.68)
 assert.equal(steepPose(riding,i-1,.5,riding.v[i],1).brake,0)
 assert.equal(steepPose(riding,i-1,.5,0,100).power,0)
 slip.push(pose.slip)
 if(i<70)continue
 if(pose.brake>.35)bite.push(a)
 if(pose.brake<.08)release.push(a)
 const l=steepPose(riding,i-1,0,riding.v[i-1],100)
 const r=steepPose(riding,i-1,1,riding.v[i],100)
 const dt=2*step/(riding.v[i]+riding.v[i-1])
 assert(Math.abs(l.slip-r.slip)<1.6*dt,'unearned pivot')
}
assert(Math.min(...slip)<-.5&&Math.max(...slip)>.5)
assert(bite.length>25&&release.length>25)
assert(mean(bite)<-1.6&&mean(release)>1.6,'edge checks should lose real speed')

// A tight turn at 450 m needs braking upstream. Compare on exactly the
// same slope, speed, snow and stride, then see the skis run after it.
const bend=steepRun(v,grade,row(i=>i===150?.095:0),open,step)
assert(bend.v[140]<riding.v[140]-1)
assert(bend.v[150]**2*.095<=8.70001)
assert(bend.v[155]>bend.v[150]+1.5)
assert(bend.v[165]>bend.v[150]+4)
for(let i=130;i<175;i++){
 const a=(bend.v[i]**2-bend.v[i-1]**2)*metric**2/(2*ds)
 assert(a>=-5.10001&&a<=9.81*grade[i]/metric)
}

// Measure the route clock in three dimensions. The long survey grade
// stays constant as a short roll passes underneath both skis.
const xs=row(0),zs=row(i=>i*step)
const height=(_,z)=>3500-z*grade[0]-2.5*Math.sin(z*.12)
const h=zs.map(z=>height(0,z)),path={xs,zs,h,height,wide:row(0),narrow:row(0)}
const roll=steepRun(v,grade,straight,open,step,path)
const speed=zs.slice(1).map((_,i)=>Math.hypot(step,h[i]-h[i+1])*(roll.v[i]+roll.v[i+1])/(2*step))
const accel=speed.slice(1).map((s,i)=>(s-speed[i])*(roll.v[i]+roll.v[i+1])/(2*step))
assert(Math.max(...accel)<8&&Math.min(...accel)>-7)
assert(Math.max(...speed)<28.4)
const easing=steepRun(v,row(i=>Math.max(.15,Math.min(.91,(i-60)*.022,(250-i)*.022))),straight,open,step)
assert.deepEqual(easing.v.slice(-14),v.slice(-14))
assert(easing.v.every((x,i)=>x>0&&(!i||Math.abs(x-easing.v[i-1])<1.6)))
console.log('Steep descent passed energy, turns, release, roll and runout checks',{
 brake:mean(bite),release:mean(release),peak:Math.max(...speed),roll:[Math.min(...accel),Math.max(...accel)]
})
