import {chromium} from 'playwright'
import fs from 'node:fs'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('BrowserStation required')
const b=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const p=await b.newPage({viewport:{width:1440,height:900}})
 await p.addInitScript({content:fs.readFileSync('node_modules/iwer/build/iwer.min.js','utf8')+';window.device=new IWER.XRDevice(IWER.metaQuest2,{stereoEnabled:true});device.installRuntime({forceInstall:true});'})
 await p.goto(process.argv[2]||'http://127.0.0.1:5237/')
 await p.waitForFunction(()=>window.__qaHook?.rival.loaded===0&&!document.getElementById('start').disabled)
 await p.evaluate(()=>{
  const stamps=window.times=[],h=__qaHook,stamp=(...args)=>stamps.push([performance.now(),...args])
  new PerformanceObserver(list=>list.getEntries().forEach(e=>stamp('long',e.startTime,e.duration))).observe({type:'longtask',buffered:false})
  let count=0
  function wrap(obj,key,id=key){
   const old=obj[key]
   obj[key]=function(...args){
    const now=performance.now();if(key==='requestSession')stamp('calling requestSession')
    if(key==='render')stamp('frame',++count)
    const out=old.apply(obj,args)
    if(out instanceof Promise){stamp(id+' begin');out.then(()=>stamp(id+' end'))}
    else if(performance.now()-now>2)stamp(id,performance.now()-now)
    return out
   }
  }
  window.AudioContext=new Proxy(AudioContext,{construct(t,args){
   stamp('audio begin');const ctx=Reflect.construct(t,args);stamp('audio end');return ctx
  }})
  wrap(navigator.xr,'requestSession');wrap(h.renderer.xr,'setSession');wrap(h.renderer,'render');wrap(h.ui,'draw')
  for(const key of ['getProgramParameter','linkProgram','texImage2D','drawElements','framebufferTexture2D','makeXRCompatible'])wrap(h.renderer.getContext(),key)
  document.getElementById('start').addEventListener('click',()=>stamp('start'),true)
 })
 await p.click('#start');await p.waitForTimeout(900)
 const result=await p.evaluate(()=>({stats:__qaHook.stats(),t:times.filter(a=>a[1]!=='frame'||a[2]<8)}))
 fs.writeFileSync('qa/v2/entry.json',JSON.stringify(result,null,2));console.log(result.stats,result.t.slice(0,28))
}finally{await b.close()}
