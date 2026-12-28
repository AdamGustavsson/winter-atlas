"""Winter shape of the Séracs du Géant from a half-metre survey.
Pass the unmodified half-metre PNG as the first argument (revision 8777eb5 of
dist/micro.png). The large crevasses and steps are surveyed. The winter snow,
the crosswise breaks and the overhangs are artistic, with no route validity.
"""
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context
import sys
import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from PIL import Image
out=Path(__file__).resolve().parents[1]/'dist'
orig=np.asarray(Image.open(sys.argv[1]),dtype='f')
raw=(orig[:,:,0]*256+orig[:,:,1])/10
N=len(raw)
def gray(a):return np.uint8(np.clip(np.rint(a),0,255))
def pack(name,arr,quality):Image.fromarray(gray(np.stack(arr,2))).save(out/name,quality=quality,subsampling=0)
def clip(a):return np.clip(a,0,1)
def step(a,b,t):
 v=clip((t-a)/(b-a));return v*v*(3-2*v)
def blur(a,r):return nd.gaussian_filter(a,r)
Z,X=np.indices((N,N),dtype='f')
rng=np.random.default_rng(133)
def noise(n):return nd.zoom(rng.standard_normal((n,n),dtype='f'),N/n,order=2)
def at(a,x,z):return nd.map_coordinates(a,[z,x],order=1,mode='nearest')

cover=np.asarray(Image.open(out/'fissures.jpg'))
# The summer photograph shows bare rock halfway up. In winter it is under snow.
bare=nd.binary_fill_holes(cover[:,:,0]>235)&(cover[:,:,0]<=235)
label,count=nd.label(bare)
size=np.bincount(label.ravel(),minlength=count+1);size[0]=0
if size.max()>400:
 cover=cover.copy();hide=blur((size[label]>25).astype('f'),2.)*3
 cover[:,:,0]=np.maximum(cover[:,:,0],255*clip(hide))
 Image.fromarray(cover).save(out/'fissures.jpg',quality=93,subsampling=0)
m=cover[:,:,0].astype('f')
glacier=step(56,206,at(m,X*.5+400,Z*.5+676))
glacier*=step(0,40,np.minimum.reduce([X,Z,N-1-X,N-1-Z]))

# 1. Winter snow buries the rubble of the summer survey but not the long walls.
# Medians and an edge-preserving average keep each wall as one clean break.
base=blur(raw,40)
h=raw-base
def median(job):
 rows,size=job
 return nd.median_filter(rows,size)
def medians(h,size,parts=8):
 cuts=np.linspace(0,N,parts+1).astype(int)
 jobs=[(h[max(0,a-size):b+size],size) for a,b in zip(cuts,cuts[1:])]
 with ProcessPoolExecutor(4,get_context('fork')) as pool:strips=list(pool.map(median,jobs))
 return np.concatenate([q[min(size,a):min(size,a)+b-a] for q,a,b in zip(strips,cuts,cuts[1:])])
# An optional work folder keeps this slow step between runs.
kept=Path(sys.argv[2])/'medians.npy' if len(sys.argv)>2 else None
if kept and kept.exists():h=np.load(kept)
else:
 for size in (5,9,9):h=medians(h,size)
 if kept:np.save(kept,h)
def calm(h,r,eps):
 mean=nd.uniform_filter(h,r);var=nd.uniform_filter(h*h,r)-mean*mean
 a=var/(var+eps);b=mean*(1-a)
 return nd.uniform_filter(a,r)*h+nd.uniform_filter(b,r)
h=calm(h,9,.5)
# Patches of tumbled blocks a few metres wide still show between the slabs.
rough=calm(nd.gaussian_filter(raw-base,1.1),5,.25)
relief=blur(nd.maximum_filter(h,21)-nd.minimum_filter(h,21),6)
h+=(rough-h)*step(3.5,8.,relief)*step(-.35,.75,noise(38)+.4*noise(110))*.85

# 2. Turn ramps into steps: a level top, a wall, and a drift at its foot.
def sharpen(h,size,amount):
 low=blur(nd.minimum_filter(h,size),2.);high=blur(nd.maximum_filter(h,size),2.)
 span=np.maximum(.4,high-low);r=clip((h-low)/span)
 return h+step(2.,5.5,high-low)*amount*(step(.27,.73,r)-r)*span
h=sharpen(h,9,.9)
relief=blur(nd.maximum_filter(h,21)-nd.minimum_filter(h,21),6)
broken=step(3.2,8.,relief)*glacier

