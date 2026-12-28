"""Bakes the survey insets for the lower cable car: ground without the lumps that LiDAR leaves for pylons, cables and stations.
usage: python tools/station.py && python tools/midi.py [cache] && python tools/sites.py [cache]   (numpy, scipy, Pillow)
<name>.png  RG elevation in decimetres, B structure height above ground in decimetres
<name>N.jpg left: normal x, normal z, sky visibility. right: morning, afternoon, alpenglow sunlight
<name>C.jpg R photograph luminance, matched to aerial.jpg at the edges"""
import json,os,subprocess,sys
from concurrent.futures import ProcessPoolExecutor,ThreadPoolExecutor
import multiprocessing
import numpy as np,scipy.ndimage as nd
from PIL import Image,ImageDraw
dist=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../dist/')
cache=sys.argv[1] if len(sys.argv)>1 else '/tmp/midi-cache';os.makedirs(cache,exist_ok=True)
SITES=dict(line=(470,-1670,840,1536,1),val=(-405,-2981,512,1024,2)) # x, z, size, pixels, id in station.json
ramp=lambda a:np.clip(a,0,1);blur=nd.gaussian_filter
def get(args):
 name,layer,X,Z,s,n,fmt=args;f=os.path.join(cache,name)
 if not os.path.exists(f):
  subprocess.run(['curl','-fLsS','--retry','2',f'https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS={layer}&CRS=EPSG:2154&BBOX={1000000+X},{6540000-Z-s},{1000000+X+s},{6540000-Z}&WIDTH={n}&HEIGHT={n}&FORMAT={fmt}&STYLES=','-o',f+'.part'],check=True);os.replace(f+'.part',f)
 return f
lid='IGNF_LIDAR-HD_%s_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93'
def grid(f,k):
 a=np.asarray(Image.open(dist+f),dtype='f');return (a[:,:,0]*256+a[:,:,1])/10
alps=grid('alps.png',0);local=(np.asarray(Image.open(dist+'survey.jpg'),dtype='f')-128)/13;spec=json.load(open(dist+'station.json'))
def base(x,z):
 a=nd.map_coordinates(alps,[(z+11600)/8,(x+11000)/8],order=1,mode='nearest')
 return a+nd.map_coordinates(local,[(z+5376)/2,(x+2048)/2],order=1)
