"""True surroundings of the cable car: ridges, houses and trees. Run before sites.py.
usage: python tools/surround.py [cache dir]   (numpy, scipy, Pillow, opencv; downloads about 190 MB)
alps.png/jpg, granite.jpg, sun.jpg  Italian side beyond IGN LiDAR replaced by TINITALY (safe to rerun)
lod.bin       height error of every terrain tile, so that ridges are refined first
ground.png    Chamonix without houses and trees, RG decimetres, B sky visibility; groundS.jpg its sunlight
houses.json   BD TOPO footprints with roofs fitted to LiDAR; trees.bin one record for each LiDAR treetop"""
import json,os,subprocess,sys
from concurrent.futures import ProcessPoolExecutor,ThreadPoolExecutor
import multiprocessing
import numpy as np,scipy.ndimage as nd,cv2
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
dist=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../dist/')
cache=sys.argv[1] if len(sys.argv)>1 else '/tmp/midi-cache';os.makedirs(cache,exist_ok=True)
ramp=lambda a:np.clip(a,0,1);blur=nd.gaussian_filter
def load(f):return np.fromfile(os.path.join(cache,f),'f')
def get(a):
 f=os.path.join(cache,a[0])
 if not os.path.exists(f):subprocess.run(['curl','-fLsS','--retry','2',a[1],'-o',f+'.part'],check=True);os.replace(f+'.part',f)
wms=lambda layer,box,n,fmt:f'https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&CRS=EPSG:2154&STYLES=&LAYERS={layer}&BBOX={box}&WIDTH={n}&HEIGHT={n}&FORMAT={fmt}'
bil='image/x-bil;bits=32';lid='IGNF_LIDAR-HD_%s_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93'
jobs=[('wideS.bil',wms(lid%'MNS','989000,6526000,1014600,6551600',3200,bil)),
 ('tin.tif','https://tinitaly.pi.ingv.it/TINItaly_1_1/ows?service=WCS&version=2.0.1&request=GetCoverage&coverageId=TINItaly_1_1__tinitaly_dem&format=image/tiff&subset=E(320000,348000)&subset=N(5064000,5096000)')]
for i in(0,1):
 jobs.append((f'b{i}.json','https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:batiment&OUTPUTFORMAT=application/json&SRSNAME=EPSG:2154&BBOX=998000,6541000,1002100,6545100,EPSG:2154&COUNT=5000'+('&STARTINDEX=5000' if i else '')))
 for j in(0,1):
  x,y=998000+i*2048,6541000+j*2048;box=f'{x},{y},{x+2048},{y+2048}'
  jobs+=[(f't{i}{j}.{l}.bil',wms(lid%l,box,2048,bil)) for l in('MNS','MNT')]+[(f'o{i}{j}.jpg',wms('ORTHOIMAGERY.ORTHOPHOTOS',box,2048,'image/jpeg'))]
def png(f):a=np.asarray(Image.open(dist+f),dtype='f');return (a[:,:,0]*256+a[:,:,1])/10,np.uint8(a[:,:,2])
def save(f,h,b):d=np.uint16(np.round(h*10));Image.fromarray(np.uint8(np.stack((d>>8,d%256,b),2))).save(dist+f,optimize=True)
def march(h,D,v,far=9000,grow=1.05):
 """sunlit fraction of every cell of a height grid"""
 v=np.array(v)/np.hypot(v[0],v[2]);vis=np.ones_like(h);t=D;zz,xx=np.indices(h.shape,dtype='f')
 while t<far:
  s=nd.map_coordinates(h,[zz+v[2]*t/D,xx+v[0]*t/D],order=1,mode='nearest');vis=np.minimum(vis,ramp(.5+(h+.3+v[1]*t-s)/(.35+.018*t)));t=t*grow+D*.5
 return vis
def openness(h,D,rs,k):
 c,s=np.cos(k*np.pi/4),np.sin(k*np.pi/4);o=np.zeros_like(h);zz,xx=np.indices(h.shape,dtype='f')
 for r in rs:o=np.maximum(o,(nd.map_coordinates(h,[zz+s*r/D,xx+c*r/D],order=1,mode='nearest')-h)/r)
 return o/np.sqrt(1+o*o)/8
