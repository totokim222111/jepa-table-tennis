import fs from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('BrowserStation required')
const out='qa/v10/'+(process.argv[2]||'after'),url=process.argv[3]||'http://127.0.0.1:5237/'
const ids=(process.env.COURTS||'120').split('').map(Number)
fs.mkdirSync(out,{recursive:true})
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu','--ignore-gpu-blocklist']})
const report=[],errors=[],index=Number(process.env.RIVAL||0)
try{
 for(const xr of (process.env.QUICK?[false]:[false,true])){
  const ctx=await browser.newContext({viewport:{width:1344,height:756},deviceScaleFactor:1})
  const p=await ctx.newPage()
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,600))}})
  if(xr)await p.addInitScript({content:fs.readFileSync('node_modules/iwer/build/iwer.min.js','utf8')+';window.device=new IWER.XRDevice(IWER.metaQuest2,{stereoEnabled:true});device.installRuntime({forceInstall:true})'})
  await p.goto(url+'?review=1&skipIntro=1'+(process.env.OLD?'&sky=old':''))
  await p.waitForFunction(()=>document.querySelector('#start span').textContent.includes('PRESS'))
  await p.click('#start')
  await p.waitForFunction(()=>__qaHook.ui.page==='starter'&&(!__qaHook.ui.xr||__qaHook.anchor.valid))
  await p.waitForLoadState('networkidle')
  for(const id of ids){
   await p.evaluate(async([id,xr,index])=>{
    const h=__qaHook
    h.game.s.arena=id;h.arena.venue(id)
    if(!xr)await h.view({index})
    else{await h.screen('',index);h.freeze(true)}
    h.game.set('ready');h.game.server=0;h.game.aiZ=-1.98;h.game.aiX=0
    h.game.ball.p.set(.32,1.11,.58)
    h.arena.player.position.set(.28,1.017,1.49)
    h.rival.animate(h.game,1.983,.016,0,false);h.arena.update(h.game,0,false)
    h.ui.hud('','')
    h.camera.position.set(0,1.52,2.67);h.camera.lookAt(0,.94,-.05)
    h.renderer.render(h.scene,h.camera)
   },[id,xr,index])
   await p.waitForLoadState('networkidle')
   await p.waitForTimeout(230)
   if(!xr){
    const invariant=await p.evaluate(id=>{
     const h=__qaHook,g=h.game,saved=g.court
     const table=h.scene.children.find(o=>o.material?.map?.image?.width===1024&&o.material.map.image.height===2048)
     const size=()=>{
      table.geometry.computeBoundingBox()
      const {min,max}=table.geometry.boundingBox
      return [max.x-min.x,max.z-min.z,max.y]
     }
     const measured=[]
     try{
      for(const court of [2,0,1,id]){
       h.arena.venue(court)
       g.court={...saved,scale:1.25,top:.62,H:.64,dy:-.14,W:.953125,L:1.7125,dz:.3425}
       h.arena.update(g,0,false)
       measured.push(size())
      }
     }finally{
      g.court=saved;h.arena.venue(id);h.arena.update(g,0,false)
     }
     return {measured,reset:size()}
    },id)
    const same=(actual,expected)=>actual.every((x,i)=>Math.abs(x-expected[i])<.00001)
    assert.ok(invariant.measured.every(v=>same(v,[1.90625,3.425,.62]))&&same(invariant.reset,[1.525,2.74,.76]),JSON.stringify(invariant))
    for(const name of ['play','front','side']){
     const m=await p.evaluate(async(name)=>{
      const h=__qaHook,{renderer:r,camera:c,scene:s}=h
      if(name!=='play'){
       c.fov=83;c.position.set(.01,1.59,1.79);c.lookAt(name==='side'?5.9:0,name==='side'?1.7:1.45,name==='side'?-1.72:-1.92)
       c.updateProjectionMatrix()
      }
      h.arena.update(h.game,0,false)
      r.render(s,c)
      const materials=new Set(),textures=new Set()
      s.traverseVisible(o=>{if(o.material){materials.add(o.material);if(o.material.map)textures.add(o.material.map)}})
      const count=f=>[...materials].filter(f).length
      return {calls:r.info.render.calls,tris:r.info.render.triangles,unlit:count(m=>m.isMeshBasicMaterial),shader:count(m=>m.isShaderMaterial),env:count(m=>m.envMap),normal:count(m=>m.normalMap),ao:count(m=>m.aoMap),mapsMB:Math.round([...textures].reduce((n,t)=>n+(t.image?.width*t.image?.height||0)*5.33/1048576,0))}
     },name)
     report.push({id,name,...m})
     await p.screenshot({path:out+'/'+id+'-'+name+'.png'})
    }
   }else{
    const m=await p.evaluate(async budget=>{
     const h=__qaHook,r=h.renderer
     h.freeze(false)
     const frames=[],samples=[]
     let last
     await new Promise(resolve=>{
      function tick(ms){
       if(last)frames.push(ms-last)
       samples.push([r.info.render.calls,r.info.render.triangles]);last=ms
       if(frames.length<budget)r.xr.getSession().requestAnimationFrame(tick);else resolve()
      }
      r.xr.getSession().requestAnimationFrame(tick)
     })
     h.freeze(true)
     return {frames:frames.length,over50:frames.filter(t=>t>50).length,p95:[...frames].sort((a,b)=>a-b)[Math.ceil(frames.length*.95)-1],calls:Math.max(...samples.map(v=>v[0])),tris:Math.max(...samples.map(v=>v[1])),avg:frames.reduce((a,b)=>a+b,0)/frames.length,peak:Math.max(...frames)}
    },Number(process.env.FRAMES||42))
    console.log('XR',id,m);report.push({id,name:'xr',...m})
   }
  }
  await ctx.close()
 }
 fs.writeFileSync(out+'/counts.json',JSON.stringify({index,report,errors},null,2))
 console.log(report.filter(x=>x.name==='play'))
 assert.deepEqual(errors,[])
 for(const m of report.filter(x=>x.name==='xr'))assert.ok(m.calls<=100&&m.tris<300000)
}finally{await browser.close()}
