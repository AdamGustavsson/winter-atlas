"""Bakes the 0.5 m Mont Blanc summit inset (x -586..438, z 6250..7274).
usage: python tools/summit.py [cache dir]   (numpy, scipy, Pillow)
The cache holds two IGN Géoplateforme WMS sheets, EPSG:2154 bounds 999414,6532726,1000438,6533750, 2048 x 2048:
 summit-mns.bil  IGNF_LIDAR-HD_MNS_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93, image/x-bil;bits=32
 summit.jpg      ORTHOIMAGERY.ORTHOPHOTOS
summit.png  RG elevation in decimetres
summitN.jpg left: normal x, normal z, sky visibility. right: morning, afternoon, alpenglow sunlight
summitC.jpg rock luminance, warm granite tint, snow cover"""
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np,scipy.ndimage as nd
from PIL import Image
dist=Path(__file__).resolve().parents[1]/'dist';cache=Path(sys.argv[1])
X0,Z0,N,D=-586,6250,2048,.5
blur=nd.gaussian_filter;ramp=lambda a:np.clip(a,0,1)
def step(a,b,x):t=ramp((x-a)/(b-a));return t*t*(3-2*t)
raw=np.fromfile(cache/'summit-mns.bil','<f4').reshape(N,N)
O=np.asarray(Image.open(cache/'summit.jpg').convert('RGB'),dtype='f')/255
assert raw.min()>4000 and raw.max()<4815,'LiDAR gap'
lum=O.mean(2)

# Rock is the only yellowish colour up here, even where the photograph is
# overexposed. Sunlit snow and ice stay a little blue, shaded snow much more so.
warm=blur(O[:,:,0]-O[:,:,2],1.2);yellow=blur((O[:,:,0]+O[:,:,1])/2-O[:,:,2],1.2)
rock=step(-.004,.022,yellow)
rock=blur(nd.median_filter(rock,5),.7)

# Climbers and stray returns stand on the snow for one summer day. Winter snow
# also bridges the narrow slots; the wide crevasses and bergschrunds stay open.
clean=nd.median_filter(raw,7)
h=np.where((raw-clean>.35)&(rock<.3),clean,raw)
r=5;y,x=np.ogrid[-r:r+1,-r:r+1]
bridged=nd.grey_closing(h,footprint=x*x+y*y<=r*r)
snowy=1-step(.15,.5,blur(rock,2))
h+=snowy*(blur(bridged,1.)-h)
h=blur(h,.55)
# The laser grazes the ice walls and leaves beads along them. Their run stays.
gz,gx=np.gradient(blur(h,1.5),D);wall=snowy*step(.9,1.6,blur(np.hypot(gx,gz),1.5))
h+=wall*(blur(nd.median_filter(h,11),1.)-h)

def cell(a,x,z):return nd.map_coordinates(a,[(z-Z0)/D-.5,(x-X0)/D-.5],order=1,mode='nearest')
a=np.asarray(Image.open(dist/'alps.png'),dtype='f');alps=(a[:,:,0]*256+a[:,:,1])/10
base=lambda x,z:nd.map_coordinates(alps,[(z+11600)/8,(x+11000)/8],order=1,mode='nearest')
zz,xx=np.indices((N,N),dtype='f')*D;xx+=X0;zz+=Z0
# The mesh reads grid nodes, the photographs and light maps read cell centres.
dm=np.uint16(np.rint(cell(h,xx,zz)*10))
Image.fromarray(np.uint8(np.stack((dm>>8,dm%256,dm*0),2))).save(dist/'summit.png',optimize=True)

xx+=D/2;zz+=D/2
def sample(x,z):
 near=cell(h,x,z);out=(x<X0)|(z<Z0)|(x>X0+N*D)|(z>Z0+N*D)
 return np.where(out,base(x,z),near) if out.any() else near
half=np.s_[::2,::2];H,X,Z=[q[half] for q in (blur(h,.8),xx,zz)]
def sun(v):
 v=np.array(v,'f')/np.hypot(v[0],v[2]);vis=np.ones_like(H);t=1.
 while t<9000 and (H.min()+v[1]*t<4815):
  vis=np.minimum(vis,ramp(.5+((H+.3+v[1]*t)-sample(X+v[0]*t,Z+v[2]*t))/(.35+.018*t)));t*=1.05 if t>12 else 1;t+=.5
 return nd.zoom(blur(vis,.5),2,order=1)
def sky(k):
 c,s=np.cos(k*np.pi/6),np.sin(k*np.pi/6);o=np.zeros_like(H)
 for r in(1.5,3,6,12,25,50,100):o=np.maximum(o,(sample(X+c*r,Z+s*r)-H)/r)
 return nd.zoom(o/np.sqrt(1+o*o)/12,2,order=1)
with ThreadPoolExecutor(6) as t:
 s=[t.submit(sun,v) for v in((1,.74,.34),(-1,.57,0),(-1,.255,.32))];o=[t.submit(sky,k) for k in range(12)]
 suns=[q.result() for q in s];ao=sum(q.result() for q in o)*.72
# Winter light picks out the wind-carved surface, so its fine relief is doubled in the shading.
fine=blur(h,.7);fine=fine+snowy*(1-wall)*1.2*np.clip(fine-blur(h,5),-.25,.25)
fine+=wall*(blur(h,2.)-fine)
gz,gx=np.gradient(fine,D);n=np.sqrt(1+gx*gx+gz*gz)
rgb=lambda *c:np.uint8(np.clip(np.stack(c,2)*255,0,255))
Image.fromarray(np.hstack([rgb((128-127*gx/n)/255,(128-127*gz/n)/255,1-ao),rgb(*suns)])).save(dist/'summitN.jpg',quality=91,subsampling=0)

# In winter only the steeper rock stays bare; ledges and gullies hold snow.
gz,gx=np.gradient(blur(h,1.4),D);up=1/np.sqrt(1+gx*gx+gz*gz)
hollow=ramp((blur(h,6)-h)*.5+.5)-.5
snow=np.maximum(1-rock,step(.60,.80,up+.35*hollow))
local=blur(lum*rock,10)/np.maximum(blur(rock,10),.02)
tone=ramp(.5+(lum-local)*1.8*rock)
tint=ramp((warm-.02)*4)
Image.fromarray(rgb(tone,tint,blur(snow,.8))).resize((1024,1024),Image.Resampling.BOX).save(dist/'summitC.jpg',quality=92,subsampling=0)
j=np.unravel_index(h.argmax(),h.shape)
print('summit',round(float(h.max()),1),'at',float(xx[j]),float(zz[j]),'lowest',round(float(h.min()),1),'rock %.3f bare %.3f'%(rock.mean(),1-snow.mean()),'sun',[round(float(q.mean()),2) for q in suns])
