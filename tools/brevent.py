"""Illustrated Brévent lines and winter relief. Inputs in survey/ski are IGN
LiDAR HD MNT, EPSG:2154, 2048² half-metre samples centred on each origin.
Run after ski.py brevent, then rebuild route-profiles.py.
"""
import json
from pathlib import Path
import numpy as np
from scipy import ndimage as nd
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra
from PIL import Image, ImageDraw
from pyproj import Transformer
from ski_fetch import cache
from couloir import ensa_normals

dist=Path(__file__).resolve().parents[1]/'dist'
tiles=[('ensa',-2912,-4380),('traverse',-3008,-5360),('hotel',-2440,-6324),
       ('pourrie',-1416,-7520)]

def smooth(v):
    t=np.clip(v,0,1)
    return t*t*(3-2*t)

passon_tiles=[("passon",7780,-10028),("rognon",6360,-7120),("tourglacier",6900,-11200)]

def relief(ground,x0,z0,protected,tiles=tiles):
    for name,x,z in tiles:
        raw=np.fromfile(cache/(name+'-hd.bil'),'<f').reshape(2048,2048)
        assert np.all((raw>1300)&(raw<3400))
        # Fill shallow hollows with windblown snow while keeping the rock ribs.
        h=nd.gaussian_filter(raw,1.1)[::2,::2]
        blanket=nd.gaussian_filter(h,2.4)
        slope=np.hypot(*np.gradient(blanket))
        mantle=1-smooth((slope-.79)/.57)
        h+=mantle*(.45*(blanket-h).clip(-.4,1)+.32)
        j,i=(z-z0)//2,(x-x0)//2
        area=np.s_[j:j+512,i:i+512]
        row=np.minimum(np.arange(512),511-np.arange(512))
        blend=smooth(np.minimum(row[:,None],row[None,:])/9)*(1-protected[area])
        if name=="rognon": # Preserve the summit station cut and cabin approach.
            v,u=np.indices(blend.shape)
            blend*=smooth((np.hypot(x+2*u-6615,z+2*v+6392)-90)/40)
        ground[area]+=blend*(h[::2,::2]-ground[area])
        # Filter the normals independently of the triangular mesh. The third
        # channel distinguishes sheltered gullies from exposed convex spurs.
        if name=='ensa':
            ensa_normals(raw,h,dist/'ensaN.jpg')
            continue
        dz,dx=np.gradient(nd.gaussian_filter(h,.68))
        r=127/np.sqrt(1+dx*dx+dz*dz)
        shelter=(nd.gaussian_filter(h,7)-h).clip(-4,4)
        rgb=np.stack([128-dx*r,128-dz*r,128+30*shelter],axis=-1)
        Image.fromarray(rgb.round().astype('uint8')).save(dist/(name+'N.jpg'),quality=94,subsampling=0)

