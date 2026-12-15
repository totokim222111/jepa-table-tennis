"""CC0 recordings. Slice, trim attacks, band-limit and level-match for gapless playback."""
from pathlib import Path
import json
import numpy as np
import soundfile as sf
from scipy.signal import butter,sosfilt
import subprocess
src=Path('art-source/foley')
s=48000
files={p.stem:sf.read(p)[0] for p in src.glob('*.wav') if p.stem!='rally-bank'}
# Time of peak, not the start of the sample. Isolated transients only.
groups={
 'rubber':[('bat',.013),('outdoor',33.484),('outdoor',45.05),('outdoor',98.111),('outdoor',159.205),('outdoor',61.694)],
 'snap':[('outdoor',23.288),('outdoor',86.997),('outdoor',129.852),('outdoor',82.603)],
 'tick':[('outdoor',59.229),('outdoor',67.743),('outdoor',146.249),('outdoor',134.181)],
 'bounce':[('table',.402),('table',.741),('table',1.055),('table',1.347),('table',1.619),('board',.002)],
 'wood':[('drop',.396),('drop',.89),('drop',1.334),('drop',1.737),('drop',2.102)],
 'mesh':[('cloth',1.419),('cloth',3.942),('cloth',6.004)],
 'air':[('swipe',2.11),('swipe',11.338),('swipe',14.341),('swipe',16.629)]
}
data=[];index={};pos=0
for key,samples in groups.items():
 index[key]=[]
 for name,t in samples:
  wide=key=='air'
  length=.195 if wide else .105 if key=='mesh' else .112 if name=='outdoor' else .134
  pre=.074 if wide else .021 if key=='mesh' else .013
  a=files[name][max(0,round((t-pre)*s)):round((t+length)*s)]
  lo,hi=(210,8000) if wide else (350,9000) if key=='mesh' else (1000,11400) if key=='tick' else (185,12700)
  a=sosfilt(butter(2,[lo,hi],fs=s,btype='bandpass',output='sos'),a)
  if not wide:
   at=np.where(np.abs(a)>.105*np.max(abs(a)))[0][0]
   a=a[max(0,at-29):]
  a*=np.minimum(1,np.arange(len(a))/(s*(.019 if wide else .0004)))
  a*=np.minimum(1,np.arange(len(a))[::-1]/(s*(.078 if wide else .04)))**2
  # Preserve transient headroom across quiet and loud takes.
  a*=min(.83/max(abs(a)),.156/np.sqrt(np.mean(a[:1800]**2)))
  pad=round(s*.03)
  index[key].append([pos/s,len(a)/s])
  data.extend([a,np.zeros(pad)]);pos+=len(a)+pad
  if key in ['rubber','bounce','snap','mesh','air','tick']:
   sf.write(src/(key+str(len(index[key])-1)+'.wav'),a,s,subtype='PCM_24')
track=src/'rally-bank.wav'
sf.write(track,np.concatenate(data),s,subtype='PCM_24')
Path('src/foley.json').write_text(json.dumps(index,indent=1))
subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(track),'-c:a','libvorbis','-q:a','7','public/foley.ogg'],check=True)
print({k:len(v) for k,v in index.items()},pos/s,Path('public/foley.ogg').stat().st_size)
