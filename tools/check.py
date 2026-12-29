"""Validate the static data, the renderer's six flight tracks and shared route topology.
Checks sampled terrain only. Displaced ice, trees, cables and buildings are separate.
"""
import gzip
import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.ndimage import map_coordinates

root=Path(__file__).resolve().parents[1]
dist=root/'dist'
def read(name):return json.loads((dist/(name+'.json')).read_text())
def height(name):
 a=np.asarray(Image.open(dist/(name+'.png')),dtype='f')
 return (256*a[:,:,0]+a[:,:,1])/10+(.5*a[:,:,2] if name=='dent' else 0)
def sample(a,x,z):
 return map_coordinates(a,[z,x],order=1,mode='nearest')
def ground(x,z):
 g=sample(height('alps'),(x+11000)/8,(z+11600)/8)
 # The regional grid takes over north of the base mesh, as in main.js.
 edge=np.minimum.reduce([(x+11000)/8,(z+11600)/8]);t=np.clip((edge-3.2)/44.8,0,1)
 if edge.min()<48:
  regional=sample(height('far'),(x+36600)/50,(z+37200)/50)
  g=regional+(g-regional)*t*t*(3-2*t)
 residual=(np.array(Image.open(dist/'survey.jpg'),dtype='f')-128)/13
 i=(x+2048)/2
 j=(z+5376)/2
 g+=np.where((i>=0)&(j>=0)&(i<4095)&(j<6143),sample(residual,i,j),0)
 for name,X,Z,s in [('face',300,-830,1.5),('ice',3900,100,1),('micro',4300,776,.5),('west',352,1472,.5),
                     ('dent',6236,2936,.5),('val',-405,-2981,.5),('line',470,-1670,840/1536),('midi',1111,1299,.5),
                     ('hut',-660,2924,.5),('summit',-586,6250,.5)]:
  i,j=(x-X)/s,(z-Z)/s
  h=height(name)
  n=len(h)
  d=np.minimum.reduce([i,j,n-1-i,n-1-j])
  if name in ['micro','ice']:w=(d>=0)*1.
  else:
   if name in ['west','face']:d=np.minimum.reduce([i,j,n-i,n-j])
   t=np.clip((d/n-.001)/.042 if name=='west' else d/(n*(.03 if name=='face' else .0664)),0,1)
   w=t*t*(3-2*t)
  g+=w*(sample(h,i,j)-g)
 return g

def check_panoramic(station):
 # Each track runs continuously from the Midi through the angle station
 # and suspended saddle to Helbronner. A free span cannot have a crest.
 lines=[np.array(p) for k,*p in station['cables'] if k==0]
 assert len(lines)==5
 tracks,stays=lines[:2],lines[2:]
 for line in tracks:
  x,y,z=line.T
  run=np.hypot(np.diff(x),np.diff(z))
  assert np.all(run>0)
  slope=np.diff(y)/run
  turns=np.where(np.diff(slope)<-.02)[0]+1
  assert len(turns)==2, 'Unsupported bend on the Panoramic Mont Blanc'
  i,j=turns
  assert abs(x[i]-2770)<22 and abs(z[i]-2628)<20
  assert abs(x[j]-4699)<5 and abs(z[j]-4706)<12
  assert min(np.linalg.norm(stays[1][:,[0,2]]-line[j,[0,2]],axis=1))<.02
  span=line[i:j+1]
  chord=span[-1,[0,2]]-span[0,[0,2]]
  length=np.linalg.norm(chord)
  delta=span[:,[0,2]]-span[0,[0,2]]
  assert np.abs(delta@np.array([-chord[1],chord[0]])/length).max()<.03
  sag=np.max(y[i]+(y[j]-y[i])*(delta@chord)/length**2-span[:,1])
  assert 2800<length<2870 and 245<sag<270
  print('Géant span %.1f m, sag %.1f m'%(length,sag))
 # Include the three transverse suspension cables and test between vertices.
 samples=[np.linspace(l[:-1],l[1:],21).reshape(-1,3) for l in lines]
 x,y,z=np.concatenate(samples).T
 assert np.all(y>ground(x,z)), 'Panoramic cable intersects terrain'

