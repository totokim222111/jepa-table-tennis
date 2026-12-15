// HOPE reference motions, adapted from the Apache-2.0 recording pair.
// See public/LICENSES.txt and tools/strokes.py for attribution and conversion.
import pair from './stroke-traces.json' with {type:'json'}
import {clamp} from './physics.js'

// Source time is measured from the annotated strike. The stroke follows
// the actor's preparation and recovery clocks on opposite sides of contact.
// Interpolate in the bounded window only, without allocating in the XR loop.
export function sampleStroke(back,time,wind,finish,out){
 const trace=back?pair.backhand:pair.forehand
 const x=clamp(20+time*(time<0?18/wind:24/finish),1,48)
 const i=Math.floor(x),u=x-i,u2=u*u,u3=u*u2
 const a=trace[i-1],b=trace[i],c=trace[i+1],d=trace[i+2]
 for(let k=0;k<out.length;k++){
  const half0=(c[k]-a[k])*.5,half1=(d[k]-b[k])*.5
  out[k]=(b[k]+(c[k]-b[k])*(3*u2-2*u3)+half0*(u3-2*u2+u)+half1*(u3-u2))*.001
 }
 return out
}
