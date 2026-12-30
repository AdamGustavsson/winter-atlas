// The same take can cross a piste boundary, go over a lip and land
// in powder. The load belongs to the ski opposite the bank direction.
export function skiContact(rider,pan,firm){
 const {air,speed,lean=0,own,skid=0}=rider
 const pace=Math.min(1,speed/21),turn=Math.min(1,Math.abs(lean)*1.62)
 const ground=!air?.airborne,load=turn*(1-skid)
 const gain=(own?1:.52)*Math.min(1,speed/4)
 const outside=own?-.42*lean:pan
 const roll=.5+.24*Math.sin(.93*rider.x+.26*rider.z)+.26*Math.cos(.55*rider.z-.35*rider.x)
 const rail=!!air?.onRail
 return {x:rider.x,z:rider.z,ground,rail,pan:outside,firm,lean,skid,own,pace,load,gain,
  sink:air?.sink||0,cutoff:rail?10800:1450+firm*(2800+4500*load)+1600*pace,
  grit:rail?.58:ground?(.045+.12*load+.22*skid+.28*(air?.sink||0))*(.7+.3*pace)*(.68+.6*roll):0}
}

// Short, non-tonal transients, with spring steel ringing under a rail
// slide. Compute once per audio context. No new audio files or timers.
export function texturePCM(hz,metal){
 const samples=new Float32Array(hz*2)
 let seed=1271,lo=0,mid=0,rough=0,a=0,b=0,c=0,d=0
 const pole=(f,r)=>2*r*Math.cos(2*Math.PI*f/hz)
 const p=pole(1283,.995),q=pole(783,.993)
 for(let i=0;i<samples.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  const n=seed/2147483648-1
  lo+=.045*(n-lo);mid+=.42*(n-mid);rough+=.006*(n-rough)
  const grain=Math.abs(n)>.94?n:0
  const old=a,older=c
  a=p*a-.995**2*b+grain*.006;b=old
  c=q*c-.993**2*d+grain*.005;d=older
  const crunch=.42*lo+.29*mid+.32*grain
  samples[i]=Math.tanh(metal?.52*mid+.17*grain+a+c:crunch*(.53+6*Math.abs(rough)))
 }
 return samples
}

// A rigid heel excites the board and joists, then the toe settles.
// Keep the five half-second slots used by the snow contact sheet.
export function timberPCM(hz){
 const samples=new Float32Array(Math.round(hz*2.5))
 let seed=127
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1)
 for(let i=0;i<5;i++){
  const pitch=1+.075*random(),settle=.078+.02*random()
  for(const toe of [false,true]){
   const start=Math.round((.5*i+(toe?settle:0))*hz)
   const level=toe?.47+.11*random():1
   const modes=[[93,.064,.26],[183,.051,.21],[319,.034,.18],[493,.018,.12],[974,.01,.095],[1840,.006,.065]]
   for(const [freq,decay,gain] of modes){
    const w=2*Math.PI*freq*pitch*(1+.024*random())/hz,r=Math.exp(-1/(hz*decay))
    const b=2*r*Math.cos(w)
    let prev=0,v=gain*level*Math.sin(w)
    for(let j=start;j<start+Math.floor(hz*decay*6);j++){
     samples[j]+=v
     const next=b*v-r*r*prev;prev=v;v=next
    }
   }
   // The hard shell ticks on impact. The tread drags briefly under load.
   let crack=0,rub=0
   for(let j=0;j<hz*.19;j++){
    const t=j/hz
    crack+=.68*(random()-crack);rub+=.118*(crack-rub)
    const grit=.31*Math.exp(-t/.009)+.074*Math.exp(-(((t-.026)/.018)**2))
    samples[start+j]+=level*((crack-rub)*grit+rub*.66*Math.exp(-t/.047))
   }
  }
 }
 for(let j=0;j<samples.length;j++)samples[j]=Math.tanh(samples[j])
 return samples
}

