import {chromium} from 'playwright'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('BrowserStation required')
const out='qa/v6/'
fs.mkdirSync(out,{recursive:true})
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const p=await browser.newPage({viewport:{width:1152,height:648}})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 await p.goto((process.argv[2]||'http://127.0.0.1:5237/')+'?review=1&skipIntro=1&bench=js')
 await p.waitForFunction(()=>document.querySelector('#start span').textContent.includes('PRESS'))
 await p.click('#start')
 await p.waitForFunction(()=>window.__qaHook?.game.reader.ready)
 await p.evaluate(async()=>{
  const h=__qaHook
  await h.screen('anticipate')
  h.freeze(true);h.act('anticipate');h.ui.stage=1;h.act('tryRead')
 })
 const shot=name=>p.screenshot({path:out+name+'.png'})
 async function move(y){
  const pos=await p.evaluate(y=>{
   const {camera,game}=__qaHook
   const v=game.ball.p.clone().set(0,y,1.49).project(camera)
   return [(1+v.x)*innerWidth*.5,(1-v.y)*innerHeight*.5]
  },y)
  await p.mouse.move(...pos)
 }
 const clip=!!process.env.RECORD_LESSON
 let frames=0,index=0
 const grab=async(count=1)=>{
  if(!clip)return
  const buffer=await p.screenshot({type:'jpeg',quality:98})
  for(let i=0;i<count;i++)fs.writeFileSync(out+'frame-'+String(index++).padStart(4,'0')+'.jpg',buffer)
 }
 const step=async()=>{
  const state=await p.evaluate(async()=>{
  const h=__qaHook,g=h.game
  h.step(1/72)
  while(g.reader.pending)await new Promise(resolve=>setTimeout(resolve,2))
  return {phase:g.phase,stage:g.exercise.stage,rally:g.rally,z:g.ball.p.z,raised:g.exercise.lifted,t:g.exercise.view?.clock-g.exercise.hit?.contact,y:h.input.current.p.y,hit:g.exercise.hit}
  })
  if(clip&&frames++%3===0)await grab()
  return state
 }
 await move(1.03)
 let state=await step()
 assert.equal(state.raised,false)
 await shot('lift')
 await grab(13)
 for(let i=1;i<=18;i++){
  await move(1.03+.47*i/18)
  await step()
 }
 for(let i=0;i<16;i++)state=await step()
 assert.equal(state.raised,true)
 await shot('raised')
 let ring=false
 for(let i=0;i<240&&state.phase!=='review'&&state.phase!=='done';i++){
  if(state.rally===1&&state.z>.35&&!ring){ring=true;await shot('target')}
  if(state.rally===1&&state.z>.75)await move(1.5-.625*Math.min(1,(state.z-.75)/.65))
  state=await step()
 }
 console.log(state)
 assert.equal(state.phase,'review')
 const report={hit:state.hit,review:[]}
 for(const [name,at] of [['retreat',-.045],['brake',.05],['recover',.23]]){
  while(state.phase==='review'&&state.t<at)state=await step()
  await shot(name)
  report.review.push(await p.evaluate(()=>{
   const {game,renderer}=__qaHook,e=game.exercise
   return {clock:e.view.clock-e.hit.contact,z:e.view.aiZ,vz:e.view.vz,cue:game.info,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}
  }))
 }
 if(clip)while(state.phase==='review')state=await step()
 else await p.keyboard.press('Space')
 await p.waitForFunction(()=>__qaHook.ui.page==='compare')
 await shot('compare')
 if(clip){
  await grab(32)
  execFileSync('ffmpeg',['-y','-loglevel','error','-framerate','24','-i',out+'frame-%04d.jpg','-frames:v',String(index),'-vcodec','libx264','-pix_fmt','yuv420p','-crf','15','-movflags','+faststart',out+'lesson.mp4'],{windowsHide:true})
 }
 assert.deepEqual(errors,[])
 fs.writeFileSync(out+'mouse.json',JSON.stringify(report,null,2)+'\n')
 const h=report.hit
 assert.ok(h.high&&h.ready&&h.lowZ<-.03&&h.turned&&h.bounce<.55)
 await p.context().close()
}finally{await browser.close()}
