import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('BrowserStation')
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1056,height:628}})
 page.on('pageerror',e=>console.log('ERROR',e.message))
 await page.goto((process.argv[2]||'http://127.0.0.1:5237/')+'?review=1&skipIntro')
 await page.waitForFunction(()=>document.querySelector('#start span').textContent.includes('PRESS'))
 await page.click('#start')
 const results=[]
 await page.evaluate(async()=>{
 const h=__qaHook;await h.view({index:2});h.arena.venue(1)
 h.ui.hud('','');h.ui.board.visible=false;h.ui.info.visible=false
 h.camera.position.set(0,1.35,.06);h.camera.lookAt(0,1.1,-2.05)
 h.camera.fov=38;h.camera.updateProjectionMatrix()
 })
 for(const [k,x] of [-.46,.46].entries()){
  let item=await page.evaluate(async x=>{
   const {incoming}=await import('/tools/drills.js')
   const {rival,scene,camera,renderer,arena}=__qaHook
   const g=incoming(2,x,5.4),p={p:g.ball.p.clone().set(3,1,1),q:camera.quaternion.clone().identity()}
   const target=g.plan.p.clone(),back=g.plan.back
   let i=0
   for(;i<150&&!g.stroke;i++){
    g.update(1/72,p,p,false)
    rival.animate(g,g.clock,1/72,0,false)
    arena.update(g,1/72,false)
   }
   renderer.render(scene,camera)
   const bat=arena.other.position
   return {back,stroke:g.stroke?.kind,target:target.toArray(),bat:bat.toArray(),error:bat.distanceTo(target),x:g.aiX,scale:rival.root.scale.x}
  },x)
  await page.screenshot({path:'qa/v7/cut'+k+'.png'})
  assert.ok(item.scale<0&&item.stroke==='cut'&&Math.abs(item.error-.027)<.001)
  assert.equal(item.back,k===0)
  console.log(item);results.push(item)
 }
 fs.writeFileSync('qa/v7/left.json',JSON.stringify(results,null,2)+'\n')
 await page.context().close()
}finally{await browser.close()}
