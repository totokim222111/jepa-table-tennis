import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Vector3 as V} from 'three'
import {StrokeJEPA} from '../../src/stroke-model.js'
import {Match} from '../../src/game.js'
import {moveAthlete,resetAthlete} from '../../src/athlete.js'
import {pose,preset,STEP} from '../../src/physics.js'

function data(file){
 const b=readFileSync('qa/v5/'+file+'.f32')
 return new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)
}
const test=data('test'),impact=data('impacts')
const N=test.length/320,p=pose(),ball=new V(),z=new V(0,0,1),normal=new V()
const frames=new Float32Array(54),model=new StrokeJEPA()
const round=x=>+x.toFixed(4)
function accuracy(rate){
 let depth=0,time=0,err=0,wide=0,hit=0,age=0,base=0,count=0,feints=0,feintMAE=0
 // Uniform phase of last inference relative to impact on a 72Hz controller stream.
 for(let i=0;i<N;i++){
  const k=i*320,lead=1+Math.floor((i%120+.5)/120*72/rate)
  const end=k+5+(22-lead)*9
  for(let j=0;j<6;j++)for(let u=0;u<9;u++)frames[j*9+u]=test[end-(5-j)*18+u]
  const {x}=model.infer(frames),truth=test[k],error=Math.abs(x-truth)
  err+=error;age+=lead/72;depth+=Math.abs(model.depth-test[k+4]);time+=Math.abs(model.eta-test[k+1])
  if(test[k+2]){feints++;feintMAE+=error}
  if(Math.abs(truth)>.25){
   wide++
   hit+=x*truth>0
   base+=test[end+6]*truth>0
  }
  count++
 }
 return {rate,count,depthMAE:round(depth/N),timeMAE:round(time/N),ageMs:round(age*1000/N),mae:round(err/N),feints,feintMAE:round(feintMAE/feints),wide,
  signAccuracy:round(hit/wide),incomingBallSign:round(base/wide)}
}
const missing=pose();missing.p.x=5
function returns(player,read,mode='master'){
 const level=mode==='master'?4:mode==='adaptive'?0:1
 const g=new Match({...preset(),mode:1,player,level},()=>{},()=>.5)
 g.reader.model=new StrokeJEPA()
 let hits=0,reads=0,steps=0,attempt=0,fast=0,fastHits=0,pre=0,wrong=0
 for(let i=0;i<N;i++){
  const k=i*320
  // Begin in the normal ready stance. Feed only the observations before t=0.
  g.start();g.server=0;resetAthlete(g);g.set('play');g.serve=false;g.side=1
  if(read){
   for(let frame=0;frame<22;frame++){
    const j=k+5+frame*9
    p.p.fromArray(test,j);normal.fromArray(test,j+3).normalize()
    p.q.setFromUnitVectors(z,normal);ball.fromArray(test,j+6)
    g.reader.sample(g.clock,p,ball,g.skill,player)
    for(let s=0;s<5;s++){g.clock+=STEP;moveAthlete(g,STEP)}
   }
   pre+=Math.abs(g.aiX)
   if(Math.abs(g.aiX)>.025&&g.aiX*test[k]<0)wrong++
  }
  g.ball.p.fromArray(impact,9*i)
  g.ball.v.fromArray(impact,9*i+3)
  g.ball.w.fromArray(impact,9*i+6)
  g.hit(0,false)
  reads+=g.reader.reads;steps+=g.reader.steps
  const hard=test[k+3]>=9
  if(hard)fast++
  attempt++
  for(let f=0;f<140&&g.plan&&g.phase==='play';f++)g.update(1/72,missing,missing,false)
  if(g.stroke&&!g.stroke.miss){hits++;if(hard)fastHits++}
 }
 return {player,mode,read,attempt,hits,reads,steps,preMm:round(pre*1000/N),wrong,fast,fastHits}
}
const rates=[15,24,36,72].map(accuracy),games=[]
console.table(rates)
for(const i of [0,1,2])for(const r of [false,true])games.push(returns(i,r))
for(const m of ['adaptive','beginner'])games.push(returns(0,true,m))
console.table(games)
writeFileSync('qa/v5/eval.json',JSON.stringify({rates,games},null,2))
assert.equal(N,6000)
assert.ok(rates.at(-1).mae<.25)
assert.ok(games.filter(g=>g.read).every(g=>g.reads>.8*N))
