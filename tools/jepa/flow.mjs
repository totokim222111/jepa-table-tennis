import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('BrowserStation required')
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu','--ignore-gpu-blocklist']})
const entry=process.argv[2]||'http://127.0.0.1:5237/'
const fixture=!!process.env.TEST_MOVIE,fixed=!!process.env.FIXED_STEP
const errors=[],report=[]
fs.mkdirSync('qa/v7',{recursive:true})
try{
 for(const xr of [false,true]){
  const p=await browser.newPage({viewport:{width:960,height:540}})
  const data={xr,fixture,fixed}
  p.on('pageerror',err=>{errors.push(err.message);console.log('error',err.message)})
  if(xr)await p.addInitScript({content:fs.readFileSync('node_modules/iwer/build/iwer.min.js','utf8')+';window.device=new IWER.XRDevice(IWER.metaQuest2,{stereoEnabled:true});device.installRuntime({forceInstall:true})'})
  if(fixture)await p.route('**/opening.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',path:'qa/v4/backhand.mp4'}))
  await p.goto(entry+'?review=1&bench=js',{waitUntil:'load'})
  const page=k=>p.waitForFunction(k=>__qaHook.ui.page===k,k,{timeout:50000})
  const click=name=>p.evaluate(name=>{const b=[...__qaHook.ui.access.children].find(n=>n.textContent===name);if(!b)throw Error('missing '+name);b.click()},name)
  await p.waitForFunction(()=>document.querySelector('#start span').textContent.includes('PRESS'))
  await p.click('#start')
  await p.waitForFunction(()=>window.__qaHook?.intro?.video?.currentTime>.55)
  data.play=await p.evaluate(()=>{const h=__qaHook,v=h.intro.video;return {time:v.currentTime,duration:v.duration,stereo:h.renderer.xr.isPresenting,placed:!!h.intro.placed,fullscreen:!!document.fullscreenElement,dim:[v.videoWidth,v.videoHeight]}})
  console.log(data.play)
  if(xr){
   assert.ok(data.play.placed&&data.play.stereo)
   await p.evaluate(()=>device.controllers.right.updateButtonValue('trigger',1))
   await p.waitForTimeout(240)
   await p.evaluate(()=>device.controllers.right.updateButtonValue('trigger',0))
  }else{
   assert.ok(data.play.fullscreen)
   if(fixture)await p.click('#opening button')
   else await p.evaluate(()=>{const v=__qaHook.intro.video;v.currentTime=v.duration-.62})
  }
  await page('starter');await click('라켓 맞추기  ▶');await page('fit')
  assert.ok(await p.evaluate(()=>!__qaHook.intro&&!document.querySelector('video')))
  await click('다음  ▶');await page('anticipate')
  if(!xr)await p.locator('#menu').screenshot({path:'qa/v7/anticipate.png'})
  if(fixed)await p.evaluate(()=>__qaHook.freeze(true))
  await click('첫발 체험 시작')
  await p.evaluate(()=>{
   const {input,game:g}=__qaHook,update=input.update.bind(input)
   input.update=dt=>{
    update(dt)
    if(!g.exercise||g.phase==='done'||__qaHook.ui.page)return
    const {p,q}=input.current,k=g.exercise.stage,b=g.ball.p
    const u=g.side===1?Math.min(1,Math.max(0,(b.z-.75)/.7)):0
    p.set(b.x,Math.min(1.58,b.y+(k?.48*(1-u)**2:0)),1.49+(k?.47:.16)*(1-u)**2-(k?0:.085*u*u))
    const yaw=k===2?(u>.79?-.22:.18):0
    q.set(0,Math.sin(yaw/2),0,Math.cos(yaw/2))
   }
  })
  data.exercises=[]
  for(let i=0;i<3;i++){
   if(i===1&&!fixed){
    await p.waitForFunction(()=>__qaHook.game.phase==='review'||__qaHook.ui.page==='compare')
    if(!xr)await p.screenshot({path:'qa/v7/review.png'})
   }
   if(fixed)await p.evaluate(async()=>{
    const {game,input}=__qaHook,a={p:input.current.p.clone(),q:input.current.q.clone()}
    for(let i=0;i<750&&game.phase!=='done';i++){
     input.update(1/72)
     game.update(1/72,a,input.current,!__qaHook.ui.xr)
     a.p.copy(input.current.p);a.q.copy(input.current.q)
     if(game.reader.pending)await new Promise(resolve=>{
      const check=()=>game.reader.pending?setTimeout(check,2):resolve()
      check()
     })
    }
   })
   await page('compare')
   const res=await p.evaluate(()=>({hit:__qaHook.game.exercise.hit,stage:__qaHook.game.exercise.stage,stats:__qaHook.stats().jepa}))
   console.log('exercise',i,res.hit?.z,res.hit?.bounce,res.stats)
   assert.equal(res.stage,i)
   if(i===1&&fixed)assert.ok(res.hit?.high&&res.hit.lowZ<-.03&&res.hit.turned&&res.hit.forwardMs>0)
   assert.ok(res.stats.completed>0&&res.hit?.ready)
   data.exercises.push(res)
   if(!xr&&i===2)await p.locator('#menu').screenshot({path:'qa/v7/compare.png'})
   await click(i===2?'대전 선택으로':'다음 동작  ▶')
  }
  if(fixed)await p.evaluate(()=>__qaHook.freeze(false))
  await page('lobby')
  await click('경기 시작')
  await p.waitForFunction(()=>__qaHook.game.phase==='play'&&!__qaHook.game.exercise)
  report.push(data)
  await p.context().close()
 }
 assert.deepEqual(errors,[])
}finally{
 await browser.close()
 fs.writeFileSync('qa/v7/'+(fixture?'fixture':fixed?'steps':'flow')+'.json',JSON.stringify({report,errors},null,2))
}
