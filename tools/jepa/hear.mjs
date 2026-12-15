import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('BrowserStation required')
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'})
try{
 const p=await browser.newPage()
 await p.goto('http://127.0.0.1:5237/src/foley.json',{waitUntil:'domcontentloaded'}).catch(()=>{})
 const {data,log}=await p.evaluate(async()=>{
  const {Mixer}=await import('/src/sound.js')
  const {impactProfile}=await import('/src/feedback.js')
  const m=new Mixer({effects:85})
  const c=m.ctx=new OfflineAudioContext(2,48000*9,48000)
  m.out=c.createGain();m.out.gain.value=.78;m.out.connect(c.destination)
  m.loadEffects();await m.loadingFX
  const tests=[{power:2,rawSpeed:2},{power:4,serve:true},{power:5},{power:7,swing:0},{power:6,lift:3,slip:6},{power:5,lift:-2,slip:8},{power:10,rawSpeed:17,swing:7},{power:6,radius:.88},{power:7,edge:true},'table','edge','net','tape','floor','swing']
  let seed=41534
  Math.random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
  const log=tests.map((test,i)=>{
   const d={p:{x:i>8?(i%2?.55:-.55):0,z:1},rawSpeed:6,speed:5,swing:1.3,rubber:1,...(typeof test==='object'?test:{})}
   let key='hit'
   if(typeof test!=='string')d.profile=impactProfile(d)
   else if(test==='edge'){key='table';d.edge=true}
   else if(test==='tape'){key='net';d.tape=true}
   else key=test
   m.sound(key,d,i*.59+.10)
   return {category:d.profile?.kind??test,seconds:+(i*.59+.10).toFixed(2),haptic:d.profile?.haptic}
  })
  const b=await c.startRendering(),l=b.getChannelData(0),r=b.getChannelData(1)
  const pcm=new Int16Array(l.length*2)
  for(let i=0;i<l.length;i++){
   pcm[i*2]=l[i]*32767;pcm[i*2+1]=r[i]*32767
   const j=Math.floor(i/(.59*48000))
   if(log[j])log[j].peak=Math.max(log[j].peak||0,Math.abs(l[i]),Math.abs(r[i]))
  }
  let s='',raw=new Uint8Array(pcm.buffer)
  for(let i=0;i<raw.length;i+=16384)s+=String.fromCharCode(...raw.subarray(i,i+16384))
  return {data:btoa(s),log}
 })
 console.log(log.map(x=>[x.category,+x.peak.toFixed(3)]))
 assert.ok(log.every(x=>x.peak>.01&&x.peak<1))
 fs.writeFileSync('qa/v5/audio.json',JSON.stringify(log,null,2))
 execFileSync('ffmpeg',['-loglevel','error','-y','-f','s16le','-ar','48000','-ac','2','-i','-','qa/v5/foley.wav'],{input:Buffer.from(data,'base64')})
 await p.context().close()
}finally{await browser.close()}
