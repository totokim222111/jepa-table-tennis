import json,sys,os
from pathlib import Path
import soundfile as sf,numpy as np
from scipy.signal import find_peaks
import parselmouth as pm
os.environ['HF_HUB_OFFLINE']='1'
model=None
report={}
for p in sorted(Path('art-source').glob('*.wav')):
 if 'partial' in p.name:continue
 m=json.loads(p.with_suffix('.drama3.json').read_text(encoding='utf8'))
 if m['status']!='rendered':continue
 x,s=sf.read(p)
 hz=[]
 for i in range(0,len(x)-2048,512):
  a=x[i:i+2048]
  if np.std(a)<0.015:continue
  corr=np.correlate(a,a,mode='full')[2047:]
  peaks=find_peaks(corr,height=.40*corr[0])[0]
  peaks=peaks[(peaks>s/490)&(peaks<s/120)]
  if len(peaks):hz.append(s/peaks[0])
 hz=pm.Sound(str(p)).to_pitch(pitch_floor=110,pitch_ceiling=520).selected_array['frequency']; hz=list(hz[hz>0]); t=''
 r=[m['request']['text'],t,round(np.median(hz)) if hz else 0,round(max(abs(x)),3),round(len(x)/s,2)]
 report[p.stem]=r
 print(p.stem,*r,flush=True)
Path('qa/pitch.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
