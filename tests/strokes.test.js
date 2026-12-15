import test from 'node:test'
import assert from 'node:assert/strict'
import {sampleStroke} from '../src/strokes.js'
import {speechTrack,readSpeech} from '../src/speech.js'
import {styles} from '../src/athlete.js'

test('each player reaches the annotated strike from both sides, with a continuous elbow pole',()=>{
 const a=new Float32Array(14),b=new Float32Array(14)
 for(const {wind,finish} of styles)for(const back of [true,false]){
  sampleStroke(back,0,wind,finish,a)
  assert.ok(a.subarray(0,11).every(n=>Math.abs(n)<1e-7))
  assert.ok(Math.hypot(...a.subarray(11))>.95)
  sampleStroke(back,-.05,wind,finish,a)
  sampleStroke(back,.05,wind,finish,b)
  assert.ok(a[2]<-.04&&b[2]>.04)
  assert.ok(b[7]>a[7])
  for(let t=-wind;t<finish;t+=1/360){
   sampleStroke(back,t,wind,finish,a)
   sampleStroke(back,t+1/360,wind,finish,b)
   assert.ok(a.every((n,j)=>Math.abs(n-b[j])<.12))
  }
 }
})

test('Korean voice cues close in silence and blend the five source vowel shapes',()=>{
 const samples=new Float32Array(24000)
 for(let i=0;i<5;i++)samples.fill(.7,i*4800,i*4800+2400)
 const buffer={sampleRate:24000,getChannelData:()=>samples}
 const tr=speechTrack('아, 이 우 에 오!',buffer)
 const mouth={level:0,tone:new Float32Array(5)}
 assert.deepEqual(tr.syllables,[0,1,2,3,4])
 for(let i=0;i<5;i++){
  assert.equal(readSpeech(tr,i*.2+.05,mouth),mouth)
  assert.ok(mouth.tone[i]>.85&&mouth.level>.5)
  assert.equal(readSpeech(tr,i*.2+.15,mouth).level,0)
 }
 assert.equal(readSpeech(tr,5,mouth).level,0)
})
