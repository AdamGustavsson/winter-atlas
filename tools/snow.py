"""Generate periodic, directionally eroded wind slabs, small snow grains and striated ice.
Components are two tangent slopes followed by relief or diffuse detail.
"""
import numpy as np
from scipy import ndimage as nd
from pathlib import Path
from PIL import Image
rng=np.random.default_rng(945)
N=1024
Y,X=np.indices((N,N),dtype='f')
out=Path(__file__).resolve().parents[1]/'dist'
def noise(x,z=None):
 a=rng.standard_normal((z or x,x),dtype='f')
 return nd.zoom(a,(N/(z or x),N/x),mode='grid-wrap',grid_mode=True,order=2)
def ramp(a):return np.clip(a,0,1)
def warp(field,u,v):return nd.map_coordinates(field,[v,u],order=1,mode='grid-wrap')
def sq(x):return np.exp(-x*x)
def diff(h,axis):return (np.roll(h,-1,axis)-np.roll(h,1,axis))*.5
def save(name,h,albedo,scale):
 b=np.stack((128-diff(h,1)*scale,128-diff(h,0)*scale,albedo),2)
 Image.fromarray(np.uint8(np.clip(b,0,255))).save(out/(name+'.jpg'),quality=95,subsampling=0)
# 96 m in total, oriented along the prevailing wind. Drift noses have a
# gentle upwind ramp, narrow downwind drop, and irregular tapered wings.
x=X*96/N;y=Y*96/N
v=y+noise(8)*1.12+noise(25)*.21
u=x+noise(5)*1.64+noise(17)*.61+noise(59)*.09
h=noise(6)*.061+noise(20,9)*.026
for j in range(90):
 cx,cy=rng.uniform(0,96,2)
 L=rng.uniform(2.4,11.3)
 W=rng.uniform(1,5.1)
 a=rng.uniform(.09,.68) if j<24 else rng.uniform(.03,.24)
 dv=((v-cy+48)%96-48)/L
 du=((u-cx+48)%96-48)+dv*dv*W*.55
 f=du/np.where(du<0,W,W*rng.uniform(.09,.26))
 h+=a*sq(f)*sq(dv*1.35)
# Scoured, locally sharp longitudinal ridges. Preserve calm patches.
u2=X+noise(17,9)*3;v2=Y+noise(8,15)*10+noise(23,31)*3.1
scour=warp(noise(25,107)+.48*noise(53,240),u2,v2)
h+=(.092*np.tanh(1.25*scour)+.035*noise(28,85))*ramp(noise(5)*.51+.52)
h=nd.gaussian_filter(h,1.1,mode='wrap')
save('drifts',h,128+127*h,125*N/96)
# Powder at scales from decimetres to individual crystals
v=Y+noise(8)*13+noise(22)*4+noise(92)*.7
u=X+noise(13)*8+noise(31)*2.1
g=noise(1024)
ruffle=warp(noise(26,118)+.49*noise(93,243)+.28*noise(176,347),u,v)
frost=warp(noise(92)+.62*noise(216)+.34*noise(490),u,v)
# Rounded pillows break up the long scour marks. Keep the RNG sequence
# for the independent ice sheet below. Blue carries local crest height
# with a small grain component for the groomed tracks.
exposure=ramp(noise(6)+.25)
ice_rng=rng
rng=np.random.default_rng(1284)
bed=warp(noise(15,26)+.43*noise(36,59),u,v)
pillow=nd.gaussian_filter(np.tanh(.86*bed),2.1,mode='wrap')
h=(6.8*pillow+1.15*np.tanh(ruffle))*(.58+.42*exposure)+.26*frost+.08*g
save('powder',h,128+64*pillow+19*g+11*frost+9*ruffle,145)
rng=ice_rng
# Ice at 8 m scale. Closely spaced, discontinuous vertical flutes and
# faceted stress lines are cut by finely banded layers of compacted snow.
u=X+noise(7)*6+noise(34,8)*2+noise(87,29)*.7
v=Y+noise(8)*8+noise(25)*1.45
furrow=warp(noise(103,7)+.42*noise(187,21)+.38*noise(69,5),u,v)
ribs=warp(noise(37,6)+.49*noise(106,17),u,v)
vein=warp(noise(9,8)+.22*noise(19,14)+.055*noise(49,44),u,v)
fiss=sq(vein/.037)*ramp(noise(8)+.53)
dust=noise(430)*.42+noise(174)*.71+noise(1024)*.26
bands=warp(noise(4,123)+.4*noise(12,205),u,v)
h=.98*furrow+1.6*ribs-3.1*fiss+.45*dust+.27*bands
save('glaze',h,128+19*ribs+16*furrow+13*bands-92*fiss+11*dust,113)
