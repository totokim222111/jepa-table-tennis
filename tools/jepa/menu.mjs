import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('BrowserStation required')
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const ctx=await browser.newContext({viewport:{width:1200,height:800}})
 const p=await ctx.newPage(),errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message)})
 await p.addInitScript({content:fs.readFileSync('node_modules/iwer/build/iwer.min.js','utf8')+';window.device=new IWER.XRDevice(IWER.metaQuest2,{stereoEnabled:true});device.installRuntime({forceInstall:true})'})
 await p.goto((process.argv[2]||'http://127.0.0.1:5237/')+'?review=1&skipIntro=1')
 await p.waitForFunction(()=>document.querySelector('#start span').textContent.includes('PRESS'))
 await p.click('#start')
 const wait=async()=>p.waitForTimeout(260)
 const click=name=>p.evaluate(name=>{const b=[...__qaHook.ui.access.children].find(n=>n.textContent===name);if(!b)throw Error(name);b.click()},name)
 await p.waitForFunction(()=>__qaHook.ui.page==='starter'&&__qaHook.anchor.valid)
 await click('왼손');await click('라켓 맞추기  ▶');await click('다음  ▶');await click('대전 선택으로')
 await click('경기 시작')
 await p.waitForFunction(()=>__qaHook.input.tracking&&!__qaHook.ui.page)
 await p.evaluate(()=>{
  const {input,game:g}=__qaHook
  g.score=[5,5];g.round()
  // IWER omits the optional menu on some versions. Inject its WebXR button
  // state only, keeping the emulator's real frame, grip and session lifecycle.
  const left=input.hands.find(h=>h.source?.handedness==='left')
  window.oldSource=left.source
  window.buttons=Array.from({length:8},()=>({pressed:false}))
  left.source={handedness:'left',profiles:['oculus-touch-v3'],gamepad:{buttons}}
 })
 const press=async value=>{await p.evaluate(value=>{buttons[7].pressed=value},value);await wait()}
 const state=()=>p.evaluate(()=>{const {game:g,ui,renderer}=__qaHook;return {page:ui.page,xr:renderer.xr.isPresenting,score:g.score,clock:g.clock,interrupted:!!ui.interrupted}})
 await press(true)
 const held=await state()
 assert.equal(held.page,'pause')
 await wait();assert.deepEqual(await state(),held)
 await press(false);await press(true);assert.equal((await state()).page,'')
 await press(false)
 await p.evaluate(async()=>{
  const h=__qaHook
  h.input.hands.find(c=>c.source?.handedness==='left').source=oldSource
  await h.renderer.xr.getSession().end()
 })
 await wait()
 const exit=await state()
 console.log('interrupted',exit)
 assert.ok(exit.interrupted&&!exit.xr&&exit.page==='pause')
 assert.deepEqual(exit.score,[5,5])
 fs.mkdirSync('qa/v9',{recursive:true})
 await p.locator('#menu').screenshot({path:'qa/v9/return.png'})
 await click('VR 메뉴로 복귀')
 await p.waitForFunction(()=>__qaHook.renderer.xr.isPresenting&&__qaHook.anchor.valid&&!__qaHook.ui.interrupted,null,{timeout:10000})
 await wait()
 const resumed=await state()
 console.log('returned',resumed)
 assert.equal(resumed.page,'pause')
 assert.deepEqual(resumed.score,exit.score)
 assert.equal(resumed.clock,exit.clock)
 await click('계속하기');await wait()
 const playing=await state()
 assert.ok(playing.clock>exit.clock&&playing.page==='')
 assert.deepEqual(errors,[])
 console.log('menu hold, toggle, XR exit and re-entry passed')
 await ctx.close()
}finally{await browser.close()}