SUNS=((1,.74,.34),(-1,.57,0),(-1,.255,.32))
# --- ridges beyond the French LiDAR --------------------------------------------
def lonlat(E,N): # inverse Lambert-93
 e=.0818191910428158;n=.725607765053267;xs,ys=700000.,12655612.0499;L=-np.log(np.hypot(E-xs,N-ys)/11754255.4261)/n
 p=2*np.arctan(np.exp(L))-np.pi/2
 for _ in range(6):s=e*np.sin(p);p=2*np.arctan(((1+s)/(1-s))**(e/2)*np.exp(L))-np.pi/2
 return np.radians(3)+np.arctan((E-xs)/(ys-N))/n,p
def utm32(l,f):
 a=6378137.;e2=.00669438002290079;ep=e2/(1-e2);N=a/np.sqrt(1-e2*np.sin(f)**2);T=np.tan(f)**2;c=ep*np.cos(f)**2;q=np.cos(f)*(l-np.radians(9))
 M=a*((1-e2/4-3*e2**2/64-5*e2**3/256)*f-(3*e2/8+3*e2**2/32+45*e2**3/1024)*np.sin(2*f)+(15*e2**2/256+45*e2**3/1024)*np.sin(4*f)-35*e2**3/3072*np.sin(6*f))
 return 5e5+.9996*N*(q+(1-T+c)*q**3/6+(5-18*T+T*T+72*c-58*ep)*q**5/120),.9996*(M+N*np.tan(f)*(q*q/2+(5-T+9*c+4*c*c)*q**4/24+(61-58*T+T*T+600*c-330*ep)*q**6/720))
def ridges():
 old,b=png('alps.png');lidar=load('wideS.bil').reshape(3200,3200)>300
 t=cv2.imread(os.path.join(cache,'tin.tif'),cv2.IMREAD_UNCHANGED);i=np.arange(3200)*8.
 X,Z=np.meshgrid(i-11000,i-11600);E,N=utm32(*lonlat(1e6+X,6.54e6-Z));q=[(5096000-N)/10-.5,(E-320000)/10-.5]
 valid=nd.map_coordinates(np.float32(t>0),q,order=1,cval=0)>.999;T=nd.map_coordinates(np.where(t>0,t,0),q,order=1)
 use=~lidar&valid;w=ramp(np.minimum(nd.distance_transform_edt(~lidar),nd.distance_transform_edt(valid))/14)*use;w=w*w*(3-2*w)
 new=old+(np.float32(T)-old)*np.float32(w);d=abs(new-old);print('ridges changed more than 20 m on',round(float((d>20).mean()*655.36),1),'km2, up to',round(float(d.max())),'m')
 if d.max()>.2:
  # shading is updated by the difference, which keeps the look of the original bake
  def shade(h):
   gz,gx=np.gradient(blur(h,.7),8);n=np.sqrt(1+gx*gx+gz*gz)
   with ThreadPoolExecutor(6) as p:
    s=[p.submit(march,h,8,v,9000,1.09) for v in SUNS];o=[p.submit(openness,h,8,(16,40,100,250,600),k) for k in range(8)]
    return [-127*gx/n,-127*gz/n,-255*sum(r.result() for r in o)],[255*r.result() for r in s]
  (n0,s0),(n1,s1)=shade(old),shade(new);dn=np.stack([a-c for a,c in zip(n1,n0)],2);ds=np.stack([a-c for a,c in zip(s1,s0)],2);near=nd.binary_dilation(d>.2,iterations=4)
  def patch(f,delta,mask,q=85,sub=2):
   a=np.asarray(Image.open(dist+f).convert('RGB'),dtype='f');Image.fromarray(np.uint8(np.clip(a+delta*mask[:,:,None],0,255))).save(dist+f,quality=q,subsampling=sub)
  patch('alps.jpg',dn,near);patch('sun.jpg',ds,np.ones_like(near),90,0)
  M=Image.open(dist+'granite.jpg').size[0];k=(np.arange(M)+.5)*18000/M;at=np.meshgrid((k-8000+11600)/8,(k-6000+11000)/8,indexing='ij')
  patch('granite.jpg',np.stack([nd.map_coordinates(dn[:,:,c],at,order=1) for c in range(3)],2),nd.map_coordinates(np.float32(near),at,order=1))
  save('alps.png',new,b*0)
 # error in metres of each terrain tile, 25.6 km down to 800 m
 out=[]
 for l in range(6):
  n=2**l;step=25600/n/64/8;c=np.arange(0,64*n+1)*step;v=nd.map_coordinates(new,np.meshgrid(np.minimum(c,3199),np.minimum(c,3199),indexing='ij'),order=1)
  i=np.arange(3200)/step;e=abs(nd.map_coordinates(v,np.meshgrid(i,i,indexing='ij'),order=1)-new);m=3200//n
  out.append(np.percentile(e.reshape(n,m,n,m).transpose(0,2,1,3).reshape(n,n,-1),99.8,axis=2).ravel())
 np.uint8(np.clip(np.concatenate(out),0,255)).tofile(dist+'lod.bin')
