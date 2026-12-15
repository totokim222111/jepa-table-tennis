from pathlib import Path
import os,json
import soundfile as sf,numpy as np,parselmouth
from faster_whisper import WhisperModel
os.environ["HF_HUB_OFFLINE"]="1"
model=WhisperModel(str(next(Path.home().glob('.cache/huggingface/hub/*whisper-large*/snapshots/*'))),device='cpu',compute_type='int8',cpu_threads=5,local_files_only=True)
audit={}
for p in Path('art-source/intro').glob('*.wav'):
 if not p.with_suffix('.drama3.json').is_file():continue
 v,s=sf.read(p)
 m=json.loads(p.with_suffix('.drama3.json').read_bytes())
 hz=parselmouth.Sound(str(p)).to_pitch(pitch_floor=62,pitch_ceiling=450).selected_array['frequency']
 t=' '.join(i.text for i in model.transcribe(str(p),language='ko',beam_size=4,temperature=0.0,condition_on_previous_text=False)[0])
 audit[p.stem]=[m["request"]["text"],t,np.median(hz[hz>0]),len(v)/s,np.max(abs(v))]
 print(p.stem,audit[p.stem])
Path("qa/v5/voice.json").write_text(json.dumps(audit,ensure_ascii=False,indent=2),encoding='utf8')
