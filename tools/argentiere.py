"""Winter relief on the two fractured reaches of Glacier d'Argentière.
Run this module to fetch the IGN LiDAR HD MNT sheets, then ski.py montets.
"""
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from ski_fetch import get, cache, project

tiles=[('argentiere',6660,-8896),('argentiereUpper',7684,-8320)]
if __name__=='__main__':
    from concurrent.futures import ThreadPoolExecutor
    def fetch(tile):
        name,x,z=tile
        u,v=1000000+x-.25,6540000-z+.25
        get(name+'-hd.bil',f'https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=IGNF_LIDAR-HD_MNT_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93&CRS=EPSG:2154&BBOX={u},{v-1024},{u+1024},{v}&WIDTH=2048&HEIGHT=2048&FORMAT=image/x-bil;bits=32&STYLES=',2048**2*4)
    from brevent import passon_tiles
    list(ThreadPoolExecutor(2).map(fetch,tiles+passon_tiles))

# Glacier margins traced from shaded LiDAR, in metres from each sheet origin.
margins=[
 [(256,244),(430,302),(636,284),(893,351),(1024,458),(1024,1024),(812,1024),(565,803),(385,680),(312,480),(234,413)],
 [(0,0),(300,0),(420,150),(501,283),(566,346),(793,530),(895,742),(1024,818),(1024,1024),(432,1024),(352,806),(210,640),(0,562)]
]

def relief(ground,x0,z0):
    """Adapt the Géant block and snow treatment to the two-metre ski mesh."""
    blur=nd.gaussian_filter
    def step(v):
        t=np.clip(v,0,1)
        return t*t*(3-2*t)
    depths=[]
    for (name,x,z),outline in zip(tiles,margins):
        raw=np.fromfile(cache/(name+'-hd.bil'),'<f').reshape(2048,2048)
        assert np.all((raw>1700)&(raw<3000))
        h=blur(raw,1.1)[::2,::2].copy()
        mask=Image.new('L',(1024,1024))
        ImageDraw.Draw(mask).polygon(outline,1)
        edge=np.pad(np.asarray(mask),1)
        interior=step((nd.distance_transform_edt(edge)[1:-1,1:-1]-5)/29)
        # Measure fracture height after removing the slope of the glacier.
        base=blur(h,17)
        ribs=h-base
        span=blur(nd.maximum_filter(ribs,13)-nd.minimum_filter(ribs,13),4)
        ice=interior*step((span-1.1)/3.2)
        # Fit tilted ice blocks in (x,z,relief) space. A slot splits a block
        # even if the snow on its opposite lips is only metres apart.
        Z,X=np.indices(h.shape,dtype='f')
        rng=np.random.default_rng(815)
        features=np.stack([X,Z,2.4*ribs],-1).reshape(-1,3)
        seeds=features[rng.choice(h.size,13000,replace=False)]
        for _ in range(3):
            idx=cKDTree(seeds).query(features,workers=4)[1]
            count=np.maximum(1,np.bincount(idx,minlength=len(seeds)))
            def mean(v):return np.bincount(idx,v.ravel(),minlength=len(seeds))/count
            seeds=np.column_stack([mean(v) for v in features.T])
        top=mean(ribs)[idx].reshape(h.shape)
        block=base+.88*top+.12*ribs
        # Snow rounds shallow ledges. Keep the tall sides abrupt.
        body=blur(h,1.6)+step((span-1.5)/4)*(blur(block,.64)-blur(h,1.6))
        low,high=blur(nd.minimum_filter(body,9),1),blur(nd.maximum_filter(body,9),1)
        r=np.clip((body-low)/np.maximum(.3,high-low),0,1)
        body+=.65*step((high-low-2)/4)*(step((r-.26)/.48)-r)*(high-low)
        h+=ice*(body-h)
        j,i=(z-z0)//2,(x-x0)//2
        area=ground[j:j+512,i:i+512]
        area+=ice[::2,::2]*(h[::2,::2]-area)
        dz,dx=np.gradient(blur(h,.82))
        scale=127/np.sqrt(1+dx*dx+dz*dz)
        rgb=np.stack([128-dx*scale,128-dz*scale,255*ice],axis=-1)
        Image.fromarray(rgb.round().astype('uint8')).save(project/'dist'/(name+'N.jpg'),quality=94,subsampling=0)
        depths.append(np.clip((blur(nd.maximum_filter(h,11),1.2)-h)*16,0,255))
        print(name,'fractured area m²',round(ice.sum()),'steep samples',np.sum((ice>.8)&(scale<80)))
    Image.fromarray(np.uint8(np.vstack(depths))).save(project/'dist'/'argentiereDepth.jpg',quality=93)
