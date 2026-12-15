import {StrokeJEPA} from '../src/stroke-model.js'
import vector from '../tests/jepa-vector.json' with {type:'json'}
export function measure(){
 const m=new StrokeJEPA(),x=Float32Array.from(vector.features)
 const out=m.infer(x),delta=Math.max(Math.abs(out.x-vector.x),Math.abs(out.uncertainty-vector.uncertainty))
 if(delta>1e-5)throw new Error('Web/PyTorch mismatch '+delta)
 for(let i=0;i<2000;i++)m.infer(x)
 const costs=[],batch=100
 let sum=0
 for(let j=0;j<240;j++){
  const start=performance.now()
  for(let i=0;i<batch;i++){x[0]+=.000001;sum+=m.infer(x).x}
  costs.push((performance.now()-start)/batch)
 }
 costs.sort((a,b)=>a-b)
 return {engine:navigator.userAgent,batch,n:costs.length,medianMs:costs[120],p99BatchMeanMs:costs[237],
  maxBatchMeanMs:costs.at(-1),delta,sum}
}
