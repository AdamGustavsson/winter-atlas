"""Rebuild the half-metre outcrop inset from the IGN source used by brevent.py."""
import json, os
from pathlib import Path
import numpy as np

dist=Path(__file__).resolve().parents[1]/'dist'
cache=Path(os.environ.get('WINTER_SURVEY_DIR',dist.parent.parent/'survey'))/'ski'
def hotel_rock():
    # The 2 m grid leaves only one high vertex on the rib below the panorama.
    # Preserve the measured summit and shoulders at 50 cm, in decimetres.
    heights=np.fromfile(cache/'hotel-hd.bil','<f').reshape(2048,2048)
    x,z=(-2180+2440)*2,(-5900+6324)*2
    patch=np.rint((heights[z-16:z+17,x-16:x+17]-2380)*10).astype(int)
    assert patch.min()>=0 and patch.max()<=255
    (dist.parent/'hotelRock.json').write_text('[\n'+',\n'.join(json.dumps(row.tolist(),separators=(',',':')) for row in patch)+'\n]\n')

hotel_rock()
