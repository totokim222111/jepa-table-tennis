import {Vector3 as V} from 'three'
export function setup(root,idx){
 let mesh
 root.traverse(o=>{if(o.material?.map?.name==='Club kit')mesh=o})
 const {position,skinWeight,skinIndex,uv}=mesh.geometry.attributes, legs=[],cloth=[],cset=new Set(),lset=new Set(),stats={}
 for(let k=0;k<position.count;k++){
  const slot=Math.floor(uv.getX(k)*4)+4*Math.floor((1-uv.getY(k))*4)
  const fabric=slot===(idx===1?10:9)
  const limb=idx===1?slot===11:slot===10||slot===11||slot===4
  if(!fabric&&!limb)continue
  const p=mesh.getVertexPosition(k,new V()).applyMatrix4(mesh.matrixWorld)
  if(limb&&p.y<.48)continue
  if(fabric){cloth.push(k);cset.add(k)}else{legs.push(k);lset.add(k)}
  const level=(fabric?'C':'T')+Math.floor(p.y*20)
  const a=stats[level]??={total:0,min:1,max:0,maxX:0,maxZ:0,minZ:0,w:[0,0,0,0,0]}
  const l=Math.hypot(p.x,p.z)
  a.total++;a.min=Math.min(a.min,l);a.max=Math.max(a.max,l);a.maxX=Math.max(a.maxX,Math.abs(p.x));a.maxZ=Math.max(a.maxZ,p.z);a.minZ=Math.min(a.minZ,p.z)
  for(let t=0;t<4;t++){
    const name=mesh.skeleton.bones[skinIndex.getComponent(k,t)].name
    a.w[name.includes('Skirt')?Number(name.at(-1)):0]+=skinWeight.getComponent(k,t)
  }
 }
 const tri=mesh.geometry.index,ct=[],lt=[]
 for(let j=0;j<tri.count;j+=3){
  let a=tri.getX(j),b=tri.getX(j+1),c=tri.getX(j+2)
  if(cset.has(a))ct.push([a,b,c]);if(lset.has(a)&&lset.has(b)&&lset.has(c))lt.push([a,b,c])
 }
 return {mesh,stats,cloth,legs,ct,lt}
}
export async function measure(h){
 const out=[]
 for(let i of [1,2]){
  await h.rival.select(i);let root=h.rival.root
  const {stats,ct,lt}=setup(root,i)
  const chain=root.getObjectByName('J_Sec_Skirt_00_1')
  out.push([i,ct.length,lt.length,chain.parent.name,chain.position.toArray(),Object.entries(stats).sort().map(([k,t])=>[k,t.total,...[t.min,t.max,t.maxX,t.maxZ,t.minZ].map(x=>Math.round(x*1e3)),t.w.map(w=>Math.round(w*100/t.total)).join('/')])])
 }
 return out
}
