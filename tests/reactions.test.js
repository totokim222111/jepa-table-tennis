import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {Mixer} from '../src/sound.js'
import {cast} from '../src/game.js'

test('the three rivals can admit a wrong step and recognise a familiar drop',()=>{
 for(const [i,{id}] of cast.entries()){
  const mix=new Mixer({player:i,volume:75},(()=>{let n=0;return ()=>n++%2?0:.75})()),pool={}
  const lines=JSON.parse(fs.readFileSync('public/voice/'+id+'.json','utf8'))
  for(const [k,text] of Object.entries(lines)){
   const bytes=fs.readFileSync('public/voice/'+id+'-'+k+'.ogg')
   assert.equal(bytes.toString('ascii',0,4),'OggS')
   assert.ok(bytes.length>1024&&text.trim().length)
   pool[k]={text,buf:{duration:1}}
  }
  mix.voices.set(id,pool)
  mix.ctx={currentTime:1,createBufferSource:()=>({connect:g=>g,start(){},stop(){}}),createGain:()=>({gain:{},connect(){}})}
  mix.voice('fooled')
  assert.equal(mix.sub,lines.fooled)
  assert.ok(mix.sub.includes('속았'))
  mix.voice('read')
  assert.equal(mix.sub,lines.fooled)
  mix.ctx.currentTime+=2
  mix.voice('read')
  assert.equal(mix.sub,lines.read)
  assert.notEqual(lines.fooled,lines.read)
  mix.ctx.currentTime+=2
  mix.voice('lose')
  const old=mix.sub
  mix.ctx.currentTime+=2
  mix.voice('lose')
  if(lines.lose2)assert.notEqual(mix.sub,old)
  mix.ctx.currentTime+=3
  mix.voice('exhale')
  assert.ok(mix.sub.includes('후')||mix.sub.includes('하아')||mix.sub.includes('하,'))
  mix.ctx.currentTime+=3
  mix.voice('blocked')
  assert.ok(mix.sub.includes('막'))
 }
})
