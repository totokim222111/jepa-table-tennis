// Side-by-side QA capture of the running game. Step at 72 Hz and play at 30 fps.
import fs from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('BrowserStation required')
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
const encoder=spawn('ffmpeg',['-y','-v','error','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-','-pix_fmt','yuv420p','-crf','17','-preset','veryfast','-movflags','+faststart','qa/v5/shot-changes.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true})
const done=once(encoder,'exit')
let n=0
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 await p.exposeFunction('saveFrame',async jpg=>{
  const image=Buffer.from(jpg,'base64')
  if([16,54,94,211,270,415].includes(n))fs.writeFileSync('qa/v5/compare-'+n+'.jpg',image)
  n++
  if(!encoder.stdin.write(image))await once(encoder.stdin,'drain')
 })
 await p.goto('http://127.0.0.1:5237/?review=1&skipIntro=1')
 await p.waitForFunction(()=>window.__qaHook?.rival.loaded===0)
 await p.evaluate(async()=>{
  const {incoming,tick}=await import('/tools/drills.js')
  const {cast}=await import('/src/game.js')
  const h=__qaHook,{rival:r,arena:a,camera:c,renderer:d,scene}=h
  await h.screen('');h.freeze(true)
  d.setPixelRatio(1);d.setSize(640,720,false)
  const el=document.createElement('canvas'),out=el.getContext('2d')
  el.width=1280;el.height=720
  for(const i of [0,1,2]){
   h.ui.s.player=i;await r.select(i);h.ui.hud('','')
   for(const x of [-.28,.27]){
    const frames=[]
    for(let j=0;j<2;j++){
     const g=incoming(i,x,5.4)
     const values=[.99,.001,j?.99:.001]
     g.rand=()=>values.shift()??.5;g.planAI()
     if(g.plan.variation!==(j?'burst':'drop'))throw Error('unexpected stroke')
     const at=g.plan.at
     for(let k=-Math.floor(at*72);k<60;k++){
      const delta=at+k/72-g.clock
      if(delta>1e-7)tick(g,r,delta)
      if(k< -30)continue
      a.update(g,0,false);a.player.visible=false
      c.position.set(x<0?.24:-.24,1.63,1.42)
      c.lookAt(0,.91,-1.26);c.fov=38;c.aspect=640/720;c.updateProjectionMatrix()
      d.render(scene,c)
      if(j===0){frames.push(await createImageBitmap(d.domElement));continue}
      const left=frames[k+30];out.drawImage(left,0,0);left.close();out.drawImage(d.domElement,640,0)
      out.fillStyle='#09142b';out.fillRect(639,0,2,720)
      const shade=out.createLinearGradient(0,0,0,90)
      shade.addColorStop(0,'rgba(4,10,35,.9)');shade.addColorStop(1,'rgba(4,10,35,0)')
      out.fillStyle=shade;out.fillRect(0,0,1280,90)
      out.fillStyle='#fff';out.font='bold 24px "Malgun Gothic",sans-serif'
      out.fillText(cast[i].name+'   /   드롭 페인트',24,42);out.fillText(cast[i].name+'   /   급가속 드라이브',664,42)
      out.fillStyle='#ffe386';out.font='bold 19px "Malgun Gothic",sans-serif'
      out.fillText(x<0?'포핸드':'백핸드',540,41);out.fillText(x<0?'포핸드':'백핸드',1180,41)
      await saveFrame(el.toDataURL('image/jpeg',.945).split(',')[1])
     }
    }
   }
  }
 })
 await p.context().close()
}finally{encoder.stdin.end();await browser.close()}
assert.equal((await done)[0],0)
console.log(n,'frames')
assert.equal(n,540)
