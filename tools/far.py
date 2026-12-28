"""Sunlight on the regional map for the three light settings.
usage: python tools/far.py   (numpy, scipy, Pillow)
farSun.jpg  morning, afternoon and alpenglow in RGB, from the heights in far.png"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

dist=Path(__file__).resolve().parents[1]/'dist'
a=np.asarray(Image.open(dist/'far.png'),dtype='f')
D,N,OUT=50.,len(a),1024
h=(256*a[:,:,0]+a[:,:,1])/10
def sun(v):
 """Sunlit fraction of every cell. The edge of the shadow softens with distance."""
 v=np.array(v)/np.hypot(v[0],v[2]);lit=np.ones_like(h);z,x=np.indices(h.shape,dtype='f');t=D
 while t<14000:
  over=nd.map_coordinates(h,[z+v[2]*t/D,x+v[0]*t/D],order=1,mode='nearest')
  lit=np.minimum(lit,np.clip(.5+(h+2+v[1]*t-over)/(8+.03*t),0,1));t=t*1.06+D*.4
 return lit
with ThreadPoolExecutor() as pool:maps=list(pool.map(sun,[(1,.74,.34),(-1,.57,0),(-1,.255,.32)]))
rgb=Image.fromarray(np.uint8(255*np.stack(maps,2)+.5)).resize((OUT,OUT),Image.BOX if N%OUT==0 else Image.LANCZOS)
rgb.save(dist/'farSun.jpg',quality=74)
# Compare with the finer shadows where both exist.
near=np.asarray(Image.open(dist/'sun.jpg').resize((512,512),Image.BOX),dtype='f')/255
i=((np.arange(512)+.5)*50)/75
z,x=np.meshgrid(i+(37200-11600)/75-.5,i+(36600-11000)/75-.5,indexing='ij')
got=np.asarray(rgb,dtype='f')/255
for k,name in enumerate(['morning','afternoon','alpenglow']):
 g=nd.map_coordinates(got[:,:,k],[z,x],order=1);print(name,'agreement with the detailed map %.2f'%np.corrcoef(g.ravel(),near[:,:,k].ravel())[0,1])
