"""Bake the Grands Mulets outcrop from a 768² IGN LiDAR HD MNS survey.
Use python tools/refuge.py /path/to/hut.bil before tools/mulets.py.
Input is float32 little-endian, WMS image/x-bil, EPSG:2154 bounds
999240,6536796,999624,6537180 at 0.5 m, north row first.
"""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
from check import dist

def saturate(x):return np.clip(x,0.,1.)
def bake(path):
 surface=np.fromfile(path,'<f4').reshape(768,768)
 assert surface.min()>2600 and surface.max()<3300
 z,x=np.mgrid[0:768,0:768]*.5
 # Strip the roof already rendered by village.js. Retain the surveyed
 # rock on both sides, blending at the perimeter of the foundation.
 dx=x-196.9
 dz=z-200.6
 side=np.abs(.914*dx+.406*dz)
 end=np.abs(.914*dz-.406*dx)
 pad=saturate(1-np.maximum(side-5.3,end-10.9)/2.6)
 pad=pad*pad*(3-2*pad)
 rock=surface-pad*np.maximum(0,surface-3045.)
 # Raster observations are at cell centres. Mesh origin is a grid node.
 rows,cols=np.mgrid[208:592,200:584]
 def sample(data,r,c):return map_coordinates(data,[r-.5,c-.5],order=1,mode='nearest')
 h=sample(rock,rows,cols)
 d=np.uint16(np.round(h*10))
 Image.fromarray(np.uint8(np.stack((d>>8,d%256,d*0),2))).save(dist/'hut.png',optimize=True)
 # Survey normals and sky visibility, retaining the surrounding 96 m
 # of survey for local horizons and the wider massif for distant shadows.
 gz,gx=np.gradient(gaussian_filter(h,.83),.5)
 n=np.sqrt(1+gx*gx+gz*gz)
 ao=np.zeros_like(h)
 for a in np.arange(12)*np.pi/6:
  high=np.zeros_like(h)
  for t in (1,2.5,5,11,22,44,88):
   rise=sample(rock,rows+np.sin(a)*t*2,cols+np.cos(a)*t*2)-h
   high=np.maximum(high,rise/t)
  ao+=high/np.sqrt(1+high*high)/12
 normal=np.stack([.502-.498*gx/n,.502-.498*gz/n,1-.72*ao],2)
 sun=np.asarray(Image.open(dist/'sun.jpg'),dtype='f')/255
 x,z=cols*.5-760,rows*.5+2820
 light=[]
 for i,(vx,vy,vz) in enumerate([(1,.74,.34),(-1,.57,0),(-1,.255,.32)]):
  vx,vy,vz=np.array([vx,vy,vz])/np.hypot(vx,vz)
  wide=map_coordinates(sun[:,:,i],[(z+11600)*len(sun)/25600-.5,(x+11000)*len(sun)/25600-.5],order=1)
  vis=np.ones_like(h)
  t=1.
  while t<92:
   clear=h+.45+t*vy-sample(rock,rows+2*t*vz,cols+2*t*vx)
   vis=np.minimum(vis,saturate(.5+clear/(.38+.019*t)))
   t=t*1.07+.45
  light.append(gaussian_filter(np.minimum(vis,wide+.16),.65))
 atlas=np.hstack([normal,np.stack(light,2)])
 Image.fromarray(np.uint8(saturate(atlas)*255)).save(dist/'hutN.jpg',quality=93,subsampling=0)
 print('Grands Mulets survey %.1f–%.1f m'%(h.min(),h.max()))

if __name__=='__main__':bake(sys.argv[1])
