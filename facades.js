// One set of house skins for the surveyed town and the piste chalets.
// Everything is computed per pixel from a seed, so variety costs no extra
// textures, meshes or draw calls. Decoration is illustrative.
//
// 0 larch chalet      1 Savoyard: masonry below, timber above
// 2 belle époque      3 granite rubble
// 4 apartment block   5 shops at street level
// 6 mazot or barn     7 contemporary dark timber
export const storey=2.95,bay=3,wallStride=48

// Whole windows only: every wall gets an integer number of bays and storeys.
export const baysIn=w=>w<2.2?0:Math.min(wallStride-1,Math.max(1,Math.round(w/bay)))
export const storeysIn=h=>Math.min(10,Math.max(1,Math.round(h/storey)))

// Weighted choices. Repeated entries are more likely.
const small=[6,6,0,3],tall=[4,4,4,7,4],hall=[4,2,7,1,4],street=[2,5,5,1,2,3,5],village=[0,0,1,1,1,3,7,2]
function choose(area,h,busy,n){
 const list=area<42||h<3?small:h>15?tall:area>850?hall:busy&&h>6.5?street:village
 return list[n%list.length]
}
const scramble=(a,b)=>{let h=Math.imul(a|0,374761393)^Math.imul(b|0,668265263);h=Math.imul(h^h>>>13,1274126177);return (h^h>>>16)>>>0}

// Visit each run of vertices which shares a building seed.
export function eachBuilding(vertices,visit){
 for(let a=0,b=0;a<vertices.length;a=b){
  const seed=vertices[a+5]&255
  for(b=a;b<vertices.length&&(vertices[b+5]&255)===seed;)b+=6
  visit(a,b,seed)
 }
}

// Rewrite the wall coordinates in place, before their only GPU upload. The
// spare style codes carry the skin and storey count:
//  16–95 walls (skin*10+storeys-1), 96–103 roofs, 104–111 fascias.
export function dress(vertices,keep=()=>false){
 const homes=[],tallNear=new Map(),cell=(x,z)=>Math.floor(x/110)*4096+Math.floor(z/110)
 eachBuilding(vertices,(a,b,seed)=>{
  let x=Infinity,z=x,X=-x,Z=-x,H=0
  for(let i=a;i<b;i+=6){
   x=Math.min(x,vertices[i]);X=Math.max(X,vertices[i]);z=Math.min(z,vertices[i+2]);Z=Math.max(Z,vertices[i+2])
   if(vertices[i+5]>>8===0)H=Math.max(H,vertices[i+4])
  }
  const o={a,b,seed,x:(x+X)/8,z:(z+Z)/8,area:(X-x)*(Z-z)/16,h:H/8-.9}
  if(!H||keep(o))return
  homes.push(o)
  if(o.h>8){const k=cell(o.x,o.z);tallNear.set(k,(tallNear.get(k)||0)+1)}
 })
 const last=new Map(),count=Array(8).fill(0)
 for(const {a,b,x,z,area,h} of homes){
  let busy=0
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)busy+=tallNear.get(cell(x+i*110,z+j*110))||0
  // Avoid the same skin next door.
  const plot=Math.floor(x/45)*4096+Math.floor(z/45),n=scramble(Math.round(x*4),Math.round(z*4))
  let skin=choose(area,h,busy>16,n%997)
  for(let k=1;k<4&&skin===last.get(plot);k++)skin=choose(area,h,busy>16,n%997+k)
  last.set(plot,skin);count[skin]++
  const levels=storeysIn(h)
  let wall=0
  for(let i=a;i<b;){
   const code=vertices[i+5],style=code>>8,seed=code&255
   if(style===1||style===2)vertices[i+5]=(style===1?96:104)*256+skin*256+seed
   if(style){i+=6;continue}
   // Two triangles per wall, with u and v on both ends.
   let from=Infinity,to=-from
   for(let k=3;k<36;k+=6){from=Math.min(from,vertices[i+k]);to=Math.max(to,vertices[i+k])}
   const n=baysIn((to-from)/8),start=wall++%8*wallStride
   for(const end=i+36;i<end;i+=6){
    vertices[i+3]=n?Math.round(64*(start+(vertices[i+3]-from)/(to-from)*n)):Math.round(-64-(vertices[i+3]-from)*8/bay)
    vertices[i+4]=Math.round(256*levels*(h-vertices[i+4]/8)/Math.max(h,1.5))
    vertices[i+5]=(16+skin*10+levels-1)*256+seed
   }
  }
 }
 return count
}

