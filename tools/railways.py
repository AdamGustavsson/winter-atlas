"""Resample IGN BD TOPO mountain railways on the atlas grid. See RAILWAYS.md."""
import json, sys
from pathlib import Path
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter1d

root = Path(__file__).resolve().parents[1]
cache = Path(sys.argv[1]) if len(sys.argv)>1 else root.parent/'survey'
# Select a single running line through the passing loops. Main line in order,
# with negative IDs for features digitised downhill in this survey edition.
mont = [30304,11368,34903,30283,30306,34065,11382,103372,103371,11381,
        -102465,-85314,-103320,-33146,-33221,-33139,-33232,-103368,-102787,
        -103366,-103365,-85955,-33224,-103373,-33212,-103367,-33204,
        -30265,-11434,-11441,-11455,-11458,-33372,-11459]
tram = [33558,30364,16500,96779,-96754,33675,30377,-33572,33594,33587,33576,103658]

express = [
    49469,-64114,30891,81220,81219,81202,49447,61393,30933,30872,30924,61392,
    30861,30862,81226,30811,30809,81225,30827,-30842,61390,30819,30835,81223,
    61389,61388,49446,30765,81199,100140,30789,81229,30775,61395,30739,49448,
    30798,61387,81230,61396,61394,30736,30737,30725,81231,100139,30996,30656,
    30657,81234,30713,30639,30636,30635,35617,99507,61383,31008,102294,-31013,
    -81012,-81110,-31257,-61380,-51712,-30210,-30211,-49426,-81013,-31207,-49427,-88456,
    -88457,-31242,61381,-31164,-30090,-31171,-85554,-85323,-85322,-49429,-101154,-49430,
    -61382,-61377,-49428,-61379,-81113,-81114,-81111,-31031,-81115,-31044,-31081,-31075,
    -31137,49425,-49434,-81011,-49435,-49436,-81095,-31070,-31120,-99510,31413,-61359,
    -31387,-31390,-31378,-31435,-31441,-31372,-31369,-80751,-61357,-80732,-61360,-61358,
    -31456,-49420,93134,47526,99474
]

def measure(p):
    return np.r_[0,np.cumsum(np.linalg.norm(np.diff(p[:,:2],axis=0),axis=1))]

def alignment(name,ids):
    rows=json.loads((cache/name).read_text())['features']
    features={int(r['id'].split('.')[-1]):r for r in rows}
    line=[]
    for i in ids:
        r=features[abs(i)]
        p=np.array(r['geometry']['coordinates'])[::1 if i>0 else -1].copy()
        p[:,:2]=(p[:,:2]-[1e6,6540000])*[1,-1]
        if i==33558:
            # Western limit of the orbit controller.
            j=np.where(p[:,0]>-11240)[0][0]
            cut=p[j-1]+(p[j]-p[j-1])*(-11240-p[j-1,0])/(p[j,0]-p[j-1,0])
            p=np.vstack([cut,p[j:]])
        if i==-11459:
            # Tie in to the axis of the hand-modelled Montenvers canopy.
            c,s=np.cos(-1.803),np.sin(-1.803)
            p=np.array([p[0]]+[[3442.875+c*x+9*s,-4423.875+s*x-9*c,1914.17] for x in (30,23,0,-31)])
        t=int(r['properties']['position_par_rapport_au_sol'])
        if line:
            assert np.linalg.norm(p[0,:2]-line[-1][:2])<.1, i
            if p[0,2]<0:p[0,2]=line[-1][2]
            line.pop()
        line.extend(np.c_[p,np.full(len(p),t)])
    p=np.asarray(line)
    d=measure(p)
    if ids is tram:
        # The extension lacks Z measurements. Blend up to the new platform.
        p[-1,2]=2412
        p[-4:,2]=2412
    ok=p[:,2]>0
    h=np.interp(d,d[ok],p[ok,2])
    s=np.linspace(0,d[-1],round(d[-1])+1)
    xy=CubicSpline(d,p[:,:2])(s)
    xy=gaussian_filter1d(xy,3,axis=0,mode='nearest')
    xy[[0,-1]]=p[[0,-1],:2]
    y=gaussian_filter1d(np.interp(s,d,h),12)
    if ids is express:
        # Interpolate between tunnel mouths and limit local elevation
        # spikes on the approaches to the non-rack line's 9% ruling grade.
        for start,end in ((12216,12441),(14037,14102),(18057,19917)):
            bore = (s>=start)&(s<=end)
            y[bore]=np.linspace(y[bore][0],y[bore][-1],bore.sum())
        lower,upper=y.copy(),y.copy()
        for direction in (1,-1):
            lo,hi=lower[::direction],upper[::direction]
            for i in range(1,len(y)):
                lo[i]=min(lo[i],lo[i-1]+.09)
                hi[i]=max(hi[i],hi[i-1]-.09)
        y=gaussian_filter1d((lower+upper)/2,7)
        # Tie the top of the ballast into the winter surface at stations.
        y+=np.interp(s,[0,4100,5900,7450,9900,11400,13400,15700,17870,20700,22500],
                      [.35,.58,.77,.94,1.14,.42,.71,1.06,2,.52,.99])
    types=p[np.clip(np.searchsorted(d,s,side='right')-1,0,len(d)-1),3]
    # Long bores are enclosed. The short protective galleries have valley windows.
    types[(types<0)&(s>2650)&(ids is mont)]=-2
    # Include the masonry approaches as well as the metal deck at Les Bois.
    if ids is mont:
        types[(s>=4560)&(s<=4616)]=1
    indices=np.r_[np.arange(0,len(s)-3,5),len(s)-1]
    result=np.c_[xy[:,0],y,xy[:,1],types][indices].round(2)
    return [[x,y,z,int(t)] for x,y,z,t in result]

if __name__=='__main__':
    data=[alignment('troncon_de_voie_ferree0.json',mont),alignment('tram-rails.json',tram),
          alignment('express-rails.json',express)]
    (root/'railLines.json').write_text('[\n'+',\n'.join('[\n'+',\n'.join(json.dumps(p,separators=(',',':')) for p in rows)+'\n]' for rows in data)+'\n]\n')
