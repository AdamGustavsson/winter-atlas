"""Grands Mulets illustration. The switchbacks are fitted to rendered relief.
No current conditions, route finding or assessment of glacier hazards.
Run with the same dependencies as skintrack.py.
"""
import json
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.ndimage import gaussian_filter1d as smooth, maximum_filter1d
from pyproj import Transformer
from check import np, ground, dist, read
from skintrack import fit

route=np.asarray(read('lines')['Grands Mulets'])
areas=[(660,-320,1330,660),(-1010,2020,50,3270),(-1470,3140,-500,4440),(-1270,4290,-350,5400),(-1580,5160,-460,6340)]

# (rendered elevation patch, first & last mapped vertices, hand-drawn reversals)
climbs=[
 (0,68,69,[(944,-6),(1021,91),(913,65),(982,161),(880,141)]),
 (1,89,106,[(-657,2596),(-751,2626),(-655,2670),(-747,2692),(-649,2726),(-738,2750),(-663,2788),(-752,2790),(-671,2834),(-782,2859),(-694,2887)]),
 (1,110,117,[(-619,2966),(-655,2990),(-601,3001),(-640,3022)]),
 (1,126,139,[(-642,3096),(-596,3133),(-666,3131),(-635,3198),(-703,3187),(-671,3249)]),
 (2,162,210,[(-1030,3624),(-1120,3615),(-1065,3650),(-1124,3680),(-1079,3696),(-1110,3726),(-1064,3747),(-1102,3778),(-1022,3810),(-1080,3855),(-997,3887),(-1075,3918)]),
 (2,224,246,[(-954,4092),(-880,4107),(-964,4153),(-888,4166),(-970,4203),(-873,4213),(-937,4258),(-850,4253)]),
 (3,265,280,[(-786,4751),(-699,4779),(-791,4796),(-704,4822),(-808,4844),(-740,4879)]),
 (3,287,295,[(-780,4977),(-851,4988),(-780,5014),(-840,5032)]),
 (4,318,334,[(-994,5567),(-1028,5676),(-1104,5551),(-1153,5664),(-1209,5549)]),
 (4,349,360,[(-1205,5960),(-1217,6047),(-1163,5986),(-1182,6067),(-1135,6023),(-1156,6092),(-1109,6058)])
]

def save(name,data):
 (dist/(name+'.json')).write_text(json.dumps(data,separators=(',',':')))

def overlay():
 # Keep the mapped glacier crossings between climbs. The refuge approach
 # doubles back along the same spur. Draw that stroke only once.
 legs=[]
 def leg(a,b,mode='link',xy=None,turns=None):
  item=dict(start=a,end=b,mode=mode,points=(route[a:b+1] if xy is None else xy).tolist())
  if turns is not None:item['turns']=turns.tolist()
  legs.append(item)
 last=0
 patch=None
 for k,start,end,turns in climbs:
  if last<118<start:
   assert np.array_equal(route[118:121],route[122:119:-1])
   leg(last,118)
   leg(118,120,'foot')
   last=122
  leg(last,start)
  if patch!=k:
   patch=k
   x0,z0,x1,z1=areas[k]
   z,x=np.mgrid[z0:z1:2,x0:x1:2]
   field=(x0,z0,ground(x.ravel(),z.ravel()).reshape(x.shape).astype(float))
  anchors=np.vstack((route[start],turns,route[end])).astype(float)
  path,corners=fit(anchors,field)
  leg(start,end,'skin',path,corners)
  last=end
 leg(last,len(route)-1,'foot')
 full=[legs[0]['points'][0]]
 for segment in legs:
  pts=segment['points']
  assert full[-1]==pts[0]
  full+=pts[1:]
  if segment['end']==120:full+=pts[-2::-1]
 # Keep the exact original station and summit coordinates in the source layer.
 routes=read('routes')
 source=routes['Grands Mulets']
 x,z=np.array(full[1:-1]).T
 lon,lat=Transformer.from_crs(2154,4326,always_xy=True).transform(x+1e6,6540000-z)
 routes['Grands Mulets']=source[:1]+np.stack([lon,lat],1).round(6).tolist()+source[-1:]
 save('mulets-track',legs)
 save('routes',routes)
 print(sum(len(v) for _,_,_,v in climbs),'kick turns,',len(full),'points')

