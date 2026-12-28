"""Bakes the 0.5 m Aiguille du Midi inset (x 1111..1623, z 1299..1811).
usage: python tools/station.py && python tools/face.py [cache dir] && python tools/midi.py [cache dir]   (numpy, scipy, Pillow)
midi.png  RG elevation in decimetres, B empty to keep the file small
midiN.jpg left: normal x, normal z, sky visibility. right: morning, afternoon, alpenglow sunlight
midiC.jpg rock luminance, warm granite tint, snow cover"""
import json,os,subprocess,sys
from concurrent.futures import ProcessPoolExecutor
import multiprocessing
import numpy as np,scipy.ndimage as nd
from PIL import Image,ImageDraw
dist=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../dist/')
cache=sys.argv[1] if len(sys.argv)>1 else '/tmp/midi-cache';os.makedirs(cache,exist_ok=True)
X0,Z0,N,D=1111,1299,1024,.5
def get(name,layer,n,fmt):
 f=os.path.join(cache,name)
 if not os.path.exists(f):
  subprocess.run(['curl','-fLsS','--retry','2',f'https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS={layer}&CRS=EPSG:2154&BBOX=1001111,6538189,1001623,6538701&WIDTH={n}&HEIGHT={n}&FORMAT={fmt}&STYLES=','-o',f],check=True)
 return f
lid='IGNF_LIDAR-HD_%s_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93'
S=np.fromfile(get('mns.bil',lid%'MNS',N,'image/x-bil;bits=32'),'f').reshape(N,N)
G=np.fromfile(get('mnt.bil',lid%'MNT',N,'image/x-bil;bits=32'),'f').reshape(N,N)
O=np.asarray(Image.open(get('ortho.jpg','ORTHOIMAGERY.ORTHOPHOTOS',2560,'image/jpeg')).convert('RGB').resize((2048,2048),Image.Resampling.LANCZOS),dtype='f')/255
zz,xx=np.indices((N,N),dtype='f')*D;xx+=X0;zz+=Z0
ramp=lambda a:np.clip(a,0,1);blur=nd.gaussian_filter
def poly(p,grow=0):
 im=Image.new('L',(N*2,N*2));ImageDraw.Draw(im).polygon([((x-X0)*4,(z-Z0)*4) for x,z in p],fill=255)
 m=np.asarray(im.resize((N,N),Image.Resampling.BOX))>110
 return nd.binary_dilation(m,iterations=int(grow/D)) if grow else m
# ground: surface model minus cables, pits and buildings
h=np.where((S-G>1.5)&(xx>1440)&(zz>1572),G,S)
pit=(abs(xx-1405.5)<5)&(abs(zz-1592)<5);h=np.where(pit,nd.grey_closing(h,13),h)
spec=json.load(open(dist+'station.json'))
def cap(p,y,grow=.5,m=None):
 global h;k=poly(p,grow)
 h=np.where(k,np.minimum(h,y),h)
