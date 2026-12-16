// Replay actual, measured pre-contact prefixes from the synthetic set.
// Reconstruct poses exactly, including the calibrated controller roll.
import fs from 'node:fs'
import {Vector3,Matrix4} from 'three'
import {BodyJEPA} from '../../src/body-model.js'
import {StrokeJEPA} from '../../src/stroke-model.js'
import {Match} from '../../src/game.js'
import {moveAthlete,resetAthlete} from '../../src/athlete.js'
import {pose,STEP,clamp} from '../../src/physics.js'
import {WIDTH} from '../../src/body-observation.js'

const folder='qa/vr-motion/'
const json=f=>JSON.parse(fs.readFileSync(folder+f+'.json','utf8'))
const binary=f=>{const b=fs.readFileSync(folder+f+'.f32');return new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)}
const {profiles,attempts,T,M,total}=json('manifest'),raw=binary('raw'),meta=binary('meta')
const held=pose(),fixedQ=pose().q
const ball=new Vector3(),bat=pose(),head=pose(),grip=pose(),free=pose(),xr={head,grip,free}
const matrix=new Matrix4(),x=new Vector3(),y=new Vector3(),z=new Vector3()
function restore(o,k,court,relative=false){
 o.p.fromArray(raw,k)
 if(relative)o.p.add(head.p)
 else {o.p.y+=court.dy;o.p.z+=court.dz}
 z.fromArray(raw,k+3).negate();y.fromArray(raw,k+6);x.crossVectors(y,z)
 o.q.setFromRotationMatrix(matrix.makeBasis(x,y,z)).normalize()
}
function trial(key,player,freeze=null,ref=null){
 const g=new Match(profiles.at(-1).s,()=>{},()=>.5)
 const r=g.reader
 r.model=new StrokeJEPA()
 if(key!=='base'){
  const net=new BodyJEPA(json(key+'-1291'))
  // A masked input is zero after normalization, exactly as in training.
  const columns=key==='racket'?9:key==='noFree'?27:WIDTH
  const w=net.layers[0].w
  for(let k=0;k<w.length;k++)if(k%WIDTH>=columns)w[k]=0
  r.bodyModel=net
 }
 const result={key,player,shots:0,active:0,wrong:0,right:0,noStep:0,absCm:0}
 const positions=[],diffs=[]
 for(let i=total-48*attempts;i<total;i++){
  const m=i*16
  if(!meta[m+9])continue
  const p=profiles[meta[m]]
  g.s={...p.s,player}
  g.start();g.server=0;resetAthlete(g);g.set('play');g.side=1;g.serve=false
  const home=g.aiZ
  for(let frame=0;frame<T;frame++){
   const k=(i*M+frame)*WIDTH
   bat.p.fromArray(raw,k);z.fromArray(raw,k+3).normalize()
   bat.q.setFromUnitVectors(x.set(0,0,1),z)
   ball.fromArray(raw,k+6)
   restore(head,k+9,g.court);restore(grip,k+18,g.court,true);restore(free,k+27,g.court,true)
   if(freeze){
    if(!frame){
     held.p.copy(free.p);held.q.copy(free.q);fixedQ.copy(head.q)
    }
    if(freeze==='free'||freeze==='position')free.p.copy(held.p)
    if(freeze==='free'||freeze==='rotation')free.q.copy(held.q)
    if(freeze==='head')head.q.copy(fixedQ)
   }
   r.sample(g.clock,bat,ball,g.skill,player,0,xr,g.court,p.s.hand)
   for(let n=0;n<5;n++){g.clock+=STEP;moveAthlete(g,STEP)}
  }
  const urgency=clamp((.435-meta[m+10])*4+(meta[m+11]-.8)*1.45,-1,1)
  result.shots++
  if(r.bodyReads)result.active++
  const displacement=g.aiZ-home
  result.absCm+=Math.abs(displacement)*100
  positions.push(displacement)
  if(ref)diffs.push(Math.abs(displacement-ref[positions.length-1])*100)
  if(Math.abs(displacement)<.025)result.noStep++
  else if(displacement*urgency>0)result.wrong++
  else result.right++
 }
 result.absCm/=result.shots
 if(ref){
  diffs.sort((a,b)=>a-b)
  result.freeze=freeze
  result.meanChangeCm=diffs.reduce((a,b)=>a+b,0)/diffs.length
  result.p95ChangeCm=diffs[Math.ceil(diffs.length*.95)-1]
  result.over1cm=diffs.filter(v=>v>=1).length
 }
 return {result,positions}
}
const rows=[],changes=[]
for(const player of [2,0,1])for(const key of ['base','racket','noFree','supervised','full']){
 const {result:v,positions}=trial(key,player)
 if(key==='full'&&player===2)for(const frozen of ['free','position','rotation','head'])changes.push(trial(key,player,frozen,positions).result)
 rows.push(v)
 console.log(player,key,v.shots,v.active,v.wrong,v.right,v.noStep,v.absCm.toFixed(3))
}
fs.writeFileSync(folder+'frozen.json',JSON.stringify(changes,null,2)+'\n')
fs.writeFileSync(folder+'footwork.json',JSON.stringify(rows,null,2)+'\n')
