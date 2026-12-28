"""Writes dist/station.json: Aiguille du Midi cable car, from Chamonix to the summit structures.
x = easting - 1,000,000; z = 6,540,000 - northing; y = metres elevation.
Plans: OSM and BD TOPO footprints, corrected against LiDAR HD MNS roof heights. Details from photographs."""
import json,math,os
P=[]
def prism(p,y0,y1,m,r='deck',**k):P.append(dict(t='prism',p=p,y0=y0,y1=y1,m=m,r=r,**k))
def lathe(c,prof):P.append(dict(t='lathe',c=c,prof=prof))
def beam(a,b,w,m='steel',h=None,fine=0):P.append(dict(t='beam',a=a,b=b,w=w,h=h or w,m=m,**({'fine':1} if fine else {})))
# --- Piton Nord -------------------------------------------------------------
upper=[[1353,1508],[1377.3,1508],[1376.2,1515],[1374,1520.5],[1363,1521],[1351.5,1519.5],[1351.5,1512]]
lower=[[1351.5,1519.5],[1363,1521],[1374,1520.5],[1371.5,1529],[1350,1536.8],[1345.5,1530.5],[1350,1527]]
prism(upper,3779,3795.1,'clad',win=1,wall=1.2)
prism(upper,3758,3779,'concrete','concrete')
prism(lower,3779,3792.8,'clad',win=1,wall=1.1)
prism(lower,3756,3779,'concrete','concrete')
# sloping dock roof over the Chamonix cable car, open to the north
prism([[1353.5,1508],[1355,1500],[1377.3,1500],[1377.3,1508]],[3784,3784,3784,3784],[3795.1,3786.6,3786.6,3795.1],'clad','roof',win=0)
prism([[1360,1500],[1362,1491.5],[1370,1491.5],[1372,1500]],[3785.6,3781.6,3781.6,3785.6],[3786.6,3782.6,3782.6,3786.6],'clad','roof')
prism([[1353.5,1508],[1355,1501],[1358.5,1501],[1358.5,1508]],3764,3784,'clad')
prism([[1373.5,1508],[1373.5,1501],[1377.3,1501],[1377.3,1508]],3764,3784,'clad')
prism([[1364.8,1508],[1364.8,1501.5],[1366.6,1501.5],[1366.6,1508]],3768,3784,'concrete')
prism([[1355,1508],[1355,1499],[1377.3,1499],[1377.3,1508]],3762,3773.5,'concrete','concrete')
prism([[1367.5,1517.5],[1374,1517.5],[1374,1523],[1367.5,1523]],3792.8,[3797.6,3797.6,3796.9,3796.9],'clad','timber',win=1)
prism([[1342.5,1532],[1346,1530],[1349.6,1537.6],[1346,1539.4]],3779,3797.2,'clad','timber',win=1)
prism([[1342.5,1532],[1346,1530],[1349.6,1537.6],[1346,1539.4]],3756,3779,'concrete','concrete')
prism([[1354,1533.2],[1357.2,1532],[1358.4,1535.2],[1355.2,1536.4]],3786,3795.4,'clad','roof')
arav=[[1333.5,1541],[1343,1533.6],[1347.6,1540.5],[1337,1546.6]]
prism(arav,3780.6,3783,'clad',wall=1.1)
prism(arav,3752,3780.6,'concrete','concrete')
# stepped covered stair down the south face
for i in range(6):
 f=lambda t:(1348.6+(1377.5-1348.6)*t,1539.2-6.6*t-1.6*t*(1-t))
 (ax,az),(bx,bz)=f(i/6),f((i+1)/6)
 y=3785.6-i*.95
 prism([[ax,az-1.5],[bx,bz-1.5],[bx,bz+2],[ax,az+2]],y-3.1,[y+.7,y+.7,y-.35,y-.35],'glazed','terracotta')
 prism([[ax,az-1.5],[bx,bz-1.5],[bx,bz+2],[ax,az+2]],y-4.3,y-3.1,'timber','timber')
 for x,z in [(ax+.4,az+1.4)]:beam([x,y-4.3,z],[x,y-14,z-1.5],.35)
