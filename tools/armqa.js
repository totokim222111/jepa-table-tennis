import {incoming,tick} from './drills.js'
import {Vector3 as V} from 'three'
export async function measure(h){
 const r=h.rival;await r.select(2)
 const g=incoming(2,.47,6.7), at=g.plan.at, out=[]
 for(let j=0;j<Math.ceil((at+.45)*72);j++){
  tick(g,r)
  if(Math.abs(g.clock-at)>.09&&Math.abs(g.clock-at-.39)>.07)continue
  const f=['C_Hips','R_UpperArm','R_LowerArm','R_Hand'].map(b=>r.root.getObjectByName('J_Bip_'+b).getWorldPosition(new V()))
  let [hip,sh,el,hand]=f
  out.push([g.clock-at,sh.distanceTo(hand), ...f.flatMap(x=>x.toArray()),...r.racket.position.toArray()].map(x=>Math.round(x*1000)).join(' '))
 }
 return out
}
