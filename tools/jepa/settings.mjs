import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('BrowserStation required')
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu','--ignore-gpu-blocklist']})
const url=(process.argv[2]||'http://127.0.0.1:5237/')+'?review=1&skipIntro=1&bench=js'
fs.mkdirSync('qa/v8',{recursive:true})
try{
 for(const xr of [false,true]){
  // A temporary context with synthetic saves only. Never use a human profile.
  const ctx=await browser.newContext({viewport:{width:1200,height:800}})
  const p=await ctx.newPage(),errors=[]
  p.on('pageerror',err=>{errors.push(err.message);console.log('pageerror',err.message)})
  if(xr)await p.addInitScript({content:fs.readFileSync('node_modules/iwer/build/iwer.min.js','utf8')+';window.device=new IWER.XRDevice(IWER.metaQuest2,{stereoEnabled:true});device.installRuntime({forceInstall:true})'})
  const click=async name=>p.evaluate(name=>{
   const b=[...__qaHook.ui.access.children].find(n=>n.textContent===name)
   if(!b)throw Error('missing '+name+' on '+__qaHook.ui.page)
   b.click()
  },name)
  const screen=page=>p.waitForFunction(page=>__qaHook.ui.page===page,page,{timeout:12000})
  const start=async()=>{
   await p.waitForFunction(()=>document.querySelector('#start span').textContent.includes('PRESS')&&__qaHook.game.reader.ready)
   await p.click('#start')
   await p.waitForFunction(()=>__qaHook.ui.page&&(!__qaHook.ui.xr||__qaHook.anchor.valid))
  }
  const snap=async()=>{
   await p.waitForTimeout(310)
   return p.evaluate(()=>{
    const {game:g,scene,arena,rig,anchor,renderer}=__qaHook
    const top=scene.children.find(m=>m.material?.map?.image?.width===1024&&m.material.map.image.height===2048&&m.geometry?.attributes.position.count===6)
    if(!top)throw Error('missing table surface')
    top.geometry.computeBoundingBox()
    const {min,max}=top.geometry.boundingBox
    return {width:max.x-min.x,length:max.z-min.z,y:max.y,bat:arena.player.scale.x,
     eye:anchor.previous.toArray(),rig:rig.scale.toArray(),calls:renderer.info.render.calls,
     table:g.s.tableSize,height:g.s.tableHeight,batSize:g.s.batSize}
   })
  }
  const check=async(w,h,r)=>{
   const d=await snap()
   console.log(xr?'XR':'desktop',JSON.stringify(d))
   for(const [x,y] of [[d.table,w],[d.width,1.525*w/100],[d.length,2.74*w/100],[d.y,h/100],[d.height,h],[d.bat,r/100],[d.batSize,r]])assert.ok(Math.abs(x-y)<.00001,x+' vs '+y)
   if(xr){assert.deepEqual(d.rig,[1,1,1]);assert.ok(Math.abs(d.eye[2]-1.37*w/100-.42)<.0001)}
  }
  const capture=async name=>{if(!xr)await p.locator('#menu').screenshot({path:'qa/v8/'+name+'.png'})}
  await p.goto(url)
  await p.evaluate(()=>{
   localStorage.setItem('other-app','untouched')
   localStorage.setItem('shift-2',JSON.stringify({s:{worldSize:115,batSize:100,slot:2,volume:45},courtVersion:2,desktop:true,vr:true,skill:.65,record:1888,anticipation:true,grip1:{xyz:[1,2,3,4,5,6],grip:1}}))
  })
  await p.reload();await start();await screen('lobby');await check(115,76,120)
  await click('코트·타구감');await click('상판 가로·세로 증가');await click('라켓 크기 증가')
  await click('설정 적용');await check(120,76,125)
  await click('코트·타구감');await click('탁구대 높이 감소');await click('탁구대 높이 감소')
  await capture('court');await click('설정 적용');await check(120,74,125)
  await click('코트·타구감');await click('기본값');await p.evaluate(()=>__qaHook.act('back'));await check(120,74,125)
  if(!xr){await p.reload();await start();await screen('lobby');await check(120,74,125)}
  await click('환경 설정');await capture('settings')
  await p.evaluate(async()=>{
   const req=indexedDB.open('jepa-player-v1',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('players')
   const db=await new Promise((ok,fail)=>{req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(req.error)})
   const tx=db.transaction('players','readwrite')
   for(const slot of [1,2,3])tx.objectStore('players').put({version:'stroke-32-a',shots:[],stats:[[slot,{n:3,bias:.21}]]},slot)
   await new Promise((ok,fail)=>{tx.oncomplete=ok;tx.onabort=fail})
   window.testStore=db
  })
  const stored=()=>p.evaluate(async()=>{
   const req=testStore.transaction('players').objectStore('players').count()
   return new Promise((ok,fail)=>{req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(req.error)})
  })
  await click('튜토리얼 다시 하기');await screen('starter');await click('라켓 맞추기  ▶');await screen('fit')
  await click('다음  ▶');await screen('anticipate');await click('경기 안내');await screen('rules')
  await click('한 세트 배우기');await p.waitForFunction(()=>__qaHook.game.tutorial&&!__qaHook.ui.page)
  await p.evaluate(()=>__qaHook.act('pause'));await click('대전 선택으로');await click('환경 설정')
  await click('저장 내역 완전 초기화');await screen('wipe');await capture('wipe')
  await click('취소');await screen('settings');assert.equal(await stored(),3)
  const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('shift-2')))
  assert.equal(saved.record,1888);assert.equal(saved.skill,.65);assert.equal(saved.s.batSize,125);assert.equal(saved.s.slot,2)
  await click('저장 내역 완전 초기화');await click('모두 지우고 처음부터')
  await screen('starter')
  await check(100,76,120)
  assert.equal(await stored(),0)
  assert.ok(await p.evaluate(()=>localStorage.getItem('shift-2')===null&&localStorage.getItem('other-app')==='untouched'&&__qaHook.game.s.slot===0&&__qaHook.ui.skill===.12&&__qaHook.ui.record===0&&__qaHook.ui.xr===!!window.device))
  await click('라켓 맞추기  ▶');await click('다음  ▶');await click('대전 선택으로')
  const reset=await p.evaluate(()=>JSON.parse(localStorage.getItem('shift-2')))
  assert.ok(!reset.grip1&&reset.record===0&&reset.s.volume===75&&reset.courtVersion===3)
  await click('경기 시작');await p.waitForFunction(()=>__qaHook.game.phase==='play')
  for(const duringBreak of [false,true]){
   await p.evaluate(duringBreak=>{
    const h=__qaHook,g=h.game
    g.score=[4,3]
    if(duringBreak){g.set('break');g.winner=1;g.plan=null}
    h.act('pause')
   },duringBreak)
   await click('환경 설정');await click('코트와 타구감')
   await click('상판 가로·세로 증가');await click('탁구대 높이 감소')
   await click('설정 적용');await click('저장');await screen('pause')
   assert.deepEqual(await p.evaluate(()=>[__qaHook.game.score,__qaHook.game.phase]),[[4,3],duringBreak?'break':'ready'])
   await click('계속하기');await p.waitForTimeout(230)
   assert.ok(await p.evaluate(()=>__qaHook.game.feet.length===2))
  }
  await check(110,74,120)
  assert.deepEqual(errors,[])
  await ctx.close()
  console.log('replay, cancel, erase, resume passed',xr)
 }
}finally{await browser.close()}
