import json
from pathlib import Path
import sys
sys.path.insert(0,json.loads(Path('art-source/tools.local.json').read_text(encoding='utf-8-sig'))['drama3'])
from drama3 import render
for key,script in [
 ('start','먼저 시작하겠습니다.'),
 ('win','한 점 더.'),
 ('serve','제 차례군요.'),
 ('smash','지금입니다.'),
 ('breath','후, 쉽지 않군요.'),
 ('taunt','방심하셨군요.'),
 ('match','좋은 경기였습니다.'),
 ('wow','역시, 잘하시네요.')]:
 try:
  m=render(script,'art-source/claude-'+key+'-496.wav',role='claude',seed=496,style='low voice',threads=6)
  print(key,m['status'],flush=True)
 except Exception as e:print(e,flush=True)
