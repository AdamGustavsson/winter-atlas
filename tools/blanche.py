"""Rebuild the French N205 from cached IGN BD TOPO lines. See ROUTE-BLANCHE.md."""
import json
from pathlib import Path
import sys
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter1d

root = Path(__file__).resolve().parents[1]
cache = Path(sys.argv[1]) if len(sys.argv)>1 else root.parent/'survey'
roads = {}
for filename in ['troncon_de_route0','troncon_de_route3000','blanche-west','blanche-west2']:
    for row in json.loads((cache/(filename+'.json')).read_text())['features']:
        p = row['properties']
        if p['cpx_numero'] != 'N205':
            continue
        coords = np.array(row['geometry']['coordinates'])
        coords[:,:2] = (coords[:,:2]-[1e6,6540000])*[1,-1]
        if p['sens_de_circulation']=='Sens inverse':
            coords = coords[::-1]
        roads[int(row['id'].split('.')[-1])] = (coords, int(p['position_par_rapport_au_sol']), p['nombre_de_voies'])

def follow(start,end):
    ids = [start]
    while ids[-1]!=end:
        last = roads[ids[-1]][0][-1,:2]
        choices = [i for i,(c,t,n) in roads.items() if np.linalg.norm(c[0,:2]-last)<.1 and i not in ids]
        assert len(choices)==1, (ids[-1],choices)
        ids.extend(choices)
    return ids

east = follow(9623755,9626483)
west = follow(9626502,9626884)
ramp = [9626503,9626507,9626515,15871365,-9626504,9626509,9626506,9626520,15871362,9626505,
        -9629058,15871363,9629059,9629018,9629061,-9629072,-9780090,-9780091]
def alignment(ids):
    pts = []
    for i in ids:
        c,t,n = roads[abs(i)]
        if i<0:
            c = c[::-1]
        if pts:
            assert np.linalg.norm(pts[-1][:2]-c[0,:2])<.1, i
            pts.pop()
        pts.extend(np.c_[c,np.full(len(c),t),np.full(len(c),n)])
    p = np.array(pts)
    d = np.r_[0,np.cumsum(np.linalg.norm(np.diff(p[:,:2],axis=0),axis=1))]
    # Sample curves densely, then retain only where the chord error grows.
    s = np.linspace(0,d[-1],round(d[-1])+1)
    xy = CubicSpline(d,p[:,:2])(s)
    h = np.interp(s,d,p[:,2])
    if ids is not east:
        h += (1090.6-h[0])*np.maximum(0,1-s/55)
    if ids is east:
        h += (1090.6-h[-1])*np.maximum(0,1-(s[-1]-s)/55)
    if ids is not ramp:
        # Smooth the two inconsistent height measurements over Les Bossons.
        gap = (xy[:,0]<-3650)&(xy[:,0]>-4490)
        h[gap] = np.interp(s[gap],s[~gap],h[~gap])
    curve = np.c_[gaussian_filter1d(xy,2.1,axis=0),gaussian_filter1d(h,13)]
    curve[[0,-1],:2] = p[[0,-1],:2]
    for k in [0,-1]:
        curve[:,2] += (h[k]-curve[k,2])*np.maximum(0,1-np.abs(s-s[k])/50)
    meta = p[np.maximum(0,np.searchsorted(d,s,side='right')-1),3:]
    valid = np.where(curve[:,0]>-11285)[0]
    k = valid[0]
    out = []
    while True:
        x,z,y = curve[k]
        t,n = meta[k]
        out.append([round(x,2),round(y,2),round(z,2),int(t),int(n)])
        if k==valid[-1]:
            break
        j = min(k+16,valid[-1])
        while j>k+1:
            line = np.linspace(curve[k],curve[j],j-k+1)
            if np.all(meta[k:j]==meta[k]) and np.max(np.abs(curve[k:j+1]-line))<.083:
                break
            j -= 1
        k = j
    print(len(out),round(s[valid[-1]]-s[valid[0]]),out[0],out[-1])
    return out

data = [alignment(ids) for ids in [east,west,ramp]]
# The last survey feature terminates at the French limit. No Z data
# underground. Retain the plan coordinates for the illustrated profile.
axis=roads[9648285][0][::-1,:2].round(2)
(root/'tunnelAxis.json').write_text(json.dumps(axis.tolist())+'\n')
(root/'blanche.json').write_text('[\n'+',\n'.join('[\n'+',\n'.join(json.dumps(p,separators=(',',':')) for p in rows)+'\n]' for rows in data)+'\n]\n')
