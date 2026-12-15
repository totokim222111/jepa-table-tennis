export async function measure(h){
 const r=[]
 for(let i=0;i<3;i++){
  await h.rival.select(i)
  const root=h.rival.root,hand=root.getObjectByName('J_Bip_R_Hand'),v=root.position.clone(),local={}
  root.traverse(o=>{if(o.rest)o.quaternion.copy(o.rest)})
  root.updateMatrixWorld(true)
  hand.traverse(o=>{
   local[o.name]=hand.worldToLocal(o.getWorldPosition(v)).toArray().map(n=>Math.round(n*1000))
  })
  r.push(local)
 }
 return r
}
