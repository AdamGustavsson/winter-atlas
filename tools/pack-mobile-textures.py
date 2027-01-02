"""Bake the compact viewer textures from the checked-in terrain sheets."""

import gzip
from hashlib import sha256
import json
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
MOBILE = DIST / 'mobile-terrain'
# Keep the normal maps used to shape the snow (alps.jpg and mn.jpg),
# the fold map and every elevation input on their original grids.
DIVISORS = {
    'aerial.jpg': 4,
    'alpine.jpg': 4,
    'canopy.jpg': 2,
    'dentC.jpg': 2,
    'dentN.jpg': 2,
    'faceS.jpg': 2,
    'fissures.jpg': 2,
    'granite.jpg': 4,
    'ice.jpg': 2,
    'iceCast.jpg': 2,
    'iceSun.jpg': 2,
    'lineC.jpg': 2,
    'lineN.jpg': 2,
    'midiC.jpg': 2,
    'midiN.jpg': 2,
    'streets.png': 2,
    'summitN.jpg': 4,
    'sun.jpg': 2,
    'valC.jpg': 2,
    'valN.jpg': 2,
}


def entry(source, target, width, height):
    return {
        'path': target.relative_to(DIST).as_posix(),
        'width': width,
        'height': height,
        'source': sha256(source.read_bytes()).hexdigest(),
        'asset': sha256(target.read_bytes()).hexdigest(),
    }


def main():
    MOBILE.mkdir(exist_ok=True)
    manifest = {}
    for name, divisor in DIVISORS.items():
        source, target = DIST / name, MOBILE / name
        with Image.open(source) as image:
            width, height = image.width // divisor, image.height // divisor
            resized = image.resize((width, height), Image.Resampling.BOX)
            if target.suffix == '.jpg':
                resized.save(target, quality=91, subsampling=0, optimize=True)
            else:
                resized.save(target, optimize=True)
        manifest[name] = entry(source, target, width, height)

    # Store every decoded correction byte. The browser can download this
    # directly into a single-channel buffer without decoding a 96 MiB image.
    source, target = DIST / 'survey.jpg', MOBILE / 'survey.dat'
    with Image.open(source) as survey:
        if survey.mode != 'L':
            raise ValueError('The elevation correction sheet must be grayscale')
        samples = survey.tobytes()
        target.write_bytes(gzip.compress(samples, compresslevel=6, mtime=0))
        manifest['survey.jpg'] = entry(source, target, survey.width, survey.height)
        manifest['survey.jpg']['pixels'] = sha256(samples).hexdigest()
    (ROOT / 'mobileTextures.json').write_text(json.dumps(manifest, indent=2) + '\n')


if __name__ == '__main__':
    main()