# 3. Ice breaks along flat planes. Gather the surface into blocks that follow
# the surveyed walls, then give each block a flat, slightly tilted top at its
# surveyed height. Neighbours at different heights meet in straight, sheer sides.
lift=2.6 # how strongly a difference in height separates two blocks
count=17000
seeds=rng.uniform(0,N-1,(count,2)).astype('f')
soft=blur(h,1.);trend=blur(h,30);local=(soft-trend)*lift
some=np.s_[::3,::3]
points=np.stack([X[some],Z[some],local[some]],-1).reshape(-1,3)
c=np.column_stack([seeds,at(local,seeds[:,0],seeds[:,1])])
for i in range(4):
 k=cKDTree(c).query(points,workers=4)[1]
 n=np.maximum(1,np.bincount(k,minlength=count))
 c=np.stack([np.where(np.bincount(k,minlength=count)>0,np.bincount(k,points[:,j],count)/n,c[:,j]) for j in range(3)],-1)
jag=.35*noise(300)
dist,near=cKDTree(c).query(np.stack([X+jag,Z+.35*noise(300),local],-1).reshape(-1,3),k=2,workers=4)
k=near[:,0];n=np.maximum(1,np.bincount(k,minlength=count))
mean=lambda q:np.bincount(k,q.ravel(),count)/n
mx,mz,my=mean(X),mean(Z),mean(h)
rx,rz=X.ravel()-mx[k],Z.ravel()-mz[k]
xx,zz,xz=mean(rx*rx)+2,mean(rz*rz)+2,mean(rx*rz)
ry=h.ravel()-my[k];xy,zy=mean(rx*ry),mean(rz*ry);det=xx*zz-xz*xz
tx,tz=(xy*zz-zy*xz)/det,(zy*xx-xy*xz)/det
# A block may lean, but never as much as the wall it was cut from.
tilt=np.hypot(tx,tz);keep=np.minimum(1,.21/np.maximum(tilt,1e-6));tx*=keep;tz*=keep
tx+=rng.normal(0,.03,count);tz+=rng.normal(0,.03,count)
flat=(my[k]+rng.normal(0,.35,count)[k]+rx*tx[k]+rz*tz[k]).reshape(N,N)
h+=broken*(flat-h)*.93
# Some joints have opened. They close in the snow at the foot of a block.
a,b=c[near[:,0]],c[near[:,1]]
edge=((dist[:,1]**2-dist[:,0]**2)/(2*np.maximum(1.,np.linalg.norm(a-b,axis=1)))).reshape(N,N)*.5
pick=np.sin(near.min(1)*12.9898+near.max(1)*78.233)*43758.5453
opened=((pick-np.floor(pick))<.2).reshape(N,N)
low=blur(nd.minimum_filter(h,25),4.);high=blur(nd.maximum_filter(h,25),4.)
raised=step(.25,.6,(h-low)/np.maximum(1.,high-low))*step(3.,6.5,high-low)
h-=broken*raised*opened*step(.75,.45,edge)*(3.2+2.6*clip(noise(80)+.6))

# 4. Winter snow hides the small steps. Tall sides keep a crisp upper edge.
stepped=nd.maximum_filter(h,7)-nd.minimum_filter(h,7)
soft=blur(h,2.6)
h+=(soft-h)*step(2.1,1.,blur(stepped,1.2))*.85
h=blur(h,.8)
deep=nd.grey_closing(h,29);h=np.maximum(h,blur(deep,3)-17)
h=raw+(h+base-raw)*glacier
h+=glacier*.12*blur(noise(260),2)

# 5. Gather the grid on the walls. Each vertex moves, then reads the height of
# its new place, so a wall is several vertices tall instead of a single
# stretched triangle. This is what keeps the crests from looking like combs.
gz,gx=np.gradient(h,.5);slope=np.hypot(gx,gz)
steep=step(.7,2.6,slope)*glacier
pull=blur(steep,4.2)
dx=np.zeros_like(h);dz=np.zeros_like(h)
for i in range(14):
 az,ax=np.gradient(at(pull,X+dx*2,Z+dz*2),.5)
 dx+=ax*1.3;dz+=az*1.3
 dx,dz=blur(dx,.8),blur(dz,.8)
length=np.hypot(dx,dz);limit=np.minimum(1,2.6/np.maximum(length,.01));dx*=limit;dz*=limit
u,v=X+dx*2,Z+dz*2

