import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3 as V,Quaternion,Group} from 'three'
import {CourtAnchor} from '../src/anchor.js'
import {Match} from '../src/game.js'
import {L,STEP,preset,pose,contact,state,H,fly,table} from '../src/physics.js'
import {looseBall,rollLoose} from '../src/cats.js'
const near=(a,b,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<tolerance,a+' vs '+b)
const axis=new V(0,1,0)
test('nonzero tracking origin, yaw, and scale all place the end line directly ahead',()=>{
 for(const size of [85,100,130])for(const yaw of [0,1.28,-2.84]){
  const rig=new Group(),anchor=new CourtAnchor(rig,{...preset(),tableSize:size})
  const point=new V(1.31,1.66,-2.31),q=new Quaternion().setFromAxisAngle(axis,yaw)
  anchor.requested=true;anchor.place(point,q,true)
  const viewer=point.clone().applyMatrix4(rig.matrixWorld)
  near(viewer.x,0);near(viewer.z-L*size/100,.42);near(viewer.y,1.66);near(rig.scale.x,1)
  near(new V(0,0,-1).applyQuaternion(q).applyQuaternion(rig.quaternion).z,-1)
  const baseline=rig.matrixWorld.clone()
  point.x+=.3
  for(let i=0;i<120;i++)anchor.place(point,q,false)
  assert.ok(rig.matrixWorld.equals(baseline))
  const before=point.clone().applyMatrix4(rig.matrixWorld)
  anchor.shiftEndLine(.137)
  before.z+=.137
  near(before.distanceTo(anchor.previous),0)
  near(point.clone().applyMatrix4(rig.matrixWorld).distanceTo(before),0)
  anchor.reset();anchor.place(new V(0,1.61,0),new Quaternion(),false)
  near(before.distanceTo(anchor.previous),0)
 }
})
function manual(hand=1){
 const g=new Match({...preset(),hand},()=>{})
 g.xr=true;g.start(false,.12);g.score=[1,1];g.round()
 assert.equal(g.server,0)
 return g
}
test('only holding the free trigger attaches a ball, a bad toss can be retried and no automatic strike follows',()=>{
 for(const hand of [-1,1])for(const hz of [72,90]){
  const g=manual(hand),p=pose(),free=new V(-.23*hand,.91,1.55)
  p.p.x=2;g.trigger()
  assert.equal(g.phase,'ready')
  assert.ok(g.grabBall(free))
  g.releaseBall();assert.equal(g.phase,'ready')
  assert.ok(g.grabBall(free))
  for(let k=0;k<7;k++){free.y+=2.25/hz;g.update(1/hz,p,p,false,free)}
  near(g.ball.p.y,free.y+.055)
  g.releaseBall()
  assert.equal(g.phase,'toss');near(g.ball.v.y,2.25)
  for(let k=0;k<hz&&g.phase==='toss';k++)g.update(1/hz,p,p,false,free)
  assert.ok(g.apex-g.launch>=.16)
  assert.equal(g.hits,0);assert.equal(g.reason,'서브 헛스윙')
 }
})
test('a descending toss is struck by an actual sweep, without auto serve',()=>{
 const g=manual(),p=pose(),a=pose(),hand=new V(.23,.78,1.57)
 p.p.set(.23,1,1.66);a.p.copy(p.p)
 g.grabBall(hand)
 for(let k=0;k<7;k++){hand.y+=2.22/72;g.update(1/72,p,p,false,hand)}
 g.releaseBall()
 while(g.phase==='toss'&&g.ball.v.y>-.98)g.update(1/72,p,p,false,hand)
 for(let k=0;k<5&&g.phase==='toss';k++){
  p.p.y=a.p.y=g.ball.p.y;p.p.z-=.035
  g.update(1/72,a,p,false,hand);a.p.copy(p.p)
 }
 assert.equal(g.phase,'play');assert.equal(g.side,0)
 assert.ok(g.lastHit.power>0&&g.ball.v.z<0)
})
function testShot(r,options={},speed=0,x=0){
 const s=Object.assign(preset(),options)
 s.fh[0]=r
 const b=state(),a=pose(),c=pose()
 b.p.set(x,0,-.015);b.v.z=6;b.w.x=180
 c.p.set(0,speed*.65*STEP,-speed*STEP)
 const hit=contact(b,new V(x,0,-.037),a,c,STEP,s,0,50)
 return {spin:b.w.x,speed:-b.v.z,hit}
}
test('sponge bounce, acceleration, pips and hit area are physically separate',()=>{
 assert.ok(testShot(0,{rebound:125}).speed>testShot(0,{rebound:80}).speed)
 near(testShot(0,{acceleration:140}).speed,testShot(0,{acceleration:65}).speed)
 assert.ok(testShot(0,{acceleration:140},4).speed>testShot(0,{acceleration:70},4).speed)
 assert.ok(testShot(4,{},3).spin>testShot(3,{},3).spin)
 assert.ok(testShot(3,{},3).spin>testShot(2,{},3).spin)
 assert.equal(testShot(1,{batSize:100},0,.093).hit,undefined)
 assert.ok(testShot(1,{},0,.093).hit)
 assert.equal(testShot(1,{batSize:120},0,.103).hit,undefined)
 assert.ok(testShot(1,{batSize:125},0,.103).hit)
 const b=state();b.p.y=H+.30
 let apex=0
 for(let i=0;i<200;i++){
  fly(b,STEP);if(b.p.y<H)table(b)
  if(b.v.y>0)apex=Math.max(apex,b.p.y-H)
 }
 near(apex,.23,.01)
})
test('loose ball chase does not mutate the live ball',()=>{
 const g=manual();g.winner=1;g.ball.p.set(1.4,.3,0);g.ball.v.set(3,1,0)
 const ball=looseBall(g)
 for(let t=0;t<120;t++)rollLoose(ball,1/72)
 assert.ok(ball.p.x>1.5&&ball.p.y<.12);near(g.ball.p.x,1.4);near(g.ball.p.y,.3)
})
