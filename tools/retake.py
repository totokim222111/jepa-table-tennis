import json,sys
from pathlib import Path
sys.path.insert(0,json.loads(Path('art-source/tools.local.json').read_text(encoding='utf-8-sig'))['drama3'])
from drama3 import render
for key,lines in json.loads(Path('art-source/lines.json').read_text(encoding='utf-8-sig')).items():
 for role,text in zip(['chatjip','gemhwang','claude'],lines):
  name=role+'-'+key
  seed=int(sys.argv[1]) if len(sys.argv)>1 else 123
  if len(sys.argv)>2 and name not in sys.argv[2:]:continue
  try:
   m=render(text,'art-source/%s-%s.wav'%(name,seed),role=role,seed=seed,style='low, calm' if role=='claude' else 'restrained' if role=='chatjip' else 'cheerful')
   print(name,m['status'],m['elapsed'],m['seconds'],flush=True)
  except Exception as e: print(name,str(e),flush=True)
