import json
import sys
from pathlib import Path
sys.path.insert(0,json.loads(Path('art-source/tools.local.json').read_text(encoding='utf-8-sig'))['drama3'])
from drama3 import render
lines={
 'chatjip':['아, 속았다.','이번엔 읽었어.','짧네!','후우, 다시.','좋아!','아깝다.','끝까지 가자.','이건 어때?','하아, 길었다.','이번엔 내가 간다!','잘 막았어.','한 번 더!'],
 'gemhwang':['아, 속았어!','또 그거지?','어, 짧다!','후, 살았다!','좋았어!','아, 아까워!','아직 할 수 있어!','이번엔 어때?','하아, 힘들어!','간다!','어떻게 막았어?','한 번 더!'],
 'claude':['아, 속았네요.','이번엔 읽었습니다.','짧군요.','후, 다행이네요.','좋습니다.','아쉽네요.','끝까지 가시죠.','이번엔 어떠세요?','하아, 길었네요.','갑니다!','잘 막으셨어요.','한 번 더요!']}
for role,seed in [('chatjip',123),('gemhwang',123),('claude',496)] if __name__=='__main__' else []:
 for index in [0,1]:
  out=Path('art-source/revise')/f'{role}-game{index}-{seed}.wav'
  phrase=' … '.join(lines[role][index*6:index*6+6])
  print(role,index,flush=True)
  m=render(phrase,out,role=role,seed=seed,threads=9,tokens=470)
  print(m['status'],m['elapsed'],m['seconds'],flush=True)
