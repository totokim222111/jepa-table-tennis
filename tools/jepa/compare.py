"""Compare forecasting objectives with identical synthetic rallies and observation cutoffs."""
from pathlib import Path
import base64, json
import numpy as np
root=Path('qa/v5')
abl=root/'ablation'
def rows(name):return np.fromfile(root/(name+'.f32'),'<f4').reshape(-1,320)
full=json.loads(Path('src/stroke-jepa.json').read_text())
def features(data,lead):
    s=data[:,5:].reshape(-1,35,9)[:,12-lead:23-lead:2]
    return np.column_stack([(s[:,-1]-full['offset'])*full['scale'],(np.diff(s,axis=1)*full['gain']).reshape(len(s),45)])
train=rows('swings')[:25500]
truth=lambda r:r[:,[0,4,1]].astype('d')
xx=np.eye(55)*.1
xy=np.zeros((55,3))
for lead in range(1,13):
    x=np.c_[features(train,lead),np.ones(len(train))]
    xx+=x.T@x
    xy+=x.T@truth(train)
w=np.linalg.solve(xx,xy)
(abl/'linear.json').write_text(json.dumps(w.tolist()))
def decode(v):return np.frombuffer(base64.b64decode(v),'<f4')
def infer(weights,x):
    for i,layer in enumerate(weights['layers']):
        x=x@decode(layer['w']).reshape(layer['n'],-1).T+decode(layer['b'])
        if i%2==0:x=x.clip(0)
        if i in (1,3):x=(x-x.mean(axis=1,keepdims=True))/np.sqrt(1e-5+x.var(axis=1,keepdims=True))
    return x[:,[0,2,3]]
def report(data,lead,kind):
    y=truth(data)
    featuresIn=features(data,lead)
    models={'linear':featuresIn@w[:-1]+w[-1]}
    for mode in ['supervised','variance','joint']:
        weights=full if mode=='joint' else json.loads((abl/(mode+'.json')).read_text())
        models[mode]=infer(weights,featuresIn)
    out={}
    matrix=[np.arange(len(y)),data[:,2],*y.T]
    for key,value in models.items():
        v=np.clip(value,[-1.15,0,.14],[1.15,1.37,1.65])
        matrix.extend(v.T)
        err=np.abs(v-y)*[100,100,1000]
        if key=='supervised':baseline=err
        feint=data[:,2]!=0
        out[key]=dict(mae=err.mean(0),sideFeint=err[feint,0].mean(),count=len(data),feints=int(feint.sum()))
        if key=='joint':
            diff=err-baseline
            out[key].update(deltaVsSupervised=diff.mean(0),ci95HalfWidth=1.96*diff.std(0,ddof=1)/len(data)**.5)
    if lead==2:
        np.savetxt(abl/(kind+"-pairs.csv"),np.column_stack(matrix),delimiter=",",fmt="%.10g",comments="",header="id,feint_rad,actual_x_m,depth_m,eta_s,"+",".join(name+"_"+field for name in models for field in ["x_m","depth_m","eta_s"]))
    return out
table={kind:{str(k):report(rows(kind),k,kind) for k in [1,2,4,8,12]} for kind in ['test','feed-test']}
out=json.dumps(table,default=lambda x:x.round(4).tolist(),indent=1)
(abl/'compare.json').write_text(out)
for source,row in json.loads(out).items():
    for lead,d in row.items():print(source,lead,*(x['mae'] for x in d.values()),'CI +-',d['joint']['ci95HalfWidth'])
