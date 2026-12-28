"""Trace the ski tours behind Flégère on the survey grids.

The passes, lakes and huts are mapped places. The lines between them are
found by a shortest-path search on the terrain and are illustrations, not
recorded tracks. Requires NumPy, Pillow, SciPy and pyproj.
"""
import json,sys
import numpy as np
from pathlib import Path
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from ski_fetch import areas,cache
dist=Path(__file__).resolve().parents[1]/'dist'
X0,Z0,W,H=-3000,-14800,3200,3400
def grid(key):
 n=areas[key][2]//4
 name=lambda a,b:f'{key}-MNT{a}{b}-{n}.bil' if key=='brevent' else f'{key}-MNT{a}{b}.bil'
 return np.block([[np.fromfile(cache/name(a,b),'<f').reshape(n,n) for a in (0,1)] for b in (0,1)])
def survey():
 from ski import rgba
 j,i=np.indices((H,W));x=X0+2*i;z=Z0+2*j
 alps=rgba('alps.png')
 G=alps[np.clip((z+11600)//8,0,3199),(x+11000)//8]
 G[2400:,:2800]=grid('brevent')[:1000,800:3600]
 G[:1600,2400:]=grid('balme')[1600:3200,:800]
 G[:2400,:2400]=grid('berard')
 return G
G=survey()
def height(x,z):
 x,z=np.broadcast_arrays(np.asarray(x,float),np.asarray(z,float))
 h=nd.map_coordinates(G,[(z.ravel()-Z0)/2,(x.ravel()-X0)/2],order=1,mode='nearest').reshape(x.shape)
 return h if h.ndim else float(h)
# Search cells of ten metres on relief without boulders.
S=10
soft=nd.gaussian_filter(G,3.2)[::S//2,::S//2]
dz,dx=np.gradient(soft,S);slope=np.degrees(np.arctan(np.hypot(dx,dz)))
steep=nd.maximum_filter(slope,3)
# Keep the lines clear of the mapped huts.
for x,z in [(-727,-12141),(-702,-12095),(1183,-9865)]:
 j,i=np.indices(steep.shape);steep[np.hypot(X0+S*i-x,Z0+S*j-z)<19]=80
MOVES=[(1,0),(2,1),(1,1),(1,2),(0,1),(-1,2),(-1,1),(-2,1),(-1,0),(-2,-1),(-1,-1),(-1,-2),(0,-1),(1,-2),(1,-1),(2,-1)]
def search(a,b,mode):
 """Cheapest way from a to b. The heading is part of the state, so a kick turn costs time."""
 pad=26 if mode=='foot' else 60
 cell=lambda p:(int(round((p[0]-X0)/S)),int(round((p[1]-Z0)/S)))
 (ai,aj),(bi,bj)=cell(a),cell(b)
 i0,i1=max(0,min(ai,bi)-pad),min(soft.shape[1],max(ai,bi)+pad)
 j0,j1=max(0,min(aj,bj)-pad),min(soft.shape[0],max(aj,bj)+pad)
 h=soft[j0:j1,i0:i1];hard=steep[j0:j1,i0:i1];n,m=h.shape;N=n*m
 J,I=np.indices(h.shape);rows,cols,cost=[],[],[]
 for k,(u,v) in enumerate(MOVES):
  ok=(I+u>=0)&(I+u<m)&(J+v>=0)&(J+v<n)
  p=(J[ok]*m+I[ok]);q=(J[ok]+v)*m+I[ok]+u
  L=S*np.hypot(u,v);g=(h.ravel()[q]-h.ravel()[p])/L;s=np.maximum(hard.ravel()[p],hard.ravel()[q])
  if mode=='skin':f=1+14*np.maximum(g-.24,0)+70*np.maximum(g-.31,0)+5*np.maximum(-g,0)+np.maximum(s-31,0)**2/22+30*(s>43)
  elif mode=='ski':f=1+40*np.maximum(g+.015,0)+8*np.maximum(-g-.62,0)+np.maximum(s-34,0)**2/30+25*(s>44)
  else:f=1+np.maximum(s-46,0)**2/60
  rows.append(p*16+k);cols.append(q*16+k);cost.append(L*f)
  for turn in (1,-1):
   every=np.arange(N);rows.append(every*16+k);cols.append(every*16+(k+turn)%16);cost.append(np.full(N,4.6 if mode=='skin' else 2.))
 A=coo_matrix((np.concatenate(cost),(np.concatenate(rows),np.concatenate(cols))),(N*16,N*16)).tocsr()
 start=((aj-j0)*m+ai-i0)*16;end=((bj-j0)*m+bi-i0)*16
 d,prev,_=dijkstra(A,indices=range(start,start+16),return_predecessors=True,min_only=True)
 at=end+int(np.argmin(d[end:end+16]));path=[]
 while at>=0:path.append(at//16);at=prev[at]
 path=[p for k,p in enumerate(path) if not k or p!=path[k-1]][::-1]
 pts=np.array([[X0+S*(p%m+i0),Z0+S*(p//m+j0)] for p in path],float)
 pts[0]=a;pts[-1]=b
 return pts
def finish(pts,mode):
 """Round the search steps, but keep every kick turn as a corner."""
 step=np.r_[0,np.cumsum(np.hypot(*np.diff(pts,axis=0).T))]
 n=max(2,int(step[-1]/4));s=np.linspace(0,step[-1],n+1);q=np.stack([np.interp(s,step,c) for c in pts.T],1)
 corners=[0,n]
 if mode=='skin':
  r=7;ahead=np.full((n+1,2),0.);back=ahead.copy()
  ahead[:-r]=q[r:]-q[:-r];back[r:]=q[r:]-q[:-r]
  dot=(ahead*back).sum(1)/(np.linalg.norm(ahead,axis=1)*np.linalg.norm(back,axis=1)+1e-6);dot[:r]=dot[-r:]=1
  corners+= [k for k in range(r,n-r) if dot[k]<-.1 and dot[k]==dot[k-r:k+r+1].min()]
 corners=sorted(set(corners));out=q.copy()
 for a,b in zip(corners,corners[1:]):
  part=q[a:b+1];sigma=min((b-a)/7,3.4 if mode=='skin' else 6.)
  if sigma<.4:continue
  # Mirror about the ends so the corners stay where they are.
  ext=np.r_[2*part[0]-part[1:][::-1],part,2*part[-1]-part[:-1][::-1]]
  out[a:b+1]=nd.gaussian_filter1d(ext,sigma,axis=0)[b-a:2*(b-a)+1]
 return out.round(1),corners
FLORIA=(-76,-8944);CROCHUES=(-362,-9497);BERARD=(-1500,-10795);HUT=(-690,-12172);BUET=(3110,-14066)
LAKE=(1150,-9868);BELVEDERE=(-88,-10724)
def below(col,direction,drop):
 """The foot of the steep pitch: go down from the col until the height has dropped."""
 col=np.array(col,float);d=np.array(direction,float);d/=np.linalg.norm(d);top=height(*col)
 for t in range(10,400,5):
  p=col+d*t
  if top-height(*p)>drop:return tuple(p.round())
 raise ValueError(col)
def compass(az):return np.sin(np.radians(az)),-np.cos(np.radians(az))
FOOT={'crochues':below(CROCHUES,compass(110),72),'belvedere':below(BELVEDERE,compass(132),66)}
ROPE={'belvedere':below(BELVEDERE,compass(306),112)}
# Where the skins go back on below the south-west side of the Col de Bérard.
FLAT=(-1725,-10440)
# The lowest point of the way round the Crochues spur to Lac Blanc.
_way=search(FLORIA,(1150,-9868),'ski');LOW=tuple(_way[int(np.argmin(height(*_way.T)))])
TOURS=[
 ('Crochues – Bérard','crochues',[
  ('skin',[FLORIA,FOOT['crochues']]),('foot',[FOOT['crochues'],CROCHUES]),
  ('ski',[CROCHUES,FLAT]),('skin',[FLAT,BERARD]),('ski',[BERARD,HUT]),('ski',[HUT,BUET])]),
 ('Col du Belvédère','belvedere',[
  ('ski',[FLORIA,LOW]),('skin',[LOW,LAKE]),('skin',[LAKE,FOOT['belvedere']]),('foot',[FOOT['belvedere'],BELVEDERE]),
  ('rope',[BELVEDERE,ROPE['belvedere']]),('ski',[ROPE['belvedere'],HUT]),('ski',[HUT,BUET])]),
]
NAMES={'crochues':['La Flégère','Col des Crochues','Combe des Crochues','Montée au col','Col de Bérard','Vallon de Bérard'],
 'belvedere':['La Flégère','Vers le Lac Blanc','Lac Blanc','Col du Belvédère','Rappel','Glacier de Bérard','Vallon de Bérard']}
def trace():
 valley,_=finish(search(HUT,BUET,'ski'),'ski');done={};out=[]
 for name,key,legs in TOURS:
  rows=[]
  for mode,stops in legs:
   if stops==[HUT,BUET]:pts,corners=valley,[0,len(valley)-1]
   else:
    a,b=stops
    if (mode,a,b) not in done:done[mode,a,b]=finish(search(a,b,mode),mode)
    pts,corners=done[mode,a,b]
   rows.append(dict(mode=mode,points=np.asarray(pts).tolist(),turns=[int(c) for c in corners] if mode=='skin' else []))
   p=np.asarray(pts);h=height(*p.T);L=np.hypot(*np.diff(p,axis=0).T).sum()
   print(f'{key:10} {mode:5}{L:7.0f} m {h[0]:6.0f} > {h[-1]:5.0f}  max {h.max():5.0f} min {h.min():5.0f}  up {np.maximum(np.diff(h),0).sum():5.0f} turns {max(0,len(corners)-2)}',flush=True)
  out.append(dict(name=name,key=key,legs=rows))
 return out
def ease(v,r):
 k=1+np.cos(np.pi*np.arange(-r,r+1)/(r+1));k/=k.sum()
 return nd.convolve1d(v,k,axis=0,mode='nearest')
def flight(tour):
 """A camera that follows each tour from behind, eased in the same way as the lift flights."""
 track=[];weight=[]
 for leg in tour['legs']:
  p=np.array(leg['points']);track.append(p[:-1]);weight.append(np.full(len(p)-1,1. if leg['mode']=='ski' else 1.75))
 p=np.concatenate(track);w=np.concatenate(weight)
 # Straighten the switchbacks, then ride the line that remains.
 p=nd.gaussian_filter1d(p,34,axis=0,mode='nearest');step=np.hypot(*np.diff(p,axis=0,prepend=p[:1]).T)
 clock=np.cumsum(step*nd.gaussian_filter1d(w,30));along=np.cumsum(step)
 total=int(np.clip(clock[-1]/64,60,165)*10)
 at=np.interp(np.linspace(0,clock[-1],total+1),clock,along)
 on=lambda s:np.stack([np.interp(s,along,c) for c in p.T],1)
 wide=nd.maximum_filter(G[::4,::4],9)
 top=lambda x,z:nd.map_coordinates(wide,[(z-Z0)/8,(x-X0)/8],order=1,mode='nearest')
 start=on(np.zeros(1))[0];go=on(np.array([260.]))[0]-start;go/=np.linalg.norm(go)
 back=at-200;wide_eye=on(np.maximum(back,0))+np.minimum(back,0)[:,None]*go
 # Spread each bend and climb over more time until no frame kicks.
 for round_ in (60,80,100,120):
  eye=ease(wide_eye,round_);aim=ease(on(np.minimum(at+90,along[-1])),round_)
  ty=ease(height(*aim.T),45)+6;y=ease(height(*eye.T),55)+62
  need=np.maximum(0,top(*eye.T)+28-y)
  # Look over the shoulder of a ridge, but do not climb above it for a hidden hollow.
  for t in np.linspace(.04,.5,20):
   floor=height(*(eye+(aim-eye)*t).T)+9
   need=np.maximum(need,(floor-ty*t)/(1-t)-y)
  for reach in range(80,200,15):
   high=y+ease(nd.maximum_filter1d(need,2*reach+1,mode='nearest'),reach)
   data=np.column_stack([eye[:,0],high,eye[:,1],aim[:,0],ty,aim[:,1]])
   kick=np.linalg.norm(np.diff(data[:,:3],2,axis=0),axis=1).max()*100
   if kick<15:break
  if kick<15:break
 y=high
 # Chapters start where each leg does.
 first=np.cumsum([0]+[len(leg['points'])-1 for leg in tour['legs']])[:-1]
 tour['chapters']=[[int(round(clock[k]/clock[-1]*total/10)) if k else 0,name] for k,name in zip(first,NAMES[tour['key']])]
 print(tour['key'],'flight',total/10,'s clearance',round((y-height(*eye.T)).min(),1),'highest above ground',round((y-height(*eye.T)).max()),'kick',round(kick,1))
 assert (y-top(*eye.T)).min()>25 and kick<16
 return data.round(2).tolist()
def export(tours):
 from pyproj import Transformer
 path=dist/'routes.json';routes=json.loads(path.read_text())
 for tour in tours:
  x,z=np.concatenate([np.array(leg['points'])[bool(k):] for k,leg in enumerate(tour['legs'])]).T
  lon,lat=Transformer.from_crs(2154,4326,always_xy=True).transform(x+1e6,6540000-z)
  routes[tour['name']]=np.stack([lon,lat],1).round(6).tolist()
 path.write_text(json.dumps(routes,separators=(',',':')))
if __name__=='__main__':
 save=lambda name,o:(dist/name).write_text(json.dumps(o,ensure_ascii=False,separators=(',',':')))
 tours=trace()
 for tour in tours:save(tour['key']+'.json',flight(tour))
 save('tours.json',tours);export(tours)
