from pathlib import Path
import requests,hashlib,concurrent.futures,subprocess as sp
folder=Path('art-source/foley')
links={
 'swipe.mp3':'https://cdn.freesound.org/previews/802/802470_5287430-hq.mp3',
 'cloth.mp3':'https://cdn.freesound.org/previews/844/844390_12265799-hq.mp3',
 'table.mp3':'https://cdn.freesound.org/previews/628/628637_9129912-hq.mp3',
 'bat.ogg':'https://opengameart.org/sites/default/files/pingpongbat.ogg',
 'board.ogg':'https://opengameart.org/sites/default/files/pingpongboard_0.ogg',
 'drop.mp3':'https://cdn.freesound.org/previews/414/414460_1738686-hq.mp3',
 'outdoor.mp3':'https://cdn.freesound.org/previews/555/555202_2120176-hq.mp3'
}
def fetch(item):
 n,u=item
 out=folder/n
 if not out.is_file():
  r=requests.get(u,timeout=30)
  r.raise_for_status()
  out.write_bytes(r.content)
 print(n,len(out.read_bytes()),hashlib.sha256(out.read_bytes()).hexdigest())
with concurrent.futures.ThreadPoolExecutor(4) as pool:list(pool.map(fetch,links.items()))
for n in links:
 out=folder/n
 sp.run(['ffmpeg','-loglevel','error','-y','-i',str(out),'-ar','48000','-ac','1',str(out.with_suffix('.wav'))],check=True)
