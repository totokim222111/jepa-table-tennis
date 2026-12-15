import {chromium} from 'playwright'
import fs from 'node:fs'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('BrowserStation required')
const b=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'})
try{
 const p=await b.newPage()
 p.on('pageerror',err=>console.log(err))
 await p.goto('http://127.0.0.1:5237/')
 await p.waitForFunction(()=>window.__qaHook?.rival.loaded===0)
 const r=await p.evaluate(async()=>{
  const h=__qaHook,g=h.game
  await h.screen('')
  h.freeze(true)
  const {resetAthlete}=await import('/src/athlete.js')
  const r=[]
  for(let i=0;i<3;i++){
   await h.rival.select(i);g.s.player=i
   for(let kind of ['serve','drive','cut','back','smash']){
    const back=kind==='back',serve=kind==='serve'
    for(let low of [false,true]){
     const point=g.ball.p.set(serve?.317:back?.27:-.32,serve?1.025:kind==='smash'?1.4:low?.881:1.05,serve?-1.565:low?-1.32:-1.44)
     g.set('play');g.server=serve?1:0;g.clock=2;resetAthlete(g)
     const center=serve?-1.94:point.z-(back?.482:.429)
     for(const f of g.feet)f.z+=center-g.aiZ
     g.aiZ=center;g.plan=null;g.stroke={at:2,kind,p:point,back:back||serve}
     h.rival.animate(g,2,1/72,0,false)
     const normal=point.clone().set(0,0,g.stroke.back?1:-1).applyQuaternion(h.arena.other.quaternion)
     const target=point.clone().addScaledVector(normal,-.027)
     const err=h.arena.other.position.distanceTo(target)
     r.push({i,kind,low,mm:err*1000,off:h.arena.other.position.clone().sub(target).toArray()})
    }
   }
  }
  return r
 })
 fs.writeFileSync('qa/pose.json',JSON.stringify(r,null,2))
 console.log('mean/max center error mm',r.reduce((s,t)=>s+t.mm,0)/r.length,Math.max(...r.map(t=>t.mm)))
 console.log(r.filter(t=>t.mm>12).map(t=>[t.i,t.kind,t.low,t.off.map(n=>Math.round(1000*n))]))
} finally {await b.close()}
