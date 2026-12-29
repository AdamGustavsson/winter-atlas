"""Lossless transport for the atlas RGB elevation sheets. Keep PNGs as survey sources."""
import gzip
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[1]
dist = root / 'dist'
output = dist / 'heights'
output.mkdir(exist_ok=True)


def delta(values):
    # The upper and left neighbours predict a plane, including sloping terrain.
    return np.diff(np.diff(values, axis=1, prepend=0), axis=0, prepend=0)


def pack(path):
    with Image.open(path) as image:
        assert image.mode == 'RGB' and image.width == image.height
        rgb = np.asarray(image)
    height = rgb[:, :, 0].astype(np.int32) * 256 + rgb[:, :, 1]
    d = delta(height).astype('i2').astype('i4')
    # Zigzag the signed 16-bit residual, then compress byte planes separately.
    q = ((2 * abs(d) - (d < 0)) & 65535).astype('<u2')
    raw = q.astype('u1').tobytes() + (q >> 8).astype('u1').tobytes()
    if rgb[:, :, 2].any() or path.stem in ('line', 'dent'):
        raw += delta(rgb[:, :, 2]).astype('u1').tobytes()
    dest = output / (path.stem + '.dat')
    dest.write_bytes(gzip.compress(raw, compresslevel=6, mtime=0))
    print(path.name, path.stat().st_size, '->', dest.stat().st_size)
    return dict(width=len(rgb), source=hashlib.sha256(path.read_bytes()).hexdigest(),
                pixels=hashlib.sha256(rgb.tobytes()).hexdigest())


sheets = {p.name: pack(p) for p in sorted(dist.glob('*.png')) if p.name != 'streets.png'}
(root / 'heightSheets.json').write_text(json.dumps(sheets, indent=2) + '\n')
