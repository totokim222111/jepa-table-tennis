// Paired PC browser microbenchmark. The complete app and GPU are intentionally absent.
import {chromium} from 'playwright'
import fs from 'node:fs'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('BrowserStation required')
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'})
try{
 const p=await browser.newPage()
 await p.goto('http://127.0.0.1:5237/src/foley.json')
 const results=await p.evaluate(async()=>{
  const run=async base=>{
   const {Rules}=await import(base+'/tools/jepa/rules.mjs')
   const {StrokeJEPA}=await import(base+'/src/stroke-model.js')
   const {StrokeMemory}=await import(base+'/src/stroke-memory.js')
   const {StrokeJEPA:Control}=await import(base+'/qa/v5/ablation/supervised.js')
   const data=new Float32Array(await (await fetch(base+'/qa/v5/test.f32')).arrayBuffer())
   const inputs=Array.from({length:1024},(_,i)=>{
    const f=new Float32Array(54)
    for(let j=0;j<6;j++)f.set(data.subarray(i*320+95+j*18,i*320+104+j*18),j*9)
    return f
   })
   const make=(model,history)=>{
    const mem=new StrokeMemory()
    const obs={generation:0,profile:1,t:1,d:.95}
    function read(input,i){
     const m=model.infer(input)
     if(!history)return m.depth
     obs.generation=i>>3
     return mem.predict(m,model.buffers[1],obs).depth
    }
    if(history)for(let j=0;j<128;j++){
     read(inputs[j],j)
     if(j%8===7)mem.learn({...obs,until:1,depth:.4,x:.15,eta:.6})
    }
    return read
   }
   const test={rules:make(new Rules(),false),rules16:make(new Rules(),true),mlp:make(new Control(),false),jepa:make(new StrokeJEPA(),false),mlp16:make(new Control(),true),jepa16:make(new StrokeJEPA(),true)}
   const names=Object.keys(test),measures={}
   let guard=0
   for(let trial=0;trial<36;trial++)for(let k=0;k<names.length;k++){
    const key=names[(trial+k)%names.length],f=test[key]
    const t=performance.now()
    for(let i=0;i<1024;i++)guard+=f(inputs[i],i)
    const dt=(performance.now()-t)*1000/1024
    if(trial>=6)(measures[key]??=[]).push(dt)
   }
   postMessage({measures,guard})
  }
  const w=new Worker(URL.createObjectURL(new Blob(['('+run.toString()+')('+JSON.stringify(location.origin)+').catch(e=>postMessage({error:e.message}))'],{type:'text/javascript'})),{type:'module'})
  return await new Promise(resolve=>w.onmessage=({data})=>{resolve(data);w.terminate()})
 })
 if(results.error)throw Error(results.error)
 fs.writeFileSync('qa/v5/worker-timings.json',JSON.stringify(results,null,2))
 for(const [k,a] of Object.entries(results.measures)){a.sort((a,b)=>a-b);console.log(k,(a[14]+a[15])/2,a[28])}
 await p.context().close()
}finally{await browser.close()}
