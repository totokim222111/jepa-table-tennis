import {incoming,tick} from './drills.js'
import {Match} from '../src/game.js'
import {Quaternion as Q,Vector3 as V} from 'three'
export async function measure(h){
 const output=[]
 for(let i=0;i<3;i++){
  const r=h.rival;await r.select(i)
  const names=['C_Head','R_UpperArm','L_UpperArm','R_LowerArm','L_LowerArm','R_Hand','L_Hand','R_UpperLeg','L_UpperLeg','R_LowerLeg','L_LowerLeg','C_Hips','racket']
  const bones=names.map(k=>k==='racket'?r.racket:r.root.getObjectByName('J_Bip_'+k))
  let list=names.map(()=>[])
  for(let side of [-.57,-.21,.18,.47,0]){
   const g=side?incoming(i,side,6.7):new Match({player:i,level:3,mode:1},()=>{},()=>.92)
   if(!side)g.start()
   const at=g.plan?.at??1.637
   let prev
   for(let j=0;j<Math.ceil((at+1.6)*72);j++){
    tick(g,r)
    const f=bones.map(b=>[b.getWorldQuaternion(new Q()),b.getWorldPosition(new V())])
    if(prev)for(let k=0;k<names.length;k++){
     const rot=f[k][0].angleTo(prev[k][0])*180/Math.PI
     const shift=f[k][1].distanceTo(prev[k][1])*1000
     list[k].push([+rot.toFixed(2),+shift.toFixed(2),side,+(g.clock-at).toFixed(3),g.phase])
    }
    prev=f
   }
  }
  output.push(Object.fromEntries(list.map((a,k)=>{
   a.sort((a,b)=>b[0]-a[0])
   return [names[k],{peak:a[0],q99:a[a.length/100|0],shift:a.sort((a,b)=>b[1]-a[1])[0]}]
  })))
 }
 return output
}
