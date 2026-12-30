import {pair,put} from './i18n.js'

const {min,max,sin,cos,hypot,abs,round}=Math
const clamp=x=>max(0,min(1,x))
const distance=(p,[x,z])=>hypot(p.x-x,p.z-z)

// This game's five equally weighted marks. Judge using simulation time,
// never wall time. Rewinds, retries and the preview get no inherited score.
export function judgeRun({start,finish}){
 const [x,z,yaw]=finish,dx=sin(yaw),dz=cos(yaw)
 const length=hypot(start[0]-x,start[1]-z)
 const local=p=>({ahead:(p.x-x)*dx+(p.z-z)*dz,side:(p.x-x)*dz-(p.z-z)*dx})
 let previous=null,elapsed=0,progress=0,penalty=0,stall=0,crash=false
 let jump=null,call=null,result=null
 const edges=[0,0],airs=[0,0]
 let heading,side=0,sweep=0,best=0
 return (rider,time)=>{
  if(result?.ended||previous&&elapsed>=time)return result
  const p=local(rider),air=rider.air,hit=rider.crash
  if(!previous&&distance(rider,start)>4)return result={practice:true,ended:true}
  const dt=max(0,time-elapsed)
  // Sweep the finish between samples, excluding the two inflatable pads.
  let finished=false,miss=false
  if(previous&&previous.ahead<0&&p.ahead>=0){
   const t=-previous.ahead/(p.ahead-previous.ahead)
   finished=abs(previous.side+t*(p.side-previous.side))<=7.05&&!hit?.hard
   miss=!finished
   time=elapsed+t*dt
  }
  const step=time-elapsed
  elapsed=time;previous=p
  const fraction=finished?1:clamp(1-distance(rider,finish)/length)
  const gain=max(0,fraction-progress)
  progress=max(progress,fraction)
  if(hit&&!crash){
   penalty+=hit.hard?12:3
   call={type:hit.hard?'fall':'contact',until:time+2}
  }
  crash=!!hit
  const slip=clamp((abs(rider.slip||0)-.30)/.65)
  penalty+=slip*step*1.6
  if(time>2)stall+=clamp(1-(rider.speed||0)/6)*step
  if(air?.airborne){
   jump??={start:time-dt,grab:false,spin:0,flip:0,half:progress<.45?0:1}
   // The safety grab uses its own hand and boot pose, and deliberately
   // clears grab. Keep either catch through release and judge on landing.
   jump.grab ||= max(abs(air.grab||0),abs(air.kick||0))>.69
   jump.spin=max(jump.spin,abs(air.spin||0))
   jump.flip=max(jump.flip,abs(air.flip||0))
  }else if(jump&&(!air?.settling||hit)){
   // Bank a feature only on a clean landing, taking the strongest in
   // each section. Repeated short hops in place cannot fill the card.
   const seconds=max(0,time-jump.start-max(0,air?.after||0))
   if(!hit&&seconds>.35){
    const flip=jump.flip>5.45,spin=jump.spin>5.45+2*Math.PI?720:jump.spin>5.45?360:0
    const style=7*clamp((seconds-.35)/1.52)+(flip||spin?2:0)+(jump.grab?1:0)
    airs[jump.half]=max(airs[jump.half],style)
    call={type:'air',flip,spin,grab:jump.grab,seconds,until:time+2.25}
   }
   jump=null
  }
  // Score changes in the actual direction of travel. Accumulate the
  // best signed arc per edge set, with a five-degree dead zone. Steering
  // chatter, in-air spins and uphill traverses cannot earn turn marks.
  const course=rider.course??rider.yaw,edge=rider.edge||0
  const loaded=!hit&&!air?.airborne&&gain>0&&(rider.speed||0)>3
  const dir=loaded&&abs(edge)>.09?Math.sign(edge):0
  if(dir!==side){side=dir;sweep=best=0}
  if(side&&Number.isFinite(heading)&&Number.isFinite(course)){
   const angle=course-heading
   sweep+=side*Math.atan2(sin(angle),cos(angle))
   const arc=min(.66,max(0,sweep-.0873))
   if(arc>best){
    edges[side>0?1:0]+=(arc-best)*(1-slip)
    best=arc
   }
  }
  heading=loaded?course:undefined
  const marks=[
   20*progress,
   max(0,20*progress-penalty),
   10*(min(progress,edges[0]/1.24)+min(progress,edges[1]/1.24)),
   max(0,20*progress-min(20,stall*.8)),
   airs[0]+airs[1]
  ].map(v=>round(10*v))
  const ended=finished||miss
  result={elapsed,progress,marks,score:marks.reduce((s,n)=>s+n,0)/10,ended,finished,miss,call:call?.until>time?call:null}
  return result
 }
}

