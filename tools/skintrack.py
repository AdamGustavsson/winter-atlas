"""Fit an illustrative set of Périades switchbacks to the viewer terrain.

The hand-placed vertices are art direction for this particular model.
This does not estimate glacier conditions, safe terrain or a navigable track.
Requires NumPy, Pillow, SciPy, Shapely and pyproj.
"""
import json
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.optimize import least_squares
from scipy.sparse import lil_matrix
from pyproj import Transformer
from shapely.geometry import LineString
from check import np, ground, dist, read

# Local metres. Tighter turns along the rough margin, longer on the open slope.
guides=np.array([
 [5342,1038],[5338,1096],[5454,1072],[5439,1176],[5511,1168],[5503,1250],
 [5615,1230],[5606,1302],[5660,1242],[5652,1300],[5694,1269],[5700,1301],
 [5725,1286],[5736,1328],[5754,1310],[5767,1356],[5788,1329],[5793,1379],
 [5819,1350],[5825,1397],[5847,1366],[5855,1391],[5878,1381],[5896,1441],
 [5936,1411],[5954,1478],[6008,1452],[6065,1518],[6125,1510],[6220,1610],
 [6286,1532],[6333,1673],[6424,1608],[6444,1726],[6514,1657],[6532,1820],
 [6610,1759],[6593,1870],[6676,1820],[6652,1922],[6717,1877],[6712,1996],
 [6773,1920],[6800,2040],[6842,1950],[6844,2023],[6866,1963],[6899,2013],
 [6922,1960]],dtype=float)

def fit(anchors,field=None):
 """Fit traverses on the Périades grid or a supplied 2 m terrain patch."""
 if field is None:
  x0,z0=5050,720
  z,x=np.mgrid[z0:2324:2,x0:7304:2]
  heights=ground(x.ravel(),z.ravel()).reshape(x.shape).astype(float)
 else:
  x0,z0,heights=field
 length=np.linalg.norm(np.diff(anchors,axis=0),axis=1)
 count=np.maximum(np.round(length/4).astype(int),3)
 corners=np.r_[0,np.cumsum(count)]
 center=np.stack([np.interp(np.arange(corners[-1]+1),corners,v) for v in anchors.T],1)
 step=(length/count).repeat(count)
 n=len(center)
 interior=np.setdiff1d(np.arange(n),corners)
 # Flatten a few steps around each kick turn. Bend the traverses to follow
 # the relief without rounding the reversals into downhill ski turns.
 at_turn=np.zeros(n-1,bool)
 at_turn[corners[:-1]]=True
 at_turn[corners[1:]-1]=True
 grade=(.253+.009*np.cos(np.arange(len(count))*1.6)).repeat(count)-.044*at_turn
 radius=np.full(n,11.) if field is not None else np.interp(center[:,0],[5350,5600,5680,5850,5910,5980,6150,6320,6630,6730,6870],
                              [16,13,7,6,9,7,11,18,14,9,7])
 radius[0]=radius[-1]=.001

 def residual(x,model):
  q=x.reshape(-1,2)
  h=map_coordinates(model,[(q[:,1]-z0)/2,(q[:,0]-x0)/2],order=1,mode='nearest')
  ds=np.linalg.norm(np.diff(q,axis=0),axis=1)
  g=np.diff(h)/ds
  d=np.diff(q,axis=0)/step[:,None]
  curvature=d[interior]-d[interior-1]
  return np.r_[((q-center)/radius[:,None]).ravel(),(ds/step-1)/.22,(g-grade)/.06,
               np.maximum(g-.323,0)/.023,np.minimum(g-.10,0)/.022,(curvature/.074).ravel()]

 # Each residual sees one vertex, one segment or a three-vertex bend.
 row=2*n
 J=lil_matrix((len(residual(center,heights)),row))
 J[np.arange(row),np.arange(row)]=1
 ix=np.arange(n-1)
 for _ in range(4):
  for col in range(4):J[row+ix,ix*2+col]=1
  row+=n-1
 for col in range(6):J[row+np.arange(2*len(interior)),2*(np.repeat(interior,2)-1)+col]=1
 J=J.tocsr()
 x=center.ravel()
 for sigma in ([2.4,1.2,.43] if field is None else [2.1,1.05,.51]):
  model=gaussian_filter(heights,sigma)
  x=least_squares(residual,x,args=(model,),jac_sparsity=J,diff_step=1e-7,max_nfev=90 if field is None else 66,
         ftol=1.e-5,tr_options={'atol':1.e-6,'btol':1.e-6,'maxiter':60}).x
 path=x.reshape(-1,2).round(2)
 path[[0,-1]]=anchors[[0,-1]]
 assert LineString(path).is_simple
 return path,corners

def write():
 path,corners=fit(guides)
 tour=read('periades')
 axis=tour.setdefault('axis',tour['glacier'])
 # Keep the mapped corridor for the camera, with independent turns for the overlay.
 offset=axis.index(path[0].tolist())
 assert axis[-1]==path[-1].tolist()==tour['crossing'][0]
 tour['glacier']=axis[:offset]+path.tolist()
 tour['turns']=(corners+offset).tolist()
 routes=read('routes')
 classic=routes['Vallée Blanche classique']
 full=tour['glacier'][:-1]+tour['crossing'][:-1]+tour['descent']
 x,z=np.array(full[1:-1]).T
 lon,lat=Transformer.from_crs(2154,4326,always_xy=True).transform(x+1e6,6540000-z)
 routes['Tour des Périades']=classic[:tour['enter']+1]+np.stack([lon,lat],1).round(6).tolist()+classic[tour['rejoin']:]
 for name,data in [('periades',tour),('routes',routes)]:
  (dist/(name+'.json')).write_text(json.dumps(data,separators=(',',':')))
 print(len(corners)-2,'turns over',round(LineString(path).length),'horizontal metres')

if __name__=='__main__':write()
