import {Vector3 as V,Matrix4,BufferGeometry,Float32BufferAttribute} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {Match} from '../src/game.js'
import {incoming,tick} from './drills.js'
import {setup} from './clothdata.js'
function geometry(src,indices){
 const order=[...new Set(indices.flat())],map=new Map(order.map((v,i)=>[v,i]))
 const g=new BufferGeometry()
 const pos=new Float32BufferAttribute(new Float32Array(order.length*3),3)
 g.setAttribute('position',pos)
 g.setIndex(indices.flat().map(v=>map.get(v)))
 const v=new V()
 function update(){
  for(let j=0;j<order.length;j++){
   src.getVertexPosition(order[j],v).applyMatrix4(src.matrixWorld)
   pos.setXYZ(j,v.x,v.y,v.z)
  }
 }
 update()
 const tree=new MeshBVH(g,{maxLeafTris:5})
 return {tree,refresh(){update();tree.refit()}}
}
export async function measure(h,full=false){
 const reports=[]
 for(let i of [1,2]){
  const r=h.rival;await r.select(i)
  const root=r.root,{mesh,ct,lt}=setup(root,i)
  const fabric=geometry(mesh,ct),legs=geometry(mesh,lt),identity=new Matrix4()
  const hip=root.getObjectByName('J_Bip_C_Hips'),inv=new Matrix4(),point=new V()
  const records=[]
  const sample=(shot,tau)=>{
   root.updateMatrixWorld(true);inv.copy(hip.matrixWorld).invert()
   fabric.refresh();legs.refresh()
   const rec={shot,tau:+tau.toFixed(3),cross:0,min:999,max:-999,x:0,z:0}
   fabric.tree.bvhcast(legs.tree,identity,{intersectsTriangles(a,b){
    if(a.intersectsTriangle(b)){
     point.copy(a.a).add(a.b).add(a.c).multiplyScalar(1/3).applyMatrix4(inv).multiplyScalar(1000)
     rec.cross++;rec.min=Math.min(rec.min,Math.round(point.y));rec.max=Math.max(rec.max,Math.round(point.y))
     rec.x+=point.x;rec.z+=point.z
    }
   }})
   if(rec.cross){rec.x=Math.round(rec.x/rec.cross);rec.z=Math.round(rec.z/rec.cross)}
   records.push(rec)
  }
  for(const x of [-.58,-.14,.09,.57])for(const speed of [4.1,7.8]){
   const game=incoming(i,x,speed)
   if(!game.plan)throw Error('no bounce')
   const at=game.plan.at
   for(let n=0;n<114;n++){
    tick(game,r,1/72)
    if(full||n%5===0&&game.clock<=at+.41)sample(x+'/'+speed,game.clock-at)
   }
  }
  if(full){
   const serve=new Match({player:i,level:3,mode:1},()=>{},()=>.92)
   serve.start()
   for(let k=0;k<155;k++){tick(serve,r);sample('serve',serve.clock)}
   for(const x of [-.54,.49]){
    const smash=incoming(i,x,5.4),s=smash.plan
    s.kind='smash';s.p.y=1.4
    for(let k=0;k<91;k++){
     smash.clock+=1/72
     smash.ball.p.copy(s.p)
     r.animate(smash,smash.clock,1/72,0,false)
     sample('high '+x,smash.clock-s.at)
    }
   }
  }
  const g=incoming(i,.22)
  g.set('break');g.plan=null;g.tease=true
  for(let k=0;k<(full?123:22);k++){
   g.time=k/(full?72:30);r.animate(g,g.time,1/30,0,false)
   sample('squat',g.time)
  }
  r.animate(g,1,.016,0,true);sample('menu',0)
  reports.push({i,cloth:ct.length,legs:lt.length,records})
 }
 return reports
}
