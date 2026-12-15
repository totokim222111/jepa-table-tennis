import test from 'node:test'
import assert from 'node:assert/strict'
import {measure,restoreSizes,resizeSetting,batScale} from '../src/dimensions.js'
import {STEP,pose,preset,state,fly,serveShot,surface} from '../src/physics.js'
import {Match} from '../src/game.js'
import {styles} from '../src/athlete.js'
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' vs '+y)
test('new games and old default grips use 120%, custom sizing survives upgrades',()=>{
 const s=preset()
 assert.equal(s.batSize,120)
 resizeSetting(s,'batSize',1);near(batScale(s),1.25)
 resizeSetting(s,'batSize',-1);near(batScale(s),1.2)
 for(const batSize of [90,100,105,120]){
  const old={s:{batSize,worldSize:115},courtVersion:2}
  const s={...preset(),...old.s}
  restoreSizes(s,old)
  assert.equal(s.batSize,batSize===100?120:batSize)
  assert.equal(s.tableSize,115);assert.equal(s.tableHeight,76)
  assert.ok(!('worldSize' in s))
 }
 s.batSize=100;s.tableHeight=64;s.tableSize=125
 restoreSizes(s,{s,courtVersion:3})
 assert.equal(s.batSize,100);assert.equal(s.tableHeight,64);assert.equal(s.tableSize,125)
})
test('the surface, net and limits follow the selected height and footprint independently',()=>{
 for(const tableHeight of [60,74,76,90])for(const tableSize of [85,100,120,130]){
  const c=measure({tableSize,tableHeight})
  near(c.W*2,1.525*tableSize/100);near(c.L*2,2.74*tableSize/100)
  near(c.H,tableHeight/100+.02);near(c.NET,tableHeight/100+.1525)
  for(const [x,z,inside] of [[c.W-.001,c.L-.001,true],[c.W+.001,c.L-.001,false],[0,c.L+.001,false]]){
   const b=state();b.p.set(x,c.H-.001,z);b.v.y=-1
   assert.equal(surface(b,z,c),inside?'table':undefined)
   assert.equal(b.v.y>0,inside)
  }
  for(const clear of [true,false]){
   const b=state();b.p.set(0,c.NET+(clear?.025:0),-.015);b.v.z=6
   assert.equal(surface(b,-.023,c),clear?undefined:'net')
  }
 }
})
test('both serves bounce once per side on every footprint at lowered height',()=>{
 for(let tableSize=85;tableSize<=130;tableSize+=5){
  const c=measure({tableHeight:66,tableSize})
  for(const side of [1,-1])for(const x of [-.61,0,.61])for(const spin of [-43,0,43])for(const skill of [.04,.35,.72,.96]){
   const b=state()
   b.p.set(side===1?.317:.07,1.036+c.dy,-side*(1.565+c.dz))
   Object.assign(b,serveShot(b.p,side,x*c.scale,spin,skill,c))
   const events=[]
   for(let k=0;k<520&&events.length<2;k++){
    const z=b.p.z;fly(b,STEP)
    const event=surface(b,z,c)
    if(event==='dead')break
    if(event)events.push(event==='net'?'net':Math.sign(b.p.z))
   }
   assert.deepEqual(events,[-side,side])
  }
 }
})
test('toss validation and player positioning use the actual end line',()=>{
 for(const tableSize of [85,130])for(const tableHeight of [60,90]){
  const g=new Match({...preset(),tableSize,tableHeight},()=>{})
  g.xr=true;g.start();const {L,H,dz}=g.court
  near(g.aiZ,-1.94-dz);near(g.ball.p.z,-L-.195)
  g.score=[1,1];g.round();near(g.aiZ,-styles[0].home-dz)
  for(const [z,y,ok] of [[L-.03,H+.1,false],[L+.03,H-.05,false],[L+.03,H+.1,true]]){
   const point=pose().p.set(0,y,z)
   g.grabBall(point)
   g.ball.p.set(0,y,z);g.hand.velocity.y=2.2;g.releaseBall()
   assert.equal(g.phase,ok?'toss':'ready')
  }
 }
})
