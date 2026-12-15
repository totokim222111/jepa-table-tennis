import fs from 'node:fs'
import {Match} from '../../src/game.js'
import {StrokeJEPA} from '../../src/stroke-model.js'
import {lesson,fooled} from '../../src/lesson.js'
import {state,preset,pose,table,fly,contact,H,STEP} from '../../src/physics.js'
import {series} from './rematch.mjs'

function feint(player,read){
 const demo=lesson(1,1.57),g=new Match({...preset(),player},()=>{},()=>.5)
 if(read)g.reader.model=new StrokeJEPA()
 g.start(false,.31,demo)
 const a=pose(),b=pose()
 for(let i=0;i<380&&g.phase!=='review'&&g.phase!=='done';i++){
  const p=g.ball.p,u=g.side===1?Math.min(1,Math.max(0,(p.z-.75)/.7)):0
  b.p.set(p.x,Math.min(1.58,p.y+.48*(1-u)**2),1.49+.47*(1-u)**2)
  g.update(1/72,a,b,false)
  a.p.copy(b.p);a.q.copy(b.q)
 }
 const {push,lowZ,forwardMs,bounce,ready}=demo.hit
 return {player,read,ready,push,lowZ,forwardMs,bounce,reversal:fooled(demo.hit)}
}
const trial={assist:0,tilt:.325,advance:.1,drive:.21,fastTilt:.125,sequence:['soft','soft','soft','soft','soft']}
const result={
 exercise:[0,1,2].flatMap(i=>[feint(i,true),feint(i,false)]),
 match:[0,1,2].flatMap(player=>[1,2,3,4].map(level=>({player,level,cm:series({...trial,player,level}).map(r=>r.cm)})))
}
const b=state();b.p.y=H+.3
let apex=0
for(let i=0;i<210;i++){
 fly(b,STEP);if(b.p.y<H)table(b)
 if(b.v.y>0)apex=Math.max(apex,b.p.y-H)
}
result.apex=apex
result.rubber=Array.from({length:6},(_,type)=>{
 const b=state(),a=pose(),c=pose(),s=preset()
 s.fh[0]=type
 b.p.z=-.019;b.v.z=6;b.w.x=180;c.p.y=.008;c.p.z=-.003
 const h=contact(b,b.p.clone().setZ(-.035),a,c,STEP,s)
 return {type,outSpeed:h.speed,omegaX:b.w.x}
})
console.log(JSON.stringify(result,(_,v)=>typeof v==='number'?+v.toFixed(6):v,2))