# Depth below the rim drives the ice colour, the snow edge and the overhang.
top=blur(nd.maximum_filter(h,17),2.5)
below=np.maximum(0,top-h-.35*step(1.2,.4,blur(slope,1.5)))
tall=step(2.5,6.,blur(nd.maximum_filter(h,11)-nd.minimum_filter(h,11),2))*glacier
fall=np.maximum(blur(slope,2),.3)
sz,sx=np.gradient(blur(h,2.5),.5)
lip=np.exp(-((below-1.)/1.1)**2)*step(.35,1.2,blur(slope,1.5))*tall*(.2+.25*clip(noise(70)+.5))
ox=at(blur(-sx/fall*lip,.8),u,v);oz=at(blur(-sz/fall*lip,.8),u,v)
wx,wz=dx+ox,dz+oz
H=at(h,u,v)
p=np.uint16(np.rint(H*10))
Image.fromarray(np.stack([gray(p>>8),gray(p%256),gray(np.maximum(0,at(top,u,v)-H)*glacier*13)],2)).save(out/'micro.png')
# Far away the mesh has too few points for a wall, which would turn into teeth.
# The last channel eases it towards a softer slope; its shading stays sharp.
pack('folds.jpg',[128+wx*36,128+wz*36,128+(blur(H,2.8)-H)*glacier*16],96)

# Occluders outside this 50 cm patch come from the surrounding 1 m
# survey. Wrapping to the opposite edge casts a square shadow exactly
# as wide as the longest ray (124 samples, 62 m) onto the glacier.
radii=(2,5,11,23,52,124)
pad=max(radii)
outer=np.asarray(Image.open(out/'ice.png'),dtype='f')
outer=(outer[:,:,0]*256+outer[:,:,1])*.1
axis=np.arange(-pad,N+pad,dtype='f')*.5
halo=nd.map_coordinates(outer,np.meshgrid(axis+676,axis+400,indexing='ij'),order=1)
halo[pad:pad+N,pad:pad+N]=h
ao=np.zeros_like(h)
for i,j in [(0,1),(1,0),(0,-1),(-1,0),(1,1),(-1,-1),(1,-1),(-1,1)]:
 hor=np.zeros_like(h)
 for k in radii:
  row,col=pad-k*i,pad-k*j
  hor=np.maximum(hor,(halo[row:row+N,col:col+N]-h)/(.5*k*np.hypot(i,j)))
 ao+=hor/np.sqrt(1+hor*hor)/8
az,ax=np.gradient(blur(h,.55),.5)
d=np.sqrt(1+ax*ax+az*az)
# Sheer sides take the average direction of the wall, which keeps them flat.
bz,bx=np.gradient(blur(h,2.),.5);e=np.sqrt(1+bx*bx+bz*bz)
side=step(1.3,2.6,blur(np.hypot(ax,az),.8))
face=[at(p+(q-p)*side,u,v) for p,q in ((ax/d,bx/e),(az/d,bz/e))]
pack('mn.jpg',[128-127*face[0],128-127*face[1],255-216*at(blur(ao,1.2),u,v)],94)
# Height of the tallest side nearby, 10 levels per metre, on the 1 m glacier map.
foot=blur(nd.minimum_filter(h,17),2.5)
span=(top-foot)[::2,::2]
inner=np.zeros((2048,2048),bool);inner[676+34:676+990,400+34:400+990]=True
room=np.zeros((2048,2048),'f');room[676:1700,400:1424]=span
cover=np.array(Image.open(out/'fissures.jpg'))
cover[:,:,1]=np.where(inner,gray(room*10),cover[:,:,1])
Image.fromarray(cover).save(out/'fissures.jpg',quality=93,subsampling=0)
def sun(sign,el,dz):
 shadow=np.zeros_like(h);r=h[:,::sign]
 offset=np.rint(np.arange(N)*dz).astype(int)
 idx=(np.arange(N+offset.max())[:,None]-offset).clip(0,N-1)
 u=np.arange(N,dtype='f')*.5
 for delta in [-.028,0.,.028]:
  sh=r[idx,np.arange(N)]+u*(el+delta)
  occluder=np.maximum.accumulate(sh,1)[np.arange(N)[:,None]+offset,np.arange(N)]-u*(el+delta)
  shadow+=clip(1.-(occluder-h[:,::sign])/.52)/3
 return blur(shadow[:,::sign],1.6)
pack('iceCast.jpg',[at(sun(*s),u,v)*255 for s in [(-1,.74,.34),(1,.57,.0),(1,.255,.32)]],88)
a,b=np.gradient(dx,.5);c,d=np.gradient(dz,.5)
print('grid cells folded by gathering',np.count_nonzero(((1+b)*(1+c)-a*d)<0),'largest shift',float(np.hypot(wx,wz).max()))
if len(sys.argv)>2:np.save(Path(sys.argv[2])/'h.npy',h)
