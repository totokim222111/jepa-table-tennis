import {Vector3} from 'three'
import {FEATURES,FRAMES} from './observations.js'

// Pose columns are x/y/z, forward and up. Two orthogonal axes preserve
// wrist roll without a jump when WebXR flips a quaternion's sign.
export const BODY=27, WIDTH=FEATURES+BODY
const axis=new Vector3()
function axes(out,i,q){
 axis.set(0,0,-1).applyQuaternion(q).toArray(out,i)
 axis.set(0,1,0).applyQuaternion(q).toArray(out,i+3)
}
export function bodyFrame(out,i,head,grip,free,court){
 if(!head||!grip||!free)return false
 head.p.toArray(out,i)
 out[i+1]-=court.dy;out[i+2]-=court.dz
 axes(out,i+3,head.q)
 axis.subVectors(grip.p,head.p).toArray(out,i+9)
 axes(out,i+12,grip.q)
 axis.subVectors(free.p,head.p).toArray(out,i+18)
 axes(out,i+21,free.q)
 for(let j=i;j<i+BODY;j++)if(!Number.isFinite(out[j]))return false
 return true
}
// Every triplet is a position or a direction in the court frame. Mirror
// the complete stream together for a left-handed player.
export function combine(out,frames,body,hand){
 for(let f=0;f<FRAMES;f++){
  const i=f*WIDTH
  for(let k=0;k<WIDTH;k++){
   const v=k<FEATURES?frames[f*FEATURES+k]:body[f*BODY+k-FEATURES]
   out[i+k]=hand<0&&k%3===0?-v:v
  }
 }
 return out
}
