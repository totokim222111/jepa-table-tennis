"""Reconcile the benchmark bundle offline. Run with Python 3.11+. No downloads."""
from pathlib import Path
from statistics import mean, stdev, median
from collections import defaultdict
import json, csv, math, zipfile, hashlib
from xml.etree import ElementTree as ET
root=Path(__file__).resolve().parent
def read(name):
    with (root/'data'/(name+'.csv')).open(encoding='utf-8-sig',newline='') as f:
        return list(csv.DictReader(f))
def near(x,y,tol=1e-6):
    assert abs(float(x)-float(y))<=tol,(x,y)
def interval(delta):
    mu=mean(delta)
    margin=1.96*stdev(delta)/math.sqrt(len(delta))
    return mu,mu-margin,mu+margin
for row in (root/'SHA256SUMS').read_text(encoding='utf-8').splitlines():
    sha,path=row.split('  ',1)
    if '/data/' in path:
        assert hashlib.sha256((root/'data'/Path(path).name).read_bytes()).hexdigest()==sha,path
values=read('browser')
assert len(values)==28
for engine in ['JS','ONNX']:
    q=[r for r in values if r['엔진']==engine]
    assert len(q)==14 and [int(q[j]['불러온 수']) for j in [0,5,6,11,12,13]]==[0,5,6,0,0,1]
    for j in (11,12):near(q[0]['첫발 cm'],q[j]['첫발 cm'])
    near(q[4]['첫발 cm'],q[5]['첫발 cm'])
    assert float(q[5]['첫발 cm'])-float(q[0]['첫발 cm'])>20
    print(engine,'reload displacement cm',round(float(q[5]['첫발 cm'])-float(q[0]['첫발 cm']),3))
pair=read('paired')
for name,label in [('test','기본'),('feed-test','보정')]:
    data=read(name+'-pairs')
    assert len(data)==(6000 if name=='test' else 1200)
    assert len({r['id'] for r in data})==len(data)
    for truth,field,metric,factor in [('actual_x_m','x_m','좌우 cm',100),('depth_m','depth_m','깊이 cm',100),('eta_s','eta_s','시간 ms',1000)]:
        losses={}
        for key,title in [('linear','선형 회귀'),('supervised','지도학습'),('variance','지도학습+분산'),('joint','JEPA 결합')]:
            losses[key]=[abs(float(r[key+'_'+field])-float(r[truth]))*factor for r in data]
            rec=next(r for r in read('forecasts') if r['표본']==label and r['모델']==title and round(float(r['타격 전 ms']))==28)
            near(mean(losses[key]),rec[metric],.00006)
            if field=='x_m':
                near(mean(y for y,r in zip(losses[key],data) if float(r['feint_rad'])!=0),rec['전환 좌우 cm'])
        ci=interval([v-u for v,u in zip(losses['joint'],losses['supervised'])])
        rec=next(r for r in pair if r['표본']==label and r['항목']==metric and round(float(r['타격 전 ms']))==28)
        for x,k in zip(ci,['JEPA 차이','95% 하한','95% 상한']):near(x,rec[k],.00012)
cases=defaultdict(list)
used=set()
for r in read('sequences'):
    for k in range(1,7):
        i=r['id'+str(k)]
        assert i not in used
        used.add(i)
    cases[r['group']].append(r)
for r in read('variants'):
    assert r['id'] not in used
    cases['준비 위치 ±'+r['max_cm']+'cm'].append(r)
for row in read('memory'):
    group=cases[row['시험 조건']]
    assert len(group)==int(row['묶음 수'])
    e={}
    for k,label in [('mean5','5구 평균'),('mlp','지도 단독'),('mlp_mem','지도+기억'),('jepa','JEPA 기본'),('jepa_mem','JEPA+기억')]:
        e[k]=[abs(float(r.get(k+'_m',r['depth_m']))-float(r['depth_m']))*100 for r in group]
        near(mean(e[k]),row[label])
    for label,key in [('모델','mlp_mem'),('기억','jepa')]:
        diff=[a-b for a,b in zip(e['jepa_mem'],e[key])]
        for x,suffix in zip(interval(diff),[' 차이',' 95% 하한',' 95% 상한']):near(x,row[label+suffix])
labels={'rules':'동작 규칙','supervised':'지도학습','joint':'JEPA 결합'}
conditions=json.loads((root/'data/conditions.json').read_text(encoding='utf8'))
assert len(conditions)==len(read('returns'))==72
for row,rec in zip(conditions,read('returns')):
    for k,col in [('N','타구 수'),('returned','리턴 수'),('turned','역방향 수'),('steps','좌우 이동 수')]:
        near(row[k],rec[col])
for ds in ['test','feed-test']:
    events=read(ds+'-returns')
    assert [int(r['id']) for r in events]==list(range(6000 if ds=='test' else 1200))
    for row in conditions:
        if (row['set'],row['player'],row['level'])!=(ds,2,4):continue
        m=row['model']
        assert sum(int(r[m]) for r in events)==row['returned']
        if 'won' in row:
            assert sum(r[m]>r['supervised'] for r in events)==row['won']
            assert sum(r[m]<r['supervised'] for r in events)==row['lost']
    if ds=='test':assert all(r['joint']==r['supervised'] for r in events)
