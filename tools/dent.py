"""Bakes the 0.5 m Dent du Géant inset (x 6236..6748, z 2936..3448).
usage: python tools/surround.py [cache dir] && python tools/dent.py [cache dir]   (numpy, scipy, Pillow)
dent.png  RG elevation in decimetres, lowered under the solid tower by B half metres. dentN.jpg left: normal x, normal z, sky visibility. right: morning, afternoon, alpenglow sunlight
dentC.jpg rock luminance, warm granite tint, snow cover
dent.bin  the tower itself as a triangle mesh"""
import os,subprocess,sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np,scipy.ndimage as nd
from PIL import Image
dist=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../dist/')
cache=sys.argv[1] if len(sys.argv)>1 else '/tmp/midi-cache';os.makedirs(cache,exist_ok=True)
X0,Z0,N,D=6236,2936,1024,.5
ramp=lambda a:np.clip(a,0,1);blur=nd.gaussian_filter
def get(a):
 name,layer,n,fmt=a;f=os.path.join(cache,name)
 if not os.path.exists(f):
  subprocess.run(['curl','-fLsS','--retry','2',f'https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS={layer}&CRS=EPSG:2154&BBOX={1000000+X0},{6540000-Z0-512},{1000512+X0},{6540000-Z0}&WIDTH={n}&HEIGHT={n}&FORMAT={fmt}&STYLES=','-o',f+'.part'],check=True);os.replace(f+'.part',f)
 return f
with ThreadPoolExecutor(2) as t:fs,fo=t.map(get,[('dent.MNS.bil','IGNF_LIDAR-HD_MNS_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93',N,'image/x-bil;bits=32'),('dent.jpg','ORTHOIMAGERY.ORTHOPHOTOS',2048,'image/jpeg')])
S=np.fromfile(fs,'f').reshape(N,N);O=np.asarray(Image.open(fo).convert('RGB'),dtype='f')/255
assert S.min()>3000,'LiDAR gap'
zz,xx=np.indices((N,N),dtype='f')*D;xx+=X0;zz+=Z0
# the laser missed the rim just north of the highest point: bridge the pit it left, as the photograph shows an unbroken edge
pit=(xx>6483)&(xx<6495.5)&(zz>3174)&(zz<3191);y,x=np.ogrid[-15:16,-15:16]
h=np.where(pit,np.maximum(S,np.minimum(nd.grey_closing(S,footprint=x*x+y*y<=225),4008)),S)
h=blur(h,.6)
a=np.asarray(Image.open(dist+'alps.png'),dtype='f');alps=(a[:,:,0]*256+a[:,:,1])/10
base=lambda x,z:nd.map_coordinates(alps,[(z+11600)/8,(x+11000)/8],order=1,mode='nearest')
e=np.minimum.reduce([xx-X0,zz-Z0,X0+511.5-xx,Z0+511.5-zz]);f=ramp(e/45);f=f*f*(3-2*f);B=base(xx,zz);h=B+(h-B)*f
def sample(x,z):
 n=nd.map_coordinates(h,[(z-Z0)/D,(x-X0)/D],order=1,mode='nearest')
 return np.where((x>=X0)&(z>=Z0)&(x<X0+511)&(z<Z0+511),n,base(x,z))
def sun(v):
 v=np.array(v)/np.hypot(v[0],v[2]);vis=np.ones_like(h);t=1.
 while t<9000:
  vis=np.minimum(vis,ramp(.5+((h+.35+v[1]*t)-sample(xx+v[0]*t,zz+v[2]*t))/(.35+.018*t)));t*=1.05 if t>12 else 1;t+=.5
 return blur(vis,.6)
def sky(k):
 c,s=np.cos(k*np.pi/6),np.sin(k*np.pi/6);o=np.zeros_like(h)
 for r in(1.5,3,6,12,25,50,100):o=np.maximum(o,(sample(xx+c*r,zz+s*r)-h)/r)
 return o/np.sqrt(1+o*o)/12
with ThreadPoolExecutor(6) as t:
 s=[t.submit(sun,v) for v in((1,.74,.34),(-1,.57,0),(-1,.255,.32))];o=[t.submit(sky,k) for k in range(12)]
 suns=[r.result() for r in s];ao=sum(r.result() for r in o)*.72
