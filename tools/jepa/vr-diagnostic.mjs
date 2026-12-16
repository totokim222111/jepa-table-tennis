// From repository root, using the 5c05f63 test set and racket-only path.
// Measure single returns, not scored points or full rallies.
import fs from 'node:fs'
import {Vector3 as V} from 'three'
import {Match} from '../../src/game.js'
import {pose,preset,STEP} from '../../src/physics.js'
import {moveAthlete,resetAthlete} from '../../src/athlete.js'
import {StrokeJEPA} from '../../src/stroke-model.js'
// Same implementation and preprocessing, with archived supervised weights.
fs.mkdirSync('qa/vr-motion',{recursive:true})
const moduleCode=fs.readFileSync('src/stroke-model.js','utf8')
fs.writeFileSync('qa/vr-motion/probe-model.js',moduleCode.replace('./stroke-jepa.json','../v5/ablation/supervised.json'))
const {StrokeJEPA:Direct}=await import('../../qa/vr-motion/probe-model.js')
import {Rules} from '../../tools/jepa/rules.mjs'
const models={off:null,rules:new Rules(),supervised:new Direct(),jepa:new StrokeJEPA()}
let row
const load=name=>{const buf=fs.readFileSync(name==='impacts'?'outputs/vr-jepa-20261216/impacts.f32':'qa/v5/test.f32');return new Float32Array(buf.buffer,buf.byteOffset,buf.byteLength/4)}
const test=load('test'),impacts=load('impacts')
if(test.length!==6000*320||impacts.length!==6000*9)throw Error('Unexpected data size')
// Diagnostic only. Use hindsight for selected fields of the supervised readout,
// preserving its uncertainty and the original gates, delay and movement policy.
for (const key of ['correctX','correctDepthTime','correctAll']) {
 models[key]={infer(f){
   const m=models.supervised.infer(f)
   return {uncertainty:m.uncertainty,
     x:key==='correctDepthTime'?m.x:test[row],
     depth:key==='correctX'?m.depth:test[row+4],
     eta:key==='correctX'?m.eta:test[row+1]}
 }}
}
const missing=pose();missing.p.x=5
const a=pose(),z=new V(0,0,1),n=new V(),b=new V()
function trial(model,player){
 const g=new Match({...preset(),mode:1,level:4,player},()=>{},()=>.5)
 const r=g.reader
 r.model=models[model]
 const N=test.length/320,result=new Uint8Array(N)
 let steps=0,reversed=0,returns=0,observed=0,load=0
 for(let i=0;i<N;i++){
  row=i*320
  g.start()
  g.server=0
  resetAthlete(g)
  g.set('play')
  g.serve=false
  g.side=1
  for(let frame=0;frame<22;frame++){
   const j=row+5+frame*9
   a.p.fromArray(test,j)
   n.fromArray(test,j+3).normalize()
   a.q.setFromUnitVectors(z,n)
   b.fromArray(test,j+6)
   r.sample(g.clock,a,b,g.skill,player)
   for(let s=0;s<5;s++){g.clock+=STEP;moveAthlete(g,STEP)}
  }
  if(Math.abs(g.aiX)>.025){steps++;if(g.aiX*test[row]<0)reversed++}
  g.ball.p.fromArray(impacts,9*i)
  g.ball.v.fromArray(impacts,9*i+3)
  g.ball.w.fromArray(impacts,9*i+6)
  g.hit(0,false)
  if(g.plan?.read)observed++
  for(let f=0;f<140&&g.plan&&g.phase==='play';f++)g.update(1/72,missing,missing,false)
  if(g.stroke&&!g.stroke.miss){returns++;result[i]=1;load+=g.stroke.strain||0}
 }
 return {model,player,N,returns,steps,reversed,observed,meanReturnStrain:load/returns,result}
}
const report=[]
for(const player of [0,1,2]){
 const list=Object.keys(models).map(name=>trial(name,player))
 const ref=list.find(t=>t.model==='supervised').result
 for(const {result,...r} of list){
  r.gained=result.reduce((v,y,i)=>v+Number(y>ref[i]),0)
  r.lost=result.reduce((v,y,i)=>v+Number(y<ref[i]),0)
  report.push(r)
  console.log(r.player,r.model,r.returns,r.steps,r.reversed,r.gained,r.lost)
 }
}
fs.writeFileSync('qa/vr-motion/diagnostic.json',JSON.stringify(report,null,2)+'\n')
