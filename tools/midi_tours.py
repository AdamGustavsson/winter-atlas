"""Lay the tours from the Aiguille du Midi on ground that people can travel.
usage: python tools/midi_tours.py, after tools/midi.py and tools/west.py   (numpy, scipy, Pillow)

The mapped ridge line runs beside the crest in places, through hollows left by
rocks, ropes and people in the survey. This moves it onto the crest and mends
the snow under it in midi.png, midiN.jpg and midiC.jpg. The two west face tours
get the least steep continuous way down near the hand-drawn line. Glacier Rond
starts with a climb on foot to the snow shoulder above the glacier.
Then rebuild the charts with tools/route-profiles.py.
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
dist=Path(__file__).resolve().parents[1]/'dist'
def relief(name):
 a=np.asarray(Image.open(dist/name).convert('RGB'),dtype=float);return (a[:,:,0]*256+a[:,:,1])/10
midi,face,west,alps=map(relief,('midi.png','face.png','west.png','alps.png'))
smooth=lambda e,a,b:(lambda t:t*t*(3-2*t))(np.clip((e-a)/(b-a),0,1))
def height(x,z):
 """The same blend of surveys as groundHeight in main.js."""
 x,z=np.broadcast_arrays(np.asarray(x,float),np.asarray(z,float))
 grid=lambda a,X,Z,s:nd.map_coordinates(a,[(z-Z)/s,(x-X)/s],order=1,mode='nearest')
 edge=lambda X,Z,s,n:np.minimum.reduce([(x-X)/s,(z-Z)/s,n-(x-X)/s,n-(z-Z)/s])/n
 y=grid(alps,-11000,-11600,8)
 for a,X,Z,s,lo,hi in((face,300,-830,1.5,0,.03),(west,352,1472,.5,.001,.043),(midi,1111,1299,.5,0,.0664)):
  y=y+(grid(a,X,Z,s)-y)*smooth(edge(X,Z,s,len(a)),lo,hi)
 return y
MOVES=[(1,0),(1,1),(0,1),(-1,1),(-1,0),(-1,-1),(0,-1),(1,-1),(2,1),(1,2),(-1,2),(-2,1),(-2,-1),(-1,-2),(1,-2),(2,-1)]
def away(x,z,line):
 """Distance to a line."""
 d=np.full(np.shape(x),np.inf)
 for (a,b),(c,e) in zip(line,line[1:]):
  t=np.clip(((x-a)*(c-a)+(z-b)*(e-b))/max(1e-9,(c-a)**2+(e-b)**2),0,1);d=np.minimum(d,np.hypot(x-a-t*(c-a),z-b-t*(e-b)))
 return d
# The Abri Simond stands on the shoulder. Its walls come from village.dat.
HUT=[(1231,1994),(1217.2,2013),(1213.8,2014.2),(1212.2,2010.2),(1219.5,1994.8),(1228.8,1989.2),(1231,1994)]
def clear(x,z):
 """Distance to the walls of the hut, negative inside."""
 inside=np.zeros(np.shape(x),bool)
 for (a,b),(c,e) in zip(HUT,HUT[1:]):
  if b!=e:inside^=((b>z)!=(e>z))&(x<(c-a)*(z-b)/(e-b)+a)
 return np.where(inside,-1,1)*away(x,z,HUT)
def search(guide,step,room,cost):
 """Cheapest way from the first to the last guide point, near the guide."""
 g=np.array(guide,float);pad=room+30
 X=np.arange(g[:,0].min()-pad,g[:,0].max()+pad,step);Z=np.arange(g[:,1].min()-pad,g[:,1].max()+pad,step)
 x,z=np.meshgrid(X,Z);raw=height(x,z);h=nd.gaussian_filter(raw,2/step)
 gz,gx=np.gradient(h,step);slope=np.degrees(np.arctan(np.hypot(gx,gz)))
 # Hollows that would swallow a person, and drops of the unsmoothed ground.
 hollow=np.maximum(0,nd.gaussian_filter(raw,8/step)-raw-1)
 rough=np.degrees(np.arctan(nd.gaussian_gradient_magnitude(raw,.7/step)/step))
 crest=np.maximum(0,nd.maximum_filter(h,size=int(9/step)|1)-h)
 local=cost(slope,rough,hollow,crest)+np.maximum(0,away(x,z,guide)-room)**2+1000*np.maximum(0,6-clear(x,z))
 n,m=h.shape;J,I=np.indices(h.shape);r,c,w=[],[],[]
 for u,v in MOVES:
  ok=(I+u>=0)&(I+u<m)&(J+v>=0)&(J+v<n);p=(J*m+I)[ok];q=p+v*m+u;L=step*np.hypot(u,v)
  up=np.maximum(0,(h.ravel()[q]-h.ravel()[p])/L)
  r.append(p);c.append(q);w.append(L*(1+np.maximum(local.ravel()[p],local.ravel()[q])+(30*up if cost is ski else 0)))
 at=lambda p:int(round((p[1]-Z[0])/step))*m+int(round((p[0]-X[0])/step))
 _,before=dijkstra(coo_matrix((np.concatenate(w),(np.concatenate(r),np.concatenate(c))),(n*m,n*m)).tocsr(),indices=at(g[0]),return_predecessors=True)
 k,path=at(g[-1]),[]
 while k>=0:path.append((X[k%m],Z[k//m]));k=before[k]
 path=np.array(path[::-1]);path[0]=g[0];path[-1]=g[-1]
 return path
def ease(path,count,radius):
 """Round off the search steps and space the corners evenly."""
 d=np.r_[0,np.cumsum(np.hypot(*np.diff(path,axis=0).T))];s=np.linspace(0,d[-1],max(2,int(d[-1])+1))
 q=np.stack([np.interp(s,d,c) for c in path.T],1);e=np.minimum(np.arange(len(q)),np.arange(len(q))[::-1]);out=q.copy()
 for i in range(len(q)):
  k=min(radius,e[i]);out[i]=q[i-k:i+k+1].mean(0)
 i=np.round(np.linspace(0,len(q)-1,count)).astype(int)
 return [[round(float(v),1) for v in p] for p in out[i]]
def ski(slope,rough,hollow,crest):return np.maximum(0,slope-41)**2/20+np.maximum(0,rough-52)**2/30+4*hollow
def foot(slope,rough,hollow,crest):return np.maximum(0,slope-28)**2/40+np.maximum(0,rough-40)**2/30+6*hollow
def ridge(slope,rough,hollow,crest):return 5*crest**1.5+8*hollow
# Hand-placed guides. The searches stay within reach of them.
START,END=(1437,1551),(1578,1391)
CREST=[START,(1452,1550),(1466,1547),(1482,1533),(1484,1519),(1489,1508),(1500,1493),(1518,1481),(1545,1454),(1554,1446),(1562,1436),(1572,1417),(1575,1402),END]
BASIN=[END,(1604,1418),(1625,1460),(1628,1500),(1615,1545),(1596,1591),(1571,1647),(1548,1695),(1520,1734),(1489,1780),(1467,1840),(1444,1883),(1425,1935),(1412,1975),(1385,2015),(1326,2042),(1295,2056),(1271,2060),(1241,2056)]
TOP=(1239,1980)
CLIMB=[(1241,2056),(1240,2028),(1242,2004),TOP]
ROND=[TOP,(1238,1994),(1232,2008),(1226,2030),(1216,2034),(1204,2020),(1190,2008),(1176,2004),(1162,2002),(1142,1984),(1130,1964),(1114,1930),(1095,1880),(1064,1862),(1026,1858),(988,1852),(945,1863),(917,1880),(898,1894),(882,1911),(865,1924),(837,1946),(819,1960),(784,1989),(753,2007),(716,2025),(675,2046),(649,2061),(618,2076),(593,2088),(562,2103),(534,2117),(515,2119),(490,2124),(478,2142),(447,2138),(423,2129)]
COSMIQUES=[(1241,2056),(1222,2074),(1208,2100),(1202,2120),(1198,2136),(1184,2146),(1174,2160),(1150,2174),(1122,2178),(1090,2182),(1065,2168),(1034,2172),(1012,2183),(988,2190),(958,2203),(926,2212),(899,2224),(867,2236),(842,2242),(820,2242),(788,2238),(759,2222),(731,2212),(704,2202),(679,2192),(654,2182),(631,2174),(606,2162),(574,2146),(550,2134),(527,2126),(504,2126),(488,2128),(478,2142),(453,2144),(423,2129)]
def mend(line):
 """Close the pits and shave the bumps in the snow along the ridge."""
 global midi
 x,z=np.meshgrid(1111+.5*np.arange(1024),1299+.5*np.arange(1024))
 d=away(x,z,line);near=smooth(-d,-9,-4.5)*smooth(np.hypot(x-START[0],z-START[1]),1.5,6)
 disc=np.hypot(*np.mgrid[-7:8,-7:8])<=7.2
 # A tilted plane has no pits or bumps, so close and open the relief about its trend.
 trend=nd.gaussian_filter(midi,8);rest=nd.gaussian_filter(midi-trend,.6)
 flat=nd.grey_opening(nd.grey_closing(rest,footprint=disc),footprint=disc)
 new=midi+(nd.gaussian_filter(trend+flat,1.6)-midi)*near
 change=nd.gaussian_filter(smooth(np.abs(new-midi),.12,.5),2)
 print('ridge mended by %.1f to %.1f m'%((new-midi).min(),(new-midi).max()))
 dm=np.uint16(np.round(new*10));Image.fromarray(np.uint8(np.stack((dm>>8,dm%256,dm*0),2))).save(dist/'midi.png',optimize=True)
 midi=dm/10
 # Normals, sky and sunlight, then plain snow in the photograph.
 a=np.asarray(Image.open(dist/'midiN.jpg').convert('RGB'),dtype=float);nor,sun=a[:,:1024].copy(),a[:,1024:].copy()
 gz,gx=np.gradient(nd.gaussian_filter(midi,1.2),.5);n=np.sqrt(1+gx*gx+gz*gz);k=np.minimum(1,change*1.5)[:,:,None]
 fresh=np.stack((128-127*gx/n,128-127*gz/n,np.maximum(nor[:,:,2],nd.gaussian_filter(nor[:,:,2],8))),2)
 nor+=(fresh-nor)*k;sun+=(nd.gaussian_filter(sun,(6,6,0))-sun)*k
 Image.fromarray(np.uint8(np.clip(np.hstack((nor,sun)),0,255))).save(dist/'midiN.jpg',quality=95,subsampling=0)
 c=np.asarray(Image.open(dist/'midiC.jpg').convert('RGB'),dtype=float)
 # Rock below the crest keeps its colour. Only the trodden snow is painted.
 k=(nd.zoom(near,2,order=1)*nd.zoom(smooth(-d,-7,-3),2,order=1))[:,:,None]
 c+=(np.stack((np.full(k.shape[:2],127.),c[:,:,1],np.full(k.shape[:2],250.)),2)-c)*k
 Image.fromarray(np.uint8(np.clip(c,0,255))).save(dist/'midiC.jpg',quality=92,subsampling=0)
def fill(lines):
 """Lay a lane of winter snow over boulders, slots and small drops on the west face."""
 global west
 X0,Z0=352,1472;x,z=np.meshgrid(X0+.5*np.arange(2048),Z0+.5*np.arange(2048));goal=np.zeros_like(west);weight=np.zeros_like(west);cover=np.zeros_like(west)
 soft=nd.gaussian_filter(west,8);at=lambda a,x,z:nd.map_coordinates(a,[(z-Z0)*2,(x-X0)*2],order=1,mode='nearest')
 for line,downhill in lines:
  p=np.array(line,float);d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];s=np.linspace(0,d[-1],int(d[-1])+1);u,v=(np.interp(s,d,c) for c in p.T)
  y=at(west,u,v);q=y
  for sigma in (6,9):
   q=nd.gaussian_filter1d(np.r_[2*q[0]-q[60:0:-1],q,2*q[-1]-q[-2:-62:-1]],sigma)[60:-60]
   if downhill:q=np.minimum.accumulate(q)
  hold=smooth(np.minimum(s,s[-1]-s),0,12);q=y+(q-y)*hold
  # Nearest place on the line for every survey sample within reach.
  far,k=nd.distance_transform_edt(np.isin(np.arange(west.size),(np.round((v-Z0)*2)*2048+np.round((u-X0)*2)).astype(int)).reshape(west.shape)==0,return_indices=True)
  owner=np.zeros(west.shape,int);owner[np.round((v-Z0)*2).astype(int),np.round((u-X0)*2).astype(int)]=np.arange(len(s));i=nd.gaussian_filter(owner[k[0],k[1]].astype(float),2)
  i=np.where(far<30,i,0);w=smooth(-far*.5,-11,-4)*smooth(clear(x,z),.5,4)
  tilt=np.clip(soft-at(soft,np.interp(i,np.arange(len(s)),u),np.interp(i,np.arange(len(s)),v)),-9,9)
  one=np.interp(i,np.arange(len(s)),q)+tilt;goal+=one*w;weight+=w;cover=np.maximum(cover,w)
 new=west+np.where(weight>0,goal/np.maximum(weight,1e-9)-west,0)*cover;new+=(nd.gaussian_filter(new,2)-new)*cover
 move=new-west;print('west face lane filled by %.1f to %.1f m, 95 %% within %.1f m'%(move.min(),move.max(),np.percentile(np.abs(move[cover>.5]),95)))
 h=np.uint16(np.rint(new*10));Image.fromarray(np.uint8(np.stack((h>>8,h%256,h*0),2))).save(dist/'west.png');west=h/10
 h=nd.gaussian_filter(west,2)[::2,::2];gz,gx=np.gradient(h);n=np.sqrt(1+gx*gx+gz*gz);k=cover[::2,::2]
 a=np.asarray(Image.open(dist/'westN.jpg'),dtype=float);fresh=np.stack((128-127*gx/n,128-127*gz/n,np.maximum(a[:,:,2],nd.gaussian_filter(a[:,:,2],6))),2)
 Image.fromarray(np.uint8(np.clip(a+(fresh-a)*k[:,:,None],0,255))).save(dist/'westN.jpg',quality=95,subsampling=0)
 a=np.asarray(Image.open(dist/'westSun.jpg'),dtype=float);Image.fromarray(np.uint8(a+(nd.gaussian_filter(a,(5,5,0))-a)*k[:,:,None])).save(dist/'westSun.jpg',quality=95,subsampling=0)
 # Bright and even in the photograph, which the shader reads as snow.
 a=np.asarray(Image.open(dist/'westC.jpg'),dtype=float);Image.fromarray(np.uint8(a+(np.maximum(a,215)-a)*k)).save(dist/'westC.jpg',quality=95)
def glacier(slope,rough,hollow,crest):return np.maximum(0,slope-22)**2/12+np.maximum(0,rough-28)**2/12+30*hollow**1.3
def bridge(guide):
 """Cross the Bossons between the seracs, on snow bridges where there is no way round."""
 global height
 import check
 plain,height=height,lambda x,z:(lambda x,z:np.asarray(check.ground(x.ravel(),z.ravel())).reshape(x.shape))(*np.broadcast_arrays(np.asarray(x,float),np.asarray(z,float)))
 line=ease(search(guide,2,45,glacier),110,14)
 p=np.array(line);d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];s=np.linspace(0,d[-1],int(d[-1])+1);u,v=(np.interp(s,d,c) for c in p.T)
 i0,j0=int((u.min()+2048)/2)-20,int((v.min()+5376)/2)-20;ni,nj=int((u.max()+2048)/2)+20-i0,int((v.max()+5376)/2)+20-j0
 x,z=np.meshgrid(2.*(np.arange(ni)+i0)-2048,2.*(np.arange(nj)+j0)-5376);h=height(x,z)
 at=lambda a:nd.map_coordinates(a,[(v-z[0,0])/2,(u-x[0,0])/2],order=1,mode='nearest')
 y=height(u,v);q=nd.gaussian_filter1d(np.r_[2*y[0]-y[80:0:-1],y,2*y[-1]-y[-2:-82:-1]],15)[80:-80];q=y+(q-y)*smooth(np.minimum(s,s[-1]-s),0,30)
 from scipy.spatial import cKDTree
 far,k=cKDTree(np.c_[u,v]).query(np.c_[x.ravel(),z.ravel()]);far=far.reshape(x.shape);k=k.reshape(x.shape)
 # A little over the grid spacing on each side of the turns, feathered out.
 w=smooth(-far,-17,-8);soft=nd.gaussian_filter(h,10);tilt=np.clip(soft-at(soft)[k],-6,6);goal=nd.gaussian_filter(q[k]+tilt,1)
 im=Image.open(dist/'survey.jpg');a=np.asarray(im,dtype=float).copy();part=a[j0:j0+nj,i0:i0+ni];lift=(goal-h)*w;part+=lift*13
 print('Bossons bridged by %.1f to %.1f m, %d samples beyond the range of the layer'%(lift.min(),lift.max(),((part<0)|(part>255)).sum()))
 # The same quantization leaves every untouched block as it was.
 Image.fromarray(np.uint8(np.clip(np.rint(a),0,255))).save(dist/'survey.jpg',qtables=im.quantization,progressive=bool(im.info.get('progressive')))
 report('Bossons',line);height=plain
 return line
def report(name,line):
 p=np.array(line,float);d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];s=np.arange(0,d[-1],3);x,z=(np.interp(s,d,c) for c in p.T);y=height(x,z)
 mean=nd.uniform_filter1d(y,13,mode='nearest');grade=np.abs(np.diff(y))/3
 print(f'{name}: {d[-1]:.0f} m, {y[0]:.0f} to {y[-1]:.0f}, top {y.max():.0f}, steepest step {np.degrees(np.arctan(grade.max())):.0f}°, deepest hollow {(mean-y).max():.1f} m')
 return grade.max(),(mean-y)[6:-6].max()
def geographic(pairs):
 """Metres to longitude and latitude, fitted to vertices known in both."""
 xy,ll=(np.array([p[k] for p in pairs],float) for k in (0,1));f=lambda p:(lambda u,v:np.stack((u*0+1,u,v,u*u,u*v,v*v),-1))(*(np.asarray(p,float).T/1000))
 k=np.linalg.lstsq(f(xy),ll,rcond=None)[0];print('coordinate fit within %.6f degrees'%np.abs(f(xy)@k-ll).max())
 return lambda line:[[round(float(a),5),round(float(b),5)] for a,b in f(line)@k]
if __name__=='__main__':
 read=lambda n:json.loads((dist/n).read_text());routes,lines,w=read('routes.json'),read('lines.json'),read('west.json')
 classic=lines['Vallée Blanche classique'];world=geographic(list(zip(classic,routes['Vallée Blanche classique'])))
 crest=ease(search(CREST,.5,3.5,ridge),26,5)
 mend(crest)
 basin=ease(search(BASIN,1.5,14,foot),44,6)
 climb=ease(search(CLIMB,1,8,foot),8,4);down=ease(search(ROND,1.5,14,ski),64,4);gully=ease(search(COSMIQUES,1.5,14,ski),64,4)
 fill([(climb,False),(down,True),(gully,True)])
 tails={n:routes[n][len(routes[n])-len(w['Return'])+25:] for n in ('Glacier Rond','Couloir des Cosmiques')}
 w['Return']=bridge(w['Return'][:25])+w['Return'][25:]
 lines['Vallée Blanche classique']=crest+classic[26:]
 w['Approach']=crest+basin[1:];w['Glacier Rond']=climb+down[1:];w['Couloir des Cosmiques']=gully;w['climb']=len(climb)-1
 for name,line in(('Ridge',crest),('Basin',basin),('Glacier Rond climb',climb),('Glacier Rond',down),('Couloir des Cosmiques',gully)):report(name,line)
 for name in ('Vallée Blanche classique','Tour des Périades'):routes[name][:26]=world(crest)
 for name in ('Glacier Rond','Couloir des Cosmiques'):
  line=w['Approach']+w[name][1:]+w['Return'][1:-len(tails[name])]
  routes[name]=world(line)+tails[name];routes[name][:26]=routes['Vallée Blanche classique'][:26]
 dump=lambda n,o:(dist/n).write_text(json.dumps(o,separators=(',',':')))
 dump('routes.json',routes);dump('lines.json',lines);dump('west.json',w)
