import json
from pathlib import Path
import sys
sys.path.insert(0,json.loads(Path('art-source/tools.local.json').read_text(encoding='utf-8-sig'))['drama3'])
from drama3 import render
lines={
 'claude-start':'반갑습니다. 제가 먼저 넣겠습니다.',
 'claude-breath':'후우, 잠시 숨 좀 고르겠습니다.',
 'claude-win':'이번엔 제 점수입니다.',
 'claude-smash':'빈틈입니다.',
 'claude-taunt':'설마, 벌써 지치신 건 아니겠죠.',
 'chatjip-smash':'여기다.',
 'chatjip-effort':'흠.',
 'claude-effort':'흠.',
 'claude-wow':'정말 예리한 각도였어요.',
 'claude-rally':'아직 안 끝났습니다.',
 'claude-match':'즐거웠습니다. 다음에 또 만나요.'
}
for name,line in lines.items():
 try:
  m=render(line,'art-source/'+name+'-372.wav',role=name.split('-')[0],seed=372,style='calm',threads=5)
  print(name,m['status'],m['elapsed'],m['seconds'],flush=True)
 except Exception as e:print(e,flush=True)