junc=[[1375.8,1529.4],[1381.8,1527.6],[1384.6,1532],[1379,1535.6],[1376.5,1533.5]]
prism(junc,3764,3783,'concrete',win=1,rail=1)
lathe([1378.3,1523],[[0,3787,'concrete'],[1.5,3787,'concrete'],[1.5,3790.8,'concrete'],[2.5,3790.8,'concrete'],[2.5,3791.3,'concrete'],[0,3791.4,'concrete']])
# east stairs, terrace to upper deck
S=[[1382.2,3783,1529],[1383.2,3787.4,1522],[1380.5,3791.2,1515.5],[1376.8,3792.8,1514]]
for a,b in zip(S,S[1:]):
 beam(a,b,1.5,'timber',.25);P[-1]['rail']=1
# access footbridge to the Piton Central
beam([1380.4,3776.9,1533],[1391.6,3776.9,1545.8],3,'timber',.35);P[-1]['rail']=1
for s in(-1.3,1.3):beam([1380.4+s*.75,3776.3,1533-s*.66],[1391.6+s*.75,3776.3,1545.8-s*.66],.45)
# lattice antenna mast on the north-east corner
def lattice(x,z,y0,y1,w,step,m='redsteel'):
 q=[(x-w/2,z-w/2),(x+w/2,z-w/2),(x+w/2,z+w/2),(x-w/2,z+w/2)]
 for X,Z in q:beam([X,y0,Z],[X,y1,Z],.16,m)
 n=round((y1-y0)/step)
 for i in range(n):
  a,b=y0+(y1-y0)*i/n,y0+(y1-y0)*(i+1)/n
  for k in range(4):
   A,B=q[k],q[(k+1)%4]
   if i%2:A,B=B,A
   beam([A[0],a,A[1]],[B[0],b,B[1]],.1,m,fine=1);beam([A[0],b,A[1]],[B[0],b,B[1]],.1,m,fine=1)
lattice(1379,1507.6,3776,3799,1.7,1.9)
# --- Piton Central ----------------------------------------------------------
summit=[[1381.8,1585],[1386.5,1595.8],[1408.2,1585],[1403.3,1575.8],[1400.5,1576.2],[1398.7,1573.6],[1390.1,1577.8],[1388.6,1582.1]]
prism(summit,3836.5,3837.2,'steel',rail=1)
for x,z in [(1383.4,1586),(1386.8,1594),(1392.5,1591.5),(1399,1588.3),(1405.4,1585)]:beam([x,3836.5,z],[1393+(x-1393)*.45,3827,1584+(z-1584)*.45],.3)
prism([[1392.2,1578],[1398.6,1575.3],[1401.4,1581.8],[1395,1584.6]],3834,3842.4,'plaster','concrete')
X=[1396.4,1580]
lathe(X,[[3.2,3842.4,'zinc'],[2.15,3845.6,'zinc'],[2.2,3845.6,'steel'],[2.2,3845.9,'steel'],[2.1,3845.9,'gold'],[1.95,3853.3,'gold'],[2.05,3853.3,'steel'],[2.05,3853.6,'steel'],[1.9,3853.6,'zinc'],[.78,3856.4,'zinc'],[.72,3856.4,'gold'],[.68,3863,'gold'],[.75,3863,'steel'],[.7,3863.3,'steel'],[.1,3865.8,'gold'],[0,3865.8,'gold']])
for s in(-1,1):beam([X[0]+s*1.95,3853.6,X[1]],[X[0]+s*2.1,3855.2,X[1]],.06,fine=1)
hall=[[1386,1580.6],[1391,1578.4],[1393,1583.4],[1388,1585.6]]
prism(hall,3837.2,3840.8,'clad','roof',win=1)
prism([[1388.3,1587.4],[1392.3,1585.6],[1394,1589.4],[1390,1591.2]],3837.2,3843,'clad','roof')
beam([1391,3843,1588.4],[1391,3846.4,1588.4],.12,fine=1)
# Pas dans le Vide glass cage, west side
prism([[1383.5,1581.7],[1386,1580.6],[1386.9,1582.7],[1384.4,1583.8]],3837.2,3839.8,'glass','glass')
prism([[1383.4,1581.6],[1386,1580.5],[1387,1582.8],[1384.4,1583.9]],3839.8,3840.15,'clad','clad')
# rock gallery windows are appended by midi.py, which finds the west face
# --- Panoramic Mont Blanc station -------------------------------------------
hel=[[1437.7,1581.2],[1441.7,1574],[1447.6,1568.1],[1438.3,1561.8],[1431.1,1566.2],[1431.1,1575.4]]
prism(hel,3780.5,3788.6,'clad','snow',win=1)
prism(hel,3758,3780.5,'concrete','concrete')
prism([[1443,1573.4],[1448.4,1568],[1445.7,1566.1],[1440.3,1571.5]],3781,3786.6,'dark','snow')
lattice(1437.6,1577,3788.6,3793.6,.9,1.3)
# --- South terraces, Rébuffat building, Le Tube ------------------------------
mb=[[1397.5,1631.2],[1383.6,1639.5],[1379.1,1633.3],[1385.3,1629.3],[1384.1,1627.5],[1390.4,1623.2]]
prism(mb,3781.5,3785,'clad',rail=1)
prism(mb,3758,3781.5,'concrete','concrete')
prism([[1380.6,1632.3],[1385.3,1629.3],[1384.1,1627.5],[1387.6,1625.2],[1389.6,1628.4],[1382.5,1633.4]],3785,3787.7,'clad','timber',win=1)
reb=[[1397.5,1631.2],[1403.6,1626.8],[1416.6,1626.3],[1407.3,1613.5],[1392.4,1624.3]]
prism(reb,3776,3784.3,'clad','snow',win=1,rail=1)
prism(reb,3754,3776,'concrete','concrete')
P.append(dict(t='tube',a=[1412,3779.6,1622.2],b=[1450.4,3779.6,1621.6],r=1.65))
for x in(1420,1428,1436,1444):beam([x,3778,1622],[x,3768,1620.5],.4)
end=[[1449,1619],[1455.4,1617.4],[1460.4,1625.6],[1455,1630]]
prism(end,3777.4,3778.2,'steel',rail=1)
for x,z in[(1451,1621),(1456,1619),(1458.6,1625),(1455,1628)]:beam([x,3777.4,z],[x,3764,z],.35)
# --- cables ---------------------------------------------------------------
cables=[]
def catenary(a,b,k,n=96):
 L=math.hypot(b[0]-a[0],b[2]-a[2]);H=b[1]-a[1];p=L/2-k*math.asinh(H/(2*k*math.sinh(L/2/k)));c=a[1]-k*math.cosh(p/k)
 return [[round(a[0]+(b[0]-a[0])*i/n,2),round(k*math.cosh((L*i/n-p)/k)+c,2),round(a[2]+(b[2]-a[2])*i/n,2)] for i in range(n+1)]

