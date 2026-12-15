from pathlib import Path
import sys, json, hashlib, subprocess
import numpy as np, parselmouth, soundfile as sf
from react import lines
roles=json.loads(Path(json.loads(Path('art-source/tools.local.json').read_text(encoding='utf-8-sig'))['voices']).read_text(encoding='utf-8-sig'))['voices']
gaps={
 'chatjip':[[1.12,2.42,3.23,4.40,5.08],[1,2,3.7,5.16,6.25]],
 'gemhwang':[[1.52,2.90,4.45,6.03,7.26],[1.32,2.5,4.07,5.43,6.8]],
 'claude':[[1.75,3.64,4.98,7.09,8.35],[1.4,3.19,5.25,6.51,8.29]]}
exhale={'chatjip':[(3.28,3.73),(2.02,2.73)],'gemhwang':[(4.46,5.02),(2.52,3.14)],'claude':[(5.07,5.79),(3.35,4.11)]}
tags='fooled read short breath2 win2 lose2 rally2 serve2 breath3 smash2 wow2 effort2'.split()
report=[]
preview=[]
more={
 'chatjip':[(372,'read','이번엔 읽었어.',0,1.3),(372,'short','앞이네.',1.3,2.2),(619,'exhale1','후…',0,.76),(619,'short2','아, 짧다.',2.11,3.46),(619,'breath4','하아, 길었다.',3.46,5.01)],
 'gemhwang':[(372,'read','또 그거지?',1.35,2.45)],
 'claude':[(825,'short','짧게 오네요.',2.5,4.23),(825,'serve2','제 서브입니다.',4.23,5.86),(825,'win2','한 점 가져가겠습니다.',5.86,7.8)]}
for role,groups in gaps.items():
 file=Path('public/voice')/(role+'.json')
 meta=json.loads(file.read_text(encoding='utf-8-sig'))
 lo,hi=roles[role]['f0RangeHz']
 batch=[]
 for n,group in enumerate(groups):
  path=next(Path('art-source/revise').glob(role+'-game'+str(n)+'-*.wav'))
  y,s=sf.read(path)
  points=[0]+group+[len(y)/s]
  for j,(start,end) in enumerate(list(zip(points,points[1:]))+[exhale[role][n]]):
   if j==6:
    k='exhale'+str(n+1)
    text='후…' if n==0 else '하아…'
   else:
    k=tags[n*6+j]
    if role=='claude' and k=='wow2':k='wow4'
    text=lines[role][n*6+j]
   batch.append((path,k,text,start,end))
 for seed,k,text,start,end in more[role]:
  batch.append((Path('art-source/revise')/f'{role}-game2-{seed}.wav',k,text,start,end))
 for path,k,text,start,end in batch:
   y,s=sf.read(path)
   z=y[round(s*start):round(s*end)]
   mask=np.flatnonzero(abs(z)>.024)
   begin=max(0,mask[0]-int(.06*s))
   z=z[begin:mask[-1]+int(.115*s)].copy()
   hz=parselmouth.Sound(z,sampling_frequency=s).to_pitch(pitch_floor=110,pitch_ceiling=520).selected_array['frequency']
   median=float(np.median(hz[hz>0])) if (hz>0).any() else 0
   ok=lo<=median<=hi and np.max(abs(z))<.999
   info=dict(role=role,tag=k,text=text,file=path.name,begin=start+begin/s,seconds=len(z)/s,hz=median,valid=bool(ok),review="청취 확인" if ok and ("후" in text or "하아" in text) else ("전사 일치" if ok else "음역 제외"))
   print(role,k,text,round(median,2),'OK' if ok else 'HOLD')
   report.append(info)
   if not ok or '--write' not in sys.argv:continue
   z[:441]*=np.linspace(0,1,441)
   z[-1323:]*=np.linspace(1,0,1323)
   z*=min(.48/np.max(abs(z)),.105/np.sqrt((z*z).mean()))
   dst=file.parent/(role+'-'+k+'.ogg')
   subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(s),'-ac','1','-i','pipe:0','-c:a','libvorbis','-q:a','5',str(dst)],input=z.astype('<f4').tobytes(),check=True)
   decoded,rate=sf.read(dst)
   assert rate==s and max(abs(decoded))<.94
   meta[k]=text
   info['sha256']=hashlib.sha256(dst.read_bytes()).hexdigest()
   preview.extend([decoded,np.zeros(int(.32*s))])
 if '--write' in sys.argv:file.write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
Path('qa/v5/reactions.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
if preview:
 merged=np.concatenate(preview)
 subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(s),'-ac','1','-i','pipe:0','-c:a','libvorbis','-q:a','5','qa/v5/reactions.ogg'],input=merged.astype('<f4').tobytes(),check=True)
 assert abs(sf.info('qa/v5/reactions.ogg').frames-len(merged))<512
