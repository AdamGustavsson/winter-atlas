"""Rebuild the illustrative Col du Passon traverse after ski.py montets."""
import json, subprocess
import numpy as np
from scipy.ndimage import map_coordinates
from pyproj import Transformer
from brevent import path, dist

def terrain(key):
    js="""
    import fs from 'node:fs'
    import {gunzipSync} from 'node:zlib'
    import {decode} from './ski/decode.js'
    const b=gunzipSync(fs.readFileSync('ski/'+process.argv[1]+'.dat'))
    const {field}=decode(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))
    process.stdout.write(Buffer.from(field))
    """
    raw=subprocess.check_output(['node','--input-type=module','-e',js,key],cwd=dist)
    return np.frombuffer(raw,'>u2').reshape(3200,3200,2)[:,:,0]*.1

montets,balme=map(terrain,['montets','balme'])
def height(x,z):
    def sample(field,u,v):
        return map_coordinates(field,[(z-v)/2,(x-u)/2],order=1,mode='nearest')
    return np.where(z<-11600,sample(balme,1800,-18000),sample(montets,2600,-11600))

# Drawn anchors in the atlas grid. Keep the hairpins on the glacier's far bank.
summit=[6678,-6418]
crossing=[8220,-8060]
# The first shelf above the steep glacier bank is the changeover to skins.
shelf=[8276,-8200]
toe=[8320,-9390]
col=[8324,-9616]
stages=[
 ('ski',[summit,[6820,-6440],[7060,-6590],[7410,-6770],[7620,-7020],[7930,-7260],crossing]),
 ('foot',[crossing,[8204,-8130],shelf]),
 ('skin',[shelf,[8140,-8520],[8290,-8340],[8120,-8770],[8240,-8620],[8220,-8990],[8380,-8870],[8190,-9200],[8340,-9120],[8150,-9340],toe]),
 ('foot',[toe,[8360,-9480],[8334,-9560],col]),
 ('ski',[col,[8190,-9800],[8100,-10220],[7840,-10510],[7490,-10740],[7200,-10960],[6900,-11110],[6360,-11460],[6120,-11820],[5730,-12080],[5390,-12210]])]
legs=[]
for kind,anchors in stages:
    pieces=[]
    step=1 if kind=='skin' else 3
    for i in range(0,len(anchors)-1,step):
        guide=anchors[i:i+step+1]
        if kind=='skin':
            p=path(guide[::-1],glide=True,height=height,climb=True)[::-1]
        else:
            p=path(guide,walk=kind=='foot',glide=kind=='ski',height=height,
                   walk_grade=.82 if anchors[0]==crossing else .27)
        pieces.extend(p[bool(i):])
    p=np.array(pieces)
    h=height(*p.T)
    d=np.linalg.norm(np.diff(p,axis=0),axis=1)
    print(kind,round(d.sum()),h[0],h[-1],'up',round(np.maximum(0,np.diff(h)).sum()),'slope',max(abs(np.diff(h)/d)),flush=True)
    legs.append(dict(kind=kind,points=p.tolist()))
name='Col du Passon'
(dist/'passon.json').write_text(json.dumps(dict(name=name,legs=legs),separators=(',',':')))
geo=json.loads((dist/'routes.json').read_text())
x,z=np.concatenate([leg['points'][bool(i):] for i,leg in enumerate(legs)]).T
world=Transformer.from_crs(2154,4326,always_xy=True)
geo[name]=np.stack(world.transform(x+1e6,6540000-z),1).round(6).tolist()
(dist/'routes.json').write_text(json.dumps(geo,separators=(',',':')))