const names=[pair('Line','Ligne'),pair('Control','Contrôle'),pair('Turns','Virages'),pair('Flow','Fluidité'),pair('Air','Sauts')]
export function landingCaption({flip,spin,grab,seconds}){
 const t=seconds.toFixed(1)
 const trick=spin?spin+(grab?' grab':'°'):grab?'Grab':'Air'
 const en=flip?grab?'Backflip grab':'Backflip':trick
 const fr=flip?grab?'Salto + grab':'Salto arrière':trick
 return pair(en+' · '+t+' s',fr+' · '+t.replace('.',',')+' s')
}
const captions={
 preview:pair('Course preview','Aperçu du tracé'),run:pair('On course','En piste'),practice:pair('Practice','Essai libre'),
 finish:pair('Final score','Score final'),miss:pair('Missed gate','Porte manquée'),fall:pair('Fall','Chute'),contact:pair('Contact','Contact')
}
const css=`
#eventCard{position:absolute;top:calc(100% + 10px);left:0;width:min(280px,100vw - 24px);color:white;pointer-events:none;
 font:600 12px/1.1 var(--sans);font-variant-numeric:tabular-nums;font-feature-settings:"tnum";filter:drop-shadow(0 2px 6px #10172638)}
#eventCard .clock{display:flex;align-items:center;gap:8px;position:relative;background:#141d29f2;height:46px;padding-right:10px;border-radius:4px;overflow:hidden}
#eventCard .mark{background:#e53720;align-self:stretch;width:38px;display:grid;place-items:center;clip-path:polygon(0 0,100% 0,83% 100%,0 100%)}
#eventCard .head{margin-left:-4px;flex:auto;min-width:0;white-space:nowrap;overflow:hidden}
#eventCard .head b{display:block;font:950 italic 11px/1.2 "Helvetica Neue",Arial,sans-serif;letter-spacing:.33px;margin-bottom:2px}
#eventCard .caption{color:#d8e2eb;font-size:11px;display:block;overflow:hidden;text-overflow:ellipsis}
#eventCard time{font-weight:550;font-size:15px;letter-spacing:-.3px}
#eventCard strong{border-left:1px solid #ffffff47;padding-left:8px;color:#ffaf95;font-size:17px;text-align:right;min-width:49px}
#eventCard strong::after{content:'/ 100';display:block;color:#e3e7ed;font:600 10px/1.1 var(--sans)}
#eventCard .clock i{background:#ff4e33;position:absolute;bottom:0;left:0;right:0;height:2px;transform-origin:left}
#eventCard .judges{display:grid;grid-template-columns:repeat(5,1fr);margin-top:3px;padding:8px 3px;border-radius:4px;background:#141d29f5;text-align:center}
#eventCard .judges span{font-size:10px;color:#cfd9e0;font-weight:600;display:block}
#eventCard .judges b{font-size:14px;display:block;margin-top:3px}
#eventCard small{display:block;margin-top:2px;color:#cfd9e0;font-size:10px}
body.cleanFilm #eventCard{display:none}
@media(max-width:620px){
 .cinema:has(#eventCard:not([hidden])) #snowNote{top:auto;bottom:calc(144px + var(--safe))}
}
@media(max-height:460px){
 #eventCard{top:calc(100% + 4px);transform:scale(.86);transform-origin:top left}
 #eventCard .clock{height:39px}
}
`
function clock(time){
 const t=Math.floor(time*10)
 return Math.floor(t/600)+':'+String(Math.floor(t/10)%60).padStart(2,'0')+'.'+t%10
}
function write(el,s){if(el.textContent!==s)el.textContent=s}
export function createHud(){
 let line,card,caption,score,watch,meter,details,marks,last,judge
 function build(){
  const style=document.createElement('style');style.textContent=css;document.head.append(style)
  card=document.createElement('div')
  card.id='eventCard'
  card.innerHTML=`<div class="clock">
   <div class="mark"><svg width="26" height="23" viewBox="0 0 32 28" aria-hidden="true"><path fill="white" d="M0 25h5l4-13H4zM8 25h5L21 1h-5zM16 25h5l6-18h-5z"/></svg></div>
   <div class="head"><b>AIGUILLES OPEN</b><span class="caption"></span></div>
   <time></time><strong></strong><i></i>
  </div><div class="judges" hidden></div>`
  caption=card.querySelector('.caption')
  score=card.querySelector('strong')
  watch=card.querySelector('time')
  meter=card.querySelector('i')
  details=card.querySelector('.judges')
  marks=names.map(name=>{
   const column=document.createElement('div'),mark=document.createElement('b')
   column.append(put(document.createElement('span'),name),mark)
   const scale=document.createElement('small');scale.textContent='/ 20';column.append(scale)
   details.append(column)
   return mark
  })
  document.getElementById('skiControls').append(card)
 }
 function reset(){
  judge=line&&judgeRun(line)
  last=null
  if(card)card.hidden=true
 }
 function set(next){line=next;reset()}
 function update(anchor,progress,flight,manual){
  if(!line)return
  if(!card)build()
  const run=manual?.motion
  const r=run?judge(run.rider,run.elapsed):null
  const call=r?.call
  const type=!r?'preview':r.practice?'practice':r.finished?'finish':r.miss?'miss':call?.type||'run'
  if(last!==(type==='air'?call:type)){
   last=type==='air'?call:type
   put(caption,type==='air'?landingCaption(call):captions[type])
  }
  const fr=document.documentElement.lang==='fr'
  const number=v=>fr?v.toFixed(1).replace('.',','):v.toFixed(1)
  write(watch,clock(r?.elapsed??run?.elapsed??progress))
  const scored=r&&!r.practice&&!r.miss
  score.hidden=!scored
  if(scored)write(score,number(r.score))
  const fraction=r?.progress??clamp(progress/Math.max(1,(flight.length-1)/10))
  meter.style.transform='scaleX('+fraction.toFixed(4)+')'
  details.hidden=!r?.finished
  if(r?.finished)marks.forEach((m,i)=>write(m,number(r.marks[i]/10)))
  card.hidden=false
 }
 return {set,reset,update}
}
