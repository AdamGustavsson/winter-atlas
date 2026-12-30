import * as T from 'three'
import {STANCE} from './kickturn.js'

// Keep the flight's strokes in world space. Only the patch of snow near the
// viewer needs a high resolution texture. Rebuild it on whole-texel steps
// so a paused track stays in exactly the same place as the camera moves.
const cell=16, stride=6, batch=4096
class Strokes {
 constructor(){this.data=new Float32Array(stride*64);this.length=0}
 push(ax,az,bx,bz,width,wash){
  if(this.length===this.data.length){
   const next=new Float32Array(this.length*2)
   next.set(this.data);this.data=next
  }
  const i=this.length,d=this.data
  d[i]=ax;d[i+1]=az;d[i+2]=bx;d[i+3]=bz;d[i+4]=width;d[i+5]=wash
  this.length+=stride
 }
}

export function skiTracks(compact=false){
 const size=compact?1024:2048,span=compact?48:80
 // The guide can be two 38 m intervals ahead of the camera skier.
 // Keep the fine patch for bindings and add a coarser one for the party.
 // Both grids move by whole texels and use the same world-space strokes.
 const layer=(span,snap)=>({span,snap,window:new T.Vector3(),added:new Strokes(),redraw:true})
 const local=layer(span,cell),party=layer(256,2*cell)
 const layers=[local,party],bins=new Map()
 const uniforms={cutWindow:{value:local.window},partyWindow:{value:party.window},skiCuts:{value:null}}
 let last,climbs,boots,cut,active,frame=0,time,eye,depth=1
 function reset(){
  bins.clear();last=new WeakMap();climbs=new WeakMap();boots=new WeakMap();time=undefined;active=false
  for(const l of layers){l.added.length=0;l.window.z=0;l.redraw=true}
 }
 reset()
 function begin(enabled,now,camera,groupDescent=false){
  // On rewind a skier must not leave grooves from the future.
  if(groupDescent&&now<time)reset()
  active=enabled
  if(!active)return
  eye=camera
  if(time!==now)frame++
  cut=time===undefined||now<time||now-time>.5
  if(cut)last=new WeakMap()
  time=now
  const count=groupDescent?2:1
  if(count!==depth){
   depth=count
   target.setSize(size,size,depth)
   for(const l of layers){l.window.z=0;l.redraw=true}
  }
  for(let i=0;i<depth;i++){
   const l=layers[i],{window:w,snap}=l
   if(Math.abs(eye.x-w.x)>snap/2||Math.abs(eye.z-w.y)>snap/2){
    w.set(Math.round(eye.x/snap)*snap,Math.round(eye.z/snap)*snap,0)
    l.redraw=true
   }
  }
 }
 function stroke(ax,az,bx,bz,width,wash=0){
  const key=Math.floor(bx/cell)+','+Math.floor(bz/cell)
  let bin=bins.get(key)
  if(!bin)bins.set(key,bin=new Strokes())
  bin.push(ax,az,bx,bz,width,wash)
  for(let i=0;i<depth;i++){
   const l=layers[i],r=l.span/2+7
   if(!l.redraw&&Math.abs(bx-l.window.x)<r&&Math.abs(bz-l.window.y)<r)
    l.added.push(ax,az,bx,bz,width,wash)
  }
 }
 // Join consecutive midpoints with a quadratic through the binding.
 // The last half step stays under the ski. Subdivide only visible bends.
 function arc(end,cx,cz,x,z,width,f){
  const ax=end.x,az=end.z,bx=x+(cx-x)*f,bz=z+(cz-z)*f
  const dx=bx-ax,dz=bz-az
  const bend=Math.abs(dx*(cz-az)-dz*(cx-ax))/Math.max(.001,Math.hypot(dx,dz))
  const steps=Math.min(6,Math.ceil(Math.sqrt(bend/.009)))
  for(let j=1;j<steps;j++){
   const t=j/steps,q=1-t
   const u=q*q*ax+2*t*q*cx+t*t*bx,v=q*q*az+2*t*q*cz+t*t*bz
   stroke(end.x,end.z,u,v,width)
   end.x=u;end.z=v
  }
  stroke(end.x,end.z,bx,bz,width)
  end.x=bx;end.z=bz
 }
 // Lean loads the outside ski. Compare the ski heading with travel
 // across the snow as well, so a sideways skid rolls up a bank even
 // with little lean. Relax by distance after releasing the edge.
 function displacement(lean,skid,slip,speed,turn=0){
  const load=T.MathUtils.smoothstep(Math.abs(lean),.02,.52)
  const wash=T.MathUtils.smoothstep(Math.abs(slip),.045,.72)
  const side=Math.abs(slip)>.29?Math.sign(slip):Math.sign(lean+.17*turn||slip||skid)
  return side*Math.min(1,.78*load+.75*wash+.56*skid+.21*Math.min(1,Math.abs(turn)))*T.MathUtils.smoothstep(speed,1,7)
 }
 function sweep(ax,az,bx,bz,amount){
  if(Math.abs(amount)>.025)stroke(ax,az,bx,bz,.44+.69*Math.abs(amount),amount)
 }
 function pair(id,x,z,dx,dz,width,bias,spacing,X,Z,lean,skid){
  let prev=last.get(id)
  if(!prev)last.set(id,prev={left:{},right:{}})
  if(prev.frame===frame)return
  const gap=(x-prev.x)**2+(z-prev.z)**2
  if(prev.frame===frame-1&&gap<36){
   prev.frame=frame
   if(gap<spacing*spacing)return
   const dist=Math.sqrt(gap),f=Math.min(.5,.52/dist)
   const slip=((x-prev.x)*(Z+prev.Z)-(z-prev.z)*(X+prev.X))/(2*dist)
   // The tails sweep across the snow as the skis pivot, even when
   // the bindings are still travelling straight along the fall line.
   const dt=time-prev.time,turn=(prev.X*Z-prev.Z*X)/dt
   const load=displacement(lean,skid,slip,dist/dt,turn)
   const wash=T.MathUtils.lerp(prev.wash,load,1-Math.exp(-dist/.64))
   sweep(prev.x,prev.z,x,z,(wash+prev.wash)*.5)
   prev.wash=wash
   const w=.5*(prev.width+width),b=.5*(prev.bias+bias)
   arc(prev.left,prev.x-prev.dx,prev.z-prev.dz,x-dx,z-dz,w-b,f)
   arc(prev.right,prev.x+prev.dx,prev.z+prev.dz,x+dx,z+dz,w+b,f)
  }else{
   prev.wash=displacement(lean,skid,0,7)
   prev.left.x=x-dx;prev.left.z=z-dz
   prev.right.x=x+dx;prev.right.z=z+dz
  }
  prev.X=X;prev.Z=Z;prev.time=time
  prev.frame=frame;prev.x=x;prev.z=z;prev.dx=dx;prev.dz=dz;prev.width=width;prev.bias=bias
 }
 function carve(id,root,stance,lean,brake,sink){
  if(!active)return
  const a=stance[-1].foot,b=stance[1].foot
  // Follow each binding through the turn. Side slips scour a broad bed,
  // and a landing or the loaded outside ski displaces a little more snow.
  pair(id,root.x+(a.x+b.x)*.5,root.z+(a.z+b.z)*.5,(b.x-a.x)*.5,(b.z-a.z)*.5,
   .218+.033*Math.abs(lean)+.25*brake+.08*sink,.036*lean,.13,stance[1].X,stance[1].Z,lean,brake)
 }
 function grooves(a,b,stance,width){
  for(const side of [-stance,stance]){
   stroke(a.x+side*Math.cos(a.yaw),a.z-side*Math.sin(a.yaw),
    b.x+side*Math.cos(b.yaw),b.z-side*Math.sin(b.yaw),width)
  }
 }
 // Walk backwards from contact, stopping at a changeover.
 function descent(s,t,place,from=0){
  if(!active)return
  let a={},b={}
  place(t,a)
  // A generous cap also bounds work if the route loops.
  for(let i=1;i<=1024;i++){
   place(t-i*.05,b)
   if(b.stretch!==s||b.kind!=='ski')break
   if(a.kind==='ski'&&!a.air?.airborne&&!b.air?.airborne&&!a.air?.grind&&!b.air?.grind){
    grooves(b,a,.156,.218)
    sweep(b.x,b.z,a.x,a.z,displacement(a.lean||0,a.skid||0,0,a.speed||0))
   }
   if(b.d<=from)break
   const prev=a;a=b;b=prev
  }
 }
 // The first tourer packs a single pair of grooves. Extend them only
 // as far as someone has travelled. Distance samples also fill the line
 // between party members on chapter entry or accelerated playback.
 function skin(s,d,traverse){
  if(!active)return
  let path=climbs.get(s)
  if(!path)climbs.set(s,path={i:0,d:0})
  while(path.i<s.legs.length&&path.d<d){
   const leg=s.legs[path.i],end=Math.min(d,leg.b)
   if(end-path.d<.32&&end<leg.b)return
   const a={},b={}
   traverse(s,path.i,path.d,a)
   path.d=Math.min(leg.b,path.d+.32)
   traverse(s,path.i,path.d,b)
   grooves(a,b,STANCE,.155)
   // Lifted skis leave no diagonal scratch through the kick turn.
   if(path.d>=leg.b)path.i++
  }
 }
 // A walking leg has one continuous gait. Heel strike is half a beat
 // before mid-stance, when the planted foot is level with the hips.
 // Count those beats by distance, including skipped frames and seeks.
 function boot(s,d,one,locate){
  if(!active||s.kind!=='boot')return
  const count=s.legs[0].strides,pace=s.L/count
  let path=boots.get(s)
  if(!path)boots.set(s,path={next:new WeakMap(),shared:0})
  const end=Math.min(count,Math.floor(d/pace+.5))
  let i=path.next.get(one)??0
  if(i>end)return
  const p={}
  for(;i<=end;i++){
   const at=i*pace
   // Only the approach to a stop and the departure spread sideways.
   if(at>=7&&s.L-at>=7){
    if(i<path.shared){i=Math.min(end,path.shared-1);continue}
    path.shared=i+1
   }
   locate(one,s,at,p)
   const k=i%2?1:-1,X=Math.sin(p.yaw),Z=Math.cos(p.yaw)
   const x=p.x+k*.115*Z,z=p.z-k*.115*X
   // Project the sole down onto the map on steeper steps.
   const half=.155/Math.hypot(1,p.g)
   stroke(x-X*half,z-Z*half,x+X*half,z+Z*half,-.15,k)
  }
  path.next.set(one,i)
 }
 function pass(id,o){
  if(!active||o.air?.airborne||o.air?.grind||o.cover<.25||(o.x-eye.x)**2+(o.z-eye.z)**2>110**2)return
  const X=Math.sin(o.yaw),Z=Math.cos(o.yaw),lean=o.lean||0
  pair(id,o.x,o.z,.156*Z-.14*lean*X,-.156*X-.14*lean*Z,.217+.03*Math.abs(lean),.03*lean,.42,X,Z,lean,o.skid||0)
 }

 // A max blend of round-ended segments joins even at tight bends, without
 // darkening overlaps. RG carry the fine edges and furrows. BA carry the
 // swept powder bed and the ridge thrown up outside a turn.
 // One sampler even on devices at the fragment texture limit.
 const target=new T.WebGLArrayRenderTarget(size,size,1,{depthBuffer:false})
 target.texture.magFilter=target.texture.minFilter=T.LinearFilter
 const buffer=new T.InstancedInterleavedBuffer(new Float32Array(batch*stride),stride).setUsage(T.DynamicDrawUsage)
 const geo=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry()
 geo.setIndex(quad.index)
 geo.setAttribute('position',quad.attributes.position)
 geo.setAttribute('ends',new T.InterleavedBufferAttribute(buffer,4,0))
 geo.setAttribute('radius',new T.InterleavedBufferAttribute(buffer,1,4))
 geo.setAttribute('wash',new T.InterleavedBufferAttribute(buffer,1,5))
 const ink=new T.ShaderMaterial({
  uniforms:{cutWindow:{value:null}},depthTest:false,depthWrite:false,transparent:true,
  blending:T.CustomBlending,blendEquation:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,
  vertexShader:`
   attribute vec4 ends;
   attribute float radius, wash;
   uniform vec3 cutWindow;
   varying vec4 line;
   varying float drift;
   varying vec2 snowPoint;
   void main(){
    vec2 d=ends.zw-ends.xy;
    float len=length(d);
    vec2 axis=len>.0001?d/len:vec2(1.,0.);
    // A negative radius marks a single boot. The two endpoints are
    // heel and toe and the wash attribute selects the left or right sole.
    float extent=radius<0.?-radius:radius+(wash==0.?0.:.24);
    vec2 q=position.xy*vec2(len+2.*extent,2.*extent);
    q.x+=.5*len;
    drift=wash;
    line=vec4(q,len,radius);
    vec2 p=ends.xy-cutWindow.xy+axis*q.x+vec2(-axis.y,axis.x)*q.y;
    snowPoint=p+cutWindow.xy;
    gl_Position=vec4(p*(2.*cutWindow.z),0.,1.);
   }`,
  fragmentShader:`
   varying vec4 line;
   varying float drift;
   varying vec2 snowPoint;
   // Freeze fragments of the displaced wall in terrain coordinates.
   // Redrawing a patch or crossing it again cannot move the clumps.
   float grain(vec2 i){
    vec3 v=fract(i.xyx*vec3(.1031,.1030,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
   }
   float crumble(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(grain(i),grain(i+vec2(1.,0.)),f.x),
               mix(grain(i+vec2(0.,1.)),grain(i+1.),f.x),f.y)-.5;
   }
   void main(){
    vec2 d=vec2(line.x-clamp(line.x,0.,line.z),line.y);
    if(line.w<0.){
     // A narrower heel, a dipped instep and a broad, rounded toe.
     // Press down the centre and push loose crumbs just past the lip.
     float x=line.x/line.z;
     float y=line.y*drift+.012*sin(3.14*clamp(x,0.,1.));
     float width=.083+.017*smoothstep(.35,.76,x)-.014*(1.-smoothstep(.0,.24,abs(x-.39)));
     float r=length(vec2((x-clamp(x,.18,.79))/.27,y/width));
     float chips=crumble(snowPoint*19.);
     r+=.18*chips;
     float sole=1.-smoothstep(.48,1.26,r);
     float lip=(1.-smoothstep(.0,.35,abs(r-1.11)))*(.32+.45*chips);
     gl_FragColor=vec4(sole,sole,0.,lip);
    }else if(drift==0.){
     gl_FragColor=vec4(max(vec2(0.),1.-dot(d,d)/vec2(.145*.145,line.w*line.w)),0.,0.);
    }else{
     // Positive drift is skier's left, opposite the quad's Y axis.
     float power=abs(drift),x=-sign(drift)*d.y;
     vec2 q=mat2(.8,.6,-.6,.8)*snowPoint;
     float lumps=crumble(q*2.7),chips=crumble(q*9.3);
     float ragged=.25*lumps+.15*chips;
     float r=line.w,shift=.36*(r-.44);
     float side=smoothstep(-.40,.48,x);
     float edge=x-ragged*(.28+.72*side);
     float bed=length(vec2(d.x,edge-shift))/(r-shift);
     float bank=length(vec2(d.x,edge-.76*r))/(.24*r);
     float fragments=clamp(.83+1.12*chips+.81*lumps,.08,1.3);
     gl_FragColor=vec4(0.,0.,power*max(0.,1.-bed*bed),power*fragments*max(0.,1.-bank*bank));
    }
   }`
 })
 const mesh=new T.Mesh(geo,ink),scene=new T.Scene(),camera=new T.Camera(),clear=new T.Color()
 mesh.frustumCulled=false;scene.add(mesh)
 function render(renderer){
  if(!active||!bins.size)return
  for(let i=0;i<depth;i++)if(layers[i].redraw||layers[i].added.length)paint(renderer,layers[i],i)
 }
 function paint(renderer,layer,index){
  const {window:patch,added,span,redraw}=layer
  const previous=renderer.getRenderTarget(),auto=renderer.autoClear,alpha=renderer.getClearAlpha()
  renderer.getClearColor(clear)
  renderer.autoClear=false
  renderer.setRenderTarget(target,index)
  ink.uniforms.cutWindow.value=patch
  uniforms.skiCuts.value=target.texture;patch.z=1/span
  let used=0
  function flush(){
   if(!used)return
   geo.instanceCount=used/stride
   buffer.clearUpdateRanges();buffer.addUpdateRange(0,used);buffer.needsUpdate=true
   renderer.render(scene,camera);used=0
  }
  function draw(strokes){
   for(let i=0;i<strokes.length;){
    const n=Math.min(strokes.length-i,buffer.array.length-used)
    buffer.array.set(strokes.data.subarray(i,i+n),used)
    used+=n;i+=n
    if(used===buffer.array.length)flush()
   }
  }
  if(redraw){
   renderer.setClearColor(0,0);renderer.clear(true,false,false)
   renderer.setClearColor(clear,alpha)
   const range=Math.ceil((span/2+7)/cell)
   for(let x=-range;x<range;x++)for(let z=-range;z<range;z++){
    const bin=bins.get((patch.x/cell+x)+','+(patch.y/cell+z))
    if(bin)draw(bin)
   }
  }else draw(added)
  flush();added.length=0;layer.redraw=false
  renderer.setRenderTarget(previous);renderer.autoClear=auto
 }
 return {uniforms,begin,reset,carve,skin,boot,descent,pass,render,get cut(){return active&&cut}}
}

