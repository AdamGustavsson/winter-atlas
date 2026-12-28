# Included by station.py: Chamonix - Plan de l'Aiguille section, upper cables and cabins.
# Pylon, roof and cable heights are LiDAR HD MNS returns; structure from photographs.
# Line frame: a metres uphill from the Chamonix dock, b metres to the right when looking downhill.
def F(a,b,A=(-153.1,-2732.4),u=(.569,.8223)):return [round(A[0]+a*u[0]-b*u[1],2),round(A[1]+a*u[1]+b*u[0],2)]
def D(a,b,y):x,z=F(a,b);return [x,round(y,2),z]
def rect(a,b,c,d):return [F(a,c),F(b,c),F(b,d),F(a,d)] # a0,a1,b0,b1; per-vertex heights follow this order
def bar(p,q,w,m='pylon',fine=0,h=None):beam(D(*p),D(*q),w,m,h,fine)
MID=.45 # centre between the two tracks
def gauge(a):return 2.7+.65*min(a,330)/330+.4*min(max(a-330,0),1050)/1050
# --- carrying cable profile (a,y): spans between saddle ends, constant sag parameter
K=.000159
saddles=dict(lower=((1379,1983.5),(1405,2002.5)),middle=((1675,2174.2),(1693,2184.8)),upper=((1908,2290.2),(1933,2297.5)))
ends=[(2,1040.5)]+[p for q in saddles.values() for p in q]+[(2153,2314.2)]
def chord(p,q,k,n):
 (a,y),(A,Y)=p,q;return [(a+(A-a)*i/n,y+(Y-y)*i/n-k*(A-a)**2*(i/n)*(1-i/n)) for i in range(n+1)]
def slope(p,q,e,k=K):return (q[1]-p[1])/(q[0]-p[0])+e*k*(q[0]-p[0])
def bend(p,q,m,M,n=10):
 (a,y),(A,Y)=p,q;L=A-a;o=[]
 for i in range(n+1):
  t=i/n;o.append((a+L*t,y*(1+2*t)*(1-t)**2+m*L*t*(1-t)**2+Y*t*t*(3-2*t)+M*L*t*t*(t-1)))
 return o
curves={n:bend(p,q,slope(ends[2*i],p,1),slope(q,ends[2*i+3],-1)) for i,(n,(p,q)) in enumerate(saddles.items())}
def profile(k,drop):
 o=[]
 for i in range(4):
  o+=chord(ends[2*i],ends[2*i+1],k,64 if i==0 else 14)
  if i<3:o+=list(curves.values())[i][1:-1]
 return [(a,y-drop) for a,y in o]
track=profile(K,0);haul=profile(.000223,.55)
for s in(-1,1):
 for o in(-.32,.32):cables.append([2]+[D(a,MID+s*gauge(a)+o,y) for a,y in track])
 cables.append([2]+[D(a,MID+s*gauge(a),y) for a,y in haul])
def at(a):
 for p,q in zip(track,track[1:]):
  if p[0]<=a<=q[0]:return p[1]+(q[1]-p[1])*(a-p[0])/(q[0]-p[0])
