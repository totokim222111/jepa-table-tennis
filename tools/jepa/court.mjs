import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('BrowserStation required')
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const p=await browser.newPage({viewport:{width:960,height:540}}),errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message)})
 await p.addInitScript({content:fs.readFileSync('node_modules/iwer/build/iwer.min.js','utf8')+';window.device=new IWER.XRDevice(IWER.metaQuest2,{stereoEnabled:true});device.installRuntime({forceInstall:true})'})
 await p.goto((process.argv[2]||'http://127.0.0.1:5237/')+'?review=1&skipIntro=1&bench=js')
 await p.waitForFunction(()=>document.querySelector('#start span').textContent.includes('PRESS'))
 await p.evaluate(()=>{device.position.set(.76,1.66,-.97);device.quaternion.set(0,.6,0,.8)})
 await p.click('#start')
 const wait=async()=>p.waitForTimeout(350)
 const click=name=>p.evaluate(name=>{const b=[...__qaHook.ui.access.children].find(n=>n.textContent===name);if(!b)throw Error(name);b.click()},name)
 await p.waitForFunction(()=>__qaHook.ui.page==='starter'&&__qaHook.anchor.valid)
 const snap=()=>p.evaluate(()=>{
  const {anchor,rig,game:g,camera:c,input,renderer:r}=__qaHook
  return {eye:anchor.previous.toArray(),direction:c.getWorldDirection(c.position.clone()).toArray(),
   rig:rig.matrixWorld.toArray(),phase:g.phase,main:input.main?.source.handedness,held:g.hand.held,
   tris:r.info.render.triangles,draws:r.info.render.calls}
 })
 const a=await snap()
 await click('왼손');await click('라켓 맞추기  ▶')
 await p.evaluate(()=>{device.position.set(0,1.64,0);device.quaternion.set(0,0,0,1)})
 await wait();await click('탁구대 정렬');await wait()
 const b=await snap()
 await click('다음  ▶');await click('대전 선택으로');await click('경기 시작');await wait()
 await p.evaluate(()=>{
  const g=__qaHook.game;g.score=[1,1];g.round()
  device.position.set(.28,1.57,.13)
  device.controllers.right.position.set(.20,.91,-.19)
 })
 await wait()
 const c=await snap()
 const trigger=(side,value)=>p.evaluate(([side,value])=>device.controllers[side].updateButtonValue('trigger',value),[side,value])
 await trigger('left',1);await wait()
 const d=await snap()
 await trigger('left',0);await wait()
 await trigger('right',1);await wait()
 const e=await snap()
 await p.evaluate(()=>{
  const g=__qaHook.game
  window.track=[]
  const u=g.update.bind(g)
  g.update=(...args)=>{u(...args);if(track.length<100)track.push([g.phase,g.ball.p.y,g.ball.v.y])}
  let y=.91,last=0
  function lift(t){
   if(last)y+=Math.min(.042,(t-last)/1000)*2.5
   device.controllers.right.position.y=y
   if(y<1.22){last=t;requestAnimationFrame(lift)}
   else device.controllers.right.updateButtonValue('trigger',0)
  }
  requestAnimationFrame(lift)
 })
 await p.waitForTimeout(1020)
 const toss=await p.evaluate(()=>track.filter(x=>x[0]==='toss'))
 const f=await snap()
 const result={launch:a,aligned:b,stepped:c,racket:d,free:e,end:f,tossFrames:toss.length,release:toss[0],apex:Math.max(...toss.map(x=>x[1]))}
 fs.mkdirSync('qa/v7',{recursive:true})
 fs.writeFileSync('qa/v7/court.json',JSON.stringify(result,null,2)+'\n')
 console.log(a.eye,a.direction,b.eye,c.eye,d.held,e.held,d.main,toss[0],f.draws,f.tris)
 for(const v of [a,b]){
  assert.ok(Math.abs(v.eye[0])<.001&&Math.abs(v.eye[2]-1.79)<.001)
  assert.ok(v.direction[2]<-.999)
 }
 for(const v of [c,d,e,f])assert.deepEqual(v.rig,b.rig)
 assert.equal(d.main,'left');assert.equal(d.held,false);assert.equal(e.held,true)
 assert.ok(toss.length>3&&result.apex-toss[0][1]>.16)
 assert.deepEqual(errors,[])
 await p.context().close()
}finally{await browser.close()}
