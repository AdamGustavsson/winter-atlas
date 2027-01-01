"""Fetch public valley mapping in Lambert-93. Cache all inputs outside the deployment."""
import sys,subprocess,json,time,os
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
# x,z origins, span, grid step
areas={'brevent':(-4600,-10000,7200,2),'montets':(2600,-11600,6400,2),'balme':(1800,-18000,6400,2),'houches':(-11800,-2800,7200,2),
 'montenvers':(3000,-4800,1280,2),
 # Ski touring terrain without lifts: the Bérard valley behind Flégère.
 'berard':(-3000,-14800,4800,2)}
project=Path(__file__).resolve().parents[1]
root=project.parent.parent if project.name=='.sites-checkout' else project.parent
cache=Path(os.environ.get('WINTER_SURVEY_DIR',root/'survey'))/'ski'
def get(name,url,expected=0):
 f=cache/name
 if f.exists():return
 for attempt in range(3):
  part=f.with_suffix(f.suffix+'.part')
  p=subprocess.run(['curl','-fLsS','--max-time','105','--user-agent','curl/8',url,'-o',str(part)])
  if p.returncode==0 and (part.stat().st_size==expected if expected else part.stat().st_size>1000):
   part.replace(f);print(name,f.stat().st_size,flush=True);return
  if p.returncode==6:raise RuntimeError('DNS blocked')
  time.sleep(2+attempt)
 print('failed',name,flush=True)
def dem(key,kind):
 if key=='brevent' and kind=='MNT':
  # Pixel centres align with the Lambert-93 two-metre grid at (-1416, -7520).
  get('pourrie-hd.bil','https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&CRS=EPSG:2154&BBOX=998583.75,6546496.25,999607.75,6547520.25&WIDTH=2048&HEIGHT=2048&STYLES=&LAYERS=IGNF_LIDAR-HD_MNT_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93&FORMAT=image/x-bil;bits=32',2048**2*4)
 x,z,s,d=areas[key];size=s//d
 for a in range(2):
  for b in range(2):
   w=size//2;u=1000000+x+a*s//2-1;v=6540000-z-b*s//2+1
   get(f'{key}-{kind}{a}{b}-{w}.bil' if key=='brevent' else f'{key}-{kind}{a}{b}.bil',f'https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=IGNF_LIDAR-HD_{kind}_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93&CRS=EPSG:2154&BBOX={u},{v-s//2},{u+s//2},{v}&WIDTH={w}&HEIGHT={w}&FORMAT=image/x-bil;bits=32&STYLES=',w*w*4)
def osm(key):
 from pyproj import Transformer
 x,z,s,d=areas[key]
 t=Transformer.from_crs(2154,4326,always_xy=True)
 for i,(l,r,top,bot) in enumerate({
  'brevent':[(-3290,550,-7010,-3960),(-1070,2200,-9200,-4980),(-1300,1550,-4030,-3050)],
  'houches':[(-11300,-7950,-230,3300),(-8040,-4900,-280,3030)],
  'montets':[(3050,7300,-10120,-5700)],
  'balme':[(2350,7100,-17280,-14300),(4200,7660,-14520,-11870),(2440,3560,-14450,-13150)],
  'montenvers':[(3000,4280,-4800,-3520)],
  'berard':[(-2900,3000,-14700,-9600)]
 }[key]):
  pts=[t.transform(1e6+x,6540000-z) for x in (l,r) for z in (top,bot)]
  xs,ys=zip(*pts);bbox=','.join(f'{v:.6f}' for v in (min(xs),min(ys),max(xs),max(ys)))
  get(f'{key}{i}.json',f'https://api.openstreetmap.org/api/0.6/map.json?bbox={bbox}')
  time.sleep(1.2)
if __name__=='__main__':
 cache.mkdir(parents=True,exist_ok=True)
 with ThreadPoolExecutor(3) as pool:
  jobs=[]
  for key in sys.argv[1:] or areas:
   jobs.extend([pool.submit(osm,key),pool.submit(dem,key,'MNT'),pool.submit(dem,key,'MNS')])
  for f in jobs:f.result()