# --- pylons ------------------------------------------------------------------
def pylon(name,feet,waist,neck,panels):
 """feet: (a,b,y) downhill-left, downhill-right, uphill-right, uphill-left; waist: a0,a1,half width,y"""
 a0,a1,w,yw=waist;top=[(a0,MID-w,yw),(a0,MID+w,yw),(a1,MID+w,yw),(a1,MID-w,yw)]
 def ring(t):return [tuple(f[i]+(g[i]-f[i])*t for i in range(3)) for f,g in zip(feet,top)]
 for f,g in zip(feet,top):
  bar(f,g,.5);x=1.25;prism([F(f[0]+i*x,f[1]+j*x) for i,j in((-1,-1),(1,-1),(1,1),(-1,1))],f[2]-4,f[2]+.7,'concrete','concrete')
 ts=[1-(1-i/panels)**1.12 for i in range(panels+1)]
 for n,(t,T) in enumerate(zip(ts,ts[1:])):
  p,q=ring(t),ring(T)
  for i in range(4):
   j=(i+1)%4;bar(p[i],q[j],.2,fine=1);bar(p[j],q[i],.2,fine=1);bar(q[i],q[j],.26)
   if n<panels/2: # secondary struts to the crossing point
    c=[(p[i][k]+p[j][k]+q[i][k]+q[j][k])/4 for k in range(3)];m=[(p[i][k]+q[i][k])/2 for k in range(3)];r=[(p[j][k]+q[j][k])/2 for k in range(3)]
    bar(m,c,.12,fine=1);bar(c,r,.12,fine=1)
 # head: narrow column between the tracks, so that a cabin can pass each side
 C=curves[name];(s0,_),(s1,_)=C[0],C[-1]
 def deck(a):
  for p,q in zip(C,C[1:]):
   if p[0]<=a<=q[0]:return p[1]+(q[1]-p[1])*(a-p[0])/(q[0]-p[0])
 n0,n1=neck;col=[(n0,MID-w),(n0,MID+w),(n1,MID+w),(n1,MID-w)];lift=[deck(a)-.9 for a,_ in col]
 for i in range(4):
  j=(i+1)%4;bar(top[i],(*col[i],lift[i]),.42)
  bar(top[i],(*col[j],lift[j]),.2,fine=1);bar(top[j],(*col[i],lift[i]),.2,fine=1);bar((*col[i],lift[i]),(*col[j],lift[j]),.3)
 g=gauge(s0);N=max(4,round((s1-s0)/3.2))
 for i in range(N+1): # cross girders carrying both saddles, propped from the column
  a=s0+(s1-s0)*i/N;y=deck(a)-.75;bar((a,MID-g-1.3,y),(a,MID+g+1.3,y),.3)
  if i in(0,N):
   for s in(-1,1):
    e=n0 if i==0 else n1;bar((e,MID+s*w,top[0][2]+.5),(a,MID+s*w,y-.2),.3);bar((e,MID+s*w,(top[0][2]+deck(e))/2),(a,MID+s*(g-.4),y-.2),.2)
  if 0<i<N:
   for s in(-1,1):bar((a,MID+s*w,y-2.6),(a,MID+s*(g+.9),y-.15),.18,fine=1)
 for s in(-1,1):
  for p,q in zip(C,C[1:]):
   for o in(-.32,.32):bar((p[0],MID+s*g+o,p[1]-.3),(q[0],MID+s*g+o,q[1]-.3),.16,h=.45)
   bar((p[0],MID+s*(g+1),p[1]-.62),(q[0],MID+s*(g+1),q[1]-.62),.8,'steel',h=.08);P[-1]['rail']=1 # service walkway
   m=[(p[k]+q[k])/2 for k in(0,1)];bar((m[0],MID+s*g-.45,m[1]-.65),(m[0],MID+s*g+.45,m[1]-.65),.22,fine=1)
  # overhead frame for cable handling
  U=[s0+(s1-s0)*t for t in(.12,.5,.88)];yy=[deck(a)+3.3 for a in U]
  for a,y in zip(U,yy):bar((a,MID+s*(g-.9),deck(a)-.7),(a,MID+s*(g-.9),y),.22)
  bar((U[0]-1,MID+s*(g-.9),yy[0]-.4),(U[1],MID+s*(g-.9),yy[1]),.28);bar((U[1],MID+s*(g-.9),yy[1]),(U[2]+1,MID+s*(g-.9),yy[2]+.2),.28)
  bar((U[0],MID+s*(g-.9),deck(U[0])),(U[1],MID+s*(g-.9),yy[1]),.14,fine=1);bar((U[2],MID+s*(g-.9),deck(U[2])),(U[1],MID+s*(g-.9),yy[1]),.14,fine=1)
  # pale steel guide band that keeps a swinging cabin off the column
  G=[]
  for i in range(11):
   t=i/10;a=s0+1+(s1-s0-2)*t;G.append((a,MID+s*(1.95-1.25*abs(2*t-1)**3),deck(a)-6.9))
  for p,q in zip(G,G[1:]):bar(p,q,.12,'band',h=1.5)
 for a,y in zip(U,yy):bar((a,MID-g+.9,y),(a,MID+g-.9,y),.24)
 # ladder up the uphill face
 f=ring(.02);bar(((f[2][0]+f[3][0])/2,MID,f[2][2]),((a1+n1)/2,MID,yw),.55,fine=1,h=.08)