nord=[[1353,1500],[1378,1500],[1377.3,1512],[1374.5,1521],[1372,1529.5],[1350,1537],[1346,1540],[1337,1547],[1333,1541],[1342,1532],[1350,1526.5],[1351,1511]]
cap(nord,3774.5,1)
cap([[1347,1538],[1364,1531],[1377,1529],[1378,1535],[1364,1539],[1348,1544]],3776)
cap([[1375.8,1529.4],[1381.8,1527.6],[1384.6,1532],[1392,1545],[1389,1547],[1377,1535]],3775.4,1)
# LiDAR sees nothing under the roof edge on the north and west walls and bridges it with ramps
d=nd.distance_transform_edt(~poly(nord))*D
face=ramp((1356-xx)/6+0)*ramp((1552-zz)/6)+ramp((1504-zz)/4)*ramp((1392-xx)/6)
h=np.where((d<34)&(face>.05),np.minimum(h,3776-d*1.35+(1-ramp(face))*30),h)
under=(d<8)&((zz<1508)|(xx<1351))
h=np.where(under,np.maximum(h,3773.8-d*1.9),h) # rock shoulder carrying the foundations
cap([[1381.8,1585],[1386.5,1595.8],[1408.2,1585],[1403.3,1575.8],[1398.7,1573.6],[1390.1,1577.8]],3835.9,1)
cap([[1437.7,1581.2],[1441.7,1574],[1449,1568],[1438.3,1560.8],[1431.1,1566.2],[1431.1,1575.4]],3779,.5)
cap([[1397.5,1631.2],[1383.6,1639.5],[1379.1,1633.3],[1384.1,1627.5],[1392,1624]],3780,1)
cap([[1397.5,1631.2],[1403.6,1626.8],[1416.6,1626.3],[1407.3,1613.5],[1392.4,1624.3]],3781,.5)
cap([[1410,1619.6],[1451,1619],[1451,1624.4],[1410,1625]],3777.2,.5)
cap([[1449,1619],[1455.4,1617.4],[1460.4,1625.6],[1455,1630]],3776.8,.5)
# reintroduce fractured relief where interpolation left planar ramps
rng=np.random.default_rng(4)
def noise(s,sx=1):
 a=rng.standard_normal((int(N*D/s)+3,int(N*D/s/sx)+3)).astype('f');return nd.zoom(a,(N/(a.shape[0]-2),N/(a.shape[1]-2)),order=2)[:N,:N]
gz,gx=np.gradient(h,D);steep=np.hypot(gx,gz)
rough=blur(abs(nd.gaussian_laplace(h,1)),5);flat=ramp(1-rough/.35)*ramp((blur(steep,2)-1.7)/.6)
crag=-abs(noise(7))*1.5-abs(noise(3))*.7+noise(1.4)*.22
h=h+flat*(crag+1)
smooth_=ramp((.43-blur(abs(nd.gaussian_laplace(S,1.2)),3))/.09)*(1-ramp(flat*1.6))*((d>22)|(xx>1392)) # glacier and couloirs, also where the photograph is in shade
# feather to the 1.5 m walls around it
w=np.asarray(Image.open(dist+'face.png'),dtype='f');walls=(w[:,:,0]*256+w[:,:,1])/10
a=np.asarray(Image.open(dist+'alps.png'),dtype='f');alps=(a[:,:,0]*256+a[:,:,1])/10
base=nd.map_coordinates(walls,[(zz+830)/1.5,(xx-300)/1.5],order=1)
e=np.minimum.reduce([xx-X0,zz-Z0,X0+511.5-xx,Z0+511.5-zz]);f=ramp(e/45);f=f*f*(3-2*f)
h=base+(h-base)*f
# loggia cut in the west face of the Piton Central
if not any(p.get('tag')=='loggia' for p in spec['parts']):
 c=[]
 for z in(1564.5,1574.5):
  r=h[int((z-Z0)/D)];i=np.arange(int((1370-X0)/D),int((1400-X0)/D));c.append([X0+D*i[np.argmax(r[i]>3778)],z])
 (xa,za),(xb,zb)=c;print('loggia',c)
 spec['parts'].append(dict(t='prism',p=[[xa-1.4,za],[xb-1.4,zb],[xb+3,zb],[xa+3,za]],y0=3776.4,y1=3779.8,m='loggia',r='roof',tag='loggia'))
 json.dump(spec,open(dist+'station.json','w'),separators=(',',':'))
