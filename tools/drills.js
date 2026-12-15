import {Vector3 as V} from 'three'
import {aim,pose} from '../src/physics.js'
import {Match} from '../src/game.js'
import {resetAthlete} from '../src/athlete.js'

export function incoming(i,side,speed=5,depth=.79){
 const g=new Match({player:i,level:3,mode:1},()=>{},()=>.92)
 g.start();g.server=0;g.set('play');g.serve=false;resetAthlete(g)
 const b=g.ball
 b.p.set(.06,1.04,1.53);b.w.set(-88,0,0)
 b.v.copy(aim(b.p,side, -depth,b.w,speed))
 g.hit(0,false)
 return g
}
export function tick(g,r,dt=1/72){
 const a=pose();a.p.set(3,0,3)
 g.update(dt,a,a,false)
 r.animate(g,1+g.clock,dt,0,false)
 r.root.updateMatrixWorld(true)
}
export function bones(r){
 const get=n=>r.root.getObjectByName('J_Bip_'+n)
 const p=n=>get(n).getWorldPosition(new V())
 const elbow=p('R_LowerArm'),w=p('R_Hand'),knuckle=p('R_Middle1')
 const bend=w.clone().sub(elbow).angleTo(knuckle.clone().sub(w))*180/Math.PI
 return {feet:[p('R_Foot'),p('L_Foot')],bend,w,elbow,knuckle}
}
export function err(g,r){
 const s=g.stroke,black=s.back||s.kind==='serve'
 const n=new V(0,0,black?1:-1).applyQuaternion(r.racket.quaternion)
 const p=r.racket.position.clone().addScaledVector(n,.027)
 return {mm:p.distanceTo(s.p)*1e3,tilt:Math.asin(-n.y)*180/Math.PI,facing:n.z}
}
export async function measure(h){
 const r=h.rival,records=[]
 for(let i=0;i<3;i++){
  await r.select(i)
  const shots=[],all=[],grip=[],sole=[],slides=[]
  let worstRoot=[],jumps=0,lift=0,breaks=0,peakSpeed=0,maxJump=0,samples=0
  for(const x of [-.56,-.255,.075,.38,.55,0])for(const speed of [4.1,5.4,7.8]){
   const g=x?incoming(i,x,speed):new Match({player:i,level:3,mode:1},()=>{},()=>.92)
   if(!x){if(speed!==4.1)continue;g.start()}
   if(x&&!g.plan){shots.push({x,speed,plan:false});continue}
   const until=x?g.plan.at:1.635
   let prev,prevRoot,prevP,prevPhase
   for(let j=0;j<220&&g.clock<until+.5;j++){
    tick(g,r,Math.min(1/72,until>g.clock+1e-6?until-g.clock:1))
    const state=bones(r),root=r.root
    if(!prev&&x===-.56&&speed===4.1){
     const v=new V()
     root.traverse(o=>{
      if(!o.isSkinnedMesh)return
      let min=10
      for(let k=0;k<o.geometry.attributes.position.count;k++){
       o.getVertexPosition(k,v);v.applyMatrix4(o.matrixWorld)
       min=Math.min(min,v.y)
      }
      sole.push(Math.round(min*1000))
     })
    }
    if(prev){
     if(g.feet.every(f=>f.phase<1))jumps++
     g.feet.forEach((f,k)=>{
      lift=Math.max(lift,f.lift)
      if(f.phase===1&&prevPhase[k]===1)slides.push(state.feet[k].distanceTo(prev.feet[k])*1000)
     })
     peakSpeed=Math.max(peakSpeed,r.racket.position.distanceTo(prevP)*72)
     if(root.position.distanceTo(prevRoot)*1000>maxJump){maxJump=root.position.distanceTo(prevRoot)*1000;worstRoot=[x,speed,g.clock-until,root.position.toArray(),prevRoot.toArray()]}
    }
    prev=state;prevRoot=root.position.clone();prevP=r.racket.position.clone();prevPhase=g.feet.map(f=>f.phase)
    breaks=Math.max(breaks,g.brake)
    if(g.stroke&&!g.stroke.reported){
     if(g.stroke)g.stroke.reported=true
     const valid=g.stroke&&!g.stroke.miss
     if(valid){
      const local=n=>root.getObjectByName('J_Bip_R_'+n).getWorldPosition(new V()).sub(r.racket.position).applyQuaternion(r.racket.quaternion.clone().invert()).multiplyScalar(1000)
      grip.push([local('Index3').z,local('Thumb3').z])
     }
     shots.push({x,speed,kind:g.stroke?.kind,back:g.stroke?.back,valid:!!valid,at:g.clock,z:g.stroke?.p.z,rootZ:g.aiZ,bend:state.bend,...(valid?err(g,r):{})})
    }
    all.push([state.bend,x,speed,g.clock-until]);samples++
   }
  }
  all.sort((a,b)=>a[0]-b[0])
  records.push({i,shots,grip:grip[0],sole,slides:slides.length,slipMM:Math.max(...slides),jumps,lift,brake:breaks,peakSpeed,maxJump,worstRoot,samples,worst:all.at(-1),p95:all[Math.floor(all.length*.95)][0]})
 }
 return records
}