def check_glacier_lines(lines,legs):
 # Match the spacing and hollow test in tourers.js. This checks only the
 # illustrated centrelines, not the side of every turn or real glacier travel.
 classic,moyen,grand,_=lines.values()
 # The narrow slot below the Midi falls between the usual 3 m samples.
 # Check the shared classic/Périades bend against the half-metre snow grid.
 bend=np.asarray(classic[43:55])
 distance=np.r_[0,np.cumsum(np.linalg.norm(np.diff(bend,axis=0),axis=1))]
 x,z=[np.interp(np.arange(0,distance[-1],.2),distance,c) for c in bend.T]
 snow=sample(height('midi'),(x-1111)*2,(z-1299)*2)
 assert z.min()<1525 and z.max()>1540
 assert (nd.uniform_filter1d(snow,15,mode='nearest')-snow)[8:-8].max()<.4,'Classic descent enters the Midi slot'
 down=read('mulets-down')
 assert down[0]==legs[-1]['points'][0] and down[-1]==legs[0]['points'][0]
 assert moyen[0]==grand[0]==classic[26] and grand[-1] in moyen and moyen[-1] in classic
 paths=[]
 for line in (grand,moyen,down):
  p=np.asarray(line)
  length=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
  assert np.diff(length).min()>0
  d=np.linspace(0,length[-1],1+round(length[-1]/3))
  paths.append(np.array([np.interp(d,length,c) for c in p.T]).T)
 heights=ground(*np.vstack(paths).T)
 for name,path in zip(('Grand Envers','Moyen Envers','Mulets descent'),paths):
  h,heights=heights[:len(path)],heights[len(path):]
  dip=nd.uniform_filter1d(h,13,mode='nearest')-h
  assert dip.max()<=2.6 and np.max(np.abs(np.diff(h)))<=3.75,name
  print(name,len(path),'samples, deepest hollow %.2f m'%dip.max())