export function skiFoley(ctx,voice,asset,joinLoop){
 const cache=[]
 let last,at,loop,hit,echo,coat,breathing,breath,waiting,effort=0,rest=0
 function material(rail){
  const key=Number(rail)
  if(cache[key])return cache[key]
  const hz=24000,samples=texturePCM(hz,rail)
  const buffer=ctx.createBuffer(1,samples.length,hz)
  buffer.copyToChannel(samples,0)
  return cache[key]={buffer,region:joinLoop(buffer,.3)}
 }
 function stop(node){
  if(!node)return
  node.gain.setTargetAtTime(0,ctx.currentTime,.01)
  node.src.stop(ctx.currentTime+.06)
 }
 function once(sound,gain,pan,cutoff,rate,offset=0,length,delay=0){
  const node=voice(sound),now=ctx.currentTime+delay
  if(node.pan)node.pan.value=pan
  node.tone.value=cutoff
  node.src.playbackRate.value=rate
  node.gain.setTargetAtTime(gain,now,.004)
  if(length)node.gain.setTargetAtTime(0,now+length*.18,length*.13)
  node.src.start(now,offset,length?length*rate:undefined)
  return node
 }
 return current=>{
  const now=ctx.currentTime,dt=now-at
  if(!current||!last||!(dt>0&&dt<.36)||Math.hypot(current.x-last.x,current.z-last.z)>dt*90+1){
   stop(echo);echo=null;stop(coat);coat=null
   stop(hit);hit=null;stop(breathing);breathing=null;effort=0;rest=now
   stop(loop);loop=null;last=null
  }
  if(current){
   const {gain,pan,grit,rail,ground,firm,load,pace,own,lean,cutoff}=current
   if(loop&&(!gain||!grit||last.rail!==rail)){stop(loop);loop=null}
   if(gain&&grit){
    if(!loop){
     const sound=material(rail)
     loop=voice(sound)
     Object.assign(loop.src,sound.region)
     loop.src.loop=true
     loop.src.start(now,loop.src.loopStart)
    }
    loop.gain.setTargetAtTime(gain*grit,now,.034)
    loop.tone.setTargetAtTime(cutoff,now,.04)
    loop.pan?.setTargetAtTime(pan,now,.055)
    loop.src.playbackRate.setTargetAtTime(.62+.52*pace+.15*firm,now,.052)
   }
   if(last&&gain){
    const impact=ground&&!last.ground||rail&&!last.rail
    if(impact){
     stop(hit)
     hit=once(material(rail),gain*(rail?.66:.52+.41*current.sink),pan,rail?10400:880+850*firm,rail?.92:.43,.52,.33)
    }
    if(impact||ground&&current.skid>.4&&last.skid<=.4){
     const wall=current.reflect?.()
     if(wall){
      stop(echo)
      echo=once(material(rail),gain*wall.gain,wall.pan,wall.cutoff,rail?.92:.43,.52,.45,wall.delay)
     }
    }
    // A close jacket rustle as the body crosses over the skis.
    if(own&&lean*last.lean<=0&&lean!==0&&Math.abs(lean-last.lean)>.55*dt&&ground&&last.ground){
     stop(coat)
     coat=once(material(false),gain*.14,Math.sign(lean)*.45,3600,.88,.84,.21)
    }
    if(!own&&last.own){stop(breathing);breathing=null;effort=0}
    if(own){
     if(!breath&&!waiting&&now>rest){
      waiting=true
      asset('breath').then(sound=>{breath=sound;waiting=false;if(!sound)rest=ctx.currentTime+15})
     }
     effort+=dt*(.24+.54*load+.22*pace)*gain
     if(effort>2.65&&now>rest&&breath){
      breathing=once(breath,.14+.07*load,0,3200,.92+.15*pace)
      rest=now+4;effort=0
     }
    }
   }
  }
  at=now;last=current
 }
}
