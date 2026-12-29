"""Compile Lambert-93 ski surveys. See README for cache layout and attribution."""
from pathlib import Path
import gzip,sys,math,struct
from PIL import Image,ImageDraw
from scipy import ndimage as nd
from shapely import Polygon,contains_xy
from shapely.geometry import LineString
import json,numpy as np
from ski_fetch import areas,cache
from pyproj import Transformer
t=Transformer.from_crs(4326,2154,always_xy=True)
def read(key):
 d={(x['type'],x['id']):x for f in cache.glob(key+'*.json') for x in json.load(f.open())['elements']}
 nodes={}
 for (kind,i),n in d.items():
  if kind=='node':
   x,y=t.transform(n['lon'],n['lat']); nodes[i]=[round(x-1e6,1),round(6540000-y,1)]
 for (kind,i),n in d.items():
  if kind=='way':
   a=n.get('tags',{})
   if n['nodes'] and all(j in nodes for j in n['nodes']):yield i,a,[nodes[j] for j in n['nodes']],[k for k,j in enumerate(n['nodes']) if d['node',j].get('tags',{}).get('aerialway')=='pylon']
dist=Path(__file__).resolve().parents[1]/'dist'/'ski'
def rgba(f):
 a=np.array(Image.open(dist.parent/f),dtype='f')
 return (256*a[:,:,0]+a[:,:,1])*.1
def dem(key,kind):
 n=areas[key][2]//4
 return np.block([[np.fromfile(cache/(f'{key}-{kind}{a}{b}-{n}.bil' if key=='brevent' else f'{key}-{kind}{a}{b}.bil'),'<f').reshape(n,n) for a in range(2)] for b in range(2)])
def ramp(v):return np.clip(v,0,1)
def smooth(v):v=ramp(v);return v*v*(3-2*v)
def bytes8(v):return np.uint8(np.clip(v+.5,0,255))
def compact(o):return json.dumps(o,ensure_ascii=False,separators=(',',':')).encode()
def sample(g,x,y):
 x,y=np.broadcast_arrays(x,y)
 return nd.map_coordinates(g,[y.ravel(),x.ravel()],order=1,mode='nearest').reshape(x.shape)
def fill(key,G,x0,z0):
 # Across the Swiss frontier, taper to Copernicus GLO-30, filtering
 # the interpolated nodata sentinel just inside the IGN coverage.
 j,i=np.indices(G[::4,::4].shape,dtype='f')
 x=x0+i*8;z=z0+j*8
 base=sample(rgba('far.png'),(x+36600)/50,(z+37200)/50)
 if key=='balme':
  lon,lat=Transformer.from_crs(2154,4326,always_xy=True).transform(x+1e6,6540000-z)
  for yy,f in [(47,'north007'),(46,'east'),(47,'north006'),(46,'dem')]:
   xx=6 if f in ['north006','dem'] else 7
   ref=np.asarray(Image.open(cache.parent.parent/(f+'.tif')))
   mask=(lat>=yy-1)&(lat<yy)&(lon>=xx)&(lon<xx+1)
   base[mask]=sample(ref,(lon[mask]-xx)*3600,(yy-lat[mask])*3600)
  del ref
  base=nd.zoom(base,4,order=1,grid_mode=True,mode='nearest')
  good=(abs(G-base)<130)&(G>700)
  w=smooth(nd.distance_transform_edt(good).astype('f')/32)
  G[:]=base+(G-base)*w
 assert np.isfinite(G).all() and G.min()>450