gz,gx=np.gradient(blur(h,.7),D);n=np.sqrt(1+gx*gx+gz*gz)
rgb=lambda *c:np.uint8(np.clip(np.stack(c,2)*255,0,255))
Image.fromarray(np.hstack([rgb((128-127*gx/n)/255,(128-127*gz/n)/255,1-ao),rgb(*suns)])).save(dist+'dentN.jpg',quality=93,subsampling=0)
lum=O.mean(2);sat=O.max(2)-O.min(2);up=nd.zoom(1/n,2,order=1)
smooth=ramp((.40-blur(abs(nd.gaussian_laplace(S,1.2)),3))/.09)*ramp((blur(1/n,2)-.5)*6) # snowfields
snow=np.maximum(ramp((blur(lum,1)-.8)*6)*ramp(1.25-blur(sat,1.5)*14)*ramp((up-.5)*5),nd.zoom(blur(smooth,1.5),2,order=1))
Image.fromarray(rgb(ramp(.5+(lum-blur(lum,14))*2.1),ramp((blur(O[:,:,0]-O[:,:,2],3)-.01)*6),snow)).save(dist+'dentC.jpg',quality=86,subsampling=0)
j=np.unravel_index(h.argmax(),h.shape);print('summit',round(float(h.max()),1),'at',float(xx[j]),float(zz[j]),'lowest',h.min(),'snow',round(float(snow.mean()),2),[round(float(s.mean()),2) for s in suns])

# --- the tower as a solid: surveyed form, with ledges, corners and cracks on the walls that the aircraft saw edge-on
V=.8;bx,by,bz=6402,3838,3104;nx,ny,nz=int(106/V),int(177/V),int(130/V)
from scipy.spatial import cKDTree
steep=blur(np.sqrt(np.maximum(n*n-1,0)),2)>1.35
box=(xx>bx+4)&(xx<bx+102)&(zz>bz+4)&(zz<bz+126)
lab,_=nd.label((steep|(h>3990))&box&(h>3850));T=lab==lab[j];T=nd.binary_opening(nd.binary_fill_holes(nd.binary_closing(T,iterations=6)&box),iterations=3);T=nd.binary_dilation(T,iterations=3)&box&(h>3846)
inner=nd.distance_transform_edt(T)*D;keep=ramp(inner/5)
gx1,gy1,gz1=np.arange(nx)*V+bx,np.arange(ny)*V+by,np.arange(nz)*V+bz
at=lambda im,x,z,o=1:nd.map_coordinates(im,[(z-Z0)/D,(x-X0)/D],order=o,mode='nearest')
X,Z=np.meshgrid(gx1,gz1,indexing='ij');H=at(h,X,Z);inside=gy1[None,:,None]<H[:,None,:]
sdf=np.float32(nd.distance_transform_edt(~inside)-nd.distance_transform_edt(inside))*V;sdf-=np.sign(sdf)*V/2;sdf=blur(sdf,1.1)
q=np.argwhere(abs(sdf)<3.6);P=np.stack([gx1[q[:,0]],gy1[q[:,1]],gz1[q[:,2]]],1);k=at(keep,P[:,0],P[:,2])
G=np.gradient(blur(sdf,2),V);gn=np.stack([a[tuple(q.T)] for a in G],1);gn/=np.linalg.norm(gn,axis=1)[:,None]+1e-6;side=ramp((.72-gn[:,1])/.3)*(.45+.55*ramp((.42-gn[:,1])/.25))
u=P.copy();u[:,0]+=(u[:,1]-by)*.16;u[:,2]-=(u[:,1]-by)*.1-18
off=np.zeros(len(P));rng=np.random.default_rng(11)
for size,tall,amp,cut in((13,30,1.35,.6),(5.5,13,.4,.22)): # rock breaks in blocks, taller than wide
 w=(u-[bx,by,bz])/[size,tall,size];c=np.indices(tuple(int(v)+5 for v in w.max(0)+1)).reshape(3,-1).T-2.;c+=rng.random(c.shape)
 d,i=cKDTree(c).query(w,k=2,workers=6);off+=(rng.random(len(c))[i[:,0]]-.5)*2*amp*ramp((d[:,1]-d[:,0])*9);off-=cut*ramp(1-(d[:,1]-d[:,0])*size/1.1)
s3=rng.standard_normal((16,26,19));off+=nd.map_coordinates(s3,((P-[bx,by,bz])/7.5).T,order=2,mode='nearest')*.35
sdf[tuple(q.T)]-=.12+off*side*k
# surface nets
ins=sdf<0;cnt=np.zeros((nx-1,ny-1,nz-1),'u1');acc=np.zeros((3,)+cnt.shape,'f');core=(slice(None,-1),)*3
for ax in range(3):
 o=[(a,b) for a in(0,1) for b in(0,1)];oth=[a for a in range(3) if a!=ax]
 lo=[slice(None)]*3;hi=[slice(None)]*3;lo[ax]=slice(None,-1);hi[ax]=slice(1,None);a,b=sdf[tuple(lo)],sdf[tuple(hi)];x_=(a<0)!=(b<0);t=np.where(x_,a/np.where(x_,a-b,1),0)
 for c in o:
  sl=[slice(None)]*3
  for m,v in zip(oth,c):sl[m]=slice(v,(None if v else -1))
  xs,ts=x_[tuple(sl)],t[tuple(sl)];cnt+=xs;acc[ax]+=ts
  for m,v in zip(oth,c):acc[m]+=xs*v