def path(guides,walk=False,glide=False,*,height,climb=False,walk_grade=.27):
    # Find a continuous low-roughness illustration inside the drawn corridor.
    guide=np.array(guides)
    lo=guide.min(0)-180
    hi=guide.max(0)+181
    x,z=np.meshgrid(np.arange(lo[0],hi[0],2),np.arange(lo[1],hi[1],2))
    h=height(x,z)
    mask=Image.new('L',h.shape[::-1])
    ImageDraw.Draw(mask).line([tuple(p) for p in (guide-lo)//2],1)
    distance=nd.distance_transform_edt(np.asarray(mask)==0)*2
    slope=np.hypot(*np.gradient(h,2))
    edge=nd.maximum_filter(slope,3)
    cost=1+(distance/70)**2+42*np.maximum(0,edge-.96)**2+2*slope**2
    nodes=np.arange(h.size).reshape(h.shape)
    rows=[];cols=[];weights=[]
    for a,b in [(0,1),(1,0),(1,1),(1,-1)]:
        for sign in [-1,1]:
            step=(a*sign,b*sign)
            length=2*np.hypot(a,b)
            rise=(np.roll(h,step,(0,1))-h)/length
            penalty=100*np.maximum(0,rise-(walk_grade if walk else 0))**2+180*np.maximum(0,-rise-.81)**2
            # Stay high across the benches instead of dropping into the first
            # hollow and having to regain the ridge on foot.
            if glide:
                penalty+=150*np.maximum(0,rise)+350*np.maximum(0,rise)**2
            if climb: penalty+=90*np.maximum(0,-rise-.24)**2+(distance/24)**2
            mid=height(x-sign*b,z-sign*a)
            penalty+=500*np.maximum(0,2*abs(mid-h)/length-1.0)**2
            keep=(distance<175)&(abs(rise)<1.17)
            rows.extend([nodes[keep]]);cols.extend([np.roll(nodes,step,(0,1))[keep]])
            weights.append((length*(cost+penalty))[keep])
    graph=csr_matrix((np.concatenate(weights),(np.concatenate(rows),np.concatenate(cols))),shape=(h.size,h.size))
    start,end=[nodes[j,i] for i,j in (guide[[0,-1]]-lo)//2]
    _,prev=dijkstra(graph,indices=start,return_predecessors=True)
    chain=[end]
    while chain[-1]!=start:
        assert prev[chain[-1]]>=0, guides
        chain.append(prev[chain[-1]])
    p=np.stack([v.ravel()[chain[::-1]] for v in (x,z)],1).astype(float)
    q=nd.gaussian_filter1d(p,1.6,axis=0,mode='nearest')
    q[[0,-1]]=p[[0,-1]]
    # Dijkstra bounds the grade between grid nodes. Check the interpolated
    # track too: cutting a diagonal across a rib can still yield a sudden step.
    for scale in [1.,.5,.25]*3:
        for parity in [1,2]:
            idx=np.arange(parity,len(q)-1,2)
            a,b=q[idx-1],q[idx+1]
            offsets=np.array([(u,v) for u in (-1,0,1) for v in (-1,0,1)])*scale
            c=q[idx,None,:]+offsets
            cost=.12*np.sum((c-p[idx,None,:])**2,axis=2)+.55*np.sum((c-(a+b)[:,None,:]/2)**2,axis=2)
            for u,v in [(a[:,None,:],c),(c,b[:,None,:])]:
                d=np.linalg.norm(v-u,axis=2)
                dy=height(u[...,0],u[...,1])-height(v[...,0],v[...,1])
                g=dy/np.maximum(d,.1)
                if glide: cost+=800*np.maximum(0,-g)**2
                cost+=250*np.maximum(0,-g-(max(.55,walk_grade) if walk else .05))**2+200*np.maximum(0,g-.95)**2+10*np.maximum(0,1.3-d)**2+.12*d**2
            q[idx]=c[np.arange(len(idx)),cost.argmin(1)]
    return q.round(1)

if __name__=='__main__':
    import subprocess
    script="""
    import fs from 'node:fs'
    import {gunzipSync} from 'node:zlib'
    import {decode} from './ski/decode.js'
    const b=gunzipSync(fs.readFileSync('ski/brevent.dat'))
    const {field}=decode(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))
    process.stdout.write(Buffer.from(field))
    """
    raw=subprocess.check_output(['node','--input-type=module','-e',script],cwd=dist)
    rgba=np.frombuffer(raw,'u1').reshape(3600,3600,4)
    field=(rgba[:,:,0].astype('f')*256+rgba[:,:,1])*.1
    def height(x,z):
        return nd.map_coordinates(field,[(z+10000)/2,(x+4600)/2],order=1)
    from functools import partial
    path=partial(path,height=height)
    start=[-2754,-4318]
    lip=[-2804,-4100]
    # Follow the bend over the last steep step to the snow apron.
    foot=[-2744,-4086]
    rope=np.vstack([np.linspace(lip,[-2764,-4094],10).round(1),
                    [[-2760,-4095],[-2756,-4094],[-2752,-4090],[-2748,-4087],foot]])
    col=[-2506,-5362]
    crest=[-2202,-5940]
    # Ski the apron directly, then follow the shallow bend between the walls.
    apron=np.linspace(foot,[-2724,-4086],11)
    bend=np.linspace(apron[-1],[-2708,-4090],9)
    lower=path([[-2708,-4090],[-2674,-4086],[-2574,-4006],[-2360,-3878],[-2122,-3804],[-1872,-3758]])
    ensa=[('ski',path([start,[-2810,-4220],lip])),('rope',rope),
          ('ski',np.vstack([apron[:-1],bend[:-1],lower]))]
    hotel=[('ski',path([start,[-2784,-4350],[-2790,-4450],[-2740,-4620],[-2680,-4830],[-2600,-5020],[-2480,-5160],col],glide=True)),
           ('foot',path([col,[-2500,-5600],[-2390,-5800],crest],True)),
           ('ski',path([crest,[-2128,-5896],[-2024,-5846],[-1810,-5718],[-1620,-5640]]))]
    geo=json.loads((dist/'routes.json').read_text())
    world=Transformer.from_crs(2154,4326,always_xy=True)
    lines=[]
    for name,legs in [('ENSA Couloir',ensa),('Pente de l’Hôtel',hotel)]:
        for kind,p in legs:
            y=height(*p.T)
            d=np.linalg.norm(np.diff(p,axis=0),axis=1)
            if kind!="rope":
                assert np.max(np.abs(y[3:]-y[:-3])/(d[:-2]+d[1:-1]+d[2:]))<1.22
            print(name,kind,round(d.sum()),y[0],y[-1], 'up',np.maximum(0,np.diff(y)).sum(),'max drop/m',max(-np.diff(y)/d))
        assert all(np.array_equal(a[-1],b[0]) for (_,a),(_,b) in zip(legs,legs[1:]))
        lines.append(dict(name=name,legs=[dict(kind=k,points=p.tolist()) for k,p in legs]))
        x,z=np.concatenate([p[bool(i):] for i,(_,p) in enumerate(legs)]).T
        geo[name]=np.stack(world.transform(x+1e6,6540000-z),1).round(6).tolist()
    for key,obj in [('routes',geo),('brevent-lines',lines)]:
        (dist/(key+'.json')).write_text(json.dumps(obj,separators=(',',':'),ensure_ascii=key=='routes'))
