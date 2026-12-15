import json,os,time,sys,re
from pathlib import Path
import soundfile as sf,parselmouth as pm,numpy as np
from faster_whisper import WhisperModel
os.environ['HF_HUB_OFFLINE']='1'
registry=json.loads(Path(json.loads(Path('art-source/tools.local.json').read_text(encoding='utf-8-sig'))['voices']).read_bytes())['voices']
model=WhisperModel(str(next(Path.home().glob('.cache/huggingface/hub/*whisper-large*/snapshots/*'))),device='cpu',compute_type='int8',cpu_threads=6,local_files_only=True)
report=json.loads(Path('qa/voice.json').read_bytes())
audit={}
valid={}
while True:
 for p in sorted(Path('art-source').glob('*.wav')):
  if 'partial' in p.name or p.stem in audit:continue
  m=json.loads(p.with_suffix('.drama3.json').read_bytes())
  if m['status']!='rendered':continue
  x,s=sf.read(p)
  role,tag,seed=p.stem.split('-')
  low,high=registry[role]['f0RangeHz']
  hz=pm.Sound(str(p)).to_pitch(pitch_floor=110,pitch_ceiling=520).selected_array['frequency']
  pitch=float(np.median(hz[hz>0]))
  ok=low<=pitch<=high and np.max(abs(x))<.99
  if ok and not p.stem in report:
   t=''.join(a.text for a in model.transcribe(str(p),language='ko',beam_size=1,max_new_tokens=30,temperature=0.0,condition_on_previous_text=False)[0])
   report[p.stem]=[m['request']['text'],t,pitch,float(max(abs(x))),len(x)/s]
   Path('qa/voice.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
  if ok:
   print(p.stem,round(pitch,1),report[p.stem][:2],flush=True)
   valid[p.stem]=report[p.stem][:2]
  audit[p.stem]=[pitch,bool(ok)]
  Path('qa/voice-pitch.json').write_text(json.dumps(audit,indent=2),encoding='utf8')
  Path('qa/approved-range.json').write_text(json.dumps(valid,ensure_ascii=False,indent=2),encoding='utf8')
 if len(sys.argv)<2 or (Path('art-source/claude-wow-496.wav').exists() and Path('art-source/claude-match-372.wav').exists()):break
 time.sleep(5)
