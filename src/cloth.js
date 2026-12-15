import {Vector3,Matrix4,Quaternion} from 'three'

// Solve 24 radial sections in the pelvis frame. Leg geometry and the skirt
// share an atlas, so locate the stockings from their bone weights.
export function fitSkirt(root,B,index){
 const hip=B.C_Hips,count=24
 if(!B.J_Sec_Skirt_00_1)return null
 let kit
 root.traverse(o=>{if(o.isSkinnedMesh&&o.material.map?.name==='Club kit')kit=o})
 const {skinIndex:joints,skinWeight:weight,uv}=kit.geometry.attributes
 const boneIds=kit.skeleton.bones.map(b=>/UpperLeg|LowerLeg/.test(b.name))
 const slot=k=>Math.floor(uv.getX(k)*4)+4*Math.floor((1-uv.getY(k))*4)
 const totals=new Uint32Array(16)
 for(let k=0;k<joints.count;k++){
  for(let j=0;j<4;j++){
   if(weight.getComponent(k,j)>.16&&boneIds[joints.getComponent(k,j)]){totals[slot(k)]++;break}
  }
 }
 const indices=[],p=new Vector3(),local=new Matrix4()
 for(let k=0;k<joints.count;k++){
  if(totals[slot(k)]<50)continue
  kit.getVertexPosition(k,p).applyMatrix4(kit.matrixWorld)
  if(p.y>.52)indices.push(k)
 }
 const surface=new Float32Array(indices.length*3)
 local.copy(hip.matrixWorld).invert()
 const chains=[]
 for(let i=0;i<count;i++){
  const prefix='J_Sec_Skirt_'+String(i).padStart(2,'0')+'_'
  const base=B[prefix+1]
  base.origin??=base.position.clone()
  const end=B[prefix+4].getWorldPosition(p).applyMatrix4(local)
  const n=new Vector3(end.x,0,end.z).normalize()
  const axis=new Vector3(-n.z,0,n.x)
  chains.push({base,n,axis,prior:0,desired:0})
 }
 const rotation=new Quaternion()
 return function solve(dt,run){
  local.copy(hip.matrixWorld).invert().multiply(kit.matrixWorld)
  let used=0
  for(let j=0;j<indices.length;j++){
   kit.getVertexPosition(indices[j],p).applyMatrix4(local)
   if(p.y>.055||p.y<-.249)continue
   surface[used++]=p.x;surface[used++]=p.y;surface[used++]=p.z
  }
  for(let j=0;j<count;j++){
   const c=chains[j],{x,z}=c.n
   const front=Math.max(0,-z)
   const radius=.158-.028*z*z+.008*front
   let slope=0
   for(let k=0;k<used;k+=3){
    const outside=x*surface[k]+z*surface[k+2]+.017-radius
    if(outside>0)slope=Math.max(slope,outside/(.125-surface[k+1]))
   }
   c.radius=radius
   // The inner folds of Claude's pleats sit closer to the hip than the visible surface.
   const fold=index===2?.129*(.83+.17*front):0
   c.desired=Math.max(0,Math.atan(slope)-(.18-.081*z*z)+fold)
  }
  for(let j=0;j<count;j++){
   const {base,n,axis,desired,prior,radius}=chains[j]
   const average=(chains[(j+23)%count].desired+chains[(j+1)%count].desired)*.5
   // A hard lower bound prevents lag into a thigh. Only the falling cloth
   // is damped, with a small inertial bias when shuffling.
   const theta=Math.max(desired,average*.95,prior*Math.exp(-dt*12),Math.min(.069,run*n.x*.029))
   chains[j].prior=theta
   rotation.setFromAxisAngle(axis,theta)
   p.copy(n).multiplyScalar(radius);p.y=.125
   base.position.copy(base.origin).sub(p).applyQuaternion(rotation).add(p)
   base.quaternion.copy(base.rest).premultiply(rotation)
   base.updateMatrixWorld(true)
  }
 }
}
