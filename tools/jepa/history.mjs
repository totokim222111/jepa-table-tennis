// Forecast the sixth shot in disjoint groups. Selection uses the outcome to
// define stress tests, but the prediction only sees earlier observations.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {StrokeJEPA} from '../../src/stroke-model.js'
import {StrokeJEPA as Supervised} from '../../qa/v5/ablation/supervised.js'
import {StrokeMemory} from '../../src/stroke-memory.js'
import {state,fly,surface,STEP,clamp} from '../../src/physics.js'
const load=name=>{const b=fs.readFileSync('qa/v5/'+name+'.f32');return new Float32Array(b.buffer,b.byteOffset,b.length/4)}
const d=load('test'),output=load('impacts')
let seed=148549
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32}
const ids=Array.from({length:6000},(_,i)=>i)
for(let i=5999;i>0;i--){const j=Math.floor((i+1)*rand());[ids[i],ids[j]]=[ids[j],ids[i]]}
const old=ids.splice(0,576),short=ids.filter(i=>d[i*320+4]<.6),long=ids.filter(i=>d[i*320+4]>1)
const used=new Set()
function outcome(i){
 const b=state()
 b.p.fromArray(output,i*9);b.v.fromArray(output,i*9+3);b.w.fromArray(output,i*9+6)
 for(let step=1;step<=650;step++){
  const z=b.p.z;fly(b,STEP)
  if(surface(b,z)==='table'){
   const dt=clamp((1.54+b.p.z)/Math.max(.5,-b.v.z),0,.7)
   assert.ok(Math.abs(d[i*320+4]+b.p.z)<.001)
   return {depth:-b.p.z,x:b.p.x+b.v.x*dt,eta:step*STEP+dt}
  }
 }
 throw Error('no legal bounce '+i)
}
function predict(seq,model,offsets){
 const mem=new StrokeMemory(),input=new Float32Array(54)
 let raw,personal
 for(let j=0;j<6;j++){
  const i=seq[j]
  // 72-Hz samples, observations end at 8/72 s prior to impact.
  for(const lead of [12,10,8]){
   const f=i*320+5+(12-lead)*9
   for(let k=0;k<6;k++)input.set(d.subarray(f+k*18,f+k*18+9),9*k)
   if(offsets){
    // Smooth perturbation of preparation; displacements taper to zero
    // before the physical contact frames. The landing stays identical.
    for(let k=0;k<6;k++){
     const u=clamp((lead+10-2*k-2)/14,0,1)
     for(let axis=0;axis<3;axis++)input[9*k+axis]+=offsets[j][axis]*u*u*(3-2*u)
    }
   }
   const m=model.infer(input)
   raw=m.depth
   personal=mem.predict(m,model.buffers[1],{generation:j,profile:1,t:-lead/72,d:.95})
  }
  if(j<5)assert.ok(mem.learn({profile:1,generation:j,until:0,...outcome(i)}))
 }
 return [raw,personal.depth,personal.trust]
}
const rows=[],summary=[],supervised=new Supervised(),jepa=new StrokeJEPA()
const mean=a=>a.reduce((s,n)=>s+n,0)/a.length
function stats(a){
 const v=mean(a),h=1.96*Math.sqrt(a.reduce((s,x)=>s+(x-v)**2,0)/(a.length-1)/a.length)
 return [v,v-h,v+h]
}
for(const [group,pool,next] of [['짧게 유지',short,short],['깊게 유지',long,long],['짧다가 깊게',short,long],['깊다가 짧게',long,short],['무작위',old,old]]){
 const cases=[]
 for(let j=0;j<96;j++){
  const seq=[...pool.splice(0,5),next.shift()]
  assert.equal(seq.length,6)
  for(const id of seq){assert.ok(id!=null&&!used.has(id));used.add(id)}
  const truth=d[seq[5]*320+4]
  const [s,sa,sw]=predict(seq,supervised),[m,ma,mw]=predict(seq,jepa)
  const last5=mean(seq.slice(0,5).map(i=>d[i*320+4]))
  const values=[last5,s,sa,m,ma]
  const ae=values.map(x=>Math.abs(x-truth)*100)
  cases.push(ae)
  rows.push([group,j+1,...seq,truth,...values,sw,mw,...ae])
 }
 const err=Array.from({length:5},(_,i)=>mean(cases.map(row=>row[i])))
 const delta=(i,j)=>stats(cases.map(row=>row[i]-row[j]))
 summary.push([group,cases.length,...err,...delta(4,2),...delta(4,3)])
}
const variants=[]
const held=ids.filter(i=>!used.has(i)).slice(0,600)
assert.equal(held.length,600)
for(const amplitude of [.03,.08,.15]){
 const losses=[]
 for(const i of held){
  const seq=Array(6).fill(i)
  const delta=seq.map(()=>Array.from({length:3},()=>amplitude*(rand()*2-1)))
  const [s,sa,sw]=predict(seq,supervised,delta),[m,ma,mw]=predict(seq,jepa,delta)
  const y=d[i*320+4],err=[s,sa,m,ma].map(x=>Math.abs(y-x)*100)
  variants.push([i,amplitude*100,y,s,sa,m,ma,sw,mw,...err])
  losses.push(err)
 }
 const diff=(i,j)=>stats(losses.map(row=>row[i]-row[j]))
 summary.push(['준비 위치 ±'+(amplitude*100)+'cm',held.length,0,...[0,1,2,3].map(i=>mean(losses.map(row=>row[i]))),...diff(3,1),...diff(3,2)])
}
console.table(summary.map(row=>row.map(v=>typeof v==='number'?+v.toFixed(3):v)))
fs.writeFileSync('qa/v5/history.json',JSON.stringify({summary,rows,variants}))
