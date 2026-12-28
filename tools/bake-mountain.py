"""Bake the Arve loop and two mono sample sheets from OpenAI Sound WAVs."""
from pathlib import Path
import subprocess
import sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, resample_poly

source = Path(sys.argv[1])
dest = Path(__file__).resolve().parents[1] / 'dist' / 'sound'
cache = source / 'edited'
cache.mkdir(exist_ok=True)
rate = 32000


def master(name, cutoff):
    sr, samples = wavfile.read(source / (name + '.wav'))
    assert sr == 48000 and samples.dtype == np.int16
    x = samples.mean(axis=1) / 32768
    return resample_poly(sosfilt(butter(2, cutoff, 'highpass', fs=sr, output='sos'), x), 2, 3)


def slices(x, offsets, length, rms):
    n = round(rate * length)
    for start in offsets:
        i = round(start * rate)
        y = x[i:i+n].copy()
        y[:160] *= np.sin(np.linspace(0, np.pi/2, 160))**2
        y[-1600:] *= np.sin(np.linspace(np.pi/2, 0, 1600))**2
        y *= min(.84 / np.max(abs(y)), rms / np.sqrt(np.mean(y*y)))
        yield y


def bake(name, x):
    wav = cache / (name + '.wav')
    mp3 = dest / (name + '.mp3')
    wavfile.write(wav, rate, np.round(x*32767).astype('<i2'))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-map_metadata', '-1',
                    '-c:a', 'libmp3lame', '-b:a', '64k', str(mp3)], check=True)
    data = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(mp3), '-f', 'f32le', '-'])
    pcm = np.frombuffer(data, dtype='<f4')
    assert abs(len(pcm)-len(x)) < 128 and np.max(abs(pcm)) < 1
    print(name, mp3.stat().st_size, 'bytes, RMS / peak', np.sqrt(np.mean(pcm*pcm)), np.max(abs(pcm)))


# Soundscape joins the water at playback. Keep the two sheets gapless
# with quiet margins so cuts remain clean after browser resampling.
water = master('arve', 95)[rate:11*rate]
bake('arve', .087 * water / np.sqrt(np.mean(water*water)))
bake('finch', np.concatenate(list(slices(master('finch', 1650), [0, 2.08, 4.12, 5.71], 1, .074))))
boots = slices(master('boot', 95), [.29, 1.22, 2.19, 3.16, 4.06], .5, .054)
poles = slices(master('pole', 320), [.45, 2.54], .5, .045)
bake('contacts', np.concatenate([*boots, *poles]))
