import assert from 'node:assert/strict'
import {day,selectSnow,conditions,groomed,sink,powderDrag} from '../snowDay.js'
import {freeRun} from '../freeride.js'
import {riderStyle} from '../pistes.js'

const slope=(_,z)=>1700-.35*z
function ski(fps,gear){
 const run=freeRun({x:0,z:0,yaw:0,lean:0,speed:13,gear},slope,undefined,slope,()=>1)
 let r
 for(let i=0;i<fps*5;i++)r=run(1/fps,i>=fps*4?{left:.58}:{}).rider
 return r
}
let prior=Infinity
for(const preset of conditions){
 assert(selectSnow(preset.id))
 assert.equal(day,preset)
 assert.equal(groomed(1),1-day.buried)
 assert(sink(8,1)>=sink(23,1))
 assert(powderDrag(15,1,-.4)>=powderDrag(15,1,.6))
 const r=ski(60),s=ski(24)
 assert(r.speed<prior)
 assert(Math.abs(s.speed-r.speed)<1e-6&&Math.abs(s.yaw-r.yaw)<1e-6)
 if(day.cm>=28){
  assert.equal(groomed(1),0)
  assert.equal(riderStyle({name:'Kandahar',level:3},.3),'carver')
  assert(ski(60,{waist:116,length:185}).speed>ski(60,{waist:85,length:173}).speed)
 }
 prior=r.speed
 console.log(day.id,'after 5s',+(r.speed*3.6).toFixed(2),'km/h, heading',+(r.yaw*180/Math.PI).toFixed(2),'degrees, sink',+(sink(r.speed,1)*100).toFixed(2),'cm')
}
assert(!selectSnow('unknown'))
selectSnow('firm')
assert.equal(sink(0,1),0)
assert.equal(powderDrag(22,0,-.4),0)
