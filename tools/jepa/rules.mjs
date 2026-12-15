// No fitted parameters. A geometric pre-impact predictor plus 32 hand-built
// features so it can use the exact same local memory as the two networks.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export class Rules{
 constructor(){this.buffers=[null,new Float32Array(32)]}
 infer(f){
  // Last 56 ms of bat motion, incoming ball and face orientation.
  const k=45,old=27,dt=18
  const forward=(f[old+2]-f[k+2])*dt,vy=(f[k+1]-f[old+1])*dt
  const vx=(f[k]-f[old])*dt,ballZ=(f[k+8]-f[old+8])*dt,ballX=(f[k+6]-f[old+6])*dt
  const speed=clamp(.80*ballZ+1.75*forward,2,19)
  const yaw=f[k+3]/Math.max(.5,-f[k+5])
  const z=f[k+2]+1.54
  // drag and table bounce slow the ball during travel
  this.eta=clamp(1.35*z/speed,.14,1.65)
  this.x=clamp(f[k+6]+z*(1.25*yaw+(.35*vx+.55*ballX)/speed),-1.15,1.15)
  this.depth=clamp(.76+.065*(speed-6.5)+1.1*f[k+4]+.044*vy,0,1.37)
  this.uncertainty=clamp(.15+.1*Math.abs(f[k+3]-f[old+3])+.12*Math.abs(f[k+2]-f[k+8]),.08,.43)
  const v=this.buffers[1]
  for(let i=0;i<6;i++){
   const j=i*9
   v[i*5]=3*(f[j]-f[j+6]);v[i*5+1]=4*(f[j+1]-f[j+7]);v[i*5+2]=2*(f[j+2]-f[j+8])
   v[i*5+3]=4*f[j+3];v[i*5+4]=4*f[j+4]
  }
  v[30]=vx*.35;v[31]=forward*.4
  return this
 }
}
