import fs from 'node:fs'
import assert from 'node:assert/strict'
import {incoming} from './drills.js'
import {STEP,pose,fly,surface} from '../src/physics.js'
import {variation} from '../src/tactics.js'
const save=process.argv[1]?.endsWith('variation-study.mjs')
export function probe(i,x,speed,tag,d=.95,roll=.5){
 const g=incoming(i,x,speed)
 if(!g.plan)return
 const events=[]
 g.skill=d
 g.emit=(type,data)=>{if(type==='hit')events.push(data.profile.kind)}
 const r=[.999,tag==='normal'?.86:.001,tag==='drop'?.001:.999]
 if(g.plan.p.y>1.17&&i!==2)r.unshift(.999)
 g.rand=()=>r.shift()??roll
 g.planAI()
 if(g.plan.miss||(g.plan.variation||'normal')!==tag)return
 g.rand=()=>roll
 const far=pose();far.p.x=4
 for(let n=0;n<640&&g.plan;n++)g.update(STEP,far,far,false)
 const b=g.ball
 if(!g.stroke||g.stroke.miss)return
 const result={i,x,speed,tag,d,roll,kmh:b.v.length()*3.6,spin:b.w.x,sfx:events[0],net:false,bounce:[]}
 for(let n=0;n<660;n++){
  const z=b.p.z;fly(b,STEP)
  const event=surface(b,z)
  if(event==='table')result.bounce.push(b.p.z)
  if(event==='net')result.net=true
  if(event==='dead'||result.bounce.length>=2)break
 }
 return result
}
if(save){
 const shots=[],rates=[]
 for(const i of [0,1,2]){
  for(const x of [-.48,-.28,.08,.27,.49])for(const speed of [4.2,5.4,6.3])for(const d of [.1,.43,.72,.95])for(const roll of [.1,.5,.9])for(const tag of ['drop','burst','normal']){
   const shot=probe(i,x,speed,tag,d,roll)
   if(shot)shots.push(shot)
  }
  for(const d of [.1,.43,.72,.95]){
   const g=incoming(i,-.28,5.4),p=g.plan
   let state=3793
   g.rand=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296)
   g.skill=d
   const counts={i,d,normal:0,drop:0,burst:0}
   for(let n=0;n<10000;n++){
    g.returns=n
    const change=variation(g,p,1.55)
    if(change){g.previousChange=change;g.nextChange=n+(d<.6?3:2)}
    counts[change||'normal']++
   }
   rates.push(counts)
  }
 }
 console.table(rates)
 for(const i of [0,1,2])for(const tag of ['drop','burst','normal']){
  const a=shots.filter(v=>v.i===i&&v.tag===tag)
  const valid=a.filter(v=>!v.net&&v.bounce[0]>0)
  const master=valid.filter(v=>v.d===.95)
  const mean=f=>master.reduce((s,v)=>s+f(v),0)/master.length
  console.log(i,tag,'legal',valid.length,a.length,'master',master.length,mean(v=>v.kmh).toFixed(2),mean(v=>v.bounce[0]).toFixed(3),'two',master.filter(v=>v.bounce.length===2).length)
 }
 fs.writeFileSync('qa/v5/variations.json',JSON.stringify({rates,shots}))
 assert.ok(shots.every(v=>Number.isFinite(v.kmh)))
}