export const facadeKit=`
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float rect(vec2 p,vec2 size,float blur){
 vec2 b=abs(p)-size;
 return 1.-smoothstep(-blur,blur,max(b.x,b.y));
}
float softNoise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
vec3 plasterTone(float a){
 vec3 list[8]=vec3[8](vec3(.90,.87,.79),vec3(.89,.76,.54),vec3(.83,.60,.47),vec3(.79,.83,.74),
  vec3(.88,.80,.72),vec3(.70,.77,.82),vec3(.93,.91,.87),vec3(.80,.50,.38));
 return list[int(a*7.99)];
}
vec3 timberTone(float a){
 vec3 list[5]=vec3[5](vec3(.27,.145,.082),vec3(.46,.265,.145),vec3(.60,.375,.215),vec3(.36,.225,.15),vec3(.52,.31,.16));
 return list[int(a*4.99)];
}
vec3 shutterTone(float a){
 vec3 list[7]=vec3[7](vec3(.42,.075,.055),vec3(.075,.235,.17),vec3(.13,.28,.42),vec3(.33,.16,.09),
  vec3(.40,.50,.46),vec3(.86,.84,.78),vec3(.16,.20,.25));
 return list[int(a*6.99)];
}
vec3 boards(vec3 base,float across,float along,float fine){
 float row=floor(across),f=fract(across);
 float tone=.84+.30*hash(vec2(row,floor(along*.23+hash(vec2(row,3.))*4.)));
 return base*mix(.98,tone*(1.-.36*smoothstep(.38,.48,abs(f-.5))),fine);
}
vec3 rubble(vec3 base,vec2 m,float fine){
 vec2 q=m*vec2(1.7,3.1);q.x+=.47*floor(q.y)+.16*sin(m.y*5.);
 vec2 f=abs(fract(q)-.5);
 float joint=max(smoothstep(.40,.48,f.x),smoothstep(.34,.47,f.y));
 return mix(base,base*(.72+.52*hash(floor(q))),max(.25,fine))*(1.-joint*fine)+joint*fine*vec3(.10,.095,.085);
}
// Interior mapping: intersect the sight line with an imaginary room behind
// the glass. Each window gets depth and parallax without any geometry.
vec3 room(vec2 at,vec3 ray,float id,float lamp){
 vec3 rd=vec3(ray.xy,max(.12,ray.z));rd+=vec3(lessThan(abs(rd),vec3(.0001)))*.0002;
 vec3 far=(vec3(sign(rd.xy)*vec2(1.7,1.35),3.6)-vec3(at,0.))/rd;
 float t=min(far.x,min(far.y,far.z));
 vec3 hit=vec3(at,0.)+rd*t;
 vec3 wall=mix(plasterTone(fract(id*7.3)),timberTone(fract(id*3.7))*1.45,step(.55,fract(id*13.1)));
 vec3 c=t==far.y?(rd.y<0.?vec3(.34,.21,.13):vec3(.8,.76,.68)):wall;
 if(t==far.z){
  float picture=rect(hit.xy-vec2(fract(id*19.)*1.6-.8,.2),vec2(.42,.30),.02);
  c=mix(c,shutterTone(fract(id*31.)),picture);
 }
 // One flat card halfway back stands in for the furniture.
 vec2 card=at+rd.xy*(1.7/rd.z);
 float sofa=rect(card-vec2(fract(id*23.)*1.6-.8,-1.05),vec2(.72,.42),.02);
 if(rd.z*t>1.7)c=mix(c,shutterTone(fract(id*43.))*.8,sofa);
 float glowing=exp(-2.1*length(vec2(card.x,card.y-.75)));
 c*=mix(.33,.16,clamp(hit.z/3.6,0.,1.));
 return mix(c,c*vec3(5.4,3.6,1.9)+vec3(1.,.67,.32)*(.20+.75*glowing),lamp);
}
// s: bays and storeys (negative bays on blank walls), y: altitude, ray: along the wall,
// up and into it. Emission is returned separately for the evening light.
void houseWall(vec2 s,float levels,int skin,float k,float d,vec3 ray,float y,float dusk,sampler2D grainMap,out vec3 albedo,out vec3 glow){
 const vec2 P=vec2(${bay.toFixed(2)},${storey.toFixed(2)});
 // Measure along the wall in bays. World coordinates are too coarse here.
 vec2 m=vec2(s.x*P.x,y),span=fwidth(s*P);
 float aa=max(.012,length(span)*.4);
 bool blank=s.x<-.5;
 float side=floor(s.x/${wallStride}.);
 vec2 tile=floor(s),cell=(fract(s)-.5)*P;
 float a=hash(vec2(k,1.7)),b=hash(vec2(k,5.1)),c=hash(vec2(k,9.4)),e=hash(vec2(k,14.2));
 float fine=1.-smoothstep(.025,.19,aa),windows=1.-smoothstep(.43,1.9,aa);
 float up=fract(s.y)*P.y,height=s.y*P.y;
 bool ground=s.y<1.,gable=s.y>levels;
 float dust=texture2D(grainMap,m*vec2(.14,.31)+k*.37).b;
 vec3 wood=timberTone(a),plaster=plasterTone(b)*(.93+.12*dust);
 vec3 stone=mix(vec3(.47,.44,.41),vec3(.60,.55,.48),c);
 vec3 trim=mix(vec3(.86,.82,.74),vec3(.24,.16,.10),step(.5,c)),shutter=shutterTone(e);
 vec2 size=vec2(.58,.72);
 float density=.93,shutters=step(.3,b),deck=0.;int rail=0;
 glow=vec3(0.);
 if(skin==0){
  albedo=boards(wood,m.y*5.,m.x,fine)*(.9+.2*dust);
  if(height<.5+.55*c)albedo=rubble(stone,m,fine);
  deck=.72;
 }else if(skin==1){
  float masonry=1.+floor(b*max(0.,levels-1.5));
  albedo=s.y<masonry?plaster:boards(wood,m.y*4.6,m.x,fine)*(.9+.2*dust);
  if(c>.6&&ground)albedo=rubble(stone,m,fine);
  // The sill beam covers the change of material.
  albedo=mix(albedo,wood*.62,rect(vec2(0.,(s.y-masonry)*P.y),vec2(1.,.13),aa)*fine);
  deck=.66;
 }else if(skin==2){
  albedo=gable&&c>.5?boards(wood,m.x*4.,m.y,fine):plaster;
  float course=rect(vec2(0.,up-.05),vec2(1.,.10),aa)*step(.9,s.y);
  albedo=mix(albedo,vec3(.93,.91,.86),course*windows);
  if(ground)albedo*=1.-.17*fine*smoothstep(.40,.47,abs(fract(m.y*2.1)-.5));
  size=vec2(.50,.92);density=.98;deck=.42;rail=1;trim=vec3(.92,.90,.85);
 }else if(skin==3){
  albedo=gable?boards(wood,m.x*4.2,m.y,fine):rubble(stone,m,fine);
  size=vec2(.46,.58);density=.76;deck=.22;trim=vec3(.74,.70,.64);
 }else if(skin==4){
  albedo=mix(plaster,vec3(.77,.76,.73),.55);
  float strip=step(.62,hash(vec2(tile.x,k)));
  albedo=mix(albedo,boards(wood,m.x*4.,m.y,fine),strip*step(.35,c));
  size=vec2(1.02,.90);density=1.;shutters=0.;deck=.86;rail=2;trim=vec3(.83,.84,.83);
 }else if(skin==5){
  albedo=c>.62?boards(wood,m.y*4.6,m.x,fine):plaster;
  size=vec2(.52,.84);density=.98;deck=.45;rail=c>.62?0:1;
 }else if(skin==6){
  // Old larch silvers on the weather side.
  vec3 silver=mix(vec3(.45,.40,.35),vec3(.27,.175,.12),smoothstep(.15,.8,softNoise(m*vec2(.5,.28))+a-.5));
  albedo=boards(silver,m.x*3.7,m.y,fine);
  if(height<.55)albedo=rubble(stone,m,fine);
  size=vec2(.33,.32);density=.36;shutters=step(.5,b);
 }else{
  vec3 dark=mix(vec3(.10,.095,.09),vec3(.50,.36,.23),step(.6,a));
  albedo=ground&&b>.35?vec3(.62,.61,.59)*(.93+.12*dust):boards(dark,m.x*6.,m.y,fine);
  size=vec2(1.12,1.12);density=.86;shutters=0.;deck=.5;rail=3;trim=vec3(.075,.08,.085);
 }
 // Meltwater streaks and splashes break up plain render.
 if(d<900.)albedo*=1.-.17*smoothstep(.52,.86,softNoise(vec2(m.x*2.6,m.y*.28)+k))*fine-.14*(1.-smoothstep(.0,.9,height));

 float id=hash(tile*vec2(1.,1.31)+k*.73+.5);
 bool shop=skin==5&&ground,terrace=deck>hash(vec2(side+.4,k))&&s.y>=1.&&!gable&&!blank;
 float open=(blank||gable||s.y<0.)?0.:step(id,density)*windows;
 bool door=ground&&!shop&&hash(tile+k*1.9)>(skin==6?.62:.79);
 if(windows>0.&&!blank&&s.y>=0.&&!gable){
  if(shop){
   vec3 brand=shutterTone(hash(vec2(floor(tile.x/2.),k+2.)));
   vec2 q=cell+vec2(0.,.33);
   float pane=rect(q,vec2(1.32,.98),aa);
   albedo=mix(albedo,brand*.72,rect(cell+vec2(0.,.1),vec2(1.5,1.38),aa)*windows);
   vec3 inside=d<240.?room(q*vec2(1.,.9),ray,id,.42+.58*dusk):vec3(.34,.28,.21);
   float bright=.35+.65*dusk;
   glow+=inside*bright*pane*windows*.55;
   albedo=mix(albedo,inside*.45+vec3(.05,.075,.10),pane*windows);
   albedo=mix(albedo,brand*.5,rect(vec2(abs(q.x)-.44,q.y),vec2(.028,.98),aa)*windows);
   // Striped awning, with its shadow over the top of the display.
   float stripe=step(.5,fract(m.x*1.7));
   float awning=rect(cell-vec2(0.,.80),vec2(1.47,.21),aa);
   albedo=mix(albedo,albedo*.55,rect(cell-vec2(0.,.50),vec2(1.47,.13),aa)*windows);
   albedo=mix(albedo,mix(vec3(.90,.88,.82),brand,mix(.5,stripe,fine)),awning*windows);
   float letters=step(.42,hash(floor(vec2(m.x*7.,0.))+k))*rect(vec2(cell.x,cell.y-1.20),vec2(.92,.085),aa);
   albedo=mix(albedo,vec3(.95,.90,.76),letters*fine);glow+=vec3(1.,.72,.38)*letters*fine*dusk;
  }else if(door){
   bool garage=(skin==4||skin==7||skin==0)&&hash(tile+k*3.1)>.55;
   vec2 half_=garage?vec2(1.18,1.08):skin==6?vec2(.85,1.05):vec2(.50,1.06),q=cell+vec2(0.,P.y*.5-half_.y-.02);
   vec3 leaf=garage?boards(mix(vec3(.72),wood,step(.5,e)),m.y*3.,m.x,fine):boards(mix(wood*.8,shutter,step(.45,c)),m.x*6.,m.y,fine);
   albedo=mix(albedo,trim*.85,rect(q,half_+.09,aa)*windows);
   albedo=mix(albedo,leaf,rect(q,half_,aa)*windows);
   if(!garage){
    float light=rect(q-vec2(0.,half_.y*.55),vec2(half_.x*.55,.20),aa)*windows;
    albedo=mix(albedo,vec3(.13,.18,.22),light);glow+=vec3(1.,.63,.27)*light*dusk;
   }
  }else if(open>0.){
   bool closed=shutters>0.&&hash(tile+k*2.3+7.)>.88;
   float hole=rect(cell,size,aa);
   // The glass sits 16 cm behind the wall. Shift it against the sight line
   // and show the reveal along the near edges.
   float depth=.16*(1.-smoothstep(90.,230.,d));
   vec2 q=cell+ray.xy/max(ray.z,.3)*depth;
   float pane=min(hole,rect(q,size-.055,aa));
   float lit=dusk*step(.42,hash(tile*1.7+k+3.));
   vec3 view=vec3(.10,.155,.20)+vec3(.13,.17,.20)*id;
   vec3 lamp=vec3(1.,.65,.27);
   if(d<240.){
    float near=1.-smoothstep(150.,240.,d);
    vec3 inside=room(q,ray,id,lit);
    float curtain=smoothstep(size.x*(.35+.6*fract(id*17.)),size.x*(.35+.6*fract(id*17.))+.05,abs(q.x))*step(.35,fract(id*29.));
    vec3 cloth=mix(vec3(.74,.70,.63),shutter,.35*step(.6,fract(id*37.)))*(.62+.14*sin(q.x*46.));
    inside=mix(inside,cloth*mix(vec3(.55),vec3(1.05,.72,.42),lit),curtain);
    // Sky in the pane hides the room at glancing angles.
    float sheen=.20+.75*pow(1.-clamp(ray.z,0.,1.),3.);
    vec3 sky=mix(vec3(.42,.56,.70),vec3(.62,.46,.50),dusk)*(.75+.25*smoothstep(-.7,.7,q.y));
    view=mix(view,mix(inside,sky,sheen),near);
    lamp=mix(lamp,inside*1.15,near);
   }
   albedo=mix(albedo,trim,rect(cell,size+.10,aa)*open);
   albedo=mix(albedo,trim*.48,hole*open);
   if(closed)albedo=mix(albedo,boards(shutter,m.x*8.,m.y,fine),hole*open);
   else{
    albedo=mix(albedo,mix(view,lamp*.35,lit),pane*open);
    glow+=lamp*lit*pane*open;
    float bars=rect(q,vec2(.028,size.y),aa);
    if(skin<=3||skin==6)bars=max(bars,rect(vec2(q.x,abs(q.y)-size.y*.33),vec2(size.x,.020),aa));
    albedo=mix(albedo,trim*.82,bars*hole*open);glow*=1.-bars*hole;
    if(shutters>0.){
     vec2 leaf=vec2(abs(cell.x)-size.x-.32,cell.y);
     vec3 finish=shutter*(.88+.2*smoothstep(.2,.5,abs(fract(m.y*9.)-.5))*fine);
     // A small diamond is cut through the timber shutters.
     if(skin<2)finish=mix(finish,shutter*.28,(1.-smoothstep(.055,.075,abs(leaf.x)+abs(leaf.y-size.y*.55)))*fine);
     albedo=mix(albedo,finish,rect(leaf,vec2(.20,size.y+.04),aa)*open);
    }
   }
   albedo=mix(albedo,vec3(.91,.96,1.),rect(cell+vec2(0.,size.y+.10),vec2(size.x+.14,.055),aa)*open*(terrace?0.:1.));
  }
  // Balconies cross the lower part of a storey and shade the one below.
  float below=hash(vec2(side+.4,k))<deck&&s.y<levels-1.?smoothstep(P.y-.95,P.y-.1,up):0.;
  if(!shop)albedo*=1.-.42*below*windows;
  if(terrace){
   float front=1.-smoothstep(1.02-aa,1.02+aa,up),slab=1.-smoothstep(.17-aa,.17+aa,up);
   vec3 tone=wood*.86;float solid=1.;
   if(rail==0){
    float gap=smoothstep(.36,.44,abs(fract(m.x*5.2)-.5));
    solid=mix(.86,1.-.8*gap,fine);
    solid=mix(solid,1.,smoothstep(.86,.90,up));
   }else if(rail==1){
    float bar=1.-smoothstep(.07,.15,abs(fract(m.x*7.)-.5));
    solid=max(mix(.28,bar,fine),smoothstep(.93,.96,up));tone=vec3(.09,.10,.11);
   }else if(rail==2)tone=c>.62?boards(wood,m.y*6.,m.x,fine):mix(vec3(.80,.79,.75),shutter,step(.42,e)*.75);
   else{solid=mix(.42,1.,smoothstep(.95,.98,up));tone=vec3(.42,.55,.60);}
   // The wall behind the railing is in deep shade.
   if(rail<2)albedo=mix(albedo,wood*.34,front*(rail==0?.85:.35)*windows);
   albedo=mix(albedo,tone,front*solid*windows);glow*=1.-front*solid;
   albedo=mix(albedo,rail==2?vec3(.72,.71,.68):tone*.7,slab*windows);
   // Snow lies along the handrail.
   albedo=mix(albedo,vec3(.92,.96,1.),rect(vec2(0.,up-1.05),vec2(1.,.045),aa)*windows);
  }
 }
 // Some houses hang a string of bulbs below the eaves. Fade it to a faint
 // line once the individual bulbs are smaller than a pixel.
 if(dusk>.01&&skin!=4&&skin!=7&&hash(vec2(k,21.))>.56){
  vec2 q=vec2((fract(m.x*1.7)-.5)/1.7,(levels-s.y)*P.y-.42-.07*cos(m.x*2.1));
  float bulb=1.-smoothstep(.035,.05+aa,length(q));
  float line=rect(vec2(0.,q.y),vec2(1.,.05),aa);
  glow+=vec3(1.,.68,.30)*mix(.20*line,1.5*bulb,fine)*dusk*windows;
 }
 float under=(levels-s.y)*P.y;
 albedo*=mix(.63,1.,smoothstep(.02,.85,abs(under)+(gable?.45:0.)));
}
// q: metres from the middle of the house. The sunny side and steep metal
// shed more of their snow, in slabs which slide towards the eaves.
void houseRoof(vec2 q,vec3 n,int skin,float k,float d,float dusk,sampler2D grainMap,out vec3 albedo,out vec3 glow){
 float powder=texture2D(grainMap,q/11.).b;
 albedo=vec3(.943,.97,1.)*(.96+powder*.064);glow=vec3(0.);
 float steep=length(n.xz);
 if(steep<.10||d>2400.)return;
 vec2 g=n.xz/steep,m=vec2(dot(q,vec2(-g.y,g.x)),dot(q,g));
 float aa=max(.012,length(fwidth(m))*.4),fine=1.-smoothstep(.03,.2,aa),seen=1.-smoothstep(1500.,2400.,d);
 float a=hash(vec2(k,31.)),b=hash(vec2(k,37.)),c=hash(vec2(k,41.)),south=max(0.,g.y);
 bool metal=skin==7||skin==4||a>.66;
 vec3 slate=mix(vec3(.23,.25,.28),vec3(.37,.34,.31),c),sheet=c<.3?vec3(.33,.13,.09):c<.55?vec3(.16,.23,.20):c<.8?vec3(.25,.20,.17):vec3(.35,.38,.40);
 vec3 cover;
 if(metal)cover=sheet*(1.-.4*fine*smoothstep(.42,.48,abs(fract(m.x*1.9)-.5)));
 else{
  vec2 t=m*vec2(2.6,3.4);t.x+=.5*mod(floor(t.y),2.);
  cover=slate*mix(1.,.76+.45*hash(floor(t))-.35*smoothstep(.40,.48,abs(fract(t.y)-.5)),fine);
 }
 vec2 slide=metal?vec2(.42,.13):vec2(.24,.21);
 // Snow holds longest near the ridge and breaks away in ragged edges.
 float drift=.46*softNoise(m*slide*.8+k*3.)+.28*softNoise(m*slide*3.1+k)+.16*softNoise(m*vec2(2.7,1.3)+k*5.)+.10*softNoise(m*7.1);
 drift+=.05-.012*clamp(m.y,-6.,6.);
 float bare=clamp(b*.33+.26*south+.35*max(0.,steep-.42)-.02,0.,.62);
 float cleared=(1.-smoothstep(bare-.025,bare+.035,drift))*step(.05,bare);
 // The slab has a bluish broken edge.
 albedo=mix(albedo,vec3(.70,.80,.91),(1.-smoothstep(bare+.02,bare+.075,drift))*step(.05,bare)*.55*seen);
 albedo=mix(albedo,cover,cleared*.93*seen);
 if(skin==6)return;
 if(skin!=3&&hash(vec2(k,53.))>.86&&g.y>.25){
  vec2 p=m-vec2(0.,1.9),f=(fract(p/vec2(1.05,1.65)+.5)-.5)*vec2(1.05,1.65);
  float field=rect(p,vec2(2.62,1.65),aa);
  vec3 cells=mix(vec3(.55,.60,.65),vec3(.035,.065,.14),rect(f,vec2(.49,.79),aa));
  albedo=mix(albedo,mix(vec3(.09,.12,.19),cells,fine),field*seen);
 }else if(hash(vec2(k,59.))>.52){
  vec2 p=vec2((fract(m.x/3.7+.5)-.5)*3.7,m.y-2.);
  float slot=step(.38,hash(vec2(floor(m.x/3.7+.5),k)));
  float frame=rect(p,vec2(.47,.66),aa)*slot*seen,pane=rect(p,vec2(.37,.55),aa)*slot*seen;
  albedo=mix(mix(albedo,vec3(.17,.17,.18),frame),vec3(.21,.31,.40),pane);
  glow+=vec3(1.,.65,.29)*pane*dusk*step(.4,c);
 }
}`
