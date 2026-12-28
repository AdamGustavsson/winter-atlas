// Dress the buildings listed in townFronts.js. Walls keep their surveyed
// position. Balconies, awnings, arcades and signs are added as one small mesh.
import {fronts,streets} from './townFronts.js'
import {eachBuilding,baysIn,storey,wallStride} from './facades.js'

const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255)
const stable=(a,b)=>{const s=Math.sin(a*12.9898+b*78.233)*43758.5453;return s-Math.floor(s)}
export const signCell=[640,40]
export const signNames=[...new Set(fronts.flatMap(f=>f.signs))]
// Share of a sign cell taken by a name. Drawing scales the lettering to fit.
export const signAspect=name=>Math.min(signCell[0]/signCell[1],name.length*.66+1.2)

function nearestStreet(x,z){
 let best=[Infinity,0,0]
 for(const way of streets)for(let i=1;i<way.length;i++){
  const [a,b]=way[i-1],[c,d]=way[i],l=(c-a)**2+(d-b)**2||1
  const t=Math.max(0,Math.min(1,((x-a)*(c-a)+(z-b)*(d-b))/l)),dx=a+t*(c-a)-x,dz=b+t*(d-b)-z,r=Math.hypot(dx,dz)
  if(r<best[0])best=[r,dx/(r||1),dz/(r||1)]
 }
 return best
}

