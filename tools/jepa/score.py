"""Stereo mix. Source music must be the local YuE remake."""
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy.signal import butter,sosfilt,resample_poly,fftconvolve
import math,json
from fractions import Fraction
root=Path('art-source/intro')
s=48000
spec=json.loads((root/'edit.json').read_text(encoding='utf-8-sig'))
duration=26.5
impact=5.5+spec['stop']/24
n=int(duration*s)
rng=np.random.default_rng(177)
mix=np.zeros((n,2),dtype=np.float64)
def read(name):
    a,rate=sf.read(root/name,always_2d=True)
    if rate!=s:
        f=Fraction(s,rate)
        a=resample_poly(a,f.numerator,f.denominator,axis=0)
    return a
def gain(db):
    return np.power(10.,db/20.)
def add(x,start,db,pan=0,room=.0):
    k=int(start*s)
    if x.ndim==1:x=x[:,None]
    x=x*gain(db)*np.sqrt([1-pan,1+pan])
    for lag,level in [(0,1),(.038,room),(.076,room*.41),(.128,room*.22)]:
        a=k+int(lag*s);m=min(len(x),n-a)
        if m>0:mix[a:a+m]+=x[:m,::(-1 if lag else 1)]*level
def noise(t,lo,hi):
    return sosfilt(butter(2,[lo,hi],btype='bandpass',fs=s,output='sos'),rng.normal(0,1,len(t)))
def take(family,index,rate=1):
    x=read('../foley/'+family+str(index)+'.wav').mean(1)
    return np.interp(np.arange(0,len(x),rate),np.arange(len(x)),x)
def hit(at,pan,pitch,db,rubber=True):
    i=int(at*247)
    if rubber:
        add(take('rubber',i%6,pitch/1210),at,db+2,pan,.17)
        add(take('snap',(i//3)%4,pitch/1270),at+.002,db-.7,pan,.14)
    else:
        add(take('bounce',i%6,pitch/1880),at,db+3,pan,.14)
def woosh(at,dur,db,direction):
    x=take('air',int(at*37)%4,.269/dur)
    pan=direction*np.linspace(-1,1,len(x))
    add(np.column_stack([x*np.sqrt(1-pan),x*np.sqrt(1+pan)]),at,db)
# Accents follow the edits, with a complete break under the waiting paw.
timeline=np.arange(n)/s
music=read('score/one-paw-yue2.wav')[:n]
assert len(music)==n
db=np.interp(timeline,[0,.14,4.82,5.65,impact-1.25,impact-.49,impact+.16,impact+.52,11.83,12.04,16.47,16.93,18.97,19.44,19.75,23.58,23.88,24.19,25.92,26.13,26.49],
             [-17,-4.7,-5.8,-9,-10,-60,-60,-8,-10,-17,-15,-19,-19,-4,-15,-16,-10,-16,-16,-6,-65])
mix+=music*gain(db)[:,None]
for i,(time,pan,kind) in enumerate(spec['hits']):
    hit(time,pan,1120+135*(i%3) if kind else 1870+85*(i%2),-12 if kind else -16,kind)
    if kind:woosh(time-.18,.24,-19,pan)
woosh(5.26,.42,-12,-1)
for j,(when,level) in enumerate([(5.49,-14),(5.78,-16),(5.97,-19),(6.08,-22)]):
    hit(when,-.77+j*.08,1770+j*73,level,False)
t=np.arange(int((impact-6.11)*s))/s;u=t/t[-1]
r=noise(t,370,3000)*(.5+.24*np.cos(2*np.pi*(38*t-2.7*t*t)))*np.minimum(t/.12,1)*(1-u*.83)
add(np.column_stack([r*(1-u*.55),r*(.21+u*.7)]),6.11,-21)
woosh(5.5+spec['plant']/24-.19,.22,-24,.4)
add(take('tick',2,.83),impact,-14,.24,.06)
add(take('mesh',1,1.07),impact+.018,-22,.24)
# A dry contact opens the eye. A second, quieter sweep follows the blink.
for k in [11.88,12.21]:
    t=np.arange(s//3)/s
    add((np.sin(2*np.pi*3120*t)+.55*np.sin(2*np.pi*4311*t))*np.exp(-t/.065),k,-33,.33)
woosh(11.32,.43,-18,.4)
woosh(19.12,.49,-12,.85)
t=np.arange(int(.66*s))/s
add(np.sin(2*np.pi*(52*t+4*(1-np.exp(-t*36))))*np.exp(-t/.155),19.48,-9)
hit(19.52,0,966,-12)
woosh(19.61,.78,-23,-.53)
woosh(23.13,.52,-17,.68)
hit(23.49,.07,1064,-18)
t=np.arange(int(1.82*s))/s
add(np.sin(2*np.pi*(46*t+2.3*(1-np.exp(-t*34))))*np.exp(-t/.38),23.48,-15)
for name,at in [('ilya-sigh-123',11.92),('ilya-show-123',17.06),('jepa-tag-812',19.74)]:
    a=read(name+'.wav').mean(1)
    a=sosfilt(butter(2,66,btype='highpass',fs=s,output='sos'),a)
    rms=np.sqrt(np.mean(a[np.abs(a)>.01]**2))
    x=.59*np.tanh(.245*a/rms)
    add(x,at,-1.3,0,.043)
mix=np.tanh(mix*.94)
mix*=gain(-1.6)/np.max(abs(mix))
sf.write(root/'master.wav',mix,s,subtype='PCM_24')
print('master',len(mix)/s,'peak',max(abs(mix).max(axis=0)))
