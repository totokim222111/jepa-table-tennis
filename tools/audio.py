from pathlib import Path
import json, numpy as np, soundfile as sf
from scipy.signal import resample_poly
check=json.loads(Path('qa/approved-range.json').read_bytes())
out=Path('public/voice');out.mkdir(exist_ok=True)
stats={}
samples=[]
for role in ['chatjip','gemhwang','claude']:
 meta={}
 for stem,(text,transcript) in check.items():
  name,k,seed=stem.split('-')
  if name!=role:continue
  if k in meta:k+='3' if k+'2' in meta else '2'
  path=Path('art-source/'+stem+'.wav')
  x,s=sf.read(path)
  i=np.flatnonzero(np.abs(x)>.012)
  x=x[max(0,i[0]-int(.065*s)):i[-1]+int(.14*s)]
  y=resample_poly(x,32000,s)
  y=y*min(.48/max(abs(y)),.083/max(np.std(y),.001))
  sf.write(out/(name+'-'+k+'.ogg'),y,32000,subtype='VORBIS')
  meta[k]=text
  stats[stem]={'file':name+'-'+k+'.ogg','peak':max(abs(y)),'sec':len(y)/32000}
  samples.extend([y,np.zeros(7900)])
 (out/(role+'.json')).write_text(json.dumps(meta,ensure_ascii=False),encoding='utf8')
 print(role,meta)
sf.write('qa/voices.wav',np.concatenate(samples),32000)
import subprocess
subprocess.run(['ffmpeg','-loglevel','error','-y','-i','qa/voices.wav','-c:a','libvorbis','-q:a','5','qa/voices.ogg'],check=True)
Path('qa/audio-report.json').write_text(json.dumps(stats,ensure_ascii=False,indent=2))
print(len(stats))
