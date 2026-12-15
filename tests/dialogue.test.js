import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {Dialogue,events,options} from '../src/dialogue.js'
for(const id of ['chatjip','gemhwang','claude']){
 const clips=JSON.parse(fs.readFileSync('public/voice/'+id+'.json','utf8'))
 test(id+' • all 17 dialogue cues have ten or more distinct recorded options',()=>{
  const used=new Set(events.flatMap(event=>options(id,event,clips)))
  assert.deepEqual(Object.keys(clips).filter(k=>!used.has(k)),[])
  for(const event of events){
   const candidates=options(id,event,clips)
   const count=new Set(candidates.map(k=>clips[k].replace(/[^가-힣]/g,''))).size
   assert.ok(count>=10,event+' has only '+count+' for '+id)
   const voice=new Dialogue(()=>.75),bag=[]
   for(let i=0;i<candidates.length;i++)bag.push(voice.pick(id,event,clips))
   assert.equal(new Set(bag).size,bag.length)
   assert.notEqual(voice.pick(id,event,clips),bag.at(-1))
  }
 })
 test(id+' • 50% silence is drawn before consuming a line',()=>{
  const none=new Dialogue(()=>.49999)
  for(const event of events)assert.equal(none.pick(id,event,clips),null)
  assert.equal(none.used.size,0)
  let seed=3758
  const voice=new Dialogue(()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296))
  let silent=0
  for(let i=0;i<10000;i++)if(!voice.pick(id,events[i%events.length],clips))silent++
  assert.ok(silent>4750&&silent<5250)
 })
}
