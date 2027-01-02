import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {skier} from '../skier.js'
import {airPose} from '../airs.js'
import {contestants} from '../contestants.js'

// Put all three competitors on one flight to separate their motion from
// differences in terrain, camera and the duration of a particular trick.
const canvas=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:canvas,apply:()=>canvas,set:()=>true})
globalThis.document={createElement:()=>canvas}
const u={mode:{value:new Vector3(1,0,0)},grain:{value:null}}
const snow=(x,z)=>2000-.3*z
const model=()=>skier({scene:new Scene(),u,extra:{},air:'',snow})
const racer=model(),neutral=model()
const jump={x:0,z:0,y:2000,yaw:0,speed:15,duration:2.2,vy:6.291,grade:.3,landing:.3,
 peak:5.94,drop:9.9,impact:10.34,trick:'backflip',layout:true,sign:1}
const step=1/60,end=132
const at=(name,y=0)=>new Vector3(0,y,0).applyMatrix4(racer.parts[name].matrix)
const gear=['ski1','ski-1','boot1','boot-1']
function sample(person,air,time){
 const {woman,look,skis}=person,z=jump.speed*time
 const pose={x:0,z,speed:jump.speed,yaw:0,gaze:0,dip:.26,lean:0,skid:0,tuck:0,flex:0,
  elapsed:9+time,woman,skis,look,air}
 const eye=new Vector3(0,2002,z-9)
 racer.update(pose,eye,1,time)
 neutral.update({...pose,look:{...look,bib:0}},eye,1,time)
 const held=Math.abs(air?.kick||air?.grab||0)===1
 for(const name of held?[...gear,'hand1','hand-1','pole1','pole-1','hips','pack']:gear){
  const a=racer.parts[name].matrix,b=neutral.parts[name].matrix
  assert(a.equals(b),person.first+' changed '+name+' at '+time)
 }
 return [1,-1].map(k=>{
  const grip=at('hand'+k)
  assert(Math.abs(grip.distanceTo(at('pole'+k,-1.1))-1.1)<1e-7,'Pole lost its grip')
  return grip
 })
}
for(const person of contestants){
 const {bib,first}=person
 let last,previous,travel=0,change=0
 const offset=[]
 for(let i=-34;i<=end+48;i++){
  const t=i*step,hands=sample(person,airPose(jump,t),t)
  if(i>=end)offset.push(hands[0].clone().sub(hands[1]))
  if(last){
   const delta=hands.map((p,k)=>p.clone().sub(last[k]))
   for(const [k,d] of delta.entries()){
    travel=Math.max(travel,d.length())
    if(previous)change=Math.max(change,d.distanceTo(previous[k]))
   }
   previous=delta
  }
  last=hands
 }
 // Test the change in successive displacement vectors as well as the
 // step length. A fast reversal can be abrupt even on two equal steps.
 assert(travel<.1&&change<.05,first+' abrupt arm movement')
 if(bib===14)assert(offset[16].z>.075&&offset[16].y<-.04,'Manon should lead low and forward')
 if(bib===27)assert(offset[16].y>.15&&offset[16].length()>1,'Albin should catch wide')
 if(bib===36)assert(offset[8].y>.07&&offset[16].y<-.14&&offset[30].y>.12,'Wyatt should let the legs take the first shock')
 for(const sign of [-1,1])for(const kick of [false,true]){
  const air=airPose({...jump,layout:false,trick:'360',withGrab:!kick,kick,sign},.8)
  assert.equal(air[kick?'kick':'grab'],sign)
  sample(person,air,.8)
 }
 console.log(first,'maximum 60 Hz hand step',Math.round(1000*travel),'mm, change',Math.round(1000*change),'mm')
}

// Compare identical approaches. A hard landing folds the knees farther
// without shifting either ski, and a backslap recovers over the bindings.
const albin=contestants.find(p=>p.bib===27)
function compression(impact,after,drop=jump.drop){
 const duration=2.27,speed=10,vy=4.905*duration-drop/duration
 const air=airPose({...jump,drop,impact,duration,speed,vy},duration+after)
 racer.update(null)
 sample(albin,air,jump.duration+after)
 const hip=at('hips'),cuffs=[at('cuff1'),at('cuff-1')]
 return {hip,reach:cuffs.reduce((n,p)=>n+hip.distanceTo(p),0)/2,foot:at('ski1'),head:at('head')}
}
const soft=compression(4,.2),hard=compression(9.8,.2)
assert(hard.reach<soft.reach-.08&&hard.foot.distanceTo(soft.foot)<.001)
const slap=compression(10.3,.38,26.4),up=compression(10.3,.9,26.4)
assert(slap.head.z<slap.hip.z-.35&&up.head.z>up.hip.z)
assert(up.hip.y>slap.hip.y+.35)