# Seconds, progress (node on the unswitched axis), heading in degrees
# from south towards east, horizontal arm and elevation above the subject.
keys=np.array([
 [0,0,44,124,56], [6,53,18,249,129], [12,66,-18,354,190],
 [17,69,-37,267,125], [24,73,-49,540,236], [32,79,-22,623,255],
 [39,86,-9,525,245], [46,93,13,390,193], [53,103,23,258,123],
 [58,111,-6,286,148], [63,117,-44,180,83], [67,120,-68,95,36],
 [70,122,-80,111,51], [76,139,-59,311,166], [84,162,-17,409,210],
 [90,188,15,303,140], [96,210,29,381,172], [102,232,18,330,186],
 [108,249,2,438,213], [114,265,-18,360,182], [121,286,-26,297,157],
 [127,304,-9,509,200], [133,319,-31,505,251], [140,335,-51,395,192],
 [146,349,-12,421,196], [152,360,34,315,144], [159,440,60,361,144],
 [165,525,78,435,182], [170,557,84,334,142], [176,631,108,224,92],
 [179,636,125,255,90], [188,636,179,646,214]
])

def fly():
 t=np.arange(10*keys[-1,0]+1)/10
 # The film travels between the climbs, independently of every kick turn.
 lengths=np.r_[0,np.cumsum(np.linalg.norm(np.diff(route,axis=0),axis=1))]
 d=PchipInterpolator(keys[:,0],lengths[keys[:,1]])(t)
 center=np.stack([np.interp(d,lengths,v) for v in route.T],1)
 target=smooth(center,10,axis=0,mode='nearest')
 target+=(route[0]-target[0])*np.exp(-(t[:,None]/2.)**2)
 tx,tz=target.T
 ty=smooth(ground(tx,tz),8,mode='nearest')+9
 target=np.stack([tx,ty,tz],1)
 # Draw close alongside the refuge as the camera passes the spur.
 # Aim above the glacier behind the rock, so the lens can drift onto
 # the roof without rising sharply and pitching down over the refuge.
 target[:,1]+=19*np.exp(-((t-62.8)/3.7)**2)
 hut=np.exp(-((t-67.45)/np.where(t<67.45,4.7,3.8))**4)
 target+=(np.array([-563.,3052.,3021.])-target)*hut[:,None]
 target=smooth(target,4,axis=0,mode='nearest')
 target[:,[0,2]]+=(route[0]-target[0,[0,2]])*np.exp(-(t[:,None]/2.)**2)
 # Averaging an aim point across a ridge can leave the lens pointed
 # into the mountain. Anticipate the crest without a per-frame clamp.
 floor=ground(*target[:,[0,2]].T)+5
 deficit=np.maximum(0,floor-target[:,1])
 target[:,1]+=smooth(maximum_filter1d(deficit,29),9)*1.15
 tx,ty,tz=target.T
 heading,arm,rise=CubicSpline(keys[:,0],keys[:,2:],bc_type='natural')(t).T
 dx,dz=-np.sin(np.radians(heading))*arm,-np.cos(np.radians(heading))*arm
 # Test the view ray against the same grids as the renderer. Increase
 # clearance ahead of obstructions so the eye never snaps to a new height.
 u=np.linspace(1.,.07,100)
 x=tx[:,None]+dx[:,None]*u
 z=tz[:,None]+dz[:,None]*u
 h=ground(x.ravel(),z.ravel()).reshape(x.shape)
 margin=58-34*np.exp(-((t-67.5)/4.3)**2)
 limit=np.max((h-ty[:,None])/u,axis=1)+margin
 lift=smooth(maximum_filter1d(np.maximum(limit-rise,0),25),12)
 y=smooth(ty+rise+lift,9,mode='nearest')
 eye=smooth(np.stack([tx+dx,y,tz+dz],1),6,axis=0,mode='nearest')
 target=np.stack([tx,ty,tz],1)
 # Ease onto the approach and off the final orbit.
 edge=np.minimum(t,t[-1]-t)
 clock=t-np.sign(t[-1]/2-t)*edge*(1-np.minimum(edge/3.,1))**3
 eye=CubicSpline(t,eye)(clock)
 target=CubicSpline(t,target)(clock)
 save('mulets',np.hstack([eye,target]).round(3).tolist())
 print('Flight',t[-1],'s. Maximum additional lift %.1f m'%lift.max())
 return eye,target,lift

if __name__=='__main__':
 overlay()
 fly()
