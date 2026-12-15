import numpy as np,soundfile as sf
from pathlib import Path
from scipy.signal import find_peaks, butter, sosfilt
folder=Path('art-source/foley')
for n in ['swipe','cloth','table','bat','board','drop','outdoor']:
 x,s=sf.read(folder/(n+'.wav'))
 x=sosfilt(butter(3,170,btype='highpass',fs=s,output='sos'),x)
 a=np.max(abs(x[:len(x)//48*48]).reshape(-1,48),axis=1)
 idx,_=find_peaks(a,distance=119,height=np.max(a)*.106)
 print(n,len(idx))
 lines=[]
 for i in idx:
  r=x[48*max(i-6,0):48*(i+78)]
  if len(r)<2400:continue
  f=np.abs(np.fft.rfft(r,n=4800))
  p=np.argmax(f[27:550])+27
  low=np.max(f[28:100])
  hiss=np.sqrt(np.mean(f[450:800]**2))
  y=np.mean(a[max(0,i-75):max(0,i-15)]) if i>20 else 0
  tail=np.mean(a[i+70:i+110])
  score=a[i]/(.0001+y+tail)
  lines.append([round(i/1000,3),round(a[i],3),p*10,int(np.average(np.arange(len(f)),weights=f**2))*10,round(low/f[p],2),round(hiss/f[p],3),int(score)])
 if n=='outdoor':lines=sorted(lines,key=lambda l:l[-1],reverse=True)[:37]
 print(*lines[:12],sep='\n')
