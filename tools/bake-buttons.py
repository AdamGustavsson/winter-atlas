"""Prepare the button lift samples. Pass the directory containing the HQ
preview MP3s named drag.mp3 and mast.mp3. See dist/sound-credits.txt.
"""
from pathlib import Path
import subprocess as sp
import sys
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly

source = Path(sys.argv[1])
dest = Path(__file__).resolve().parents[1] / 'dist' / 'sound'
hz = 32000
rng = np.random.default_rng(631819)

def read(name, highpass):
    raw = sp.check_output(['ffmpeg','-v','error','-i',str(source/name),'-ac','1',
                           '-ar',str(hz),'-f','f32le','-'])
    return sosfilt(butter(2,highpass,'highpass',fs=hz,output='sos'),np.frombuffer(raw,'<f4'))

def write(name, x, kbps=80):
    pcm = (.84*np.tanh(x/.84)).astype('<f4')
    sp.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(hz),'-ac','1','-i','-',
            '-map_metadata','-1','-c:a','libmp3lame','-b:a',str(kbps)+'k',
            str(dest/(name+'.mp3'))], input=pcm.tobytes(), check=True)

def level(a, rms):
    return a*rms/np.sqrt(np.mean(a**2))

def piece(x,start,length,attack=.013,decay=.10):
    i=round(start*hz)
    t=np.arange(round(length*hz))/hz
    w=np.minimum(1,t/attack)*np.minimum(1,(length-t)/decay)
    return x[i:i+len(t)]*np.sin(np.pi*w/2)**2

def add(buf,t,x):
    i=round(t*hz)
    buf[i:i+len(x)]+=x

# Clean motor sound between two poles reaching the stack.
drag=read('drag.mp3',68)
mast=read('mast.mp3',1040)
write('bullwheel',level(piece(drag,109.91,2.52),.084),64)
contact=sosfilt(butter(2,325,'highpass',fs=hz,output='sos'),drag)

# A short dispersive spring response. Closely spaced partials fall away
# at different rates as the extended stem flexes and then stops moving.
def spring(scale):
    t=np.arange(round(hz*.84))/hz
    y=np.zeros_like(t)
    for h in [188,357,587,789,1038,1412,1960,2553,3350,4730,5960]:
        f=h*scale*rng.uniform(.977,1.023)
        phase=f*(t+.00168*(1-np.exp(-19*t))+.00013*np.sin(78*t)*np.exp(-7*t))
        y+=np.sin(2*np.pi*phase)*np.exp(-t*(6.7+f*.0015))*min(1,h/490)
    return level(y*np.minimum(1,t/.004)*np.minimum(1,(.84-t)/.11),.014)

# A taut steel spring sings briefly after each wheel. A slight spread
# in resonances makes a rapid metallic flutter, then the lower, longer
# partials ring alone. The field layer supplies the irregular impacts.
def twang(scale):
    t=np.arange(round(hz*1.01))/hz
    ring=np.zeros_like(t)
    for k in range(1,16):
        f=scale*173*k*np.sqrt(1+.0039*k*k)
        motion=t+.0035*(1-np.exp(-19*t))+.00035*np.sin(111*t)*np.exp(-6*t)
        env=np.exp(-(5.2+.00072*f)*t)*min(1,(k/8)**2)
        for df in [-6,0,9]:
            phase=(f+df+rng.uniform(-2,2))*motion+rng.random()
            ring+=env*np.sin(2*np.pi*phase)
    ring*=np.minimum(1,t/.005)*np.minimum(1,(1.01-t)/.18)
    return level(ring,.019)

# Nine frames of 1.6 s. The primary strike in each lands at +0.20 s.
def blank():
    return np.zeros(round(hz*1.6))

frames=[]
for i,(latch,rack) in enumerate([(7.25,5.36),(50.80,49.24),(107.19,105.58)]):
    out=blank()
    add(out,.03,level(piece(contact,latch-.17,.54),.075))
    add(out,.23,level(piece(contact,rack-.065,.73),.038))
    add(out,.215,spring(.86+.045*i))
    frames.append(out)

# Light running hook on the sheaves, the flurry of smaller contacts and
# the metallic after-ring of the tow. Avoid speech and the motor hum.
for i,attack in enumerate([4.36,48.27,104.67]):
    out=blank()
    add(out,.078,level(piece(contact,attack-.122,.476),.052))
    trill=piece(mast,100.89,.64,.065,.24)
    add(out,.155,level(resample_poly(trill,10,12+i),.024))
    add(out,.205,spring(1.09-.05*i)*1.11)
    wire=twang(.953+.037*i)
    add(out,.216,wire)
    add(out,.379,wire*.77)
    frames.append(out)

# Quieter and lower, the unloaded stem settling back into the rack.
for t in [.61,10.51,54.30]:
    out=blank()
    catch=piece(contact,t-.184,.924,.06,.24)
    add(out,.016,level(resample_poly(catch,11,10),.042))
    frames.append(out)
write('buttons',np.concatenate(frames))
