import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('BrowserStation required')
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu','--ignore-gpu-blocklist']})
// The original live-memory benchmark is part of a checksummed release.
const url=process.argv[2]||'http://127.0.0.1:5268/'
const folder='qa/vr-motion/'
fs.mkdirSync(folder,{recursive:true})
const output={}
try{
 for(const engine of ['js','onnx']){
  const page=await browser.newPage()
  const samples=[]
  output[engine]=samples
  await page.goto(url+'?review=1&skipIntro=1&bench='+engine)
  const ready=async()=>{
   await page.waitForFunction(()=>window.__qaHook?.game.reader.ready&&__qaHook.rival.loaded===0&&document.querySelector('#start span').textContent.includes('PRESS'),undefined,{timeout:55000})
   await page.waitForTimeout(450)
   await page.evaluate(()=>__qaHook.freeze(true))
  }
  const click=async name=>page.evaluate(name=>{const b=[...__qaHook.ui.access.children].find(a=>a.textContent===name); if(!b)throw Error('missing '+name);b.click()},name)
  await ready()
  await page.evaluate(()=>__qaHook.screen('settings'))
  await click('스윙 기억');await click('기록할 곳 증가')
  await page.waitForFunction(()=>__qaHook.ui.slotText.includes('0 / 16'))
  await click('플레이어 1 사용')
  for(const [name,slot,sequence] of [
   ['initial',1,Array(5).fill('soft')],['restored',1,['soft']],['switch',1,['fast','fast','fast','fast','soft']],
   ['separate',2,['soft']],['deleted',1,['soft']],['preserved',2,['soft']]
  ]){
   await page.reload();await ready()
   if(name==='deleted'){
    await page.evaluate(()=>__qaHook.screen('settings'))
    await click('스윙 기억  P1')
    await page.waitForFunction(()=>__qaHook.ui.slotText.includes('11 / 16'))
    const download=page.waitForEvent('download')
    await click('기록 내보내기')
    const snap=JSON.parse(fs.readFileSync(await (await download).path(),'utf8'))
    assert.equal(snap.shots.length,11)
    assert.equal(snap.shots[0].samples[0].v.length,32)
    assert.deepEqual(Object.keys(snap.shots[0].samples[0]),['v'])
    await click('기록 삭제');await click('이 기록 지우기')
    await page.waitForFunction(()=>__qaHook.ui.slotText.includes('0 / 16'))
    await page.reload();await ready()
   }
   const results=await page.evaluate(async({slot,sequence})=>{
    const h=window.__qaHook,g=h.game,r=g.reader
    h.freeze(true)
    if(g.s.slot!==1)throw Error('profile selection lost')
    Object.assign(g.s,{slot,level:4,player:2,mode:1,assist:0})
    g.rand=()=>.5;g.start(false)
    const wait=async test=>{for(let i=0;i<1000;i++){if(test())return;await new Promise(resolve=>setTimeout(resolve,2))}throw Error('storage timed out')}
    await wait(()=>r.storage?.slot===slot&&!r.storage.error)
    const loaded=r.storage.count
    const a={p:g.ball.p.clone(),q:h.input.current.q.clone().identity()},b={p:a.p.clone(),q:a.q.clone()}
    // Invert the default right-handed bat mapping for the synthetic grip.
    const head={p:a.p.clone().set(0,1.58,1.79),q:a.q.clone().identity()}
    const free={p:a.p.clone().set(-.28,1.23,1.45),q:a.q.clone().identity()}
    const grip={p:a.p.clone(),q:a.q.clone().identity()}
    const invBase=a.q.clone().setFromEuler(h.camera.rotation.clone().set(-.24,.02,.28,'XYZ')).invert()
    if(g.s.hand!==1||g.s.grip!==0||g.s.batSize!==120||g.s.xyz.some(v=>v!==0))throw Error('non-default grip')
    const offset=b.p.clone()
    // In this experiment only, repeat the exact exercise serve in standard mode.
    const strike=g.aiStrike.bind(g)
    g.aiStrike=serving=>{
     if(serving)g.exercise={stage:0}
     strike(serving);g.exercise=null
    }
    const rows=[]
    for(const type of sequence){
     g.score=[0,0];g.tries=0;g.round()
     const row={type}
     for(let j=0;j<450&&g.rally<3&&g.phase!=='break';j++){
      const p=g.ball.p,u=g.side===1?Math.min(1,Math.max(0,(p.z-.75)/.7)):0
      const fast=type==='fast',v=Math.max(0,(u-.73)/.27)
      b.p.set(p.x,p.y+.48*(1-u)**2,1.49+.47*(1-u)**2-(fast?.21*v*v:.1*v))
      const pitch=(fast?.125:.325)*Math.min(1,Math.max(0,(u-.66)/.2))
      b.q.set(Math.sin(pitch/2),0,0,Math.cos(pitch/2))
      const before=g.rally
      grip.q.copy(b.q).multiply(invBase)
      grip.p.copy(b.p).sub(offset.set(0,.124*1.2,0).applyQuaternion(b.q))
      free.p.x=-.28-.06*(1-u);free.p.y=1.14+.13*(1-u)
      g.update(1/72,a,b,false,free.p,false,{head,grip,free})
      if(before===1&&g.rally===2)Object.assign(row,{cm:(g.aiZ+2.32)*100,trust:g.plan?.trust,kmh:g.ball.v.length()*3.6})
      a.p.copy(b.p);a.q.copy(b.q)
      for(let wait=0;r.pending&&wait<200;wait++)await new Promise(resolve=>setTimeout(resolve,1))
     }
     await wait(()=>r.storage.count===loaded+rows.length+1)
     rows.push({...row,count:r.storage.count,returnSpeed:g.rally===3?g.ball.v.length()*3.6:null})
    }
    return {loaded,rows,stats:h.stats().jepa}
   },{slot,sequence})
   samples.push({name,slot,...results})
   console.log(engine,name,results.loaded,results.stats.stale,results.rows.map(r=>+r.cm.toFixed(2)))
   assert.equal(results.stats.engine,engine.toUpperCase())
   assert.equal(results.stats.learned,sequence.length)
   assert.ok(results.stats.bodyReads>0)
  }
  await page.context().close()
  const [initial,restored,switched,separate,deleted,preserved]=samples
  assert.deepEqual(samples.map(x=>x.loaded),[0,5,6,0,0,1])
  assert.ok(initial.rows[0].cm<0&&restored.rows[0].cm>0)
  assert.ok(restored.rows[0].cm-initial.rows[0].cm>20)
  assert.ok(Math.abs(preserved.rows[0].cm-initial.rows[1].cm)<.01)
  assert.ok(switched.rows[0].cm>10&&switched.rows[3].cm<switched.rows[0].cm-7)
  assert.ok(Math.abs(initial.rows[0].cm-deleted.rows[0].cm)<.01)
  assert.ok(Math.abs(initial.rows[0].cm-separate.rows[0].cm)<.01)
 }
}finally{
 await browser.close()
 fs.writeFileSync(folder+'memory.json',JSON.stringify(output,null,2))
}
