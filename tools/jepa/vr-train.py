"""Offline paired controls for 72 Hz VR strokes. Run from repository root."""
import base64
import json
import sys
from copy import deepcopy
from pathlib import Path

import numpy as np
import torch
from torch import nn
from torch.nn import functional as F

torch.set_num_threads(4)
root = Path('qa/vr-motion')
meta = json.loads((root/'manifest.json').read_text())
n = meta['total']
assert meta['profileCount'] >= 96 and meta['T'] == 22
x = torch.from_numpy(np.fromfile(root/'raw.f32', '<f4').reshape(n, 35, 36))
m = torch.from_numpy(np.fromfile(root/'meta.f32', '<f4').reshape(n, 16))
x[:, :, ::3] *= m[:, 2, None, None]
first = (meta['profileCount']-48)*meta['attempts']
assert torch.isfinite(x).all() and m[first-1,0] < m[first,0]
train = torch.arange(first)
test = torch.arange(first,n)[m[first:,9]==1]
# The existing footwork policy estimates urgency from flight time and depth.
# Score both signs, including uncertain / medium balls near the decision line.
pressure = ((.435-m[:,10])*4+(m[:,11]-.8)*1.45).clamp(-1,1)
target = torch.stack([pressure, (m[:,13].clamp(0,16)-6)/5], 1)
offset = x[:first].mean((0,1))
scale = x[:first].std((0,1)).clamp_min(.075).reciprocal()
gain = (x[:first,2:]-x[:first,:-2]).std((0,1)).clamp_min(.024).reciprocal()
times = torch.arange(-10,1,2)
def window(ids, end):
    obs=x[ids[:,None], end[:,None]+times]
    return torch.cat([(obs[:,-1]-offset)*scale, (obs.diff(dim=1)*gain).flatten(1)],1).clamp(-4,4)

def block(n,w):
    return nn.Sequential(nn.Linear(n,w),nn.ReLU(),nn.Linear(w,32),nn.LayerNorm(32,elementwise_affine=False))

def pack(data):
    return base64.b64encode(data.detach().numpy().astype('<f4').tobytes()).decode()

def run(name, cols, jepa, seed):
    torch.manual_seed(seed)
    encoder=block(216,64)
    teacher=deepcopy(encoder).requires_grad_(False)
    predictor=block(32,48)
    head=nn.Sequential(nn.Linear(32,24),nn.ReLU(),nn.Linear(24,3))
    model=nn.Sequential(encoder,predictor,head)
    mask=(torch.arange(216)%36<cols).float()
    opt=torch.optim.AdamW(model.parameters(),lr=.002)
    epochs=28
    sched=torch.optim.lr_scheduler.CosineAnnealingLR(opt,epochs,eta_min=.00017)
    for epoch in range(epochs):
        for ids in train[torch.randperm(first)].split(512):
            end=22-torch.randint(1,13,ids.shape)
            past=window(ids,end)
            enc=encoder((past+.027*torch.randn_like(past))*mask)
            pred=predictor(enc)
            forecast,velocity,raw=head(pred).unbind(-1)
            error=(forecast-target[ids,0]).abs()
            # A distinct fore/aft uncertainty, independent of lateral error.
            sigma=.045+F.softplus(raw)
            score=error.square()+.35*(velocity-target[ids,1]).abs()+.14*(error.detach()/sigma+sigma.log())
            valid=m[ids,9]
            loss=(score*valid).sum()/valid.sum().clamp_min(1)
            if jepa:
                with torch.no_grad():
                    future=teacher(window(ids,end+12)*mask)
                loss=loss+.13*F.mse_loss(pred,future)+.08*F.relu(.72-enc.std(0)).mean()
            opt.zero_grad(set_to_none=True)
            loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(),1.)
            opt.step()
            if jepa:
                with torch.no_grad():
                    for t,w in zip(teacher.parameters(),encoder.parameters()):
                        t.lerp_(w,.015)
        sched.step()
    summary={}
    with torch.no_grad():
        for lead in (12,8,4,2):
            features=window(test,torch.full_like(test,22-lead))
            p,v,s=model(features*mask).unbind(-1)
            est=p.clamp(-1,1)
            truth=pressure[test]
            per=torch.stack([truth,est,s,est-truth],1)
            np.save(root/f'{name}-{seed}-{lead}.npy',per.numpy())
            result=dict(mae=float((est-truth).abs().mean()),sign=float(((est>0)==(truth>0)).float().mean()),
                        speedMAE=float(5*(v-target[test,1]).abs().mean()))
            summary[lead]=result
            if lead==8 and name=='full' and seed==1291:
                checks=[]
                for i in [0,1,2]:
                    checks.append(dict(raw=x[test[i],14+times].flatten().tolist(),
                                     pressure=float(est[i]),sigma=float(.045+F.softplus(s[i])),speed=float(v[i]*5+6)))
                (root/'vectors.json').write_text(json.dumps(checks))
    layers=[dict(n=l.out_features,w=pack(l.weight),b=pack(l.bias)) for l in model.modules() if isinstance(l,nn.Linear)]
    weights=dict(offset=offset.tolist(),scale=scale.tolist(),gain=gain.tolist(),layers=layers)
    (root/f'{name}-{seed}.json').write_text(json.dumps(weights,separators=(',',':')))
    print(name,seed,len(test),summary[8],flush=True)
    (root/f'{name}-{seed}-metrics.json').write_text(json.dumps(summary,indent=2))

for seed in [int(i) for i in sys.argv[1:]] or [1291]:
    for name,cols,jepa in [('full',36,True),('supervised',36,False),('racket',9,True),('noFree',27,True)]:
        run(name,cols,jepa,seed)
