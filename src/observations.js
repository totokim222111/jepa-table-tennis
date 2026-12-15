import {Vector3} from 'three'

// The net-facing normal is invariant to grip, handedness and rubber colour.
// All coordinates in metres, in the stationary court frame.
const n=new Vector3()
export const FEATURES=9, FRAMES=6, STRIDE=1/36
export function observe(out,k,racket,ball){
 n.set(0,0,1).applyQuaternion(racket.q)
 if(n.z>0)n.negate()
 racket.p.toArray(out,k)
 n.toArray(out,k+3)
 ball.toArray(out,k+6)
}
