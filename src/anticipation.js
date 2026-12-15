import {FEATURES,FRAMES,STRIDE,observe} from './observations.js'
import {clamp,lerp} from './physics.js'

const capacity=48, history=(FRAMES-1)*STRIDE
export function cadence(skill){return skill>=.84?36:skill>=.6?24:skill>=.24?18:15}
export class StrokeReader{
 constructor(){
  this.generation=0
  this.costs=new Float32Array(1024)
  this.delays=new Float32Array(1024)
  this.frames=new Float32Array(4096)
  this.request={}
  this.ticks=new Float64Array(capacity)
  this.samples=new Float32Array(FEATURES*capacity)
  this.context=new Float32Array(FEATURES*FRAMES)
  this.start()
 }
 start(slot=0){
  this.inferences=this.reads=this.steps=this.completed=this.stale=this.skipped=0
  this.frameCount=this.slowFrames=this.pressure=this.over2=this.learned=0
  this.rateLimit=36
  this.memory?.reset()
  this.worker?.postMessage({reset:true,slot})
  this.clear()
 }
 clear(){
  this.generation++
  this.count=this.next=0
  this.last=-Infinity
  this.confidence=this.step=this.push=this.x=0
  this.key=undefined
  this.planted=-Infinity;this.support=0;this.trust=0
 }
 // Reconstruct six samples at 36 Hz from past controller frames. Never
 // extrapolate through a missed frame or use the frame that made contact.
 window(t){
  if(!this.count)return false
  let i=(this.count-1)%capacity,count=1
  const out=this.context,raw=this.samples,ts=this.ticks
  for(let f=FRAMES-1;f>=0;f--){
   const at=t-(FRAMES-1-f)*STRIDE
   while(ts[i]>at+1e-7){
    if(++count>Math.min(this.count,capacity))return false
    i=(i+capacity-1)%capacity
   }
   const j=(i+1)%capacity,u=at<=ts[i]+1e-7?0:(at-ts[i])/(ts[j]-ts[i])
   for(let k=0;k<FEATURES;k++)out[f*FEATURES+k]=lerp(raw[i*FEATURES+k],raw[j*FEATURES+k],u)
  }
  return true
 }
 sample(t,paddle,ball,d,style,profile=0){
  if(!this.model&&!this.ready)return
  if(this.count){
   const gap=t-this.ticks[(this.count-1)%capacity]
   if(gap<=0)return
   if(gap>.054)this.clear()
  }
  const i=this.count++%capacity
  this.ticks[i]=t
  observe(this.samples,i*FEATURES,paddle,ball)
  // Process each observation at most once.
  if(t+1e-7<this.next||ball.z<.08||ball.z>paddle.p.z+.07||
    Math.abs(paddle.p.x-ball.x)>.78||Math.abs(paddle.p.y-ball.y)>.73||!this.window(t))return
  const f=this.context,k=f.length-FEATURES
  const closing=((f[2]-f[8])-(f[k+2]-f[k+8]))/history
  const gap=paddle.p.z-ball.z
  if(closing<1||gap>Math.min(1.65,closing*.19+.045)||f[k+5]>-.72)return
  const period=1/Math.min(this.rateLimit,cadence(d))
  this.next=this.next>t-period?this.next+period:t+period
  if(this.pending){this.skipped++;return}
  const lateral=Math.hypot(paddle.p.x-ball.x,paddle.p.y-ball.y)
  const r=this.request
  r.t=t;r.d=d;r.style=style;r.lateral=lateral;r.generation=this.generation
  r.profile=profile
  this.inferences++
  if(this.model){ // Offline simulation, with the same optional readout as the worker
   const m=this.model.infer(f)
   this.accept(this.memory?this.memory.predict(m,m.buffers[1],r):m,r);return
  }
  r.sent=performance.now()
  this.pending=r
  this.worker.postMessage({frames:f,profile,t,d,generation:r.generation})
 }
 accept(m,{t,d,style,lateral,profile}){
  if(!Number.isFinite(m.x+m.uncertainty+m.depth+m.eta)){this.clear();return}
  // Confidence falls for off-axis, distant or ambiguous strokes.
  const confidence=clamp((.45-m.uncertainty)/.30,0,1)*clamp((.62-lateral)/.42,0,1)
  if(this.fresh(t)&&confidence<.18*this.confidence)return
  this.key=m.key;this.rawDepth=m.rawDepth??m.depth;this.profile=profile;this.trust=m.trust??0
  const mix=clamp((t-this.last)*25,.45,1)
  this.depth=lerp(this.depth??m.depth,clamp(m.depth+(m.bias||0),0,1.37),mix)
  this.eta=lerp(this.eta??m.eta,m.eta,mix)
  this.x=lerp(this.x,m.x,mix)
  this.last=t
  this.confidence=confidence
  // Forehand reach needs less lateral travel. Gem commits sooner and
  // farther, Claude holds a wider defensive base. All steps are reversible.
  const wide=this.x-clamp(this.x,-.29,.125)
  const lead=style===1?1.22:style===2?.78:1
  const trust=confidence*(.08+.92*d)
  this.step=clamp(wide*.66,-.225,.225)*trust*lead
  // Positive z closes the distance to the net. The chopper yields the most
  // space for a fast ball and has to brake before chasing a disguised drop.
  const pressure=clamp((.435-this.eta)*4+(this.depth-.8)*1.45,-1,1)
  const range=style===2?.36:style===0?.21:.115
  this.push=-pressure*range*trust
  // A foot that has left the ground cannot switch direction mid-step.
  // The policy sees only learned forecasts, never gestures or exercise labels.
  if(t>=this.planted+this.support&&Math.abs(this.push)>.04){
   this.planted=t;this.plant=this.push
   this.support=.04+.19*pressure*pressure
  }
  const weight=clamp((this.planted+this.support-t)/.048,0,1)
  if(weight>0)this.push=lerp(this.push,this.plant,weight)
 }
 fresh(t){return t-this.last<=.082}
 lock(t){
  if(!this.fresh(t))return 0
  this.reads++
  if(Math.hypot(this.step,this.push)>.025)this.steps++
  return this.confidence
 }
}
