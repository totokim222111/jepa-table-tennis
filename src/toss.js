import {Vector3} from 'three'

// A rolling least-squares slope over the last 65 ms rejects single-frame
// tracking noise, keeps release speed, and is independent of renderer Hz.
export class FreeHand{
 constructor(){
  this.samples=Array.from({length:12},()=>({p:new Vector3(),t:0}))
  this.velocity=new Vector3()
  this.clear()
 }
 clear(){this.n=0;this.time=0;this.held=false;this.velocity.setScalar(0)}
 push(point,dt){
  const a=this.samples
  if(this.n&&(dt>.07||a[(this.n-1)%12].p.distanceTo(point)>.28)){this.clear();return false}
  const now=this.time+=dt,s=a[this.n++%12]
  s.p.copy(point);s.t=now
  let sum=0,sq=0,n=0
  for(let j=0;j<Math.min(this.n,12);j++){
   const delta=a[(this.n-1-j)%12].t-now
   if(delta<-.065)break
   sum+=delta;sq+=delta*delta;n++
  }
  const v=this.velocity.setScalar(0),den=sq-sum*sum/n
  if(n>=3&&den>.00015){
   for(let j=0;j<n;j++){
    const b=a[(this.n-1-j)%12]
    v.addScaledVector(b.p,(b.t-now-sum/n)/den)
   }
   v.clampLength(0,6)
  }
  return true
 }
}
