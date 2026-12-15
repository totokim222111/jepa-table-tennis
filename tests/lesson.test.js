import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/game.js'
import {pose,preset} from '../src/physics.js'
import {lesson,fooled} from '../src/lesson.js'
import {mousePose} from '../src/controls.js'
import {StrokeJEPA} from '../src/stroke-model.js'

const dt=1/72
function start(player,read=true){
 const events=[],g=new Match({...preset(),player},type=>events.push(type),()=>.5)
 if(read)g.reader.model=new StrokeJEPA()
 g.start(false,.31,lesson(1,1.57))
 return {g,e:g.exercise,events}
}

test('Only a sustained lift starts the second feed, with a target relative to eye height',()=>{
 assert.equal(lesson(1,.9).height,1.18)
 assert.equal(lesson(1,2.1).height,1.48)
 assert.ok(!lesson(0).guided&&!lesson(2).guided)
 const {g,e,events}=start(0),a=pose()
 a.p.y=1
 for(let i=0;i<200;i++)g.update(dt,a,a)
 assert.equal(g.phase,'ready')
 assert.ok(e.remaining>0)
 a.p.y=1.53
 for(let i=0;i<12;i++)g.update(dt,a,a)
 a.p.y=1
 g.update(dt,a,a)
 a.p.y=1.53
 for(let i=0;i<14;i++)g.update(dt,a,a)
 assert.equal(e.lifted,false)
 g.update(dt,a,a)
 assert.ok(e.lifted)
 for(let i=0;i<40;i++)g.update(dt,a,a)
 assert.equal(g.phase,'aiToss')
 assert.equal(events.filter(k=>k==='lifted').length,1)
})

function exercise(player,read,mouse=false){
 const {g,e,events}=start(player,read),a=pose(),b=pose()
 for(let i=0;i<420&&g.phase!=='review'&&g.phase!=='done';i++){
  const p=g.ball.p
  const u=g.side===1?Math.min(1,Math.max(0,(p.z-.75)/.7)):0
  b.p.set(p.x,Math.min(1.58,p.y+.48*(1-u)**2),1.49+.47*(1-u)**2)
  if(mouse){
   const fraction=g.rally===1?Math.min(1,Math.max(0,(p.z-.75)/.65)):0
   b.p.set(0,1.5-.625*fraction,1.49)
   mousePose(b,1,0,true)
  }
  g.update(dt,a,b,mouse)
  a.p.copy(b.p);a.q.copy(b.q)
 }
 assert.equal(g.phase,'review')
 return {g,e,events}
}

test('A short return after a high swing produces a measurable reversal for all three styles',()=>{
 for(const player of [0,1,2]){
  const {g,e,events}=exercise(player,true)
  assert.ok(fooled(e.hit))
  assert.ok(e.hit.forwardMs>0&&e.hit.forwardMs<220)
  assert.ok(e.frames.some(f=>f.plan?.check>0))
  const clock=g.clock,ball=g.ball.p.clone(),cues=new Set()
  let n=0,time=e.view.clock
  while(g.phase==='review'&&n++<350){
   assert.ok(e.view.clock>=time&&e.view.clock-time<=dt*e.rate+1e-6)
   assert.ok(Number.isFinite(e.view.aiZ+e.view.ball.p.y+e.view.feet[1].lift))
   time=e.view.clock
   cues.add(g.info)
   g.update(dt,pose(),pose(),false)
  }
  assert.equal(cues.size,3)
  assert.ok(n>200&&n<260)
  assert.equal(g.clock,clock)
  assert.ok(g.ball.p.equals(ball))
  assert.deepEqual(g.score,[0,0])
  assert.equal(e.frames.length,0)
  assert.equal(e.view,null)
  assert.equal(events.filter(k=>k==='drill').length,1)
 }
})

test('With prediction off the same gesture cannot trigger a scripted feint or recoil',()=>{
 const {g,e}=exercise(0,false)
 assert.equal(e.hit.high,true)
 assert.equal(fooled(e.hit),false)
 assert.ok(!e.frames.some(f=>f.plan?.check))
 g.trigger()
 assert.equal(g.phase,'done')
 assert.equal(e.view,null)
})

test('Mouse lift, lower and stop can fool the model without a click',()=>{
 const {e}=exercise(0,true,true)
 assert.ok(fooled(e.hit))
})
