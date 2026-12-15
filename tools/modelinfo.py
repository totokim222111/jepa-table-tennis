from pathlib import Path
import json,struct
sources=json.loads(Path('art-source/paths.json').read_text(encoding='utf-8-sig'))
for key,path in sources.items():
 b=Path(path).read_bytes()
 d=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]])
 print(key,len(d['meshes']),len(d['materials']),len(d.get('images',[])),sum(d['accessors'][p['indices']]['count']//3 for m in d['meshes'] for p in m['primitives']), d.get('extensionsUsed'))
 print(' '.join(n.get('name','') for n in d['nodes'] if 'mesh' not in n)[:660])
 print(' '.join(n.get('name','') for n in d['nodes'] if 'mesh' in n)[:700])
 print(' '.join(n.get('name','') for n in d['materials'])[:470])
 print(next((n.get('extras',{}).get('targetNames',[])[:35] for n in d['meshes'] if n.get('extras',{}).get('targetNames')),None))
