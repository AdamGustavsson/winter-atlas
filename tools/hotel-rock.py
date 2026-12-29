"""Half-metre winter surface on Pente de l'Hôtel. Run after ski.py brevent."""
import gzip, os, subprocess
from pathlib import Path
import numpy as np
from scipy import ndimage as nd

dist=Path(__file__).resolve().parents[1]/'dist'
cache=Path(os.environ.get('WINTER_SURVEY_DIR',dist.parent.parent/'survey'))/'ski'

def smooth(t):
    t=np.clip(t,0,1)
    return t*t*(3-2*t)

def hotel_rock():
    # Match the actual decoded, quantised two-metre sector at every sample.
    script="""
    import {readFileSync} from 'node:fs'
    import {gunzipSync} from 'node:zlib'
    import {decode} from './ski/decode.js'
    const b=gunzipSync(readFileSync('ski/brevent.dat'))
    const {field}=decode(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))
    process.stdout.write(Buffer.from(field))
    """
    raw=subprocess.check_output(['node','--input-type=module','-e',script],cwd=dist)
    sector=np.frombuffer(raw,'u1').reshape(3600,3600,4)
    z,x=np.mgrid[:1024,:1536].astype('f')*.5
    x-=2312
    z-=6032
    uv=[(z+10000)/2,(x+4600)/2]
    base=nd.map_coordinates((256.*sector[:,:,0]+sector[:,:,1])*.1,uv,order=1)
    lane=nd.map_coordinates(sector[:,:,3],uv,order=1)>18
    heights=np.fromfile(cache/'hotel-hd.bil','<f').reshape(2048,2048)
    h=heights[584:1608,256:1792]
    assert np.all((h>1500)&(h<3000))

    # Retain sharp rock ribs. In less steep areas a winter blanket softens
    # sub-metre roughness and fills the small hollows of the summer survey.
    broad=nd.gaussian_filter(h,4.8)
    slope=np.hypot(*np.gradient(broad,.5))
    snow=1-smooth((slope-.76)/.55)
    stone=nd.gaussian_filter(h,.50)
    blanket=nd.gaussian_filter(h,.94)
    winter=stone+snow*(blanket-stone+.45*(broad-blanket).clip(-.4,1)+.32)
    rib=np.maximum(abs(x+2180),abs(z+5900))
    winter+=(1-smooth((rib-5)/3))*(h-winter)

    # Feather into the regional mesh and leave groomed pistes undisturbed.
    edge=np.minimum.reduce([x+2312,-1544.5-x,z+6032,-5520.5-z])
    corridor=np.abs(z+5940-.5*(x+2202))
    weight=smooth((edge-2)/24)*smooth((168-corridor)/48)
    weight*=smooth((nd.distance_transform_edt(~lane)*.5-9)/12)
    # RG are the measured winter normals. B controls the inset blend and A
    # stores the correction in 4 cm increments for bilinear sampling.
    dz,dx=np.gradient(nd.gaussian_filter(winter,.72),.5)
    scale=127/np.sqrt(1+dx*dx+dz*dz)
    rgba=np.stack([128-dx*scale,128-dz*scale,255*weight,128+25*(winter-base)*weight],axis=-1)
    rgba=rgba.round().clip(0,255).astype('u1')
    rgba[weight==0]=[128,128,0,128]
    # Two square pages overlap by 32 m for seamless filtering at the join.
    pages=np.full((2,1024,1024,4),[128,128,0,128],dtype='u1')
    pages[0]=rgba[:,:1024]
    pages[1,:,:576]=rgba[:,960:]
    (dist/'hotel.dat').write_bytes(gzip.compress(pages.tobytes(),compresslevel=6,mtime=0))

if __name__=='__main__':
    hotel_rock()