cell=np.argwhere(cnt>0);sel=tuple(cell.T);vert=cell+(acc[(slice(None),)+sel]/cnt[sel]).T;pos=vert*V+[bx,by,bz]
idx=np.full(cnt.shape,-1);idx[sel]=np.arange(len(cell));tri=[]
for ax in range(3):
 lo=[slice(1,-1)]*3;hi=[slice(1,-1)]*3;lo[ax]=slice(0,-1);hi[ax]=slice(1,None);a=ins[tuple(lo)];b=ins[tuple(hi)]
 e=np.argwhere(a!=b);s=a[tuple(e.T)];e=e+1;e[:,ax]-=1;m1,m2=(ax+1)%3,(ax+2)%3;d1=np.eye(3,dtype=int)[m1];d2=np.eye(3,dtype=int)[m2]
 Q=np.stack([idx[tuple((e-a_*d1-b_*d2).T)] for a_,b_ in((0,0),(1,0),(1,1),(0,1))],1);Q=np.where(s[:,None],Q,Q[:,::-1]);tri+=[Q[:,[0,1,2]],Q[:,[0,2,3]]]
tri=np.concatenate(tri);ok=(at(inner,pos[:,0],pos[:,2])>.3)&(pos[:,1]>3842)&(tri.min()>=0);tri=tri[ok[tri].all(1)]
used=np.unique(tri);re=np.zeros(len(pos),int);re[used]=np.arange(len(used));tri=re[tri];pos=pos[used];vert=vert[used]
nor=np.stack([nd.map_coordinates(a,vert.T,order=1) for a in np.gradient(blur(sdf,.55),V)],1);nor/=np.linalg.norm(nor,axis=1)[:,None]
foot=pos+nor*1.6
def light(v):
 v=np.array(v)/np.hypot(v[0],v[2]);vis=np.ones(len(pos));t=.6
 while t<9000:
  p=foot+v*t
  if t<70:c=-ramp(.5-nd.map_coordinates(sdf,((p-[bx,by,bz])/V).T,order=1,mode='nearest')/(.5+.03*t))+1;c=np.where((p>=[bx,by,bz]).all(1)&(p<=[gx1[-1],gy1[-1],gz1[-1]]).all(1),c,ramp(.5+(p[:,1]-sample(p[:,0],p[:,2]))/(.6+.018*t)))
  else:c=ramp(.5+(p[:,1]-sample(p[:,0],p[:,2]))/(.35+.018*t))
  vis=np.minimum(vis,c);t=t*1.05+.5
 return vis
with ThreadPoolExecutor(6) as t:
 L=[t.submit(light,v) for v in((1,.74,.34),(-1,.57,0),(-1,.255,.32))];A=[t.submit(lambda r:nd.map_coordinates(blur(np.float32(sdf<0),r/V),((pos+nor*r*.8-[bx,by,bz])/V).T,order=1,mode='nearest'),r) for r in(1.3,4.)]
 L=[r.result() for r in L];sky3=ramp(1.08-.9*A[0].result()-.75*A[1].result())
lit=np.uint8(np.stack(L+[sky3],1)*255);nb=np.zeros((len(pos),8),'i1');nb[:,:3]=np.round(nor*127)
with open(dist+'dent.bin','wb') as f:
 np.int32([len(pos),len(tri),bx,by,bz]).tofile(f);nb.tofile(f);lit.tofile(f);np.uint16(np.round((pos-[bx,by,bz])*100)).tofile(f)
 if len(pos)%2:f.write(b'\0\0')
 np.uint32(tri).tofile(f)
print('tower',len(pos),'vertices',len(tri),'triangles, top',round(float(pos[:,1].max()),1),'move from survey, 5-95 %',np.percentile(pos[:,1][nor[:,1]>.6]-at(h,pos[:,0],pos[:,2])[nor[:,1]>.6],[5,50,95]).round(2))
# the terrain steps back behind the solid
disk=(lambda y,x:x*x+y*y<=64)(*np.ogrid[-8:9,-8:9]);low=nd.grey_erosion(h,footprint=disk);low=np.uint8(np.clip((h-low)*np.where(T,ramp(inner/1.5),0)*2,0,255));h=h-low/2
dm=np.uint16(np.round(h*10));Image.fromarray(np.uint8(np.stack((dm>>8,dm%256,low),2))).save(dist+'dent.png',optimize=True)
