"""Combine three I2V shots and the locally rendered WebGL finale.
The rolling ball and its cast shadow are a vector overlay, timed to the cat.
Coordinates for the paw are in native 768 x 432 pixels, time is in 24 fps frames.
"""
import subprocess as sp, json, math, os
from pathlib import Path
root=Path('art-source/intro')
spec=json.loads((root/'edit.json').read_text(encoding='utf-8-sig'))
movie=Path('public/opening.mp4')
W,H=1280,720
rate=24
total=636
def tc(v):
    c=round(100*v)
    return '0:%02d:%02d.%02d'%(c//6000,c//100%60,c%100)
text=['''[Script Info]
ScriptType: v4.00+
PlayResX: 1280
PlayResY: 720
WrapStyle: 2
ScaledBorderAndShadow: yes
YCbCr Matrix: TV.709

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Talk,Malgun Gothic,48,&H00F3FCFF,&H00000000,&H00110804,&H990D0500,-1,0,0,0,100,100,0,0,1,3.0,2,2,30,30,44,1

Style: Ink,Arial,40,&H00FFFFFF,&H00000000,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text''']
def emit(t,u,s,style='Ink',layer=0):
    text.append(f'Dialogue: {layer},{tc(t)},{tc(u)},{style},,0,0,0,,{s}')
def ellipse(t,u,x,y,a,b,rgb,alpha=0,blur=0,layer=0):
    # Cubic Bezier ellipse, authored on a quarter-pixel grid.
    a,b=round(a*4),round(b*4)
    m,k=round(.552285*a),round(.552285*b)
    color=rgb[4:]+rgb[2:4]+rgb[:2]
    path=f'm {2*a} {b} b {2*a} {b+k} {a+m} {2*b} {a} {2*b} {a-m} {2*b} 0 {b+k} 0 {b} 0 {b-k} {a-m} 0 {a} 0 {a+m} 0 {2*a} {b-k} {2*a} {b}'
    emit(t,u,'{'+rf'\an7\pos({x-a/4:.2f},{y-b/4:.2f})\blur{blur}\1c&H{color}&\1a&H{alpha:02X}&\p3'+'}'+path,layer=layer)
def caption(t,u,line):
    emit(t,u,r'{\fad(65,90)}'+line,'Talk',12)
# The ball arrives only after the paw has been motionless for a beat.
stop=spec['stop']
assert stop-spec['plant']>=10
for frame in range(144):
    t=5.5+frame/rate;u=t+1/rate
    p=min(1,max(0,(frame-4)/(stop-4)))
    pos=1.39*p-.39*p*p
    after=max(0,frame-stop)
    recoil=min(1,after/4)
    drift=0.
    for f,dx in spec.get('drift',[]):
        if frame>=f:drift=dx
    x=(-32+(spec['x']+32)*pos-3.4*recoil+drift)*W/768
    y=(spec['y']+16*(1-pos))*W/768
    r=21.5-1.2*pos
    ellipse(t,u,x+8,y+1,24,4.3,'44251d',109,3.4)
    ellipse(t,u,x,y+1,11,2,'39211d',37,1,1)
    ellipse(t,u,x+1,y+11,r*.94,9,'ffdeb0',186,5,1)
    ellipse(t,u,x,y-r,r,r,'866655',0,0,2)
    ellipse(t,u,x-.4,y-r-.35,r-.9,r-.8,'d6bfad',0,0,3)
    ellipse(t,u,x-1.5,y-r-2,r-2,r-2.4,'fff5e5',0,1.6,4)
    ellipse(t,u,x-4,y-r-6,6.5,4.8,'ffffff',15,2,5)
    angle=x/r
    if math.cos(angle)>.2:
        ellipse(t,u,x+math.sin(angle)*9,y-r+3,max(.4,math.cos(angle)*2.8),1.1,'a57553',45,.25,6)
caption(13.02,16.83,'고양이만도 못한 지능의 LLM이 탁구라니…')
caption(17.04,19.42,'지능이 무엇인지 알려드리지요.')
(root/'opening.ass').write_text('\n'.join(text)+'\n',encoding='utf-8-sig')
# The iris shader and title animation are baked into the last shot.
args=['ffmpeg','-loglevel','error','-y','-filter_complex_threads','3']
filters=[]
for i,(key,count) in enumerate([('rally',132),('paw',144),('scowl',192),('iris',168)]):
    source=root/(key+'.mp4')
    assert source.is_file()
    args+=['-i',str(source)]
    metadata=json.loads(sp.check_output(['ffprobe','-loglevel','error','-show_streams','-of','json',str(source)]))
    stream=next(v for v in metadata['streams'] if v['codec_type']=='video')
    d=float(stream['duration'])
    first,until=spec.get(key,[0,d])
    until=min(until,d)
    effect=spec.get(key+'Filter','')
    if key=='scowl':effect='fade=in:st=0:d=0.08,fade=out:st=7.87:d=0.12'
    if effect:effect=','+effect
    filters.append(f'[{i}:v]trim=start={first}:end={until},setpts=(PTS-STARTPTS)*{count/24/(until-first)},fps=24,tpad=stop_mode=clone:stop_duration=0.2,trim=end_frame={count},scale=1280:720:flags=lanczos,setsar=1,format=yuv420p{effect}[v{i}]')
args+=['-i',str(root/'master.wav')]
filters.append("[v0][v1][v2][v3]concat=n=4:v=1:a=0,ass=art-source/intro/opening.ass,fade=in:st=0:d=0.13,fade=out:st=26.28:d=0.21[out]")
args+=['-filter_complex',';'.join(filters),'-map','[out]','-map','4:a','-c:v','libx264','-threads','4','-crf','16','-maxrate','5900k','-bufsize','10M','-preset','medium','-profile:v','high','-level','4.0','-pix_fmt','yuv420p','-g','48','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','aac','-b:a','192k','-ar','48000','-movflags','+faststart','-metadata','title=JEPA Table Tennis | One Paw Ahead',str(movie)]
sp.run(args,check=True)
print(movie,movie.stat().st_size)
assert movie.stat().st_size<24*1024*1024
