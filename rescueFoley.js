// Short, independently placed sounds. In and out points are seconds in
// the source. Playback starts are in film seconds, including the returns.
const sounds=[]
function place(at,file,start,end,gain,pan,speed=1,cutoff=12500){
 sounds.push({at,file,start,end,gain,pan,speed,cutoff})
}
function kit(at,start,end,gain,pan,speed=1,inside=false){
 place(at,'kit',start,end,gain,pan,speed)
 if(inside){
  place(at+.028,'kit',start,end,gain*.29,-.61,speed,5200)
  place(at+.079,'kit',start,end,gain*.17,.68,speed,3100)
 }
}
function boot(at,index,gain,pan,speed){
 place(at,'contacts',index*.5,index*.5+.5,gain,pan,speed,8200)
}

// The crack precedes the collapse. Bindings release, friends brake and
// the skier lands eight metres below, heard from above the opening.
place(4.15,'collapse',0,4,.79,0)
place(5.11,'brake',0,1.43,.34,.47,.94,8700)
kit(5.47,1.5,2,.29,-.22,.91)
place(5.99,'ice',1.78,2.52,.38,-.09,.86,1400)
place(6.27,'grip',.38,1.33,.24,.31,.89,3800)
boot(6.87,5,.25,-.53,1.08)

// Hook off, kit on the snow, anchor check, then five planted steps.
kit(18.91,10.5,11.25,.51,-.22,.93)
boot(24.23,2,.52,.11,.82)
boot(24.34,0,.32,-.13,.91)
kit(24.44,3.5,4,.61,.09,.91)
boot(26.19,4,.29,-.18,.72)
kit(26.26,0,.65,.31,-.17,.92)
kit(30.17,2,3.5,.245,.22,.93)
kit(30.52,1.5,2,.55,-.13,.85)
kit(30.86,4,4.84,.22,.16,1.03)
for(const [i,index] of [1,4,0,3,2].entries()){
 boot(32.54+.58*i,index,[.37,.42,.34,.29,.45][i],i%2?.16:-.16,.83+.026*i)
}
kit(33.64,.66,1.47,.18,-.21,.87)
boot(35.71,3,.32,.16,.85)
boot(36.04,1,.29,-.15,.88)
kit(35.97,4,5.08,.32,.19,.87)
kit(37.28,5.05,6.5,.29,-.15,.74)
place(38.6,'ice',5.51,7.21,.33,-.48,.88,8100)
kit(39.69,4.09,5.92,.17,-.26,1.18,true)

// The skier's helmet perspective. Leave room between breaths for the
// rescuer landing and clipping each side of the tandem sling.
kit(40.03,6.5,7.2,.27,.25,.96)
boot(41.64,3,.23,-.27,.77)
place(41.71,'ice',7.23,8.2,.33,.32,1.2,5900)
kit(41.73,0,.79,.15,-.36,.81,true)
kit(42.08,7.2,8.45,.32,.18,.96)
kit(43.27,2.04,3.32,.175,-.2,1.08,true)
kit(43.91,3.5,4,.38,-.08,.93,true)
kit(44.46,1.5,2,.41,.21,.88,true)
kit(44.95,8.45,10.5,.27,-.04,1.01)
kit(46.08,5.47,6.5,.25,.13,.9,true)
kit(46.74,.65,1.5,.17,-.12,.84,true)
place(48.76,'ice',10.27,11.9,.35,.43,.84,5200)
kit(49.17,4.01,4.93,.16,-.27,.89,true)

// Load against the skid, then the hook coming free inside the doorway.
kit(59.87,10.5,11.25,.42,.18,.83)
place(59.78,'grip',.25,1.27,.56,.11,.83,5900)
kit(60.81,2.12,3.5,.46,-.07,.91)
kit(61.06,3.5,4,.53,.06,.82)
place(64.56,'grip',.45,.94,.46,.12,.87,4300)

export function rescueFoley(ctx,voice,asset){
 const active=new Map(),ready=new Map()
 let lastTime,lastRate,lastClock
 function stop(){
  for(const node of active.values()){
   const now=ctx.currentTime
   node.gain.cancelScheduledValues(now)
   node.gain.setTargetAtTime(0,now,.005)
   node.src.stop(now+.026)
  }
  active.clear()
 }
 return function update(time,rate){
  const now=ctx.currentTime
  if(time===undefined||rate!==lastRate||time<lastTime||
     Math.abs((time-lastTime)/rate-(now-lastClock))>.12)stop()
  lastTime=time;lastRate=rate;lastClock=now
  if(time===undefined)return
  for(const s of sounds){
   // Look ahead through slow display frames. A paused or scrubbed shot
   // resumes partway into its sample, never replaying an earlier attack.
   // Keep the full collapse in sync, even in slow motion. Individual
   // steps, breaths and clicks keep their natural pitch at all speeds.
   const speed=s.file==='collapse'?rate:s.speed
   const wait=(s.at-time)/rate
   if(wait>2||wait<-(s.end-s.start)/speed){
    active.delete(s)
    continue
   }
   if(!ready.has(s.file)){
    ready.set(s.file,null)
    asset(s.file).then(sound=>sound?ready.set(s.file,sound):ready.delete(s.file))
   }
   const sound=ready.get(s.file)
   if(!sound||wait>.15||active.has(s))continue
   const offset=s.start+Math.max(0,-wait)*speed
   const duration=(s.end-offset)/speed
   if(duration<.012)continue
   const node=voice(sound),at=now+Math.max(0,wait)
   active.set(s,node)
   if(node.pan)node.pan.value=s.pan
   node.tone.value=s.cutoff
   node.src.playbackRate.value=speed
   const fade=Math.min(.042,duration*.38)
   node.gain.setValueAtTime(0,at)
   node.gain.linearRampToValueAtTime(s.gain,at+.004)
   node.gain.setValueAtTime(s.gain,at+duration-fade)
   node.gain.linearRampToValueAtTime(0,at+duration)
   node.src.start(at,offset,s.end-offset)
  }
 }
}
