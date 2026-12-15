import test from 'node:test'
import assert from 'node:assert/strict'
import {series} from '../tools/jepa/rematch.mjs'
import {StrokeMemory} from '../src/stroke-memory.js'
test('conditioning in a regulation match comes from prior bounces, not a repetition counter',()=>{
 const settings={assist:0,tilt:.325,advance:.1,drive:.21,fastTilt:.125}
 const x=series(settings),fixed=series({...settings,learn:false})
 assert.equal(x[0].cm,fixed[0].cm)
 assert.equal(x[0].kmh,x[4].kmh)
 assert.ok(x[0].cm<-10&&x[4].cm>10)
 assert.ok(Math.abs(fixed[4].cm-x[0].cm)<.001)
 assert.ok(x[5].cm>10&&x[5].strain>fixed[5].strain&&x[5].speed<fixed[5].speed)
 assert.equal(x[9].learned,10)
})
test('a legal drop is remembered even when confidence was too low to commit',()=>{
 const events=[]
 const x=series({level:2,assist:0,tilt:.325,advance:.10,drive:.21,fastTilt:.125,
  emit:(type,line)=>{if(type==='talk')events.push(line)}})
 assert.equal(x[0].read,0)
 assert.equal(x[0].learned,1)
 assert.equal(x[4].learned,5)
 assert.ok(x[0].cm<-5&&x[4].cm>5)
 assert.ok(events.indexOf('fooled')>0&&events.indexOf('read')>events.indexOf('fooled'))
 const noMemory=[]
 series({level:2,learn:false,assist:0,tilt:.325,advance:.10,drive:.21,fastTilt:.125,
  emit:(type,line)=>{if(type==='talk')noMemory.push(line)}})
 assert.ok(!noMemory.includes('read'))
})
test('one vote per swing, bounded history, no cross-device interference',()=>{
 const memory=new StrokeMemory(),v=new Float32Array(32),m={x:0,eta:.27,depth:1.2,uncertainty:.2}
 for(let generation=0;generation<20;generation++){
  const q={generation,t:1,profile:1,d:.95}
  for(let i=0;i<8;i++)memory.predict(m,v,q)
  const update={...q,until:1,depth:.42,x:.25,eta:.85}
  assert.equal(memory.learn({...update,generation:-1}),false)
  assert.ok(memory.learn(update))
  assert.ok(!memory.learn(update))
 }
 assert.equal(memory.shots.length,16)
 const q={generation:21,t:1,profile:1,d:.95}
 assert.ok(memory.predict(m,v,q).depth<.6)
 assert.equal(memory.predict(m,v,{...q,profile:2}).depth,m.depth)
 assert.equal(memory.predict(m,v.fill(1),q).depth,m.depth)
 memory.reset()
 assert.equal(memory.shots.length,0)
})