# the tallest one leans downhill, square to its cables: LiDAR head and rear legs, orthophoto footings
pylon('lower',[(1412,-7.4,1942.4),(1412,8.2,1937),(1428,8.2,1944.6),(1428,-7.4,1950.5)],(1390,1404,1.75,1985),(1387.5,1400),6)
pylon('middle',[(1677,-4.1,2151.5),(1677,5,2149.4),(1696,5,2155.7),(1696,-4.1,2158.6)],(1680,1691,1.75,2169.5),(1680.5,1690),4)
pylon('upper',[(1910,-4.2,2262),(1910,5,2262.6),(1930.5,5,2268.6),(1930.5,-4.2,2269.1)],(1914.5,1926.5,1.75,2283.5),(1915.5,1926),4)
# --- Chamonix station ----------------------------------------------------------
prism(rect(-28.5,-9.2,-19,22.4),1028,1039.7,'timber','brownroof',win=1,wall=.45)
bar((-29.3,-16,1035.3),(-29.3,19,1035.3),1.5,'timber',h=.25);P[-1]['rail']=1
bar((-30,-10,1034.6),(-30,12,1034.6),2.6,'brownroof',h=.3)
prism(rect(-9.2,16,-20.2,-8.6),1028,1037.5,'plaster','brownroof',win=1,wall=.25)
prism(rect(-9.2,17,11.2,20.6),1028,1037.6,'plaster','brownroof',win=1,wall=.25)
prism(rect(-9.2,7.5,-8.6,-7.2),1028,1037.7,'clad','brownroof');prism(rect(-9.2,6.5,7.2,11.2),1028,1037.8,'clad','brownroof')
prism(rect(-5,.8,13.6,18.4),1037,[1040,1040,1039.7,1039.7],'timber','greyroof',win=1)
prism(rect(8.4,14.6,13,18.2),1037,[1039.4,1038.3,1038.3,1039.4],'plaster','glass')
prism(rect(-9.4,-.6,-3.6,4.6),1037,[1045.6,1041.1,1041.1,1045.6],'clad','greyroof')
prism(rect(-9.8,.1,-4.2,5.2),[1045.75,1040.95,1040.95,1045.75],[1046.1,1041.3,1041.3,1046.1],'dark','greyroof')
prism(rect(-1.6,-.6,-7.2,7.2),1028,1041,'dark')
for s in(-7.4,6.7):prism(rect(-1.6,9.2,s,s+.7),1028,[1041,1044.9,1044.9,1041],'clad')
prism(rect(-.6,10.2,-7.9,7.8),[1041,1045.1,1045.1,1041],[1041.4,1045.5,1045.5,1041.4],'soffit','greyroof')
for a in(1.5,4,6.5,9):bar((a,-6.7,1040.9+a*.4),(a,6.7,1040.9+a*.4),.3,'soffit')
prism(rect(-.6,8.5,-1.2,2.1),1028,1032.8,'concrete','deck',rail=1)
prism(rect(-.6,1,-6.7,6.7),1028,1032.8,'concrete','deck')
def tower(a,b,y0,y1,w,step,m='steel'):
 q=[(a-w/2,b-w/2),(a+w/2,b-w/2),(a+w/2,b+w/2),(a-w/2,b+w/2)];n=max(1,round((y1-y0)/step))
 for c in q:bar((*c,y0),(*c,y1),.16,m)
 for i in range(n):
  l,h=y0+(y1-y0)*i/n,y0+(y1-y0)*(i+1)/n
  for k in range(4):
   A,B=q[k],q[(k+1)%4]
   if i%2:A,B=B,A
   bar((*A,l),(*B,h),.09,m,1);bar((*A,h),(*B,h),.09,m,1)