// Negative style codes: -1…-16 walls, -17…-32 walls on a street (both by
// storey count), -40 roofs, -41 fascias, -65…-70 fittings. The low byte is
// the row in townFronts.js.
export function layFronts(v,ground){
 const all=[],chosen=new Map(),pos=[],surface=[],pitches=fronts.map(()=>storey)
 eachBuilding(v,(a,b)=>{
  let x=Infinity,z=x,X=-x,Z=-x,y=x
  for(let i=a;i<b;i+=6){x=Math.min(x,v[i]);X=Math.max(X,v[i]);z=Math.min(z,v[i+2]);Z=Math.max(Z,v[i+2]);y=Math.min(y,v[i+1])}
  const o={a,b,x:x/4,X:X/4,z:z/4,Z:Z/4,base:y/6+.9};all.push(o)
  const at=fronts.findIndex(f=>Math.abs((x+X)/8-f.x)<.6&&Math.abs((z+Z)/8-f.z)<.6)
  if(at>=0&&!chosen.has(at))chosen.set(at,o)
 })
 // Highest roof over a point, in metres.
 function cover(x,z,near){
  let top=-Infinity
  for(const o of near){
   if(x<o.x||x>o.X||z<o.z||z>o.Z)continue
   for(let i=o.a;i<o.b;i+=18){
    if(v[i+5]>>8!==1&&v[i+5]>>8!==-40)continue
    const [ax,az,bx,bz,cx,cz]=[v[i],v[i+2],v[i+6],v[i+8],v[i+12],v[i+14]].map(n=>n/4)
    const p=(ax-x)*(bz-z)-(bx-x)*(az-z),q=(bx-x)*(cz-z)-(cx-x)*(bz-z),r=(cx-x)*(az-z)-(ax-x)*(cz-z)
    if(p>=0&&q>=0&&r>=0||p<=0&&q<=0&&r<=0)top=Math.max(top,Math.max(v[i+1],v[i+7],v[i+13])/6)
   }
  }
  return top
 }
 for(const [row,o] of chosen){
  // Surveyed walls continue below the snow. Count storeys from the street.
  if(ground){
   const levels=[]
   for(let i=o.a;i<o.b;){
    if(v[i+5]>>8){i+=6;continue}
    const x=(v[i]+v[i+6])/8,z=(v[i+2]+v[i+8])/8,[r,dx,dz]=nearestStreet(x,z)
    levels.push([r,ground(x+dx*2.5,z+dz*2.5)]);i+=36
   }
   levels.sort((p,q)=>p[0]-q[0])
   const close=levels.slice(0,Math.max(1,Math.ceil(levels.length*.35))).map(q=>q[1]).sort((p,q)=>p-q)
   if(close.length)o.base=close[close.length>>1]
  }
  const f=fronts[row],near=all.filter(q=>q.x<o.X+2&&q.X>o.x-2&&q.z<o.Z+2&&q.Z>o.z-2),walls=[]
  for(let i=o.a;i<o.b;){
   if(v[i+5]>>8){i+=6;continue}
   const a=[v[i]/4,v[i+2]/4],b=[v[i+6]/4,v[i+8]/4],len=Math.hypot(b[0]-a[0],b[1]-a[1])
   const w={i,a,b,len,top:Math.min(v[i+1],v[i+7])/6-o.base,t:[(b[0]-a[0])/(len||1),(b[1]-a[1])/(len||1)],over:Infinity,street:false}
   if(len>.6){
    const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,n=[-w.t[1],w.t[0]]
    const p=cover(mx+n[0]*.8,mz+n[1]*.8,near),q=cover(mx-n[0]*.8,mz-n[1]*.8,near)
    w.n=p<=q?n:[-n[0],-n[1]];w.over=Math.min(p,q)-o.base
    const [r,dx,dz]=nearestStreet(mx,mz)
    w.open=w.over<.5;w.street=w.open&&len>2&&r<18&&dx*w.n[0]+dz*w.n[1]>.5
   }
   walls.push(w);i+=36
  }
  const seen=walls.filter(w=>w.over<w.top-1&&w.top>2).sort((p,q)=>p.top-q.top),sum=seen.reduce((s,w)=>s+w.len,0)
  let half=0;const eave=(seen.find(w=>(half+=w.len)>=sum/2)||{top:storey}).top
  const pitch=Math.max(2.5,Math.min(3.5,eave/Math.max(1,Math.round(eave/storey))));pitches[row]=pitch
  if(!walls.some(w=>w.street)){const w=walls.filter(w=>w.open).sort((p,q)=>q.len-p.len)[0];if(w)w.street=true}
  walls.forEach((w,k)=>{
   w.bays=baysIn(w.len);w.levels=Math.max(1,Math.min(16,Math.floor(w.top/pitch+.15)))
   // Slots 0–3 begin at a true corner. The rest continue a neighbouring wall.
   const joined=walls.some(q=>q!==w&&q.over<q.top-1&&Math.abs(q.t[0]*w.t[1]-q.t[1]*w.t[0])<.1&&[q.a,q.b].some(c=>Math.hypot(c[0]-w.a[0],c[1]-w.a[1])<.5))
   const start=(k%4+(joined?4:0))*wallStride,from=Math.min(v[w.i+3],v[w.i+9]),to=Math.max(v[w.i+3],v[w.i+9])
   for(let i=w.i;i<w.i+36;i+=6){
    const u=(v[i+3]-from)/(to-from||1)
    v[i+3]=w.bays?Math.round(64*(start+u*w.bays)):Math.round(-64-u*w.len*64/3)
    v[i+4]=Math.round(256*(v[i+1]/6-o.base)/pitch)
    v[i+5]=-(w.levels+(w.street?16:0))*256+row
   }
  })
  for(let i=o.a;i<o.b;i+=6){const s=v[i+5]>>8;if(s===1||s===2)v[i+5]=(s===1?-40:-41)*256+row}

  // Fittings: u along the wall, y above the pavement and d out from the wall.
  function quad(w,points,uv,kind){
   const c=points.map(([u,y,d])=>[(w.a[0]+w.t[0]*u+w.n[0]*d)*4,(o.base+y)*6,(w.a[1]+w.t[1]*u+w.n[1]*d)*4])
   for(const k of [0,1,2,0,2,3]){pos.push(...c[k]);surface.push(...uv[k],-kind*256+row)}
  }
  const front=(w,u,U,y,Y,d,kind)=>quad(w,[[u,y,d],[U,y,d],[U,Y,d],[u,Y,d]],[[u,0],[U,0],[U,Y-y],[u,Y-y]],kind)
  function box(w,u,U,y,Y,d,D,kind){
   front(w,u,U,y,Y,D,kind)
   for(const e of [u,U])quad(w,[[e,y,d],[e,y,D],[e,Y,D],[e,Y,d]],[[d,0],[D,0],[D,Y-y],[d,Y-y]],kind)
   for(const h of [y,Y])quad(w,[[u,h,d],[U,h,d],[U,h,D],[u,h,D]],[[u,0],[U,0],[U,.1],[u,.1]],h===Y?70:kind)
  }
  function balcony(w,u,U,y,D){
   box(w,u,U,y-.14,y+.02,0,D,67)
   const kind=[0,65,66,66,68][f.rail]
   front(w,u,U,y+.02,y+1.02,D,kind)
   for(const e of [u,U])quad(w,[[e,y+.02,0],[e,y+.02,D],[e,y+1.02,D],[e,y+1.02,0]],[[0,0],[D,0],[D,1],[0,1]],kind)
   box(w,u,U,y+1.02,y+1.08,D-.05,D+.04,67)
  }
  const shown=walls.filter(w=>w.street).sort((p,q)=>q.len-p.len),named=new Map()
  f.signs.forEach((name,i)=>{const w=shown[i%Math.max(1,shown.length)];if(w)named.set(w,[...(named.get(w)||[]),name])})
  for(const w of walls){
   if(!w.n||w.len<2.4||w.over>w.top-1||!w.bays)continue
   const step=w.len/w.bays,arcade=f.ground===2&&w.street
   for(let k=1;k<w.levels&&f.rail;k++){
    const y=k*pitch
    if(w.over>y-.3||k===1&&(named.has(w)||arcade))continue
    if(f.rail>2)balcony(w,.25,w.len-.25,y,1.25)
    else if(f.rail===2){if(w.len>4&&stable(w.i,1)>.3)balcony(w,Math.min(1,w.len*.12),w.len-Math.min(1,w.len*.12),y,1.05)}
    else if(w.street)for(let j=0;j<w.bays;j++)if(stable(j+row,w.i)>.58)balcony(w,j*step+step*.5-1.05,j*step+step*.5+1.05,y,.75)
   }
   if(arcade){
    box(w,.05,w.len-.05,2.62,3.3,0,1.5,66)
    for(let j=0;j<=w.bays;j++){const u=Math.max(.2,Math.min(w.len-.2,j*step));box(w,u-.13,u+.13,0,2.62,1.15,1.4,67)}
   }else if(w.street&&f.awning&&f.ground){
    quad(w,[[.2,2.72,.06],[w.len-.2,2.72,.06],[w.len-.2,2.28,1.25],[.2,2.28,1.25]],[[.2,1],[w.len-.2,1],[w.len-.2,.2],[.2,.2]],69)
    front(w,.2,w.len-.2,2.08,2.28,1.25,69)
   }
   const names=named.get(w)||[]
   names.forEach((name,i)=>{
    const aspect=signAspect(name),room=w.len/names.length,wide=Math.min(room*.88,aspect*.62),high=wide/aspect
    // Walls are drawn from either end. Keep the letters the right way round.
    const mid=room*(i+.5),turn=w.t[0]*w.n[1]-w.t[1]*w.n[0]>0?1:-1,y=arcade?2.96-high/2:Math.max(2.82,pitch-.05),d=arcade?1.54:.14
    const n=signNames.indexOf(name),L=.5-aspect*signCell[1]/signCell[0]/2,R=1-L,at=signNames.length
    const uv=[[L,(n+1)/at],[R,(n+1)/at],[R,n/at],[L,n/at]]
    quad(w,[[mid-turn*wide/2,y,d],[mid+turn*wide/2,y,d],[mid+turn*wide/2,y+high,d],[mid-turn*wide/2,y+high,d]],uv,64)
   })
  }
 }
 return {taken:new Set([...chosen.values()].map(o=>o.a)),missing:fronts.filter((_,i)=>!chosen.has(i)),position:new Float32Array(pos),surface:new Float32Array(surface),pitches}
}

