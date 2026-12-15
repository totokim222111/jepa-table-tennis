import test from 'node:test'
import assert from 'node:assert/strict'
import {pose,preset} from '../src/physics.js'
import {Match} from '../src/game.js'
import {StrokeJEPA} from '../src/stroke-model.js'
import {connect,stats} from '../src/worker-client.js'
import {StrokeReader} from '../src/anticipation.js'
import {styles} from '../src/athlete.js'

test('one worker request at a time, post-contact results discarded and no model needed on error',()=>{
 const reader=new StrokeReader()
 let requests=0
 const worker={postMessage(m){if(m.frames)requests++},terminate(){}}
 connect(reader,worker)
 worker.onmessage({data:{ready:true,engine:'JS'}})
 const a=pose(),b=pose()
 function feed(t){
  for(let j=-21;j<=-1;j++){
   a.p.set(0,1,1.52-j/72)
   b.p.set(0,1,1.49+3.5*j/72)
   reader.sample(t+j/72,a,b.p,.95,2)
  }
 }
 feed(1)
 assert.equal(requests,1)
 assert.ok(reader.skipped>0)
 reader.clear()
 const data={cost:.4,x:.7,depth:.81,eta:.33,uncertainty:.18}
 worker.onmessage({data})
 assert.equal(reader.stale,1)
 assert.equal(reader.push,0)
 feed(2)
 reader.pending.sent-=100
 worker.onmessage({data})
 assert.equal(reader.stale,2)
 assert.ok(!reader.fresh(2))
 for(let i=3;i<=5;i++){
  reader.clear();feed(i)
  reader.pending.sent=performance.now()
  worker.onmessage({data:{...data,cost:2.5}})
 }
 assert.equal(stats(reader).limit,24)
 assert.equal(stats(reader).over2,3)
 worker.onerror()
 assert.equal(reader.engine,'off')
 assert.equal(reader.step,0)
})
test('identical serve, high preparation and soft touch draw Claude back then forward',()=>{
 function replay(lift,stage){
  const g=new Match({...preset(),player:2},()=>{},()=>.5)
  g.reader.model=new StrokeJEPA()
  g.start(false,.31,{stage})
  let after=0,brake=0
  const a=pose(),b=pose()
  for(let j=0;j<500&&g.phase!=='done';j++){
   const p=g.ball.p,u=g.side===1?Math.min(1,Math.max(0,(p.z-.75)/.7)):0
   b.p.set(p.x,p.y+(lift?.48*(1-u)**2:0),1.49+(lift?.47:.16)*(1-u)**2)
   g.update(1/72,a,b,true)
   a.p.copy(b.p)
   if(g.rally===2){after=Math.max(after,g.aiZ+styles[2].home);brake=Math.max(brake,g.brake)}
  }
  assert.equal(g.phase,'done')
  assert.deepEqual(g.score,[0,0])
  return {...g.exercise.hit,after,brake}
 }
 const a=replay(false,0),b=replay(true,1)
 assert.ok(b.ready&&b.z<a.z-.10&&b.push<0&&b.bounce<.5)
 assert.ok(b.after>.5&&b.brake>.3)
 assert.deepEqual(replay(true,0),b,'changing the exercise label may never change the response')
})
