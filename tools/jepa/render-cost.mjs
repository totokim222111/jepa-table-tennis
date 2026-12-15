// PC Chrome + IWER, rendered stereo. Only the forecast module changes.
// Local Vite only. No change to the production route or user profile.
import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('BrowserStation required')
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
const rows=[],errors=[],origin='http://127.0.0.1:5237/'
const list=[['rules','Rules','/tools/jepa/rules.mjs'],['supervised','StrokeJEPA','/qa/v5/ablation/supervised.js'],['joint','StrokeJEPA','/src/stroke-model.js?production=1']]
try{
 for(const [key,exp,path] of list){
  const ctx=await browser.newContext({viewport:{width:1440,height:900}})
  let changes=0
  await ctx.route('**/src/stroke-model.js*',route=>{
   const url=new URL(route.request().url())
   if(url.origin+'/'!==origin||url.searchParams.has('production'))return route.continue()
   changes++
   return route.fulfill({contentType:'application/javascript',body:'export { '+exp+' as StrokeJEPA } from "'+path+'"'})
  })
  const p=await ctx.newPage()
  p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
  await p.addInitScript({content:fs.readFileSync('node_modules/iwer/build/iwer.min.js','utf8')+'\n;window.device=new IWER.XRDevice(IWER.metaQuest2,{stereoEnabled:true});device.installRuntime({forceInstall:true});'})
  await p.goto(origin+'?review=1&skipIntro=1&bench=js')
  await p.waitForFunction(()=>window.__qaHook?.rival.loaded===0&&__qaHook.game.reader.ready)
  assert.ok(changes>0)
  await p.click('#start')
  await p.waitForFunction(()=>__qaHook.ui.xr&&__qaHook.input.tracking)
  await p.waitForTimeout(900)
  for(let i=0;i<3;i++){
   await p.evaluate(async i=>{
    const h=__qaHook
    await h.screen('lobby',i)
    h.ui.s.level=4
    h.ui.s.mode=1
    h.game.rand=()=>.5
   },i)
   await p.waitForTimeout(850)
   await p.evaluate(()=>{
    const h=__qaHook,ctrl=device.controllers.right
    h.act('play')
    const session=h.renderer.xr.getSession()
    const track=()=>{
     if(h.ui.page)return
     const {p,q}=h.input.current
     const g=h.game,b=g.ball.p
     const corrected=q.clone().invert().multiply(q.clone().copy(ctrl.quaternion))
     ctrl.quaternion.set(corrected.x,corrected.y,corrected.z,corrected.w)
     const py=g.phase==='play'?b.y:1.04
     const move=d=>Math.max(-.047,Math.min(.047,d))
     ctrl.position.x+=move(b.x-p.x);ctrl.position.y+=move(py-p.y)
     const push=g.phase==='play'&&g.side===1?Math.max(0,b.z-1.05)*.51:0
     ctrl.position.z+=move(1.52-push-p.z)
     session.requestAnimationFrame(track)
    }
    session.requestAnimationFrame(track)
   })
   await p.waitForTimeout(5600)
   const stats=await p.evaluate(()=>{
    const h=__qaHook,s=h.stats(),r=h.game.reader
    const info={...s.jepa,skill:h.game.skill,hits:h.game.hits,model:s.model,eyes:h.renderer.xr.getCamera().cameras.length}
    h.act('pause')
    return info
   })
   console.log(key,i,stats.completed,stats.hits,stats.frame95ms,stats.p95ms,stats.roundTrip95ms,stats.slowFrames)
   assert.equal(stats.skill,.95);assert.equal(stats.eyes,2);assert.equal(stats.model,i)
   assert.ok(stats.completed>0&&stats.frameCount>0)
   rows.push({predictor:key,...stats})
   await p.waitForTimeout(300)
  }
  await ctx.close()
 }
 assert.deepEqual(errors,[])
 fs.writeFileSync('qa/v5/render-cost.json',JSON.stringify(rows,null,2))
}finally{await browser.close()}