def horn(a,b,y,r,s): # curved tube guiding the haul rope and the cabin into the bay
 p=[(a+r*math.sin(t*.3),b+s*r*.55*(1-math.cos(t*.3)),y+5.6*t/6) for t in range(7)]
 for i,j in zip(p,p[1:]):bar(i,j,.15,'band')
for b,s in((-6.6,-1),(MID-.8,1),(MID+.8,-1),(7.4,1)):horn(9.5,b,1031.3,3.2,s)
for b in(-8,8.7):tower(10.5,b,1031.2,1036.6,1.1,1.1)
tower(8.8,MID,1032.8,1043.6,1.3,1.35)
# strokes on a unit box: letters drawn from line segments (x0,y0,x1,y1)
glyph={'T':[(0,2,1,2),(.5,0,.5,2)],'E':[(0,0,0,2),(0,2,1,2),(0,1,.8,1),(0,0,1,0)],'L':[(0,0,0,2),(0,0,1,0)],'P':[(0,0,0,2),(0,2,1,2),(1,2,1,1),(0,1,1,1)],
 'H':[(0,0,0,2),(1,0,1,2),(0,1,1,1)],'R':[(0,0,0,2),(0,2,1,2),(1,2,1,1),(0,1,1,1),(.4,1,1,0)],'I':[(.5,0,.5,2)],'Q':[(0,0,0,2),(0,2,1,2),(1,2,1,0),(0,0,1,0),(.6,.5,1.1,-.2)],
 'U':[(0,0,0,2),(1,2,1,0),(0,0,1,0)],'A':[(0,0,.5,2),(.5,2,1,0),(.25,.8,.75,.8)],'G':[(0,0,0,2),(0,2,1,2),(0,0,1,0),(1,0,1,1),(.5,1,1,1)],
 'D':[(0,0,0,2),(0,2,.8,1.7),(.8,1.7,1,1),(1,1,.8,.3),(0,0,.8,.3)],'M':[(0,0,0,2),(0,2,.5,.8),(.5,.8,1,2),(1,2,1,0)],'3':[(0,2,1,2),(1,2,1,0),(0,1,1,1),(0,0,1,0)],
 '8':[(0,0,0,2),(1,0,1,2),(0,2,1,2),(0,1,1,1),(0,0,1,0)],'4':[(0,2,0,1),(0,1,1,1),(1,2,1,0)],'2':[(0,2,1,2),(1,2,1,1),(0,1,1,1),(0,1,0,0),(0,0,1,0)]}
def sign(text,a,b,y,h):
 w=h*.62;adv=h*.86;x=b+adv*len(text)/2 # reads from uphill, so letters run towards smaller b
 for c in text:
  for p,q,r,t in glyph.get(c,[]):bar((a,x-p*w,y+q*h/2),(a,x-r*w,y+t*h/2),.17,'sign',1)
  x-=adv
sign('TELEPHERIQUE',10.4,MID-.2,1043.55,1.05);sign('AIGUILLE',9.7,MID-.2,1041.9,1);sign('DU MIDI',9.7,MID-.2,1040.5,1);sign('3842 M',9.7,MID-.2,1039.1,.95)
for y in(1043,1041.6):bar((9.6,-4.6,y),(9.6,5.4,y),.14,'steel')
# --- Plan de l'Aiguille station -------------------------------------------------
O=2155.64 # dock centre in the line frame
def R(a,b,c,d):return rect(O+a,O+b,c,d)
main=[[1065.3,-951.5],[1069,-956.6],[1077.2,-953.5],[1084.5,-959.6],[1091.5,-950],[1084.5,-944],[1066,-941.3]]
prism(main,2296,2321.4,'panel','zincroof',win=1,wall=.2)
prism([[1056.8,-950.5],[1061,-955.2],[1066,-955.2],[1066,-934.8],[1062.3,-934.8],[1060.8,-945]],2294,2312.7,'concrete','zincroof',win=1,wall=.3)
prism([[1084.4,-959.7],[1086.5,-960.6],[1093,-951],[1091.5,-950]],2300,2311,'panel','zincroof')
# valley-side dock under a gabled roof, front open
for c,d,e,f in((-7.2,.5,2319.2,2320.5),(.5,8.2,2320.5,2319.2)):
 prism(R(2.5,8.5,c,d),2298,[e,e,f,f],'panel','zincroof')
 prism(R(-6.8,2.6,c-.5*(c<0),d+.5*(d>1)),[e-.45,e-.45,f-.45,f-.45],[e,e,f,f],'soffit','zincroof')
 for a in(-6.3,-3.6,-.9,1.8):bar((O+a,c,e-.7),(O+a,d,f-.7),.3,'soffit')
