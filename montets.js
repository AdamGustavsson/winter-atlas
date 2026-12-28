// The rebuilt Grands Montets: glazed lattice halls, their timber blocks, the
// launching ramp, see-through cabins and skiers. Metres, measured from the rope.
// Proportions follow the architects' published views; details are estimates.
import {passingSkier} from './pisteModels.js'
import {passenger} from './carriers.js'
const frame=0xdde4e8,steel=0x74848f,dark=0x17242d,rubber=0x12202b,concrete=0x9b9b97,
 white=0xeef3f6,ply=0xcda87a,oak=0xb98f62,warm=0xe8b872,snow=0xf6faff,yellow=0xf2b21b,pane=0x8fb3c4
const planks=[0x969594,0xa3a2a0,0x898887,0x9d9c9a,0x918f8d]
const signs=[-1,1],M=3.3
// A cube of 3.3 m modules with crossed ties, like the pyrite crystals it is named for.
function crystal(R,clear,fine,x0,y0,z0,nx,ny,nz,open=()=>false){
 const {block:b,rod:r}=R,X=nx*M,Y=ny*M,Z=nz*M
 const faces=[
  [nx,(i,y,o)=>[x0+i*M,y,z0+Z+o]],[nx,(i,y,o)=>[x0+i*M,y,z0-o]],
  [nz,(i,y,o)=>[x0-o,y,z0+i*M]],[nz,(i,y,o)=>[x0+X+o,y,z0+i*M]]]
 faces.forEach(([n,at],f)=>{
  const across=f<2
  for(let i=0;i<n;i++)for(let j=0;j<ny;j++){
   if(open(f,i,j))continue
   const y=y0+j*M,m=at(i+.5,y+M/2,.13)
   if(clear){b(pane,...m,across?M-.09:.03,M-.09,across?.03:M-.09,null,1);continue}
   if(!fine)continue
   r(frame,at(i,y,0),at(i+1,y+M,0),.052);r(frame,at(i+1,y,0),at(i,y+M,0),.052)
   b(steel,...at(i+.5,y+M/2,0),.19,.19,.19)
   // Short brackets carry the glass outside the frame.
   if(j%2)b(steel,...at(i,y,.07),.09,.09,.16)
  }
  if(clear)return
  for(let j=0;j<=ny;j++)for(let i=0;i<n;i++){
   if(open(f,i,j)&&(j===0||open(f,i,j-1)))continue
   b(frame,...at(i+.5,y0+j*M,0),across?M:.17,.17,across?.17:M)
  }
  for(let i=0;i<=n;i++)for(let j=0;j<ny;j++){
   if(open(f,i,j)&&open(f,i-1,j))continue
   b(frame,...at(i,y0+(j+.5)*M,0),.2,M,.2)
  }
 })
 if(clear)return
 // Timber ceiling on a space frame, then a thin white roof edge.
 const cx=x0+X/2,cz=z0+Z/2,top=y0+Y
 b(ply,cx,top+.16,cz,X+.3,.14,Z+.3);b(white,cx,top+.33,cz,X+.56,.2,Z+.56)
 b(snow,cx,top+.53,cz,X-.2,.24,Z-.2)
 for(let i=1;i<nx;i++)b(frame,x0+i*M,top-.1,cz,.15,.2,Z)
 if(!fine)return
 for(let k=1;k<nz;k++){
  b(frame,cx,top-.1,z0+k*M,X,.17,.13);b(frame,cx,top-1.55,z0+k*M,X,.12,.12)
  for(let i=0;i<nx;i++)r(frame,[x0+i*M,top-(i%2?.1:1.55),z0+k*M],[x0+(i+1)*M,top-(i%2?1.55:.1),z0+k*M],.085)
 }
}
// Weathered boards in courses, a slim parapet and settled snow.
function topos(R,fine,x0,x1,y0,y1,z0,z1,windows=[]){
 const {block:b,roundBox:soft}=R,w=x1-x0,d=z1-z0,cx=(x0+x1)/2,cz=(z0+z1)/2,H=y1-y0
 const n=fine?Math.round(H/.62):1
 for(let k=0;k<n;k++){
  const t=.045*((k*7)%3)
  b(planks[(k*3+n)%5],cx,y0+(k+.5)*H/n,cz,w-t,H/n-(fine?.025:0),d-t)
 }
 if(fine)b(0x6b625a,cx,y0+H/2,cz,w-.16,H-.05,d-.16)
 b(0x8b8177,cx,y1+.09,cz,w+.12,.2,d+.12)
 soft(snow,cx,y1+.26,cz,w-.5,.44,d-.5,.19)
 for(const [f,a,e,y,h] of windows){
  const front=f==='+z'||f==='-z',s=f[0]==='+'?1:-1,L=e-a,m=(a+e)/2
  const p=(u,o)=>front?[u,y+h/2,(s>0?z1:z0)+s*o]:[(s>0?x1:x0)+s*o,y+h/2,u]
  const size=(l,t,q)=>front?[l,q,t]:[t,q,l]
  // Lit rooms behind glass: one warm, half-reflecting pane, so nothing z-fights.
  b(warm,...p(m,0),...size(L,.1,h),null,.3)
  for(let k=0;k<=Math.round(L/1.65);k++)b(oak,...p(a+k*L/Math.round(L/1.65),.07),...size(.11,.17,h))
  const q=p(m,.12);q[1]=y+h+.08;b(oak,...q,...size(L+.3,.32,.16))
 }
}
function rail(R,x0,z0,x1,z1,y,clear){
 const {block:b,rod:r}=R,L=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(L/1.8))
 if(clear)return
 r(frame,[x0,y+1.08,z0],[x1,y+1.08,z1],.06);r(frame,[x0,y+.55,z0],[x1,y+.55,z1],.035)
 for(let k=0;k<=n;k++)b(frame,x0+(x1-x0)*k/n,y+.54,z0+(z1-z0)*k/n,.05,1.08,.05)
}
// Turnaround beam, drive wheel and the platform edge inside a 3S hall.
function machinery(R,fine,deck,z0,z1,half){
 const {block:b,tube:t}=R,cz=(z0+z1)/2,L=z1-z0
 for(const s of signs){
  b(steel,s*half,.42,cz,.5,.44,L);b(yellow,s*half,.72,cz,.74,.13,L)
  if(fine)for(let z=z0+1;z<z1;z+=1.1)t(rubber,s*half,.2,z,.42,.14,.42,[0,0,Math.PI/2])
  for(let z=z0+2.2;z<z1;z+=5.5)b(frame,s*(half-2.27),(deck+.4)/2+.2,z,.3,.8-deck,.34)
 }
 t(yellow,0,.35,z0+1.5,half*1.9,.34,half*1.9);t(steel,0,.36,z0+1.5,half*1.62,.38,half*1.62)
 b(steel,0,1.15,z0+3,2.1,1.1,3.4)
}
function lognan(R,clear,fine){
 const {block:b,rod:r}=R,deck=-5.4,base=-12.1
 // Rope tunnel through the uphill face, from the deck to well above the grips.
 crystal(R,clear,fine,-4*M,base,8,8,7,8,(f,i,j)=>f===0&&i>1&&i<6&&j>1&&j<6||f===1&&j<5)
 if(clear)return
 b(concrete,0,base-3.6,10.8,27.4,7.4,49.4)
 b(concrete,0,deck-.2,10.5,18,.4,47)
 for(const s of signs){
  for(let z=11;z<34;z+=6.6)b(concrete,s*7.6,(base+deck)/2,z,.7,deck-base,.7)
  if(fine)rail(R,s*8.9,8.5,s*8.9,33.6,deck)
 }
 machinery(R,fine,deck,-4,33,4.7)
 // Back hall, then three stepped volumes along the edge of the plateau.
 // The boarding tracks remain open through the back hall.
 topos(R,fine,-15,12.5,-20,4.4,-14,-4.2,[['-z',-9,8,-4.6,3.1]])
 for(const s of signs)b(concrete,s*10,-6,1.9,5.6,19,12.2)
 b(dark,0,2.52,1.9,15,2.5,12.2)
 // Recess the service wing beside the Lognan gondola return loop.
 topos(R,fine,-67,-27,-20,-4.1,-26,-3,[['+z',-61,-46,-9.3,2.9],['+z',-41,-29,-9.3,2.9],['-x',-22,-9,-9,3]])
 topos(R,fine,-27,-13.4,-20,-4.1,-10,-3,[])
 topos(R,fine,-60,-27,-4.1,.2,-24,-5,[['+z',-55,-37,-3.6,2.5],['+z',-34,-29,-3.6,2.5]])
 topos(R,fine,-50,-29,.2,4.8,-21.5,-6.8,[['+z',-46,-35,.9,2.6],['-z',-46,-33,.9,2.6]])
 // Sun terrace, broad steps and ski racks.
 b(concrete,-39,-11.5,1.6,54,4,9.4);b(oak,-39,-9.44,1.6,53.6,.12,9.2)
 if(fine){
  rail(R,-66,6.2,-45,6.2,-9.4);rail(R,-37,6.2,-14,6.2,-9.4)
  for(let k=0;k<4;k++)b(concrete,-41,-9.7-k*.24,6.9+k*.42,7.8,.24,.5)
  for(let k=0;k<6;k++){
   const x=-63+k*4.1+(k>3?14:0)
   b(oak,x,-8.62,3.4,1.9,.09,.85);for(const s of signs)b(oak,x,-8.95,3.4+s*.83,1.9,.07,.3)
   for(const s of signs)b(steel,x+s*.7,-9.02,3.4,.07,.8,1.5)
  }
  for(let k=0;k<2;k++){
   const x=-59+k*36;b(oak,x,-8.5,5.5,5,.1,.12)
   for(let i=0;i<13;i++)b([0xd2453a,0x2d7fc1,0xf0c23b,0x222f3b,0xe9eef2][(i*3+k)%5],x-2.4+i*.4,-8.5,5.4,.1,1.75,.05,[.12,0,0])
  }
 }
 // Curved launching ramp on raking props.
 const curve=z=>Math.max(0,z-34)*.4
 let last
 for(let k=0;k<=9;k++){
  const z=33+k*2.4,y=curve(z)+.52
  if(last)for(const s of signs){
   r(frame,[s*7.4,last[0],last[1]],[s*7.4,y,z],.95);r(steel,[s*7.4,last[0]+.62,last[1]],[s*7.4,y+.62,z],.4)
   if(k%2)r(frame,[-7.4,y+.6,z],[7.4,y+.6,z],.3)
  }
  last=[y,z]
 }
 for(const s of signs)for(const [z,lean] of [[40,6],[50,8]]){
  for(const d of signs)r(frame,[s*7.4,curve(z)+.52,z],[s*7.4+d*1.04,-16,z-lean],.46)
  b(concrete,s*7.4,-12.4,z-lean*.62,4.4,4,2.4)
  if(fine)for(let k=1;k<4;k++)r(frame,[s*7.4-1.04*k/4,curve(z)+.52-k*4,z-lean*k/4],[s*7.4+1.04*k/4,curve(z)+.52-k*4,z-lean*k/4],.16)
 }
}
function summit(R,clear,fine){
 const {block:b,rod:r}=R,deck=-5.4,base=-15.4
 crystal(R,clear,fine,-3*M,base,-3*M,6,6,6,(f,i,j)=>f===0&&i>0&&i<5&&j>2||f===1&&i>1&&i<4&&j===3)
 if(clear)return
 b(concrete,0,base-2.4,0,20.4,4.9,20.4)
 for(const s of signs)for(const z of [-6,1.5,9])b(concrete,s*8.4,base-6,z,2.1,13,2.1)
 b(concrete,0,deck-.2,-.6,18.8,.4,18)
 machinery(R,fine,deck,-7.4,9.4,4.7)
 // The visitor gallery, and the gallery portal that leads under the ridge.
 b(0x8f938f,0,deck+3.3,-7.5,18.8,.22,4.2)
 b(concrete,0,deck+1.6,-11.6,5.4,4.1,4.6);b(dark,0,deck+1.35,-9.2,3.2,2.9,.3)
 topos(R,fine,-15.4,-10.1,base-2,deck+4.2,-8.6,6.4,[['+z',-14.7,-10.9,deck+.8,2.3],['-x',-6,4,deck+.8,2.3]])
 if(fine){
  rail(R,-9.2,-5.4,9.2,-5.4,deck+3.4)
  for(const s of signs)rail(R,s*8.9,-7,s*8.9,9.4,deck)
  for(let k=0;k<9;k++)b(steel,7.4,deck+.37*(k+.5),-3.4-k*.33,1.6,.09,.35)
 }
 for(const s of signs)r(steel,[s*8.4,base-1,9.4],[s*8.4,base-10,3],.5)
}
// Barrel roof over a hall: arched slab, end walls and glazing below the eaves.
function vault(R,fine,{w,rise,y0,wall,z0,z1,skin,edge,ribs}){
 const {block:b,prism}=R,L=z1-z0,N=16,arc=(o,k)=>{
  const u=k/N*2-1;return [u*(w/2+o),wall+rise*(1-u*u)+o*.6]
 }
 const top=[...Array(N+1).keys()].map(k=>arc(0,k))
 prism(skin,[[-w/2,wall],[w/2,wall],...top.slice().reverse()],z0+.25,L-.5)
 b(skin,0,(y0+wall)/2,(z0+z1)/2,w-.1,wall-y0,L-.5)
 prism(edge,[...top.map((p,k)=>arc(.5,k)),...top.slice().reverse()],z0-.5,L+1)
 prism(snow,[...top.slice(3,-3).map((p,k)=>{const q=arc(.5,k+3);return [q[0],q[1]+.3*Math.sin(Math.PI*k/(N-6))+.04]}),...top.slice(3,-3).map((p,k)=>arc(.48,k+3)).reverse()],z0-.2,L+.4)
 for(const s of signs){
  b(pane,s*(w/2-.02),wall-1.6,(z0+z1)/2,.1,2.1,L-1.6,null,.8)
  if(fine)for(let z=z0+1;z<z1;z+=2)b(edge,s*(w/2+.03),wall-1.6,z,.12,2.3,.1)
  if(fine&&ribs)for(let x=-w/2+.4;x<w/2;x+=.55)b(ribs,x,(y0+wall+rise*(1-(2*x/w)**2))/2,s>0?z1-.2:z0+.2,.05,wall+rise*(1-(2*x/w)**2)-y0,.05)
 }
}
// Shared running gear, deck and wheels under any gondola hood.
function platform(R,fine,deck,back,front){
 const {block:b,tube:t}=R,L=front-back,cz=(front+back)/2
 // Two open throats for the arriving and departing gondolas. Carry
 // the slab on the centre pier and side galleries past the setback.
 const edge=1.6
 function slab(x,w,start,z){
  const mid=(start+z)*.5
  b(concrete,x,deck-3.1,mid,w,6.1,z-start)
  b(0xb9bdbc,x,deck,mid,w+.04,.12,z-start)
 }
 slab(0,12,back,edge)
 slab(0,2.7,edge,front)
 for(const s of signs){
  slab(s*5.36,1.28,edge,front)
  b(steel,s*3.05,deck-.04,edge-.16,3.38,.16,.29)
  b(yellow,s*4.82,deck+.08,(edge+front)/2,.12,.03,front-edge)
 }
 for(const z of [-6.15,front-3.4]){b(0xa9adad,0,deck/2,z,1.5,-deck,1.2);b(steel,0,-.08,z,6.7,.42,.8)}
 t(steel,0,-.32,front-3.4,5.7,.2,5.7);t(yellow,0,-.31,front-3.4,5.1,.23,5.1)
 if(fine)for(const s of signs){
  for(let z=back+1.2;z<front-1;z+=.62)t(rubber,s*3.05,.1,z,.46,.13,.46,[0,0,Math.PI/2])
  b(steel,s*3.05,-.08,cz,.16,.12,L-1)
  rail(R,s*5.8,back+.4,s*5.8,front-.6,deck);b(yellow,s*4.82,deck+.08,(back+1+edge)/2,.12,.03,edge-back-1)
  b(0x243642,s*5.2,deck+.55,back+4.4,.5,1.1,1.5)
 }
}
// The new terminals: a dark tray, a ribbon of glass above it and a small crystal.
function terminal(R,clear,fine,top){
 const {block:b,hexa}=R,deck=-4.03
 if(top)crystal(R,clear,fine,-2.5*M,deck,-5*M,5,4,5,(f,i,j)=>f===0&&j<3&&i>0&&i<4||f===1&&j<2)
 else crystal(R,clear,fine,-3.5*M,deck-.2,-47.6,7,4,7,(f,i,j)=>f===0&&j<2&&i>1&&i<5)
 if(clear){
  for(const s of signs)b(pane,s*4.72,1.9,-4,.05,1.35,16.4,null,1)
  b(pane,0,1.9,4.2,9.4,1.35,.05,null,1);return
 }
 platform(R,fine,deck,-14.3,5.2)
 const ink=0x343c43
 hexa(ink,[[-5,1.2,6],[-3.9,.12,4.6],[3.9,.12,4.6],[5,1.2,6],[-5,1.2,-13.6],[-3.9,.12,-13.6],[3.9,.12,-13.6],[5,1.2,-13.6]].map(p=>p))
 b(0x20272d,0,1.26,-3.8,10.1,.12,19.7);b(ink,0,2.68,-4.2,10.2,.2,18.4)
 b(snow,0,2.88,-4.4,9.5,.24,17.4)
 for(const s of signs)for(let z=-12.3;z<4.6;z+=2.05)b(frame,s*4.66,1.92,z,.08,1.36,.09)
 b(steel,0,1.7,-4,2.4,.7,14)
 if(!top){
  topos(R,fine,-20,-8,deck-3,deck+4.3,-44,-15.5,[['+z',-18,-10,deck+.6,2.6],['-x',-41,-20,deck+.7,2.4]])
  topos(R,fine,-17.5,-11.6,deck+4.3,deck+7.8,-41,-24,[['-x',-39,-27,deck+5,2]])
  b(concrete,0,deck-1.6,-36,24.4,3,24.4)
  if(fine)for(let k=0;k<5;k++)b(frame,-6+k*3,deck+.55,-20,.12,1.1,1.6)
  // Spare cabins on the storage rails.
  for(let i=0;i<4;i++)for(let k=0;k<5;k++){
   const x=-4.6+i*4,z=-44.6+k*3.1
   if(!k)b(yellow,x,deck+3.45,-38.4,.2,.24,16)
   b(steel,x,deck+2.95,z,.1,.9,.1)
   b(white,x,deck+.5,z,2.1,.62,2.1);b(dark,x,deck+1.45,z,2.06,1.3,2.06,null,1);b(white,x,deck+2.25,z,2.1,.32,2.1)
  }
 }
}
// Bochard, after photographs: flared, ribbed taupe hood and a white vaulted hall.
function bochard(R,fine,top){
 const {block:b,rod:r,hexa}=R,deck=-4.03,taupe=0x8b847b
 platform(R,fine,deck,-13.5,5.6)
 const near=[[-4.3,.15,6.6],[4.3,.15,6.6],[2.6,1.5,5.2],[-2.6,1.5,5.2]],far=[[-6.6,-.5,-12],[6.6,-.5,-12],[3.6,4.1,-12],[-3.6,4.1,-12]]
 hexa(taupe,[...near,...far])
 const mix=(a,c,t)=>a.map((v,i)=>v+(c[i]-v)*t)
 for(let k=0;k<=(fine?26:9);k++){
  const t=k/(fine?26:9)
  for(const [lo,hi,s] of [[0,3,-1],[1,2,1]]){
   const a=mix(near[lo],far[lo],t),c=mix(near[hi],far[hi],t);r(0x6f6961,[a[0]+s*.05,a[1],a[2]],[c[0]+s*.05,c[1]+.05,c[2]],.13)
  }
 }
 r(0x5f5a53,[-6.65,-.5,-12],[-4.35,.15,6.6],.3);r(0x5f5a53,[6.65,-.5,-12],[4.35,.15,6.6],.3)
 hexa(snow,[[-2.5,1.52,5],[2.5,1.52,5],[2.3,1.72,4.8],[-2.3,1.72,4.8],[-3.5,4.12,-11.8],[3.5,4.12,-11.8],[3.2,4.42,-11.8],[-3.2,4.42,-11.8]])
 vault(R,fine,{w:15.4,rise:3.3,y0:deck-3,wall:1.4,z0:-27,z1:-12,skin:0xe6e8e6,edge:0x7b746b,ribs:0xc8cccb})
 b(concrete,0,deck-3.4,-19.5,15.8,5,15.4)
 if(top){
  for(let i=0;i<12;i++)b(i%2?oak:0x906346,0,deck+.11+i*.444,-11.946,15.261,.421,.112)
  b(dark,0,1.094,-11.768,8.23,.957,.221)
  R.transfer('bochardTop',0,1.124,-11.639,7.944,.866)
 }
 b(dark,0,deck+1.7,-11.95,7.4,3.4,.1);badge(R,4.9,1.9,-11.72,.95)
 for(const s of signs)b(0x4d5a62,s*6.1,-1.4,-11.95,2.4,1.9,.08,null,.8)
}
// Plan Joran: a long dark hood with faceted ends beside a grey vaulted hall.
function joran(R,fine,base){
 const {block:b,hexa,rod:r}=R,deck=-4.03,ink=0x3a4148
 platform(R,fine,deck,-14.6,5.4)
 const section=(w,z,q)=>[[-w,.1+q,z],[w,.1+q,z],[w,2.6-q,z],[-w,2.6-q,z]]
 const body=[section(3.1,7,.45),section(5,4.4,0),section(5,-13.4,0),section(3.2,-16,.5)]
 for(let k=0;k<3;k++)hexa(ink,[...body[k],...body[k+1]])
 hexa(0x2c3238,[[-5,2.58,4.4],[5,2.58,4.4],[3.3,3.7,3.2],[-3.3,3.7,3.2],[-5,2.58,-13.4],[5,2.58,-13.4],[3.3,3.7,-12.2],[-3.3,3.7,-12.2]])
 b(snow,0,3.78,-4.5,6.3,.22,15)
 for(const s of signs){
  b(0x9fb3bd,s*5.02,1.35,-4.5,.06,.8,17.4,null,.8)
  if(fine)for(let z=-12.6;z<4;z+=1.45)b(dark,s*5.05,1.35,z,.05,.9,.07)
  r(0x252b30,[s*5,2.6,4.4],[s*5,2.6,-13.4],.12)
 }
 badge(R,0,1.35,7.06,.62)
 if(base){
  // La gare de Plan Joran. Glazed, gently arched hall beside the canopy.
  const x=-12.37
  b(concrete,x,deck-2.389,-6.8,14.25,4.821,15.224)
  b(0x354651,x,deck+2.831,-6.8,14.075,5.668,15.15,null,1)
  for(let j=-8;j<=8;j++){
   const u=j/8,h=1.41+1.179*(1-u*u),X=x+u*6.67
   b(0x2b414f,X,1.8+h/2,-6.8,.85,h,15.151,null,1)
   b(steel,X,1.922+h,-6.81,.914,.32,15.78,[0,0,-.335*u])
   b(snow,X,2.166+h,-6.81,.921,.217,15.816,[0,0,-.335*u])
   if(fine)b(frame,X,(1.8+h+deck)/2,.811,.073,1.8+h-deck,.134)
  }
  b(steel,x,-.036,.947,14.283,1.146,.421)
  R.transfer('joranBase',x,-.03,1.175,8.75,.953)
  for(const s of signs)b(steel,x,1.17+s*.542,.803,14.151,.081,.099)
 }
 vault(R,fine,{w:11,rise:2.1,y0:deck-3,wall:-.3,z0:-30,z1:-17,skin:0x7f878b,edge:0x4b535a})
 b(concrete,0,deck-3.4,-23.5,11.4,5,13.4)
}
// A plain round sign with a blue peak, facing +z.
function badge({tube:t,prism},x,y,z,r){
 t(white,x,y,z,r*2.1,.05,r*2.1,[Math.PI/2,0,0]);t(0x1b2830,x,y,z+.02,r*1.92,.06,r*1.92,[Math.PI/2,0,0])
 prism(0x56b9e4,[[x-r*.55,y-r*.42],[x+r*.55,y-r*.42],[x+r*.1,y+r*.55]],z+.05,.02)
}
function tricable(R,clear,fine){
 const {block:b,rod:r,tube:t,loft,transfer}=R
 const floor=-5.22,top=-2.658,w=3.325,d=4.05,sill=floor+.214,eave=top-.205
 const inset=y=>.254*((y+4.064)/1.167)**2
 const ring=(y,o=0)=>[y,w-o*2-inset(y)*2,d-o*2-inset(y)*2,.135-o*.24]
 const layers=Array.from({length:11},(_,i)=>sill+(eave-sill)*i/10)
 const charcoal=0x2a333b
 R.swivel(false)
 if(clear){loft(0x41586b,layers.map(y=>ring(y,.025)),1.28);return}
 loft(charcoal,[ring(floor,.127),ring(floor+.069),ring(sill)])
 loft(charcoal,[ring(eave),ring(top-.06,.011),ring(top+.04,.139)])
 loft(dark,layers.map(y=>ring(y)),0,.077,fine?5:1)
 if(!fine)loft(0x344452,layers.map(y=>ring(y,.026)),1,0,1)
 else{
  b(rubber,0,floor-.04,0,w-.604,.16,d-.71)
  b(0x384651,0,floor+.139,0,2.81,.083,3.54)
  for(const s of signs){
   for(const z of [-1.17,-.625,0,.625,1.17])for(let i=1;i<layers.length;i++){
    const a=layers[i-1],c=layers[i]
    r(dark,[s*(w*.5-inset(a)),a,z],[s*(w*.5-inset(c)),c,z],.081)
   }
   b(steel,s*1.41,eave+.05,0,.067,.085,2.77)
   for(const k of signs)b(rubber,s*1.664,sill+.816,k*.078,.045,.434,.038)
   transfer('tricable',s*1.637,sill+.427,0,1.11,.204,s*Math.PI/2,.205)
   b(0x26343f,s*(w/2-.53),floor+.48,0,.46,.1,d-.7);b(0x31414d,s*(w/2-.32),floor+.88,0,.07,.63,d-.7)
   for(let j=0;j<8;j++)b(0x3f5361,s*(w/2-.524),floor+.55,(j-3.5)*.406,.42,.07,.391)
   for(let j=-1;j<=1;j++)b(steel,s*.85,top+.035,j*1.5,.15,.13,.19)
   b(steel,s*.85,top+.11,0,.08,.05,3.1)
   transfer('natural',.19*s,sill+.438,s*1.983,1.145,.322,s>0?0:Math.PI,.207)
   transfer('montets',-.59*s,sill+.438,s*1.983,1.093,.361,s>0?0:Math.PI,.207)
   b(frame,0,floor+.91,s*1.74,2.725,.044,.048)
   for(let j=-2;j<=2;j++)b(rubber,j*.501,floor+.133,s*1.851,.421,.037,.036)
  }
  for(const k of [-1.1,0,1.1])r(frame,[0,floor+.08,k],[0,top-.25,k],.045)
  for(let j=0;j<9;j++){
   const s=j%2?1:-1,z=((j*5)%8-3.5)*.407
   passenger(R,s*1.129,floor+.116,z,-s,0,j)
  }
 }
 b(steel,0,top+.097,0,.546,.166,2.31)
 r(charcoal,[0,-.116,0],[0,top+.12,.41],.381)
 R.swivel(true)
 // Two track ropes per side, with the haul rope between them.
 for(const s of signs){
  b(steel,s*.4,.283,0,.13,.17,3.22)
  if(fine)for(const z of [-1.414,-1.045,1.045,1.414]){
   t(rubber,s*.4,.145,z,.29,.145,.29,[0,0,Math.PI/2]);t(frame,s*.4,.145,z,.17,.164,.17,[0,0,Math.PI/2])
  }
 }
 b(charcoal,0,.264,0,.72,.19,1.81);b(dark,0,-.116,0,.344,.44,.86)
 for(const z of [-1.175,1.175])b(steel,0,.29,z,.94,.13,.2)
 if(fine)t(steel,0,-.05,0,.25,.552,.25,[0,0,Math.PI/2])
}
function saddle(R,fine){
 const {block:b,rod:r,tube:t}=R
 // Cross-head and curved track-rope shoes, with the haul rope rollers below.
 for(const z of signs)b(frame,0,-1.35,z*1.05,11.4,.6,.5)
 for(let k=-2;k<=2;k++)b(frame,k*2.6,-1.35,0,.35,.42,2.2)
 for(const s of signs){
  for(const e of signs){
   let last
   for(let k=-6;k<=6;k++){
    const p=[s*4.7+e*.4,-.16-.0042*k*k,k*.83]
    if(last)r(steel,last,p,.2);last=p
   }
  }
  for(const z of [-3.4,-1.4,1.4,3.4])b(frame,s*4.7,-.55,z,1.1,.46,.2)
  r(frame,[s*4.7,-1.3,0],[s*4.7,-.5,4.4],.2);r(frame,[s*4.7,-1.3,0],[s*4.7,-.5,-4.4],.2)
  if(fine){
   for(let k=-3.5;k<4;k++)t(rubber,s*4.7,-.6,k*.62,.4,.13,.4,[0,0,Math.PI/2])
   b(steel,s*6.7,-1.5,0,.75,.07,8.6)
   for(const e of signs){r(frame,[s*6.7+e*.36,-.45,-4.3],[s*6.7+e*.36,-.45,4.3],.045);for(let k=-2;k<=2;k++)b(frame,s*6.7+e*.36,-.95,k*2.1,.05,1.05,.05)}
  }
 }
 if(fine){b(yellow,0,-.72,0,.9,.6,1.3);b(steel,0,.4,-.8,.1,2.6,.1);b(steel,0,1.5,-.8,.9,.06,.06)}
}
function skier(R,k,level){
 const {block:b,rod:r,roundBox:soft}=R
 const [coat,legs,hat,ski]=[[0xd8402f,0x1d2b38,0xf2f4f5,0x2c2f36],[0x2787cf,0xe3b43a,0x22303c,0xe94a3c],[0xe9b72f,0x2b3c4c,0x3a8f63,0x3b7fc4],[0x2f9a74,0x39424c,0xe65539,0xf0f2f4],[0x8253a8,0x222b36,0xf1c13e,0x27313c]][k]
 if(level&&level!=='far')return passingSkier(R,level,coat,legs,hat,ski)
 // The distant batch shares one mesh. The shader supplies each jacket colour.
 if(level==='far'){
  for(const s of signs){
   b(0x282f39,s*.15,.04,.08,.09,.04,1.7)
   b(0x253346,s*.13,.47,.02,.17,.85,.23)
  }
  b(0xffffff,0,1.14,.06,.55,.64,.34)
  b(0x313947,0,1.6,.16,.26,.27,.3)
  return
 }
 for(const s of signs){
  b(ski,s*.15,.035,.08,.085,.03,1.62);b(ski,s*.15,.09,.93,.08,.03,.2,[-.55,0,0])
  b(0x20272e,s*.15,.17,-.02,.12,.24,.3)
  r(legs,[s*.15,.24,.02],[s*.13,.52,.2],.16);r(legs,[s*.13,.5,.2],[s*.1,.86,-.04],.19)
  r(coat,[s*.22,1.32,.08],[s*.36,1.08,.24],.12);r(coat,[s*.36,1.1,.22],[s*.33,1.06,.46],.105)
  r(0x39424a,[s*.34,1.12,.47],[s*.42,.12,-.18],.022)
 }
 soft(coat,0,1.13,.06,.43,.6,.3,.12,2);soft(legs,0,.88,-.02,.36,.24,.28,.1,2)
 soft(hat,0,1.61,.16,.25,.27,.29,.12,3);b(0x1a2a36,0,1.6,.3,.2,.09,.05,null,1)
}
// Returns true when this file owns the requested shape.
export function montetsShape(part,type,version,level,R){
 const fine=level==='1',clear=part==='panes'||level==='clear'
 if(part==='car'&&version==='tricable')tricable(R,clear,fine)
 else if(part==='head'&&type==='tricable')saddle(R,fine)
 else if(part==='skier')skier(R,+version,level)
 else if(part==='hall'||part==='panes'){
  if(type==='lognan')lognan(R,clear,fine)
  else if(type==='summit')summit(R,clear,fine)
  else if(type==='bochard')bochard(R,fine,version==='top')
  else if(type==='joran')joran(R,fine,version==='base')
  else terminal(R,clear,fine,type==='top')
 }else return false
 return true
}
