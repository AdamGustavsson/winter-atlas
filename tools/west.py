"""Rebuild the half-metre Aiguille west face from IGN Géoplateforme.

The cache holds two 1536 m sheets starting at local (255,1210) plus
a 1024 m ground model at (352,1472), all sampled at 0.5 m.
"""
import sys
from pathlib import Path
import numpy as np
from scipy import ndimage as nd
from PIL import Image

cache=Path(sys.argv[1])
out=Path(__file__).resolve().parents[1]/'dist'
crop=np.s_[524:2572,194:2242]
surface=np.fromfile(cache/'wall.bil','<f4').reshape(3072,3072)[crop]
bare=np.fromfile(cache/'westmnt.bil','<f4').reshape(2048,2048)
photo=np.asarray(Image.open(cache/'wall.jpg').convert('L'),dtype='f')[crop]
z,x=np.mgrid[1472:2496:.5,352:1376:.5].astype('f')
rock=np.where((bare>500)&((np.hypot(x-1300,z-2190)<15)|(np.hypot(x-1225,z-1995)<21)),bare,surface)
assert np.min(rock)>500 and np.max(rock)<4100
blur=nd.gaussian_filter
def byte(a):return np.uint8(np.clip(a,0,255))
def save(name,channels):
 Image.fromarray(byte(np.stack(channels,2))).save(out/name,quality=91,subsampling=0)

h=np.uint16(np.rint(blur(rock,.51)*10))
Image.fromarray(np.stack((byte(h>>8),byte(h%256),np.zeros_like(h,'u1')),2)).save(out/'west.png')
h=blur(rock,1.02)[::2,::2]
gz,gx=np.gradient(h)
norm=np.sqrt(1+gx*gx+gz*gz)
ao=np.zeros_like(h)
for i,j in [(0,1),(1,0),(0,-1),(-1,0),(1,1),(-1,-1),(1,-1),(-1,1)]:
 horizon=np.zeros_like(h)
 for step in (2,4,9,21,56,128):
  np.maximum(horizon,(nd.shift(h,(i*step,j*step),order=0,mode='nearest')-h)/(step*np.hypot(i,j)),out=horizon)
 ao+=horizon/np.sqrt(1+horizon*horizon)/8
save('westN.jpg',[128-127*gx/norm,128-127*gz/norm,255-195*ao])
def sun(sign,el,dz):
 n=len(h)
 shadow=np.zeros_like(h)
 a=h[:,::sign]
 offset=np.rint(np.arange(n)*dz).astype(int)
 idx=(np.arange(n+offset.max())[:,None]-offset).clip(0,n-1)
 for delta in [-.025,0,.025]:
  sh=a[idx,np.arange(n)]+np.arange(n)*(el+delta)
  sh=np.clip(1.-(np.maximum.accumulate(sh,axis=1)-sh)/.78,0,1)
  shadow+=sh[np.arange(n)[:,None]+offset,np.arange(n)]/3
 return 255*blur(shadow[:,::sign],1.05)
save('westSun.jpg',[sun(-1,.74,.34),sun(1,.57,.0),sun(1,.255,.32)])
Image.fromarray(byte(blur(photo,.91)[::2,::2])).save(out/'westC.jpg',quality=93)
