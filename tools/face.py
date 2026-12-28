"""Bakes the 1.5 m relief of the walls below the Aiguille du Midi and its neighbours (x 300..3372, z -830..2242).
usage: python tools/station.py && python tools/face.py [cache dir], before tools/midi.py   (numpy, scipy, Pillow)
face.png  RG elevation in decimetres, B sky visibility. faceS.jpg morning, afternoon, alpenglow sunlight"""
import json,os,subprocess,sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np,scipy.ndimage as nd
from PIL import Image
dist=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../dist/')
cache=sys.argv[1] if len(sys.argv)>1 else '/tmp/midi-cache';os.makedirs(cache,exist_ok=True)
X0,Z0,N,D=300,-830,2048,1.5
ramp=lambda a:np.clip(a,0,1);blur=nd.gaussian_filter
def get(l):
 f=os.path.join(cache,f'face.{l}.bil')
 if not os.path.exists(f):
  subprocess.run(['curl','-fLsS','--retry','2',f'https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=IGNF_LIDAR-HD_{l}_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93&CRS=EPSG:2154&BBOX={1000000+X0},{6540000-Z0-3072},{1003072+X0},{6540000-Z0}&WIDTH={N}&HEIGHT={N}&FORMAT=image/x-bil;bits=32&STYLES=','-o',f+'.part'],check=True);os.replace(f+'.part',f)
 return np.fromfile(f,'f').reshape(N,N)
with ThreadPoolExecutor(2) as t:S,G=t.map(get,('MNS','MNT'))
a=np.asarray(Image.open(dist+'alps.png'),dtype='f');alps=(a[:,:,0]*256+a[:,:,1])/10
base=lambda x,z:nd.map_coordinates(alps,[(z+11600)/8,(x+11000)/8],order=1,mode='nearest')
zz,xx=np.indices((N,N),dtype='f')*D;xx+=X0;zz+=Z0;B=base(xx,zz)
bad=(S<1000)|(abs(S-B)>150);S=np.where((G<1000)|(abs(G-B)>150),B,np.where(bad,G,S));print('gaps',round(float(bad.mean()*100),2),'%')
near=np.zeros((N,N),bool) # the cables show up as a curtain in the surface model
for g,*c in json.load(open(dist+'station.json'))['cables']:
 if g>1:continue
 for (ax,_,az),(bx,_,bz) in zip(c,c[1:]):
  x0,x1,z0,z1=min(ax,bx)-14,max(ax,bx)+14,min(az,bz)-14,max(az,bz)+14;i0,i1,j0,j1=[int(np.clip(v,0,N)) for v in((z0-Z0)/D,(z1-Z0)/D+1,(x0-X0)/D,(x1-X0)/D+1)]
  s=(slice(i0,i1),slice(j0,j1));t=np.clip(((xx[s]-ax)*(bx-ax)+(zz[s]-az)*(bz-az))/((bx-ax)**2+(bz-az)**2),0,1);near[s]|=np.hypot(xx[s]-ax-(bx-ax)*t,zz[s]-az-(bz-az)*t)<13
h=np.where(near&(S-G>1.5),G,S)
e=np.minimum.reduce([xx-X0,zz-Z0,X0+3069-xx,Z0+3069-zz]);f=ramp(e/130);f=f*f*(3-2*f);h=B+(h-B)*f
def sample(x,z):
 n=nd.map_coordinates(h,[(z-Z0)/D,(x-X0)/D],order=1,mode='nearest')
 return np.where((x>=X0)&(z>=Z0)&(x<X0+3069)&(z<Z0+3069),n,base(x,z))
def sun(v):
 v=np.array(v)/np.hypot(v[0],v[2]);vis=np.ones_like(h);t=2.5
 while t<9000:vis=np.minimum(vis,ramp(.5+(h+.8+v[1]*t-sample(xx+v[0]*t,zz+v[2]*t))/(.9+.018*t)));t=t*1.09+1
 return vis
def sky(k):
 c,s=np.cos(k*np.pi/4),np.sin(k*np.pi/4);o=np.zeros_like(h)
 for r in(3,6,12,25,50,110,250):o=np.maximum(o,(sample(xx+c*r,zz+s*r)-h)/r)
 return o/np.sqrt(1+o*o)/8
with ThreadPoolExecutor(6) as t:
 s=[t.submit(sun,v) for v in((1,.74,.34),(-1,.57,0),(-1,.255,.32))];o=[t.submit(sky,k) for k in range(8)];suns=[r.result() for r in s];ao=1-.72*sum(r.result() for r in o)
d=np.uint16(np.round(h*10));Image.fromarray(np.uint8(np.stack((d>>8,d%256,ramp(ao)*255),2))).save(dist+'face.png',optimize=True)
Image.fromarray(np.uint8(np.stack(suns,2)*255)).save(dist+'faceS.jpg',quality=88,subsampling=0)
print('face',h.min(),h.max(),'difference from the 8 m grid, 5-95 %',np.percentile(h-B,[1,5,50,95,99]).round(1),[round(float(q.mean()),2) for q in suns])
