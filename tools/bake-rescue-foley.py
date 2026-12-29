"""Edit the dry Sound takes slab.wav, hardware.wav, payout.wav, mask.wav,
hoist.wav and winch.wav.

Pass their directory as the first argument. Keep clip boundaries in seconds
aligned with rescueFoley.js. Requires numpy, scipy and ffmpeg.
"""
import subprocess as sp
import sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly

source = Path(sys.argv[1])
dest = Path(__file__).resolve().parents[1] / 'dist' / 'sound'
hz = 32000


def read(path, channels=1):
    raw = sp.check_output(['ffmpeg', '-v', 'error', '-i', str(path), '-ac',
                           str(channels), '-ar', str(hz), '-f', 'f32le', '-'])
    return np.frombuffer(raw, '<f4').reshape(-1, channels)


def write(name, x, kbps):
    pcm = (.70*np.tanh(x/.89)).astype('<f4')
    sp.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(hz),
            '-ac', str(x.shape[1]), '-i', '-', '-map_metadata', '-1', '-b:a',
            str(kbps)+'k', str(dest / (name+'.mp3'))], input=pcm.tobytes(), check=True)


def cut(x, start, duration, lo, hi, rms):
    part = x[round(hz*start):round(hz*(start+duration))]
    y = sosfilt(butter(2, [lo, hi], 'bandpass', fs=hz, output='sos'), part, axis=0)
    y[:320] *= np.linspace(0, 1, 320)[:, None]
    y[-1600:] *= np.linspace(1, 0, 1600)[:, None]
    return y * (rms/np.std(y))


# Compress transients separately. Preserve the much quieter inhale between
# exhalations and leave a little headroom for several rigging sounds at once.
metal = read(source / 'hardware.wav')
kit = np.concatenate([
    cut(metal, .17, 1.5, 230, 12900, .084),
    cut(metal, 2.19, .5, 260, 12100, .127),
    cut(metal, 3.0, 1.5, 210, 12800, .085),
    cut(metal, 5.18, .5, 180, 12200, .117),
    cut(read(source / 'payout.wav'), 1.17, 2.5, 145, 8500, .112),
    cut(read(source / 'mask.wav'), .48, 4, 105, 7100, .092),
    cut(read(source / 'hoist.wav'), .39, .75, 135, 9400, .11)
])
write('kit', kit, 64)
write('winch', cut(read(source / 'winch.wav'), .51, 3.8, 160, 7500, .14), 64)

# The leading fissure runs across the snow. The hollow low note comes from
# the ice below. Diffuse the falling debris into staggered wall reflections.
ice = read(dest / 'ice.mp3')
crack = cut(ice, 5.66, 1.42, 215, 13200, .057)
slab = cut(read(source / 'slab.wav', 2), .75, 3.35, 44, 13100, .116)
body = resample_poly(cut(ice, 1.74, 1.05, 54, 620, .108), 7, 6, axis=0)
fall = np.zeros((4*hz, 2))
fall[:len(crack)] += crack * [1.12, .42]
fall[hz//3:hz//3+len(slab)] += slab
fall[hz//2:hz//2+len(body)] += body
dry = fall.copy()
for delay, gain, channel in [(.031, .37, 1), (.053, .28, 0), (.119, .23, 1),
                             (.164, .22, 0), (.237, .12, 1), (.302, .11, 0)]:
    n = round(hz*delay)
    bounce = sosfilt(butter(2, 4900/(1+delay*8), fs=hz, output='sos'), dry[:-n, 1-channel])
    fall[n:, channel] += gain*bounce
fall *= np.interp(np.arange(len(fall))/hz, [0, 1.85, 2.62, 3.21, 4],
                  [1, 1, .72, .19, 0])[:, None]
write('collapse', fall, 96)
