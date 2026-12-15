import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('BrowserStation required')
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}})
 await p.goto('http://127.0.0.1:5237/?review=1&skipIntro=1')
 await p.waitForFunction(()=>window.__qaHook?.rival.loaded===0)
 const result=await p.evaluate(async()=>{
  const {incoming,tick,err,bones}=await import('/tools/drills.js')
  const {variation}=await import('/src/tactics.js')
  const h=__qaHook,{rival:r,arena:a,camera:c,renderer:d,scene}=h
  await h.screen('')
  h.freeze(true)
  d.setPixelRatio(1);d.setSize(350,270,false)
  const sheets=[0,1].map(()=>{
   const canvas=document.createElement('canvas')
   canvas.width=4*350;canvas.height=6*270
   return canvas.getContext('2d')
  })
  const rows=[]
  for(let i=0;i<3;i++){
   await r.select(i)
   for(const [sid,x] of [-.28,.27].entries())for(const speed of [4.2,5.4,6.3])for(const [mode,change] of ['drop','burst','normal'].entries()){
    const g=incoming(i,x,speed)
    if(mode<2){
     const rnd=[.001,mode===0?.001:.999]
     g.rand=()=>rnd.shift()??.5
     g.plan.variation=variation(g,g.plan,1.53)
     if(g.plan.variation!==change)throw Error('Impossible '+[i,x,speed,change,g.plan.at-g.plan.go,g.plan.p.y])
     g.plan.kind=mode===0?'touch':'drive'
    }
    g.rand=()=>.5
    const end=g.plan.at
    const row={i,back:!!sid,speed,change,peak:0,late:0,prepY:0,prepZ:0,maxBend:0}
    let prev=null
    for(let j=-Math.floor(end*72);j<=24;j++){
     const t=end+j/72
     if(t-g.clock>1e-8)tick(g,r,t-g.clock)
     if(j<-30)continue
     const tip=r.racket.position,step=prev?tip.distanceTo(prev)*72:0
     row.maxBend=Math.max(row.maxBend,bones(r).bend)
     if(j>=-22&&j<=-8)row.prepY=Math.max(row.prepY,tip.y)
     if(j===-12)row.prepZ=tip.z
     if(j>=-3&&j<=0)row.late=Math.max(row.late,step)
     if(step>row.peak){row.peak=step;row.atPeak=j}
     if(j===0){
      if(!g.stroke||g.stroke.miss)throw Error('miss '+JSON.stringify(row))
      Object.assign(row,err(g,r),{atContact:step,kmh:g.ball.v.length()*3.6,spin:g.ball.w.x,impactY:tip.y,forward:tip.z-row.prepZ})
     }
     prev=tip.clone()
     const col=[-12,-5,0,8].indexOf(j)
     if(speed===5.4&&mode<2&&col>=0){
      a.update(g,0,false);a.player.visible=false
      c.position.set(-.27,1.44,g.aiZ+2.17);c.lookAt(g.aiX,1.16,g.aiZ+.28)
      c.fov=39;c.aspect=350/270;c.updateProjectionMatrix()
      d.render(scene,c)
      sheets[sid].drawImage(d.domElement,350*col,270*(i*2+mode))
     }
    }
    rows.push(row)
   }
  }
  return {rows,png:sheets.map(t=>t.canvas.toDataURL().split(',')[1])}
 })
 const {rows,png}=result
 fs.writeFileSync('qa/v5/variation-poses.json',JSON.stringify(rows,null,2))
 png.forEach((im,i)=>fs.writeFileSync('qa/v5/'+(i?'backhand':'forehand')+'-changes.png',Buffer.from(im,'base64')))
 for(let i=0;i<3;i++)for(const back of [false,true]){
  const s=rows.filter(a=>a.i===i&&a.back===back)
  console.log(i,back,...s.filter(a=>a.speed===5.4).map(a=>[a.change,+a.prepY.toFixed(2),+a.late.toFixed(2),+a.forward.toFixed(2)]),...['peak','mm','maxBend'].map(k=>Math.max(...s.map(a=>a[k])).toFixed(2)))
 }
 assert.equal(rows.length,54)
 assert.equal(rows.filter(x=>x.change!=='normal').length,36)
 assert.ok(rows.every(x=>x.mm<1&&x.facing>.7&&x.maxBend<70))
 await p.context().close()
}finally{await browser.close()}
