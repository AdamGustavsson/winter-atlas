"""Run once after midi_tours.py, before route-profiles.py."""
from midi_tours import dist, geographic, midi, np, nd, Image, json, smooth

# Illustrative winter Z on the north side. Keep the glacier junction and
# downstream indices, including the Périades branch, exactly where they were.
read=lambda name:json.loads((dist/name).read_text())
lines,west,routes=map(read,['lines.json','west.json','routes.json'])
name='Vallée Blanche classique'
classic=lines[name]
world=geographic(list(zip(classic,routes[name])))
path=classic[:2]+[[1463,1548.5],[1471,1545.5],[1474,1543],[1473,1540],
                   [1456,1528],[1455,1525],[1457,1523]]+classic[9:26]
assert len(path)==26 and path[-1]==west['Approach'][25]
if classic[:26]==path: raise SystemExit('Winter Z already installed')
classic[:26]=west['Approach'][:26]=path
for key in (name,'Tour des Périades','Glacier Rond','Couloir des Cosmiques'):
 routes[key][:26]=world(path)
for file,data in [('lines',lines),('west',west),('routes',routes)]:
 (dist/(file+'.json')).write_text(json.dumps(data,separators=(',',':')))

# Cut a narrow level tread across the slope. Blend the backslope and
# downhill lip into the survey, leaving the station exit intact.
z,x=np.mgrid[1490:1557:.5,1432:1500:.5]
region=np.s_[382:516,642:778]
ground=midi[region]
d=np.full_like(x,np.inf)
target=ground.copy()
p=np.array(path[:11])
s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]
u=np.linspace(0,s[-1],500)
a,b=(np.interp(u,s,v) for v in p.T)
y=nd.gaussian_filter1d(nd.map_coordinates(midi,[(b-1299)*2,(a-1111)*2],order=1),7)
for i,((a,b),(c,e)) in enumerate(zip(p,p[1:])):
 dx,dz=c-a,e-b
 t=np.clip(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1)
 r=np.hypot(x-a-t*dx,z-b-t*dz)
 h=np.interp(s[i]+t*(s[i+1]-s[i]),u,y)
 target=np.where(r<d,h-.32,target)
 d=np.minimum(d,r)
w=smooth(-d,-2,-.68)*smooth(x,1440,1448)*smooth(z,1498,1506)
ground+=(target-ground)*w
dm=np.uint16(np.round(midi*10))
Image.fromarray(np.uint8(np.stack((dm>>8,dm%256,dm*0),2))).save(dist/'midi.png',optimize=True)
im=Image.open(dist/'midiN.jpg')
normals=np.array(im)
gz,gx=np.gradient(nd.gaussian_filter(ground,.8),.5)
k=127/np.sqrt(1+gx*gx+gz*gz)
mask=nd.maximum_filter(w,5)>0
normals[region][:,:,:2][mask]=np.stack((128-k*gx,128-k*gz),2)[mask]
Image.fromarray(normals).save(dist/'midiN.jpg',qtables=im.quantization,subsampling=0)
