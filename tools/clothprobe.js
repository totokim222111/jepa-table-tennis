import {Vector3 as V} from 'three'
export async function measure(h){
 const list=[]
 for(const i of [1,2]){
  await h.rival.select(i)
  const root=h.rival.root
  root.position.set(0,0,0)
  root.updateMatrixWorld(true)
  const skirt=[]
  root.traverse(o=>{
   if(o.isBone&&/Skirt/.test(o.name))skirt.push([o.name.slice(12),...o.getWorldPosition(new V()).toArray().map(x=>Math.round(x*1e3))])
  })
  const info=[]
  root.traverse(o=>{
   if(!o.isSkinnedMesh)return
   const {position,skinWeight:weights,skinIndex:index,uv}=o.geometry.attributes
   const mats={}
   for(let k=0;k<position.count;k++){
    const slot=uv?Math.floor(uv.getX(k)*4)+4*Math.floor((1-uv.getY(k))*4):0
    const p=mats[slot]??={count:0,min:3,max:-3,w:0,leg:0}
    const vertex=o.getVertexPosition(k,new V()).applyMatrix4(o.matrixWorld)
    p.count++;p.min=Math.min(p.min,vertex.y);p.max=Math.max(p.max,vertex.y)
    let w=0,l=0
    for(let j=0;j<4;j++){
     const b=o.skeleton.bones[index.getComponent(k,j)]
     if(b?.name.includes('Skirt'))w+=weights.getComponent(k,j)
     if(b?.name.includes('UpperLeg'))l+=weights.getComponent(k,j)
    }
    if(w)p.w++
    if(l)p.leg++
   }
   info.push({n:o.material.map?.name,mats,attr:Object.keys(o.geometry.attributes)})
  })
  list.push({skirt,info})
 }
 return list
}