def bake(name):
 X0,Z0,size,N,sid=SITES[name];D=size/N
 S,G=[np.fromfile(os.path.join(cache,f'{name}.{l}.bil'),'f').reshape(N,N) for l in('MNS','MNT')]
 zz,xx=np.indices((N,N),dtype='f')*D;xx+=X0;zz+=Z0
 def poly(p,grow=0):
  im=Image.new('L',(N*2,N*2));ImageDraw.Draw(im).polygon([((x-X0)*2/D,(z-Z0)*2/D) for x,z in p],fill=255)
  m=np.asarray(im.resize((N,N),Image.Resampling.BOX))>110
  return nd.binary_dilation(m,iterations=int(grow/D)) if grow else m
 parts=[p for p in spec['parts'] if p.get('s')==sid]
 # Instanced trees and BD TOPO buildings stand on bare ground here.
 # Keep small amounts of surface detail above the forest on rock.
 a=(xx+153.1)*.569+(zz+2732.4)*.8223;b=-(xx+153.1)*.8223+(zz+2732.4)*.569
 h=np.where((G>2180)&(abs(S-G)<1.65),S,G)
 h=np.where(h>500,h,base(xx,zz))
 for lo,hi in((1374,1436),(1666,1704),(1900,1942)):h=np.where((a>lo)&(a<hi)&(abs(b)<14),G,h)
 for x,z in((760,-1431),(838,-1317),(888,-1245),(917,-1204),(980,-1115),(557,-1722)):h=np.where(np.hypot(xx-x,zz-z)<6,G,h)
 near=np.zeros_like(h,bool);top=np.zeros_like(h)
 for p in parts:
  if p['t']!='prism':continue
  m=poly(p['p']);y=np.mean(p['y1']);top=np.where(m,np.maximum(top,y),top)
  if y-np.mean(p['y0'])>3:near|=m
 near=nd.binary_dilation(near,iterations=int(5/D));h=np.where(near,G,h)
 h=np.where(near&(top>0),np.minimum(h,G-.3),h)
 if name=='val': # level dock pit in front of the bays
  pit=(a>-1)&(a<9)&(b>-6.6)&(b<6.6);h=np.where(pit,1030.9,h)
 else:
  pl=(xx>1050)&(xx<1100)&(zz>-975)&(zz<-930);h=np.where(pl&near,np.minimum(h,2306.2),h)
 e=np.minimum.reduce([xx-X0,zz-Z0,X0+size-D-xx,Z0+size-D-zz]);f=ramp(e/(size*.06));f=f*f*(3-2*f)
 B=base(xx,zz);h=B+(h-B)*f
 dm=np.uint16(np.round(h*10));q=dm/10;build=np.uint8(np.clip((top-q)*10,0,255)*(top>0))
 Image.fromarray(np.uint8(np.stack((dm>>8,dm%256,build),2))).save(dist+name+'.png',optimize=True)
 surf=q+build/10
 def sample(x,z):
  n=nd.map_coordinates(surf,[(z-Z0)/D,(x-X0)/D],order=1,mode='nearest');far=base(x,z)
  return np.where((x>=X0)&(z>=Z0)&(x<X0+size-2*D)&(z<Z0+size-2*D),n,far)
 def sun(v):
  v=np.array(v)/np.hypot(v[0],v[2]);vis=np.ones_like(h);t=1.
  while t<9000:
   vis=np.minimum(vis,ramp(.5+((h+.35+v[1]*t)-sample(xx+v[0]*t,zz+v[2]*t))/(.35+.018*t)));t*=1.06 if t>12 else 1;t+=.6
  return blur(vis,.6)
 def sky(k):
  c,s=np.cos(k*np.pi/5),np.sin(k*np.pi/5);o=np.zeros_like(h)
  for r in(1.5,3,6,12,25,50,100):o=np.maximum(o,(sample(xx+c*r,zz+s*r)-h)/r)
  return o/np.sqrt(1+o*o)/10
 with ThreadPoolExecutor(5) as t: # scipy releases the interpreter lock
  s=[t.submit(sun,v) for v in((1,.74,.34),(-1,.57,0),(-1,.255,.32))];o=[t.submit(sky,k) for k in range(10)]
  suns=[r.result() for r in s];ao=sum(r.result() for r in o)*.8
 gz,gx=np.gradient(blur(h,.8),D);n=np.sqrt(1+gx*gx+gz*gz)
 rgb=lambda *c:np.uint8(np.clip(np.stack(c,2)*255,0,255))
 Image.fromarray(np.hstack([rgb((128-127*gx/n)/255,(128-127*gz/n)/255,1-ao),rgb(*suns)])).save(dist+name+'N.jpg',quality=92,subsampling=0)
 P=np.asarray(Image.open(os.path.join(cache,name+'.jpg')).convert('L'),dtype='f')/255;M=P.shape[0]
 A=np.asarray(Image.open(dist+'aerial.jpg').convert('L'),dtype='f')/255;i=np.indices((M,M),dtype='f')*size/M
 low=nd.map_coordinates(A,[(i[0]+Z0+8000)*A.shape[0]/18000,(i[1]+X0+6000)*A.shape[0]/18000],order=1)
 r=12*M/size;lum=blur(low,r)+(P-blur(P,r))*1.05
 Image.fromarray(np.uint8(ramp(lum)*255)).convert('RGB').save(dist+name+'C.jpg',quality=86)
 return name,float(h.min()),float(h.max()),float(build.max()/10),[round(float(s.mean()),2) for s in suns]
jobs=[(f'{n}.{l}.bil',lid%l,X,Z,s,N,'image/x-bil;bits=32') for n,(X,Z,s,N,_) in SITES.items() for l in('MNS','MNT')]+[(n+'.jpg','ORTHOIMAGERY.ORTHOPHOTOS',X,Z,s,2048,'image/jpeg') for n,(X,Z,s,N,_) in SITES.items()]
with ThreadPoolExecutor(6) as t:list(t.map(get,jobs))
with ProcessPoolExecutor(2,mp_context=multiprocessing.get_context('fork')) as p:
 for r in p.map(bake,SITES):print(r)