prism(R(1.9,2.5,-7,8),2300,2318.6,'dark')
for b in(-7.2,7.5):prism(R(-1.5,2.5,b,b+.7),2298,2318.6,'panel');bar((O-6.4,b+.35,2300),(O-6.4,b+.35,2318.8),.45,'steel');bar((O-6.4,b+.35,2318.4),(O-1.5,b+.35,2318.4),.35,'steel');bar((O-6.4,b+.35,2309),(O-1.5,b+.35,2318),.2,'steel')
for b in(-7.2,7.5):prism(R(-5.5,-1.5,b,b+.7),2298,2307.6,'concrete','concrete')
prism(R(-5.6,2,-1.3,2.2),2297,2306.4,'concrete','deck',rail=1);prism(R(.2,2,-6.6,7.6),2297,2306.4,'concrete','deck')
prism(R(-5.6,.2,-6.6,7.6),2296,2303.2,'concrete','snow')
for b in(-8.6,9.6):tower(O-6.6,b,2300,2319,1.5,1.7)
bar((O-5.6,-6.8,2315.3),(O-5.6,7.6,2315.3),1.6,'steel',h=.2);P[-1]['rail']=1 # rope gantry under the roof
for b in(-1.6,2.5):bar((O-5.6,b,2306.4),(O-5.6,b,2315.3),.3,'steel')
# summit-side docks: two bays under narrow ridged roofs
prism([[1071.6,-942.4],[1082.4,-944],[1082.4,-934.4],[1071.6,-934]],2296,[2318.4,2318.2,2316.7,2316.7],'panel','zincroof',win=1)
prism([[1064.8,-943.5],[1089.5,-946.5],[1089.5,-940.6],[1064.8,-939.6]],2296,2317.6,'dark')
for x,X in((1063.6,1064.5),(1089.2,1090.1)):prism([[x,-944],[X,-944],[X,-933.6],[x,-933.6]],2296,2317.8,'panel','zincroof')
for c in(1068.1,1085.8):
 for x,X,y,Y in((c-4,c,2317.9,2319.9),(c,c+4,2319.9,2317.9)):
  prism([[x,-944.5],[X,-944.5],[X,-932.4],[x,-932.4]],[y-.35,Y-.35,Y-.35,y-.35],[y,Y,Y,y],'soffit','zincroof')
 prism([[c-3.4,-940.6],[c+3.4,-940.6],[c+3.4,-934.2],[c-3.4,-934.2]],2294,2305.6,'concrete','snow')
 for s in(-1,1):
  beam([c+s*3.3,2302,-933.4],[c+s*3.3,2317.9,-933.4],.35);beam([c+s*3.3,2317.4,-933.4],[c+s*3.3,2309,-938],.2)
  prism([[c+s*2.1-.6,-940.6],[c+s*2.1+1,-940.6],[c+s*2.1+1,-935],[c+s*2.1-.6,-935]],2305,2309.4,'concrete','deck',rail=1)
prism([[1127.9,-916.7],[1136.2,-910.4],[1141,-918.1],[1131.6,-923.8]],2300,[2310.6,2310.6,2311.8,2311.8],'timber','zincroof',win=1)
# --- Plan - summit cables: one catenary, fitted to LiDAR returns near the Plan station.
# It reaches the summit at 110 %, the published gradient.
lanes=[]
for (x,X) in((1067.9,1361.7),(1085.7,1370)):
 for o in(-.32,.32):cables.append([1]+catenary([x+o,2317.9,-936],[X+o,3783.5,1503],3114))
 cables.append([1]+catenary([x,2317.3,-936],[X,3782.9,1503],2780));lanes.append(catenary([x,2317.9,-936],[X,3783.5,1503],3114,2400))