def lights(G,x0,z0):
 # 8 m horizon rays continue out onto the regional survey.
 a=G[::4,::4];j,i=np.indices(a.shape,dtype='f')
 alps=rgba('alps.png');far=rgba('far.png')
 result=[]
 for dx,dy,dz in ((1,.74,.34),(-1,.57,0),(-1,.255,.32)):
  vis=np.ones_like(a);t=1
  while t<980:
   p=i+t*dx;q=j+t*dz
   y=sample(a,p,q)
   mask=(p<0)|(q<0)|(p>a.shape[1]-1)|(q>a.shape[0]-1)
   x=x0+8*p[mask];z=z0+8*q[mask]
   local=(x>-10980)&(z>-11580)&(x<14570)&(z<13980)
   y[mask]=np.where(local,sample(alps,(x+11000)/8,(z+11600)/8),sample(far,(x+36600)/50,(z+37200)/50))
   vis=np.minimum(vis,ramp(.5+(a+2+dy*t*8-y)/(3+.19*t)));t=t*1.16+.63
  result.append(bytes8(nd.gaussian_filter(vis,.6)*255))
 ao=ramp(.94+np.minimum(a-nd.gaussian_filter(a,2.4),0)*.023+np.minimum(a-nd.gaussian_filter(a,8.),0)*.004)
 return np.stack(result+[bytes8(ao*255)],axis=2)
# The rebuilt Grands Montets line. The two towers are estimates: public plans give
# their number but not their sites. The second point is the end of the launching ramp.
TRICABLE=1447084429
CRYSTALS=(1493862464,1447084427,1447084430)
def tricable(a,b):
 a,b=np.array(a),np.array(b);d=(b-a)/np.linalg.norm(b-a)
 return np.array([a,a+d*52,a+(b-a)*.2,a+(b-a)*.56,b])
# At Vallorcine two OSM ways cover the same descent. Keep Belle Place Bas
# to its junction with the higher resolution line of Forêt Verte.
FOREST_RETURN=(1220285512,123620945,1220285511,364907688)

def fit_traverse(c,ground,surface,origin,step,width,link,track):
 # Sample cross sections every metre along the line. A contour road has a
 # shallow bed, with steeper banks or tree returns on its shoulders. A wide
 # piste, including one that happens to be on a slope, keeps its own width.
 p=np.array(c)
 d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
 if d[-1]<2:return
 u=np.linspace(0,d[-1],1+math.ceil(d[-1]))
 xy=np.column_stack([np.interp(u,d,v) for v in p.T])
 tangent=np.gradient(nd.gaussian_filter1d(xy,2.1,axis=0),axis=0)
 normal=tangent[:,::-1]*[1,-1]/np.maximum(.01,np.linalg.norm(tangent,axis=1,keepdims=True))
 r=np.arange(-10,11)
 x,z=np.moveaxis((xy[:,None]+normal[:,None]*r[:,None]-origin)/step,-1,0)
 h=sample(ground,x,z)
 gradient=abs(np.gradient(h,axis=1))
 free=1-smooth((sample(surface,x,z)-h-1.6)/5)
 edge=(abs(r)>=5)&(abs(r)<=9)
 bed=gradient[:,9:12].mean(axis=1)
 bank=gradient[:,edge].mean(axis=1)
 cover=1-free[:,edge].mean(axis=1)
 slope=abs(np.gradient(nd.gaussian_filter1d(h[:,10],4),u))
 cut=np.maximum(smooth((bank-.62*bed-.17)/.23),smooth((cover-.12)/.35))
 trust=cut*(1-smooth((bed-.17)/.22))*(1-smooth((slope-.21)/.15))
 trust=smooth((nd.gaussian_filter1d(trust,13)-.24)/.42)
 if not (link or track) and trust.max()<.5:return
 # Fit the road within the mapped line's uncertainty. Taper offset at
 # junctions so joining pistes keep exactly the same endpoints.
 weight=(1-smooth((gradient-.1)/.42))*(.36+.64*free)*np.exp(-.5*(r/4.5)**2)
 offset=(weight*r).sum(axis=1)/(weight.sum(axis=1)+.45)
 offset=nd.gaussian_filter1d(offset,5).clip(-2.2,2.2)*smooth(np.minimum(u,d[-1]-u)/10)
 center=nd.gaussian_filter1d(xy,1.15,axis=0)+normal*(trust*offset)[:,None]
 center[[0,-1]]=p[[0,-1]]
 narrow=nd.gaussian_filter1d(weight.sum(axis=1)*.52+.58,7).clip(2.85,5.8)
 limit=min(width,5 if link else 5.8 if track else width)
 radius=nd.gaussian_filter1d(limit+(np.minimum(limit,narrow)-limit)*trust,5)
 # Keep the optional per-vertex widths compact but sample at least every
 # 12 m so skiers and marker posts follow changes even on a straight.
 vertices=np.asarray(LineString(center).simplify(.32,preserve_topology=False).coords)
 chosen=set(map(tuple,vertices))
 keep=np.array([i%12==0 or tuple(p) in chosen for i,p in enumerate(center)])
 return center,radius,np.round(center[keep],1).tolist(),np.round(radius[keep],1).tolist()