def check():
 for f in dist.glob('*'):
  if f.suffix in ('.png','.jpg'):
   with Image.open(f) as im:im.verify()
 trees=np.fromfile(dist/'trees.bin','<u2').reshape(-1,3)
 assert (trees[:,2]&32767).min()>0 and (trees[:,2]&32767).max()<1000
 assert (trees[:,2]>=32768).sum()==7853
 # A wrapped 62 m horizon ray creates straight steps 124 samples from the edges.
 visibility=np.asarray(Image.open(dist/'mn.jpg'),dtype='i2')[:,:,2]
 seams=[float(np.median(np.abs(channel[j]-channel[j-1])))
        for channel in (visibility,visibility.T) for j in (124,len(channel)-124)]
 print('Icefall median sky visibility steps',seams)
 assert max(seams)<12, 'Check the icefall horizon for opposite-edge sampling'
 assert len((dist/'lod.bin').read_bytes())==sum(4**i for i in range(6))
 cells=read('village')
 count=0
 for x,z,lo,hi,first,n in cells:
  assert count==first and lo<hi and n%3==0
  count+=n
 assert len(gzip.decompress((dist/'village.dat').read_bytes()))==count*12
 station=read('station')
 check_panoramic(station)
 mesh=(dist/'dent.bin').read_bytes()
 nv,nt,*origin=np.frombuffer(mesh,dtype='<i4',count=5)
 indices=np.frombuffer(mesh,dtype='<u4',offset=20+18*nv+2*(nv%2))
 assert len(indices)==nt*3 and indices.max()<nv
 print('Dent du Géant',nv,'vertices and',nt,'triangles')
 print('Trees',len(trees),'building triangles',count//3,'lift parts',len(station['parts']),'cable curves',len(station['cables']))
 routes=read('routes')
 west=read('west')
 lines=read('lines')
 for line in [*read('brevent-lines'),read('passon')]:
  legs=line['legs']
  assert all(a['points'][-1]==b['points'][0] for a,b in zip(legs,legs[1:]))
  assert sum(len(l['points'])-1 for l in legs)+1==len(routes[line['name']])
 passon=read('passon')['legs']
 assert [leg['kind'] for leg in passon]==['ski','foot','skin','foot','ski']
 bank=np.array(passon[1]['points'])
 assert np.linalg.norm(bank[-1]-[8276,-8200])<2
 assert np.linalg.norm(np.diff(bank,axis=0),axis=1).sum()<300
 for points,anchor in [(passon[0]['points'],(6678,-6418)),(passon[-1]['points'],(8324,-9616))]:
  assert np.linalg.norm(np.array(points[0])-anchor)<8
 assert np.linalg.norm(np.array(passon[-1]['points'][-1])-[5390,-12210])<25
 depth=np.asarray(Image.open(dist/'argentiereDepth.jpg'))
 for name,drop in zip(['argentiere','argentiereUpper'],np.split(depth,2)):
  normals=np.asarray(Image.open(dist/(name+'N.jpg')),dtype=float)
  mask=normals[:,:,2]>200
  assert .1<mask.mean()<.4 and np.sum(mask&(drop>48))>5000
  assert not mask[[0,-1]].any() and not mask[:,[0,-1]].any()
 assert len(routes)==12 and len(lines)==4
 # The west face normal rows are concentrated on the two descents.
 # Compare with half-metre slope directions on the finished winter surface.
 relief=nd.gaussian_filter(height('west'),.8)
 dz,dx=np.gradient(relief,.5)
 normals=(np.asarray(Image.open(dist/'westN.jpg'),dtype='f')-128)/127
 assert normals.shape==(1024,1024,3)
 for k in ('Glacier Rond','Couloir des Cosmiques'):
  x,z=(np.array(west[k])-[352,1472]).T
  z=z[:,None]+np.arange(-80,81)
  x=np.broadcast_to(x[:,None],z.shape)
  gx,gz=sample(dx,x*2,z*2),sample(dz,x*2,z*2)
  length=np.sqrt(1+gx*gx+gz*gz)
  steep=(z>344)&(z<856)&(length>1/.65)
  row=.5*z+np.clip(z-344,0,512)
  u,v=(sample(normals[:,:,i],x,row) for i in [0,1])
  dot=(np.sqrt(np.maximum(0,1-u*u-v*v))-u*gx-v*gz)/length
  error=np.degrees(np.arccos(np.clip(dot[steep],-1,1)))
  assert np.median(error)<4 and np.percentile(error,95)<11,k
  assert west[k][0]==west['Approach'][-1] and west[k][-1]==west['Return'][0]
  full=west['Approach']+west[k][1:]+west['Return'][1:]
  assert full[0]==lines['Vallée Blanche classique'][0] and full[-1]==lines['Grands Mulets'][0]
  assert len(full)==len(routes[k]) and routes[k][0]==routes['Vallée Blanche classique'][0] and routes[k][-1]==routes['Grands Mulets'][0]
  print(k,len(full),'points from upper station to Plan')
 tour=read('periades')
 start,end=tour['enter'],tour['rejoin']
 classic=lines['Vallée Blanche classique']
 vb=routes['Vallée Blanche classique']
 track=routes['Tour des Périades']
 assert 0<start<end<len(vb)
 assert classic[start]==tour['glacier'][0] and classic[end]==tour['descent'][-1]
 assert tour['glacier'][-1]==tour['crossing'][0] and tour['crossing'][-1]==tour['descent'][0]
 assert track[:start+1]==vb[:start+1] and track[-(len(vb)-end):]==vb[end:]
 assert len(track)==start+len(vb)-end+sum(len(tour[k])-1 for k in ['glacier','crossing','descent'])
 print('Tour des Périades',len(track),'points via Brèche Puiseux')
 # Check that each illustrated traverse gains height and changes the
 # direction of the previous turn. The camera has a separate smooth axis.
 path=np.asarray(tour['glacier'])
 corners=np.asarray(tour['turns'])
 axis=tour['axis']
 assert axis[:corners[0]+1]==tour['glacier'][:corners[0]+1]
 assert corners[-1]==len(path)-1 and axis[-1]==tour['crossing'][0]
 assert np.diff(corners).min()>=3
 vec=np.diff(path[corners],axis=0)
 sign=np.sign(vec[1:,1]*vec[:-1,0]-vec[1:,0]*vec[:-1,1])
 assert len(sign)>=2 and np.all(sign[1:]*sign[:-1]<0)
 s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))]
 h=ground(*path[corners].T)
 grades=np.rad2deg(np.arctan(np.diff(h)/np.diff(s[corners])))
 assert grades.min()>5 and grades.max()<20
 print('Périades ascent',len(sign),'turns, median traverse %.1f degrees'%np.median(grades))
 legs=read('mulets-track')
 check_glacier_lines(lines,legs)
 axis=lines['Grands Mulets']
 assert legs[0]['start']==0 and legs[-1]['end']==len(axis)-1
 assert legs[-1]['mode']=='foot' and legs[-1]['start']==360
 count=1
 prev=0
 samples=[]
 for leg in legs:
  a,b,p=leg['start'],leg['end'],leg['points']
  assert a==prev and p[0]==axis[a] and p[-1]==axis[b]
  prev=b
  count+=len(p)-1
  if b==120:
   assert leg['mode']=='foot' and p[::-1]==axis[120:123]
   count+=len(p)-1
   prev=122
  if leg['mode']!='skin':
   if leg['mode']=='link' and len(p)>b-a+1:
    # Fitted snow traverses keep the film axis and its chapter indices.
    from scipy.spatial import cKDTree
    guide=np.asarray(axis[a:b+1])
    dense=np.linspace(guide[:-1],guide[1:],101).reshape(-1,2)
    assert cKDTree(dense).query(p)[0].max()<110
   else:
    assert axis[a:b+1]==p
   continue
  xy=np.asarray(p)
  turns=np.asarray(leg['turns'])
  assert turns[0]==0 and turns[-1]==len(p)-1 and np.diff(turns).min()>=3
  ds=np.linalg.norm(np.diff(xy,axis=0),axis=1)
  assert ds.min()>.1
  vec=np.diff(xy[turns],axis=0)
  sign=vec[1:,1]*vec[:-1,0]-vec[1:,0]*vec[:-1,1]
  assert len(sign)>=2 and np.all(sign[1:]*sign[:-1]<0)
  samples.append((xy[turns],np.diff(np.r_[0,np.cumsum(ds)][turns])))
 assert len(samples)==10 and count==len(routes['Grands Mulets'])
 heights=ground(*np.vstack([xy for xy,_ in samples]).T)
 grades=[]
 for xy,length in samples:
  grades.extend(np.degrees(np.arctan(np.diff(heights[:len(xy)])/length)))
  heights=heights[len(xy):]
 assert len(grades)==78 and min(grades)>5 and max(grades)<20
 print('Grands Mulets',len(grades)-len(samples),'turns, median traverse %.1f degrees'%np.median(grades))
 for tour in read('tours'):
  legs=tour['legs'];points=[legs[0]['points'][0]]
  for leg in legs:
   p=np.asarray(leg['points']);assert leg['points'][0]==points[-1];points+=leg['points'][1:]
   step=np.linalg.norm(np.diff(p,axis=0),axis=1);assert .5<step.min() and step.max()<9
   if leg['mode']=='skin':
    # Averaged over 40 m, which the 8 m base grid resolves.
    h=nd.gaussian_filter1d(ground(*p.T),5);grade=np.degrees(np.arctan(np.diff(h)/step))
    assert leg['turns'][0]==0 and leg['turns'][-1]==len(p)-1 and np.percentile(grade,97)<24
  assert len(points)==len(routes[tour['name']]) and len(tour['chapters'])==len(legs)
  print(tour['name'],len(points),'points,',sum(leg['mode']=='skin' for leg in legs),'climbs')
 for name in ['flight','tram','tour','mulets','crochues','belvedere']:
  track=np.array(read(name))
  time=np.arange((len(track)-1)*6+1)/6
  i=np.floor(time).astype(int)
  f=(time-i)[:,None]
  a,p,q,b=[track[(i+j).clip(0,len(track)-1)] for j in [-1,0,1,2]]
  frame=p+.5*f*((q-a)+f*(2*a-5*p+4*q-b+f*(3*(p-q)+b-a)))
  assert np.isfinite(frame).all()
  eye=frame[:,:3]
  x,y,z=eye.T
  distance=np.linalg.norm(eye-frame[:,3:],axis=1)
  clear=y-ground(x,z)
  print(name,len(eye),'frames at 60 Hz. Min clearance %.1f m at %.1f s. Camera floor adjustments: %d'%(
      clear.min(),time[clear.argmin()]/10,(clear<np.clip(distance*.075,2.4,30)).sum()))
  assert np.all(clear>np.clip(distance*.075,2.4,30))
  if name in ['crochues','belvedere']:
   bearing=np.unwrap(np.arctan2(frame[:,3]-x,frame[:,5]-z))
   assert np.abs(np.diff(np.degrees(bearing))*60).max()<16 and len(eye)>8000
  if name in ['tour','mulets']:
   if name=='tour':assert len(track)==1411 and distance.min()>275
   else:
    assert len(track)==1881 and distance.min()>85
    for sec,center in [(0,axis[0]),(67.5,[-563,3021]),(188,axis[-1])]:
     assert np.linalg.norm(frame[round(sec*60),[3,5]]-center)<15
    pitch=np.degrees(np.arcsin((frame[:,4]-y)/distance))
    assert np.abs(np.diff(pitch)*60).max()<5
    # Check sight lines at the camera keyframes as well as the eye.
    # A clear eye alone can still leave the subject behind a rock fin.
    u=np.linspace(0,1,160)[None,:,None]
    rays=track[:,None,:3]*(1-u)+track[:,None,3:]*u
    sx,sy,sz=rays.reshape(-1,3).T
    sight=sy-ground(sx,sz)
    assert sight.min()>1
    print('Grands Mulets minimum line-of-sight clearance %.1f m'%sight.min())
   bearing=np.unwrap(np.arctan2(frame[:,3]-x,frame[:,5]-z))
   assert np.abs(np.diff(np.degrees(bearing))*60).max()<13

if __name__=='__main__':check()
