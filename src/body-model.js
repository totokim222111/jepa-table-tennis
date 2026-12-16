import weights from './body-jepa.json' with {type:'json'}
import {floats,linear,normalize} from './stroke-model.js'
import {WIDTH} from './body-observation.js'
import {FRAMES} from './observations.js'

// Small, independent fore/aft head. The old encoder stays the key for
// saved profiles, so existing players don't lose their 16-shot history.
export class BodyJEPA{
 constructor(data=weights){
  this.data=data
  this.layers=data.layers.map(({n,w,b})=>({n,w:floats(w),b:floats(b)}))
  this.input=new Float32Array(FRAMES*WIDTH)
  this.buffers=this.layers.map(l=>new Float32Array(l.n))
  this.result={}
 }
 infer(frames){
  const {gain,scale,offset}=this.data
  let x=this.input
  for(let k=0;k<x.length;k++){
   const i=k%WIDTH
   const v=k<WIDTH?(frames[(FRAMES-1)*WIDTH+i]-offset[i])*scale[i]:(frames[k]-frames[k-WIDTH])*gain[i]
   x[k]=Math.max(-4,Math.min(4,v))
  }
  for(let i=0;i<this.layers.length;i++){
   const y=this.buffers[i]
   linear(this.layers[i],x,y,i%2===0)
   if(i===1||i===3)normalize(y)
   x=y
  }
  const r=this.result
  r.forecast=Math.max(-1,Math.min(1,x[0]))
  r.speedForecast=x[1]*5+6
  r.forecastError=.045+Math.log1p(Math.exp(x[2]))
  return r
 }
}
