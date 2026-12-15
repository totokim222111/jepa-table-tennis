import fs from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('BrowserStation required')
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'})
try{
 const p=await browser.newPage()
 await p.goto((process.argv[2]||'http://127.0.0.1:5237/')+'voice/chatjip.json')
 const files=await p.evaluate(async()=>{
  const decoder=new OfflineAudioContext(1,48000,48000),clips=[]
  for(const role of ['chatjip','gemhwang','claude']){
   const base='/voice/'+role
   const meta=await (await fetch(base+'.json')).json()
   for(const [key,text] of Object.entries(meta)){
    const response=await fetch(base+'-'+key+'.ogg')
    if(!response.ok)throw Error('missing '+role+key)
    const buf=await decoder.decodeAudioData(await response.arrayBuffer())
    const pcm=buf.getChannelData(0)
    let peak=0,energy=0
    for(const f of pcm){peak=Math.max(peak,Math.abs(f));energy+=f*f}
    clips.push({role,key,text,seconds:buf.duration,peak,rms:Math.sqrt(energy/pcm.length)})
   }
  }
  return clips
 })
 fs.writeFileSync('qa/v5/voice-decoded.json',JSON.stringify(files,null,2))
 console.log(files.length,'decoded',Math.min(...files.map(v=>v.rms)),Math.max(...files.map(v=>v.peak)))
 assert.equal(files.length,57);assert.ok(files.every(v=>v.rms>.003&&v.peak<1&&v.seconds>.09))
 await p.context().close()
}finally{await browser.close()}