export function frontTable(pitches){
 const n=fronts.length,data=new Float32Array(n*6*4)
 fronts.forEach((f,i)=>{
  const lines=[[...rgb(f.wall),f.stone],[...rgb(f.trim),f.quoin],[...rgb(f.shutter||'#000000'),f.shutter?1:0],
   [...rgb(f.shop),f.ground],[...rgb(f.wood),f.upper],[...f.pane,pitches[i],f.awning?parseInt(f.awning.slice(1),16):0]]
  lines.forEach((line,j)=>data.set(line,(j*n+i)*4))
 })
 return {data,width:n,height:6}
}
export function drawSigns(canvas){
 const [W,H]=signCell;canvas.width=W;canvas.height=H*signNames.length
 const c=canvas.getContext('2d');c.fillStyle='#000';c.fillRect(0,0,W,canvas.height)
 c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.font='600 27px Georgia, serif'
 signNames.forEach((name,i)=>c.fillText(name,W/2,H*(i+.54),signAspect(name)*H-22))
 return canvas
}

export const frontKit=`
uniform sampler2D frontTable;
uniform sampler2D signs;
vec4 frontRow(int k,int j){return texelFetch(frontTable,ivec2(k,j),0);}
vec3 cutStone(vec3 base,vec2 m,float fine){
 vec2 q=m/vec2(.86,.42);q.x+=.5*mod(floor(q.y),2.);
 vec2 f=abs(fract(q)-.5);
 float joint=max(smoothstep(.470,.492,f.x),smoothstep(.44,.48,f.y));
 return base*(.90+.18*hash(floor(q)))*(1.-.38*joint*fine);
}
void frontWall(vec2 s,float levels,bool street,int k,float d,vec3 ray,float dusk,sampler2D grainMap,out vec3 albedo,out vec3 glow){
 vec4 wall=frontRow(k,0),trim=frontRow(k,1),shutter=frontRow(k,2),shop=frontRow(k,3),wood=frontRow(k,4),more=frontRow(k,5);
 vec2 P=vec2(${(3).toFixed(1)},more.z),m=s*P,span=fwidth(m);
 float aa=max(.012,length(span)*.4),fine=1.-smoothstep(.025,.19,aa),windows=1.-smoothstep(.43,1.9,aa);
 float key=float(k)*3.7+1.,dust=texture2D(grainMap,m*vec2(.14,.31)+key*.37).b;
 vec2 tile=floor(s),cell=(fract(s)-.5)*P;
 float id=hash(tile*vec2(1.,1.31)+key),height=m.y;
 int stone=int(wall.a+.5),floorKind=int(shop.a+.5);
 bool blank=s.x<-.5,ground=s.y<1.,above=s.y>levels;
 glow=vec3(0.);
 albedo=wall.rgb*(.93+.12*dust);
 if(stone==1)albedo=boards(wall.rgb,m.y*4.8,m.x,fine);
 if(stone==2)albedo=rubble(wall.rgb,m,fine);
 if(stone==3)albedo=cutStone(wall.rgb,m,fine);
 if(s.y>=wood.a)albedo=boards(wood.rgb*1.25,m.y*4.6,m.x,fine)*(.9+.2*dust);
 if(height<.55&&stone!=3)albedo=cutStone(vec3(.55,.54,.51),m,fine);
 if(stone==0&&s.y<wood.a)albedo*=1.-.12*smoothstep(.55,.86,softNoise(vec2(m.x*2.6,m.y*.28)+key))*fine;
 // Granite corners alternate long and short stones.
 float along=mod(s.x,${wallStride}.);
 if(trim.a>.5&&!blank&&along<1.&&s.x<${wallStride*4}.){
  float reach=mix(.34,.58,step(.5,fract(m.y/.84)));
  albedo=mix(albedo,cutStone(vec3(.70,.69,.65),m,fine),step(along*P.x,reach)*windows);
 }
 if(blank||above||s.y<0.||windows<=0.)return;
 bool shops=ground&&street&&floorKind>0;
 if(shops){
  vec2 q=cell+vec2(0.,.24);vec2 size=vec2(1.24,1.02);
  float pane=rect(q,size,aa),frame=rect(q,size+.12,aa);
  if(floorKind==3){
   // A round stone arch: straight sides below, a half circle above.
   vec2 c=vec2(q.x,max(0.,q.y-.05));
   float edge=length(vec2(c.x,c.y*1.12))-1.12;
   pane=(1.-smoothstep(-aa,aa,edge))*step(-1.2,q.y);
   frame=(1.-smoothstep(-aa,aa,edge-.24))*step(-1.2,q.y);
   albedo=mix(albedo,cutStone(vec3(.70,.69,.65),m,fine),frame*windows);
  }else albedo=mix(albedo,shop.rgb,frame*windows);
  vec3 inside=d<240.?room(q*vec2(1.,.9),ray,id,.42+.58*dusk):vec3(.34,.28,.21);
  // Displays and a door with a solid lower panel break up the glass.
  bool door=hash(tile+key*1.9)>.68;
  float display=rect(q+vec2(0.,.78),vec2(1.12,.20),aa)*(door?0.:1.);
  vec3 goods=mix(plasterTone(hash(vec2(floor(m.x*3.4),key))),shutterTone(hash(vec2(floor(m.x*3.4),key+4.))),.55);
  inside=mix(inside,goods*.62,display*fine);
  albedo=mix(albedo,inside*.5+vec3(.05,.07,.09),pane*windows);
  glow+=inside*(.3+.7*dusk)*pane*windows*.5;
  float bars=rect(vec2(abs(q.x)-(door?.46:.62),q.y),vec2(.03,1.1),aa);
  bars=max(bars,rect(vec2(q.x,q.y-.52),vec2(1.3,.026),aa));
  albedo=mix(albedo,shop.rgb*.8,bars*pane*windows);glow*=1.-bars*.9;
  if(floorKind==2){albedo*=.62;}
  return;
 }
 vec2 size=more.xy;
 bool entry=ground&&hash(tile+key*1.9)>.80;
 if(entry){
  vec2 q=cell+vec2(0.,P.y*.5-1.10);
  albedo=mix(albedo,trim.rgb*.9,rect(q,vec2(.62,1.18),aa)*windows);
  albedo=mix(albedo,boards(wood.rgb,m.x*6.,m.y,fine),rect(q,vec2(.50,1.06),aa)*windows);
  return;
 }
 if(id>.97)return;
 float hole=rect(cell,size,aa),depth=.16*(1.-smoothstep(90.,230.,d));
 vec2 q=cell+ray.xy/max(ray.z,.3)*depth;
 float pane=min(hole,rect(q,size-.055,aa)),lit=dusk*step(.45,hash(tile*1.7+key+3.));
 vec3 view=vec3(.10,.155,.20)+vec3(.13,.17,.20)*id,lamp=vec3(1.,.65,.27);
 if(d<240.){
  float near=1.-smoothstep(150.,240.,d);
  vec3 inside=room(q,ray,id,lit);
  float part=size.x*(.35+.6*fract(id*17.));
  inside=mix(inside,vec3(.74,.70,.63)*mix(vec3(.36),vec3(.8,.55,.32),lit),smoothstep(part,part+.05,abs(q.x))*step(.35,fract(id*29.)));
  float sheen=.20+.75*pow(1.-clamp(ray.z,0.,1.),3.);
  vec3 sky=mix(vec3(.42,.56,.70),vec3(.62,.46,.50),dusk)*(.75+.25*smoothstep(-.7,.7,q.y));
  view=mix(view,mix(inside,sky,sheen),near);lamp=mix(lamp,inside*1.15,near);
 }
 albedo=mix(albedo,trim.rgb,rect(cell,size+.13,aa)*windows);
 albedo=mix(albedo,trim.rgb*.5,hole*windows);
 albedo=mix(albedo,mix(view,lamp*.35,lit),pane*windows);
 glow+=lamp*lit*pane*windows;
 float bars=rect(q,vec2(.03,size.y),aa);
 if(size.x<.8)bars=max(bars,rect(vec2(q.x,abs(q.y)-size.y*.33),vec2(size.x,.020),aa));
 albedo=mix(albedo,trim.rgb*.85,bars*hole*windows);glow*=1.-bars*hole;
 if(shutter.a>.5){
  float leaf=rect(vec2(abs(cell.x)-size.x-.33,cell.y),vec2(.22,size.y+.03),aa);
  vec3 slats=shutter.rgb*(.84+.26*smoothstep(.2,.5,abs(fract(m.y*9.)-.5))*fine);
  albedo=mix(albedo,slats,leaf*windows);
 }
 albedo=mix(albedo,vec3(.91,.96,1.),rect(cell+vec2(0.,size.y+.12),vec2(size.x+.12,.05),aa)*windows);
}
// Balconies, awnings, posts and signs. uv is in metres, or in the sign sheet.
void frontFitting(int kind,vec2 uv,int k,float dusk,out vec3 albedo,out vec3 glow){
 vec4 trim=frontRow(k,1),shop=frontRow(k,3),wood=frontRow(k,4),more=frontRow(k,5);
 float aa=max(.012,length(fwidth(uv))*.4),fine=1.-smoothstep(.03,.2,aa);
 glow=vec3(0.);albedo=mix(wood.rgb,vec3(.5),.12);
 if(kind==64){
  float letter=texture2D(signs,uv).r;
  albedo=mix(shop.rgb*.72,vec3(.96,.91,.78),letter);glow=vec3(1.,.80,.52)*letter*dusk*.8;
 }else if(kind==65){
  float bar=1.-smoothstep(.09,.14,abs(fract(uv.x*7.)-.5));
  float scroll=1.-smoothstep(.02,.045,abs(length(vec2(fract(uv.x*1.75)-.5,(uv.y-.5)*1.75))-.33));
  if(max(bar,scroll)<.5&&uv.y>.05&&fine>.35&&hash(floor(gl_FragCoord.xy))<fine)discard;
  albedo=vec3(.085,.09,.10);
 }else if(kind==66){
  float gap=smoothstep(.40,.46,abs(fract(uv.x*5.5)-.5));
  albedo=boards(wood.rgb*1.15,uv.x*5.5,uv.y,fine)*(1.-.55*gap*fine);
 }else if(kind==68)albedo=mix(wood.rgb,vec3(.8),.35);
 else if(kind==69){
  int c=int(more.w+.5);vec3 cloth=vec3(float(c/65536),float((c/256)%256),float(c%256))/255.;
  albedo=cloth*(1.-.16*step(.5,fract(uv.x*1.6))*fine);
 }else if(kind==70)albedo=vec3(.92,.955,1.);
}`
