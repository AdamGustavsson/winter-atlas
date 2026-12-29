"""Bake the rescue effects from the three Freesound HQ previews listed in
dist/sound-credits.txt. Pass a directory with van.mp3, ec.mp3 and hover.mp3.
"""
import subprocess as sp
import sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly

source = Path(sys.argv[1])
dest = Path(__file__).resolve().parents[1] / 'dist' / 'sound'
hz = 32000


def read(name, start, duration, channels=1):
    raw = sp.check_output(['ffmpeg', '-v', 'error', '-i', str(source / (name+'.mp3')),
                           '-ac', str(channels), '-ar', str(hz), '-f', 'f32le', '-'])
    x = np.frombuffer(raw, '<f4').reshape(-1, channels)
    return x[round(start*hz):round((start+duration)*hz)]


def band(x, lo, hi):
    return sosfilt(butter(2, [lo, hi], 'bandpass', fs=hz, output='sos'), x, axis=0)


def level(x, rms):
    return x * (rms/np.std(x))


def write(name, x, kbps):
    pcm = (.87*np.tanh(x/.87)).astype('<f4')
    sp.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(hz),
            '-ac', str(x.shape[1]), '-i', '-', '-map_metadata', '-1', '-b:a',
            str(kbps)+'k', str(dest / (name+'.mp3'))], input=pcm.tobytes(), check=True)


# Cut the rollers between both stops so their envelope can follow the
# animation even when the viewer changes speed halfway through the slide.
slide = read('van', 3.68, 1.66)
write('slide', level(band(slide, 105, 7600), .165), 72)
# Outside latch over the more muffled pressure change inside the van.
latch = read('van', 6.903, .80)
cabin = read('van', 16.051, .80)
door = band(latch, 64, 8200)*1.02 + band(cabin, 39, 440)*.96
door[:384] *= np.linspace(0, 1, 384)[:, None]
door[-6400:] *= np.linspace(1, 0, 6400)[:, None]
write('door', door, 96)

# Retain the EC145's stereo turbine and air movement. Roll off the harsh
# middle register and replace mic buffeting with a deeper, slower blade beat.
ec = read('ec', 110, 17, 2)
rotor = resample_poly(read('hover', 17, 15), 8, 7, axis=0)[:len(ec)]
body = level(band(rotor, 33, 138), .11)
air = level(band(ec, 1650, 9600), .031) + level(band(ec, 110, 8300), .049)
# Independent turbulent eddies in each channel over a common low rumble.
rng = np.random.default_rng(145)
wind = rng.standard_normal(ec.shape)
gust = level(band(wind, 50, 380), .067) + level(band(wind, 270, 1850), .049)
swell = np.interp(np.arange(len(ec)), np.arange(0, len(ec), hz//2),
                  rng.uniform(.48, 1.42, 34))
write('rotor', body + air + gust*swell[:, None], 112)