# Panoramic Mont Blanc. IGN BD TOPO has an intermediate line vertex over
# the glacier. Only Gros Rognon and the suspended Flambeaux pylon carry
# the ropes between the terminals (BEA-TT 2016-007, figures 4, 6 and 7).
def panoramic():
 # Petit and Grand Flambeau anchor heads, fitted to the rock outcrops.
 north=[4712,3422,4560];south=[4686,3558,4839]
 for x,y,z in (north,south):
  prism([[x-1.6,z-1.5],[x+1.6,z-1.5],[x+1.6,z+1.5],[x-1.6,z+1.5]],y-11,y-.55,'concrete','steel')
  beam([x-1.35,y-.28,z],[x+1.35,y-.28,z],.85,'pylon')
 # The transverse ropes run obliquely to the two tracks. Each saddle is
 # directly below its own intersection, keeping the track straight in plan.
 dx,dz=south[0]-north[0],south[2]-north[2]
 heads=[]
 for start,turn,end,level in (
   ([1444.4,3784.7,1572.6],[2785.8,3537,2615.5],[4998.7,3459.1,5024.7],3466.2),
   ([1440.7,3784.3,1576.8],[2756.2,3535.5,2639.1],[4993.1,3459.1,5029.9],3470.8)):
  x,y,z=turn
  u,v=end[0]-x,end[2]-z
  t=((north[0]-x)*dz-(north[2]-z)*dx)/(u*dz-v*dx)
  saddle=[round(x+u*t,2),level,round(z+v*t,2)]
  # A single catenary across the Géant with about 255 m of sag.
  approach=catenary(start,turn,3970,96)
  crossing=catenary(turn,saddle,3970,160)
  arrival=catenary(saddle,end,3970,32)
  cables.append([0]+approach[:-1]+crossing+arrival[1:])
  # Transfer structure on Gros Rognon, with a snow-capped metal roof.
  prism([[x-7,z-1],[x+1,z-7],[x+7,z+1],[x-1,z+7]],y-23,y-3.1,'concrete','steel')
  for s in (-1,1):
   beam([x+s*3.1,y-3.2,z-s*2.7],[x+s*3.1,y+2.6,z-s*2.7],.52,'pylon')
   beam([x+s*3.1,y+.4,z-s*2.7],[x,y,z],.46,'steel')
  beam([x-4.1,y+2.8,z-4.8],[x+4.1,y+2.8,z+4.8],10.3,'snow',.55)
  beam([x-4.1,y+2.2,z-4.8],[x+4.1,y+2.2,z+4.8],10,'clad',.68)
  # The carrying rope sits on a short steel saddle below the three stays.
  X,Y,Z=saddle
  h=round(north[1]+(Z-north[2])/dz*(south[1]-north[1])-18.6,2)
  heads.append([X,h,Z])
  # Rust-coloured box girders clamp all three stays. The longer arm of
  # each head faces the centre of the gap between the two tracks.
  sign=1 if len(heads)==1 else -1
  def head(a,b,c=0):
   return [round(X+dx*a/dz+b,2),round(h+a*(south[1]-north[1])/dz+c,2),round(Z+a,2)]
  beam(head(-sign,.0,-.34),head(3.1*sign,.0,-.34),1.85,'redsteel',.65)
  for j in (-.77,0,.77):
   beam(head(-sign,j),head(sign*3.1,j),.18,'steel',.24)
   for d in (-.65,.32,1.53,2.85):
    beam(head(sign*d,j,-.33),head(sign*d,j,.24),.135,'dark',fine=1)
  for s in (-1,1):
   foot=[X+s*.55,Y+1.05,Z]
   beam(head(0,s*.55,-.4),foot,.4,'redsteel',.67)
   beam(head(sign*2.85,s*.55,-.53),foot,.23,'pylon')
   beam(head(.25,s*.55,-.44),[X-s*.55,Y+1.05,Z],.15,'steel')
  beam([X-1.05,Y+1,Z],[X+1.05,Y+1,Z],.84,'redsteel',.5)
  for q in (crossing[-2],arrival[1]):
   k=3.35/math.hypot(q[0]-X,q[2]-Z)
   def along(t):return [round(a+(b-a)*k*t,3) for a,b in zip(saddle,q)]
   beam(saddle,along(1),.47,'steel',.39)
   beam(along(.92),[X,Y+1,Z],.24,'pylon')
   for j in range(1,9):
    a,b,c=along(j/9)
    beam([a-.28,b-.14,c],[a+.28,b-.14,c],.18,'dark',fine=1)
 # Narrow access ladder suspended between the two girder heads.
 def rung(t,offset):
  x,y,z=[a+(b-a)*t for a,b in zip(*heads)]
  return [round(x+offset,2),round(y-.63,2),round(z,2)]
 for s in (-.34,.34):beam(rung(.17,s),rung(.83,s),.085,'pylon')
 for i in range(31):
  t=.18+i*.64/30
  beam(rung(t,-.34),rung(t,.34),.054,'steel',fine=1)
 # Three supporting ropes with concentrated loads at the two hangers.
 for offset in (-.77,0,.77):
  path=[[round(x+offset,2),y,z] for x,y,z in (north,*heads,south)]
  line=[0]
  for a,b in zip(path,path[1:]):
   arc=catenary(a,b,3800,16)
   line.extend(arc if len(line)==1 else arc[1:])
  cables.append(line)
 # Receiving bay on Pointe Helbronner, aligned with the two ropes.
 prism([[4989,5029],[4998,5020],[5012,5034],[5003,5043]],3422,3455.6,'concrete','steel')
 prism([[4989,5029],[4998,5020],[5012,5034],[5003,5043]],3455.6,3462.4,'clad','snow',win=1)
before_crossing=len(P)
panoramic()
for part in P[before_crossing:]:part['s']=3
summit_parts=len(P)
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'lower.py')).read())
json.dump(dict(parts=P,cables=cables,cabins=cabins),open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../dist/station.json'),'w'),separators=(',',':'))
print(len(P),'parts,',len(cables),'cables')