# --- Chamonix: x -2000..2096, z -5096..-1000 at 1 m ----------------------------
def ring(g):return [(p[0]-1e6,6.54e6-p[1]) for p in g[0][0][:-1]]
def area(p):return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(p,p[1:]+p[:1]))/2
def clip(p,n,d): # part of a polygon with p.n >= d
 o=[]
 for a,b in zip(p,p[1:]+p[:1]):
  s,t=a[0]*n[0]+a[1]*n[1]-d,b[0]*n[0]+b[1]*n[1]-d
  if s>=0:o.append(a)
  if s*t<0:o.append((a[0]+(b[0]-a[0])*s/(s-t),a[1]+(b[1]-a[1])*s/(s-t)))
 return o
def fit(p,P,h):
 """best of flat and two gable directions: residual, slope, ridge normal, ridge offset, height"""
 e=max(zip(p,p[1:]+p[:1]),key=lambda q:(q[0][0]-q[1][0])**2+(q[0][1]-q[1][1])**2);l=np.hypot(e[1][0]-e[0][0],e[1][1]-e[0][1]) or 1
 u=((e[1][0]-e[0][0])/l,(e[1][1]-e[0][1])/l);m=np.median(h);best=(abs(h-m).mean(),0,u,0,m)
 for n in(u,(-u[1],u[0])):
  t=P[:,0]*n[0]+P[:,1]*n[1];lo,hi=t.min(),t.max()
  if hi-lo<4:continue
  for f in(0,.35,.42,.5,.58,.65,1):
   d=lo+(hi-lo)*f;x=abs(t-d);k=-np.cov(x,h)[0,1]/(x.var()+1e-6);k=min(max(k,0),1.3);H=np.median(h+k*x);r=abs(h-H+k*x);r=np.minimum(r,3).mean()
   if r<best[0]*.86 and k>.1:best=(r,k,n,d,H)
 return best
def pieces(p,P,h,deep=0):
 b=fit(p,P,h);A=abs(area(p))
 if deep<3 and b[0]>.6 and A>90 and len(h)>40:
  u=b[2];tries=[]
  for n in(u,(-u[1],u[0])):
   t=P[:,0]*n[0]+P[:,1]*n[1]
   for f in(.33,.5,.67):
    d=t.min()+(t.max()-t.min())*f;m=t>=d;q,r=clip(p,n,d),clip(p,(-n[0],-n[1]),-d)
    if min(m.sum(),(~m).sum())<15 or len(q)<3 or len(r)<3:continue
    tries.append(((fit(q,P[m],h[m])[0]*m.sum()+fit(r,P[~m],h[~m])[0]*(~m).sum())/len(h),q,r,m))
  if tries:
   c=min(tries,key=lambda t:t[0])
   if c[0]<b[0]*.75:return pieces(c[1],P[c[3]],h[c[3]],deep+1)+pieces(c[2],P[~c[3]],h[~c[3]],deep+1)
 return [(p,b)]
def house(a):
 p,P,h,y0,seed,lum=a;o=[];parts=pieces(p,P,h);n=len(parts)
 for q,(r,k,u,d,H) in parts:
  for s in((1,-1) if k else (1,)):
   c=clip(q,(u[0]*s,u[1]*s),d*s) if k else q
   if len(c)<3 or abs(area(c))<1.5:continue
   if area(c)<0:c=c[::-1]
   o.append([v for x,z in c for v in(round(x*10),round(z*10),round((H-k*abs(x*u[0]+z*u[1]-d))*10))])
 return [seed,round(y0*10),int(n==1),lum,o],sum(b[0]*abs(area(q)) for q,b in parts)/max(1,sum(abs(area(q)) for q,_ in parts))
