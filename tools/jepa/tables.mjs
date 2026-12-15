import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const root='outputs/jepa-20261215',out=root+'/data/'
fs.mkdirSync(out,{recursive:true})
const load=name=>JSON.parse(fs.readFileSync('qa/v5/'+name+'.json','utf8').replace(/^\uFEFF/,''))
const a=load('ablation/compare'),g=load('ablation/current'),h=load('history')
const browser=load('browser-memory'),cmp=load('repetition')
const names={rules:'동작 규칙',off:'예측 끔',linear:'선형 회귀',supervised:'지도학습',variance:'지도학습+분산',joint:'JEPA 결합'}
const phase={initial:'처음',restored:'새로고침',switch:'코스 전환',separate:'독립 프로필',deleted:'삭제 후',preserved:'기록 보존'}
const sets={test:'기본', 'feed-test':'보정'}
const tables={}
const csv=(name,header,rows)=>{
 const all=[header,...rows]
 assert.ok(all.every(a=>a.length===header.length&&a.every(v=>v!==undefined&&v!==null&&(typeof v!=='number'||Number.isFinite(v)))),name)
 const escape=x=>/[",\r\n]/.test(String(x))?'"'+String(x).replaceAll('"','""')+'"':x
 fs.writeFileSync(out+name+'.csv','\ufeff'+all.map(r=>r.map(escape).join(',')).join('\r\n')+'\r\n')
 if(rows.length<100)tables[name]=all
}
const browserRows=[]
for(const [engine,runs] of Object.entries(browser)){
 const order={}
 for(const r of runs)for(const row of r.rows){
  order[r.slot]=(order[r.slot]||0)+1
  browserRows.push([engine.toUpperCase(),phase[r.name],r.slot,r.loaded,order[r.slot],row.type==='fast'?'강타':'드롭',row.cm,row.trust,row.kmh,row.returnSpeed,row.count])
 }
}
csv('browser',['엔진','조건','프로필','불러온 수','시도 순서','타구','첫발 cm','기억 가중치','입력 km/h','응수 km/h','저장 후 수'],browserRows)
csv('fixed',['순서','타구','첫발 cm','응수 km/h'],cmp.control.map(x=>[x.n,x.type==='fast'?'강타':'드롭',x.cm,x.speed]))
csv('returns',['표본','선수','난이도','모델','타구 수','리턴 수','빠른 공 수','빠른 공 리턴','역방향 수','좌우 이동 수'],g.map(r=>[sets[r.set],['지피','젬','클로드'][r.player],['맞춤','입문','동호인','선수','마스터'][r.level],names[r.model],r.N,r.returned,r.quick,r.safe,r.turned,r.steps]))
const errors=[],delta=[]
for(const [key,data] of Object.entries(a))for(const [lead,row] of Object.entries(data)){
 for(const [name,v] of Object.entries(row))errors.push([sets[key],+lead*1000/72,names[name],v.count,...v.mae,v.feints,v.sideFeint])
 for(let i=0;i<3;i++){
  const v=row.joint,change=v.deltaVsSupervised[i],ci=v.ci95HalfWidth[i]
  delta.push([sets[key],+lead*1000/72,['좌우 cm','깊이 cm','시간 ms'][i],change,change-ci,change+ci])
 }
}
csv('forecasts',['표본','타격 전 ms','모델','타구 수','좌우 cm','깊이 cm','시간 ms','면 전환 수','전환 좌우 cm'],errors)
csv('paired',['표본','타격 전 ms','항목','JEPA 차이','95% 하한','95% 상한'],delta)
csv('memory',['시험 조건','묶음 수','5구 평균','지도 단독','지도+기억','JEPA 기본','JEPA+기억','모델 차이','모델 95% 하한','모델 95% 상한','기억 차이','기억 95% 하한','기억 95% 상한'],h.summary)
csv('sequences',['group','case','id1','id2','id3','id4','id5','id6','depth_m','mean5_m','mlp_m','mlp_mem_m','jepa_m','jepa_mem_m','mlp_weight','jepa_weight','mean5_AE_cm','mlp_AE_cm','mlp_mem_AE_cm','jepa_AE_cm','jepa_mem_AE_cm'],h.rows)
csv('variants',['id','max_cm','depth_m','mlp_m','mlp_mem_m','jepa_m','jepa_mem_m','mlp_weight','jepa_weight','mlp_AE_cm','mlp_mem_AE_cm','jepa_AE_cm','jepa_mem_AE_cm'],h.variants)
const keys=['rules','supervised','joint'],workerKey=['rules','mlp','jepa']
const rendered=load('render-cost')
assert.equal(rendered.length,9)
csv('render-cost',['방식','상대','응답 수','추론 P95','왕복 P95','프레임 P95','구간 프레임','20ms 초과','폐기 수','사용자 타격'],rendered.map(r=>[names[r.predictor],['지피','젬','클로드'][r.model],r.completed,r.p95ms,r.roundTrip95ms,r.frame95ms,r.frameCount,r.slowFrames,r.stale,r.hits]))
fs.copyFileSync('qa/v5/render-cost.json',out+'render-cost.json')
const drills=load('persistence'),cost=load('worker-timings').measures
const sorted=xs=>xs.toSorted((a,b)=>a-b),med=xs=>(sorted(xs)[Math.floor(xs.length/2)]+sorted(xs)[Math.ceil(xs.length/2)-1])/2
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length
const rawCols=['model','level','first','id','n','type','stored','early','cm','kmh','landing','returned','speed']
assert.equal(drills.length,12288)
csv('persistence',rawCols,drills.map(r=>rawCols.map(c=>r[c])))
const flip=[],detail=[]
for(const level of [2,4])for(const first of ['drop','deep'])for(const key of keys){
 const group=drills.filter(x=>x.level===level&&x.model===key&&x.first===first)
 const counts=[]
 for(let id=0;id<16;id++){
  const trial=group.filter(x=>x.id===id).slice(32)
  assert.equal(trial.length,32)
  const right=trial.map(x=>(x.early<.685)===(x.type==='drop'))
  const wait=right.findIndex((x,i)=>x&&right[i+1]&&right[i+2])
  if(wait>=0)counts.push(wait)
  detail.push([key,level,first,id,trial[0].stored,wait>=0?wait:'NA',right.filter(Boolean).length,trial.reduce((n,r)=>n+r.returned,0)])
 }
 const scores=n=>group.filter(x=>x.n===32+n)
 const err=n=>mean(scores(n).map(x=>Math.abs(x.landing-x.early)*100))
 const move=n=>mean(scores(n).map(x=>x.cm))
 flip.push([level===2?'동호인':'마스터',first==='drop'?'드롭 → 강타':'강타 → 드롭',names[key],counts.length,counts.length?med(counts):'미도달',counts.length?Math.min(...counts):'–',counts.length?Math.max(...counts):'–',err(1),err(8),err(32),move(1),move(8),move(32),group.reduce((s,x)=>s+x.returned,0)])
}
csv('switch-trials',['model','level','first','id','stored','prior_shots','correct','returned'],detail)
csv('switch',['난이도','습관 전환','예측 방식','도달 /16','중앙값','최소','최대','첫 구 오차','8구 오차','32구 오차','첫 구 이동','8구 이동','32구 이동','리턴 /1024'],flip)
console.table(flip.map(r=>r.map(x=>typeof x==='number'?+x.toFixed(2):x)))
csv('timing',['model','memory','batch','us'],keys.flatMap((k,i)=>[0,16].flatMap(n=>cost[workerKey[i]+(n||'')].map((t,b)=>[k,n,b+1,t]))))
csv('compare',['방식','리턴 수','역방향 수','좌우 이동','면 전환 리턴','응수 km/h','기본 μs','기본 P95','기억 μs','기억 P95'],keys.map((k,i)=>{
 const r=g.find(x=>x.set==='test'&&x.player===2&&x.level===4&&x.model===k)
 const calc=a=>[med(a),sorted(a)[Math.ceil(a.length*.95)-1]]
 return [names[k],r.returned,r.turned,r.steps,r.feintReturns,r.returnSpeed,...calc(cost[workerKey[i]]),...calc(cost[workerKey[i]+'16'])]
}))
csv('difficulty',['난이도','선수','방식','타구 수','리턴 수','역방향 수','좌우 이동','면 전환 리턴','응수 km/h','리턴율'],g.filter(r=>r.set==='test'&&keys.includes(r.model)).toSorted((a,b)=>a.level-b.level||b.player-a.player||keys.indexOf(a.model)-keys.indexOf(b.model)).map(r=>[['맞춤','입문','동호인','선수','마스터'][r.level],['지피','젬','클로드'][r.player],names[r.model],r.N,r.returned,r.turned,r.steps,r.feintReturns,r.returnSpeed,r.returned/r.N]))
fs.copyFileSync('qa/v5/ablation/current.json',out+'conditions.json')
for(const name of ['test-pairs','feed-test-pairs','test-returns','feed-test-returns'])fs.copyFileSync('qa/v5/ablation/'+name+'.csv',out+name+'.csv')
for(const file of ['browser-memory','repetition'])fs.copyFileSync('qa/v5/'+file+'.json',out+file+'.json')
const hash=path=>createHash('sha256').update(fs.readFileSync(path)).digest('hex')
const ids=['src/tactics.js','src/observations.js','src/worker-client.js','tools/jepa/render-cost.mjs','tools/jepa/rules.mjs','tools/jepa/timing.mjs','tools/jepa/long-run.mjs','tools/jepa/persistence.mjs','src/stroke-model.js','src/physics.js','src/stroke-jepa.json','src/stroke-jepa.onnx','src/stroke-worker.js','src/stroke-memory.js','src/anticipation.js','src/game.js','src/lesson.js','src/athlete.js','src/player-store.js','tools/jepa/compare.py','tools/jepa/ablate.py','tools/jepa/live-memory.mjs','tools/jepa/play-ablation.mjs','tools/jepa/history.mjs','tools/jepa/train.py','tools/jepa/generate.mjs','tools/jepa/feeds.mjs','tools/jepa/rematch.mjs','tools/jepa/tables.mjs','qa/v5/ablation/supervised.json','qa/v5/ablation/variance.json','qa/v5/test.f32','qa/v5/feed-test.f32',...fs.readdirSync(out).sort().map(n=>out+n)]
fs.writeFileSync(root+'/SHA256SUMS',ids.map(id=>hash(id)+'  '+id).join('\n')+'\n')
fs.writeFileSync('qa/v5/report/tables.json',JSON.stringify(tables))
console.log(Object.entries(tables).map(([k,v])=>[k,v.length]))