def paint_traverse(field,center,radius,origin,step):
 # Continuous signed distances avoid 2 m stair-steps and round brush blobs.
 ij=(center-origin)/step
 k=math.ceil(radius.max()/step)+6
 v,w=np.mgrid[-k:k+1,-k:k+1]
 if np.any(ij<k) or np.any(ij>len(field)-k-1):raise ValueError('Track outside survey')
 for (a,b),size in zip(ij,radius):
  i,j=round(a),round(b)
  patch=field[j-k:j+k+1,i-k:i+k+1]
  np.maximum(patch,size/step-np.hypot(w+i-a,v+j-b),out=patch)

def le_buet_trees(tree):
 # The tours share the last descent into Balme. Exclude synthetic trunks
 # in that narrow corridor without changing the height or forest rasters.
 tours=json.loads((dist.parent/'tours.json').read_text())
 path=tours[0]['legs'][-1]['points']
 assert path==tours[1]['legs'][-1]['points']
 x0,z0,_,step=areas['balme']
 x,z=tree[:,:2].astype(int).T*step
 return tree[~contains_xy(LineString(path).buffer(3.5),x+x0,z+z0)]

def bake(key):
 x0,z0,size,step=areas[key];N=size//step
 rng=np.random.default_rng(12845)
 G=dem(key,'MNT');fill(key,G,x0,z0)
 S=dem(key,'MNS')
 def project(c):return [((x-x0)/step,(z-z0)/step) for x,z in c]
 def at(x,z):return sample(G,(np.asarray(x)-x0)/step,(np.asarray(z)-z0)/step)
 runs=[];lifts=[];lodges=[];terraces=[];lines=[]
 lane=Image.new('L',(N,N));ld=ImageDraw.Draw(lane)
 mask=Image.new('L',(N,N));md=ImageDraw.Draw(mask)
 ways=list(read(key));shelves=np.full((N,N),-5.,dtype='f')
 fitted=0
 if key=='balme':
  junction=next(c[0] for i,p,c,py in ways if i==FOREST_RETURN[0])
 if key=='berard':
  # Ski touring terrain. Only the huts come from the map. A corridor along
  # each tour keeps the two-metre grid and stays clear of trees.
  ways=[w for w in ways if 'building' in w[1]]
  for tour in json.loads((dist.parent/'tours.json').read_text()):
   for leg in tour['legs']:md.line(project(leg['points']),255,width=7)
 for i,p,c,py in ways:
  kind=p.get('aerialway');name=p.get('name') or p.get('piste:name') or ''
  if i==368611365:kind='inclined_lift'
  if i==TRICABLE:
   chain=tricable(c[0],c[-1]);lines.append((i,'Grands Montets summit','tricable',24,chain))
   md.line(project(chain.tolist()),255,width=12)
   for (a,b),r in zip(project(chain.tolist()),(20,12,9,9,14)):md.ellipse((a-r,b-r,a+r,b+r),fill=255)
   summit=chain
  if kind in ('gondola','chair_lift','cable_car','platter','rope_tow','drag_lift','magic_carpet','inclined_lift') and i!=1110838534:
   # The final small steps of the Brévent line are inside the terminal.
   chain=[c[0]]+[c[j] for j in py]+[c[-1]]
   if not py and kind in ('drag_lift','platter','rope_tow'):
    d=LineString(c);chain=[list(d.interpolate(t,normalized=True).coords[0]) for t in np.linspace(0,1,1+math.ceil(d.length/(22 if kind=='rope_tow' else 84)))]
   if kind=='magic_carpet':chain=c
   if i==740929569:
    d=LineString(c); chain=[list(d.interpolate(t,normalized=True).coords[0]) for t in np.linspace(0,1,10)]
   seats=15 if kind=='inclined_lift' else 12 if i==23266367 else int(p.get('aerialway:occupancy','4').split(';')[0])
   if i==1183440386:
    # OSM records this gondola downhill. The atlas ride starts at the glacier.
    name='Mer de Glace – Montenvers';seats=10
    if at(*chain[0])>at(*chain[-1]):chain.reverse()
   # Chavanne and Évettes have three places (see chairs-brevent.txt).
   if i in (217807399,217807403):seats=3
   lines.append((i,name,kind,seats,np.array(chain)))
   md.line(project(c),255,width=9 if kind in ('cable_car','gondola') else 6)
   for a,b in project([c[0],c[-1]]):
    r=11 if kind in ('cable_car','gondola','chair_lift') else 3
    md.ellipse((a-r,b-r,a+r,b+r),fill=255)
  if p.get('piste:type') not in ('downhill','connection') or (p.get('piste:difficulty')=='expert' and p.get('piste:grooming')=='backcountry'):continue
  if p.get('piste:difficulty')=='freeride':continue
  if i==258170324:
   k=next(j for j,pair in enumerate(c) if math.dist(pair,junction)<5)
   c=c[:k]+[junction]
  pts=project(c)
  lvl={'novice':0,'easy':1,'intermediate':2,'advanced':3,'expert':3}.get(p.get('piste:difficulty'),1)
  if c[0]==c[-1]:
   if p.get('area')=='yes' or Polygon(c).area<400000:ld.polygon(pts,255)
   continue
  if not any(x0+100<x<x0+size-100 and z0+100<z<z0+size-100 for x,z in c):continue
  w=14 if not name or p.get('piste:type')=='connection' else [25,24,30,22][lvl]
  link=p.get('piste:type')=='connection' or any(k in name.lower() for k in ('liaison','chemin','retour','accès','traverse'))
  track=p.get('highway') in ('path','track','footway')
  if link:w=12
  if name.startswith('Kandahar'):w=35
  width=max(4,int(p.get('width',w))//2) if str(p.get('width',w)).isdigit() else w//2
  if i in FOREST_RETURN:name=p.get('piste:name',name)
  fit=fit_traverse(c,G,S,[x0,z0],step,width,link,track)
  if fit:
   center,radius,c,profile=fit
   paint_traverse(shelves,center,radius,[x0,z0],step)
   runs.append([i,name,lvl,max(4,round(np.median(radius))),c,profile])
   fitted+=1
  else:
   ld.line(pts,255,width=width,joint='curve')
   runs.append([i,name,lvl,width,c])
 print(key,fitted,'runs with survey-fitted widths',flush=True)
 # Gradual, snow-filled edges. Preserve survey relief and average out only
 # the shortest cross-slope ripples under the piste machines.
 ski=np.asarray(lane)>0;road=np.asarray(mask)>0
 grass=nd.gaussian_filter(ski.astype('f'),.95)
 # Keep the bed and its two banks distinct under the snow. The surrounding
 # tree crowns should continue right up to the edge of the old forest road.
 ski|=shelves>=0
 np.maximum(grass,(.21+.79*smooth((shelves-1.5)/2.5))*smooth(shelves+.4),out=grass)
 G+=grass*.76*(nd.gaussian_filter(G,1.3)-G)
 dense=nd.maximum_filter(ski|road,size=64)
 for s in (0,1):
  a=G[s::2,1::2]
  a[:]=np.where(dense[s::2,1::2],a,(G[s::2,::2]+np.roll(G[s::2,::2],-1,axis=1))*.5)
 G[1::2]=np.where(dense[1::2],G[1::2],(G[::2]+np.roll(G[::2],-1,axis=0))*.5)
 G[:,-1]=G[:,-2];G[-1]=G[-2]
 if key=='montets':
  # Cut the glass summit station into the cliff, as its foundations are.
  d=(summit[-1]-summit[0])/np.linalg.norm(summit[-1]-summit[0])
  j,i=np.indices(G.shape,dtype='f');x=x0+step*i-summit[-1][0];z=z0+step*j-summit[-1][1]
  hall=(abs(x*d[0]+z*d[1])<11.5)&(abs(x*d[1]-z*d[0])<11.5)
  G[hall]=np.minimum(G[hall],3234.6)
  # Trim the lip below the doorway so that the cabins clear it.
  u=x*d[0]+z*d[1];lip=(u>-60)&(u<=-11.5)&(abs(x*d[1]-z*d[0])<9)
  G[lip]=np.minimum(G[lip],3250.4-7.6+u[lip]*.66)
  del i,j,x,z,u
 if key=='montenvers':
  # Cut into the steep bank behind each platform and clear the level
  # station guides before the rope starts climbing to the first tower.
  chain=next(c for i,_,_,_,c in lines if i==1183440386)
  j,i=np.indices(G.shape,dtype='f')
  for a,b in [(chain[0],chain[1]),(chain[-1],chain[-2])]:
   dx,dz=(b-a)/np.linalg.norm(b-a)
   x=x0+step*i-a[0];z=z0+step*j-a[1]
   along=x*dx+z*dz;across=abs(x*dz-z*dx)
   cut=smooth((10-across)/3)*smooth((along+19)/4)*smooth((14-along)/5)
   G-=cut*np.maximum(G-at(*a)-1,0)
 # Keep known support locations. Solve heights against the local DEM on
 # both sides of each cable, including in the approach to each station.
 for i,name,kind,seats,c in lines:
  big=kind=='cable_car';tri=kind=='tricable';chair=kind=='chair_lift';cab=kind=='gondola';carpet=kind=='magic_carpet'
  half=4.7 if tri else 4.25 if big else 3.05 if cab else 2.85 if chair else 1.22
  h=at(*c.T).astype(float); length=np.linalg.norm(np.diff(c,axis=0),axis=1)
  if min(length)<1:raise ValueError((name,length))
  base=38. if tri else 18. if big else 14.5 if cab else 11.8 if chair else 4.7
  top=h+base;top[[0,-1]]=h[[0,-1]]+(9.5 if big else 6.4 if cab else 5.2 if chair else 3.7)
  # Short approach from the glacier platform to the first compression tower.
  if i==1183440386:top[1]=h[1]+10.5
  # The first Liaison tower also has to clear the surveyed chalet roof.
  if i==217343492:top[1]=max(top[1],h[1]+22)
  if i==4821092:
   # PWH's original loading levels and double suspension (see sources.txt).
   top[:]=[2008+6.6,2512+6.6]
  if tri:top[0]=1981.2;top[1]=1988.4;top[-1]=3250.4
  if i==1447077066:top[0]=h[0]+4.6;top[-1]=1976.5
  if kind=='rope_tow':top=h+1.15;half=.53
  if kind=='inclined_lift':top=h+1.8;half=.84
  if carpet:top=h+.25
  rest=(6.1 if tri else 5.25 if big else 4.5 if cab else 3.78 if chair else 1.22 if kind in ('rope_tow','inclined_lift') else 3.48)
  if key=="montenvers":rest+=1.8  # Uphill cabin corners over the steep lateral moraine.
  sag=np.minimum(length**2/(21000 if big else 8400 if cab or chair else 6200),length*(.038 if big else .029))
  if tri:sag=np.minimum(length**2/24000,length*.034);sag[0]=0
  if carpet or kind=='inclined_lift':sag*=0
  checks=[]
  for j,(a,b,L) in enumerate(zip(c,c[1:],length)):
   t=np.linspace(0,1,max(12,math.ceil(L/2)+1))
   v=(b-a)/L;normal=np.array([-v[1],v[0]])
   pad=half+(1.45 if big or tri else 1.25 if cab or chair else .15)
   path=a+np.outer(t,b-a)
   floor=np.maximum.reduce([at(*(path+normal*d).T) for d in (-pad,0,pad)])
   required=floor+rest+4*t*(1-t)*sag[j];checks.append((t,required))
   if carpet:continue
   for k in range(6):
    gap=required-((1-t)*top[j]+t*top[j+1]);idx=gap.argmax();u=t[idx]
    if gap[idx]<.01:break
    extra=gap[idx]/(u**2+(1-u)**2)
    top[j]+=extra*(1-u);top[j+1]+=extra*u
  for j,(t,req) in enumerate(checks):
   if not carpet:assert ((1-t)*top[j]+t*top[j+1]-req).min()>-.05
  if max(top-h)>28 or big or tri:print('high support',name,'max',round(max(top-h),1),'ends',np.round((top-h)[[0,-1]],1),flush=True)
  lifts.append([i,name,kind,seats,half,np.round(np.column_stack((c[:,0],top,c[:,1],h)),2).tolist(),sag.round(2).tolist()])
  for x,z in c[[0,-1]]:terraces.append([x,z])
 print(key,len(runs),'runs',len(lifts),'lifts',sum(len(a[5])-2 for a in lifts),'towers',flush=True)
 # Keep the more detailed town meshes. Elsewhere, fit chalet roof axes
 # to OSM building footprints. Exclude stations which have dedicated models.
 for i,p,c,py in ways:
  if i in CRYSTALS:md.polygon(project(c),fill=255);continue
  if 'building' not in p or len(c)<4 or c[0]!=c[-1]:continue
  poly=Polygon(c)
  if poly.area<19 or poly.area>6000:continue
  x,z=poly.centroid.coords[0]
  if not (x0+160<x<x0+size-160 and z0+160<z<z0+size-160):continue
  md.polygon(project(c),fill=255)
  if -4910<x<7710 and -7700<z<8000:continue
  if min((math.hypot(x-X,z-Z) for X,Z in terraces),default=99)<17:continue
  p0,p1,p2,*_=poly.minimum_rotated_rectangle.exterior.coords
  a=np.subtract(p1,p0);b=np.subtract(p2,p1)
  if np.linalg.norm(a)<np.linalg.norm(b):a,b=b,a
  h=float(at(x,z));q=project([(x,z)])[0];roof=float(sample(S,*q))-h
  hgt=round(np.clip(roof if roof>3 else 4+poly.area**.5*.18,3.8,16),1)
  lodges.append([round(x,1),round(h,1),round(z,1),round(min(np.linalg.norm(a),65.),1),round(min(np.linalg.norm(b),36.),1),round(math.atan2(a[1],a[0]),3),hgt])
 if key=='berard':
  # The Lac Blanc hut stands just outside this square, in the margin of the next one.
  near=dem('brevent','MNT');c=next(c for i,p,c,py in ways if i==262228030);poly=Polygon(c);x,z=poly.centroid.coords[0]
  h=float(near[int((z+10000)/2),int((x+4600)/2)])
  p0,p1,p2,*_=poly.minimum_rotated_rectangle.exterior.coords;a=np.subtract(p1,p0);b=np.subtract(p2,p1)
  if np.linalg.norm(a)<np.linalg.norm(b):a,b=b,a
  lodges.append([round(x,1),round(h,1),round(z,1),round(np.linalg.norm(a),1),round(np.linalg.norm(b),1),round(math.atan2(a[1],a[0]),3),6.5]);print('Lac Blanc',lodges[-1])
 # Separate trees in the new surveys from buildings, ropes and groomed runs.
 raw=np.clip(S-G,0,38)
 raw[(G>2240)|(raw<3.6)|(np.asarray(mask)>0)|ski|(S-G>43)]=0
 if key=='montets':
  # Ice pinnacles also register as tall returns above the ground model.
  # Exclude the glacier tongue and its fractured reaches from both tree layers.
  outline=[(6390,-8730),(6860,-8760),(7380,-8720),(8080,-8390),(8810,-7790),
           (8700,-7130),(8030,-7170),(7820,-7670),(7130,-7970),(6630,-8430)]
  frost=Image.new('L',(N,N))
  ImageDraw.Draw(frost).polygon(project(outline),fill=1)
  raw[np.asarray(frost)>0]=0
 canopy=nd.gaussian_filter(np.minimum(raw/10,1),1.6)
 vegetation=bytes8(ramp(canopy[::2,::2]*1.55)*255)
 local=raw+np.float32(rng.random(raw.shape))*.24
 j,i=np.nonzero((nd.maximum_filter(local,size=3)==local)&(raw>4.5)&(canopy>.21))
 keep=(np.minimum.reduce([i,j,N-i,N-j])>68)
 j=j[keep];i=i[keep]
 tree=np.stack([i,j,np.uint16(raw[j,i]*20)],1)
 tree=tree[np.argsort((i//80)*1000+j//80)].astype('<u2')
 if key=='balme':tree=le_buet_trees(tree)
 print(key,len(tree),'trees',len(lodges),'lodges',flush=True)
 if key in ('brevent','montets'):
  from brevent import relief,tiles,passon_tiles
  relief(G,x0,z0,nd.gaussian_filter(nd.maximum_filter((road|ski).astype('f'),13),2),tiles if key=='brevent' else passon_tiles)
 if key=="montets":
  import argentiere
  argentiere.relief(G,x0,z0)
 del raw,S,local,dense
 # Store a smoothed distance field along the piste. Its isolines follow
 # the actual curves in the trail and give the grooming shader a local frame.
 wide=np.asarray(lane)>0
 distance=nd.distance_transform_edt(wide).astype('f')-nd.distance_transform_edt(~wide).astype('f')
 distance=nd.gaussian_filter(np.clip(distance,-5,20),1.05)
 np.maximum(distance,shelves,out=distance)
 distance=bytes8(52+distance*10)
 shade=lights(G,x0,z0)
 # The decoder performs two prefix sums on independent rows and columns.
 # Store the coarse field and sparse half-step residuals separately.
 g=np.int32(np.rint(G*10));base=g[::2,::2]
 diff=np.diff(np.diff(base,axis=1,prepend=0),axis=0,prepend=0).astype('<i2')
 dx=g[::2,1::2]-(base+np.roll(base,-1,axis=1)+1)//2
 dz=g[1::2]-(g[::2]+np.roll(g[::2],-1,axis=0)+1)//2
 # Far from infrastructure the odd samples are bilinear. Discard rounding noise.
 dx[abs(dx)<=1]=0;dz[abs(dz)<=1]=0
 def pack(a):
  if abs(a).max()>32767:raise ValueError((key,abs(a).max()))
  u=a.astype('<i2').view(np.uint8)
  return u[:,::2].tobytes()+u[:,1::2].tobytes()
 # Each sector can be decoded, evicted and requested again independently.
 meta=dict(key=key,x=x0,z=z0,w=size,n=N,trees=len(tree),lodges=lodges)
 head=compact(meta)
 data=b''.join([struct.pack('<I',len(head)),head,tree.tobytes(),shade.tobytes(),vegetation.tobytes(),distance.tobytes(),pack(diff),pack(dx),pack(dz)])
 (dist/(key+'.dat')).write_bytes(gzip.compress(data,compresslevel=6,mtime=0))
 (dist/(key+'.json')).write_bytes(compact(dict(lifts=lifts,runs=runs)))
 print(key,'total MB',round((dist/(key+'.dat')).stat().st_size/1e6,2),flush=True)
if __name__=='__main__':
 dist.mkdir(exist_ok=True)
 for key in sys.argv[1:] or areas:bake(key)