perf=read('render-cost')
raw_perf=json.loads((root/'data/render-cost.json').read_text(encoding='utf8'))
assert len(perf)==len(raw_perf)==9
for r,p in zip(perf,raw_perf):
    assert labels[p['predictor']]==r['방식'] and p['eyes']==2
    for field,heading in [('completed','응답 수'),('p95ms','추론 P95'),('roundTrip95ms','왕복 P95'),('frame95ms','프레임 P95'),('frameCount','구간 프레임'),('slowFrames','20ms 초과')]:
        near(p[field],r[heading])
times=read('timing')
assert len(times)==180
for (k,name),row in zip(labels.items(),read('compare')):
    assert name==row['방식']
    condition=next(v for v in conditions if (v['model'],v['set'],v['player'],v['level'])==(k,'test',2,4))
    for field,col in [('returned','리턴 수'),('turned','역방향 수'),('steps','좌우 이동'),('returnSpeed','응수 km/h'),('feintReturns','면 전환 리턴')]:
        near(condition[field],row[col])
    for flag,col in [(0,'기본'),(16,'기억')]:
        ts=sorted(float(t['us']) for t in times if t['model']==k and int(t['memory'])==flag)
        assert len(ts)==30
        near(median(ts),row[col+' μs'])
        near(ts[28],row[col+' P95'])
obs=read('persistence')
assert len(obs)==12288
runs=defaultdict(list)
key=lambda r:(r['model'],int(r['level']),r['first'],int(r['id']))
for r in obs:runs[key(r)].append(r)
trials=read('switch-trials')
assert len(runs)==len(trials)==192
groups=defaultdict(list)
for row in trials:
    k=key(row)
    seq=runs[k]
    assert [int(r['n']) for r in seq]==list(range(1,65))
    assert [int(r['stored']) for r in seq]==[min(i,16) for i in range(64)]
    assert all((r['type']==r['first'])==(int(r['n'])<=32) for r in seq)
    assert all((r['type']=='drop')==(float(r['landing'])<.685) for r in seq)
    right=[(float(r['early'])<.685)==(r['type']=='drop') for r in seq[32:]]
    wait=next((i for i in range(30) if all(right[i:i+3])),'NA')
    assert str(wait)==row['prior_shots']
    assert int(row['correct'])==sum(right)
    assert int(row['returned'])==sum(int(v['returned']) for v in seq[32:])
    groups[k[:3]].append((wait,seq))
assert len(groups)==len(read('switch'))==12
for row in read('switch'):
    k=(next(k for k,v in labels.items() if v==row['예측 방식']),2 if row['난이도']=='동호인' else 4,'drop' if row['습관 전환'].startswith('드롭') else 'deep')
    group=groups[k]
    assert len(group)==16
    vals=[w for w,_ in group if w!='NA']
    for a,label in zip([len(vals),median(vals),min(vals),max(vals)],['도달 /16','중앙값','최소','최대']):near(a,row[label])
    for i,prefix in [(32,'첫 구'),(39,'8구'),(63,'32구')]:
        near(mean(abs(float(seq[i]['landing'])-float(seq[i]['early']))*100 for _,seq in group),row[prefix+' 오차'])
        near(mean(float(seq[i]['cm']) for _,seq in group),row[prefix+' 이동'])
    near(sum(int(v['returned']) for _,seq in group for v in seq),row['리턴 /1024'])
print('Verified 12,288 persisted swings, 192 sequences, 180 timing batches and paired returns.')
book=root/'JEPA-Table-Tennis.xlsx'
with zipfile.ZipFile(book) as z:
    assert z.testzip() is None
    def sheet(i):return ET.fromstring(z.read('xl/worksheets/sheet%d.xml'%i))
    def number(i,ref):return float(sheet(i).find('.//{*}c[@r="%s"]/{*}v'%ref).text)
    for i in range(1,10):
        assert not sheet(i).findall('.//{*}c[@t="e"]')
    near(number(1,'C26'),values[0]['첫발 cm'])
    near(number(1,'C27'),values[5]['첫발 cm'])
    near(number(1,'C29'),values[12]['첫발 cm'])
    for i,r in enumerate(read('returns'),6):near(number(4,'L'+str(i)),int(r['리턴 수'])/int(r['타구 수']))
    for i,r in enumerate(read('memory'),6):near(number(2,'H'+str(i)),r['JEPA+기억'])
    for i,r in enumerate(read('forecasts'),6):near(number(5,'F'+str(i)),r['좌우 cm'])
    for i,r in enumerate(perf,44):near(number(8,'G'+str(i)),r['프레임 P95'])
    for i,r in enumerate(read('compare')):
        near(number(1,'G'+str(i+36)),r['기억 μs'])
        near(number(8,'D'+str(i+6)),r['역방향 수'])
        near(number(1,'H'+str(i+36)),read('switch')[i+6]['중앙값'])
        near(number(1,'I'+str(i+36)),read('switch')[i+9]['중앙값'])
    for i,r in enumerate(read('switch'),6):near(number(9,'F'+str(i)),r['중앙값'])
    print('Cached workbook results checked. Sheets 9, formulas',sum(len(sheet(i).findall('.//{*}f')) for i in range(1,10)))
print('Verified 7,200 paired forecasts at 27.78 ms, 480 sequences, 1,800 variants and 28 browser observations.')
