import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const url=process.argv[2]||'http://127.0.0.1:5237/'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('Need BrowserStation preload')
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
let errors=[],report={}
try{
 for(const xr of [true,false]){
 const ctx=await browser.newContext({viewport:{width:1440,height:900}})
 const p=await ctx.newPage()
 let cpu=null
 if(xr&&process.env.SPIN_PROFILE){
  cpu=await ctx.newCDPSession(p);await cpu.send('Profiler.enable')
  await cpu.send('Profiler.setSamplingInterval',{interval:750})
 }
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 p.on('console',m=>{if(['error','warning'].includes(m.type))console.log('page',m.text().slice(0,180))})
 p.on('response',r=>{if(r.status()>=400)errors.push([r.url(),r.status()])})
 if(xr)await p.addInitScript({content:fs.readFileSync('node_modules/iwer/build/iwer.min.js','utf8')+'\n;window.device=new IWER.XRDevice(IWER.metaQuest2,{stereoEnabled:true});device.installRuntime({forceInstall:true});'})
 await p.goto(url+'?review=1&skipIntro=1'+(process.env.SPIN_BENCH?'&bench='+process.env.SPIN_BENCH:''),{waitUntil:'load'})
 await p.waitForFunction(()=>window.__qaHook?.rival.loaded===0)
 if(xr&&process.env.SPIN_DIAGNOSTICS)await p.evaluate(()=>{
  const h=__qaHook,events=[]
  window.diagnostics=events
  const log=(name,start,elapsed)=>events.push({name,start,elapsed,phase:h.game.phase,t:h.game.time,model:h.rival.loaded,menu:h.ui.page})
  if(PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')){
   new PerformanceObserver(list=>{
    for(const e of list.getEntries()){
     log('long frame',e.startTime,e.duration)
     for(const s of e.scripts)log(s.sourceFunctionName||s.invoker,s.startTime,s.duration)
    }
   }).observe({type:'long-animation-frame'})
  }
  new PerformanceObserver(list=>{
   for(const e of list.getEntries())log('long task',e.startTime,e.duration)
  }).observe({type:'longtask'})
  const watch=(obj,key)=>{
   const old=obj[key]
   obj[key]=function(...args){
    const start=performance.now(),out=old.apply(this,args),elapsed=performance.now()-start
    if(elapsed>6)log(key,start,elapsed)
    return out
   }
  }
  for(const key of ['getParameter','drawElements','linkProgram','texImage2D','drawArrays','clear','getProgramParameter','bufferData','bindFramebuffer']){
   watch(h.renderer.getContext(),key)
  }
  watch(h.input,'update');watch(h.arena,'update')
  watch(h.game,'update');watch(h.renderer,'render');watch(h.rival,'animate');watch(h.ui,'draw');watch(h.ui,'hud')
 })
 await p.click('#start')
 await p.waitForTimeout(1150)
 const details=await p.evaluate(()=>{let a=__qaHook;return {page:a.ui.page,xr:a.ui.xr,track:a.input.tracking,device:!!window.device,msg:document.querySelector('#message').textContent,stats:a.stats(),pointers:a.input.hands.map(h=>[h.source?.handedness,h.index,h.grip.visible])}})
 console.log(details);assert.equal(details.xr,xr);assert.equal(details.page,'fit')
 const click=async text=>p.evaluate(text=>{let ui=__qaHook.ui;let b=[...ui.access.children].find(b=>b.textContent===text);if(!b)throw Error(text);b.click()},text)
 if(xr){
  assert.ok(details.track)
  await p.evaluate(()=>{
   const {panel}=__qaHook.ui,pointer=__qaHook.input.main.pointer,deviceHand=device.controllers.right
   const target=panel.position.clone().set((.265-.5)*1.24,(.5-.402)*.992,0)
   panel.localToWorld(target)
   const pos=pointer.getWorldPosition(target.clone())
   const dir=target.sub(pos).normalize()
   const correction=pointer.quaternion.clone().setFromUnitVectors(pointer.getWorldDirection(pos).negate(),dir)
   const world=correction.multiply(pointer.quaternion.clone().copy(deviceHand.quaternion))
   deviceHand.quaternion.set(world.x,world.y,world.z,world.w)
  })
  await p.waitForTimeout(400)
  const rayIndex=await p.evaluate(()=>__qaHook.input.main.index)
  console.log('XR ray',rayIndex)
  assert.ok(rayIndex>=0)
  await p.evaluate(()=>device.controllers.right.updateButtonValue('trigger',1))
  await p.waitForTimeout(160)
  await p.evaluate(()=>device.controllers.right.updateButtonValue('trigger',0))
  await p.waitForTimeout(160)
  assert.equal(await p.evaluate(()=>__qaHook.ui.page),'grab')
  await p.evaluate(()=>{device.controllers.right.position.set(.34,.98,-.4);device.controllers.right.quaternion.set(0,0,0,1)})
  await p.waitForTimeout(200)
  await p.evaluate(()=>device.controllers.right.updateButtonValue('trigger',1))
  await p.waitForTimeout(200)
  await p.evaluate(()=>device.controllers.right.position.x+=.043)
  await p.waitForTimeout(200)
  await p.evaluate(()=>device.controllers.right.updateButtonValue('trigger',0))
  await p.waitForTimeout(240)
  let align=await p.evaluate(()=>({xyz:__qaHook.ui.s.xyz,notice:__qaHook.ui.notice}))
  console.log(align);report.align=align
  assert.ok(align.xyz.some(x=>Math.abs(x)>20))
  await click('확인')
 }else{
  const r=await p.locator('#menu').boundingBox()
  await p.mouse.click(r.x+r.width*.454,r.y+r.height*.502)
  const xyz=await p.evaluate(()=>__qaHook.ui.s.xyz);assert.equal(xyz[0],5)
 }
 await click('다음  ▶');await click('한 세트 배우기')
 await p.waitForTimeout(1100)
 assert.ok(await p.evaluate(()=>__qaHook.game.tutorial))
 if(xr){
  await p.evaluate(()=>device.controllers.right.updateButtonValue('b-button',1));await p.waitForTimeout(165)
  await p.evaluate(()=>device.controllers.right.updateButtonValue('b-button',0))
 }else await p.keyboard.press('Escape')
 const page=await p.evaluate(()=>__qaHook.ui.page)
 console.log('pause',page);assert.equal(page,'pause')
 if(cpu)await cpu.send('Profiler.start')
 await click('대전 선택으로')
 const data=[]
 for(const [i,name] of ['지피','젬','클로드'].entries()){
  if(xr&&i===0&&process.env.SPIN_DIAGNOSTICS)await p.evaluate(()=>{
   window.diagnostics.push({key:'begin',at:performance.now()})
  })
  await click(name)
  await p.waitForFunction(i=>!__qaHook.ui.loading&&__qaHook.rival.loaded===i,i)
  if(process.env.SPIN_MASTER)await p.evaluate(()=>{__qaHook.ui.s.level=4})
  await click('경기 시작')
  if(xr){
   await p.evaluate(()=>{
    const h=__qaHook,ctrl=device.controllers.right
    const session=h.renderer.xr.getSession()
    const track=()=>{
     if(h.ui.page)return
     const {p,q}=h.input.current
     const g=h.game,b=g.ball.p
     const corrected=q.clone().invert().multiply(q.clone().copy(ctrl.quaternion))
     ctrl.quaternion.set(corrected.x,corrected.y,corrected.z,corrected.w)
     const py=g.phase==='play'?b.y:1.04
     const move=d=>Math.max(-.047,Math.min(.047,d))
     ctrl.position.x+=move(b.x-p.x);ctrl.position.y+=move(py-p.y);// Push into the serve instead of letting a motionless blade dump it into the net.
     const push=g.phase==='play'&&g.side===1?Math.max(0,b.z-1.05)*.51:0
     ctrl.position.z+=move(1.52-push-p.z)
     session.requestAnimationFrame(track)
    }
    session.requestAnimationFrame(track)
   })
  }
  await p.waitForTimeout(xr?4800:2110)
  if(xr)await p.waitForFunction(()=>__qaHook.game.tries>0||__qaHook.game.hits>0)
  if(cpu&&!i){
   const {profile}=await cpu.send('Profiler.stop')
   fs.writeFileSync('qa/v3/trace.cpuprofile',JSON.stringify(profile))
   await cpu.detach()
  }
  const stats=await p.evaluate(()=>{const h=__qaHook;const {inferences,reads,steps}=h.game.reader;return {...h.stats(),inferences,reads,steps,skill:h.game.skill,reason:h.game.reason,hits:h.game.hits,returns:h.game.returns,eyes:h.renderer.xr.isPresenting?h.renderer.xr.getCamera().cameras.length:1,x:h.game.ball.p.x}})
  console.log(name,stats);data.push(stats)
  assert.ok(stats.triangles/stats.eyes<150000)
  assert.ok(stats.calls/stats.eyes<100)
  if(xr){
   assert.equal(stats.jepa.engine,process.env.SPIN_BENCH==='onnx'?'ONNX':'JS')
   assert.ok(stats.jepa.completed>0,'No timely worker response')
   assert.ok(stats.peakDraw<=100);assert.ok(stats.peakTri/2<=150000)}
  await p.evaluate(()=>__qaHook.act('pause'))
  await click('대전 선택으로')
 }
 report[xr?'emulated':'desktop']=data
 if(xr){
  assert.ok(data.some(d=>d.hits>0),'No XR controller contact')
  assert.ok(data.every(d=>d.inferences>0),'Missing pre-contact inference')
  assert.ok(data.some(d=>d.reads>0),'No XR shots read')
 }
 if(xr&&process.env.SPIN_DIAGNOSTICS)report.diagnostics=await p.evaluate(()=>window.diagnostics)
 await ctx.close()
 }
}finally{
 await browser.close();report.errors=errors
 fs.writeFileSync('qa/browser.json',JSON.stringify(report,null,2))
}
assert.deepEqual(errors,[])
