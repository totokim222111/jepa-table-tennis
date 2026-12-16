// Isolated WebXR emulation. No real head/hand trajectories are recorded.
import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('BrowserStation required')
const origin=process.argv[2]||'http://127.0.0.1:5243/',small=!!process.env.SMALL_XR
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu','--ignore-gpu-blocklist']})
const errors=[],rows=[]
try{
 const ctx=await browser.newContext({viewport:small?{width:800,height:450}:{width:1280,height:720}})
 const p=await ctx.newPage()
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,150))})
 await p.addInitScript({content:fs.readFileSync('node_modules/iwer/build/iwer.min.js','utf8')+';window.device=new IWER.XRDevice(IWER.metaQuest2,{stereoEnabled:true});device.installRuntime({forceInstall:true});'})
 await p.goto(origin+'?review=1&skipIntro=1')
 await p.waitForFunction(()=>window.__qaHook?.game.reader.ready)
 // Optional smaller framebuffer to isolate the input path under host load.
 if(small)await p.evaluate(()=>__qaHook.renderer.xr.setFramebufferScaleFactor(.48))
 await p.click('#start')
 await p.waitForFunction(()=>__qaHook.ui.xr&&__qaHook.input.tracking&&__qaHook.anchor.tracked)
 for(const hand of [1,-1]){
  await p.evaluate(async hand=>{
   const h=__qaHook
   await h.screen('lobby',2)
   Object.assign(h.ui.s,{level:4,mode:1,hand})
   h.game.rand=()=>.5
  },hand)
  await p.waitForTimeout(520)
  await p.evaluate(hand=>{
   const h=__qaHook,ctrl=device.controllers[hand===1?'right':'left'],free=device.controllers[hand===1?'left':'right']
   h.act('play')
   const session=h.renderer.xr.getSession()
   function track(){
    if(h.ui.page)return
    const {p,q}=h.input.current,g=h.game,b=g.ball.p
    const corrected=q.clone().invert().multiply(q.clone().copy(ctrl.quaternion))
    ctrl.quaternion.set(corrected.x,corrected.y,corrected.z,corrected.w)
    const move=d=>Math.max(-.052,Math.min(.052,d))
    ctrl.position.x+=move(b.x-p.x)
    ctrl.position.y+=move((g.phase==='play'?b.y:1.04)-p.y)
    const push=g.phase==='play'&&g.side===1?Math.max(0,b.z-1.05)*.51:0
    ctrl.position.z+=move(1.52-push-p.z)
    free.position.x=-hand*(.27+.062*Math.sin(g.clock*6))
    free.position.y=1.16+.12*Math.sin(g.clock*5)
    free.position.z=-.4+.06*Math.cos(g.clock*5)
    session.requestAnimationFrame(track)
   }
   session.requestAnimationFrame(track)
  },hand)
  await p.waitForFunction(()=>__qaHook.game.reader.bodyReads>=3&&__qaHook.game.hits>0,null,{timeout:25000}).catch(()=>{})
  const stats=await p.evaluate(()=>{
   const h=__qaHook
   const row={...h.stats().jepa,hand:h.ui.s.hand,attempts:h.game.reader.inferences,hits:h.game.hits,phase:h.game.phase,free:!!h.input.free,tracking:h.anchor.tracked,eyes:h.renderer.xr.getCamera().cameras.length}
   h.act('pause')
   return row
  })
  rows.push(stats);console.log(stats)
  assert.equal(stats.eyes,2);assert.equal(stats.hand,hand);assert.ok(stats.bodyReads>0)
  await p.waitForTimeout(270)
 }
 await ctx.close()
 assert.deepEqual(errors,[])
 fs.mkdirSync('qa/vr-motion',{recursive:true})
 fs.writeFileSync('qa/vr-motion/'+(small?'small':'default')+'-webxr.json',JSON.stringify({small,rows},null,2)+'\n')
}finally{await browser.close()}
