import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3 as V} from 'three'
import {Match,server,won} from '../src/game.js'
import {mapping} from '../src/controls.js'
import {STEP,preset,fly,surface,table,contact,pose,state,serveShot,H} from '../src/physics.js'
test('two serves, deuce, win by two',()=>{
 assert.deepEqual([0,1,2,3,4,19,20,21,22].map(x=>server([10,x-10])),[1,1,0,0,1,0,1,0,1])
 assert.equal(won([11,10]),false);assert.ok(won([13,11]));assert.ok(won([0,11]))
})
test('serve path on both sides across the skill range',()=>{
 let failures=[]
 for(const side of [1,-1])for(const x of [-.61,0,.61])for(const spin of [-43,0,43])for(const skill of [.04,.35,.72,.96]){
  const b=state()
  b.p.set(side===1?.317:.07,1.036,-side*1.565)
  Object.assign(b,serveShot(b.p,side,x,spin,skill))
  const events=[]
  for(let k=0;k<500;k++){
   const z=b.p.z;fly(b,STEP)
   const e=surface(b,z)
   if(e==='dead')break
   if(e==='net')events.push('net')
   if(e==='table')events.push(Math.sign(b.p.z))
  }
  if(events.join()!=[-side,side].join())failures.push([side,x,spin,skill,events])
 }
 assert.deepEqual(failures,[])
})
test('Magnus curvature and friction from underspin change bounce',()=>{
 const a=state(),b=state()
 for(const o of [a,b]){o.v.set(0,0,-6);o.w.set(o===a?180:-180,0,0);o.p.y=H}
 fly(a,STEP);fly(b,STEP)
 assert.ok(a.p.y>b.p.y)
 a.v.y=b.v.y=-2;table(a);table(b);assert.ok(Math.abs(a.v.z)<Math.abs(b.v.z))
})
test('both blade faces, fast contact sweep, rubber dependent spin',()=>{
 function strike(r,side=1){
  const s=preset();s.fh[0]=s.bh[0]=r
  let a=pose(),b=pose(),o=state();o.p.set(0,0,-.035*side);o.v.z=-16*side
  b.p.y=.021
  const hit=contact(o,new V(0,0,.035*side),a,b,STEP,s)
  assert.equal(hit.side,side>0?'bh':'fh');assert.ok(o.v.z*side>0)
  return o.w.length()
 }
 assert.ok(strike(2)>strike(5,-1)*3)
})
test('racket freeze and 6-axis alignment for both hands',()=>{
 for(const hand of [-1,1])for(const grip of [0,1,2,3]){
  let s={...preset(),hand,grip},a=pose(),target=pose(),out=pose()
  a.q.setFromAxisAngle(new V(1,0,0),.76);mapping(s,a,target)
  a.p.set(-.045,.057,.05);a.q.setFromAxisAngle(new V(0,1,0),-.31)
  assert.ok(mapping(s,a,target,true));mapping(s,a,out)
  assert.ok(out.p.distanceTo(target.p)<.003);assert.ok(out.q.angleTo(target.q)<.018)
 }
})
test('let, miss, service fault, pause between points and adaptation',()=>{
 const g=new Match(preset(),()=>{})
 g.start();g.side=1;g.serve=true;g.net=true;g.bounces=1;g.ball.p.z=.5;g.bounce()
 assert.deepEqual(g.score,[0,0]);assert.equal(g.winner,null)
 g.round();g.side=1;g.ball.p.z=.4;g.bounce();assert.deepEqual(g.score,[1,0]);assert.ok(g.skill>.31)
 g.round();g.end(1,'');assert.deepEqual(g.score,[1,1]);assert.ok(g.skill<.35)
})
test('a complete guided set follows physical contacts, reaches summary and restarts',()=>{
 let n=98,rand=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)
 let g=new Match(preset(),()=>{},rand);g.start(true)
 const a=pose(),b=pose()
 for(let i=0;i<25000&&g.phase!=='done';i++){
  if(g.phase==='ready'&&!g.server)g.trigger()
  if(g.side===1&&g.phase==='play'&&g.score[1]<7)b.p.set(g.ball.p.x,g.ball.p.y,1.48)
  else b.p.set(.8,1,1.48)
  g.update(1/72,a,b,true);a.p.copy(b.p)
 }
 assert.equal(g.phase,'done');assert.ok(g.hits>0);assert.ok(g.maxRally>3);assert.ok(won(g.score))
 g.start(false);assert.deepEqual(g.score,[0,0])
})
