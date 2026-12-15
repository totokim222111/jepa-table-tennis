import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {incoming} from './drills.js'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('BrowserStation required')
const origin=process.argv[2]||'http://127.0.0.1:5237/'
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const p=await browser.newPage()
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(origin+'?review=1&skipIntro=1')
 await p.waitForFunction(()=>window.__qaHook?.rival.loaded===0)
 const ball=incoming(0,-.28,5.4).ball
 const rows=await p.evaluate(async({shot})=>{
  const h=__qaHook,g=h.game
  h.freeze(true)
  const rows=[]
  for(let i=0;i<3;i++){
   await h.screen('lobby',i)
   h.ui.s.level=4;h.ui.s.mode=1
   for(const test of ['drop','burst']){
    g.rand=()=>.5
    g.start()
    g.server=0;g.aiX=0;g.aiZ=-[1.99,1.74,2.32][i]
    for(const k in shot)g.ball[k].fromArray(shot[k])
    const values=[.99,.001,test==='drop'?.001:.999]
    g.rand=()=>values.shift()??.5
    g.hit(0,false)
    if(g.plan?.variation!==test)throw Error('missing variation '+test+' player '+i)
    const a={p:g.ball.p.clone().set(4,0,2),q:h.input.current.q.clone()}
    let speed
    for(let n=0;n<200;n++){
     g.update(1/72,a,a,false)
     if(!speed&&g.side===1)speed=g.ball.v.length()*3.6
     if(g.side===1&&g.bounces>0)break
    }
    rows.push({i,test,speed,variation:g.stroke?.variation,kind:g.stroke?.kind,bounces:g.bounces,net:g.net,depth:g.ball.p.z})
   }
  }
  return rows
 },{shot:{p:ball.p.toArray(),v:ball.v.toArray(),w:ball.w.toArray()}})
 console.log(rows.map(v=>[v.i,v.variation,v.kind,+v.speed.toFixed(2),+v.depth.toFixed(3)]))
 assert.equal(rows.length,6)
 assert.ok(rows.every(x=>x.bounces===1&&!x.net&&x.variation===x.test&&(x.test==='drop'?x.depth<.6&&x.kind==='touch':x.depth>.9&&x.kind==='drive')))
 assert.deepEqual(errors,[])
 fs.writeFileSync('qa/v5/online-variations.json',JSON.stringify(rows,null,2))
 await p.context().close()
}finally{await browser.close()}
