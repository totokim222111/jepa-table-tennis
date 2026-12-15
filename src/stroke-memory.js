// Small, match-local, non-parametric readout. Every training example is an
// observed first bounce paired with the *past* embeddings of one swing.
// Even if eight queries matched the swing, that shot still casts just one vote.
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
export class StrokeMemory{
 constructor(){this.reset()}
 reset(){
  this.shots=[];this.samples=[];this.stroke=-1
 }
 predict(m,embedding,{generation,profile,t,d}){
  if(this.stroke!==generation){
   this.samples=[];this.stroke=generation
  }
  if(this.samples.length===10)this.samples.shift()
  this.samples.push({v:embedding.slice(),t})
  let total=0,x=0,z=0,time=0,squares=0
  for(let i=this.shots.length-1;i>=0;i--){
   const shot=this.shots[i]
   if(shot.profile!==profile)continue
   // Similarity in normalized context space. Compare the nearest prefix
   // rather than requiring the same number of frames at the same cadence.
   let nearest=.32
   for(const sample of shot.samples){
    const vec=sample.v
    let sq=0
    for(let k=0;k<32;k++)sq+=(embedding[k]-vec[k])**2
    nearest=Math.min(nearest,sq/32)
   }
   const weight=(1-nearest/.32)**3*.82**(this.shots.length-1-i)
   if(weight<=0)continue
   total+=weight
   x+=shot.x*weight
   z+=shot.depth*weight
   time+=shot.eta*weight
   squares+=weight*(shot.depth**2+shot.x**2+shot.eta**2)
  }
  const result={x:m.x,depth:m.depth,eta:m.eta,uncertainty:m.uncertainty,trust:0}
  if(total<.01)return result
  x/=total;z/=total;time/=total
  const spread=Math.sqrt(Math.max(0,squares/total-x*x-z*z-time*time))
  // A mix of drops and attacks makes the read less certain. A beginner
  // needs more evidence. Retain the current swing even on a long streak.
  const gain=(1-Math.exp(-total*total*(.038+.121*d)))*.92/(1+spread*1.65)
  result.trust=gain
  result.x+=gain*(x-m.x)
  result.depth+=gain*(z-m.depth)
  result.eta+=gain*(time-m.eta)
  result.uncertainty+=gain*(clamp(.113+spread*.87,.1,.45)-m.uncertainty)
  return result
 }
 learn({generation,profile,until,x,depth,eta}){
  if(generation!==this.stroke||!Number.isFinite(eta+x+depth+until)||depth<0||depth>1.37)return false
  const samples=this.samples.filter(s=>s.t<=until&&until-s.t<.25)
  if(!samples.length)return false
  this.shots.push({profile,samples,x:clamp(x,-1.15,1.15),depth,eta:clamp(eta,.14,1.65)})
  if(this.shots.length>16)this.shots.shift()
  this.samples=[]
  return true
 }
}