def town():
 S,G=[np.block([[load(f't{i}{j}.{l}.bil').reshape(2048,2048) for i in(0,1)] for j in(1,0)]) for l in('MNS','MNT')]
 O=np.concatenate([np.concatenate([np.asarray(Image.open(os.path.join(cache,f'o{i}{j}.jpg')).convert('RGB'),dtype='f')/255 for i in(0,1)],1) for j in(1,0)],0)
 S=np.where(S<300,G,S);X0,Z0=-2000,-5096
 fs=[f for i in(0,1) for f in json.load(open(os.path.join(cache,f'b{i}.json')))['features']]
 seen,jobs,mask=set(),[],np.zeros(G.shape,'u1');spec=json.load(open(dist+'station.json'));own=np.zeros(G.shape,'u1')
 for q in spec['parts']:
  if q['t']=='prism' and q.get('s')==2 and np.mean(q['y1'])-np.mean(q['y0'])>2:cv2.fillPoly(own,[np.int32([[(x-X0)*8,(z-Z0)*8] for x,z in q['p']])],1,shift=3)
 for f in fs:
  k=f['properties']['cleabs']
  if k in seen:continue
  seen.add(k);p=ring(f['geometry']['coordinates'])
  c=[p[0]]
  for v in p[1:]: # drop digitising noise
   if np.hypot(v[0]-c[-1][0],v[1]-c[-1][1])>.4:c.append(v)
  p=c;x=[v[0]-X0 for v in p];z=[v[1]-Z0 for v in p]
  if len(p)<3 or abs(area(p))<9 or min(x)<2 or min(z)<2 or max(x)>4093 or max(z)>4093:continue
  x0,z0=int(min(x)),int(min(z));w,H=int(max(x))-x0+2,int(max(z))-z0+2;m=np.zeros((H,w),'u1');cv2.fillPoly(m,[np.int32([[(a-x0)*8,(b-z0)*8] for a,b in zip(x,z)])],1,shift=3)
  sl=(slice(z0,z0+H),slice(x0,x0+w))
  if (own[sl]&m).sum()>.25*m.sum():mask[sl]|=m;continue
  mask[sl]|=m;i=cv2.erode(m,np.ones((3,3),'u1'),borderValue=0)
  if i.sum()<8:i=m
  zz,xx=np.nonzero(i);h=S[sl][zz,xx];g=G[sl][m>0];y0=float(g.min())
  ok=h>np.median(g)+1.6
  if ok.sum()<4: # new or vanished in the survey flight
   e=f['properties'].get('hauteur') or 0
   if e<2 or ok.sum()==0 and e<4:continue
   h=np.full(len(h),float(np.median(g))+e);ok=h>0
  P=np.stack([xx+x0+X0+.5,zz+z0+Z0+.5],1)[ok];h=h[ok];good=abs(h-np.median(h))<9;lum=int(255*O[sl][zz,xx].mean())
  jobs.append((p,P[good],np.float64(h[good]),y0-1.2,int(k[-6:])%997,lum))
 with ProcessPoolExecutor(6,mp_context=multiprocessing.get_context('fork')) as ex:r=list(ex.map(house,jobs,chunksize=100))
 json.dump([a for a,_ in r],open(dist+'houses.json','w'),separators=(',',':'));print(len(r),'houses, roof error median',round(float(np.median([e for _,e in r])),2),'m, 95 %',round(float(np.percentile([e for _,e in r],95)),2),'m')
 # treetops
 zz,xx=np.indices(G.shape,dtype='f');a=(xx+X0+153.1)*.569+(zz+Z0+2732.4)*.8223;b=-(xx+X0+153.1)*.8223+(zz+Z0+2732.4)*.569
 canopy=S-G;line=(abs(b)<9)&(a>-20)&(a<2170);canopy[line&(canopy>14)]=0;canopy[canopy>48]=0
 for lo,hi in((1370,1436),(1666,1704),(1900,1942)):canopy[(a>lo)&(a<hi)&(abs(b)<15)]=0
 canopy[cv2.dilate(mask,np.ones((5,5),'u1'))>0]=0
 c=nd.median_filter(canopy,3);s=blur(c,.7);top=(s==nd.maximum_filter(s,5))&(c>3.5)&(nd.uniform_filter(np.float32(c>2),3)>.6)
 zi,xi=np.nonzero(top);h=nd.maximum_filter(c,3)[zi,xi];rgb=np.stack([nd.uniform_filter(O[:,:,k],3)[zi,xi] for k in range(3)],1);lum=rgb.mean(1);y=G[zi,xi]
 local=nd.map_coordinates(blur(O.mean(2),40)[::16,::16],[zi/16,xi/16],order=1)
 bare=(rgb[:,1]-rgb[:,2]>.055)&(lum>local*.95)|((lum>.42)&(h<14)) # bright or yellowish green in summer: broadleaf and larch
 key=(zi//128)*32+xi//128;o=np.argsort(key,kind='stable');rec=np.zeros(len(o),dtype=[('x','<u2'),('z','<u2'),('y','<u2'),('h','u1'),('k','u1')])
 rng=np.random.default_rng(3);rec['x']=np.round((xi+rng.random(len(xi))*.9)*16)[o];rec['z']=np.round((zi+rng.random(len(zi))*.9)*16)[o];rec['y']=np.round(y*10)[o];rec['h']=np.clip(h*4,0,255)[o];rec['k']=(bare*128+rng.integers(0,128,len(o)))[o]
 rec.tofile(dist+'trees.bin');print(len(rec),'trees,',round(float(bare.mean()),2),'bare in winter, median height',round(float(np.median(h)),1))
 # ground for close views, and the draped surface kept for distant ones without houses and pylons
 near=cv2.dilate(mask,np.ones((5,5),'u1'))>0;surface=np.where(line&(S-G>14)|(S-G>48),G,S)
 for lo,hi in((1370,1436),(1666,1704),(1900,1942)):surface=np.where((a>lo)&(a<hi)&(abs(b)<15),G,surface)
 half=lambda m:m.reshape(2048,2,2048,2).mean((1,3));g2,s2,n2=half(G),half(surface),half(np.float32(near))>.3
 old,bb=png('town.png');fix=n2|(abs(old-half(S))>9)&(abs(s2-half(S))>5);save('town.png',np.where(fix,g2,old),bb)
 h=blur(g2,.5)
 def sun(v):
  v=np.array(v)/np.hypot(v[0],v[2]);vis=np.ones_like(h);t=2.;z,x=np.indices(h.shape,dtype='f')
  while t<260:
   s=nd.map_coordinates(s2,[z+v[2]*t/2,x+v[0]*t/2],order=1,mode='nearest');vis=np.minimum(vis,ramp(.5+(h+.3+v[1]*t-s)/(.6+.03*t)));t=t*1.09+1
  return vis
 def sky(k):
  c,s=np.cos(k*np.pi/4),np.sin(k*np.pi/4);o=np.zeros_like(h);z,x=np.indices(h.shape,dtype='f')
  for r in(3,7,15,35,90):o=np.maximum(o,(nd.map_coordinates(s2,[z+s*r/2,x+c*r/2],order=1,mode='nearest')-h)/r)
  return o/np.sqrt(1+o*o)/8
 with ThreadPoolExecutor(6) as ex:
  u=[ex.submit(sun,v) for v in SUNS];w=[ex.submit(sky,k) for k in range(8)];suns=[q.result() for q in u];ao=1-.8*sum(q.result() for q in w)
 save('ground.png',h,np.uint8(ramp(ao)*255));Image.fromarray(np.uint8(np.stack(suns,2)*255)).save(dist+'groundS.jpg',quality=88,subsampling=0)
if __name__=='__main__':
 with ThreadPoolExecutor(6) as t:list(t.map(get,jobs))
 a=[multiprocessing.get_context('fork').Process(target=f) for f in(ridges,town)]
 for p in a:p.start()
 for p in a:p.join()
 if any(p.exitcode for p in a):sys.exit(1)
