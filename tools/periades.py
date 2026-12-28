"""Generate the Périades camera rail from the route and the rendered elevation grids.
The eye and the tracked point are separate. A projected terrain envelope keeps
the route visible while the camera arcs past the notch and into Mont Mallet.
"""
import json
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.ndimage import gaussian_filter1d as smooth, maximum_filter1d
from check import ground, read, dist, np

loop=read('periades')
vb=read('lines')['Vallée Blanche classique']
# The camera glides up the mapped corridor without chasing individual kick turns.
axis=loop.get('axis',loop['glacier'])
route=np.array(vb[:loop['enter']]+axis[:-1]+loop['crossing'][:-1]+loop['descent'][:-1]+vb[loop['rejoin']:])
# Seconds, route vertex, bearing, horizontal offset and nominal elevation offset.
keys=np.array([
 [0,0,45,338,235],
 [5,32,32,385,335],
 [10,40,47,520,340],
 [17,44,66,535,303],
 [23,48,107,500,329],
 [29,56,153,507,310],
 [35,61,173,466,275],
 [40,64,149,366,266],
 [45,65,112,359,280],
 [49,67,81,358,254],
 [52,73,71,433,206],
 [58,79,63,520,143],
 [64,84,66,420,121],
 [69,86,94,364,124],
 [74,91,137,311,148],
 [79,95,161,361,305],
 [85,97,133,475,363],
 [92,102,155,536,377],
 [99,106,223,555,305],
 [105,107,246,531,322],
 [117,108,235,644,375],
 [124,112,207,530,278],
 [132,121,199,449,230],
 [141,130,161,496,285]
])
lengths=np.r_[0,np.cumsum(np.linalg.norm(np.diff(route,axis=0),axis=1))]
T=np.arange(1411)*.1
s=PchipInterpolator(keys[:,0],lengths[keys[:,1]])(T)
Txy=np.stack([np.interp(s,lengths,q) for q in route.T],1)
tx,tz=smooth(Txy,8,axis=0,mode='nearest').T
tx+=(route[0,0]-tx[0])*np.exp(-(T/1.4)**2)
tz+=(route[0,1]-tz[0])*np.exp(-(T/1.4)**2)
ty=smooth(ground(tx,tz),6,mode='nearest')+11.
angle,arm,rise=CubicSpline(keys[:,0],keys[:,2:],bc_type='natural')(T).T
angle=np.radians(angle)
dx,dz=-np.sin(angle)*arm,-np.cos(angle)*arm
# Conservative sight lines sampled at up to 10 m between points. Crest
# clearance rises gradually to preserve camera speed and avoid sudden lifts.
u=np.linspace(1.,.12,66)
x=tx[:,None]+dx[:,None]*u
z=tz[:,None]+dz[:,None]*u
h=ground(x.ravel(),z.ravel()).reshape(x.shape)
limit=np.max((h-ty[:,None]+67.*u)/u,axis=1)
lift=smooth(maximum_filter1d(np.maximum(limit-rise,0),27),11)
y=smooth(ty+rise+lift,10,mode='nearest')
eye=np.stack([tx+dx,y,tz+dz],1)
eye=smooth(eye,6,axis=0,mode='nearest')
target=np.stack([tx,ty,tz],1)
# Ease the first and last camera motion for a still handoff.
edge=np.minimum(T,T[-1]-T)
timing=T-np.sign(T[-1]*.5-T)*edge*(1-np.minimum(edge/3.,1))**3
eye=CubicSpline(T,eye)(timing)
target=CubicSpline(T,target)(timing)
table=np.round(np.hstack([eye,target]),3)
with open(dist/'tour.json','w') as stream:json.dump(table.tolist(),stream,separators=(',',':'))
if __name__=='__main__':
 v=np.linalg.norm(np.gradient(eye,T,axis=0),axis=1)
 yaw=np.rad2deg(np.unwrap(np.arctan2(*(target-eye)[:,[0,2]].T)))
 pitch=np.rad2deg(np.arctan2(ty-y,arm))
 clearance=eye[:,1]-ground(eye[:,0],eye[:,2])
 print('clearance',clearance.min(),'max lift',lift.max(),'speed',v.max(),'pitch rate',np.abs(np.gradient(pitch,T)).max(),'yaw rate',np.abs(np.gradient(yaw,T)).max())
 for t in range(0,142,4):
  i=t*10
  print(t,*(np.array([v[i],yaw[i],pitch[i],clearance[i],lift[i]]).round().astype(int)))
