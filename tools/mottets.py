"""Build the illustrative Grand Envers return over Les Mottets."""
import gzip,json,math,sys
import numpy as np
from scipy import ndimage as nd
from shapely.geometry import LineString
from ski import Transformer,areas,bytes8,compact,dem,dist,fit_traverse,read,sample,smooth
from ski_fetch import get,dem as fetch_dem
from concurrent.futures import ThreadPoolExecutor

origin=(800,-5800)
areas['mottets']=(*origin,3200,2)
def fetch():
 get('mottets0.json','https://api.openstreetmap.org/api/0.6/map.json?bbox=6.881,45.920,6.927,45.946')
 with ThreadPoolExecutor(2) as pool:
  list(pool.map(lambda kind:fetch_dem('mottets',kind),('MNT','MNS')))

def build():
 from scipy.spatial import cKDTree
 ways={i:p for i,_,p,_ in read('mottets')}
 classic,moyen,grand,_=json.loads((dist.parent/'lines.json').read_text()).values()
 foot=[classic[-1]]
 for way in (1484174879,1484174880,242518316,188344161,357466876):
  assert math.dist(foot[-1],ways[way][-1])<1
  foot.extend(ways[way][-2::-1])
 G,S=[dem('mottets',k) for k in ('MNT','MNS')]
 path=ways[1365539612]
 assert foot[-1]==path[0]
 center,width,road,_=fit_traverse(path,G,S,origin,2,5,True,True)
 runs={i:p for i,_,_,_,p,*_ in json.loads((dist/'brevent.json').read_text())['runs']}
 plan,link,grepon=[runs[i] for i in (251808666,325447239,251808669)]
 nearest=lambda pts,q:min(range(len(pts)),key=lambda i:math.dist(pts[i],q))
 a=nearest(plan,road[-1]);b=nearest(plan,link[0])
 assert a<b and math.dist(road[-1],plan[a])<12
 finish=plan[a+1:b]+link+grepon[nearest(grepon,link[-1])+1:]
 legs=[dict(kind='foot',points=foot),dict(kind='ski',points=road+finish,turnLimit=1.1)]
 # A single inset spans the gaps between the streamed surveys. RG encodes
 # elevation, B the feathered bank and A the same edge distance as ski.py.
 j,i=np.mgrid[:1024,:1024]
 grid=np.stack([900+3*i,-5500+2*j],axis=-1)
 layer=np.zeros((1024,1024,4),np.uint8)
 # Keep the hillside beyond the cut. Filter only the shoulders, so the
 # contour of the trail bed survives interpolation across narrow bends.
 hillside=sample(G,*np.moveaxis((grid-origin)/2,-1,0))
 relief=hillside.copy()
 weight=np.zeros_like(relief)
 for hike in (True,False):
  if hike:
   line=LineString(foot)
   xy=np.array([line.interpolate(u).coords[0] for u in np.linspace(0,line.length,1+round(line.length))])
   radius=np.full(len(xy),2.6)
  else:xy,radius=center,width
  bed=sample(G,*((xy-origin)/2).T)
  # Iron out isolated returns, keeping the gradient along the forest road.
  h=nd.gaussian_filter1d(bed,4 if hike else 9,mode='nearest')
  if not hike:
   h=nd.gaussian_filter1d(np.minimum.accumulate(h+np.arange(len(h))*.015)-np.arange(len(h))*.015,5)
  print('boot' if hike else 'ski',len(h),h[0],h[-1],'grade',np.diff(h).min(),np.diff(h).max(),'max cut',abs(h-bed).max())
  distance,idx=cKDTree(xy).query(grid,distance_upper_bound=32)
  mask=distance<32
  k=idx[mask];edge=radius[k]-distance[mask]
  blend=smooth((edge+11)/10)
  # Fade onto the glacier and the already groomed Planards piste.
  blend*=smooth((k if hike else len(h)-1-k)/25)
  use=blend>weight[mask]
  relief[mask]=np.where(use,hillside[mask]+blend*(h[k]-hillside[mask]),relief[mask])
  weight[mask]=np.maximum(weight[mask],blend)
  trail=bytes8(52+edge*5) if not hike else np.zeros(len(k))
  layer[mask,2]=np.maximum(layer[mask,2],bytes8(255*smooth((edge+20)/12)*smooth((k if hike else len(h)-1-k)/25)))
  layer[mask,3]=np.maximum(layer[mask,3],trail)
 relief+=(nd.gaussian_filter(relief,(1.25,.84))-relief)*(1-.91*weight)
 y=np.rint(relief*10).astype(int)
 layer[:,:,0]=y>>8
 layer[:,:,1]=y&255
 layer[~nd.maximum_filter(layer[:,:,2]>0,9)]=0
 (dist.parent/'mottets.dat').write_bytes(gzip.compress(layer.tobytes(),mtime=0))
 (dist.parent/'mottets.json').write_bytes(compact(legs))
 full=classic[:classic.index(grand[0])]+grand+moyen[moyen.index(grand[-1])+1:]+classic[classic.index(moyen[-1])+1:]+foot[1:]+legs[1]['points'][1:]
 world=Transformer.from_crs(2154,4326,always_xy=True)
 x,z=np.array(full).T
 routes=json.loads((dist.parent/'routes.json').read_text())
 routes['Grand Envers du Plan → Chamonix']=np.round(np.array(world.transform(1e6+x,6540000-z)).T,6).tolist()
 (dist.parent/'routes.json').write_text(json.dumps(routes,separators=(',',':')))

if __name__=='__main__':
 if '--fetch' in sys.argv:fetch()
 build()
