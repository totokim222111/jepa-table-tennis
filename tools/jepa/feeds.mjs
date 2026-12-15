// Supplement the unbiased legal-contact set with lower, slower feeds and
// assisted strokes. Labels come from impact velocity and simulated flight.
import {Euler} from 'three'
import {writeFileSync} from 'node:fs'
import {contact,pose,aim,predict,state,fly,STEP,surface,table,preset,clamp,H} from '../../src/physics.js'
import {observe} from '../../src/observations.js'
const audit=process.argv.includes('--test')
let seed=audit?3135257:98
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const range=(a,b)=>a+rand()*(b-a)
const N=audit?1200:16000,rows=new Float32Array(N*320),impacts=new Float32Array(N*9)
let i=0,attempts=0
const s=preset()
while(i<N){
 attempts++
 const b=state(),path=[],bounce=6+Math.floor(11*rand())
 b.p.set(range(-.52,.52),H,range(.54,1.01))
 b.v.set(range(-1.25,1.25),-range(1.33,3.56),range(3.75,7.35))
 b.w.set(range(-65,105),range(-76,76),0)
 const old=state()
 for(const k in old)old[k].copy(b[k])
 for(let j=21-bounce;j>=0;j--){
  for(let n=0;n<5;n++)fly(old,-STEP)
  path[j]=old.p.clone()
 }
 table(b)
 for(let j=22-bounce;j<=22;j++){
  if(j>22-bounce)for(let n=0;n<5;n++)fly(b,STEP)
  path[j]=b.p.clone()
 }
 if(b.p.z<1.21||b.p.z>1.81||b.p.y<.85||Math.abs(b.p.x)>.65)continue
 const raised=rand()<.49,attack=rand()<(raised?.79:.24)
 const lift=raised?range(.34,.66):range(-.06,.13)
 const arc=raised?range(.25,.54):range(.01,.19)
 const duration=range(.145,.26),end=range(.042,.097),vx=range(-1.5,1.5),vy=range(-1,1)
 const speed=attack?range(2.2,6.8):range(-.49,.86)
 const a=pose(),c=pose(),yaw=range(-.23,.23)+.21*b.p.x,pitch=range(-.19,.19)
 const change=rand()<.2?range(-.34,.34):0
 const dx=range(-.024,.024),dy=range(-.028,.028)
 const vertical=range(-.4,.4)
 function swing(out,t){
  const u=clamp(-t/duration,0,1),f=end*Math.tanh(t/end)
  const v=clamp((-t-.016)/end,0,1)
  const s=u*u*(2-u)
  out.p.set(path[22].x+dx+vx*f,path[22].y+dy+lift*s+vy*f+vertical*t,path[22].z+.027+arc*s-speed*f)
  out.q.setFromEuler(new Euler(pitch,yaw+v*change,0,'YXZ'))
  return out
 }
 const h=contact(b,b.p.clone().addScaledVector(b.v,-STEP),swing(a,-STEP),swing(c,0),STEP,s)
 if(!h||b.v.z>-.8)continue
 const factor=rand()<.68?1:.4
 const gentle=clamp((5.1-b.v.length())/2.8,0,1)
 const x=clamp(b.p.x*.68+b.v.x*.16,-.69,.69)
 const speedOut=clamp(b.v.length()*.74,3.75,9)
 b.v.lerp(aim(b.p,x,-(.94-.58*gentle),b.w,speedOut),factor)
 const dest=predict(b,false,1.54)
 if(!dest||Math.abs(dest.p.x)>1.15||dest.p.z>-.72)continue
 b.p.toArray(impacts,i*9);b.v.toArray(impacts,i*9+3);b.w.toArray(impacts,i*9+6)
 let depth
 const v=b.v.length()
 for(let j=23;j<161;j++){
  for(let n=0;n<5;n++){
   const z=b.p.z
   fly(b,STEP)
   if(surface(b,z)==='table')depth??=-b.p.z
  }
  path[j]=b.p.clone()
  if(depth&&j>=34)break
 }
 if(!depth)continue
 rows.set([dest.p.x,dest.time,change,v,depth],i*320)
 for(let j=0;j<35;j++)observe(rows,i*320+5+j*9,swing(c,(j-22)/72),path[j])
 i++
}
console.log({attempts,N,seed})
writeFileSync('qa/v5/'+(audit?'feed-test':'feeds')+'.f32',Buffer.from(rows.buffer))
if(audit)writeFileSync('qa/v5/feed-impacts.f32',Buffer.from(impacts.buffer))
