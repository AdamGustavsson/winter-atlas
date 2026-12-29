"""Pas de Chèvre in Lambert-93. IGN LiDAR HD MNT and BD ORTHO from Géoplateforme."""
from concurrent.futures import ThreadPoolExecutor
from ski_fetch import get, cache, project

# Sheets step southwest with the descent. Pixel centres on a half-metre lattice.
tiles=[(2,0),(1,0),(1,1),(0,1),(0,2)]
def fetch(tile):
    i,j=tile
    u,v=1000000+3616+1024*i-.25,6540000+6528-1024*j+.25
    url=f'https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&CRS=EPSG:2154&BBOX={u},{v-1024},{u+1024},{v}&WIDTH=2048&HEIGHT=2048&STYLES=&LAYERS='
    get(f'chevre-{i}{j}.bil',url+'IGNF_LIDAR-HD_MNT_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93&FORMAT=image/x-bil;bits=32',2048**2*4)
    get(f'chevre-{i}{j}.jpg',url+'ORTHOIMAGERY.ORTHOPHOTOS&FORMAT=image/jpeg')

# The pages overlap by 24 m. Sample either side of every join from the same
# continuous surface, including the guard pixels used for slopes and mipmaps.
def bake():
    import numpy as np
    from scipy import ndimage as nd
    from PIL import Image
    import gzip

    def ease(t):
        t=np.clip(t,0,1)
        return t*t*(3-2*t)

    blur=nd.gaussian_filter
    h=np.zeros((3072,3072),dtype='f')
    photo=np.zeros_like(h)
    for i,j in tiles:
        p=cache/f'chevre-{i}{j}'
        raw=np.fromfile(p.with_suffix('.bil'),'<f').reshape(2048,2048)
        assert np.all((raw>1300)&(raw<3500))
        area=np.s_[1024*j:1024*(j+1),1024*i:1024*(i+1)]
        h[area]=blur(raw,.83)[::2,::2]
        light=np.asarray(Image.open(p.with_suffix('.jpg')).convert('L'),dtype='f')
        photo[area]=blur(light,1.1)[::2,::2]

    z,x=np.indices(h.shape,dtype='f')
    x+=3616
    z-=6528
    # Limit the inset to the west face, leaving the summit station cut, the
    # glacier return trail and the Montenvers structures on their own grids.
    margin=nd.distance_transform_edt(np.pad(h>0,1))[1:-1,1:-1].astype('f')
    w=ease((margin-58)/84)*ease((x-3770)/160)*ease((z+6420)/95)
    w*=ease((np.hypot(x-6615,z+6392)-120)/60)
    # Snow softens scree and fills depressions. Retain the actual rocky ribs
    # and use local curvature to separate scoured spurs from sheltered beds.
    smooth=blur(h,2.1)
    slope=np.hypot(*np.gradient(smooth))
    snow=1-ease((slope-.63)/.66)
    h+=snow*(.34+.53*np.clip(smooth-h,-.46,1.4))
    shelter=np.clip((blur(h,6)-h)/3.2,-1,1)
    # Local luminance contrast distinguishes debris from snow without
    # baking the summer photograph's shadows into the winter light.
    tone=np.clip(128+.52*(photo-155)+1.4*(photo-blur(photo,6)),0,255)
    heights=[]
    masks=[]
    for i,j in tiles:
        a,b=24+i*1000,16+j*1000
        area=np.s_[b:b+1024,a:a+1024]
        grid=np.rint(h[area]*10).astype('<i2')
        # Second differences suppress the regional slope before compression.
        d=grid.copy()
        d[:,1:]-=grid[:,:-1]
        d[1:]-=d[:-1].copy()
        heights.append(d.tobytes())
        # Two-metre material channels, plus the same blend for CPU and GPU.
        masks.append(np.stack([np.rint(c[area][::2,::2]).astype('u1')
                               for c in (tone,128+127*shelter,255*w)],axis=-1).tobytes())
    data=b''.join(heights+masks)
    (project/'dist'/'chevre.dat').write_bytes(gzip.compress(data,compresslevel=7,mtime=0))
    print('Blended area',round(w.sum()),'m²')

if __name__=='__main__':
    cache.mkdir(parents=True,exist_ok=True)
    with ThreadPoolExecutor(2) as pool:
        list(pool.map(fetch,tiles))
    bake()
