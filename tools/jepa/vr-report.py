"""Use paired differences and resample players, not overlapping frames."""
from pathlib import Path
import json
import numpy as np

root=Path('qa/vr-motion')
manifest=json.loads((root/'manifest.json').read_text())
m=np.fromfile(root/'meta.f32','<f4').reshape(-1,16)
taken=m[:,0]>=manifest['profileCount']-48
m=m[taken & (m[:,9]==1)]
players,cluster=np.unique(m[:,0],return_inverse=True)
assert len(players)==48
rng=np.random.default_rng(327)
indices=rng.integers(0,len(players),(5000,len(players)))
seeds=[1291,2047,3361]
out={'testShots':len(m),'testProfiles':len(players),'seeds':seeds,'lead':{}}
for k in (12,8,4,2):
    reads={}
    row={}
    for model in ('racket','noFree','supervised','full'):
        a=np.stack([np.load(root/f'{model}-{seed}-{k}.npy') for seed in seeds])
        assert a.shape==(len(seeds),len(m),4)
        mask=(a[:,:,0]>0)==(a[:,:,1]>0)
        reads[model]=mask.mean(0)
        row[model]={'correctPercent':float(mask.mean()*100),'mae':float(np.abs(a[:,:,3]).mean()),'perSeed':(100*mask.mean(1)).tolist()}
    # A profile contributes all of its repeated trials each time it is drawn.
    diffs={}
    for model in ('racket','noFree','supervised'):
        d=100*(reads['full']-reads[model])
        boot=np.bincount(cluster,d)[indices].sum(1)/np.bincount(cluster)[indices].sum(1)
        diffs[model]={'meanPp':float(d.mean()),'ci95':np.percentile(boot,[2.5,97.5]).tolist()}
    row['deltaFullMinus']=diffs
    row['styles']={}
    for idx,style in enumerate(('quiet','balance','deceptive','independent')):
        sel=m[:,3]==idx
        row['styles'][style]={'n':int(sel.sum()),**{name:float(x[sel].mean()*100) for name,x in reads.items()}}
    out['lead'][str(k)]=row
    print(round(1000*k/72,2),{model:round(100*a.mean(),3) for model,a in reads.items()})
    if k==8:print(diffs)
(root/'summary.json').write_text(json.dumps(out,indent=2)+'\n',encoding='utf-8')
