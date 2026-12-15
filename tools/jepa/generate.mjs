// Generate one record per stroke, before splitting into time windows.
// No player telemetry. Run from the project root with Node 24.
import {Vector3 as V} from 'three'
import {writeFileSync,mkdirSync} from 'node:fs'
import {kits,pose,state,contact,fly,surface,table,predict,STEP,H} from '../../src/physics.js'
import {observe,FEATURES} from '../../src/observations.js'

const audit=process.argv.includes('--test')
let seed=audit?383115:77773
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const range=(lo,hi)=>lo+(hi-lo)*rand(),axis=new V(0,0,1)
const N=audit?6000:30000, size=5+35*FEATURES, rows=new Float32Array(N*size)
const impacts=new Float32Array(N*9)
let kept=0,attempts=0
while(kept<N){
 attempts++
 const high=rand()<.31
 const b=state(),bounce=Math.floor(range(4,16))
 b.p.set(range(-.57,.57),H,range(.45,1.32))
 b.v.set(range(-1.8,1.8),-(high?range(3.7,5.6):range(1.35,3.55)),range(3.3,9.8))
 b.w.set(range(-210,275),range(-140,140),range(-80,80))
 const ball=[],offset=kept*size
 // Incoming path from the bounce back to the oldest observation.
 const before=state()
 for(const key of ['p','v','w'])before[key].copy(b[key])
 for(let i=-bounce-1;i>=-22;i--){
  for(let j=0;j<5;j++)fly(before,-STEP)
  ball[i+22]=before.p.clone()
 }
 table(b)
 for(let i=-bounce;i<=0;i++){
  if(i>-bounce)for(let j=0;j<5;j++)fly(b,STEP)
  ball[i+22]=b.p.clone()
 }
 if(b.p.z<1.02||b.p.z>2.03||b.p.y<.84||Math.abs(b.p.x)>.8)continue
 const drop=rand()<.23
 const yaw=range(-.255,.255)-b.p.x*.22,pitch=high&&!drop?range(-.34,.04):range(-.16,.24)
 const side=rand()<.5?1:-1, feint=rand()<.18?range(.17,.36)*(rand()<.5?1:-1):0
 const yawRate=range(-1.6,1.6),tiltRate=range(-1,1)
 const speed=new V(range(-2.6,2.6),range(-1.8,3.7),drop?range(-.68,.8):high?-range(3.25,7.3):-range(.05,5.3))
 const lift=high?range(.22,.51):rand()<.05?.24:0
 const arc=new V(range(-1.7,1.7),range(-1,1),range(-.8,.8)),duration=range(.064,.18)
 const center=b.p.clone(),n=new V(),paddle=pose()
 function swing(t){
  const path=duration*Math.tanh(t/duration)
  const a=yaw+yawRate*path+feint*Math.min(1,Math.max(0,-t/.053))**2
  const h=pitch+tiltRate*path
  n.set(Math.sin(a)*Math.cos(h),Math.sin(h),-Math.cos(a)*Math.cos(h))
  paddle.q.setFromUnitVectors(axis,n.clone().multiplyScalar(side))
  paddle.p.copy(center).addScaledVector(speed,path).addScaledVector(arc,path*path/duration)
  if(t<0&&lift){
   // High preparation, including disguised soft touches in the final 65 ms.
   const u=Math.min(1,-t/.18)
   paddle.p.y+=lift*u*u*(3-2*u)
   if(drop)paddle.p.z+=.34*(1-Math.exp(-t*t/.007))
  }
  return paddle
 }
 swing(0)
 center.addScaledVector(n,-.02698)
 center.add(new V(range(-.047,.047),range(-.052,.052),0).projectOnPlane(n))
 const [,blade,fh,bh]=kits[Math.floor(rand()*kits.length)]
 const prev=swing(-STEP),a={p:prev.p.clone(),q:prev.q.clone()}
 const hit=contact(b,b.p.clone().addScaledVector(b.v,-STEP),a,swing(0),STEP,{blade,fh,bh})
 if(!hit||b.v.z>=-2)continue
 const dest=predict(b,false,1.54)
 if(!dest||Math.abs(dest.p.x)>1.15||dest.p.z>-.72)continue
 b.p.toArray(impacts,kept*9);b.v.toArray(impacts,kept*9+3);b.w.toArray(impacts,kept*9+6)
 const path=state()
 for(const key of ['p','v','w'])path[key].copy(b[key])
 for(let j=0;j<650;j++){
  const oldZ=path.p.z;fly(path,STEP)
  if(surface(path,oldZ)==='table')break
 }
 rows.set([dest.p.x,dest.time,feint,b.v.length(),-path.p.z],offset)
 for(let i=-22;i<=12;i++){
  if(i>0){
   for(let j=0;j<5;j++){const z=b.p.z;fly(b,STEP);surface(b,z)}
   ball[i+22]=b.p
  }
  observe(rows,offset+5+(i+22)*FEATURES,swing(i/72),ball[i+22])
 }
 kept++
}
mkdirSync('qa/v5',{recursive:true})
writeFileSync(audit?'qa/v5/test.f32':'qa/v5/swings.f32',Buffer.from(rows.buffer))
if(audit)writeFileSync('qa/v5/impacts.f32',Buffer.from(impacts.buffer))
console.log({kept,attempts,seed})
