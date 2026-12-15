from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import requests,json,hashlib,sys,re
base=sys.argv[1] if len(sys.argv)>1 else 'https://spin-shift-vr.pages.dev/'
files=[p for p in Path('dist').rglob('*') if p.is_file() and p.name!='_headers']
def verify(p):
 url=base+(p.relative_to('dist').as_posix() if p.name!='index.html' else '')
 response=requests.get(url,timeout=25)
 data=p.read_bytes()
 return {'file':p.relative_to('dist').as_posix(),'status':response.status_code,'match':response.content==data,'size':len(data)}
with ThreadPoolExecutor(6) as pool:
 checks=list(pool.map(verify,files))
Path('qa/published.json').write_text(json.dumps(checks,indent=2),encoding='utf-8',newline='\n')
bad=[r for r in checks if r['status']!=200 or not r['match']]
print(len(files),'assets checked',len(bad),'errors',bad[:5])
if bad:sys.exit(1)
