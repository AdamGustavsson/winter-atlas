"""Concentrate 1024² shading maps along the couloirs, without moving the snow."""
import numpy as np
from PIL import Image
from scipy import ndimage as nd


def save_normals(target, u, v, light):
    r = 127/np.sqrt(1 + u*u + v*v)
    rgb = np.stack([128-u*r, 128-v*r, light], axis=-1)
    Image.fromarray(rgb.round().clip(0,255).astype('uint8')).save(target, quality=94, subsampling=0)


def ensa_normals(raw, winter, target):
    # Keep the winter surface at broad scales. Recover short ledges from
    # the source, particularly where steep rock retains little windblown snow.
    broad = nd.gaussian_filter(winter, .68)
    h = nd.gaussian_filter(raw, .66)
    dz, dx = np.gradient(h, .5)
    z, x = np.indices(winter.shape, dtype=np.float32)
    # Inverse of the lookup in main.js. A 256 m band follows the gully.
    # It gets 512 rows, leaving 512 for the outer 768 m of the survey.
    start = np.clip(.67*x + 118, 182, 590) - 128
    z = 1.5*z - np.clip(z - start*(2/3), 0, 512)
    coords = np.array([z, x])
    def sample(field, scale=1):
        return nd.map_coordinates(field, coords * scale, order=1, mode='nearest')
    # Filter in world coordinates before warping. The outside of the
    # inset retains the softer, antialiased winter normals.
    gz, gx = np.gradient(broad)
    u, v = sample(gx), sample(gz)
    mask = np.clip(np.minimum(z-start, start+256-z)/24, 0, 1)
    amount = mask*(.22 + .62*np.clip((np.hypot(u,v)-.53)/.65, 0, 1))
    u += amount*(sample(nd.gaussian_filter(dx, (.38,.82)), 2)-u)
    v += amount*(sample(nd.gaussian_filter(dz, (.38,.82)), 2)-v)
    shelter = sample(nd.gaussian_filter(winter, 7)-winter)
    save_normals(target, u, v, 128+30*shelter.clip(-4,4))


def west_normals(winter, sky, target):
    # On the Midi west face use the finished half-metre winter surface,
    # including filled gullies and the continuous ski lanes. The existing
    # sky visibility was calculated on a regular one-metre grid.
    z, x = np.indices(sky.shape, dtype=np.float32)
    # Both descents fit between z=1816 and 2328. Allocate 768 rows there
    # and filter the outer slopes before reducing those to 2 m per row.
    z = 2*z - (4/3)*np.clip(z-172, 0, 768)
    coords = np.array([z, x])
    mask = np.clip(np.minimum(z-344, 856-z)/32, 0, 1)
    def sample(field, scale):
        fine = nd.map_coordinates(field, coords*scale, order=1, mode='nearest')
        coarse = nd.gaussian_filter1d(field, .85*scale, axis=0)
        outer = nd.map_coordinates(coarse, coords*scale, order=1, mode='nearest')
        return outer + mask*(fine-outer)
    dz, dx = np.gradient(nd.gaussian_filter(winter.astype('f'), (.74, 1.02)), .5)
    save_normals(target, sample(dx,2), sample(dz,2), sample(sky,1))
