// At most one observation in flight. No queue, promises or synchronous
// inference in the render loop. If a worker fails the regular rally AI stays live.
export function connect(reader,worker,onnx=false){
 reader.engine='loading'
 reader.worker=worker
 const fail=()=>{
  worker.terminate()
  reader.worker=null;reader.engine='off';reader.ready=false;reader.pending=null
  reader.clear()
  reader.onFailure?.()
 }
 worker.onerror=fail
 worker.onmessageerror=fail
 worker.onmessage=({data})=>{
  if(data.failed){fail();return}
  if(data.storage){
   reader.storage=data
   reader.onStorage?.(data)
   return
  }
  if(data.ready){reader.ready=true;reader.engine=data.engine;return}
  const request=reader.pending
  if(!request)return
  reader.pending=null
  const lag=performance.now()-request.sent
  if(request.generation!==reader.generation||lag>50){reader.stale++;return}
  if(!Number.isFinite(data.cost+data.depth+data.eta+data.x+data.uncertainty)){fail();return}
  const i=reader.completed++%reader.costs.length
  reader.costs[i]=data.cost
  if(data.cost>=2)reader.over2++
  reader.delays[i]=lag
  reader.pressure=Math.max(0,reader.pressure+(data.cost>=2||lag>22?3:-1))
  if(reader.pressure>=9){reader.rateLimit=24;reader.pressure=0}
  reader.accept(data,request)
 }
 worker.postMessage({init:true,onnx})
}
export function stats(reader){
 const percentile=(values,n)=>{
  if(!n)return 0
  const a=values.slice(0,Math.min(n,values.length)).sort()
  return +a[Math.ceil(a.length*.95)-1].toFixed(3)
 }
 return {engine:reader.engine,bodyReads:reader.bodyReads,completed:reader.completed,stale:reader.stale,skipped:reader.skipped,
  p95ms:percentile(reader.costs,reader.completed),roundTrip95ms:percentile(reader.delays,reader.completed),
  frame95ms:percentile(reader.frames,reader.frameCount),over2:reader.over2,frameCount:reader.frameCount,
  slowFrames:reader.slowFrames,limit:reader.rateLimit,learned:reader.learned}
}