// Shape the same cut with the local grooming mask used by the corduroy.
// A narrow steel edge scores packed snow. In powder, level out wind ripples
// inside the trench and roll a sun-facing lip along the displaced snow.
export const trackLight=`
uniform highp sampler2DArray skiCuts;
uniform vec3 cutWindow,partyWindow;
float skiRelief(vec2 p,float dist,float groom,vec2 da,vec2 db,vec3 bed,inout vec3 n,inout float comb){
 float reach=.5/cutWindow.z-8.;
 // At a distance the twin grooves merge to a compacted line. Blend
 // coverage across the overlap instead of clipping it at the fine grid.
 float blend=smoothstep(.65*reach,reach,dist),trail=0.;
 if(blend>0.&&partyWindow.z>0.&&dist<112.){
  vec2 farUV=.5+(p-partyWindow.xy)*partyWindow.z;
  vec4 path=textureLod(skiCuts,vec3(farUV,1.),0.);
  float core=smoothstep(.04,.94,path.g);
  float pressed=.104*core-.047*max(0.,path.g-path.r)+.037*path.b-.045*path.a;
  trail=pressed*(1.-.72*groom)*(1.-smoothstep(80.,112.,dist))*blend;
 }
 if(dist>=reach)return trail;
 vec2 uv=.5+(p-cutWindow.xy)*cutWindow.z;
 vec4 field=textureLod(skiCuts,vec3(uv,0.),0.);
 if(max(field.g,max(field.b,field.a))<.005)return trail;
 vec2 stepUV=vec2(1./float(textureSize(skiCuts,0).x),0.);
 vec4 dx=textureLod(skiCuts,vec3(uv+stepUV,0.),0.)-textureLod(skiCuts,vec3(uv-stepUV,0.),0.);
 vec4 dz=textureLod(skiCuts,vec3(uv+stepUV.yx,0.),0.)-textureLod(skiCuts,vec3(uv-stepUV.yx,0.),0.);
 vec2 slope=vec2(dx.g,dz.g),cut=vec2(dx.b,dz.b),pile=vec2(dx.a,dz.a);
 vec2 inward=slope/max(.10,length(slope));
 vec2 across=slope+cut-pile;
 across/=max(.05,length(across));
 float px=length(vec2(dot(da,across),dot(db,across)));
 float fade=(1.-blend)*(1.-smoothstep(.055,.24,px));
 // The floor is compacted by the ski. Chunks break off the banks at
 // two scales, fixed to the snow even when seen from the reverse angle.
 vec2 q=TURN*p;
 float chunks=puff(q*8.)-.5;
 float crumbs=(puff(q*31.)-.5)*(1.-smoothstep(.012,.06,px));
 float broken=chunks+.67*crumbs;
 float g=field.y+(.29*chunks+.18*crumbs)*smoothstep(0.,.26,field.y)*(1.-smoothstep(.4,.99,field.y));
 float trough=smoothstep(.62,.95,g);
 float bank=smoothstep(.10,.43,g)*(1.-smoothstep(.43,.78,g));
 float loose=(1.-groom)*fade;
 float heave=bank*(.85+.80*broken);
 float wall=.24*smoothstep(.41,.70,g)*(1.-smoothstep(.77,1.,g))-.16*heave;
 float edge=smoothstep(.88-min(.20,px*3.),.995,field.x);
 float rim=smoothstep(.50,.80,field.x)*(1.-smoothstep(.80,.95,field.x));
 float firm=groom*fade*(1.-smoothstep(.025,.11,px))*(.9+.28*broken);
 comb*=1.-.85*firm*edge;
 // As pressure builds, the two narrow cuts merge. Leave the scuffed
 // floor low and a broken bank only where the snow was pushed out.
 float wash=field.b,roll=field.a;
 float lump=puff(q*3.4)-.5;
 float torn=.56*lump+.29*chunks+.18*crumbs;
 float churn=smoothstep(.012,.31,wash*(1.+torn));
 float ridge=roll*clamp(.89+1.9*torn,0.,1.6)*(1.-smoothstep(.48,.93,wash));
 // A loaded slide scrapes the grooming flat across the ski length.
 // Preserve twin steel lines in a shallow carve. Only strong displacement
 // breaks the ribs into a scuffed bed with an irregular downhill berm.
 float scuff=smoothstep(.43,.92,wash+.11*torn);
 comb*=1.-.94*firm*scuff;
 edge*=1.-.89*scuff;
 rim*=1.-.89*scuff;
 float score=1.-.94*churn;
 vec2 relief=inward*(loose*wall*score+firm*(.052*edge-.022*rim));
 relief+=(loose+.22*firm)*(cut/max(.18,length(cut))*(.26-.16*churn)-pile/max(.35,length(pile))*(.32+.37*torn));
 n=normalize(mix(n,bed,loose*max(.57*trough,.48*churn))+vec3(relief.x,0.,relief.y));
 float powder=((.133+.046*broken)*trough+.019*edge-.08*heave)*score;
 powder+=churn*(.061+.040*wash+.084*broken+.046*lump)-.117*ridge;
 return trail+loose*powder+firm*(.078*edge-.017*rim+(.042+.042*broken)*scuff-.036*ridge);
}
`
