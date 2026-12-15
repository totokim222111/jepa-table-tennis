"""Cut audited Drama 3 sequences into level-matched per-event Ogg clips."""
from pathlib import Path
import hashlib,json,re,sys
import numpy as np, parselmouth as pm, soundfile as sf
root=Path('art-source/v7')
registry=json.loads(Path(json.loads(Path('art-source/tools.local.json').read_bytes())['voices']).read_bytes())['voices']
clean=lambda t:re.sub('[^가-힣]','',t)
out=Path('public/voice')
log=[]
for role in ['chatjip','gemhwang','claude']:
 path=out/(role+'.json')
 clips={k:v for k,v in json.loads(path.read_bytes()).items() if not k.startswith('say')}
 seen={clean(v) for v in clips.values()}
 lo,hi=registry[role]['f0RangeHz']
 for audio in sorted(root.glob(role+'-*.wav')):
  if 'partial' in audio.name:continue
  sheet=Path('qa/v7',audio.stem+'.json')
  if not sheet.exists():continue
  data=json.loads(sheet.read_bytes())
  meta=json.loads(audio.with_suffix('.drama3.json').read_bytes())
  if meta['status']!='rendered':continue
  assert hashlib.sha256(audio.read_bytes()).hexdigest()==meta['sha256']
  x,s=sf.read(audio)
  seq=meta['request']['text'].split(' … ')
  words=data['words']
  limits=[0]
  for i,line in enumerate(seq[:-1]):
   full=clean(''.join(seq[:i+1]))
   text=''
   for j,(_,t,w) in enumerate(words[:-1]):
    text+=clean(w)
    if len(text)>=len(full):
     at=(t+words[j+1][0])/2
     gaps=[(abs(g-at)-min(size,25)*.004,g) for size,g in data['gaps'] if abs(g-at)<.26]
     limits.append(min(gaps)[1] if gaps else data['report'][i]['end'])
     break
  if len(limits)!=len(seq) or any(b-a<.22 for a,b in zip(limits,limits[1:])):
   limits=[row['start'] for row in data['report']]
  limits.append(len(x)/s)
  for i,(start,end) in enumerate(zip(limits,limits[1:])):
   line=seq[i]
   t=' '.join(w for a,b,w in words if start<=(a+b)/2<end)
   z=x[round(s*start):round(s*end)]
   if len(z)<s*.12:continue
   f=pm.Sound(z,sampling_frequency=s).to_pitch(pitch_floor=110,pitch_ceiling=520).selected_array['frequency']
   pitch=float(np.median(f[f>0])) if np.any(f>0) else 0
   if clean(line)!=clean(t) or not lo<=pitch<=hi or clean(line) in seen or max(abs(z))>=.99:
    if '--all' in sys.argv:print('skip',role,line,t,round(pitch))
    continue
   active=np.flatnonzero(abs(z)>.018)
   lead=max(0,active[0]-int(.065*s))
   z=z[lead:active[-1]+int(.105*s)].copy()
   z[:441]*=np.linspace(0,1,441)
   z[-1323:]*=np.linspace(1,0,1323)
   z*=min(.48/np.max(abs(z)),.105/np.sqrt((z*z).mean()))
   key='say'+audio.stem.split('-')[1]+audio.stem.split('-')[2]+str(i)
   dst=out/(role+'-'+key+'.ogg')
   if '--write' in sys.argv:
    sf.write(dst,z,s,format='OGG',subtype='VORBIS')
    decoded,sr=sf.read(dst)
    assert sr==s and max(abs(decoded))<.94
    log.append(dict(role=role,key=key,subtitle=line,transcript=t,start=start+lead/s,seconds=len(z)/s,hz=round(pitch,2),sha256=hashlib.sha256(dst.read_bytes()).hexdigest()))
   clips[key]=line;seen.add(clean(line))
   print(role,key,line,round(pitch,1))
 if '--write' in sys.argv:path.write_text(json.dumps(clips,ensure_ascii=False,indent=2)+'\n',encoding='utf8',newline='\n')
if '--write' in sys.argv:Path('qa/v7/voice.json').write_text(json.dumps(log,ensure_ascii=False,indent=2)+'\n',encoding='utf8',newline='\n')
