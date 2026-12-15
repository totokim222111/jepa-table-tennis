"""Offline temporal JEPA for racket anticipation. Python 3.11, torch 2.6 CPU."""
import sys
import base64
from copy import deepcopy
import json
from pathlib import Path
import numpy as np
import torch
from torch import nn
from torch.nn import functional as F

torch.set_num_threads(4)
torch.manual_seed(1291)
root = Path('qa/v5')
rows = torch.from_numpy(np.fromfile(root/'swings.f32','<f4').reshape(-1,320))
assert len(rows) == 30000
split = 25500
extra = '--feeds' in sys.argv
if extra:
    added = torch.from_numpy(np.fromfile(root/'feeds.f32','<f4').reshape(-1,320))
    assert len(added)==16000
    rows=torch.cat((rows[:split],added[:13600],rows[split:],added[13600:]))
    split+=13600
seq = rows[:,5:].reshape(-1,35,9)
# Fixed physical scales preserve time differences. Both encoders use the same mapping.
offset = torch.tensor([0,1,1.5,0,0,-1,0,1,1.2])
scale = torch.tensor([2.5,4,2.8,4,5,4,2.5,4,2])
gain = torch.tensor([15,15,12,16,15,10,18,12,6])
def pair(indices, lead):
    end = 22-lead
    t = end[:,None] + torch.arange(-10,1,2)
    def window(t):
        obs = seq[indices[:,None],t]
        return torch.cat([(obs[:,-1]-offset)*scale,(obs.diff(dim=1)*gain).flatten(1)],1)
    return window(t), window(t+12), rows[indices]

def block(n,h):
    return nn.Sequential(nn.Linear(n,h),nn.ReLU(),nn.Linear(h,32),
                         nn.LayerNorm(32,elementwise_affine=False))
encoder = block(54,64)
target = deepcopy(encoder).requires_grad_(False)
predictor = block(32,48)
# Only the predicted embedding reaches the readout. Second output estimates uncertainty.
head = nn.Sequential(nn.Linear(32,24),nn.ReLU(),nn.Linear(24,4))
params = list(nn.Sequential(encoder,predictor,head).parameters())
opt = torch.optim.AdamW(params,lr=.002)
epochs = 64
sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt,epochs,eta_min=.00016)
for epoch in range(epochs):
    for ids in torch.randperm(split).split(384):
        x,y,dest = pair(ids,torch.randint(1,13,ids.shape))
        z = encoder(x + torch.randn_like(x)*.028)
        pred = predictor(z)
        with torch.no_grad():
            future = target(y)
        latent = F.mse_loss(pred,future)
        # Keep information in the context embedding as the target follows it.
        variance = F.relu(.72-z.std(0)).mean()
        xhat,raw,depth,eta = head(pred).unbind(-1)
        err = (xhat-dest[:,0]).abs()
        sigma = .04+F.softplus(raw)
        readout = (err/sigma+sigma.log()+err.square()*1.5).mean()
        length = (depth-dest[:,4]).abs().mean()
        time = (eta-dest[:,1]).abs().mean()
        loss = latent + .6*variance + .42*readout + .54*length + 1.45*time
        opt.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(params,1.)
        opt.step()
        with torch.no_grad():
            for t,w in zip(target.parameters(),encoder.parameters()):
                t.lerp_(w,.012)
    sched.step()
    if (epoch+1)%5==0:
        print(epoch+1, 'train future MSE, MAE',round(latent.item(),4),round(err.mean().item(),4),flush=True)

def pack(x):
    return base64.b64encode(x.detach().numpy().astype('<f4').tobytes()).decode()
layers = [dict(n=m.out_features,w=pack(m.weight),b=pack(m.bias))
          for m in nn.Sequential(encoder,predictor,head).modules() if isinstance(m,nn.Linear)]
with torch.no_grad():
    ids = torch.arange(split,len(seq))
    report = {}
    for lead in [1,2,3,5,8,12]:
        x,y,dest = pair(ids,torch.full_like(ids,lead))
        future = target(y)
        pred = predictor(encoder(x))
        xhat,raw,depth,eta = head(pred).unbind(-1)
        err = (xhat-dest[:,0]).abs()
        report[lead] = dict(depth_mae=(depth-dest[:,4]).abs().mean().item(),
            time_mae=(eta-dest[:,1]).abs().mean().item(),mae=err.mean().item(),forecast_mae=(.04+F.softplus(raw)).mean().item(),
            latent_mse=F.mse_loss(pred,future).item(),shuffle=F.mse_loss(pred,future.roll(1,0)).item(),
            target_std=future.std(0).mean().item())
        if lead==2:
            parity = dict(features=seq[split,10:21:2].flatten().tolist(),x=xhat[0].item(),depth=depth[0].item(),eta=eta[0].item(),
                          uncertainty=(.04+F.softplus(raw[0])).item())
    print(json.dumps(report,indent=1))
    (root/'training.json').write_text(json.dumps(report,indent=2))
    Path('tests/jepa-vector.json').write_text(json.dumps(parity,indent=2))
    Path('src/stroke-jepa.json').write_text(json.dumps(dict(offset=offset.tolist(),scale=scale.tolist(),gain=gain.tolist(),layers=layers),separators=(',',':')))
