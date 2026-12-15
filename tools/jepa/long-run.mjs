// Profile persistence trial in a temporary browser with real IndexedDB.
// No DOM, XR runtime or render loop in this test. The same 72Hz measurements
// feed each predictor, with no access to stroke labels or future flight.
import {Rules} from './rules.mjs'
import {StrokeJEPA} from '../../src/stroke-model.js'
import {StrokeJEPA as Supervised} from '../../qa/v5/ablation/supervised.js'
import {StrokeMemory} from '../../src/stroke-memory.js'
import {PlayerStore} from '../../src/player-store.js'
import {Match} from '../../src/game.js'
import {pose,preset,serveShot} from '../../src/physics.js'
import {Vector3} from 'three'
class Personal extends StrokeMemory{
 predict(m,embedding,q){
  const r=super.predict(m,embedding,q)
  const key=q.profile*8+(m.x>0?1:0)+(m.eta<.46?2:0)+(m.depth>.72?4:0)
  const b=this.store.bias.get(key)
  const bias=b?Math.max(-.09,Math.min(.09,b.bias*Math.min(1,b.n/6))):0
  return {...r,rawDepth:m.depth,key,bias:bias*(1-r.trust)}
 }
 learn(data){
  if(!super.learn(data))return false
  this.store.observe(data.key,data.residual)
  return true
 }
}
export async function trial(){
 const configs=[['rules',new Rules()],['supervised',new Supervised()],['joint',new StrokeJEPA()]]
 const all=[]
 let serve
 for(const [model,predictor] of configs)for(const level of [2,4])for(const first of ['drop','deep'])for(let id=0;id<16;id++){
  const slot=configs.findIndex(c=>c[0]===model)+1
  const g=new Match({...preset(),level,player:2,mode:1,assist:0},()=>{},()=>.5)
  const r=g.reader,memory=new Personal(),store=memory.store=new PlayerStore(memory)
  await store.remove(slot)
  r.model=predictor;r.memory=memory
  const strike=g.aiStrike.bind(g),bounce=g.bounce.bind(g)
  let landing
  g.aiStrike=serving=>{
   if(!serving)return strike(false)
   const {p,v,w}=g.ball
   serve??=serveShot(p,1,.06,0,.2)
   v.copy(serve.v);w.copy(serve.w)
   g.stroke={at:g.clock,p:p.clone(),kind:'serve',back:true};g.hit(1,true)
  }
  g.bounce=()=>{if(!g.side&&!g.bounces)landing=-g.ball.p.z;bounce()}
  let state=(20151215+id*2039)>>>0
  const noise=()=>2*((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32)-1
  const height=.48+.04*noise(),back=.47+.035*noise()
  for(let j=0;j<64;j++){
   if(j%16===0){
    g.start()
    await store.select(slot)
    if(j>0&&memory.shots.length===0)console.warn('No valid memory yet',model,id,j,first)
   }
   const fast=(first==='deep')===(j<32)
   const type=fast?'deep':'drop',dx=.003*noise(),dy=height+.008*noise(),dz=back+.007*noise()
   const a=pose(),b=pose(),history=[]
   g.score=[0,0];g.tries=0;g.round();landing=null
   const row={model,level,first,id,n:j+1,type,stored:memory.shots.length}
   for(let k=0;k<430&&g.rally<3&&g.phase!=='break';k++){
    const p=g.ball.p,u=g.side===1?Math.min(1,Math.max(0,(p.z-.75)/.7)):0
    const q=Math.max(0,(u-.73)/.27)
    b.p.set(p.x+dx,p.y+dy*(1-u)**2,1.49+dz*(1-u)**2-(fast?.21*q*q:.1*q))
    const pitch=(fast?.125:.325)*Math.min(1,Math.max(0,(u-.66)/.2))
    b.q.set(Math.sin(pitch/2),0,0,Math.cos(pitch/2))
    const before=g.rally
    g.update(1/72,a,b,false)
    if(g.rally===1)history.push(r.fresh(g.clock)?r.depth:null)
    if(before===1&&g.rally===2)Object.assign(row,{early:history.at(-8),cm:(g.aiZ+2.32)*100,kmh:g.ball.v.length()*3.6})
    a.p.copy(b.p);a.q.copy(b.q)
   }
   Object.assign(row,{landing,returned:+(g.rally===3),speed:g.rally===3?g.ball.v.length()*3.6:null})
   all.push(row)
   if(j%16===15)await store.save()
  }
 }
 return all
}
