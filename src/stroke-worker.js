import {PlayerStore} from './player-store.js'
import {StrokeMemory} from './stroke-memory.js'
import {StrokeJEPA} from './stroke-model.js'
import {BodyJEPA} from './body-model.js'
import {WIDTH} from './body-observation.js'
import {FRAMES} from './observations.js'
import modelURL from './stroke-jepa.onnx?url'

const model=new StrokeJEPA(),motionModel=new BodyJEPA(),memory=new StrokeMemory()
let run=frames=>model.infer(frames),engine='JS'

// Only the explicit ONNX benchmark downloads the additional WASM runtime.
// Use the same network, same features and a single CPU thread on both paths.
async function init(onnx){
 if(onnx){
  try{
   const url=new URL('../node_modules/onnxruntime-web/dist/ort.wasm.bundle.min.mjs',import.meta.url)
   const ort=await import(/* @vite-ignore */ url.href)
   ort.env.wasm.numThreads=1
   ort.env.wasm.wasmPaths={wasm:new URL('../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm',import.meta.url).href}
   const session=await ort.InferenceSession.create(modelURL,{executionProviders:['wasm']})
   const tensor=new ort.Tensor('float32',model.input,[1,54])
   run=async frames=>{
    model.prepare(frames)
    const y=await session.run({input:tensor})
    const out=model.decode(y.dense5.data)
    model.buffers[1].set(y.dense1_norm.data)
    y.dense1_norm.dispose();y.dense5.dispose()
    return out
   }
   engine='ONNX'
  }catch(e){console.warn('ONNX unavailable, using JS',e.message);engine='JS fallback'}
 }
 const test=new Float32Array(54)
 const body=new Float32Array(WIDTH*FRAMES)
 for(let i=0;i<32;i++){await run(test);motionModel.infer(body)}
 postMessage({ready:true,engine})
}

const profiles=new PlayerStore(memory)
function status(slot,count,error=false,record){
 postMessage({storage:true,slot,count,error,record})
}
async function handle(data){
 if(data.init){await init(data.onnx);return}
 if(data.manage==='wipe'){
  // Serialized behind pending saves, so an earlier rally cannot restore a slot.
  try{await profiles.eraseAll();postMessage({storage:true,wiped:true})}
  catch{postMessage({storage:true,wiped:true,error:true})}
  return
 }
 if(data.manage){
  try{
   if(data.manage==='remove')await profiles.remove(data.slot)
   const value=await profiles.read(data.slot)
   status(data.slot,value.shots.length,false,data.manage==='export'?value:undefined)
  }catch{status(data.slot,0,true)}
  return
 }
 if(data.reset){
  try{
   await profiles.select(data.slot)
   status(profiles.slot,memory.shots.length)
  }catch{
   profiles.slot=0;status(data.slot,0,true)
  }
  return
 }
 if(data.feedback){
  if(memory.learn(data)){
   profiles.observe(data.key,data.residual)
   if(profiles.slot){
    try{await profiles.save();status(profiles.slot,memory.shots.length)}
    catch{status(profiles.slot,0,true)}
   }
  }
  return
 }
 const t=performance.now()
 const m=await run(data.frames)
 const {x,depth,eta}=m
 const adapted=memory.predict(m,model.buffers[1],data)
 const key=data.profile*8+(x>0?1:0)+(eta<.46?2:0)+(depth>.72?4:0)
 const stat=profiles.bias.get(key)
 const bias=stat?Math.max(-.09,Math.min(.09,stat.bias*Math.min(1,stat.n/6))):0
 const extra=data.motion?motionModel.infer(data.motion):null
 postMessage({...adapted,...extra,rawDepth:depth,key,bias:bias*(1-adapted.trust),cost:performance.now()-t})
}
// A reload, change of profile or erase must never race an earlier write.
let queue=Promise.resolve()
onmessage=({data})=>{
 queue=queue.then(()=>handle(data)).catch(()=>{postMessage({failed:true})})
}
