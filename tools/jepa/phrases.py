from pathlib import Path
import os, json, sys
import numpy as np, parselmouth, soundfile as sf
from faster_whisper import WhisperModel
os.environ["HF_HUB_OFFLINE"]="1"
model=WhisperModel(str(next(Path.home().glob('.cache/huggingface/hub/*whisper-large*/snapshots/*'))),device='cpu',compute_type='int8',cpu_threads=4,local_files_only=True)
for p in Path('art-source/revise').glob('*-game*.wav'):
 out=Path('qa/v5')/(p.stem+'.words.json')
 if out.exists(): continue
 y,s=sf.read(p)
 hop=s//100
 d=np.sqrt((y[:len(y)//hop*hop].reshape(-1,hop)**2).mean(axis=1))
 quiet=np.r_[0,d<.008,0].astype(int)
 gaps=[(round(a*.01,2),round(b*.01,2)) for a,b in zip(*[np.flatnonzero(np.diff(quiet)==v) for v in [1,-1]]) if b-a>=5]
 words=[(w.start,w.end,w.word) for z in model.transcribe(str(p),word_timestamps=True,language='ko',beam_size=4,temperature=0.0,condition_on_previous_text=False)[0] for w in z.words]
 print(p.stem,round(len(y)/s,2),round(max(abs(y)),3),gaps,words,flush=True)
 out.write_text(json.dumps(dict(words=words,gaps=gaps),ensure_ascii=False),encoding='utf-8')
