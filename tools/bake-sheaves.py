"""Build the chairlift contact library and the quieter moving rope.

Run python tools/bake-sheaves.py <519459-hq.mp3> with NumPy, SciPy and FFmpeg.
Source: Passing Chairlift Tower, andriiperevodchyk (CC0)
https://freesound.org/people/andriiperevodchyk/sounds/519459/
Use the 11.498 s HQ MP3. Times refer to the gapless decoded PCM.
"""
from pathlib import Path
import subprocess
import sys
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly

dest = Path(__file__).resolve().parents[1] / 'dist' / 'sound'
rate = 48000
raw = subprocess.check_output(['ffmpeg','-v','error','-i',sys.argv[1],
                               '-ac','1','-ar',str(rate),'-f','f32le','-'])
x = np.frombuffer(raw, '<f4').astype(float)
assert abs(len(x)/rate - 11.498) < .003
x = sosfilt(butter(2, 61, 'highpass', fs=rate, output='sos'), x)

def take(start, duration, attack, release):
    i = round(start*rate)
    out = x[i:i+round(duration*rate)].copy()
    t = np.arange(len(out))/rate
    out *= np.sin(np.clip(t/attack,0,1)*np.pi/2)**2
    out *= np.sin(np.clip((duration-t)/release,0,1)*np.pi/2)**2
    return out

def write(name, signal, kbps=96):
    pcm = resample_poly(.87*np.tanh(signal/.87), 2, 3).astype('<f4')
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar','32000','-ac','1','-i','-',
                    '-map_metadata','-1','-c:a','libmp3lame','-b:a',str(kbps)+'k',
                    str(dest / (name+'.mp3'))], input=pcm.tobytes(), check=True)

# Constant friction without passengers, tower blows or the following chair.
# Overlap short sections of the quiet rope. Keep the low vibration of
# the first three harmonics and leave the creak at 0.3 s out of the bed.
rng = np.random.default_rng(519459)
rope = np.zeros(round(rate*6.16))
for j in range(15):
    piece = take(rng.uniform(.72,1.82), .84, .4, .4)
    start = round(rate*j*.38)
    rope[start:start+len(piece)] += piece
rope = sosfilt(butter(2, 3400, 'lowpass', fs=rate, output='sos'), rope)
# The player overlaps 0.49 s at the join. Keep that overlap at full power.
rope = rope[round(.38*rate):round(5.78*rate)]
write('haul', rope * .091/np.sqrt(np.mean(rope**2)), 64)

# Mono contact sheet read by sheaves.js. Approach, twelve pairs of isolated
# attacks, then the short after-rattle. No chair cadence baked into the loop.
lead = take(7.103, 1, .61, .095)*2.12
parts = [lead]
for j in range(24):
    center = 8.114 + j*.06942
    hit = np.zeros(rate//10)
    detail = take(center-.011,.069,.005,.017)
    hit[:len(detail)] = detail * (1.45 if j%2 else 1.26)
    # Recover the dull seat vibration below the metallic clicks. Damped
    # modes die away independently of the gap between adjacent sheaves.
    t = np.maximum(0,np.arange(len(hit))/rate-.01)
    body = np.sin(2*np.pi*(122+j%5*2)*t) + .47*np.sin(2*np.pi*226*t)
    hit += (.076 if j%2 else .147)*body*np.exp(-36*t)*np.minimum(1,t/.003)
    hit[-480:] *= np.linspace(1,0,480)
    parts.append(hit)
tail = take(9.787,1,.04,.32)
tail *= 1.34*np.exp(-np.arange(len(tail))/rate*1.35)
parts.append(tail)
# An alternative softer, lower rebound from the chair ahead.
distant = take(3.64,1,.12,.58)*2.87
distant[:round(.34*rate)] += take(9.78,.34,.036,.115)
parts.append(distant)
write('sheaves',np.concatenate(parts))
