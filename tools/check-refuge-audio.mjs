import assert from 'node:assert/strict'
import {bootStrike,refugeContacts,refugeSteps} from '../refugeAudio.js'
import {arrival} from '../refugeClimb.js'
import {muletsStairs,stairPoint} from '../muletsStairs.js'
const snow=()=>3044
const events=[]
for(const hz of [15,30,60,144])for(const rate of [.5,1,1.5,2]){
 const beats=[]
 for(let i=0;i<18*hz/rate;i++){
  const t=34+i*rate/hz,time=t+rate/hz
  refugeContacts(t,time,(partner,index,side,material)=>{
   const p=arrival(time,partner,snow).feet[side]
   assert.equal(p.swing,0)
   if(material==='rock')assert(time<40)
   else{
    assert(time>=40)
    assert.equal(material,index<=muletsStairs.count?'tread':'deck')
    assert(Math.abs(p.y-stairPoint(index).y)<1e-6)
   }
   beats.push([partner,index,side,material])
  })
 }
 const key=beats.map(b=>JSON.stringify(b)).sort()
 if(!events.length)events.push(...key)
 else assert.deepEqual(key,events,'contacts change with playback speed')
}
for(const mat of ['rock','tread','deck']){
 assert(events.filter(s=>s.includes(mat)).length>=6)
}
for(const pair of [[37,42],[41,34],[42,42],[33,33.99],[52,52.07]])refugeContacts(...pair,()=>assert.fail('stale strike'))
const ctx={sampleRate:48000,currentTime:0,createBuffer(ch,n){const data=new Float32Array(n);return {getChannelData:()=>data}}}
const power=(a,b)=>a.slice(Math.floor(b*ctx.sampleRate)).reduce((acc,x)=>acc+x*x,0)
for(const sampleRate of [32000,44100,48000]){
 ctx.sampleRate=sampleRate
 for(let variant=0;variant<3;variant++){
  const tails={}
  for(const mat of ['rock','tread','deck']){
   const samples=bootStrike(ctx,mat,variant).buffer.getChannelData(0)
   assert(samples.every(v=>Number.isFinite(v)&&Math.abs(v)<.901))
   assert(samples.at(-1)===0)
   assert(power(samples,0)>10)
   tails[mat]=power(samples,.16)/power(samples,0)
  }
  assert(tails.tread>tails.rock*2&&tails.tread>tails.deck*2)
 }
}
let started=0,stopped=0
const voice=()=>({src:{addEventListener(){},start(){started++},stop(){stopped++},playbackRate:{}},gain:{setTargetAtTime(){}},tone:{},pan:{}})
const player=refugeSteps(ctx,voice),camera={position:stairPoint(6),matrixWorld:{elements:[1,0,0]}}
player(40,1,39.99,camera,snow)
for(let i=1;i<=30;i++)player(40+i/60,1,40+(i-1)/60,camera,snow)
assert(started>0)
player(44,1,43.99,camera,snow)
assert.equal(started,stopped)
player(44.1,1,44,camera,snow)
player()
assert.equal(started,stopped)
console.log(events.length,'two-person footfalls, both feet, three materials, playback rates and audio tails passed')
