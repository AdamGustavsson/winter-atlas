"""Refit the illustrated glacier rappels after regenerating the base routes.
The endpoints are visual fits to the atlas surface, not surveyed anchors.
Keep shared route sections and unrelated geographical coordinates intact.
"""
import json
import numpy as np
from pyproj import Transformer
from check import read,dist

def run():
    geo=read('routes')
    world=Transformer.from_crs(2154,4326,always_xy=True)
    def replace(name,start,points):
        x,z=np.asarray(points).T
        geo[name][start:start+len(x)]=np.stack(world.transform(x+1e6,6540000-z),1).round(6).tolist()
    def save(key,obj):
        (dist/(key+'.json')).write_text(json.dumps(obj,ensure_ascii=key=='routes',separators=(',',':')))

    # Last two points are the lip and the apron. The small hollow descends
    # to the east of the crest; the flatter fan below it belongs on skis.
    p=read('periades')
    p['crossing'][-2:]=[[7050,1730],[7088,1704]]
    p['descent'][:6]=np.linspace(p['crossing'][-1],p['descent'][6],7)[:-1].round(1).tolist()
    replace('Tour des Périades',p['enter']+len(p['glacier'])+len(p['crossing'])-3,
            [p['crossing'][-2]]+p['descent'][:6])
    save('periades',p)

    # The north-west wall has a shallow groove next to the rib.
    tours=read('tours')
    route=next(t for t in tours if t['key']=='belvedere')
    legs=route['legs']
    index=next(i for i,l in enumerate(legs) if l['mode']=='rope')
    climb,rope,ski=[leg['points'] for leg in legs[index-1:index+2]]
    # Deep-snow illustration. About 60 m along the surface, then linked
    # turns around the steps down to the original glacier leg.
    join=ski.index([-174.6,-10796.5])
    count=len(rope)+join
    # The pass is the low point along the ridge and the high point on
    # the crossing. Finish the bootpack here before lowering into the groove.
    rope[:]=np.linspace([-93.4,-10716],[-109.9,-10754.1],10).round(1).tolist()
    climb[-5:]=np.linspace(climb[-6],rope[0],6)[1:].round(1).tolist()
    entry=[rope[-1],[-114.3,-10754.1],[-118.7,-10754],[-123.1,-10753.9],
           [-127.6,-10753.8],[-132.9,-10754.5],[-137.7,-10755],[-137.5,-10760],
           [-134.4,-10765.8],[-134.2,-10771.3],[-136.2,-10776.4],[-138.9,-10781.2],
           [-142.3,-10785.5],[-146.4,-10788.4],[-150.7,-10785.9],[-155.9,-10782.2],
           [-158.9,-10787.3],[-160.4,-10791.8],[-162.7,-10795.4],[-166.3,-10797.6],[-170.5,-10797.7]]
    assert len(rope)+len(entry)==count
    ski[:join]=entry
    replace(route['name'],sum(len(l['points'])-1 for l in legs[:index])-4,
            climb[-5:-1]+rope[:-1]+entry)
    save('tours',tours)
    save('routes',geo)

if __name__=='__main__':
    run()