# Cabin origins are on the carrying ropes. Use the displayed polylines
# for position and bogie slope so all wheels stay in contact in close-ups.
cabins=[]
def cabin(kind,p,q,t):
 x,y,z=[a+t*(b-a) for a,b in zip(p,q)]
 dx,dy,dz=[b-a for a,b in zip(p,q)]
 cabins.append([kind,round(x,4),round(y,4),round(z,4),round(math.atan2(dx,dz),7),
                round(math.atan2(dy,math.hypot(dx,dz)),7)])

for section,kind in [(2,'midiLower'),(1,'midi')]:
 lines=[p for k,*p in cables if k==section]
 for i in range(2):
  points=[[(x+y)*.5 for x,y in zip(p,q)] for p,q in zip(lines[3*i],lines[3*i+1])]
  if section==2:
   a=[330,1800][i]
   j=next(j for j in range(len(track)-1) if track[j][0]<=a<track[j+1][0])
   f=(a-track[j][0])/(track[j+1][0]-track[j][0])
  else:
   k=[2215,185][i]*96/2400
   j=int(k)
   f=k-j
  cabin(kind,points[j],points[j+1],f)

# Static illustration of the seasonal Panoramic. Six trains of three per
# track, clear of the angle station and suspended pylon. BEA-TT fig. 5.
for lane,path in enumerate([p for k,*p in cables if k==0][:2]):
 pairs=list(zip(path,path[1:]))
 for train in range(6):
  for pos in (-1,0,1):
   dist=398+lane*262+train*825+pos*6.4
   for p,q in pairs:
    length=math.dist(p,q)
    if dist<length:
     cabin('panoramic',p,q,dist/length)
     break
    dist-=length
# --- service line, parallel to the first section -----------------------------------
S=[(-64,1037.5,-2621.6),(263.2,1394.5,-2153.2),(340.4,1499.8,-2036.1),(557.1,1806.2,-1722.7),(759.9,2105.4,-1431.4),(838.1,2192.8,-1317.2),(888.3,2233.8,-1245),(917.4,2256.4,-1203.9),(980.3,2288.2,-1115),(1089.4,2310,-956.3)]
for x,y,z in S[1:-1]:
 foot=28 if x<300 else 11.5
 for s in(-1,1):
  t=[round(x-.8223*s*1.7,2),round(z+.569*s*1.7,2)];beam([round(x-.8223*s*2.2,2),y-foot,round(z+.569*s*2.2,2)],[t[0],y+.4,t[1]],.24,'pylon')
  beam([t[0]-.57,y,t[1]-.82],[t[0]+.57,y,t[1]+.82],.2,'pylon',fine=1)
 for h,w in((.3,2.5),(-3,1.8)):beam([x+.8223*w,y+h,z-.569*w],[x-.8223*w,y+h,z+.569*w],.2,'pylon')
 beam([x+.8223*1.8,y-3,z-.569*1.8],[x-.8223*1.7,y+.3,z+.569*1.7],.11,'pylon',fine=1);beam([x-.8223*1.8,y-3,z+.569*1.8],[x+.8223*1.7,y+.3,z-.569*1.7],.11,'pylon',fine=1)
for s in(-1,1):
 l=[]
 for a,b in zip(S,S[1:]):
  L=math.hypot(b[0]-a[0],b[2]-a[2]);l+=[[round(a[0]+(b[0]-a[0])*i/12-.8223*s*1.3,2),round(a[1]+(b[1]-a[1])*i/12-.00022*L*L*(i/12)*(1-i/12),2),round(a[2]+(b[2]-a[2])*i/12+.569*s*1.3,2)] for i in range(13)]
 cables.append([3]+l)
# parts beyond the summit belong to a survey inset: 1 = pylons and Plan, 2 = Chamonix
for p in P[summit_parts:]:
 q=p['p'][0] if p['t']=='prism' else (p['a'][0],p['a'][2])
 k=0 if q[1]>1299 else 2 if q[1]<-2400 else 1
 if k:p['s']=k
