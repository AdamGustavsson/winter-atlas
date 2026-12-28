"""Prepare the atlas sound effects from the original stereo takes.

Run python tools/bake-audio.py <masters-directory> with NumPy, SciPy and
ffmpeg. Add --traffic for the Route Blanche engine takes alone.
Keep WAVs and continuation files outside the public directory.
The player does the final overlap in decoded samples to avoid codec padding.
"""
from pathlib import Path
import subprocess
import sys
import numpy as np
from scipy.io import wavfile
from scipy.ndimage import gaussian_filter1d
from scipy.signal import butter, sosfilt, resample_poly

source = Path(sys.argv[1])
dest = Path(__file__).resolve().parents[1] / 'dist' / 'sound'
dest.mkdir(exist_ok=True)
cache = source / 'edited'
cache.mkdir(exist_ok=True)

def prepare(name, take, begin, end, cutoff=70, target=-21, stereo=False, fade=0):
    sr, samples = wavfile.read(source / (take+'.wav'))
    assert sr == 48000 and samples.dtype == np.int16
    x = samples[round(begin*sr):round(end*sr)].astype(np.float64) / 32768
    # Replace isolated dry clicks with a neighbouring patch of air.
    for at in {'wind':[7.78,19.865], 'spruce':[.065,6.09,13.975,21.925]}.get(name,[]):
        n = round(.055*sr)
        i = round(at*sr)-n
        t = np.linspace(-1,1,2*n)
        w = (.5+.5*np.cos(np.pi*np.clip((np.abs(t)-.44)/.56,0,1)))[:,None]
        j = i + round(.45*sr)
        x[i:i+2*n] = x[i:i+2*n]*np.sqrt(1-w)+x[j:j+2*n]*np.sqrt(w)
    if not stereo:
        x = x.mean(axis=1, keepdims=True)
    # Subsonic wind pressure is especially distracting on headphones.
    x = sosfilt(butter(2, cutoff, 'highpass', fs=sr, output='sos'), x, axis=0)
    # Ease the difference between peaks and quiet detail without changing
    # the stereo balance. A slow envelope avoids pumping between transients.
    n = sr//100
    rms = (x[:len(x)//n*n].reshape(-1,n*x.shape[1])**2).mean(axis=1)
    db = 10*np.log10(1.e-10+gaussian_filter1d(rms,33))
    span = 15 if name=='ice' else 7
    gain = np.clip((np.median(db)-db)*.66,-span,span)
    x *= (10**(np.interp(np.arange(len(x))/n,np.arange(len(gain)),gain)/20))[:,None]
    x = resample_poly(x,2,3,axis=0)
    x *= 10**(target/20) / np.sqrt((x*x).mean())
    x = .84*np.tanh(x/.84)
    if fade:
        f=round(fade*32000)
        ramp = np.sin(np.linspace(0,np.pi/2,f))[:,None]**2
        x[:f] *= ramp
        x[-f:] *= ramp[::-1]
    out = cache/(name+'.wav')
    wavfile.write(out,32000,np.round(x*32767).astype('<i2'))
    mp3 = dest/(name+'.mp3')
    subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-i',str(out),
                    '-map_metadata','-1','-c:a','libmp3lame','-b:a','96k' if stereo else '64k',str(mp3)],check=True)
    check = subprocess.check_output(['ffmpeg','-v','error','-i',str(mp3),'-f','f32le','-'])
    verify = np.frombuffer(check,dtype='<f4')
    assert abs(len(verify)-x.size)<128 and np.max(np.abs(verify))<1.0
    print(name,len(x)/32000,'seconds',mp3.stat().st_size,'bytes',
          'rms/peak',round(10*np.log10(np.mean(verify**2)),1),round(20*np.log10(np.max(abs(verify))),1))

if '--traffic' in sys.argv:
    prepare('car', 'car', .45, 10.2, 55, -19)
    prepare('truck', 'truck', .7, 10.35, 40, -18)
    sys.exit()

prepare('wind','summit',1.3,25.6,64,stereo=True)
prepare('spruce','forest',.48,28.76,90,stereo=True)
prepare('valley','town',5.04,13.43,68)
prepare('bell','town',.28,5.75,170,-23,fade=.8)
prepare('drive','lift',.08,11.28,65)
prepare('rollers','lift',11.52,15.10,75)
prepare('grip','lift',15.16,16.98,115,-23,fade=.24)
prepare('ice','ice',.18,12.58,50,-23,fade=.38)
prepare('steps','ski',.03,8.48,105)
prepare('edges','carve',.09,14.74,110)
prepare('brake','carve',2.92,4.36,95,-21,fade=.10)