# structures for shadow casting
top=np.zeros_like(h)
for p in spec['parts']:
 if p.get('s')==3:continue  # Panoramic supports lie outside the summit grid
 if p['t']=='prism':m=poly(p['p']);y=np.mean(p['y1'])
 elif p['t']=='lathe':
  r=np.hypot(xx-p['c'][0],zz-p['c'][1])
  for q in p['prof']:top=np.where(r<=max(q[0],.3),np.maximum(top,q[1]),top)
  continue
 elif p['t']=='tube' or p['w']>1.2:
  (ax,ay,az),(bx,by,bz)=p['a'],p['b'];t=np.clip(((xx-ax)*(bx-ax)+(zz-az)*(bz-az))/((bx-ax)**2+(bz-az)**2),0,1)
  m=np.hypot(xx-ax-(bx-ax)*t,zz-az-(bz-az)*t)<(p.get('r') or p['w']/2);y=ay+(by-ay)*t+p.get('r',0)
 else:continue
 top=np.where(m,np.maximum(top,y),top)
dm=np.uint16(np.round(h*10));q=dm/10
build=np.uint8(np.clip((top-q)*10,0,255))
Image.fromarray(np.uint8(np.stack((dm>>8,dm%256,dm*0),2))).save(dist+'midi.png',optimize=True)
surf=q+build/10
def sample(x,z):
 i=np.clip((x-X0)/D,0,N-1),np.clip((z-Z0)/D,0,N-1)
 near=nd.map_coordinates(surf,[i[1],i[0]],order=1)
 far=np.where((x>300)&(x<3369)&(z>-830)&(z<2239),nd.map_coordinates(walls,[(z+830)/1.5,(x-300)/1.5],order=1,mode='nearest'),nd.map_coordinates(alps,[(z+11600)/8,(x+11000)/8],order=1,mode='nearest'))
 return np.where((x>=X0)&(z>=Z0)&(x<X0+511)&(z<Z0+511),near,far)
def sunlight(v):
 v=np.array(v)/np.hypot(v[0],v[2]);vis=np.ones_like(h);t=1.
 while t<9000:
  clear=(h+.35+v[1]*t)-sample(xx+v[0]*t,zz+v[2]*t)
  vis=np.minimum(vis,ramp(.5+clear/(.35+.018*t)));t*=1.045 if t>12 else 1;t+=.5
 return blur(vis,.6)
def horizon(ks):
 ao=np.zeros_like(h)
 for k in ks:
  c,s=np.cos(k*np.pi/6),np.sin(k*np.pi/6);hor=np.zeros_like(h)
  for r in(1.5,3,6,12,25,50,100):hor=np.maximum(hor,(sample(xx+c*r,zz+s*r)-h)/r)
  ao+=hor/np.sqrt(1+hor*hor)/12
 return ao
with ProcessPoolExecutor(5,mp_context=multiprocessing.get_context('fork')) as pool:
 a=[pool.submit(sunlight,v) for v in[(1,.74,.34),(-1,.57,0),(-1,.255,.32)]];b=[pool.submit(horizon,range(i,12,2)) for i in(0,1)]
 suns=[q.result() for q in a];ao=sum(q.result() for q in b)*.72
g=blur(h,.6);gz,gx=np.gradient(g,D);n=np.sqrt(1+gx*gx+gz*gz)
def rgb(*a):return np.uint8(np.clip(np.stack(a,2)*255,0,255))
nor=rgb((128-127*gx/n)/255,(128-127*gz/n)/255,1-ao)
Image.fromarray(np.hstack([nor,rgb(*suns)])).save(dist+'midiN.jpg',quality=93,subsampling=0)
lum=O.mean(2);sat=O.max(2)-O.min(2)
up=nd.zoom(1/n,2,order=1)
loc=blur(lum,14);det=ramp(.5+(lum-loc)*2.1)
warm=ramp((blur(O[:,:,0]-O[:,:,2],3)-.01)*6)
snow=ramp((blur(lum,1)-.72)*6)*ramp(1.25-blur(sat,1.5)*14)*ramp((up-.42)*5)
snow=np.maximum(snow,nd.zoom(blur(smooth_,1.5),2,order=1)*ramp((up-.44)*7))
Image.fromarray(rgb(det,warm,snow)).save(dist+'midiC.jpg',quality=86,subsampling=0)
print('ground',h.min(),h.max(),'structures',build.max()/10,[round(float(s.mean()),2) for s in suns])
