import test from 'node:test'
import assert from 'node:assert/strict'
import {styles,moveAthlete,resetAthlete} from '../src/athlete.js'
import {incoming} from '../tools/drills.js'
import {pose,STEP} from '../src/physics.js'

test('a backward read loads a longer stride and delays the first forward step without editing the read',()=>{
 for(let player=0;player<3;player++){
  const reader=Object.freeze({fresh:()=>true,confidence:.8,push:-.1,step:0})
  const g={s:{player},clock:0,skill:.95,server:0,side:1,phase:'play',reader}
  resetAthlete(g)
  for(let n=0;n<160;n++){
   g.clock+=STEP;moveAthlete(g,STEP)
   assert.ok(g.feet.some(f=>f.phase===1))
  }
  const home=styles[player].home
  assert.ok(g.aiZ < -home-.145)
  const launch=plantTime=>{
   const s={...g,feet:g.feet.map(f=>({...f})),plan:{start:g.clock,go:g.clock,x:0,z:-home+.2,plantTime}}
   for(let n=1;n<=100;n++){
    s.clock+=STEP;moveAthlete(s,STEP)
    if(s.vz>.18&&s.aiZ>g.aiZ+.003)return n
   }
   assert.fail('did not push forward')
  }
  assert.ok(launch(.11)-launch(0)>=7)
  assert.equal(reader.push,-.1)
 }
})

test('same ball, three contact depths and recoveries',()=>{
 for(const x of [-.56,.075,.38]){
  const feed=styles.map((s,i)=>incoming(i,x,5.4))
  const [all,early,defend]=feed.map(g=>g.plan)
  assert.ok(early.at+.04<all.at&&all.at+.07<defend.at)
  assert.ok(early.p.z>all.p.z+.18&&all.p.z>defend.p.z+.32)
  assert.equal(defend.kind,'cut')
  for(const g of feed){
   const p=pose();p.p.x=4
   for(let j=0;j<130&&!g.stroke;j++)g.update(1/72,p,p,false)
   assert.ok(g.stroke&&!g.stroke.miss)
   assert.equal(g.stroke.back,g.s.player===2?x<.114:x>0)
   assert.equal(g.ball.w.x<0,g.s.player===2)
  }
 }
})
test('side shuffle accelerates, brakes and recovers with at least one locked foot',()=>{
 for(let i=0;i<3;i++){
  const g={s:{player:i},clock:0,skill:.65,server:0,phase:'play'}
  resetAthlete(g)
  let turn=0,braking=0,highest=0
  const count=[0,0]
  for(const [x,dz] of [[.6,.13],[-.59,-.17],[0,0]]){
   g.plan={start:g.clock,go:g.clock+.045,x,z:-styles[i].home+dz}
   for(let frame=0;frame<365;frame++){
    const prev=g.feet.map(f=>({...f})),v=g.moving
    g.clock+=STEP;moveAthlete(g,STEP)
    assert.ok(Math.abs(g.moving-v)<=(12+9*g.skill)*styles[i].accel*STEP+1e-8)
    assert.ok(g.feet.some(f=>f.phase===1))
    assert.ok(g.feet[1].x-g.feet[0].x>.21)
    g.feet.forEach((f,j)=>{
     if(f.phase===1&&prev[j].phase===1){
      assert.equal(f.x,prev[j].x);assert.equal(f.z,prev[j].z);assert.equal(f.lift,0)
     }
     if(f.phase===0)count[j]++
     highest=Math.max(highest,f.lift)
    })
    braking=Math.max(braking,g.brake);turn=Math.max(turn,Math.abs(g.moving))
   }
   assert.ok(Math.abs(g.aiX-x)<.005&&Math.abs(g.aiZ-g.plan.z)<.005)
  }
  assert.ok(turn>2&&braking>.4&&highest>.036&&count.every(n=>n>3))
 }
})
test('arcade impact recovery delays the rival without holding ball flight',()=>{
 for(let i=0;i<3;i++){
  const g=incoming(i,-.26),p=pose()
  while(!g.stroke&&g.clock<1.4)g.update(STEP,p,p,false)
  assert.ok(g.stroke&&!g.stroke.miss)
  const start=g.ball.p.z
  g.update(styles[i].hold,p,p,false)
  assert.ok(g.ball.p.z-start>.03)
 }
})

test('deep, low backhand waits for the ball to clear the blade above the table',()=>{
 const g=incoming(1,.39,7.8,1.16)
 assert.ok(g.plan.back&&!g.plan.miss)
 assert.ok(g.plan.p.y>=.846&&g.plan.p.z> -1.44)
})
