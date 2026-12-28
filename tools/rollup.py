"""Combine the pre-baked valley and surround.py output using one regional grid."""
import numpy as np
from pathlib import Path
import scipy.ndimage as nd
from PIL import Image
import sys
regional,local,original,out=map(Path,sys.argv[1:])
def height(p):
 a=np.asarray(Image.open(p/'alps.png'),dtype='i4')
 return a[:,:,0]*256+a[:,:,1]
delta=height(local)-height(original)
reg=height(regional)
# Blend in full TINITALY elevations where the first pass had already changed
# the fallback. Preserve valid ground returns in the fine DEM corridor.
d=abs(delta)>0
print('Italian updates',d.sum(), 'cells, overlap with regional edits', ((reg!=height(original))&d).sum(),flush=True)
reg[d]=height(local)[d]
assert reg.max()<53000 and reg.min()>=0
# Blue was unused. The three light states now come from the separate light map.
Image.fromarray(np.uint8(np.stack([reg>>8,reg&255,np.zeros_like(reg)],2))).save(out/'alps.png',optimize=True)
def rgb(p,name,res=None):
 im=Image.open(p/name)
 if res:im=im.resize(res)
 return np.asarray(im,dtype='f')
a=rgb(regional,'granite.jpg')
b=rgb(local,'granite.jpg')
near=nd.gaussian_filter(nd.maximum_filter(d,9).astype('f'),1.8)
k=(np.arange(4096)+.5)*18000/4096
for i in range(0,4096,256):
 mask=nd.map_coordinates(near,np.meshgrid((k[i:i+256]+3600)/8,(k+5000)/8,indexing='ij'),order=1)
 a[i:i+256]+=(b[i:i+256]-a[i:i+256])*mask[:,:,None]
# Within Chamonix use the LiDAR sky visibility and 2m ground normals. Limit 
# shadow contrast under the canopy, which also receives real-time shadows.
gr=rgb(local,'ground.png')
gz,gx=np.gradient((gr[:,:,0]*256+gr[:,:,1])*.1,2)
norm=np.sqrt(1+gx*gx+gz*gz)
g=np.stack([128-127*gx/norm,128-127*gz/norm,211+(gr[:,:,2]-220)*.46],2)
x=(k-4000)/2;z=(k-2904)/2
i=np.where((z>=0)&(z<2047))[0];j=np.where((x>=0)&(x<2047))[0]
q=np.meshgrid(z[i],x[j],indexing='ij')
weight=np.clip(np.minimum.reduce([q[0],q[1],2047-q[0],2047-q[1]])/30,0,1)
for c in range(3):
 tile=a[i[0]:i[-1]+1,j[0]:j[-1]+1,c]
 tile+=(nd.map_coordinates(g[:,:,c],q,order=1)-tile)*weight
Image.fromarray(np.uint8(np.clip(a,0,255))).save(out/'granite.jpg',quality=90,optimize=True)
c=rgb(regional,'canopy.jpg')
cast=255-rgb(local,'groundS.jpg',(1024,1024))
tile=c[726:1750,1000:2024,1:]
r=np.minimum(np.arange(1024),np.arange(1024)[::-1])
edge=np.minimum(r[:,None],r[None,:]).clip(0,16)/16.
tile+=(np.maximum(tile*.81,cast[:,:,:2]*.74)-tile)*edge[:,:,None]
Image.fromarray(np.uint8(c)).save(out/'canopy.jpg',quality=86,subsampling=0,optimize=True)
old=np.fromfile(regional/'trees.bin','<u2').reshape(-1,3)
X,Z=old[:,:2].astype(float).T/3-[ [6000],[8000] ]
crop=(X>=-2000)&(X<2096)&(Z>=-5096)&(Z<-1000)
raw=np.fromfile(local/'trees.bin',dtype=[('x','<u2'),('z','<u2'),('y','<u2'),('h','u1'),('k','u1')])
new=np.uint16(np.round(np.stack([(raw['x']/16+4000)*3,(raw['z']/16+2904)*3,raw['h'].astype('i4')*5],1)))
new[:,2]|=np.uint16(raw['k']>=128)<<15
stems=np.concatenate([old[~crop],new])
X,Z=stems[:,:2].astype(float).T/3-[[6000],[8000]]
order=np.argsort(np.floor(X/160)*1000+np.floor(Z/160)+np.random.default_rng(411).random(len(X))*.8)
stems[order].astype('<u2').tofile(out/'trees.bin')
print('replaced',crop.sum(),'with',len(raw),'trees, including',(raw['k']>=128).sum(),'broadleaf/larch, total',len(stems),flush=True)
