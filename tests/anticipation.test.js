import test from 'node:test'
import assert from 'node:assert/strict'
import {StrokeJEPA} from '../src/stroke-model.js'
import {StrokeReader,cadence} from '../src/anticipation.js'
import {Match} from '../src/game.js'
import {pose,preset,STEP,aim} from '../src/physics.js'
import {moveAthlete,resetAthlete} from '../src/athlete.js'
import vector from './jepa-vector.json' with {type:'json'}

test('client predicts the same location and uncertainty as PyTorch',()=>{
 const m=new StrokeJEPA().infer(vector.features)
 assert.ok(Math.abs(m.x-vector.x)<1e-5)
 assert.ok(Math.abs(m.uncertainty-vector.uncertainty)<1e-5)
 assert.ok(Math.abs(m.depth-vector.depth)<1e-5&&Math.abs(m.eta-vector.eta)<1e-5)
})

function prefix(style=0,skill=.95,sign=1){
 const g=new Match({...preset(),player:style},()=>{},()=>.7)
 g.reader.model=new StrokeJEPA()
 g.start(false,skill);g.server=0;resetAthlete(g);g.set('play');g.serve=false;g.side=1
 const a=pose()
 a.q.y=-.08*sign;a.q.w=Math.sqrt(1-.08**2)
 for(let i=-30;i<0;i++){
  a.p.set(.08,1,1.52-.7*i/72)
  g.ball.p.set(.08,1,1.49+3.57*i/72)
  g.reader.sample(g.clock,a,g.ball.p,g.skill,style)
  for(let k=0;k<5;k++){g.clock+=STEP;moveAthlete(g,STEP)}
 }
 return g
}
test('commitment depends on face, confidence, style and skill',()=>{
 const gp=prefix(),gem=prefix(1),claude=prefix(2),low=prefix(0,.1),reverse=prefix(0,.95,-1)
 assert.ok(reverse.aiX<-.03&&gp.aiX>.03)
 assert.ok(gem.reader.step>gp.reader.step&&gp.reader.step>claude.reader.step)
 assert.ok(low.reader.inferences<gp.reader.inferences&&low.aiX<gp.aiX)
 assert.deepEqual([.1,.31,.72,.95].map(cadence),[15,18,24,36])
})
test('a late reversal cannot change the step until the reaction delay, then requires braking',()=>{
 const a=prefix(),b=prefix()
 for(const g of [a,b]){
  g.ball.p.set(.08,1,1.49)
  g.ball.v.copy(aim(g.ball.p,g===a?.49:-.49,-.88,g.ball.w,6))
  g.hit(0,false)
 }
 assert.ok(a.plan.x>0&&b.plan.x<0&&a.plan.read>0)
 assert.equal(a.plan.lead,b.plan.lead)
 while(a.clock+STEP<a.plan.go){
  for(const g of [a,b]){g.clock+=STEP;moveAthlete(g,STEP)}
  assert.equal(a.aiX,b.aiX)
  assert.equal(a.moving,b.moving)
 }
 assert.ok(b.moving>0)
 let brake=0
 for(let i=0;i<34;i++){b.clock+=STEP;moveAthlete(b,STEP);brake=Math.max(brake,b.brake)}
 assert.ok(b.moving<0&&brake>0)
})
test('history resamples an irregular stream, expires after a gap and never spans points',()=>{
 const r=new StrokeReader(),a=pose(),b=pose().p
 r.model=new StrokeJEPA()
 for(let i=0;i<57;i++){
  const t=i/110+(i%2)*.002
  a.p.set(t,1,2-t);b.set(0,1,t)
  r.sample(t,a,b,.95,0)
  if(i===56){
   assert.ok(r.window(t))
   for(let j=0;j<6;j++)assert.ok(Math.abs(r.context[j*9]-(t-(5-j)/36))<1e-6)
  }
 }
 r.sample(.9,a,b,.95,0)
 assert.equal(r.count,1)
 assert.ok(!r.window(.9)&&!r.fresh(.9))
 const g=prefix()
 g.end(1,'');g.round()
 assert.equal(g.reader.count,0)
 assert.equal(g.reader.step,0)
})
test('a live match consumes only incoming frames and lessons do not run the predictor',()=>{
 for(const lesson of [false,true]){
  const g=new Match({...preset(),level:4},()=>{},()=>.5)
  g.reader.model=new StrokeJEPA()
  g.start(lesson)
  const a=pose(),b=pose()
  for(let i=0;i<240&&!g.hits;i++){
   const p=g.ball.p
   b.p.set(p.x,p.y,1.52-Math.max(0,p.z-1.05)*.51)
   const before=g.reader.inferences
   g.update(1/72,a,b,false)
   if(g.hits)assert.equal(g.reader.inferences,before)
   a.p.copy(b.p)
  }
  assert.equal(g.hits,1)
  assert.equal(g.reader.reads,lesson?0:1)
  if(lesson)assert.equal(g.reader.inferences,0)
 }
})
