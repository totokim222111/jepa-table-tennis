import {standard} from './dimensions.js'
import {aim,clamp} from './physics.js'

// The tactical choice is made once, after the player's impact. The prediction
// worker only decides how to move before that impact.
const dropWeight=[.53,.24,.79]
export function variation(g,plan,contactZ){
 const {p,go,at,x,z,miss}=plan
 if(miss||g.serve||g.exercise||g.tutorial||(g.practice&&g.s.drill)||g.returns<g.nextChange)return
 const d=g.skill,i=g.s.player,window=at-go
 const reach=Math.hypot(x-g.aiX,z-g.aiZ)
 const spare=window-reach/(1.8+1.4*d)
 const canDrop=window>.345&&spare>.245&&p.y>=.89&&p.y<1.43
 const canBurst=window>.226&&spare>.165&&p.y>=.9&&p.y<1.31
 if(!canDrop&&!canBurst)return
 const freq=(.017+.34*d**1.43)*(g.arc?1.12:1)
 if(g.rand()>=freq)return
 // Use the player's last contact distance, not any future tracking data.
 const far=clamp((contactZ-1.55-(g.court?.dz??0))*1.3,-.25,.25)
 const repeat=g.previousChange==='drop'?-.19:g.previousChange==='burst'?.19:0
 const drop=canDrop&&(!canBurst||g.rand()<clamp(dropWeight[i]+far+repeat,.12,.88))
 return drop?'drop':'burst'
}

// Same drag, gravity, spin and net clearance solver as normal returns.
// Under load an attempted stop floats longer and a drive loses acceleration.
export function varyReturn(ball,change,x,d,i,strain,roll,court=standard){
 const {p,v,w}=ball
 if(change==='drop'){
  const depth=(.235+.114*roll+.11*(1-d)+.15*strain-(i===2?.036:0))*court.scale
  const flight=.483+.039*(-p.z-1.15)+.043*(1-d)
  x*=.66
  w.x=-(72+115*d)*(i===2?1.23:1)*(1-.47*strain)
  w.y*=.27
  v.copy(aim(p,x,depth,w,Math.hypot(x-p.x,depth-p.z)/flight,court))
 }else{
  const depth=(.94+.25*roll+.067*d-.14*strain)*court.scale
  const pace=(4.14+d*4.88)*(i===1?1.12:i===2?.94:1)*(1-.37*strain)
  w.x=(95+d*266)*(i===0?1.11:.98)*(1-.54*strain)
  w.y*=.6
  v.copy(aim(p,x,depth,w,pace,court))
 }
}
