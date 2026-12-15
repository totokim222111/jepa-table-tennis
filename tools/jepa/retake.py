from react import render, Path
takes=[
 ('chatjip',372,'이번엔 읽었어. … 앞이네. … 후, 따라잡았다. … 한 번 더.'),
 ('gemhwang',372,'이번엔 안 속아. … 또 그거지? … 후, 한 점 남았다.'),
 ('claude',372,'후, 위험했네요. … 앞이군요. … 좋습니다. … 이번엔 어떠세요?'),
 ('chatjip',619,'후우. … 이제 알겠어. … 아, 짧다. … 하아, 길었다.'),
 ('claude',619,'후우. … 들어가죠. … 하아, 제법이네요. … 한 번 더요.'),
 ('claude',825,'후, 잘 버텼습니다. … 짧게 오네요. … 제 서브입니다. … 한 점 가져가겠습니다.')]
for role,seed,text in takes:
 out=Path('art-source/revise')/f'{role}-game2-{seed}.wav'
 print(role,seed,flush=True)
 res=render(text,out,role=role,seed=seed,threads=9,tokens=400 if seed==825 else 370)
 print(res["status"],res["seconds"],flush=True)
